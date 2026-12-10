# Установка для друзей

Одна команда: скачивает Bun, собирает бинарник, ставит `oc-freehand`, спрашивает
ключ OpenCode.

```bash
curl -fsSL https://raw.githubusercontent.com/Fortuneq/claude-code-cli-freehand-/freehand-opencode/install.sh | bash
```

Поддерживается macOS (arm64/x64) и Linux (x64/arm64). Windows — через WSL2.

## Что спросит установщик

1. **OpenCode Go API key** — ввод скрыт, ключ не печатается.
   - macOS: сохраняется в Keychain (`opencode-api`).
   - Linux: `secret-tool`, иначе файл `~/.config/claude-freehand/opencode.key` (0600).
   - Ключ проверяется через `/v1/models`; модель выбирается автоматически
     (обычно `deepseek-v4.1-flash`) и пишется в
     `~/.config/claude-freehand/env`.
2. **Опциональные Chrome-бэкенды** — mcp-chrome / browser-use. Можно ответить `N`:
   встроенный Chrome уже работает без них.

Установка без sudo. Бинарник и данные:

```text
~/.local/bin/oc-freehand
~/.local/bin/claude-freehand
~/.local/share/claude-freehand/      # Bun, исходники, сборка
~/.config/claude-freehand/env        # OC_MODEL и базовый URL
```

Если `~/.local/bin` нет в `PATH`:

```bash
export PATH="$HOME/.local/bin:$PATH"
```

## Запуск

```bash
oc-freehand                # OpenCode + FreeHand
oc-freehand --chrome       # + встроенные Chrome-инструменты
```

Внутри сессии:

```text
/freehand-mcp status               # MCP выключен по умолчанию
/freehand-mcp on chrome-mcp        # включить только выбранный сервер
/chrome-mcp                        # встроенный Chrome MCP (CDP)
/chrome-mcp profiles               # список профилей Chrome
/chrome-mcp profile "Profile 1"    # выбрать профиль (Chrome нужно закрыть)
/chrome-mcp profile dedicated work # отдельный профиль
/chrome-mcp mcp-chrome             # внешний mcp-chrome
/chrome-mcp browser-use            # внешний browser-use
```

## Chrome-профили

Встроенный сервер по умолчанию использует отдельный профиль
`~/.claude/chrome-cdp-profile`. Чтобы работать в своём залогиненном Chrome:

1. Полностью закрой Chrome (Cmd+Q).
2. `/chrome-mcp profile "Profile 1"` (или `Default`, имя, email из
   `/chrome-mcp profiles`).
3. Следующий Chrome-инструмент запустит Chrome с этим профилем и remote debugging.

Если Chrome уже запущен без `--remote-debugging-port=9222`, подключиться к его
окну нельзя — нужен перезапуск. Для отдельного профиля:
`/chrome-mcp profile dedicated work` → `~/.claude/chrome-profiles/work`.

## Полная и lite-сборка

- Полная: standalone-бинарник ~108 МБ, нужно ~1.5 ГБ свободного места.
- Lite: `dist/cli.js` + Bun, нужно ~900 МБ. Включается автоматически при
  нехватке места или вручную:

```bash
CLAUDE_FREEHAND_LITE=1 curl -fsSL .../install.sh | bash
```

## Обновление и ключ

Повторный запуск установщика обновляет исходники и бинарник, ключ и модель
сохраняются. Обновить только ключ/модель без пересборки:

```bash
CLAUDE_FREEHAND_SKIP_BUILD=1 curl -fsSL .../install.sh | bash
```

Ключ вручную:

```bash
security add-generic-password -U -s opencode-api -a "$USER" -w
# или
mkdir -p ~/.config/claude-freehand
printf '%s' 'sk-...' > ~/.config/claude-freehand/opencode.key
chmod 600 ~/.config/claude-freehand/opencode.key
```

## GUI-оболочка Orca

[Orca](https://github.com/stablyai/orca) — open-source agent IDE. Можно
подключить обычный `oc claude` (официальный Claude Code + OpenCode):

```bash
./scripts/install-oc-claude.sh
```

В Orca: **Settings → Agents → Claude → per-agent launch defaults**

- **Command**: `/Users/<you>/.local/bin/oc-claude`
- **Arguments**: `--dangerously-skip-permissions` (или пусто)
- **Открывать Claude как**: **Командная строка** (structured Chat требует
  Anthropic-логин)
- **AI Provider Accounts → Опрос использования Claude**: выключить

Альтернатива — наш форк: Command `~/.local/bin/oc-freehand`, Arguments
`--chrome`. Подробности: [`docs/ORCA.md`](docs/ORCA.md).

## Внешние Chrome-бэкенды

```bash
~/.local/share/claude-freehand/src/scripts/install-backends.sh all
```

- **mcp-chrome**: ставит bridge, качает расширение; дальше
  `chrome://extensions` → Load unpacked → `/chrome-mcp mcp-chrome`.
- **browser-use**: ставит uv/browser-use; включите
  `chrome://inspect/#remote-debugging` → `/chrome-mcp browser-use`.

В FreeHand можно вообще не включать MCP и вызывать `browser-use` через `Bash`.

## Удаление

```bash
rm -f ~/.local/bin/oc-freehand ~/.local/bin/claude-freehand \
      ~/.local/bin/claude-freehand.js
rm -rf ~/.local/share/claude-freehand ~/.config/claude-freehand
security delete-generic-password -s opencode-api -a "$USER" 2>/dev/null || true
```

## Если что-то пошло не так

| Симптом | Что делать |
|---|---|
| «Мало свободного места» | Освободите ~900 МБ (lite) или ~1.5 ГБ (полная) |
| Keychain «authorization canceled» | Ключ сохранён в файл; можно повторить `security add-generic-password` |
| `oc-freehand: command not found` | `export PATH="$HOME/.local/bin:$PATH"` |
| Chrome-инструменты не видят вкладки | Закройте Chrome и выберите профиль; проверьте `http://127.0.0.1:9222/json/version` |
| Нет `/voice` | Голос выключен в этой сборке — так и задумано |
| Нужна другая ветка | `CLAUDE_FREEHAND_REF=master ...` |

## Видео

[`docs/media/install-demo.mp4`](docs/media/install-demo.mp4) · GIF:
[`docs/media/install-demo.gif`](docs/media/install-demo.gif)

**Безопасность:** FreeHand выполняет `Bash` без подтверждений, как upstream.
Запускайте на доверенном коде или в контейнере/VM.
