#!/bin/sh
# PostToolUse (Claude adapter): thin wrapper over Node.js calling credentials-zone.cjs --file (prohibition 15).
# Fail-closed on finding (exit 2); missing infrastructure exits 0.

cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
command -v node >/dev/null 2>&1 || exit 0
[ -f .forma/board/checks/credentials-zone.cjs ] || exit 0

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
  const r = spawnSync(process.execPath, [".forma/board/checks/credentials-zone.cjs", "--file", file], { encoding: "utf8" });
  if (r.status === 1) {
    const out = String(r.stdout || "") + String(r.stderr || "");
    process.stderr.write(out.endsWith("\n") ? out : out + "\n");
    process.exit(2);
  }
});
'
