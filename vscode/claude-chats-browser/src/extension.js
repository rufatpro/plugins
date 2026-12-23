"use strict";

const fs = require("node:fs");
const vscode = require("vscode");
const { loadConversations, loadTranscript } = require("./chatStore");
const { ChatsSidebarProvider } = require("./sidebarView");
const { ChatViewerManager } = require("./chatViewer");

function getConfig() {
  const cfg = vscode.workspace.getConfiguration("claudeChats");
  return {
    dataDir: cfg.get("dataDir", ""),
    previewMessages: cfg.get("previewMessages", 2),
    previewStartLength: cfg.get("previewStartLength", 500),
    previewEndLength: cfg.get("previewEndLength", 500),
    previewGapSpaces: cfg.get("previewGapSpaces", 5),
    maxTranscriptMessages: cfg.get("maxTranscriptMessages", 200),
    projectScope: cfg.get("projectScope", "currentProject"),
    messageOrder: cfg.get("messageOrder", "newestFirst"),
    defaultClickAction: cfg.get("defaultClickAction", "transcript"),
  };
}

function formatDateShort(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 16).replace("T", " ");
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function normalizePath(p) {
  let s = String(p || "").replace(/\\/g, "/").replace(/\/+$/, "");
  if (process.platform === "win32") s = s.toLowerCase();
  return s;
}

function workspacePaths() {
  return (vscode.workspace.workspaceFolders || []).map((f) => normalizePath(f.uri.fsPath));
}

function isInWorkspace(cwd, roots) {
  const c = normalizePath(cwd);
  if (!c) return false;
  return roots.some((r) => c === r || c.startsWith(`${r}/`));
}

function errText(err) {
  return err && err.message ? err.message : String(err);
}

function activate(context) {
  let lastCache = { items: [] };

  async function fetchAll() {
    const cfg = getConfig();
    const data = await loadConversations(cfg.dataDir, {
      previewMessages: cfg.previewMessages,
      previewStartLength: cfg.previewStartLength,
      previewEndLength: cfg.previewEndLength,
      previewGapSpaces: cfg.previewGapSpaces,
    });

    let result = { ...data, scope: "" };
    if (cfg.projectScope !== "all") {
      const roots = workspacePaths();
      if (roots.length) {
        const items = data.items.filter((c) => isInWorkspace(c.cwd, roots));
        const projects = data.facets.projects
          .map((p) => ({ ...p, count: items.filter((c) => c.projectKey === p.key).length }))
          .filter((p) => p.count > 0);
        result = { ...data, items, facets: { projects }, scope: "current project" };
      }
    }
    result.messageOrder = cfg.messageOrder;
    lastCache = result;
    return result;
  }

  async function findChatById(id) {
    if (!lastCache.items.some((c) => c.id === id)) {
      await fetchAll();
    }
    return lastCache.items.find((c) => c.id === id) || null;
  }

  async function resumeChat(chat) {
    const command = `claude --resume ${chat.id}`;
    const cwdOk = chat.cwd && fs.existsSync(chat.cwd);
    if (!cwdOk) {
      // `claude --resume` looks sessions up by the current folder, so a wrong cwd would not find the chat.
      await vscode.env.clipboard.writeText(command);
      vscode.window.showWarningMessage(
        `Claude Chats Browser: the chat folder "${chat.cwd || "?"}" does not exist. Copied "${command}" — run it in the right folder.`
      );
      return;
    }
    const label = (chat.title || chat.id).slice(0, 30);
    const terminal = vscode.window.createTerminal({ name: `Claude: ${label}`, cwd: chat.cwd });
    terminal.show();
    terminal.sendText(command);
  }

  // Opens the session in the Claude Code extension's own chat UI. Returns true on success.
  async function openInClaudeCode(chat) {
    const commands = await vscode.commands.getCommands(true);
    if (commands.includes("claude-vscode.editor.open")) {
      // Claude Code opens a session in the chat side bar only when its own setting
      // `claudeCode.preferredLocation` is "sidebar"; otherwise it opens an editor tab.
      const claudeCfg = vscode.workspace.getConfiguration("claudeCode");
      let location = claudeCfg.get("preferredLocation");
      if (location !== "sidebar") {
        const pick = await vscode.window.showInformationMessage(
          "Claude Code is set to open chats in an editor tab. Switch it to the Side Bar (chat panel)?",
          "Switch to Side Bar",
          "Open in Editor Tab"
        );
        if (!pick) return true; // dismissed: do nothing
        if (pick === "Switch to Side Bar") {
          await claudeCfg.update("preferredLocation", "sidebar", vscode.ConfigurationTarget.Global);
          location = "sidebar";
        }
      }
      try {
        // Argument order of Claude Code's command: sessionId, prompt, viewColumn, groupId, fullEditor, options.
        await vscode.commands.executeCommand(
          "claude-vscode.editor.open",
          chat.id,
          undefined,
          undefined,
          undefined,
          undefined,
          location === "sidebar" ? { programmatic: "honor-preferred-location" } : undefined
        );
        return true;
      } catch {
        /* fall through to the URI handler */
      }
    }
    // The URI handler also activates the extension if it has not started yet.
    if (vscode.extensions.getExtension("anthropic.claude-code")) {
      try {
        const uri = vscode.Uri.parse(
          `${vscode.env.uriScheme}://anthropic.claude-code/open?session=${encodeURIComponent(chat.id)}`
        );
        if (await vscode.env.openExternal(uri)) return true;
      } catch {
        /* fall through */
      }
    }
    return false;
  }

  // Claude Code looks a session up by the folder VS Code is opened in, so a chat that belongs to
  // another folder would open as an empty chat. Check that first and offer working alternatives.
  // Returns "opened" (Claude Code was asked to open it), "handled" (the user picked another action
  // or cancelled) or "failed" (Claude Code did not react).
  async function openInClaudeChecked(chat) {
    if (!isInWorkspace(chat.cwd, workspacePaths())) {
      const folderExists = Boolean(chat.cwd) && fs.existsSync(chat.cwd);
      const actions = ["Resume in Terminal"];
      if (folderExists) actions.push("Open Folder in New Window");
      actions.push("Open Anyway");
      const pick = await vscode.window.showWarningMessage(
        `This chat belongs to "${chat.cwd || "an unknown folder"}", which is not the opened folder. Claude Code looks chats up by folder, so it would show an empty chat here.`,
        ...actions
      );
      if (pick === "Resume in Terminal") {
        await resumeChat(chat);
        return "handled";
      }
      if (pick === "Open Folder in New Window") {
        await vscode.commands.executeCommand("vscode.openFolder", vscode.Uri.file(chat.cwd), {
          forceNewWindow: true,
        });
        return "handled";
      }
      if (pick !== "Open Anyway") return "handled";
    }
    return (await openInClaudeCode(chat)) ? "opened" : "failed";
  }

  const viewer = new ChatViewerManager({
    onResume: resumeChat,
    onOpenInClaude: async (chat) => {
      if ((await openInClaudeChecked(chat)) === "failed") {
        vscode.window.showWarningMessage(
          "Claude Chats Browser: could not open the chat in the Claude Code extension (is it installed and up to date?). Use Resume in Terminal instead."
        );
      }
    },
  });

  async function openTranscript(id) {
    try {
      const chat = await findChatById(id);
      if (!chat) {
        vscode.window.showWarningMessage("Claude Chats Browser: chat not found, try Refresh.");
        return;
      }
      const { maxTranscriptMessages, messageOrder } = getConfig();
      const transcript = await loadTranscript(chat.filePath, maxTranscriptMessages);
      transcript.messageOrder = messageOrder;
      await viewer.openChat(chat, transcript);
    } catch (err) {
      vscode.window.showErrorMessage(
        `Claude Chats Browser: failed to open transcript — ${errText(err)}`
      );
    }
  }

  async function handleRowClick(id) {
    const { defaultClickAction } = getConfig();
    if (defaultClickAction === "openInClaude") {
      try {
        const chat = await findChatById(id);
        if (chat && (await openInClaudeChecked(chat)) !== "failed") return;
      } catch {
        /* fall back to the local transcript */
      }
    }
    // Default: the transcript with the chat info (and the Open in Claude Code button).
    await openTranscript(id);
  }

  async function resumeById(id) {
    try {
      const chat = await findChatById(id);
      if (chat) await resumeChat(chat);
    } catch (err) {
      vscode.window.showErrorMessage(`Claude Chats Browser: ${errText(err)}`);
    }
  }

  async function copyId(id) {
    await vscode.env.clipboard.writeText(id);
    vscode.window.showInformationMessage(`Copied ID: ${id}`);
  }

  const sidebarProvider = new ChatsSidebarProvider(fetchAll, {
    onOpen: handleRowClick,
    onResume: resumeById,
    onCopyId: copyId,
  });

  // One provider, three places: Activity Bar, Explorer section, secondary side bar (AI chats).
  for (const viewId of [
    "claudeChats.sidebarView",
    "claudeChats.explorerView",
    "claudeChats.secondaryView",
  ]) {
    context.subscriptions.push(
      vscode.window.registerWebviewViewProvider(viewId, sidebarProvider, {
        webviewOptions: { retainContextWhenHidden: true },
      })
    );
  }

  context.subscriptions.push(
    vscode.commands.registerCommand("claudeChats.refresh", async () => {
      await sidebarProvider.refresh();
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("claudeChats.focus", async () => {
      await vscode.commands.executeCommand("claudeChats.sidebarView.focus");
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("claudeChats.quickPick", async () => {
      try {
        const data = await fetchAll();
        if (!data.items.length) {
          vscode.window.showInformationMessage(
            `No local Claude Code conversations found in ${data.projectsDir}`
          );
          return;
        }
        const picks = data.items.map((c) => {
          const last = c.preview[c.preview.length - 1];
          return {
            label: c.title || "(untitled)",
            description: `${formatDateShort(c.updateTime)} · ${c.projectLabel}`,
            detail: last ? `${last.role === "user" ? "You" : "Claude"}: ${last.text}` : c.id,
            chatId: c.id,
          };
        });
        const picked = await vscode.window.showQuickPick(picks, {
          matchOnDescription: true,
          matchOnDetail: true,
          placeHolder: `Select a Claude Code conversation (${picks.length} total)`,
        });
        if (picked) {
          await handleRowClick(picked.chatId);
        }
      } catch (err) {
        vscode.window.showErrorMessage(`Claude Chats Browser: ${errText(err)}`);
      }
    })
  );

  // Re-read the list when settings change or the window regains focus (cheap thanks to the cache).
  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration("claudeChats")) {
        sidebarProvider.refresh();
      }
    }),
    vscode.window.onDidChangeWindowState((state) => {
      if (state.focused) sidebarProvider.refresh();
    })
  );
}

function deactivate() {}

module.exports = {
  activate,
  deactivate,
};
