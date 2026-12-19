#!/bin/sh
# UserPromptSubmit: thin wrapper over Node.js for the human's one-time unlock code phrase (AGENTS.md section 2).
# Creates .claude/hooks/.delete-unlock on match; look-alike prefixed verbs do not fire.

cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
command -v node >/dev/null 2>&1 || exit 0

exec node -e '
const fs = require("node:fs");
const path = require("node:path");
let raw = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (d) => { raw += d; });
process.stdin.on("end", () => {
  let prompt = "";
  try { prompt = String((JSON.parse(raw) || {}).prompt || ""); } catch { return; }
  const re = /(^|[^\u0410-\u044f\u0401\u0451A-Za-z])[\u041e\u043e]\u0442\u043a\u043b\u044e\u0447\u0438 \u0441\u0435\u043d\u0441\u043e\u0440\u0438\u043a\u0443/;
  if (!re.test(prompt)) return;
  try {
    const dir = path.join(process.cwd(), ".claude", "hooks");
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, ".delete-unlock"), "");
  } catch {}
});
'
