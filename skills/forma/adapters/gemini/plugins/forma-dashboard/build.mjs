import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildTarget } from "../../../../core/dashboard-app/build.mjs";

const PLUGIN_DIR = path.dirname(fileURLToPath(import.meta.url));
const TARGET = "gemini";

function parseArgs(argv) {
  const opts = { check: false, syncRepo: null };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--check") opts.check = true;
    else if (arg === "--sync-repo") {
      const next = argv[i + 1];
      if (next && !next.startsWith("--")) { opts.syncRepo = next; i++; }
      else opts.syncRepo = process.env.FORMA_MIRROR_DIR || "";
    } else if (arg.startsWith("--sync-repo=")) {
      opts.syncRepo = arg.slice("--sync-repo=".length) || process.env.FORMA_MIRROR_DIR || "";
    } else {
      throw new Error(`unknown argument: ${arg}`);
    }
  }
  return opts;
}

try {
  const opts = parseArgs(process.argv.slice(2));
  const res = buildTarget({ target: TARGET, pluginDir: PLUGIN_DIR, check: opts.check, syncRepoDir: opts.syncRepo });
  if (opts.check) {
    console.log(`build --check OK (${TARGET}): app.html=${res.htmlSha.slice(0, 12)} server.mjs=${res.serverSha.slice(0, 12)}`);
  } else {
    console.log(`built (${TARGET}): app.html (${res.htmlBytes}B ${res.htmlSha.slice(0, 12)}), server.mjs (${res.serverBytes}B ${res.serverSha.slice(0, 12)})`);
  }
  if (opts.syncRepo && res.syncedCount) console.log(`synced ${res.syncedCount} files -> ${path.resolve(opts.syncRepo)}`);
} catch (err) {
  console.error(err && err.message ? err.message : String(err));
  process.exit(1);
}
