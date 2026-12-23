# Changelog

## 0.3.3 - 2026-12-23

- The cut in the middle of a long message is now marked with a clearly visible `[...]` (shown as a badge in the list) instead of a lone `…`.
- The mark is padded with non-breaking spaces on both sides; their number is set by the new setting `claudeChats.previewGapSpaces` (default `5`, `0` = no extra spaces).

## 0.3.2 - 2026-12-23

- The list previews of long messages now show both the **beginning and the end** of a message (`beginning … end`) instead of only the beginning. The two parts are set by separate settings: `claudeChats.previewStartLength` (default `500` characters) and `claudeChats.previewEndLength` (default `500`); `0` hides that part. A message not longer than both lengths together is shown whole.
- **Breaking:** `claudeChats.previewMaxLength` is replaced by these two settings (its old value is ignored; to get the old behaviour set start to the old length and end to `0`).

## 0.3.0 - 2026-12-23

- Only the chats of the currently opened folder are listed by default. New setting `claudeChats.projectScope`: `currentProject` (default; if no folder is opened, all chats are shown) or `all`.
- Messages are now shown newest first, both under each chat in the list and in the transcript tab. New setting `claudeChats.messageOrder`: `newestFirst` (default) or `oldestFirst`. **Open as Markdown** stays chronological.
- A click on a chat opens the info tab with the messages again (setting `claudeChats.defaultClickAction`: `transcript` by default, or `openInClaude` to open Claude straight on click). The `📄` button on the cards is gone.
- **Open in Claude Code** now opens the session in the Claude Code chat side bar instead of an editor tab (`claude-vscode.editor.open` in `honor-preferred-location` mode). If Claude Code is set to open chats in an editor tab, the plugin offers to switch `claudeCode.preferredLocation` to `sidebar`.
- A chat of a folder that is not opened in VS Code would show up empty in Claude Code, so the plugin asks first and offers **Resume in Terminal** or **Open Folder in New Window**.

## 0.2.0 - 2026-12-23

- The same list is available in three places: Activity Bar, a collapsible **Claude Chats** section in the Explorer and the secondary side bar (where AI chats live; VS Code).
- **Open in Claude Code** button in the transcript tab (`claude-vscode.editor.open`, with the `…://anthropic.claude-code/open?session=` link as a fallback).
- Several views share one provider: a refresh updates all open views at once.

## 0.1.0 - 2026-12-23

- First version.
- Activity Bar panel `Claude Chats`: all local Claude Code conversations (`~/.claude/projects`) as a list grouped by day, with the latest messages of each chat.
- Settings for the preview: `claudeChats.previewMessages` (default `2`) and `claudeChats.previewMaxLength` (default `300` characters).
- Search by title, project, session ID and previewed messages; filter by project.
- Transcript viewer tab (tool calls and service records hidden) with **Resume in Terminal**, **Copy Resume Command**, **Open as Markdown**, **Copy ID**, **Reveal File**.
- `▶` button on every card runs `claude --resume <session-id>` in a terminal opened in the chat's folder.
- `Claude Chats: Quick Pick Conversation` command.
- Fast loading of large histories: only the head and tail of each `.jsonl` file are read, results are cached until the file changes.
