# Antigravity Chats Browser

[English](readme.md) · [Changelog](CHANGELOG.md)

Автономное расширение для **Antigravity IDE / VS Code / Cursor**, которое позволяет просматривать списком, искать, фильтровать и читать **все** локальные чаты Google Antigravity — **без MCP-плагина и фоновых серверов**.

## Возможности

- **Отдельная панель на Activity Bar (`Antigravity Chats`)**: показывает все локальные чаты Antigravity с группировкой по месяцам, автоматически скрывая служебных субагентов.
- **Живой поиск и фильтры**: поиск по заголовку, описанию, имени папки проекта и ID; фильтры по проекту, месяцу (`YYYY-MM`) и статусу (*Все / Активные / Архивные*).
- **Мгновенное открытие в родном чате Antigravity в 1 клик**: клик по любому чату в списке напрямую переключает панель чата Antigravity IDE на нужную переписку через встроенную команду `antigravity.openConversation` (в обычном VS Code / Cursor автоматически открывает локальный просмотр переписки). Иконка **`📄`** справа на строке открывает локальную вкладку с перепиской (`Ctrl+F`, **Open in Antigravity Chat**, **Open as Markdown**, **Copy `conversation://` Link**, **Copy ID**, **Reveal Folder**).
- **Быстрый выбор через Command Palette**: команда `Antigravity Chats: Quick Pick Conversation` (`Ctrl+Shift+P`).
- **Полностью без MCP-плагина и без npm-зависимостей**: читает локальное хранилище `~/.gemini/antigravity` напрямую в режиме `read-only` (WAL-совместимый SQLite через встроенный `node:sqlite`, системный `node`, `python` или прямой фоллбэк по файлам).

## Настройки

| Настройка | По умолчанию | Описание |
| --- | --- | --- |
| `antigravityChats.dataDir` | `""` (`~/.gemini/antigravity`) | Пользовательский путь к папке данных Antigravity. |
| `antigravityChats.maxTranscriptMessages` | `120` | Максимум последних сообщений при открытии переписки. |
| `antigravityChats.defaultClickAction` | `"openInChat"` | Действие при клике на строку в списке: `"openInChat"` (сразу открыть в чате Antigravity) или `"preview"` (открыть локальный просмотр переписки). |

## Сборка и установка

```bat
build.bat
```

Собирает `build\antigravity-chats-browser-0.3.1.vsix`.

Установка в **Antigravity IDE / VS Code / Cursor**:
1. Откройте **Extensions** (`Ctrl+Shift+X`).
2. Нажмите **`...`** вверху панели → **Install from VSIX...**.
3. Выберите файл `build\antigravity-chats-browser-0.3.1.vsix`.

## Лицензия

[MIT](LICENSE)
