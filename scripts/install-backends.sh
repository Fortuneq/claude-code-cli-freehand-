#!/usr/bin/env bash
# Optional external Chrome backends. The built-in CDP server does not need
# these; install them only if you want the mcp-chrome extension or browser-use.
set -euo pipefail

HOME_DIR="${CLAUDE_FREEHAND_HOME:-$HOME/.local/share/claude-freehand}"
say() { printf '\033[1;36m→\033[0m %s\n' "$*"; }
ok() { printf '\033[1;32m✓\033[0m %s\n' "$*"; }

install_mcp_chrome() {
  if ! command -v npm >/dev/null 2>&1; then
    echo "npm не найден — пропускаю mcp-chrome" >&2
    return 1
  fi
  say "Устанавливаю mcp-chrome-bridge"
  npm install -g mcp-chrome-bridge
  if command -v mcp-chrome-bridge >/dev/null 2>&1; then
    mcp-chrome-bridge register || true
  fi
  mkdir -p "$HOME_DIR/backends/mcp-chrome"
  say "Скачиваю расширение mcp-chrome"
  curl -fsSL "https://github.com/hangwin/mcp-chrome/releases/latest/download/mcp-chrome-extension.zip" \
    -o "$HOME_DIR/backends/mcp-chrome/extension.zip" || {
      echo "Не удалось скачать расширение; возьмите его со страницы releases." >&2
      return 1
    }
  if command -v unzip >/dev/null 2>&1; then
    unzip -oq "$HOME_DIR/backends/mcp-chrome/extension.zip" -d "$HOME_DIR/backends/mcp-chrome/extension"
  fi
  ok "mcp-chrome: загрузите unpacked-расширение из $HOME_DIR/backends/mcp-chrome/extension"
  echo "  chrome://extensions → Developer mode → Load unpacked"
  echo "  затем в сессии: /chrome-mcp mcp-chrome"
}

install_browser_use() {
  if ! command -v uv >/dev/null 2>&1; then
    say "Устанавливаю uv"
    curl -LsSf https://astral.sh/uv/install.sh | sh
    export PATH="$HOME/.local/bin:$PATH"
  fi
  say "Устанавливаю browser-use"
  uv tool install browser-use
  browser-use skill install || true
  ok "browser-use установлен"
  echo "  включите chrome://inspect/#remote-debugging и используйте /chrome-mcp browser-use"
}

case "${1:-all}" in
  mcp-chrome) install_mcp_chrome ;;
  browser-use) install_browser_use ;;
  all) install_mcp_chrome || true; install_browser_use || true ;;
  *) echo "usage: $0 [mcp-chrome|browser-use|all]" >&2; exit 1 ;;
esac
