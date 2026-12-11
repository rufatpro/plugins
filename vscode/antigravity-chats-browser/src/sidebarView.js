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
  <title>Antigravity Chats</title>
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
    .wrap {
      display: flex;
      flex-direction: column;
      height: 100%;
    }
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
    .controls select:focus {
      border-color: var(--vscode-focusBorder);
    }
    .row-2 {
      display: flex;
      gap: 5px;
    }
    .row-2 select {
      flex: 1;
      min-width: 0;
    }
    .stats {
      padding: 4px 8px;
      font-size: 11px;
      color: var(--vscode-descriptionForeground);
      border-bottom: 1px solid var(--vscode-sideBarSectionHeader-border, rgba(128,128,128,0.14));
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 6px;
    }
    .list {
      flex: 1;
      overflow-y: auto;
    }
    .month-head {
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
      border-bottom: 1px solid rgba(128,128,128,0.1);
      padding: 6px 6px 6px 8px;
      cursor: pointer;
    }
    .item:hover {
      background: var(--vscode-list-hoverBackground);
    }
    .item.active {
      background: var(--vscode-list-activeSelectionBackground);
      color: var(--vscode-list-activeSelectionForeground);
    }
    .item-body {
      flex: 1;
      min-width: 0;
    }
    .jump-btn {
      flex-shrink: 0;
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
      opacity: 0.65;
    }
    .item:hover .jump-btn,
    .item.active .jump-btn {
      opacity: 1;
      color: inherit;
    }
    .jump-btn:hover {
      background: rgba(128,128,128,0.28);
    }
    .item-top {
      display: flex;
      justify-content: space-between;
      gap: 6px;
      align-items: baseline;
    }
    .item-title {
      font-size: 12.5px;
      font-weight: 500;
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
    .item.active .pill {
      color: inherit;
      opacity: 0.85;
    }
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
    .pill-arch {
      color: var(--vscode-editorWarning-foreground, #e2a03f);
    }
    .empty {
      padding: 18px 10px;
      text-align: center;
      color: var(--vscode-descriptionForeground);
      font-size: 12px;
    }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="controls">
      <input id="q" type="search" placeholder="Search chats (title, project, ID)…" />
      <select id="proj" title="Filter by project">
        <option value="">All projects</option>
      </select>
      <div class="row-2">
        <select id="month" title="Filter by month">
          <option value="">All months</option>
        </select>
        <select id="arch" title="Status">
          <option value="all">All</option>
          <option value="active">Active</option>
          <option value="archived">Archived</option>
        </select>
      </div>
    </div>
    <div id="stats" class="stats">Loading…</div>
    <div id="list" class="list"></div>
  </div>
  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    let allItems = [];
    let facets = { projects: [], months: [], archivedCount: 0 };
    let engine = "";
    let subagentCount = 0;
    let activeId = "";

    const qEl = document.getElementById("q");
    const projEl = document.getElementById("proj");
    const monthEl = document.getElementById("month");
    const archEl = document.getElementById("arch");
    const statsEl = document.getElementById("stats");
    const listEl = document.getElementById("list");

    function esc(s) {
      return String(s || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    function fmtDate(iso) {
      if (!iso) return "";
      const d = new Date(iso);
      if (isNaN(d.getTime())) return iso.slice(5, 16).replace("T", " ");
      const p = (n) => String(n).padStart(2, "0");
      return p(d.getDate()) + "." + p(d.getMonth() + 1) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
    }

    function populateFilters() {
      const prevP = projEl.value;
      projEl.innerHTML = '<option value="">All projects (' + allItems.length + ')</option>';
      for (const p of facets.projects || []) {
        const opt = document.createElement("option");
        opt.value = p.key;
        opt.textContent = p.label + " (" + p.count + ")";
        projEl.appendChild(opt);
      }
      projEl.value = prevP;

      const prevM = monthEl.value;
      monthEl.innerHTML = '<option value="">All months</option>';
      for (const m of facets.months || []) {
        const opt = document.createElement("option");
        opt.value = m.month;
        opt.textContent = m.month + " (" + m.count + ")";
        monthEl.appendChild(opt);
      }
      monthEl.value = prevM;
    }

    function render() {
      const q = qEl.value.trim().toLowerCase();
      const proj = projEl.value;
      const month = monthEl.value;
      const arch = archEl.value;

      const filtered = allItems.filter((c) => {
        if (arch === "active" && c.archived) return false;
        if (arch === "archived" && !c.archived) return false;
        if (proj) {
          const cKey = c.projectId || ("legacy:" + c.projectLabel);
          if (cKey !== proj) return false;
        }
        if (month && (c.updateTime || "").slice(0, 7) !== month) return false;
        if (q) {
          const hay = (c.title + " " + c.summary + " " + c.projectLabel + " " + c.id).toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      const subNote = subagentCount > 0 ? " · -" + subagentCount + " sub" : "";
      statsEl.textContent = filtered.length + " / " + allItems.length + " chats (" + (engine || "local") + subNote + ")";

      if (filtered.length === 0) {
        listEl.innerHTML = '<div class="empty">No conversations found.</div>';
        return;
      }

      const groups = new Map();
      for (const c of filtered) {
        const key = (c.updateTime || "").slice(0, 7) || "Unknown";
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(c);
      }

      const html = [];
      for (const [m, arr] of groups.entries()) {
        html.push('<div class="month-head"><span>' + esc(m) + '</span><span class="badge">' + arr.length + '</span></div>');
        for (const c of arr) {
          const cls = c.id === activeId ? " active" : "";
          const archPill = c.archived ? '<span class="pill pill-arch">archived</span>' : "";
          const pinPill = c.pinned ? '<span class="pill">pinned</span>' : "";
          html.push(
            '<div class="item' + cls + '" data-id="' + esc(c.id) + '">' +
              '<div class="item-body">' +
                '<div class="item-top">' +
                  '<span class="item-title" title="' + esc(c.title) + '">' + esc(c.title) + '</span>' +
                  '<span class="item-date">' + esc(fmtDate(c.updateTime)) + '</span>' +
                '</div>' +
                '<div class="item-meta">' +
                  '<span class="pill">' + esc(c.projectLabel) + '</span>' +
                  pinPill + archPill +
                '</div>' +
              '</div>' +
              '<button class="jump-btn" data-preview="' + esc(c.id) + '" type="button" title="Preview transcript in editor tab">&#128196;</button>' +
            '</div>'
          );
        }
      }
      listEl.innerHTML = html.join("");
    }

    listEl.addEventListener("click", (e) => {
      const previewBtn = e.target.closest(".jump-btn");
      if (previewBtn) {
        e.stopPropagation();
        const pid = previewBtn.dataset.preview;
        if (pid) {
          activeId = pid;
          render();
          vscode.postMessage({ type: "previewChat", id: pid });
        }
        return;
      }
      const row = e.target.closest(".item");
      if (!row) return;
      const id = row.dataset.id;
      if (!id) return;
      activeId = id;
      render();
      vscode.postMessage({ type: "openChat", id });
    });

    qEl.addEventListener("input", render);
    projEl.addEventListener("change", render);
    monthEl.addEventListener("change", render);
    archEl.addEventListener("change", render);

    window.addEventListener("message", (event) => {
      const msg = event.data;
      if (!msg) return;
      if (msg.type === "data") {
        allItems = msg.items || [];
        facets = msg.facets || { projects: [], months: [], archivedCount: 0 };
        engine = msg.engine || "";
        subagentCount = msg.subagentCount || 0;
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
  constructor(loadFn, onRowClick, onPreviewChat) {
    this._loadFn = loadFn;
    this._onRowClick = onRowClick;
    this._onPreviewChat = onPreviewChat;
    this._view = null;
  }

  resolveWebviewView(webviewView) {
    this._view = webviewView;
    webviewView.webview.options = { enableScripts: true };
    webviewView.webview.html = buildSidebarHtml(webviewView.webview);

    webviewView.webview.onDidReceiveMessage(async (msg) => {
      if (!msg) return;
      if (msg.type === "ready") {
        await this.refresh();
      } else if (msg.type === "openChat" && msg.id) {
        await this._onRowClick(msg.id);
      } else if (msg.type === "previewChat" && msg.id && this._onPreviewChat) {
        await this._onPreviewChat(msg.id);
      }
    });
  }

  async refresh() {
    if (!this._view) return;
    try {
      const data = await this._loadFn();
      this._view.webview.postMessage({
        type: "data",
        items: data.items,
        facets: data.facets,
        engine: data.engine,
        subagentCount: data.subagentCount,
      });
    } catch (err) {
      this._view.webview.postMessage({
        type: "error",
        message: String(err && err.message ? err.message : err),
      });
    }
  }
}

module.exports = {
  ChatsSidebarProvider,
};
