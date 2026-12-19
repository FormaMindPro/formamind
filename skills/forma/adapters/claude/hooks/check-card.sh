#!/bin/sh
# PostToolUse (Claude adapter): thin wrapper over Node.js calling check-board.cjs on .devtool/features/*.md.
# Never blocks: exit 0.

cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
command -v node >/dev/null 2>&1 || exit 0
[ -f .forma/board/check-board.cjs ] || exit 0
[ -f .forma/i18n/cli.cjs ] || exit 0

exec node -e '
const path = require("node:path");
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
  if (!/\.devtool[\/\\]features[\/\\].*\.md$/.test(file)) return;
  const id = path.basename(file, ".md");
  const r = spawnSync(process.execPath, [".forma/board/check-board.cjs", id], { encoding: "utf8" });
  const problems = (String(r.stdout || "") + String(r.stderr || "")).trim();
  if (!problems) return;
  spawnSync(process.execPath, [".forma/i18n/cli.cjs", "hook-output", "PostToolUse", "hook.card_failed_user", "hook.card_failed_agent"], {
    input: problems,
    stdio: ["pipe", "inherit", "inherit"],
  });
});
'
