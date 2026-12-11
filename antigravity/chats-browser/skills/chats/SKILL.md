---
name: chats
description: >-
  Browse, search, and open local Antigravity conversations with clickable conversation:// links
  and the interactive Chats Browser MCP App side panel. Use when the user invokes /chats,
  asks to list or find old chats, or clicks "Send link to chat" in the Chats Browser panel.
---

# Chats Browser (`/chats`)

Use the `chats-browser` MCP server tools to show and link local Antigravity conversations.

## Workflows

### 1. Opening a specific conversation link requested from the UI
If the user message asks for a clickable link to a specific conversation ID (for example: `Open chat link: <title> (<uuid>)`), reply immediately and concisely with **only** the clickable Markdown link:

```markdown
[<title>](conversation://<uuid>)
```

Do not call extra tools or add unnecessary commentary.

### 2. Listing or searching conversations (`/chats`)
Call `chats-browser_list_conversations` (with optional `search`, `project`, `month`, `includeArchived`, `limit`).
- By default, reply directly in chat with a concise clickable list (`- YYYY-MM-DD HH:MM — [Title](conversation://<id>)`) for up to 30 matching conversations so the user can click any row right in the chat.
- If the user asks to open the interactive UI panel, call `chats-browser_open_chats_browser`.

### 3. Reading a conversation transcript
When the user asks what was discussed in an older conversation without switching away from the current chat, call `chats-browser_get_transcript` with its `conversationId`.
