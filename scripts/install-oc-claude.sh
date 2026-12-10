#!/usr/bin/env bash
set -euo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
mkdir -p "$HOME/.local/bin"
install -m 755 "$DIR/oc-claude" "$HOME/.local/bin/oc-claude"
echo "Установлено: $HOME/.local/bin/oc-claude"
echo
echo "Orca: Settings → Agents → Claude:"
echo "  Command:   $HOME/.local/bin/oc-claude"
echo "  Arguments: --dangerously-skip-permissions (или пусто)"
echo "  Открывать Claude как: Командная строка"
echo "  AI Provider Accounts → Опрос использования Claude: выключить"
