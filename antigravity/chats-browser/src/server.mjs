import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const APP_URI = "ui://chats-browser/app.html";
const APP_MIME = "text/html;profile=mcp-app";
const ANTIGRAVITY_DIR =
  process.env.ANTIGRAVITY_DATA_DIR ||
  path.join(os.homedir(), ".gemini", "antigravity");

const LS_ADDRESS = process.env.ANTIGRAVITY_LS_ADDRESS || "";
const CSRF_TOKEN = process.env.ANTIGRAVITY_CSRF_TOKEN || "";
const CURRENT_PROJECT_ID = process.env.ANTIGRAVITY_PROJECT_ID || "";

function canCallApi() {
  return Boolean(LS_ADDRESS && CSRF_TOKEN);
}

async function callConversationService(method, payload) {
  if (!canCallApi()) {
    throw new Error("ANTIGRAVITY_LS_ADDRESS / ANTIGRAVITY_CSRF_TOKEN not available");
  }
  const res = await fetch(
    `http://${LS_ADDRESS}/product.v1.ConversationService/${method}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Connect-Protocol-Version": "1",
        "x-antigravity-csrf-token": CSRF_TOKEN,
      },
      body: JSON.stringify(payload),
    }
  );
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`ConversationService/${method} HTTP ${res.status}: ${text}`);
  }
  return res.json();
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
    // annotation file missing or unreadable
  }
  return result;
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

function loadDbMetadata() {
  const dbPath = path.join(ANTIGRAVITY_DIR, "conversation_summaries.db");
  const rowsById = new Map();
  const projectNames = new Map();
  let subagentCount = 0;

  if (!fs.existsSync(dbPath)) {
    return { rowsById, projectNames, subagentCount };
  }

  let db;
  try {
    db = new DatabaseSync(dbPath, { readOnly: true });
    const rows = db
      .prepare(
        `SELECT conversation_id, title, preview, step_count, last_modified_time,
                workspace_uris, status, project_id, agent_name,
                parent_conversation_id, last_user_input_time
         FROM conversation_summaries
         ORDER BY last_modified_time DESC`
      )
      .all();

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
      rowsById.set(r.conversation_id, {
        id: r.conversation_id,
        title: r.title || "",
        preview: r.preview || "",
        stepCount: Number(r.step_count || 0),
        updateTime: normalizeIsoTimestamp(r.last_modified_time),
        lastUserInputTime: normalizeIsoTimestamp(r.last_user_input_time),
        projectId: pid,
        workspaceName: wsLabel,
        status: r.status || "",
      });
    }
  } catch {
    // SQLite read failed; caller will still use API results if available
  } finally {
    try {
      db?.close();
    } catch {
      // ignore
    }
  }

  return { rowsById, projectNames, subagentCount };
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

async function fetchAllConversations() {
  const { rowsById, projectNames, subagentCount } = loadDbMetadata();
  let items = [];
  let source = "sqlite";

  if (canCallApi()) {
    try {
      const apiItems = [];
      let pageToken = "";
      let guard = 0;
      while (guard < 50) {
        guard += 1;
        const body = { pageSize: 100, includeArchived: true };
        if (pageToken) body.pageToken = pageToken;
        const resp = await callConversationService("ListConversations", body);
        if (Array.isArray(resp.conversations)) {
          apiItems.push(...resp.conversations);
        }
        pageToken = resp.nextPageToken || "";
        if (!pageToken) break;
      }

      items = apiItems.map((c) => {
        const id = c.id || "";
        const ann = c.annotations || {};
        const meta = c.metadata || {};
        const state = c.state || {};
        const dbRow = rowsById.get(id);
        const projectId = meta.projectId || dbRow?.projectId || "";
        const workspaceName = dbRow?.workspaceName || "";
        const updateTime = normalizeIsoTimestamp(
          state.updateTime || dbRow?.updateTime || meta.createTime || ""
        );
        const title = String(
          ann.title || dbRow?.title || state.summary || "(untitled)"
        ).trim();
        const summary = String(state.summary || dbRow?.preview || "").trim();

        return {
          id,
          title,
          summary,
          projectId,
          projectLabel: resolveProjectLabel(projectId, workspaceName, projectNames),
          isCurrentProject: Boolean(CURRENT_PROJECT_ID && projectId === CURRENT_PROJECT_ID),
          updateTime,
          createTime: normalizeIsoTimestamp(meta.createTime || ""),
          stepCount: dbRow?.stepCount || 0,
          archived: Boolean(ann.archived),
          pinned: Boolean(ann.pinned),
          starred: Boolean(ann.starred),
          runState: state.runState || "RUN_STATE_IDLE",
        };
      });
      source = "api+sqlite";
    } catch {
      items = [];
    }
  }

  if (items.length === 0 && rowsById.size > 0) {
    const annDir = path.join(ANTIGRAVITY_DIR, "annotations");
    for (const row of rowsById.values()) {
      const ann = parsePbtxtAnnotation(path.join(annDir, `${row.id}.pbtxt`));
      const title = String(ann.title || row.title || row.preview || "(untitled)").trim();
      items.push({
        id: row.id,
        title,
        summary: String(row.preview || "").trim(),
        projectId: row.projectId,
        projectLabel: resolveProjectLabel(row.projectId, row.workspaceName, projectNames),
        isCurrentProject: Boolean(CURRENT_PROJECT_ID && row.projectId === CURRENT_PROJECT_ID),
        updateTime: row.updateTime,
        createTime: row.lastUserInputTime || row.updateTime,
        stepCount: row.stepCount,
        archived: ann.archived,
        pinned: ann.pinned,
        starred: ann.starred,
        runState: row.status === "CASCADE_RUN_STATUS_RUNNING" ? "RUN_STATE_RUNNING" : "RUN_STATE_IDLE",
      });
    }
    source = "sqlite";
  }

  items.sort((a, b) => (b.updateTime || "").localeCompare(a.updateTime || ""));
  return { items, source, subagentCount, canMutate: canCallApi() };
}

function filterConversations(items, opts = {}) {
  const q = String(opts.search || "").trim().toLowerCase();
  const project = String(opts.project || "").trim();
  const month = String(opts.month || "").trim();
  const includeArchived = opts.includeArchived !== false;
  const archivedOnly = Boolean(opts.archivedOnly);
  const limit = Number(opts.limit || 0);

  let out = items.filter((c) => {
    if (archivedOnly && !c.archived) return false;
    if (!includeArchived && c.archived) return false;

    if (project === "current") {
      if (!c.isCurrentProject) return false;
    } else if (project === "none") {
      if (c.projectId) return false;
    } else if (project && c.projectId !== project && c.projectLabel !== project) {
      return false;
    }

    if (month) {
      const m = (c.updateTime || "").slice(0, 7);
      if (m !== month) return false;
    }

    if (q) {
      const hay = `${c.title} ${c.summary} ${c.projectLabel} ${c.projectId} ${c.id}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (limit > 0) {
    out = out.slice(0, limit);
  }
  return out;
}

function escapeMd(text) {
  return String(text || "")
    .replace(/[\r\n]+/g, " ")
    .replace(/\$/g, "\\$")
    .replace(/\[/g, "\\[")
    .replace(/\]/g, "\\]")
    .replace(/\|/g, "\\|")
    .trim();
}

function formatLocalDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 16).replace("T", " ");
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatMarkdownList(filtered, total) {
  const lines = [`Found **${filtered.length}** of **${total}** conversations:`, ""];
  for (const c of filtered) {
    const dt = formatLocalDate(c.updateTime);
    const title = escapeMd(c.title.length > 90 ? `${c.title.slice(0, 87)}...` : c.title);
    const flags = [];
    if (c.pinned) flags.push("pinned");
    if (c.starred) flags.push("starred");
    if (c.archived) flags.push("archived");
    const suffix = flags.length ? ` _[${flags.join(", ")}]_` : "";
    lines.push(`- \`${dt}\` — [${title}](conversation://${c.id}) · ${c.projectLabel}${suffix}`);
  }
  return lines.join("\n");
}

function extractUserRequest(rawContent) {
  const text = String(rawContent || "");
  const m = text.match(/<USER_REQUEST>\s*([\s\S]*?)\s*<\/USER_REQUEST>/);
  if (m) return m[1].trim();
  return text.replace(/<ADDITIONAL_METADATA>[\s\S]*$/m, "").trim();
}

function readTranscript(conversationId, maxMessages = 80) {
  if (!/^[0-9a-f-]{8,64}$/i.test(conversationId)) {
    throw new Error("Invalid conversationId format");
  }

  const transcriptPath = path.join(
    ANTIGRAVITY_DIR,
    "brain",
    conversationId,
    ".system_generated",
    "logs",
    "transcript.jsonl"
  );

  const messages = [];
  let source = "transcript";

  if (fs.existsSync(transcriptPath)) {
    const raw = fs.readFileSync(transcriptPath, "utf-8");
    const lines = raw.split(/\r?\n/);
    for (const line of lines) {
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
            text: text.length > 6000 ? `${text.slice(0, 6000)}\n…[truncated]` : text,
          });
        }
      } else if (obj.type === "PLANNER_RESPONSE" && obj.content) {
        const text = String(obj.content).trim();
        if (text) {
          messages.push({
            role: "assistant",
            createdAt: normalizeIsoTimestamp(obj.created_at || ""),
            model: obj.model || "",
            text: text.length > 8000 ? `${text.slice(0, 8000)}\n…[truncated]` : text,
          });
        }
      }
    }
  } else {
    source = "fts_index";
    const dbPath = path.join(ANTIGRAVITY_DIR, "conversation_summaries.db");
    if (fs.existsSync(dbPath)) {
      let db;
      try {
        db = new DatabaseSync(dbPath, { readOnly: true });
        const rows = db
          .prepare(
            `SELECT chunk_index, user_body, agent_body
             FROM conversations_fts
             WHERE conversation_id = ?
             ORDER BY chunk_index ASC`
          )
          .all(conversationId);
        for (const r of rows) {
          const u = String(r.user_body || "").trim();
          const a = String(r.agent_body || "").trim();
          if (u) {
            messages.push({
              role: "user",
              createdAt: "",
              text: u.length > 6000 ? `${u.slice(0, 6000)}\n…[truncated]` : u,
            });
          }
          if (a) {
            messages.push({
              role: "assistant",
              createdAt: "",
              text: a.length > 8000 ? `${a.slice(0, 8000)}\n…[truncated]` : a,
            });
          }
        }
      } catch {
        // ignore
      } finally {
        try {
          db?.close();
        } catch {
          // ignore
        }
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
    source,
    totalMessages,
    truncated: totalMessages > sliced.length,
    messages: sliced,
  };
}

function loadAppHtml() {
  const htmlPath =
    process.env.CHATS_BROWSER_APP_HTML || path.join(__dirname, "app.html");
  if (!fs.existsSync(htmlPath)) {
    throw new Error(`MCP App HTML not found at ${htmlPath}`);
  }
  return fs.readFileSync(htmlPath, "utf-8");
}

function buildFacets(items) {
  const projectMap = new Map();
  const monthMap = new Map();
  let archivedCount = 0;

  for (const c of items) {
    if (c.archived) archivedCount += 1;
    const pKey = c.projectId || "__none__";
    const existing = projectMap.get(pKey);
    if (existing) {
      existing.count += 1;
    } else {
      projectMap.set(pKey, {
        id: c.projectId || "none",
        label: c.projectLabel,
        isCurrent: c.isCurrentProject,
        count: 1,
      });
    }
    const m = (c.updateTime || "").slice(0, 7);
    if (m) {
      monthMap.set(m, (monthMap.get(m) || 0) + 1);
    }
  }

  const projects = [...projectMap.values()].sort((a, b) => {
    if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
    return b.count - a.count;
  });
  const months = [...monthMap.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([month, count]) => ({ month, count }));

  return { projects, months, archivedCount };
}

const server = new McpServer({
  name: "chats-browser",
  version: "0.1.0",
});

server.registerResource(
  "chats-browser-app",
  APP_URI,
  {
    title: "Chats Browser UI",
    description: "Interactive Antigravity local conversation browser and transcript viewer.",
    mimeType: APP_MIME,
    _meta: {
      ui: {
        prefersBorder: false,
      },
    },
  },
  async () => ({
    contents: [
      {
        uri: APP_URI,
        mimeType: APP_MIME,
        text: loadAppHtml(),
      },
    ],
  })
);

server.registerTool(
  "open_chats_browser",
  {
    title: "Chats Browser",
    description:
      "Opens the interactive Chats Browser MCP App in the side pane or sidebar with all local Antigravity conversations (excluding subagents).",
    inputSchema: {
      search: z.string().optional().describe("Optional initial search query"),
      project: z
        .string()
        .optional()
        .describe("Optional projectId, project label, 'current', or 'none'"),
      month: z.string().optional().describe("Optional YYYY-MM month filter"),
    },
    _meta: {
      ui: {
        resourceUri: APP_URI,
      },
      "com.google.antigravity/ui": {
        entrypoints: [
          { type: "aux_pane", title: "Chats Browser" },
          { type: "global", title: "Chats Browser" },
        ],
      },
    },
  },
  async (args = {}) => {
    const { items, source, subagentCount, canMutate } = await fetchAllConversations();
    const facets = buildFacets(items);
    const filtered = filterConversations(items, {
      search: args.search,
      project: args.project,
      month: args.month,
      includeArchived: true,
    });

    const previewList = filtered.slice(0, 15);
    const textSummary = [
      `Opened **Chats Browser** (${filtered.length} matching / ${items.length} total conversations).`,
      "",
      formatMarkdownList(previewList, items.length),
    ].join("\n");

    return {
      content: [{ type: "text", text: textSummary }],
      structuredContent: {
        total: items.length,
        source,
        subagentCount,
        canMutate,
        initialFilter: {
          search: args.search || "",
          project: args.project || "",
          month: args.month || "",
        },
        facets,
        conversations: items,
      },
    };
  }
);

server.registerTool(
  "list_conversations",
  {
    title: "List Local Conversations",
    description:
      "Lists local Antigravity conversations (excluding subagents) with clickable conversation:// links, plus optional search, project, month, archive, and limit filters.",
    inputSchema: {
      search: z.string().optional().describe("Case-insensitive filter on title, summary, project, or ID"),
      project: z.string().optional().describe("Filter by projectId, folder name, 'current', or 'none'"),
      month: z.string().optional().describe("Filter by YYYY-MM month"),
      includeArchived: z.boolean().optional().describe("Include archived conversations (default true)"),
      archivedOnly: z.boolean().optional().describe("Return only archived conversations"),
      limit: z.number().int().min(0).max(500).optional().describe("Max rows to return (default 30 for model; 0 = all)"),
    },
    _meta: {
      ui: {
        visibility: ["model", "app"],
      },
    },
  },
  async (args = {}) => {
    const { items, source, subagentCount, canMutate } = await fetchAllConversations();
    const facets = buildFacets(items);
    const limit = args.limit === undefined ? 30 : args.limit;
    const filtered = filterConversations(items, {
      search: args.search,
      project: args.project,
      month: args.month,
      includeArchived: args.includeArchived,
      archivedOnly: args.archivedOnly,
      limit,
    });

    return {
      content: [{ type: "text", text: formatMarkdownList(filtered, items.length) }],
      structuredContent: {
        total: items.length,
        matched: filtered.length,
        source,
        subagentCount,
        canMutate,
        facets,
        conversations: filtered,
      },
    };
  }
);

server.registerTool(
  "get_transcript",
  {
    title: "Get Conversation Transcript",
    description:
      "Reads user prompts and assistant replies from a local Antigravity conversation by conversationId.",
    inputSchema: {
      conversationId: z.string().describe("Conversation UUID"),
      maxMessages: z.number().int().min(1).max(200).optional().describe("Maximum recent messages to return (default 80)"),
    },
    _meta: {
      ui: {
        visibility: ["model", "app"],
      },
    },
  },
  async ({ conversationId, maxMessages = 80 }) => {
    const data = readTranscript(conversationId, maxMessages);
    const md = data.messages.length
      ? data.messages
          .map((m) => `**${m.role === "user" ? "User" : "Assistant"}:**\n${m.text}`)
          .join("\n\n---\n\n")
      : "No transcript messages found for this conversation.";

    return {
      content: [{ type: "text", text: md }],
      structuredContent: data,
    };
  }
);

server.registerTool(
  "update_conversation",
  {
    title: "Update Conversation Annotations",
    description: "Updates archived, pinned, starred, or title annotations via ConversationService.",
    inputSchema: {
      conversationId: z.string().describe("Conversation UUID"),
      archived: z.boolean().optional(),
      pinned: z.boolean().optional(),
      starred: z.boolean().optional(),
      title: z.string().optional(),
    },
    _meta: {
      ui: {
        visibility: ["app"],
      },
    },
  },
  async ({ conversationId, archived, pinned, starred, title }) => {
    const annotations = {};
    if (archived !== undefined) annotations.archived = archived;
    if (pinned !== undefined) annotations.pinned = pinned;
    if (starred !== undefined) annotations.starred = starred;
    if (title !== undefined) annotations.title = title;

    const updated = await callConversationService("UpdateConversation", {
      conversationId,
      annotations,
    });

    return {
      content: [{ type: "text", text: `Updated conversation ${conversationId}` }],
      structuredContent: { ok: true, conversation: updated },
    };
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
