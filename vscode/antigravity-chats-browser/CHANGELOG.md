# Changelog

## 0.3.1 - 2026-12-11

- New extension icon (chat bubble with search magnifier) for the Marketplace / Extensions view.

## 0.3.0 - 2026-12-11

- **Direct 1-click native chat switching**: uses Antigravity IDE's built-in `antigravity.openConversation` command to switch the Antigravity Chat panel straight to any conversation ID — no clipboard hacks, no SendKeys, no delays.
- Clicking a conversation row in the sidebar now opens it directly in the native Antigravity Chat panel by default (falls back to transcript preview in plain VS Code / Cursor; configurable via `antigravityChats.defaultClickAction`).
- Added a `📄` preview icon on every sidebar row to open the local transcript viewer tab on demand.
- Removed obsolete `paste.vbs`, `autoPasteInSearch`, `focusDelayMs`, and `autoPasteDelayMs` workarounds.

## 0.2.3 - 2026-12-11

- Fixed `Search for conversations...` missing focus on open: now focuses both `antigravity.panel.focus` and `antigravity.toggleChatFocus` (`"focus"`) and waits `antigravityChats.focusDelayMs` (default `500` ms) so `document.hasFocus()` is true inside the Antigravity webview before opening search.
- Switched Windows auto-paste from `powershell.exe` to zero-flicker `wscript.exe` (`src/paste.vbs`) and increased default `antigravityChats.autoPasteDelayMs` to `500` ms.

## 0.2.2 - 2026-12-11

- Fixed focus race when opening conversation search from another editor/sidebar view: focuses `antigravity.panel.focus` first and waits briefly before calling `antigravity.searchConversations`, so the auto-pasted title lands in the **Search for conversations...** input instead of the bottom chat composer.
- Added `antigravityChats.autoPasteDelayMs` setting (default `350` ms).

## 0.2.1 - 2026-12-11

- Added automatic title paste (`Ctrl+V` / `Cmd+V`) into Antigravity's conversation search box after clicking **Open in Antigravity Chat** or **`↗`** (configurable via `antigravityChats.autoPasteInSearch`, enabled by default).

## 0.2.0 - 2026-12-11

- Added **Open in Antigravity Chat** button (both in the viewer header and as a quick `↗` button on every sidebar row): copies the chat title and launches `antigravity.searchConversations` so you can jump straight to that chat with `Ctrl+V` → `Enter`.
- Added **Open Link in Artifact** button: writes a clickable `conversation://` link card and opens it in Antigravity IDE's native Artifact Viewer (`antigravity.artifactEditor`).

## 0.1.0 - 2026-12-11

- Initial release of **Antigravity Chats Browser** standalone VS Code / Antigravity IDE extension (`vscode/antigravity-chats-browser/`).
- Activity Bar sidebar (`Antigravity Chats`) with month-grouped conversation list, live search, project/month/archive filters, and automatic subagent hiding.
- Built-in editor transcript viewer (`transcript.jsonl` + `conversations_fts` fallback) with Open as Markdown, Copy `conversation://` Link, Copy ID, Open URI, and Reveal Folder actions.
- Zero runtime dependencies and no MCP plugin required (4-tier read-only reader: `node:sqlite`, external `node`, `python`, filesystem fallback).
