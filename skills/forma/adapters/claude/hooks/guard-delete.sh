#!/bin/sh
# PreToolUse (Bash|PowerShell): the deletion guard of the protected paths (AGENTS.md section 2, prohibition 1).
#
# The shim keeps the wiring of `.claude/settings.json` and delegates every judgement to
# `.claude/hooks/guard-delete.cjs`, which reads the protocol registry
# `.forma/rules/protected-paths.json` through the common core rulebook
# `.forma/rules/guard-delete.cjs`. No path list lives here.
#
# A one-time permission is the core's own: the UserPromptSubmit hook unlock-delete.sh writes the
# marker on the human's code phrase and the core consumes it on the first hit.

HOOK_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd) || exit 0

exec node "$HOOK_DIR/guard-delete.cjs"
