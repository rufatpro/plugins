# Chats Browser (плагин для Antigravity)

[English](readme.md) · [Changelog](CHANGELOG.md)

**Chats Browser** — локальный плагин для **Google Antigravity** (MCP App + скилл `/chats`), который позволяет просматривать списком, искать, фильтровать и читать **все** локальные чаты Antigravity (включая старые, без проекта и из CLI), а также вставлять кликабельные ссылки `conversation://` прямо в текущий чат.

## Возможности

- **Интерактивная панель (MCP App)**: открывается в **боковой панели (`+` → Chats Browser)** и на весь экран в **левом сайдбаре (`Plugins` → `Chats Browser`)**.
- **Поиск и фильтры**: мгновенный поиск по названию, описанию, имени проекта и ID; фильтры по проекту, месяцу (`YYYY-MM`) и статусу архива.
- **Просмотр переписки внутри панели**: чтение сообщений из `transcript.jsonl` (с откатом на `conversations_fts` для старых чатов).
- **Кликабельные ссылки `conversation://`**: кнопка **Send clickable link to chat**, **Copy Markdown link** и встроенный скилл **`/chats`**.
- **Без runtime-зависимостей**: автономные `bin/server.mjs` и `bin/app.html` (нужен только Node.js 22+).

## Установка

```bat
install.bat
```

Копирует плагин в `%USERPROFILE%\.gemini\config\plugins\chats-browser\`. Antigravity подхватывает его автоматически.

## Сборка из исходников

```bat
build.bat
```

## Лицензия

[MIT](../../license)
