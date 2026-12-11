import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from "@modelcontextprotocol/ext-apps";

interface ConversationItem {
  id: string;
  title: string;
  summary: string;
  projectId: string;
  projectLabel: string;
  isCurrentProject: boolean;
  updateTime: string;
  createTime: string;
  stepCount: number;
  archived: boolean;
  pinned: boolean;
  starred: boolean;
  runState: string;
}

interface Facets {
  projects: Array<{ id: string; label: string; isCurrent: boolean; count: number }>;
  months: Array<{ month: string; count: number }>;
  archivedCount: number;
}

interface TranscriptMessage {
  role: "user" | "assistant";
  createdAt: string;
  model?: string;
  text: string;
}

interface TranscriptPayload {
  conversationId: string;
  source: string;
  totalMessages: number;
  truncated: boolean;
  messages: TranscriptMessage[];
}

interface StatePayload {
  total: number;
  source: string;
  subagentCount: number;
  canMutate: boolean;
  initialFilter?: { search?: string; project?: string; month?: string };
  facets: Facets;
  conversations: ConversationItem[];
}

const app = new App({ name: "Chats Browser", version: "0.1.0" }, {});

let allConversations: ConversationItem[] = [];
let facets: Facets = { projects: [], months: [], archivedCount: 0 };
let canMutate = false;
let canSendMessage = false;
let selectedId: string | null = null;
let dataSource = "";
let subagentCount = 0;

let filterSearch = "";
let filterProject = "";
let filterMonth = "";
let filterArchive: "active" | "all" | "archived" = "all";

const $ = <T extends HTMLElement>(id: string): T =>
  document.getElementById(id) as T;

const searchInput = $<HTMLInputElement>("search-input");
const projectSelect = $<HTMLSelectElement>("project-select");
const monthSelect = $<HTMLSelectElement>("month-select");
const archiveSelect = $<HTMLSelectElement>("archive-select");
const refreshBtn = $<HTMLButtonElement>("refresh-btn");
const statsEl = $<HTMLDivElement>("stats-bar");
const listEl = $<HTMLDivElement>("chat-list");
const detailEmpty = $<HTMLDivElement>("detail-empty");
const detailBody = $<HTMLDivElement>("detail-body");
const detailTitle = $<HTMLDivElement>("detail-title");
const detailMeta = $<HTMLDivElement>("detail-meta");
const messagesEl = $<HTMLDivElement>("messages");
const sendLinkBtn = $<HTMLButtonElement>("send-link-btn");
const copyLinkBtn = $<HTMLButtonElement>("copy-link-btn");
const archiveBtn = $<HTMLButtonElement>("archive-btn");
const backBtn = $<HTMLButtonElement>("back-btn");
const toastEl = $<HTMLDivElement>("toast");

let toastTimer: number | undefined;
function showToast(msg: string) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  if (toastTimer) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove("show"), 2200);
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatDate(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 16).replace("T", " ");
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatShortDate(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(5, 16).replace("T", " ");
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function getFiltered(): ConversationItem[] {
  const q = filterSearch.trim().toLowerCase();
  return allConversations.filter((c) => {
    if (filterArchive === "active" && c.archived) return false;
    if (filterArchive === "archived" && !c.archived) return false;

    if (filterProject === "none") {
      if (c.projectId) return false;
    } else if (filterProject && c.projectId !== filterProject) {
      return false;
    }

    if (filterMonth && (c.updateTime || "").slice(0, 7) !== filterMonth) {
      return false;
    }

    if (q) {
      const hay = `${c.title} ${c.summary} ${c.projectLabel} ${c.id}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function populateSelects() {
  const prevProj = filterProject;
  projectSelect.innerHTML = `<option value="">All projects (${allConversations.length})</option>`;
  for (const p of facets.projects) {
    const opt = document.createElement("option");
    opt.value = p.id;
    const tag = p.isCurrent ? " ★" : "";
    opt.textContent = `${p.label}${tag} (${p.count})`;
    projectSelect.appendChild(opt);
  }
  projectSelect.value = prevProj;

  const prevMonth = filterMonth;
  monthSelect.innerHTML = `<option value="">All months</option>`;
  for (const m of facets.months) {
    const opt = document.createElement("option");
    opt.value = m.month;
    opt.textContent = `${m.month} (${m.count})`;
    monthSelect.appendChild(opt);
  }
  monthSelect.value = prevMonth;
}

function renderList() {
  const items = getFiltered();
  const subNote =
    subagentCount > 0 ? ` · ${subagentCount} subagents hidden` : "";
  statsEl.textContent = `Showing ${items.length} of ${allConversations.length} chats (${dataSource || "local"}${subNote})`;

  if (items.length === 0) {
    listEl.innerHTML = `<div class="empty-state">No conversations match the current filter.</div>`;
    return;
  }

  const byMonth = new Map<string, ConversationItem[]>();
  for (const item of items) {
    const key = (item.updateTime || "").slice(0, 7) || "Unknown";
    const arr = byMonth.get(key) || [];
    arr.push(item);
    byMonth.set(key, arr);
  }

  const fragments: string[] = [];
  for (const [month, group] of byMonth.entries()) {
    fragments.push(
      `<div class="month-header"><span>${escapeHtml(month)}</span><span class="badge">${group.length}</span></div>`
    );
    for (const c of group) {
      const activeCls = c.id === selectedId ? " active" : "";
      const archBadge = c.archived
        ? `<span class="pill pill-archived">archived</span>`
        : "";
      const pinBadge = c.pinned
        ? `<span class="pill pill-pinned">pinned</span>`
        : "";
      fragments.push(`
        <button class="chat-row${activeCls}" data-id="${escapeHtml(c.id)}" type="button">
          <div class="row-top">
            <span class="row-title">${escapeHtml(c.title || "(untitled)")}</span>
            <span class="row-date">${escapeHtml(formatShortDate(c.updateTime))}</span>
          </div>
          <div class="row-meta">
            <span class="pill">${escapeHtml(c.projectLabel)}</span>
            ${pinBadge}${archBadge}
          </div>
        </button>
      `);
    }
  }

  listEl.innerHTML = fragments.join("");
}

async function selectConversation(id: string) {
  const item = allConversations.find((c) => c.id === id);
  if (!item) return;

  selectedId = id;
  renderList();

  document.body.classList.add("has-selection");
  detailEmpty.style.display = "none";
  detailBody.style.display = "flex";

  detailTitle.textContent = item.title || "(untitled)";
  const flags = [
    formatDate(item.updateTime),
    item.projectLabel,
    item.stepCount ? `${item.stepCount} steps` : "",
    item.archived ? "archived" : "",
  ].filter(Boolean);
  detailMeta.textContent = flags.join(" · ");

  sendLinkBtn.style.display = canSendMessage ? "inline-flex" : "none";
  archiveBtn.style.display = canMutate ? "inline-flex" : "none";
  archiveBtn.textContent = item.archived ? "Unarchive" : "Archive";

  messagesEl.innerHTML = `<div class="loading">Loading transcript…</div>`;

  try {
    const res = await app.callServerTool({
      name: "get_transcript",
      arguments: { conversationId: id, maxMessages: 80 },
    });
    const payload = (res as { structuredContent?: TranscriptPayload })
      .structuredContent;
    if (!payload || !payload.messages || payload.messages.length === 0) {
      messagesEl.innerHTML = `<div class="empty-state">No transcript messages found for this chat.</div>`;
      return;
    }

    const parts: string[] = [];
    if (payload.truncated) {
      parts.push(
        `<div class="notice">Showing last ${payload.messages.length} of ${payload.totalMessages} messages (${escapeHtml(payload.source)}).</div>`
      );
    }
    for (const m of payload.messages) {
      const roleCls = m.role === "user" ? "msg-user" : "msg-assistant";
      const label = m.role === "user" ? "You" : m.model ? `Assistant (${m.model})` : "Assistant";
      const ts = m.createdAt ? ` · ${formatDate(m.createdAt)}` : "";
      parts.push(`
        <div class="msg ${roleCls}">
          <div class="msg-head">${escapeHtml(label)}${escapeHtml(ts)}</div>
          <pre class="msg-text">${escapeHtml(m.text)}</pre>
        </div>
      `);
    }
    messagesEl.innerHTML = parts.join("");
    messagesEl.scrollTop = 0;
  } catch (err) {
    messagesEl.innerHTML = `<div class="empty-state">Failed to load transcript: ${escapeHtml(String(err))}</div>`;
  }
}

function applyPayload(data: StatePayload | undefined) {
  if (!data) return;
  allConversations = Array.isArray(data.conversations) ? data.conversations : [];
  facets = data.facets || { projects: [], months: [], archivedCount: 0 };
  canMutate = Boolean(data.canMutate);
  dataSource = data.source || "";
  subagentCount = Number(data.subagentCount || 0);

  if (data.initialFilter) {
    if (data.initialFilter.search !== undefined) {
      filterSearch = data.initialFilter.search;
      searchInput.value = filterSearch;
    }
    if (data.initialFilter.project !== undefined) {
      filterProject = data.initialFilter.project;
    }
    if (data.initialFilter.month !== undefined) {
      filterMonth = data.initialFilter.month;
    }
  }

  populateSelects();
  renderList();

  if (selectedId && allConversations.some((c) => c.id === selectedId)) {
    const item = allConversations.find((c) => c.id === selectedId)!;
    archiveBtn.textContent = item.archived ? "Unarchive" : "Archive";
  }
}

async function refreshList() {
  refreshBtn.disabled = true;
  try {
    const res = await app.callServerTool({
      name: "list_conversations",
      arguments: { includeArchived: true, limit: 0 },
    });
    const payload = (res as { structuredContent?: StatePayload }).structuredContent;
    if (payload) {
      applyPayload(payload);
      showToast(`Refreshed (${payload.total} chats)`);
    }
  } catch (err) {
    showToast(`Refresh failed: ${String(err)}`);
  } finally {
    refreshBtn.disabled = false;
  }
}

listEl.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>(".chat-row");
  if (!btn) return;
  const id = btn.dataset.id;
  if (id) void selectConversation(id);
});

searchInput.addEventListener("input", () => {
  filterSearch = searchInput.value;
  renderList();
});

projectSelect.addEventListener("change", () => {
  filterProject = projectSelect.value;
  renderList();
});

monthSelect.addEventListener("change", () => {
  filterMonth = monthSelect.value;
  renderList();
});

archiveSelect.addEventListener("change", () => {
  filterArchive = archiveSelect.value as "active" | "all" | "archived";
  renderList();
});

refreshBtn.addEventListener("click", () => {
  void refreshList();
});

backBtn.addEventListener("click", () => {
  document.body.classList.remove("has-selection");
});

copyLinkBtn.addEventListener("click", async () => {
  const item = allConversations.find((c) => c.id === selectedId);
  if (!item) return;
  const safeTitle = item.title.replace(/[\[\]\r\n]/g, " ").trim() || "Chat";
  const mdLink = `[${safeTitle}](conversation://${item.id})`;
  try {
    await navigator.clipboard.writeText(mdLink);
    showToast("Copied Markdown link!");
  } catch {
    const ta = document.createElement("textarea");
    ta.value = mdLink;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
    showToast("Copied Markdown link!");
  }
});

sendLinkBtn.addEventListener("click", async () => {
  const item = allConversations.find((c) => c.id === selectedId);
  if (!item || !canSendMessage) return;
  sendLinkBtn.disabled = true;
  try {
    await app.sendMessage({
      role: "user",
      content: [
        {
          type: "text",
          text: `Open chat link: ${item.title} (${item.id})`,
        },
      ],
    });
    showToast("Sent clickable link request to chat!");
  } catch (err) {
    showToast(`Could not send message: ${String(err)}`);
  } finally {
    sendLinkBtn.disabled = false;
  }
});

archiveBtn.addEventListener("click", async () => {
  const item = allConversations.find((c) => c.id === selectedId);
  if (!item || !canMutate) return;
  archiveBtn.disabled = true;
  try {
    const nextArchived = !item.archived;
    await app.callServerTool({
      name: "update_conversation",
      arguments: { conversationId: item.id, archived: nextArchived },
    });
    item.archived = nextArchived;
    archiveBtn.textContent = item.archived ? "Unarchive" : "Archive";
    renderList();
    showToast(item.archived ? "Archived" : "Unarchived");
  } catch (err) {
    showToast(`Update failed: ${String(err)}`);
  } finally {
    archiveBtn.disabled = false;
  }
});

app.ontoolinput = () => {
  statsEl.textContent = "Loading conversations…";
};

app.ontoolresult = (result) => {
  const data = (result as { structuredContent?: StatePayload }).structuredContent;
  applyPayload(data);
};

app.onhostcontextchanged = (ctx) => {
  if (ctx.theme) applyDocumentTheme(ctx.theme);
  if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
};

async function init() {
  await app.connect();
  const ctx = app.getHostContext();
  if (ctx?.theme) applyDocumentTheme(ctx.theme);
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);

  const caps = app.getHostCapabilities() as Record<string, unknown> | undefined;
  canSendMessage = Boolean(caps && caps.message);
  sendLinkBtn.style.display = canSendMessage ? "inline-flex" : "none";

  window.setTimeout(() => {
    if (allConversations.length === 0) {
      void refreshList();
    }
  }, 400);
}

void init();
