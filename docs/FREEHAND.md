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
| «правьте transcript, и он уйдёт в следующий запрос» | «живым контекстом управляет харнес; правка файла не меняет следующий запрос» | Claude Code держит историю в памяти, а JSONL — журнал, а не источник контекста |
| `{image_part}` в транскрипте | удалено | В режиме FreeHand доступен только `Bash`, image-блоков нет |
| метр дописывается в контекст | метр в статусной строке | Claude Code показывает токены/стоимость в UI |
| произвольный набор инструментов харнеса | только `Bash` | Сохраняем принцип «один shell» |

Плейсхолдер `{transcript_path}` подставляется из
`utils/sessionStorage.ts:getTranscriptPath()`.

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
  только `Bash` (MCP-инструменты и SDK-инструменты отбрасываются);
- `context.ts` не добавляет git-снимок и `CLAUDE.md`;
- `services/api/claude.ts` не добавляет `AGENT_SDK_PREFIX` и billing-заголовок.

## Граница честности

Это **не** полная реализация FreeHand. Настоящий FreeHand позволяет модели
редактировать транскрипт, и следующий запрос собирается уже из изменённого
файла. В Claude Code цикл запросов использует in-memory messages; чтобы
получить такое поведение, нужно переписывать `QueryEngine`/`query.ts` и
синхронизацию транскрипта. В форке это сознательно не сделано, чтобы не
выдавать приближение за оригинал.
