#!/usr/bin/env bash
# Claude Code FreeHand + OpenCode installer.
#
#   curl -fsSL https://raw.githubusercontent.com/Fortuneq/claude-code-cli-freehand-/freehand-opencode/install.sh | bash
#
# Installs Bun (portable, pinned), fetches the source, builds the standalone
# binary, installs ~/.local/bin/oc-freehand, and stores the OpenCode API key.
set -euo pipefail

REPO="${CLAUDE_FREEHAND_REPO:-Fortuneq/claude-code-cli-freehand-}"
REF="${CLAUDE_FREEHAND_REF:-freehand-opencode}"
BUN_VERSION="${CLAUDE_FREEHAND_BUN_VERSION:-1.4.5}"
HOME_DIR="${CLAUDE_FREEHAND_HOME:-$HOME/.local/share/claude-freehand}"
BIN_DIR="${CLAUDE_FREEHAND_BIN_DIR:-$HOME/.local/bin}"
CONFIG_DIR="${XDG_CONFIG_HOME:-$HOME/.config}/claude-freehand"
SRC="$HOME_DIR/src"
LITE="${CLAUDE_FREEHAND_LITE:-0}"
SKIP_BUILD="${CLAUDE_FREEHAND_SKIP_BUILD:-0}"
BUN="$HOME_DIR/bun/bun"

say() { printf '\033[1;36m→\033[0m %s\n' "$*"; }
ok()  { printf '\033[1;32m✓\033[0m %s\n' "$*"; }
warn(){ printf '\033[1;33m!\033[0m %s\n' "$*"; }
die() { printf '\033[1;31m✗\033[0m %s\n' "$*" >&2; exit 1; }

need() { command -v "$1" >/dev/null 2>&1 || die "Нужен $1"; }
need curl
need tar

OS="$(uname -s)"
ARCH="$(uname -m)"
case "$OS-$ARCH" in
  Darwin-arm64) BUN_ASSET="bun-darwin-aarch64" ;;
  Darwin-x86_64) BUN_ASSET="bun-darwin-x64" ;;
  Linux-aarch64|Linux-arm64) BUN_ASSET="bun-linux-aarch64" ;;
  Linux-x86_64) BUN_ASSET="bun-linux-x64" ;;
  *) die "Неподдерживаемая платформа: $OS $ARCH (нужны macOS arm64/x64 или Linux x64/arm64)" ;;
esac

mkdir -p "$HOME_DIR" "$BIN_DIR" "$CONFIG_DIR"
chmod 700 "$CONFIG_DIR"

AVAIL_KB="$(df -Pk "$HOME_DIR" | awk 'NR==2 {print $4}')"
if [ -n "$AVAIL_KB" ] && [ "$AVAIL_KB" -lt 900000 ]; then
  die "Мало свободного места: нужно ~900 МБ, доступно $((AVAIL_KB/1024)) МБ. Освободите диск и повторите."
fi
if [ -n "$AVAIL_KB" ] && [ "$AVAIL_KB" -lt 1500000 ] && [ "$LITE" != "1" ]; then
  warn "Свободно $((AVAIL_KB/1024)) МБ — включаю lite-режим (без standalone-бинарника)."
  LITE=1
fi

if command -v bun >/dev/null 2>&1; then
  BUN="$(command -v bun)"
  ok "Использую Bun: $BUN"
else
  say "Скачиваю Bun $BUN_VERSION ($BUN_ASSET)"
  mkdir -p "$HOME_DIR/bun"
  TMP_ZIP="$HOME_DIR/bun/bun.zip"
  curl -fsSL "https://github.com/oven-sh/bun/releases/download/bun-v${BUN_VERSION}/${BUN_ASSET}.zip" -o "$TMP_ZIP"
  if command -v unzip >/dev/null 2>&1; then
    unzip -oq "$TMP_ZIP" -d "$HOME_DIR/bun"
  elif command -v python3 >/dev/null 2>&1; then
    python3 -m zipfile -e "$TMP_ZIP" "$HOME_DIR/bun"
  else
    die "Нужен unzip или python3, чтобы распаковать Bun"
  fi
  rm -f "$TMP_ZIP"
  FOUND="$(find "$HOME_DIR/bun" -type f -name bun | head -1)"
  [ -n "$FOUND" ] || die "Не нашёл бинарник Bun после распаковки"
  chmod +x "$FOUND"
  BUN="$FOUND"
  ok "Bun установлен: $BUN"
fi

if [ "$SKIP_BUILD" = "1" ]; then
  [ -x "$BIN_DIR/oc-freehand" ] || die "Нет установленного oc-freehand для --skip-build"
  ok "Пропускаю сборку (CLAUDE_FREEHAND_SKIP_BUILD=1)"
else
say "Скачиваю исходники ($REPO@$REF)"
rm -rf "$SRC"
mkdir -p "$SRC"
curl -fsSL "https://codeload.github.com/${REPO}/tar.gz/refs/heads/${REF}" | tar -xz -C "$SRC" --strip-components=1
ok "Исходники в $SRC"

say "Ставлю зависимости"
(cd "$SRC" && PATH="$(dirname "$BUN"):$PATH" "$BUN" install)
if [ "$LITE" = "1" ]; then
  say "Lite-сборка: dist/cli.js (без 108-МБ standalone)"
  (cd "$SRC" && PATH="$(dirname "$BUN"):$PATH" "$BUN" run build)
  [ -f "$SRC/dist/cli.js" ] || die "Сборка не создала dist/cli.js"
  EXEC_LINE="exec \"$BUN\" \"$SRC/dist/cli.js\" \"\$@\""
  cp "$SRC/dist/cli.js" "$BIN_DIR/claude-freehand.js"
else
  say "Собираю standalone-бинарник (это может занять пару минут)"
  (cd "$SRC" && PATH="$(dirname "$BUN"):$PATH" "$BUN" run build:compile)
  [ -x "$SRC/dist/claude-freehand" ] || die "Сборка не создала dist/claude-freehand"
  cp "$SRC/dist/claude-freehand" "$BIN_DIR/claude-freehand"
  chmod +x "$BIN_DIR/claude-freehand"
  EXEC_LINE="exec \"$BIN_DIR/claude-freehand\" \"\$@\""
fi

cat > "$BIN_DIR/oc-freehand" <<WRAPPER
#!/usr/bin/env bash
CONFIG="\${XDG_CONFIG_HOME:-\$HOME/.config}/claude-freehand/env"
if [[ -f "\$CONFIG" ]]; then
  # shellcheck disable=SC1090
  source "\$CONFIG"
fi
export CLAUDE_CODE_PROVIDER="\${CLAUDE_CODE_PROVIDER:-opencode}"
export CLAUDE_CODE_HARNESS="\${CLAUDE_CODE_HARNESS:-freehand}"
export DISABLE_AUTOUPDATER="\${DISABLE_AUTOUPDATER:-1}"
$EXEC_LINE
WRAPPER
chmod +x "$BIN_DIR/oc-freehand"
ok "Установлено: $BIN_DIR/oc-freehand ($([ "$LITE" = 1 ] && echo lite || echo standalone))"

fi

# ── OpenCode key ────────────────────────────────────────────────────────
KEY="${OPENCODE_API_KEY:-}"
if [ -z "$KEY" ] && [ -r /dev/tty ] && [ -t 1 ]; then
  printf 'OpenCode Go API key (ввод скрыт, Enter — пропустить): ' > /dev/tty
  IFS= read -r -s KEY < /dev/tty || true
  printf '\n' > /dev/tty
fi

MODEL="deepseek-v4.1-flash"
if [ -n "$KEY" ]; then
  say "Проверяю ключ и список моделей"
  MODELS="$(curl -fsS --max-time 20 -H "Authorization: Bearer $KEY" \
    https://opencode.ai/inference/go/v1/models 2>/dev/null || true)"
  DETECTED="$(printf '%s' "$MODELS" | grep -o '"id":"[^"]*"' | sed 's/.*"id":"//;s/"$//' | grep -i 'deepseek' | head -1 || true)"
  if [ -n "$DETECTED" ]; then
    MODEL="$DETECTED"
    ok "Ключ принят. Модель: $MODEL"
  else
    warn "Не удалось проверить ключ/модели. Сохраняю ключ, модель по умолчанию: $MODEL"
  fi

  KEY_SAVED=0
  if [ "$OS" = "Darwin" ] && command -v security >/dev/null 2>&1; then
    if security add-generic-password -U -s opencode-api -a "$USER" -w "$KEY" >/dev/null 2>&1; then
      ok "Ключ сохранён в macOS Keychain (opencode-api)"
      KEY_SAVED=1
    else
      warn "Keychain не принял ключ (доступ отменён?) — сохраняю в файл"
    fi
  elif [ "$OS" = "Linux" ] && command -v secret-tool >/dev/null 2>&1; then
    if printf '%s' "$KEY" | secret-tool store --label='OpenCode API key' service opencode-api; then
      ok "Ключ сохранён в secret-tool"
      KEY_SAVED=1
    else
      warn "secret-tool не сохранил ключ — сохраняю в файл"
    fi
  fi
  if [ "$KEY_SAVED" = "0" ]; then
    printf '%s' "$KEY" > "$CONFIG_DIR/opencode.key"
    chmod 600 "$CONFIG_DIR/opencode.key"
    ok "Ключ сохранён в $CONFIG_DIR/opencode.key"
  fi

  umask 077
  {
    printf 'OC_MODEL=%s\n' "$MODEL"
    printf 'OPENCODE_BASE_URL=https://opencode.ai/inference/go/anthropic\n'
  } > "$CONFIG_DIR/env"
  chmod 600 "$CONFIG_DIR/env"
else
  warn "Ключ не введён. Добавьте позже:"
  echo "  security add-generic-password -U -s opencode-api -a \"\$USER\" -w"
fi

# ── Optional external Chrome backends ──────────────────────────────────
if [ -x "$SRC/scripts/install-backends.sh" ] && [ -r /dev/tty ] && [ -t 1 ]; then
  printf 'Установить опциональные Chrome-бэкенды (mcp-chrome/browser-use)? [y/N]: ' > /dev/tty
  IFS= read -r BACKENDS < /dev/tty || true
  case "$BACKENDS" in
    y|Y|yes|YES)
      "$SRC/scripts/install-backends.sh" all || warn "Внешние бэкенды не установлены полностью"
      ;;
  esac
fi

"$BIN_DIR/oc-freehand" --version >/dev/null
echo
ok "Готово"
echo "  Запуск:  oc-freehand --chrome"
echo "  Без Chrome: oc-freehand"
echo "  Ключ/модель: $CONFIG_DIR/env"
case ":$PATH:" in
  *":$BIN_DIR:"*) ;;
  *) echo "  Добавьте в PATH: export PATH=\"$BIN_DIR:\$PATH\"" ;;
esac
