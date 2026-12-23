"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const readline = require("node:readline");

// Claude Code stores every chat as ~/.claude/projects/<encoded-cwd>/<session-id>.jsonl.
// Files can reach hundreds of MB (they hold API request blobs, snapshots, tool results),
// so the list view reads only the head and the tail of each file and caches the result.
const HEAD_BYTES = 256 * 1024;
const TAIL_START_BYTES = 256 * 1024;
const TAIL_MAX_BYTES = 8 * 1024 * 1024;
const CONCURRENCY = 8;

const summaryCache = new Map();

function resolveDataDir(custom) {
  const raw = (custom || "").trim();
  if (raw) {
    if (raw === "~" || raw.startsWith("~/") || raw.startsWith("~\\")) {
      return path.join(os.homedir(), raw.slice(1));
    }
    return raw;
  }
  return process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), ".claude");
}

// ---------------------------------------------------------------------------
// Line / message parsing
// ---------------------------------------------------------------------------

const TITLE_LINE_RE = /^\{"type":"(ai-title|custom-title)"/;

function stripNoise(text) {
  return text
    .replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, "")
    .replace(/<local-command-caveat>[\s\S]*?<\/local-command-caveat>/g, "")
    .replace(/<ide_opened_file>[\s\S]*?<\/ide_opened_file>/g, "")
    .replace(/<ide_selection>[\s\S]*?<\/ide_selection>/g, "")
    .trim();
}

function cleanUserString(raw) {
  if (typeof raw !== "string") return "";
  if (/^<local-command-(stdout|stderr)>/.test(raw)) return "";
  const nameMatch = raw.match(/<command-name>([\s\S]*?)<\/command-name>/);
  if (nameMatch) {
    const argsMatch = raw.match(/<command-args>([\s\S]*?)<\/command-args>/);
    return `${nameMatch[1].trim()} ${argsMatch ? argsMatch[1].trim() : ""}`.trim();
  }
  return stripNoise(raw);
}

function extractUserText(content) {
  if (typeof content === "string") return cleanUserString(content);
  if (!Array.isArray(content)) return "";
  const parts = [];
  let hasImage = false;
  for (const block of content) {
    if (!block) continue;
    if (block.type === "text" && typeof block.text === "string") {
      const t = cleanUserString(block.text);
      if (t) parts.push(t);
    } else if (block.type === "image") {
      hasImage = true;
    }
  }
  if (!parts.length && hasImage) return "[image]";
  return parts.join("\n");
}

function extractAssistantText(content) {
  if (typeof content === "string") return content.trim();
  if (!Array.isArray(content)) return "";
  const parts = [];
  for (const block of content) {
    if (block && block.type === "text" && typeof block.text === "string" && block.text.trim()) {
      parts.push(block.text.trim());
    }
  }
  return parts.join("\n\n");
}

function extractMessage(o) {
  if (!o || (o.type !== "user" && o.type !== "assistant") || !o.message) return null;
  if (o.isMeta || o.isSidechain || o.isCompactSummary) return null;
  const text =
    o.type === "user"
      ? extractUserText(o.message.content)
      : extractAssistantText(o.message.content);
  if (!text) return null;
  const msg = { role: o.type, text, timestamp: o.timestamp || "" };
  if (o.type === "assistant" && o.message.model && o.message.model !== "<synthetic>") {
    msg.model = o.message.model;
  }
  return msg;
}

// One assistant turn is written as several records (text between tool calls).
// keepOnlyLast=true keeps the final text of the turn (list preview);
// otherwise the pieces are joined (full transcript).
function mergeTurns(messages, keepOnlyLast) {
  const out = [];
  for (const m of messages) {
    const prev = out[out.length - 1];
    if (prev && prev.role === "assistant" && m.role === "assistant") {
      if (keepOnlyLast) out[out.length - 1] = m;
      else out[out.length - 1] = { ...prev, text: `${prev.text}\n\n${m.text}`, timestamp: m.timestamp };
    } else {
      out.push(m);
    }
  }
  return out;
}

function isMessageCandidate(line) {
  return !line.startsWith('{"type":"') && line.includes('"message":{');
}

function parseMessageLine(line) {
  if (!line || !isMessageCandidate(line)) return null;
  try {
    return extractMessage(JSON.parse(line));
  } catch {
    return null;
  }
}

function scanLines(lines) {
  const out = { messages: [], aiTitle: "", customTitle: "", cwd: "" };
  for (const line of lines) {
    if (!line) continue;
    if (TITLE_LINE_RE.test(line)) {
      try {
        const o = JSON.parse(line);
        if (o.type === "ai-title" && o.aiTitle) out.aiTitle = String(o.aiTitle);
        if (o.type === "custom-title" && o.customTitle) out.customTitle = String(o.customTitle);
      } catch {
        /* ignore broken line */
      }
      continue;
    }
    if (!isMessageCandidate(line)) continue;
    let o;
    try {
      o = JSON.parse(line);
    } catch {
      continue;
    }
    if (o && o.cwd) out.cwd = String(o.cwd);
    const msg = extractMessage(o);
    if (msg) out.messages.push(msg);
  }
  out.messages = mergeTurns(out.messages, true);
  return out;
}

function splitLines(text, { dropFirst = false, dropLast = false } = {}) {
  const lines = text.split("\n");
  if (dropFirst) lines.shift();
  if (dropLast) lines.pop();
  return lines.map((l) => (l.endsWith("\r") ? l.slice(0, -1) : l));
}

async function readText(fh, start, length) {
  const buf = Buffer.alloc(length);
  let read = 0;
  while (read < length) {
    const { bytesRead } = await fh.read(buf, read, length - read, start + read);
    if (bytesRead === 0) break;
    read += bytesRead;
  }
  return buf.toString("utf8", 0, read);
}

// ---------------------------------------------------------------------------
// Presentation helpers
// ---------------------------------------------------------------------------

function oneLine(text) {
  return String(text || "").replace(/\s+/g, " ").trim();
}

// Keeps the first `startLen` and the last `endLen` characters of a long text.
// Short text (<= startLen + endLen) is returned whole; a zero length drops that part.
// The "[...]" marker is padded with `gapSpaces` non-breaking spaces on the sides that have text.
function truncate(text, startLen, endLen, gapSpaces) {
  const t = oneLine(text);
  if (t.length <= startLen + endLen) return t;
  const head = startLen > 0 ? t.slice(0, startLen).trimEnd() : "";
  const tail = endLen > 0 ? t.slice(t.length - endLen).trimStart() : "";
  // "[...]" is easier to notice than a lone "…"; the sidebar highlights it.
  const pad = "\u00a0".repeat(Math.max(0, gapSpaces));
  return `${head ? head + pad : ""}[...]${tail ? pad + tail : ""}`;
}

function baseName(p) {
  const parts = String(p || "").split(/[\\/]+/).filter(Boolean);
  return parts.length ? parts[parts.length - 1] : "";
}

function lastSegments(p, n) {
  const parts = String(p || "").split(/[\\/]+/).filter(Boolean);
  return parts.slice(-n).join("/");
}

// ---------------------------------------------------------------------------
// Chat summaries (list view)
// ---------------------------------------------------------------------------

async function summarizeFile(filePath, projectKey, stat, opts) {
  const need = opts.previewMessages;
  const fh = await fs.promises.open(filePath, "r");
  try {
    const size = stat.size;
    const headLen = Math.min(size, HEAD_BYTES);
    const head = scanLines(
      splitLines(await readText(fh, 0, headLen), { dropLast: headLen < size })
    );

    let tail;
    let win = Math.min(size, TAIL_START_BYTES);
    for (;;) {
      const start = size - win;
      tail = scanLines(splitLines(await readText(fh, start, win), { dropFirst: start > 0 }));
      if (tail.messages.length >= need || win >= size || win >= TAIL_MAX_BYTES) break;
      win = Math.min(size, Math.min(win * 2, TAIL_MAX_BYTES));
    }

    const source = tail.messages.length ? tail.messages : head.messages;
    if (!source.length) return null;

    const id = path.basename(filePath, ".jsonl");
    const firstUser = head.messages.find((m) => m.role === "user");
    const title =
      oneLine(tail.customTitle || head.customTitle) ||
      oneLine(tail.aiTitle || head.aiTitle) ||
      (firstUser ? truncate(firstUser.text, 100, 0, 1) : "") ||
      id;

    const cwd = head.cwd || tail.cwd || "";
    const preview = source.slice(-need).map((m) => ({
      role: m.role,
      text: truncate(m.text, opts.previewStartLength, opts.previewEndLength, opts.previewGapSpaces),
      timestamp: m.timestamp,
    }));
    const last = source[source.length - 1];
    const updateTime = last.timestamp || new Date(stat.mtimeMs).toISOString();

    return {
      id,
      title,
      projectKey,
      cwd,
      projectLabel: baseName(cwd) || projectKey,
      filePath,
      size,
      updateTime,
      lastRole: last.role,
      preview,
    };
  } finally {
    await fh.close();
  }
}

async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      try {
        results[i] = await fn(items[i]);
      } catch {
        results[i] = null;
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

async function loadConversations(customDataDir, options = {}) {
  const len = (v, def) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(5000, Math.max(0, Math.round(n))) : def;
  };
  const opts = {
    previewMessages: Math.max(1, options.previewMessages || 2),
    previewStartLength: len(options.previewStartLength, 500),
    previewEndLength: len(options.previewEndLength, 500),
    previewGapSpaces: Math.min(20, len(options.previewGapSpaces, 5)),
  };
  // Both parts disabled would show nothing: fall back to the end of the message.
  if (opts.previewStartLength + opts.previewEndLength === 0) opts.previewEndLength = 500;
  const dataDir = resolveDataDir(customDataDir);
  const projectsDir = path.join(dataDir, "projects");

  let folders;
  try {
    folders = await fs.promises.readdir(projectsDir, { withFileTypes: true });
  } catch {
    return { dataDir, projectsDir, items: [], facets: { projects: [] }, missing: true };
  }

  const files = [];
  for (const dirent of folders) {
    if (!dirent.isDirectory()) continue;
    const dir = path.join(projectsDir, dirent.name);
    let entries;
    try {
      entries = await fs.promises.readdir(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const e of entries) {
      if (e.isFile() && e.name.endsWith(".jsonl")) {
        files.push({ filePath: path.join(dir, e.name), projectKey: dirent.name });
      }
    }
  }

  const cacheKeyOpts = `${opts.previewMessages}:${opts.previewStartLength}:${opts.previewEndLength}:${opts.previewGapSpaces}`;
  const livePaths = new Set(files.map((f) => f.filePath));
  for (const key of summaryCache.keys()) {
    if (!livePaths.has(key)) summaryCache.delete(key);
  }

  const summaries = await mapLimit(files, CONCURRENCY, async (f) => {
    const stat = await fs.promises.stat(f.filePath);
    const cached = summaryCache.get(f.filePath);
    if (
      cached &&
      cached.mtimeMs === stat.mtimeMs &&
      cached.size === stat.size &&
      cached.opts === cacheKeyOpts
    ) {
      return cached.summary;
    }
    const summary = await summarizeFile(f.filePath, f.projectKey, stat, opts);
    summaryCache.set(f.filePath, {
      mtimeMs: stat.mtimeMs,
      size: stat.size,
      opts: cacheKeyOpts,
      summary,
    });
    return summary;
  });

  const items = summaries.filter(Boolean);
  items.sort((a, b) => (a.updateTime < b.updateTime ? 1 : a.updateTime > b.updateTime ? -1 : 0));

  return { dataDir, projectsDir, items, facets: buildFacets(items), missing: false };
}

function buildFacets(items) {
  const byKey = new Map();
  for (const c of items) {
    let f = byKey.get(c.projectKey);
    if (!f) {
      f = { key: c.projectKey, label: c.projectLabel, cwd: c.cwd, count: 0 };
      byKey.set(c.projectKey, f);
    }
    f.count++;
    if (!f.cwd && c.cwd) {
      f.cwd = c.cwd;
      f.label = c.projectLabel;
    }
  }
  const projects = [...byKey.values()];

  // Two different folders with the same last segment: disambiguate with the parent folder.
  const labelCount = new Map();
  for (const p of projects) labelCount.set(p.label, (labelCount.get(p.label) || 0) + 1);
  for (const p of projects) {
    if (labelCount.get(p.label) > 1 && p.cwd) p.label = lastSegments(p.cwd, 2);
  }
  const labelByKey = new Map(projects.map((p) => [p.key, p.label]));
  for (const c of items) c.projectLabel = labelByKey.get(c.projectKey) || c.projectLabel;

  projects.sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: "base" }));
  return { projects: projects.map(({ key, label, count }) => ({ key, label, count })) };
}

// ---------------------------------------------------------------------------
// Full transcript (streamed: only the last N messages are kept in memory)
// ---------------------------------------------------------------------------

async function loadTranscript(filePath, maxMessages) {
  const limit = Math.max(1, maxMessages || 200);
  const stream = fs.createReadStream(filePath, { encoding: "utf8" });
  const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });
  const messages = [];
  let total = 0;
  try {
    for await (const line of rl) {
      const msg = parseMessageLine(line);
      if (!msg) continue;
      const prev = messages[messages.length - 1];
      if (prev && prev.role === "assistant" && msg.role === "assistant") {
        messages[messages.length - 1] = {
          ...prev,
          text: `${prev.text}\n\n${msg.text}`,
          timestamp: msg.timestamp,
        };
        continue;
      }
      total++;
      messages.push(msg);
      if (messages.length > limit) messages.shift();
    }
  } finally {
    rl.close();
    stream.destroy();
  }
  return { messages, totalMessages: total, truncated: total > messages.length };
}

module.exports = {
  resolveDataDir,
  loadConversations,
  loadTranscript,
};
