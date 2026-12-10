# Orca как десктопная оболочка

[Orca](https://github.com/stablyai/orca) — open-source agent IDE: он запускает
CLI-агентов (Claude Code, Codex, OpenCode и др.) в графическом окне. Это не
Claude Desktop и не клиент Anthropic API, но наш форк можно подключить как
«Claude Code»-агента через per-agent command override.

## Схема

```text
Orca (Electron GUI)
  └── Claude Code agent
        └── ~/.local/bin/oc-freehand   # наш wrapper: OpenCode + FreeHand
              └── claude-freehand --provider opencode --harness freehand
```

Orca в роли оболочки, наш бинарник — в роли агента. Ключ OpenCode и модель
берутся из `~/.config/claude-freehand/env` / Keychain, как обычно.

## Настройка

1. Установи Orca:

```bash
brew install --cask stablyai/orca/orca
# или https://orca.dev/download
```

2. Установи наш билд (`install.sh`) и проверь:

```bash
oc-freehand --version
```

3. В Orca: **Settings → Agents → Claude Code → per-agent launch defaults**
   (в разных версиях — «Launch defaults» / «Command and Arguments»).

   - **Command**: абсолютный путь к wrapper:

     ```text
     /Users/<you>/.local/bin/oc-freehand
     ```

   - **Arguments**: `--chrome` (если нужны встроенные Chrome-инструменты),
     иначе оставь пустым.
   - **Environment**: включи «Use your shell environment» (по умолчанию), чтобы
     wrapper видел `PATH` и конфиг.
   - **Chat | CLI**: выбери CLI или Chat. Для кастомной команды Orca может
     использовать terminal-backed Chat UI вместо structured native chat — это
     нормально, CLI-протокол тот же.

4. Открой worktree и запусти агента **Claude Code**. В терминале Orca должен
   появиться наш FreeHand/OpenCode-интерфейс.

## Ограничения

- Orca's Claude account/usage tracking рассчитан на Anthropic-логин. С OpenCode
  эти цифры будут пустыми/неточными — не ориентируйся на них.
- При кастомной команде Orca может отключить structured native chat и
  использовать terminal-backed Chat UI. Функционально это тот же CLI.
- Orca может передавать свои аргументы (`--settings`, permission-флаги и т.п.).
  Наш форк — тот же Claude Code CLI, флаги поддерживаются; профиль OpenCode
  применяется после применения settings-env.
- Встроенный Chrome: добавь `--chrome` в Arguments; профиль выбирается внутри
  сессии `/chrome-mcp profiles` / `/chrome-mcp profile "Profile 1"`.
- Агент **OpenCode** в Orca — это обычный OpenCode CLI, а не наш форк. Чтобы
  получить FreeHand/Chrome/кастомный контекст, используй слот **Claude Code** с
  command override.
- Это не официальная интеграция Orca с нашим форком; проверяй на своей версии
  Orca. Механизм per-agent Command/Arguments документирован в
  [Settings → Agents](https://orca.dev/docs/settings#agents).

## Альтернатива без Orca

Если GUI не нужен — `oc-freehand` в терминале. Если нужен именно чат-клиент с
OpenCode-ключом, см. обсуждение прокси/LiteLLM: Claude Desktop нативно такой
ключ не принимает.
