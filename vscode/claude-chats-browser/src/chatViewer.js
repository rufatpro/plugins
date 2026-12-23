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

function roleLabel(m) {
  if (m.role === "user") return "You";
  return m.model ? `Claude (${m.model})` : "Claude";
}

function buildMarkdownDocument(chat, transcript) {
  const lines = [
    `# ${chat.title || "(untitled)"}`,
    "",
    `- **Session ID**: \`${chat.id}\``,
    `- **Project**: ${chat.cwd || chat.projectLabel}`,
    `- **Updated**: ${formatDate(chat.updateTime)}`,
    `- **Messages**: ${transcript.totalMessages}`,
    `- **Resume**: \`claude --resume ${chat.id}\``,
    "",
    "---",
    "",
  ];

  for (const m of transcript.messages) {
    const ts = m.timestamp ? ` · ${formatDate(m.timestamp)}` : "";
    lines.push(`### ${roleLabel(m)}${ts}`, "", m.text, "", "---", "");
  }

  return lines.join("\n");
}

function buildViewerHtml(webview, chat, transcript) {
  const nonce = getNonce();
  const metaParts = [
    formatDate(chat.updateTime),
    chat.cwd || chat.projectLabel,
    `${transcript.totalMessages} msgs`,
  ].filter(Boolean);

  // Messages are stored oldest to newest; "newestFirst" (default) shows the latest on top.
  const shown = transcript.messages.slice();
  if (transcript.messageOrder !== "oldestFirst") shown.reverse();

  const msgHtml = shown.length
    ? shown
        .map((m) => {
          const cls = m.role === "user" ? "msg-user" : "msg-assistant";
          const ts = m.timestamp ? ` · ${formatDate(m.timestamp)}` : "";
          return `
            <div class="msg ${cls}">
              <div class="msg-head">${escapeHtml(roleLabel(m))}${escapeHtml(ts)}</div>
              <pre class="msg-text">${escapeHtml(m.text)}</pre>
            </div>
          `;
        })
        .join("")
    : `<div class="empty">No messages found in this conversation.</div>`;

  const truncNote = transcript.truncated
    ? `<div class="notice">Showing the last ${transcript.messages.length} of ${transcript.totalMessages} messages, ${transcript.messageOrder === "oldestFirst" ? "oldest first" : "newest first"}. Increase <code>claudeChats.maxTranscriptMessages</code> in Settings to load more.</div>`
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
    h1 { margin: 0 0 4px 0; font-size: 16px; font-weight: 600; }
    .meta {
      font-size: 12px;
      color: var(--vscode-descriptionForeground);
      margin-bottom: 10px;
      word-break: break-all;
    }
    .actions { display: flex; flex-wrap: wrap; gap: 8px; }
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
    .btn:hover { background: var(--vscode-button-secondaryHoverBackground); }
    .btn-primary {
      background: var(--vscode-button-background);
      color: var(--vscode-button-foreground);
    }
    .btn-primary:hover { background: var(--vscode-button-hoverBackground); }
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
    .msg-user { background: var(--vscode-textBlockQuote-background, rgba(59,130,246,0.08)); }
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
    .empty { padding: 32px; text-align: center; color: var(--vscode-descriptionForeground); }
  </style>
</head>
<body>
  <div class="header">
    <h1>${escapeHtml(chat.title || "(untitled)")}</h1>
    <div class="meta">${escapeHtml(metaParts.join(" · "))} · <code>${escapeHtml(chat.id)}</code></div>
    <div class="actions">
      <button class="btn btn-primary" data-action="openInClaude" type="button" title="Open this session in the Claude Code extension's chat">Open in Claude Code</button>
      <button class="btn" data-action="resume" type="button" title="Open a terminal in the chat's folder and run claude --resume">Resume in Terminal</button>
      <button class="btn" data-action="copyResume" type="button">Copy Resume Command</button>
      <button class="btn" data-action="openMarkdown" type="button">Open as Markdown</button>
      <button class="btn" data-action="copyId" type="button">Copy ID</button>
      <button class="btn" data-action="reveal" type="button">Reveal File</button>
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
    this._onResume = handlers.onResume || null;
    this._onOpenInClaude = handlers.onOpenInClaude || null;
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
        "claudeChatViewer",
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

        if (msg.type === "openInClaude" && this._onOpenInClaude) {
          await this._onOpenInClaude(curChat);
        } else if (msg.type === "resume" && this._onResume) {
          await this._onResume(curChat);
        } else if (msg.type === "copyResume") {
          const cmd = `claude --resume ${curChat.id}`;
          await vscode.env.clipboard.writeText(cmd);
          vscode.window.showInformationMessage(`Copied: ${cmd}`);
        } else if (msg.type === "copyId") {
          await vscode.env.clipboard.writeText(curChat.id);
          vscode.window.showInformationMessage(`Copied ID: ${curChat.id}`);
        } else if (msg.type === "openMarkdown") {
          const doc = await vscode.workspace.openTextDocument({
            language: "markdown",
            content: buildMarkdownDocument(curChat, current.transcript),
          });
          await vscode.window.showTextDocument(doc, { preview: false });
        } else if (msg.type === "reveal" && curChat.filePath) {
          await vscode.commands.executeCommand(
            "revealFileInOS",
            vscode.Uri.file(curChat.filePath)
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
