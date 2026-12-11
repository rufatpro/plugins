"use strict";

const crypto = require("node:crypto");
const vscode = require("vscode");

function getNonce() {
  return crypto.randomBytes(16).toString("hex");
}

function escapeHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 16).replace("T", " ");
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function buildMarkdownDocument(chat, transcript) {
  const lines = [
    `# ${chat.title || "(untitled)"}`,
    "",
    `- **ID**: \`${chat.id}\``,
    `- **Project**: ${chat.projectLabel}`,
    `- **Updated**: ${formatDate(chat.updateTime)}`,
    `- **Source**: ${transcript.source} (${transcript.totalMessages} messages)`,
    `- **Link**: [${(chat.title || "Chat").replace(/[\[\]\r\n]/g, " ")}](conversation://${chat.id})`,
    "",
    "---",
    "",
  ];

  for (const m of transcript.messages) {
    const role = m.role === "user" ? "User" : m.model ? `Assistant (${m.model})` : "Assistant";
    const ts = m.createdAt ? ` · ${formatDate(m.createdAt)}` : "";
    lines.push(`### ${role}${ts}`, "", m.text, "", "---", "");
  }

  return lines.join("\n");
}

function buildViewerHtml(webview, chat, transcript) {
  const nonce = getNonce();
  const metaParts = [
    formatDate(chat.updateTime),
    chat.projectLabel,
    chat.stepCount ? `${chat.stepCount} steps` : "",
    `${transcript.totalMessages} msgs (${transcript.source})`,
    chat.archived ? "archived" : "",
  ].filter(Boolean);

  const msgHtml = transcript.messages.length
    ? transcript.messages
        .map((m) => {
          const cls = m.role === "user" ? "msg-user" : "msg-assistant";
          const head =
            m.role === "user"
              ? "You"
              : m.model
              ? `Assistant (${m.model})`
              : "Assistant";
          const ts = m.createdAt ? ` · ${formatDate(m.createdAt)}` : "";
          return `
            <div class="msg ${cls}">
              <div class="msg-head">${escapeHtml(head)}${escapeHtml(ts)}</div>
              <pre class="msg-text">${escapeHtml(m.text)}</pre>
            </div>
          `;
        })
        .join("")
    : `<div class="empty">No transcript messages found for this conversation.</div>`;

  const truncNote = transcript.truncated
    ? `<div class="notice">Showing last ${transcript.messages.length} of ${transcript.totalMessages} messages. Increase <code>antigravityChats.maxTranscriptMessages</code> in Settings to load more.</div>`
    : "";

  const brainBtn = transcript.brainDir
    ? `<button class="btn" data-action="revealBrain" type="button">Reveal Folder</button>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}';" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(chat.title || "Chat")}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      background: var(--vscode-editor-background);
      color: var(--vscode-editor-foreground);
      font-family: var(--vscode-font-family);
      font-size: var(--vscode-font-size, 13px);
      line-height: 1.5;
    }
    .header {
      position: sticky;
      top: 0;
      z-index: 5;
      padding: 12px 18px;
      background: var(--vscode-editor-background);
      border-bottom: 1px solid var(--vscode-panel-border, rgba(128,128,128,0.25));
    }
    h1 {
      margin: 0 0 4px 0;
      font-size: 16px;
      font-weight: 600;
    }
    .meta {
      font-size: 12px;
      color: var(--vscode-descriptionForeground);
      margin-bottom: 10px;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .btn {
      padding: 4px 10px;
      border-radius: 3px;
      border: 1px solid var(--vscode-button-border, transparent);
      background: var(--vscode-button-secondaryBackground);
      color: var(--vscode-button-secondaryForeground);
      font-family: inherit;
      font-size: 12px;
      cursor: pointer;
    }
    .btn:hover {
      background: var(--vscode-button-secondaryHoverBackground);
    }
    .btn-primary {
      background: var(--vscode-button-background);
      color: var(--vscode-button-foreground);
    }
    .btn-primary:hover {
      background: var(--vscode-button-hoverBackground);
    }
    .content {
      max-width: 960px;
      margin: 0 auto;
      padding: 16px 18px 40px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .notice {
      padding: 8px 12px;
      border-radius: 4px;
      font-size: 12px;
      background: var(--vscode-textBlockQuote-background);
      border-left: 3px solid var(--vscode-textBlockQuote-border);
      color: var(--vscode-descriptionForeground);
    }
    .msg {
      border-radius: 6px;
      padding: 10px 14px;
      border: 1px solid var(--vscode-panel-border, rgba(128,128,128,0.22));
    }
    .msg-user {
      background: var(--vscode-textBlockQuote-background, rgba(59,130,246,0.08));
    }
    .msg-head {
      font-size: 11.5px;
      font-weight: 600;
      color: var(--vscode-descriptionForeground);
      margin-bottom: 6px;
    }
    .msg-text {
      margin: 0;
      white-space: pre-wrap;
      word-break: break-word;
      font-family: inherit;
      font-size: 13px;
    }
    .empty {
      padding: 32px;
      text-align: center;
      color: var(--vscode-descriptionForeground);
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>${escapeHtml(chat.title || "(untitled)")}</h1>
    <div class="meta">${escapeHtml(metaParts.join(" · "))} · <code>${escapeHtml(chat.id)}</code></div>
    <div class="actions">
      <button class="btn btn-primary" data-action="openInChat" type="button" title="Switch the native Antigravity Chat panel directly to this conversation">Open in Antigravity Chat</button>
      <button class="btn" data-action="openMarkdown" type="button">Open as Markdown</button>
      <button class="btn" data-action="copyLink" type="button">Copy conversation:// Link</button>
      <button class="btn" data-action="copyId" type="button">Copy ID</button>
      ${brainBtn}
    </div>
  </div>
  <div class="content">
    ${truncNote}
    ${msgHtml}
  </div>
  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    document.querySelector(".actions").addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-action]");
      if (!btn) return;
      vscode.postMessage({ type: btn.dataset.action });
    });
  </script>
</body>
</html>`;
}

class ChatViewerManager {
  constructor(handlers = {}) {
    this._panels = new Map();
    this._state = new Map();
    this._onOpenInChat = handlers.onOpenInChat || null;
  }

  async openChat(chat, transcript) {
    this._state.set(chat.id, { chat, transcript });
    let panel = this._panels.get(chat.id);
    if (panel) {
      panel.reveal(vscode.ViewColumn.Active);
    } else {
      const shortTitle =
        chat.title && chat.title.length > 36
          ? `${chat.title.slice(0, 33)}...`
          : chat.title || chat.id.slice(0, 8);
      panel = vscode.window.createWebviewPanel(
        "antigravityChatViewer",
        shortTitle,
        vscode.ViewColumn.Active,
        { enableScripts: true, enableFindWidget: true }
      );
      this._panels.set(chat.id, panel);
      panel.onDidDispose(() => {
        this._panels.delete(chat.id);
        this._state.delete(chat.id);
      });

      const chatId = chat.id;
      panel.webview.onDidReceiveMessage(async (msg) => {
        if (!msg) return;
        const current = this._state.get(chatId);
        if (!current) return;
        const curChat = current.chat;
        const curTx = current.transcript;
        const safeTitle = (curChat.title || "Chat").replace(/[\[\]\r\n]/g, " ").trim();
        const mdLink = `[${safeTitle}](conversation://${curChat.id})`;

        if (msg.type === "openInChat" && this._onOpenInChat) {
          await this._onOpenInChat(curChat);
        } else if (msg.type === "copyLink") {
          await vscode.env.clipboard.writeText(mdLink);
          vscode.window.showInformationMessage("Copied Markdown conversation:// link.");
        } else if (msg.type === "copyId") {
          await vscode.env.clipboard.writeText(curChat.id);
          vscode.window.showInformationMessage(`Copied ID: ${curChat.id}`);
        } else if (msg.type === "openMarkdown") {
          const doc = await vscode.workspace.openTextDocument({
            language: "markdown",
            content: buildMarkdownDocument(curChat, curTx),
          });
          await vscode.window.showTextDocument(doc, { preview: false });
        } else if (msg.type === "revealBrain" && curTx.brainDir) {
          await vscode.commands.executeCommand(
            "revealFileInOS",
            vscode.Uri.file(curTx.brainDir)
          );
        }
      });
    }

    panel.webview.html = buildViewerHtml(panel.webview, chat, transcript);
  }
}

module.exports = {
  ChatViewerManager,
};
