#!/bin/sh
# PreToolUse (Bash|PowerShell): thin wrapper over guard-delete.cjs (which delegates to native forma-core
# when available, else core/rules/guard-delete.cjs + command-policy.cjs). Exit 0 allow, exit 2 deny.

ROOT="${CLAUDE_PROJECT_DIR:-.}"
HOOK_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
cd "$ROOT" || exit 0
command -v node >/dev/null 2>&1 || exit 0

if [ -f "$ROOT/.claude/hooks/guard-delete.cjs" ]; then
  exec node "$ROOT/.claude/hooks/guard-delete.cjs"
elif [ -f "$HOOK_DIR/guard-delete.cjs" ]; then
  exec node "$HOOK_DIR/guard-delete.cjs"
fi
exit 0
