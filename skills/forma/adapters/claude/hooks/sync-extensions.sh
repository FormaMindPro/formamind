#!/bin/sh
# PostToolUse (Claude adapter): thin wrapper over Node.js calling extensions.cjs sync on project/extensions/ writes.
# Never blocks: exit 0.

cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
command -v node >/dev/null 2>&1 || exit 0
[ -f .forma/extensions/extensions.cjs ] || exit 0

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
  if (!/project[\/\\]extensions[\/\\]/.test(file)) return;
  spawnSync(process.execPath, [".forma/extensions/extensions.cjs", "sync"], { stdio: "ignore" });
});
'
