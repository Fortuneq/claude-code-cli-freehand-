# Сборка и запуск исследовательского форка

Этот репозиторий — неполный дамп исходников Claude Code CLI. Здесь добавлена
реконструкция сборки (Bun), профиль провайдера **OpenCode** и режим харнеса
**FreeHand**. Оболочка (терминальный UI, команды, инструменты) остаётся от
Claude Code.

## Установка для друзей

```bash
curl -fsSL https://raw.githubusercontent.com/Fortuneq/claude-code-cli-freehand-/freehand-opencode/install.sh | bash
```

`install.sh` скачивает Bun, исходники, собирает standalone-бинарник, ставит
`~/.local/bin/oc-freehand` и спрашивает OpenCode API key (скрытый ввод).
При нехватке места автоматически переходит в lite-режим (`dist/cli.js` + Bun).
Ключ сохраняется в Keychain / secret-tool / файл. Полная инструкция —
[`INSTALL.md`](INSTALL.md), видео — [`docs/media/install-demo.mp4`](docs/media/install-demo.mp4).

Опциональные внешние Chrome-бэкенды:

```bash
~/.local/share/claude-freehand/src/scripts/install-backends.sh all
```

## Требования

- **Bun 1.4.5+** (сборка проверена на 1.4.5, macOS arm64).
- macOS или Linux.
- Ключ OpenCode Go — только если используете провайдер `opencode`.
- Node.js не нужен.

## Установка и сборка

```bash
bun install

# 1) быстрый вариант: запуск через Bun
bun run build
bun dist/cli.js --version

# 2) standalone-бинарник (в dist/claude-freehand)
bun run build:compile
./dist/claude-freehand --version
```

`bun run build` кладёт `dist/cli.js` (~24 МБ). `bun run build:compile` дополнительно
собирает самодостаточный бинарник (~108 МБ).

Переменные сборки:

| Переменная | По умолчанию | Что делает |
|---|---|---|
| `CLAUDE_CODE_BUILD_VERSION` | `2.1.340-freehand` | Версия в `--version` и MACRO |
| `CLAUDE_CODE_FEATURES` | пусто | Фичефлаги Bun через запятую |
| `CLAUDE_CODE_SOURCEMAP` | `0` | `1` — external sourcemap |
| `BUILD_OUTDIR` | `dist` | Каталог сборки |
| `CLAUDE_CODE_BINARY_NAME` | `claude-freehand` | Имя бинарника при `--compile` |

Пример с фичефлагами:

```bash
CLAUDE_CODE_FEATURES=HISTORY_PICKER,AUTO_THEME bun run build
```

## Профиль OpenCode

Ключ ищется в таком порядке:

1. `OPENCODE_API_KEY`;
2. macOS Keychain: сервис `opencode-api`, аккаунт `$USER`;
3. Linux: `secret-tool lookup service opencode-api`.

Сохранить ключ в Keychain:

```bash
security add-generic-password -U -s opencode-api -a "$USER" -w
```

Запуск с OpenCode:

```bash
# флагами
./dist/claude-freehand --provider opencode

# или окружением
CLAUDE_CODE_PROVIDER=opencode ./dist/claude-freehand

# лаунчер: OpenCode + FreeHand по умолчанию
./bin/oc-freehand
```

Профиль выставляет те же переменные, что и документированная функция `oc`:

```text
ANTHROPIC_BASE_URL=https://opencode.ai/inference/go/anthropic
ANTHROPIC_AUTH_TOKEN=<ключ>
ANTHROPIC_MODEL=<OC_MODEL | deepseek-v4.1-flash>
ANTHROPIC_DEFAULT_{OPUS,SONNET,HAIKU}_MODEL=<то же>
CLAUDE_CODE_SUBAGENT_MODEL=<то же>
API_TIMEOUT_MS=600000
```

Переопределения:

```bash
OC_MODEL=deepseek-v4-pro ./bin/oc-freehand
OC_MODEL=glm-5.3 ./bin/oc-freehand
OPENCODE_BASE_URL=http://127.0.0.1:8787 ./bin/oc-freehand   # локальный mock/прокси
OPENCODE_CONTEXT_WINDOW=1000000 ./bin/oc-freehand           # окно контекста (по умолчанию 1M)
```

Актуальный ID модели в OpenCode:

```bash
curl -s https://opencode.ai/inference/go/v1/models \
  -H "Authorization: Bearer $(security find-generic-password -s opencode-api -a "$USER" -w)" \
  | jq -r '.data[].id' | grep deepseek
```

`--provider anthropic` и `--provider opencode` можно чередовать в одном
бинарнике; `--model` по-прежнему имеет приоритет над модельными env-переменными.

## Режим FreeHand

```bash
./dist/claude-freehand --harness freehand --provider opencode
./bin/oc-freehand                      # то же самое
./dist/claude-freehand --freehand      # короткий алиас
```

Что делает режим:

- заменяет системный промпт на промпт FreeHand (~200 слов);
- оставляет **один инструмент — `Bash`**;
- убирает MCP-инструменты, `CLAUDE.md`, автоматическую память и git-снимок;
- отключает авто-компакцию (`DISABLE_AUTO_COMPACT`, `DISABLE_COMPACT`);
- не добавляет служебный SDK-префикс и billing-заголовок в system prompt.

Как работает самоуправление контекстом:

- модель получает путь к `*.freehand.json` в системном промпте;
- файл — JSON-массив сообщений Anthropic API (`{"role","content"}`);
- перед каждым запросом основного цикла харнес читает файл, дописывает новые
  tool results/ходы и отправляет ровно то, что лежит в файле;
- если модель через `Bash` отредактировала файл, следующий запрос уходит уже
  с её версией; результаты инструментов дописываются после её правок.

Чем ещё отличается:

- формат контекста — JSON-массив API-сообщений, а не транскрипт upstream;
- метр показывается в статусной строке терминала, а не отдельной строкой,
  дописываемой в контекст;
- изображение добавляется как Anthropic image-блок прямо в JSON (Bash +
  base64), а не через `{image_part}`;
- правки сохраняются в файле и подхватываются при перезапуске/резюме:
  дописываются только новые ходы после последнего сообщения файла, удаления
  модели сохраняются; невалидный JSON откатывается на in-memory историю;
- один prompt-cache маркер добавляется к последнему текстовому блоку перед
  отправкой; в редактируемый файл он не пишется;
- внизу TUI показывается `ctx <токены> / <окно> · <процент>% used`; `/cost`
  показывает стоимость и время.

**Безопасность:** как и upstream FreeHand, режим не спрашивает подтверждения
на команды `Bash` — они выполняются сразу. Запускайте на коде, которому
доверяете, лучше в контейнере/VM.

Детали адаптации промпта и отличия от upstream — в
[`docs/FREEHAND.md`](docs/FREEHAND.md).

## MCP по требованию (FreeHand)

В FreeHand MCP-инструменты по умолчанию не попадают в контекст. Включение —
на текущую сессию:

```text
/freehand-mcp          # статус
/freehand-mcp on       # все настроенные MCP-серверы
/freehand-mcp on chrome-mcp,browser-use   # только эти серверы
/freehand-mcp off      # убрать из контекста
```

Для неинтерактивного запуска:

```bash
CLAUDE_CODE_FREEHAND_MCP=1 CLAUDE_CODE_FREEHAND_MCP_SERVERS=chrome-mcp ...
```

`/freehand-mcp on` без списка серверов подтянет все MCP-инструменты (у автора
это ~80 atlassian/whiteboard — это заметный расход контекста). Указывайте
серверы явно, если нужен только браузер.

## Chrome (встроенный, без расширения)

В форке вместо заглушки `@ant/claude-for-chrome-mcp` работает собственный
Chrome MCP-сервер на Chrome DevTools Protocol. Расширение и подписка claude.ai
не нужны.

```text
./bin/oc-freehand --chrome          # сразу с Chrome-инструментами
/chrome-mcp                         # включить Chrome MCP на текущую сессию
```

Сервер подключается к `http://127.0.0.1:9222`; если порт закрыт — сам запускает
Chrome с отдельным профилем (`~/.claude/chrome-cdp-profile`) и remote debugging.
Для входа в свои аккаунты запустите свой Chrome с
`--remote-debugging-port=9222` (или задайте `CLAUDE_CODE_CHROME_URL`).
`--chrome` автоматически включает MCP только для сервера `chrome`, без
`mcp add` и ручного `/freehand-mcp`.

Инструменты: `chrome_tabs`, `chrome_new_tab`, `chrome_close_tab`,
`chrome_navigate`, `chrome_get_text`, `chrome_evaluate`, `chrome_click`,
`chrome_fill`, `chrome_screenshot`.

Профили Chrome:

```text
/chrome-mcp profiles                 # Default, Profile 1, имена, email
/chrome-mcp profile "Profile 1"      # свой залогиненный профиль (Chrome закрыть)
/chrome-mcp profile dedicated work   # отдельный ~/.claude/chrome-profiles/work
/chrome-mcp profile reset
```

Альтернативы: `/chrome-mcp mcp-chrome` (расширение Chrome) и
`/chrome-mcp browser-use` (Python CLI). Обе — опциональны; установка:
`scripts/install-backends.sh`.

## Голос — выключен

`VOICE_MODE` не входит в сборку по умолчанию: команда `/voice` не
регистрируется, голосовые инструменты в контекст не попадают.

Код локального STT (ffmpeg/SoX + Whisper-совместимый endpoint) остался для
экспериментов. Собрать с голосом:

```bash
CLAUDE_CODE_FEATURES=VOICE_MODE bun run build:compile
export CLAUDE_CODE_VOICE_STT_URL=http://127.0.0.1:8000/v1/audio/transcriptions
```

По умолчанию голос недоступен.

## Картинки

`image-processor-napi` — npm-пустышка; добавлен guard и fallback на `sharp`.
Проверено: PNG 3000×2000 → 2000×1333, лимиты соблюдаются. В FreeHand картинка
добавляется как Anthropic image-блок в редактируемый JSON.

## Как из дампа получилась сборка

В исходном дампе не было ни `package.json`, ни `tsconfig.json`, и отсутствовала
часть модулей и ассетов. Добавлено:

- `package.json` + `bun.lock` с публичными зависимостями;
- `tsconfig.json` с алиасом `src/* → ./*` (дамп — это бывший `src/`);
- `scripts/build.ts` — сборка Bun с `MACRO.*`, text-лоадером для `.md`/`.txt`
  и фичефлагами;
- 158 заглушек отсутствующих модулей (файлы с заголовком
  `AUTO-GENERATED STUB`) 29 пустых `.md`-плейсхолдеров для встроенных скиллов и 4 пустых `.txt`-промпта;
- заглушки приватных пакетов `@ant/*` в `stubs/`;
- фиксы, без которых сборка не стартовала: `-d2e` → `--debug-to-stderr`,
  удалённые импорты `global.d.ts` в `ink/components/{Box,ScrollBox}.tsx`;
- `color-diff-napi` заменён на локальный TS-порт `native-ts/color-diff`
  (подсветка кода, цвета диффов и панель уведомлений).

Заглушки возвращают `Proxy`-функцию: код собирается и запускается, но
функциональность соответствующих модулей — no-op. Если у вас есть полные
исходники, замените файлы с заголовком `AUTO-GENERATED STUB` на реальные.

Пересоздать заглушки после добавления исходников:

```bash
python3 scripts/stubgen.py .
```

## Ограничения

- Дамп неполный: часть команд, скиллов и внутренних пакетов отсутствует.
- Нет проверки типов — сборка идёт через bundler Bun без `tsc`.
- Приватные `@ant/*` (computer-use) — заглушки; встроенный Chrome MCP — свой.
- Автообновление отключено в лаунчере (`DISABLE_AUTOUPDATER=1`): иначе
  бинарник может замениться официальным Claude Code.
- Исходный код принадлежит Anthropic, PBC. Репозиторий — исследовательский;
  используйте на свой риск и только там, где это допустимо.
