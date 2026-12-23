# plugins

[Русский](README_RU.md) · [Releases](https://github.com/rufatpro/plugins/releases)

Monorepo of IDE plugins and extensions — **JetBrains**, **VS Code**, and more.  
Each plugin lives in its own directory with a `readme.md`.

**Cursor IDE:** [Sign up with referral link](https://cursor.com/referral?code=GCE2SLLVIM87) — supports the author when you subscribe.

## Plugin catalog

| Plugin | Platform | Version | Summary | Docs |
|--------|----------|---------|---------|------|
| [AI Chat File Links](jetbrains/ai-chat-file-links/) | JetBrains | 0.3.5 | Fixes file links from **AI Chat** not opening in the editor (PyCharm, IntelliJ, WebStorm, …) | [EN](jetbrains/ai-chat-file-links/readme.md) · [RU](jetbrains/ai-chat-file-links/readme_ru.md) |
| [Python Doc Links](jetbrains/py-doc-links/) | JetBrains | 0.2.10 | Ctrl+Click in Python **docstrings** / **comments** (`filename.py`, `:py:func:`, `:py:class:`, `:py:data:`, `:py:mod:`, short forms) | [EN](jetbrains/py-doc-links/readme.md) · [RU](jetbrains/py-doc-links/readme_ru.md) |
| [Python Doc Links](vscode/py-doc-links/) | VS Code-compatible | 0.2.12 | Ctrl+Click for Python docstring/comment references (`filename.py`, `:py:func:`, `:py:class:`, `:py:data:`, `:py:mod:`, short forms) | [EN](vscode/py-doc-links/readme.md) · [RU](vscode/py-doc-links/readme_ru.md) |
| [Multiline Find](vscode/multiline-find/) | VS Code-compatible | 0.1.8 | PyCharm-like **Ctrl+F** for multiline selections; **F3** searches the whole file | [EN](vscode/multiline-find/readme.md) · [RU](vscode/multiline-find/readme_ru.md) |
| [Python Quick Intent](vscode/python-quick-intent/) | VS Code-compatible | 0.4.6 | PyCharm-style **Alt+Enter** intentions for Python: import, Fix with AI, Quick Edit in Cursor | [EN](vscode/python-quick-intent/readme.md) · [RU](vscode/python-quick-intent/readme_ru.md) |
| [TypeScript Doc Links](vscode/ts-doc-links/) | VS Code-compatible | 0.1.9 | Ctrl+Click in TS/JS **comments** / **JSDoc** (`@see`, `{@link ./file.ts}`, `File:`, `// See`, `@/` aliases) | [EN](vscode/ts-doc-links/readme.md) · [RU](vscode/ts-doc-links/readme_ru.md) |
| [Cursor Chat Prompt Library](vscode/cursor-chat-prompt-library/) | VS Code-compatible | 0.8.11 | **Ctrl+Alt+T** (primary), **Ctrl+Alt+Shift+P** → **AI chat**; **1300** templates, **53** categories | [EN](vscode/cursor-chat-prompt-library/readme.md) · [RU](vscode/cursor-chat-prompt-library/readme_ru.md) |
| [Cursor Chat Prompt Library RU](vscode/cursor-chat-prompt-library-ru/) | VS Code-compatible | 0.6.8 | **1300** Russian prompts, **53** categories; **Ctrl+Alt+Shift+P**; parallel install with EN | [RU](vscode/cursor-chat-prompt-library-ru/readme.md) · [EN](vscode/cursor-chat-prompt-library-ru/readme_en.md) |
| [Cursor AI Chat Click Redirect](vscode/cursor-ai-chat-click-redirect/) | VS Code-compatible | 0.6.16 | **AI chat** → external IDE by extension; works with Cursor chat focus kept; JetBrains `--line` args fixed (`file` first); optional log | [EN](vscode/cursor-ai-chat-click-redirect/readme.md) · [RU](vscode/cursor-ai-chat-click-redirect/readme_ru.md) |
| [Antigravity Chats Browser](vscode/antigravity-chats-browser/) | VS Code-compatible | 0.3.1 | Browse, search, filter, and open all local Antigravity chats directly in Antigravity IDE's chat panel in 1 click (`antigravity.openConversation`) or preview transcripts; no MCP plugin required | [EN](vscode/antigravity-chats-browser/readme.md) · [RU](vscode/antigravity-chats-browser/readme_ru.md) |
| [Claude Chats Browser](vscode/claude-chats-browser/) | VS Code-compatible | 0.3.2 | Browse local **Claude Code** chats (current project by default, or all) as a list with the latest messages of each, newest first (configurable count and start/end length), in the Activity Bar, Explorer or secondary side bar; open a chat in the Claude Code extension, read the transcript, one-click `claude --resume`; no MCP server required | [EN](vscode/claude-chats-browser/readme.md) · [RU](vscode/claude-chats-browser/readme_ru.md) |
| [Chats Browser](antigravity/chats-browser/) | Antigravity | 0.1.0 | Browse, search, filter, and preview all local Antigravity chats in a side/sidebar MCP App + `/chats` skill with clickable `conversation://` links | [EN](antigravity/chats-browser/readme.md) · [RU](antigravity/chats-browser/readme_ru.md) |

> VS Code-compatible extensions live under `vscode/<name>/`. They work in **VS Code**, **Cursor**, **Google Antigravity IDE**, and other VS Code forks (Open VSX or VSIX).

## Repository layout

```
plugins/            ← git root (plugins)
  README.md             # index (EN)
  README_RU.md          # index (RU)
  license               # MIT
  jetbrains/
    <plugin-name>/
      readme.md
      build.gradle.kts
      src/
  vscode/
    <extension-name>/
      readme.md
      package.json
      src/
  antigravity/
    <plugin-name>/
      readme.md
      plugin.json
      mcp_config.json
      bin/
      src/
```

## License

[MIT](license) — free to use, modify, and distribute, at your own risk (JetBrains Marketplace, VS Code Marketplace / Open VSX).

## Author

[Rufat](https://rufat.top/en/)

**Cursor IDE:** [Sign up with referral link](https://cursor.com/referral?code=GCE2SLLVIM87) — supports the author when you subscribe.
