"use strict";

const crypto = require("node:crypto");

function getNonce() {
  return crypto.randomBytes(16).toString("hex");
}

function buildSidebarHtml(webview) {
  const nonce = getNonce();
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}';" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Claude Chats</title>
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      height: 100%;
      width: 100%;
      background: var(--vscode-sideBar-background);
      color: var(--vscode-foreground);
      font-family: var(--vscode-font-family);
      font-size: var(--vscode-font-size, 13px);
      overflow: hidden;
    }
    .wrap { display: flex; flex-direction: column; height: 100%; }
    .controls {
      padding: 8px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      border-bottom: 1px solid var(--vscode-sideBarSectionHeader-border, rgba(128,128,128,0.2));
    }
    .controls input,
    .controls select {
      width: 100%;
      height: 26px;
      padding: 2px 7px;
      border-radius: 3px;
      border: 1px solid var(--vscode-input-border, rgba(128,128,128,0.35));
      background: var(--vscode-input-background);
      color: var(--vscode-input-foreground);
      font-family: inherit;
      font-size: 12px;
      outline: none;
    }
    .controls input:focus,
    .controls select:focus { border-color: var(--vscode-focusBorder); }
    .stats {
      padding: 4px 8px;
      font-size: 11px;
      color: var(--vscode-descriptionForeground);
      border-bottom: 1px solid var(--vscode-sideBarSectionHeader-border, rgba(128,128,128,0.14));
    }
    .list { flex: 1; overflow-y: auto; }
    .day-head {
      position: sticky;
      top: 0;
      z-index: 2;
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 4px 8px;
      font-size: 11px;
      font-weight: 600;
      background: var(--vscode-sideBarSectionHeader-background, var(--vscode-sideBar-background));
      color: var(--vscode-sideBarSectionHeader-foreground, var(--vscode-descriptionForeground));
      border-bottom: 1px solid var(--vscode-sideBarSectionHeader-border, rgba(128,128,128,0.16));
    }
    .badge {
      font-size: 10px;
      padding: 0 6px;
      border-radius: 999px;
      background: var(--vscode-badge-background);
      color: var(--vscode-badge-foreground);
    }
    .item {
      display: flex;
      align-items: flex-start;
      gap: 4px;
      width: 100%;
      border-bottom: 1px solid rgba(128,128,128,0.12);
      padding: 7px 6px 7px 8px;
      cursor: pointer;
    }
    .item:hover { background: var(--vscode-list-hoverBackground); }
    .item.active {
      background: var(--vscode-list-activeSelectionBackground);
      color: var(--vscode-list-activeSelectionForeground);
    }
    .item-body { flex: 1; min-width: 0; }
    .item-top {
      display: flex;
      justify-content: space-between;
      gap: 6px;
      align-items: baseline;
    }
    .item-title {
      font-size: 12.5px;
      font-weight: 600;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .item-date {
      font-size: 10.5px;
      color: var(--vscode-descriptionForeground);
      white-space: nowrap;
      flex-shrink: 0;
    }
    .item.active .item-date,
    .item.active .pill,
    .item.active .who { color: inherit; opacity: 0.85; }
    .item-meta {
      margin-top: 3px;
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      align-items: center;
    }
    .pill {
      font-size: 10px;
      padding: 1px 5px;
      border-radius: 3px;
      background: rgba(128,128,128,0.18);
      color: var(--vscode-descriptionForeground);
      max-width: 165px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .previews { margin-top: 5px; display: flex; flex-direction: column; gap: 3px; }
    .pv {
      font-size: 11.5px;
      line-height: 1.35;
      word-break: break-word;
      color: var(--vscode-descriptionForeground);
    }
    .item.active .pv { color: inherit; }
    .pv-user { color: var(--vscode-foreground); }
    .who {
      display: inline-block;
      min-width: 38px;
      font-size: 10px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.02em;
      color: var(--vscode-textLink-foreground);
    }
    .pv-user .who { color: var(--vscode-charts-green, #4caf50); }
    .gap {
      display: inline-block;
      margin: 0;
      padding: 0 5px;
      border-radius: 3px;
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 0.04em;
      color: var(--vscode-badge-foreground);
      background: var(--vscode-badge-background);
    }
    .actions { flex-shrink: 0; display: flex; flex-direction: column; gap: 2px; }
    .act-btn {
      width: 22px;
      height: 22px;
      border: 0;
      border-radius: 3px;
      background: transparent;
      color: var(--vscode-descriptionForeground);
      cursor: pointer;
      font-size: 12px;
      line-height: 22px;
      padding: 0;
      opacity: 0.6;
    }
    .item:hover .act-btn,
    .item.active .act-btn { opacity: 1; color: inherit; }
    .act-btn:hover { background: rgba(128,128,128,0.28); }
    .empty {
      padding: 18px 10px;
      text-align: center;
      color: var(--vscode-descriptionForeground);
      font-size: 12px;
      word-break: break-word;
    }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="controls">
      <input id="q" type="search" placeholder="Search chats (title, project, messages)…" />
      <select id="proj" title="Filter by project">
        <option value="">All projects</option>
      </select>
    </div>
    <div id="stats" class="stats">Loading…</div>
    <div id="list" class="list"></div>
  </div>
  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    let allItems = [];
    let facets = { projects: [] };
    let info = {};
    let activeId = "";

    const qEl = document.getElementById("q");
    const projEl = document.getElementById("proj");
    const statsEl = document.getElementById("stats");
    const listEl = document.getElementById("list");

    // Highlights the "[...]" gap marker between the start and the end of a long message.
    function fmtPreview(s) {
      return esc(s).replace("[...]", '<span class="gap">&middot;&middot;&middot;</span>');
    }
    function esc(s) {
      return String(s || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    const pad = (n) => String(n).padStart(2, "0");

    function dayKey(iso) {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return "Unknown";
      return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
    }

    function dayLabel(key) {
      if (key === "Unknown") return key;
      const now = new Date();
      const today = dayKey(now.toISOString());
      const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
      const yesterday = y.getFullYear() + "-" + pad(y.getMonth() + 1) + "-" + pad(y.getDate());
      if (key === today) return "Today";
      if (key === yesterday) return "Yesterday";
      return key;
    }

    function fmtTime(iso) {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return "";
      return pad(d.getHours()) + ":" + pad(d.getMinutes());
    }

    function populateFilters() {
      const prev = projEl.value;
      projEl.innerHTML = '<option value="">All projects (' + allItems.length + ')</option>';
      for (const p of facets.projects || []) {
        const opt = document.createElement("option");
        opt.value = p.key;
        opt.textContent = p.label + " (" + p.count + ")";
        projEl.appendChild(opt);
      }
      projEl.value = prev;
    }

    function matches(c, q) {
      const hay = [c.title, c.projectLabel, c.id]
        .concat((c.preview || []).map((m) => m.text))
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    }

    function render() {
      const q = qEl.value.trim().toLowerCase();
      const proj = projEl.value;

      const filtered = allItems.filter((c) => {
        if (proj && c.projectKey !== proj) return false;
        if (q && !matches(c, q)) return false;
        return true;
      });

      const scope = info.scope ? " · " + info.scope : "";
      statsEl.textContent = filtered.length + " / " + allItems.length + " chats" + scope;

      if (info.missing) {
        listEl.innerHTML = '<div class="empty">Claude Code data not found:<br>' + esc(info.projectsDir) +
          '<br>Set <b>claudeChats.dataDir</b> in Settings if it is stored elsewhere.</div>';
        return;
      }
      if (filtered.length === 0) {
        listEl.innerHTML = '<div class="empty">No conversations found.</div>';
        return;
      }

      const groups = new Map();
      for (const c of filtered) {
        const key = dayKey(c.updateTime);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(c);
      }

      const html = [];
      for (const [key, arr] of groups.entries()) {
        html.push('<div class="day-head"><span>' + esc(dayLabel(key)) + '</span><span class="badge">' + arr.length + '</span></div>');
        for (const c of arr) {
          const cls = c.id === activeId ? " active" : "";
          // The extension sends messages oldest to newest; "newestFirst" shows the latest on top.
          const ordered = (c.preview || []).slice();
          if (info.messageOrder !== "oldestFirst") ordered.reverse();
          const previews = ordered.map((m) =>
            '<div class="pv pv-' + esc(m.role) + '" title="' + esc(m.text) + '">' +
              '<span class="who">' + (m.role === "user" ? "You" : "Claude") + '</span> ' + fmtPreview(m.text) +
            '</div>'
          ).join("");
          html.push(
            '<div class="item' + cls + '" data-id="' + esc(c.id) + '">' +
              '<div class="item-body">' +
                '<div class="item-top">' +
                  '<span class="item-title" title="' + esc(c.title) + '">' + esc(c.title) + '</span>' +
                  '<span class="item-date">' + esc(fmtTime(c.updateTime)) + '</span>' +
                '</div>' +
                '<div class="item-meta"><span class="pill" title="' + esc(c.cwd) + '">' + esc(c.projectLabel) + '</span></div>' +
                '<div class="previews">' + previews + '</div>' +
              '</div>' +
              '<div class="actions">' +
                '<button class="act-btn" data-act="resume" type="button" title="Resume in terminal (claude --resume)">&#9654;</button>' +
                '<button class="act-btn" data-act="copyId" type="button" title="Copy session ID">&#10063;</button>' +
              '</div>' +
            '</div>'
          );
        }
      }
      listEl.innerHTML = html.join("");
    }

    listEl.addEventListener("click", (e) => {
      const row = e.target.closest(".item");
      if (!row) return;
      const id = row.dataset.id;
      if (!id) return;
      const btn = e.target.closest(".act-btn");
      if (btn) {
        e.stopPropagation();
        activeId = id;
        vscode.postMessage({ type: btn.dataset.act, id });
        return;
      }
      activeId = id;
      render();
      vscode.postMessage({ type: "openChat", id });
    });

    qEl.addEventListener("input", render);
    projEl.addEventListener("change", render);

    window.addEventListener("message", (event) => {
      const msg = event.data;
      if (!msg) return;
      if (msg.type === "data") {
        allItems = msg.items || [];
        facets = msg.facets || { projects: [] };
        info = msg.info || {};
        populateFilters();
        render();
      } else if (msg.type === "error") {
        statsEl.textContent = "Error";
        listEl.innerHTML = '<div class="empty">' + esc(msg.message) + '</div>';
      }
    });

    vscode.postMessage({ type: "ready" });
  </script>
</body>
</html>`;
}

class ChatsSidebarProvider {
  constructor(loadFn, handlers) {
    this._loadFn = loadFn;
    this._handlers = handlers || {};
    // The same provider serves several views (Activity Bar, Explorer, secondary side bar).
    this._views = new Set();
  }

  resolveWebviewView(webviewView) {
    this._views.add(webviewView);
    webviewView.onDidDispose(() => this._views.delete(webviewView));
    webviewView.webview.options = { enableScripts: true };
    webviewView.webview.html = buildSidebarHtml(webviewView.webview);

    webviewView.webview.onDidReceiveMessage(async (msg) => {
      if (!msg) return;
      if (msg.type === "ready") {
        await this.refresh();
      } else if (msg.type === "openChat" && msg.id && this._handlers.onOpen) {
        await this._handlers.onOpen(msg.id);
      } else if (msg.type === "resume" && msg.id && this._handlers.onResume) {
        await this._handlers.onResume(msg.id);
      } else if (msg.type === "copyId" && msg.id && this._handlers.onCopyId) {
        await this._handlers.onCopyId(msg.id);
      }
    });
  }

  _postAll(message) {
    for (const view of this._views) {
      view.webview.postMessage(message);
    }
  }

  async refresh() {
    if (this._views.size === 0) return;
    try {
      const data = await this._loadFn();
      this._postAll({
        type: "data",
        // filePath stays on the extension side: the webview needs only display fields.
        items: data.items.map(({ filePath, size, ...rest }) => rest),
        facets: data.facets,
        info: {
          dataDir: data.dataDir,
          projectsDir: data.projectsDir,
          missing: Boolean(data.missing),
          scope: data.scope || "",
          messageOrder: data.messageOrder || "newestFirst",
        },
      });
    } catch (err) {
      this._postAll({
        type: "error",
        message: String(err && err.message ? err.message : err),
      });
    }
  }
}

module.exports = {
  ChatsSidebarProvider,
};
