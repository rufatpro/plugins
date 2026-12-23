# Claude Chats Browser

[Русский](readme_ru.md) · [Changelog](CHANGELOG.md)

**VS Code / Cursor** extension that shows **all your local Claude Code conversations as a list**, with the **latest messages of each chat** right under its title — no MCP server, no background process, no network access.

## Features

- **Dedicated Activity Bar panel (`Claude Chats`)**: the chats of the opened project (or of all projects, see `claudeChats.projectScope`), newest first, grouped by day; the messages under each chat are newest first too (`claudeChats.messageOrder`). Each card shows the chat title, the project folder, the time of the last activity and the latest messages (`You` / `Claude`).
- **Configurable preview**: choose how many latest messages are shown per chat (`claudeChats.previewMessages`, default `2`) and how many characters of the beginning and of the end of each message are shown (`claudeChats.previewStartLength` / `claudeChats.previewEndLength`, defaults `500` / `500`).
- **Instant search & filter**: search across titles, project names, session IDs and the previewed messages; filter by project. By default only the chats of the currently opened folder are listed; set `claudeChats.projectScope` to `all` to see the chats of every project.
- **Three places to find it**: the Activity Bar (`Claude Chats` icon), a collapsible **Claude Chats** section in the Explorer, and the **secondary side bar** (where AI chats usually live; VS Code only). All three show the same list.
- **Chat info and full transcript**: a click on a chat opens a tab with its info (title, folder, date, session ID) and the whole conversation, read-only (`Ctrl+F` works). Tool calls, thinking blocks and service records are hidden, so only the real dialog remains. Buttons: **Open in Claude Code**, **Resume in Terminal**, **Copy Resume Command**, **Open as Markdown**, **Copy ID**, **Reveal File**.
- **Open in the Claude Code chat**: the **Open in Claude Code** button in that tab opens the session in the [Claude Code](https://marketplace.visualstudio.com/items?itemName=anthropic.claude-code) extension's chat side bar. If Claude Code is set to open chats in an editor tab, the plugin offers to switch its `claudeCode.preferredLocation` to `sidebar`. The whole session opens, not a single message. To skip the info tab and open Claude straight on click, set `claudeChats.defaultClickAction` to `openInClaude`.
- **Resume in one click**: the `▶` button on a card (or **Resume in Terminal** in the transcript) opens a terminal in the chat's folder and runs `claude --resume <session-id>`.
- **Quick Pick command**: `Claude Chats: Quick Pick Conversation` from the Command Palette (`Ctrl+Shift+P`).
- **Fast on large histories**: only the head and the tail of every `.jsonl` file are read for the list (chat files can be hundreds of MB), results are cached until a file changes.
- **Read-only and local**: reads `~/.claude/projects/*/*.jsonl` and never modifies it or sends anything anywhere.

## Settings

| Setting | Default | Description |
| --- | --- | --- |
| `claudeChats.dataDir` | `""` (`~/.claude`, or `CLAUDE_CONFIG_DIR` if set) | Custom path to the Claude Code data folder; chats are read from its `projects` subfolder. |
| `claudeChats.previewMessages` | `2` | How many of the latest messages to show under each chat (1–6). |
| `claudeChats.previewStartLength` | `500` | How many characters from the **beginning** of each message are shown in the list (0–5000, `0` = hide the beginning). |
| `claudeChats.previewEndLength` | `500` | How many characters from the **end** of each message are shown in the list (0–5000, `0` = hide the end). A message not longer than start + end is shown whole; longer ones are cut in the middle and marked with `[...]` (highlighted in the list). |
| `claudeChats.previewGapSpaces` | `5` | How many non-breaking spaces to put before and after the `[...]` mark in the list preview (0–20). |
| `claudeChats.maxTranscriptMessages` | `200` | Maximum number of recent messages loaded when opening a transcript. |
| `claudeChats.defaultClickAction` | `"transcript"` | Click on a chat: `"transcript"` (open the info tab with the messages; it has the Open in Claude Code button) or `"openInClaude"` (open the session straight in the Claude Code chat). |
| `claudeChats.messageOrder` | `"newestFirst"` | Order of messages in the list previews and in the transcript tab: `"newestFirst"` (latest on top) or `"oldestFirst"` (chronological). **Open as Markdown** always exports chronologically. |
| `claudeChats.projectScope` | `"currentProject"` | Which chats to list: `"currentProject"` (only the chats of the opened workspace folder; if no folder is opened, all chats are shown) or `"all"` (chats of all projects). |

## Notes

- A chat is listed when it contains at least one user or assistant text message. Sub-agent transcripts and empty sessions are skipped.
- Search covers titles, projects, IDs and the *previewed* messages, not the whole chat history.
- The secondary side bar view requires a VS Code version that supports extension views there; in editors without it (for example some Cursor builds) the Activity Bar and Explorer views still work.
- **Open in Claude Code** uses the `claude-vscode.editor.open` command of the Claude Code extension (with its `…://anthropic.claude-code/open?session=` link as a fallback). Claude Code looks chats up by the folder opened in VS Code, so a chat of a different folder would open as an empty chat. For such chats the plugin asks first and offers **Resume in Terminal** or **Open Folder in New Window**.
- **Resume** needs the original project folder to exist: `claude --resume` looks sessions up by the current folder. If the folder is gone, the command is copied to the clipboard instead.
- The chat title is taken from `/rename` (custom title), otherwise the title Claude Code generated, otherwise the first message.

## Build & Install

```bat
build.bat
```

Produces `build\claude-chats-browser-0.3.3.vsix`.

Install in **VS Code / Cursor**:
1. Open **Extensions** (`Ctrl+Shift+X`).
2. Click **`...`** (Views and More Actions) → **Install from VSIX...**.
3. Select `build\claude-chats-browser-0.3.3.vsix`.

## License

[MIT](LICENSE)
