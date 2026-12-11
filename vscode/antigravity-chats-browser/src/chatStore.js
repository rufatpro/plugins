"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFile } = require("node:child_process");

function getDataDir(customDir) {
  if (customDir && String(customDir).trim()) {
    return String(customDir).trim();
  }
  return path.join(os.homedir(), ".gemini", "antigravity");
}

function normalizeIsoTimestamp(raw) {
  if (!raw) return "";
  let s = String(raw).trim();
  if (s.includes(" ") && !s.includes("T")) {
    s = s.replace(" ", "T");
  }
  s = s.replace(/\+00:00$/, "Z");
  s = s.replace(/\.(\d{3})\d+/, ".$1");
  return s;
}

function folderNameFromUri(rawUri) {
  if (!rawUri || typeof rawUri !== "string") return "";
  try {
    const cleaned = decodeURIComponent(rawUri)
      .replace(/^file:\/+/i, "")
      .replace(/\/+$/, "");
    const parts = cleaned.split(/[/\\]/).filter(Boolean);
    return parts.length ? parts[parts.length - 1] : "";
  } catch {
    return "";
  }
}

function parseWorkspaceLabel(workspaceUrisJson) {
  if (!workspaceUrisJson) return "";
  try {
    const arr = JSON.parse(workspaceUrisJson);
    if (Array.isArray(arr) && arr.length > 0) {
      return folderNameFromUri(arr[0]);
    }
  } catch {
    // ignore malformed JSON
  }
  return "";
}

function parsePbtxtAnnotation(filePath) {
  const result = { title: "", archived: false, pinned: false, starred: false };
  try {
    const text = fs.readFileSync(filePath, "utf-8");
    const titleMatch = text.match(/title:\s*"((?:\\.|[^"\\])*)"/);
    if (titleMatch) {
      try {
        result.title = JSON.parse(`"${titleMatch[1]}"`);
      } catch {
        result.title = titleMatch[1];
      }
    }
    if (/\barchived:\s*true\b/.test(text)) result.archived = true;
    if (/\bpinned:\s*true\b/.test(text)) result.pinned = true;
    if (/\bstarred:\s*true\b/.test(text)) result.starred = true;
  } catch {
    // missing or unreadable
  }
  return result;
}

function execFileAsync(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    execFile(
      cmd,
      args,
      {
        maxBuffer: 32 * 1024 * 1024,
        windowsHide: true,
        timeout: 15000,
        ...opts,
      },
      (err, stdout, stderr) => {
        if (err) {
          err.stderr = stderr;
          reject(err);
        } else {
          resolve(stdout);
        }
      }
    );
  });
}

function queryDbInProcess(dbPath, sql, params = []) {
  // Works natively when Electron/Node >= 22.5 exposes node:sqlite
  const { DatabaseSync } = require("node:sqlite");
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    return db.prepare(sql).all(...params);
  } finally {
    try {
      db.close();
    } catch {
      // ignore
    }
  }
}

async function queryDbViaExternalNode(dbPath, sql, params = []) {
  const script = `
const { DatabaseSync } = require("node:sqlite");
const db = new DatabaseSync(process.argv[1], { readOnly: true });
try {
  const rows = db.prepare(process.argv[2]).all(...JSON.parse(process.argv[3]));
  process.stdout.write(JSON.stringify(rows));
} finally {
  db.close();
}
`;
  const out = await execFileAsync("node", [
    "--no-warnings",
    "-e",
    script,
    dbPath,
    sql,
    JSON.stringify(params),
  ]);
  return JSON.parse(out || "[]");
}

async function queryDbViaPython(dbPath, sql, params = []) {
  const pyScript = `
import sqlite3, json, sys
db_path, sql, params_json = sys.argv[1], sys.argv[2], sys.argv[3]
conn = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
conn.row_factory = sqlite3.Row
try:
    rows = [dict(r) for r in conn.execute(sql, json.loads(params_json)).fetchall()]
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stdout.write(json.dumps(rows, ensure_ascii=False))
finally:
    conn.close()
`;
  const candidates =
    process.platform === "win32"
      ? [
          { cmd: "python", prefix: [] },
          { cmd: "py", prefix: ["-3"] },
        ]
      : [
          { cmd: "python3", prefix: [] },
          { cmd: "python", prefix: [] },
        ];

  let lastErr;
  for (const c of candidates) {
    try {
      const out = await execFileAsync(c.cmd, [
        ...c.prefix,
        "-c",
        pyScript,
        dbPath,
        sql,
        JSON.stringify(params),
      ]);
      return JSON.parse(out || "[]");
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error("No python executable available");
}

async function querySqlite(dbPath, sql, params = []) {
  if (!fs.existsSync(dbPath)) {
    return { rows: null, engine: "none" };
  }
  // 1. In-process node:sqlite (fastest)
  try {
    return { rows: queryDbInProcess(dbPath, sql, params), engine: "node:sqlite" };
  } catch {
    // fall through
  }
  // 2. External system node (>=22.5)
  try {
    return {
      rows: await queryDbViaExternalNode(dbPath, sql, params),
      engine: "external-node",
    };
  } catch {
    // fall through
  }
  // 3. System python sqlite3
  try {
    return {
      rows: await queryDbViaPython(dbPath, sql, params),
      engine: "python-sqlite3",
    };
  } catch {
    return { rows: null, engine: "fs-fallback" };
  }
}

function resolveProjectLabel(projectId, workspaceName, projectNames) {
  if (!projectId) {
    return workspaceName ? `${workspaceName} (legacy)` : "No project";
  }
  if (projectId === "default-cli-project") {
    return "CLI (default-cli-project)";
  }
  if (projectId === "outside-of-project") {
    return "Outside of project";
  }
  if (workspaceName) return workspaceName;
  if (projectNames.has(projectId)) return projectNames.get(projectId);
  return `${projectId.slice(0, 8)}...`;
}

function loadFromFilesystemFallback(dataDir) {
  const annDir = path.join(dataDir, "annotations");
  const convDir = path.join(dataDir, "conversations");
  const items = [];
  const seen = new Set();

  if (fs.existsSync(annDir)) {
    for (const name of fs.readdirSync(annDir)) {
      if (!name.endsWith(".pbtxt")) continue;
      const id = name.slice(0, -6);
      const fp = path.join(annDir, name);
      const ann = parsePbtxtAnnotation(fp);
      const stat = fs.statSync(fp);
      seen.add(id);
      items.push({
        id,
        title: ann.title || "(untitled)",
        summary: "",
        projectId: "",
        projectLabel: "Local",
        updateTime: stat.mtime.toISOString(),
        stepCount: 0,
        archived: ann.archived,
        pinned: ann.pinned,
        starred: ann.starred,
      });
    }
  }

  if (fs.existsSync(convDir)) {
    for (const name of fs.readdirSync(convDir)) {
      if (!name.endsWith(".db")) continue;
      const id = name.slice(0, -3);
      if (seen.has(id)) continue;
      const stat = fs.statSync(path.join(convDir, name));
      items.push({
        id,
        title: `(chat ${id.slice(0, 8)})`,
        summary: "",
        projectId: "",
        projectLabel: "Local",
        updateTime: stat.mtime.toISOString(),
        stepCount: 0,
        archived: false,
        pinned: false,
        starred: false,
      });
    }
  }

  items.sort((a, b) => (b.updateTime || "").localeCompare(a.updateTime || ""));
  return { items, subagentCount: 0, engine: "fs-fallback" };
}

async function loadConversations(customDataDir) {
  const dataDir = getDataDir(customDataDir);
  const dbPath = path.join(dataDir, "conversation_summaries.db");
  const annDir = path.join(dataDir, "annotations");

  const sql = `
    SELECT conversation_id, title, preview, step_count, last_modified_time,
           workspace_uris, status, project_id, agent_name,
           parent_conversation_id, last_user_input_time
    FROM conversation_summaries
    ORDER BY last_modified_time DESC
  `;

  const { rows, engine } = await querySqlite(dbPath, sql, []);
  if (!rows) {
    const fallback = loadFromFilesystemFallback(dataDir);
    return {
      dataDir,
      items: fallback.items,
      subagentCount: fallback.subagentCount,
      engine: fallback.engine,
      facets: buildFacets(fallback.items),
    };
  }

  const projectNames = new Map();
  const rawUserRows = [];
  let subagentCount = 0;

  for (const r of rows) {
    if (r.agent_name && String(r.agent_name).trim() !== "") {
      subagentCount += 1;
      continue;
    }
    if (r.parent_conversation_id && String(r.parent_conversation_id).trim() !== "") {
      subagentCount += 1;
      continue;
    }
    const wsLabel = parseWorkspaceLabel(r.workspace_uris);
    const pid = r.project_id || "";
    if (pid && wsLabel && !projectNames.has(pid)) {
      projectNames.set(pid, wsLabel);
    }
    rawUserRows.push({ r, wsLabel, pid });
  }

  const items = rawUserRows.map(({ r, wsLabel, pid }) => {
    const id = r.conversation_id;
    const ann = parsePbtxtAnnotation(path.join(annDir, `${id}.pbtxt`));
    const title = String(ann.title || r.title || r.preview || "(untitled)").trim();
    return {
      id,
      title,
      summary: String(r.preview || "").trim(),
      projectId: pid,
      projectLabel: resolveProjectLabel(pid, wsLabel, projectNames),
      updateTime: normalizeIsoTimestamp(r.last_modified_time || r.last_user_input_time || ""),
      stepCount: Number(r.step_count || 0),
      archived: ann.archived,
      pinned: ann.pinned,
      starred: ann.starred,
    };
  });

  items.sort((a, b) => (b.updateTime || "").localeCompare(a.updateTime || ""));
  return {
    dataDir,
    items,
    subagentCount,
    engine,
    facets: buildFacets(items),
  };
}

function buildFacets(items) {
  const projectMap = new Map();
  const monthMap = new Map();
  let archivedCount = 0;

  for (const c of items) {
    if (c.archived) archivedCount += 1;
    const key = c.projectId || `legacy:${c.projectLabel}`;
    const existing = projectMap.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      projectMap.set(key, {
        key,
        projectId: c.projectId,
        label: c.projectLabel,
        count: 1,
      });
    }
    const m = (c.updateTime || "").slice(0, 7);
    if (m) {
      monthMap.set(m, (monthMap.get(m) || 0) + 1);
    }
  }

  const projects = [...projectMap.values()].sort((a, b) => b.count - a.count);
  const months = [...monthMap.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([month, count]) => ({ month, count }));

  return { projects, months, archivedCount };
}

function extractUserRequest(rawContent) {
  const text = String(rawContent || "");
  const m = text.match(/<USER_REQUEST>\s*([\s\S]*?)\s*<\/USER_REQUEST>/);
  if (m) return m[1].trim();
  return text.replace(/<ADDITIONAL_METADATA>[\s\S]*$/m, "").trim();
}

async function loadTranscript(customDataDir, conversationId, maxMessages = 120) {
  if (!/^[0-9a-f-]{8,64}$/i.test(conversationId)) {
    throw new Error("Invalid conversation ID");
  }
  const dataDir = getDataDir(customDataDir);
  const brainDir = path.join(dataDir, "brain", conversationId);
  const transcriptPath = path.join(brainDir, ".system_generated", "logs", "transcript.jsonl");

  const messages = [];
  let source = "transcript";

  if (fs.existsSync(transcriptPath)) {
    const raw = fs.readFileSync(transcriptPath, "utf-8");
    for (const line of raw.split(/\r?\n/)) {
      if (!line.trim()) continue;
      let obj;
      try {
        obj = JSON.parse(line);
      } catch {
        continue;
      }
      if (obj.type === "USER_INPUT" && obj.content) {
        const text = extractUserRequest(obj.content);
        if (text) {
          messages.push({
            role: "user",
            createdAt: normalizeIsoTimestamp(obj.created_at || ""),
            text,
          });
        }
      } else if (obj.type === "PLANNER_RESPONSE" && obj.content) {
        const text = String(obj.content).trim();
        if (text) {
          messages.push({
            role: "assistant",
            createdAt: normalizeIsoTimestamp(obj.created_at || ""),
            model: obj.model || "",
            text,
          });
        }
      }
    }
  } else {
    source = "fts_index";
    const dbPath = path.join(dataDir, "conversation_summaries.db");
    const { rows } = await querySqlite(
      dbPath,
      `SELECT chunk_index, user_body, agent_body
       FROM conversations_fts
       WHERE conversation_id = ?
       ORDER BY chunk_index ASC`,
      [conversationId]
    );
    if (Array.isArray(rows)) {
      for (const r of rows) {
        const u = String(r.user_body || "").trim();
        const a = String(r.agent_body || "").trim();
        if (u) messages.push({ role: "user", createdAt: "", text: u });
        if (a) messages.push({ role: "assistant", createdAt: "", text: a });
      }
    }
  }

  const totalMessages = messages.length;
  const sliced =
    maxMessages > 0 && messages.length > maxMessages
      ? messages.slice(messages.length - maxMessages)
      : messages;

  return {
    conversationId,
    brainDir: fs.existsSync(brainDir) ? brainDir : "",
    source,
    totalMessages,
    truncated: totalMessages > sliced.length,
    messages: sliced,
  };
}

module.exports = {
  getDataDir,
  loadConversations,
  loadTranscript,
};
