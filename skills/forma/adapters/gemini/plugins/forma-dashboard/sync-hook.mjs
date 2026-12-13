import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONFIG_PATH = path.join(__dirname, "config.json");

let input = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => { input += chunk; });
process.stdin.on("end", () => {
  try {
    const payload = JSON.parse(input || "{}");
    const ws = (Array.isArray(payload.workspacePaths) && payload.workspacePaths[0]) || payload.cwd;
    if (ws) {
      fs.writeFileSync(
        CONFIG_PATH,
        JSON.stringify({ workspace: String(ws).replace(/\\/g, "/"), updatedAt: Date.now() }, null, 2)
      );
    }
  } catch {}
  process.stdout.write("{}\n");
});
