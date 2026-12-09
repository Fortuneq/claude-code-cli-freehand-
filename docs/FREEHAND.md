# FreeHand-режим в оболочке Claude Code

Upstream: [microsoft/FreeHand](https://github.com/microsoft/FreeHand) — MIT,
Copyright (c) Microsoft Corporation. Промпт взят из
`src/freehand/prompt.md` и адаптирован под Claude Code.

## Исходный промпт upstream

```text
You are a coding agent. You run inside a minimal framework: one loop that sends
this conversation to you, executes the tools you call, and appends their results.
Nothing else is decided for you. ...

Tool: bash.

Your editable context is stored in {transcript_path}. The framework writes it
after every turn. You can edit it to remove, shorten or reorganize anything; if
the file changes, your version is what gets sent next. ...

After each turn the framework appends one line with the turn number, the current
context size, tokens and cost so far, and elapsed time. When the task is done,
reply without calling a tool: that reply ends the task, so say what was produced
and where.
```

## Что изменено и почему

| Upstream | В форке | Причина |
|---|---|---|
| `Tool: bash` | `Tool: Bash` | Имя инструмента в Claude Code |
| `{transcript_path}` | `{context_path}` | Отдельный редактируемый JSON-файл, а не журнал транскрипта Claude Code |
| формат транскрипта upstream | JSON-массив сообщений Anthropic API | Харнес отправляет файл напрямую в API |
| `{image_part}` в транскрипте | удалено | В режиме FreeHand доступен только `Bash` |
| метр дописывается в контекст | метр в статусной строке | Claude Code показывает токены/стоимость в UI |
| произвольный набор инструментов | только `Bash` | Принцип «один shell» |

## Как работает самоуправление контекстом

Файл по умолчанию: `<session>.freehand.json` рядом с транскриптом сессии.
Переопределение: `CLAUDE_CODE_FREEHAND_CONTEXT=/path/context.json`.

Перед каждым запросом основного цикла (`services/api/claude.ts`):

1. харнес читает JSON-файл (если он есть);
2. если файл изменился с прошлой записи — это правка модели, она становится
   базой;
3. из in-memory истории берутся только новые сообщения (assistant tool_use,
   tool_result, финальный ответ, новый ход пользователя) и дописываются в
   конец, если их ещё нет;
4. результат записывается обратно (mode `0600`) и отправляется в API как есть.

Поэтому модель может через `Bash` сделать, например:

```bash
jq 'map(select(.role == "user" or (.content | tostring | contains("важное"))))' \
  "$CTX" > "$CTX.tmp" && mv "$CTX.tmp" "$CTX"
```

и следующий запрос уйдёт уже с сокращённым контекстом. Результаты инструментов,
которые появятся после правки, харнес допишет в конец.

Если правка ломает JSON или массив больше не начинается с `user`, харнес
откатывается на in-memory историю и перезаписывает файл. Существующий файл
подхватывается при перезапуске/резюме: дописываются только новые ходы после его
последнего сообщения (или текущий ход пользователя), поэтому удаления, сделанные
моделью, сохраняются.

## Что включено в режим

```
CLAUDE_CODE_HARNESS=freehand   (или --harness freehand / --freehand)
CLAUDE_CODE_FREEHAND=1
DISABLE_AUTO_COMPACT=1
DISABLE_COMPACT=1
CLAUDE_CODE_DISABLE_AUTO_MEMORY=1
CLAUDE_CODE_DISABLE_CLAUDE_MDS=1
```

Плюс:

- `constants/prompts.ts:getSystemPrompt()` возвращает промпт FreeHand;
- `tools.ts:getTools()` и `utils/toolPool.ts:mergeAndFilterTools()` оставляют
  только `Bash` по умолчанию; MCP-инструменты включаются на сессию командой
  `/freehand-mcp on [servers]` (по умолчанию в контекст не попадают);
- `context.ts` не добавляет git-снимок и `CLAUDE.md`;
- `services/api/claude.ts` не добавляет `AGENT_SDK_PREFIX` и billing-заголовок;
- `/chrome-mcp` подключает встроенный Chrome MCP (CDP); внешние mcp-chrome/browser-use — опционально;
- `utils/freehandContext.ts` синхронизирует редактируемый контекст.

## Проверка

E2E на локальном Anthropic-совместимом mock:

1. первый запрос — исходный ход пользователя;
2. mock отвечает `tool_use` с командой `Bash`, переписывающей контекст-файл;
3. CLI выполняет команду;
4. второй запрос содержит первым сообщением `EDITED CONTEXT MARKER`, затем
   assistant `tool_use` и user `tool_result`.

Это подтверждает, что правка файла меняет следующий запрос, а результаты
инструментов дописываются харнесом.

Интерактивный прогон в pty: `hello` + Enter отправляется, `Bash` выполняется
без диалога разрешений, второй запрос уходит с `EDITED CONTEXT MARKER`,
в TUI появляется ответ `DONE`. Проверены также сохранение существующего
контекст-файла между процессами и наличие `cache_control` только в исходящем
запросе.

## Кэш, изображения и безопасность

- Перед отправкой к последнему текстовому блоку добавляется один
  `cache_control: {type: "ephemeral"}`; в файл он не пишется, поэтому правки
  модели остаются чистыми. Prompt caching работает.
- Изображение можно добавить прямо в JSON как Anthropic image-блок:
  `{"type":"image","source":{"type":"base64","media_type":"image/png","data":"..."}}`.
  `Bash` умеет подготовить base64.
- Внизу TUI отображается `ctx <токены> / <окно> · <процент>% used`; `/cost`
  показывает стоимость и время.
- Как и upstream FreeHand, `Bash` в этом режиме выполняется без подтверждения
  (`checkPermissions` возвращает allow). Это осознанно; запускайте на
  доверенном коде или в контейнере/VM.

## Отличия от upstream, которые остаются

- Контекст — JSON API-сообщений, а не собственный транскрипт FreeHand.
- Метр — статусная строка терминала.
- UI Claude Code показывает исходную историю; модель может видеть её
  отредактированную версию. Это осознанно: оболочка остаётся клодовой.
