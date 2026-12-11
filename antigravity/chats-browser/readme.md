# Chats Browser (Antigravity Plugin)

[Русский](readme_ru.md) · [Changelog](CHANGELOG.md)

**Chats Browser** is a local **Google Antigravity** plugin (MCP App + `/chats` skill) that lets you browse, search, filter, and preview **all** your local Antigravity conversations — including older chats and legacy workspace/CLI chats — and drop clickable `conversation://` links straight into your current chat.

## Features

- **Dedicated UI panel (MCP App)**: available in the **side pane (`+` → Chats Browser)** and in the **left sidebar (`Plugins` → `Chats Browser`)**.
- **Search & filters**: live search across title, summary, project name, and ID; filter by project (resolved to folder names), month (`YYYY-MM`), and archive status (`All / Active / Archived`).
- **Built-in transcript preview**: click any conversation to read its user prompts and assistant replies right inside the panel (from `transcript.jsonl`, with `conversations_fts` fallback for older chats).
- **Clickable `conversation://` links**: **Send clickable link to chat** button (in side pane), **Copy Markdown link**, and bundled **`/chats`** skill.
- **Zero runtime dependencies**: bundled into standalone `bin/server.mjs` and single-file `bin/app.html` (requires Node.js 22+).

## Installation

```bat
install.bat
```

Copies the plugin bundle to `%USERPROFILE%\.gemini\config\plugins\chats-browser\`. Antigravity discovers it automatically without restarting.

## Building from source

```bat
build.bat
```

## License

[MIT](../../license)
