"use strict";

const vscode = require("vscode");
const { loadConversations, loadTranscript } = require("./chatStore");
const { ChatsSidebarProvider } = require("./sidebarView");
const { ChatViewerManager } = require("./chatViewer");

function getConfig() {
  const cfg = vscode.workspace.getConfiguration("antigravityChats");
  return {
    dataDir: cfg.get("dataDir", ""),
    maxTranscriptMessages: cfg.get("maxTranscriptMessages", 120),
    defaultClickAction: cfg.get("defaultClickAction", "openInChat"),
  };
}

function formatDateShort(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 16).replace("T", " ");
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function activate(context) {
  let lastCache = { items: [] };

  async function fetchAll() {
    const { dataDir } = getConfig();
    lastCache = await loadConversations(dataDir);
    return lastCache;
  }

  async function findChatById(id) {
    if (!lastCache.items.length) {
      await fetchAll();
    }
    return (
      lastCache.items.find((c) => c.id === id) || {
        id,
        title: id,
        projectLabel: "",
        updateTime: "",
        stepCount: 0,
        archived: false,
      }
    );
  }

  async function openInAntigravityChat(chat, fallbackToPreview = false) {
    const allCmds = await vscode.commands.getCommands(true);
    if (allCmds.includes("antigravity.openConversation")) {
      await vscode.commands.executeCommand("antigravity.openConversation", chat.id);
      return true;
    }

    if (fallbackToPreview) {
      await openPreviewById(chat.id);
      return false;
    }

    const query = (chat.title || chat.id || "").trim();
    await vscode.env.clipboard.writeText(query);
    if (allCmds.includes("antigravity.searchConversations")) {
      await vscode.commands.executeCommand("antigravity.searchConversations");
    }
    vscode.window.showInformationMessage(
      `Antigravity Chat panel command not available here. Copied "${query}" to clipboard.`
    );
    return false;
  }

  const viewer = new ChatViewerManager({
    onOpenInChat: (chat) => openInAntigravityChat(chat, false),
  });

  async function openPreviewById(id) {
    try {
      const chat = await findChatById(id);
      const { dataDir, maxTranscriptMessages } = getConfig();
      const transcript = await loadTranscript(dataDir, id, maxTranscriptMessages);
      await viewer.openChat(chat, transcript);
    } catch (err) {
      vscode.window.showErrorMessage(
        `Antigravity Chats Browser: failed to open transcript — ${err && err.message ? err.message : err}`
      );
    }
  }

  async function openInChatById(id, fallbackToPreview = false) {
    try {
      const chat = await findChatById(id);
      await openInAntigravityChat(chat, fallbackToPreview);
    } catch (err) {
      vscode.window.showErrorMessage(
        `Antigravity Chats Browser: ${err && err.message ? err.message : err}`
      );
    }
  }

  async function handleRowClick(id) {
    const { defaultClickAction } = getConfig();
    if (defaultClickAction === "preview") {
      await openPreviewById(id);
    } else {
      await openInChatById(id, true);
    }
  }

  const sidebarProvider = new ChatsSidebarProvider(
    fetchAll,
    handleRowClick,
    openPreviewById
  );

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(
      "antigravityChats.sidebarView",
      sidebarProvider,
      { webviewOptions: { retainContextWhenHidden: true } }
    )
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("antigravityChats.refresh", async () => {
      await sidebarProvider.refresh();
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("antigravityChats.focus", async () => {
      await vscode.commands.executeCommand("antigravityChats.sidebarView.focus");
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("antigravityChats.quickPick", async () => {
      try {
        const data = await fetchAll();
        if (!data.items.length) {
          vscode.window.showInformationMessage(
            `No local Antigravity conversations found in ${data.dataDir}`
          );
          return;
        }
        const picks = data.items.map((c) => ({
          label: c.title || "(untitled)",
          description: `${formatDateShort(c.updateTime)} · ${c.projectLabel}${c.archived ? " · archived" : ""}`,
          detail: c.id,
          chatId: c.id,
        }));
        const picked = await vscode.window.showQuickPick(picks, {
          matchOnDescription: true,
          matchOnDetail: true,
          placeHolder: `Select an Antigravity conversation (${picks.length} total)`,
        });
        if (picked) {
          await handleRowClick(picked.chatId);
        }
      } catch (err) {
        vscode.window.showErrorMessage(
          `Antigravity Chats Browser: ${err && err.message ? err.message : err}`
        );
      }
    })
  );
}

function deactivate() {}

module.exports = {
  activate,
  deactivate,
};
