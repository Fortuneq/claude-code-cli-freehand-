# Orca как десктопная оболочка

[Orca](https://github.com/stablyai/orca) — open-source agent IDE: запускает
CLI-агентов (Claude Code, Codex, OpenCode и др.) в графическом окне. Это не
Claude Desktop, но сюда можно подключить обычный `oc claude` — официальный
Claude Code с OpenCode-ключом.

## Вариант 1 — официальный Claude Code (`oc claude`)

Схема:

```text
Orca (GUI)
  └── Claude agent (surface: Terminal)
        └── ~/.local/bin/oc-claude
              └── claude (официальный CLI) + ANTHROPIC_* OpenCode env
```

### 1. Установить wrapper

```bash
./scripts/install-oc-claude.sh
# или вручную:
cp scripts/oc-claude ~/.local/bin/oc-claude
chmod +x ~/.local/bin/oc-claude
```

`oc-claude` делает то же, что твоя функция `oc`: берёт ключ из Keychain
(`opencode-api`), `secret-tool` или
`~/.config/claude-freehand/opencode.key`, выставляет
`ANTHROPIC_BASE_URL=https://opencode.ai/inference/go/anthropic`,
`ANTHROPIC_AUTH_TOKEN`, модели `deepseek-v4.1-flash` (или `OC_MODEL`) и
запускает официальный `claude`.

Проверка:

```bash
oc-claude --version
oc-claude -p "Reply with exactly: OK" --max-turns 1
```

### 2. Настроить Orca

**Settings → Agents → Claude** (per-agent launch defaults):

- **Command**: `/Users/<you>/.local/bin/oc-claude`
- **Arguments**: оставь `--dangerously-skip-permissions` (так Orca не будет
  спотыкаться о permission-диалоги) или очисти, если хочешь подтверждения.
- **Открывать Claude как**: **Командная строка** (Terminal).
  Structured Chat Orca использует нативный Anthropic-runtime и с OpenCode
  выдаёт «Claude isn't signed in» — для OpenCode нужен terminal surface.
- **AI Provider Accounts → Опрос использования Claude**: выключить. С OpenCode
  эти цифры всё равно не относятся к Anthropic.

После изменения поля Command нажми **Tab** (или кликни в другое поле), чтобы
значение сохранилось.

### 3. Проверка

В Orca открой workspace и запусти Claude либо из CLI:

```bash
orca agent launch --agent claude --worktree path:/path/to/project \
  --prompt "Reply with exactly: OK" --json
```

В терминале Orca появится ответ. Проверено: агент запускается через
`oc-claude` и отвечает (`Ответ PERSISTED`).

### Ограничения

- Structured Chat для Claude требует Anthropic-логина; с OpenCode используй
  Terminal (per-agent «Командная строка»).
- Orca's Claude usage/account tracking не будет отражать OpenCode.
- При первом запуске в новой папке Claude спросит trust; Orca умеет пропускать
  этот вопрос в настройках Folder trust.
- Orca может добавлять свои аргументы; wrapper передаёт их официальному CLI.

## Вариант 2 — наш форк (`oc-freehand`)

Если нужен FreeHand-промпт, редактируемый контекст и встроенный Chrome:

```text
Orca Settings → Agents → Claude
  Command:   /Users/<you>/.local/bin/oc-freehand
  Arguments: --chrome
  Открывать Claude как: Командная строка
```

`oc-freehand` — wrapper нашего билда (OpenCode + FreeHand). При кастомной
команде Orca может использовать terminal-backed Chat UI вместо structured
chat — это нормально. Подробнее: [`INSTALL.md`](../INSTALL.md).

## Claude Desktop

Нативное приложение Anthropic не принимает сторонний API key/base URL: оно
привязано к claude.ai, а `claude_desktop_config.json` — только MCP-серверы.
Поэтому OpenCode-ключ для модели там использовать нельзя; Orca — рабочий
GUI-путь.
