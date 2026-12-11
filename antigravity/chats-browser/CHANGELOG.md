# Changelog

## 0.1.0 - 2026-12-11

- Initial release of **Chats Browser** plugin for Google Antigravity (`antigravity/chats-browser/`).
- Added standalone Node.js MCP server (`bin/server.mjs`) supporting both live `ConversationService` API and read-only SQLite (`conversation_summaries.db`) fallback, excluding internal subagents.
- Added self-contained single-file MCP App UI (`bin/app.html`) with `aux_pane` and `global` entrypoints, live search, project/month/archive filters, transcript preview (`transcript.jsonl` + `conversations_fts` fallback), archive toggle, copy Markdown link, and send clickable `conversation://` link to chat.
- Added bundled `/chats` skill (`skills/chats/SKILL.md`), `build.bat`, and `install.bat`.
