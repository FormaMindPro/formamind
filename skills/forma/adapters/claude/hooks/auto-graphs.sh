#!/bin/sh
# PostToolUse (Write|Edit): thin wrapper over Node.js calling auto-graphs.cjs touch on graph source writes.
# Never blocks: exit 0.

cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
command -v node >/dev/null 2>&1 || exit 0

exec node -e '
const fs = require("node:fs");
const { spawnSync } = require("node:child_process");
const script = fs.existsSync(".forma/scripts/auto-graphs.cjs")
  ? ".forma/scripts/auto-graphs.cjs"
  : (fs.existsSync(".claude/scripts/auto-graphs.cjs") ? ".claude/scripts/auto-graphs.cjs" : "");
if (!script) return;
let raw = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (d) => { raw += d; });
process.stdin.on("end", () => {
  let file = "";
  try {
    const j = JSON.parse(raw);
    file = String((j && j.tool_input && (j.tool_input.file_path || j.tool_input.path)) || "").replace(/\\/g, "/");
  } catch { return; }
  if (!file) return;
  if (/\.forma\/living\/graphs\/|\.forma\/dashboard\/\.cache\/|node_modules\/|project\/cards\/[^/]+\/work\/|project\/work\//.test(file)) return;
  if (!/\.devtool\/features\/|\/project\/|\/\.claude\/|\/\.forma\/manual\//.test(file)) return;
  spawnSync(process.execPath, [script, "touch", file], { stdio: "ignore" });
});
'
