# Antigravity Chats Browser

[Русский](readme_ru.md) · [Changelog](CHANGELOG.md)

Standalone **VS Code / Antigravity IDE / Cursor** extension to browse, search, filter, and read **all** your local Google Antigravity conversations — **no MCP plugin or background server required**.

## Features

- **Dedicated Activity Bar panel (`Antigravity Chats`)**: lists all local Antigravity conversations grouped by month, automatically hiding internal subagents.
- **Instant search & filters**: search by title, summary, project folder name, or UUID; filter by project, month (`YYYY-MM`), and archive status (`All / Active / Archived`).
- **Direct 1-click switch to Antigravity Chat**: clicking any conversation in the sidebar switches Antigravity IDE's native chat panel directly to that conversation via `antigravity.openConversation` (automatically falls back to the local transcript preview tab in plain VS Code / Cursor). Click the `📄` icon on any row to open the local transcript viewer (`Ctrl+F`, **Open in Antigravity Chat**, **Open as Markdown**, **Copy `conversation://` Link**, **Copy ID**, **Reveal Folder**).
- **Quick Pick command**: run `Antigravity Chats: Quick Pick Conversation` from the Command Palette (`Ctrl+Shift+P`).
- **Zero runtime dependencies / no MCP server**: reads local Antigravity storage (`~/.gemini/antigravity`) directly in read-only mode (supports WAL-mode SQLite via `node:sqlite`, external `node`, `python`, or pure filesystem fallback).

## Settings

| Setting | Default | Description |
| --- | --- | --- |
| `antigravityChats.dataDir` | `""` (`~/.gemini/antigravity`) | Custom path to local Antigravity data folder. |
| `antigravityChats.maxTranscriptMessages` | `120` | Maximum number of recent messages shown per chat. |
| `antigravityChats.defaultClickAction` | `"openInChat"` | Action when clicking a sidebar row: `"openInChat"` (open directly in Antigravity Chat) or `"preview"` (open transcript tab). |

## Build & Install

```bat
build.bat
```

Produces `build\antigravity-chats-browser-0.3.1.vsix`.

Install in **Antigravity IDE / VS Code / Cursor**:
1. Open **Extensions** (`Ctrl+Shift+X`).
2. Click **`...`** (Views and More Actions) → **Install from VSIX...**.
3. Select `build\antigravity-chats-browser-0.3.1.vsix`.

## License

[MIT](LICENSE)
