#!/bin/sh
# PostToolUse (Claude adapter): thin wrapper over Node.js calling sync-engines.cjs --file (prohibition 16).
# Never blocks: exit 0.

cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
command -v node >/dev/null 2>&1 || exit 0
[ -f .claude/scripts/sync-engines.cjs ] || exit 0
[ -f .forma/i18n/cli.cjs ] || exit 0

exec node -e '
const { spawnSync } = require("node:child_process");
let raw = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (d) => { raw += d; });
process.stdin.on("end", () => {
  let file = "";
  try {
    const j = JSON.parse(raw);
    file = String((j && j.tool_input && (j.tool_input.file_path || j.tool_input.path)) || "");
  } catch { return; }
  if (!file) return;
  const r = spawnSync(process.execPath, [".claude/scripts/sync-engines.cjs", "--file", file], { encoding: "utf8" });
  const problems = String(r.stdout || "").trim();
  if (!problems) return;
  spawnSync(process.execPath, [".forma/i18n/cli.cjs", "hook-output", "PostToolUse", "hook.clean_zone_user", "hook.clean_zone_agent"], {
    input: problems,
    stdio: ["pipe", "inherit", "inherit"],
  });
});
'
