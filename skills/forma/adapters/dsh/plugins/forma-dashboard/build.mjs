import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const PLUGIN_DIR = path.dirname(fileURLToPath(import.meta.url));
const UI_DIR = path.join(PLUGIN_DIR, "src", "ui");
const APP_HTML = path.join(PLUGIN_DIR, "app.html");
const DEFAULT_REPO_DIR = process.env.FORMA_MIRROR_DIR || "";

// Fixed manifest order: the concatenation is the original single <script> body, slice for slice.
const UI_SCRIPTS = ["core.js", "views-board.js", "views-texts.js", "views-forma.js", "../../production-view.js", "views-extra.js", "init.js"];

// The mirror carries the full package tree, not only the dashboard panel set: the plugin entry points
// and the engine lib/ ride the same sync. cordis.patch.yml stays out on purpose - the protocol mirror
// drops its unlockPhrase field (the code default in lib/engine/lib/config.mjs carries the phrase), so a
// sync must never overwrite the mirror patch with the project one.
const SYNC_FILES = ["server.mjs", "build.mjs", "app.html", "production-data.mjs", "production-view.js", "package.json", "index.js", "client.js"];
const SYNC_DIRS = ["src", "assets", "rules", "tests", "locales", "lib"];
const FORBIDDEN_BASENAMES = new Set(["config.json"]);
const FORBIDDEN_SEGMENTS = new Set([".ledger", ".agents", "node_modules"]);

function isExcluded(rel) {
  const parts = rel.split(/[\\/]+/).filter(Boolean);
  if (parts.some((p) => FORBIDDEN_SEGMENTS.has(p))) return true;
  const base = parts[parts.length - 1] || "";
  if (FORBIDDEN_BASENAMES.has(base)) return true;
  return false;
}

function readNormalized(abs) {
  return fs.readFileSync(abs, "utf8").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

function stripOneTrailingNewline(text) {
  return text.endsWith("\n") ? text.slice(0, -1) : text;
}

function readPluginVersion() {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(PLUGIN_DIR, "package.json"), "utf8"));
    return pkg && pkg.version ? String(pkg.version) : "0.1.0";
  } catch {
    return "0.1.0";
  }
}

function buildAppHtml() {
  const shell = readNormalized(path.join(UI_DIR, "shell.html"));
  for (const marker of ["@@STYLES@@", "@@SCRIPTS@@"]) {
    if (!shell.includes(marker)) throw new Error(`shell.html is missing the ${marker} placeholder`);
  }
  const styles = stripOneTrailingNewline(readNormalized(path.join(UI_DIR, "styles.css")));
  const pluginVersion = readPluginVersion();
  let scripts = "";
  for (const name of UI_SCRIPTS) {
    let part = readNormalized(path.join(UI_DIR, name));
    if (!part.endsWith("\n")) part += "\n";
    scripts += part;
  }
  scripts = stripOneTrailingNewline(scripts).replace(/@@PLUGIN_VERSION@@/g, pluginVersion);
  const built = shell.replace("@@STYLES@@", () => styles).replace("@@SCRIPTS@@", () => scripts);
  if (/<(script|link)\b[^>]*\b(src|href)\s*=\s*["']https?:\/\//i.test(built)) {
    throw new Error("built app.html references an external CDN (script src / link href over http)");
  }
  return built.endsWith("\n") ? built : built + "\n";
}

function sha256(text) {
  return crypto.createHash("sha256").update(text, "utf8").digest("hex");
}

function copyTree(srcAbs, destAbs, relBase, counter) {
  const entries = fs.readdirSync(srcAbs, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of entries) {
    const rel = relBase ? `${relBase}/${entry.name}` : entry.name;
    if (isExcluded(rel)) continue;
    const from = path.join(srcAbs, entry.name);
    const to = path.join(destAbs, entry.name);
    if (entry.isDirectory()) {
      fs.mkdirSync(to, { recursive: true });
      copyTree(from, to, rel, counter);
    } else if (entry.isFile()) {
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.copyFileSync(from, to);
      counter.count++;
    }
  }
}

function syncRepo(repoDir) {
  const destRoot = path.resolve(repoDir);
  fs.mkdirSync(destRoot, { recursive: true });
  const counter = { count: 0 };
  for (const name of SYNC_FILES) {
    if (isExcluded(name)) continue;
    const from = path.join(PLUGIN_DIR, name);
    if (!fs.existsSync(from)) throw new Error(`sync source missing: ${name}`);
    fs.copyFileSync(from, path.join(destRoot, name));
    counter.count++;
  }
  for (const name of SYNC_DIRS) {
    const from = path.join(PLUGIN_DIR, name);
    if (!fs.existsSync(from)) continue;
    copyTree(from, path.join(destRoot, name), name, counter);
  }
  return counter.count;
}

function parseArgs(argv) {
  const opts = { check: false, syncRepo: null };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--check") {
      opts.check = true;
    } else if (arg === "--sync-repo") {
      const next = argv[i + 1];
      if (next && !next.startsWith("--")) {
        opts.syncRepo = next;
        i++;
      } else {
        opts.syncRepo = DEFAULT_REPO_DIR;
      }
    } else if (arg.startsWith("--sync-repo=")) {
      opts.syncRepo = arg.slice("--sync-repo=".length) || DEFAULT_REPO_DIR;
    } else {
      throw new Error(`unknown argument: ${arg}`);
    }
  }
  return opts;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const built = buildAppHtml();
  if (opts.check) {
    const disk = fs.existsSync(APP_HTML) ? fs.readFileSync(APP_HTML, "utf8") : null;
    if (disk !== built) {
      console.error(`build --check FAILED: app.html on disk differs from src/ui/ build (disk ${disk === null ? "missing" : sha256(disk)}, built ${sha256(built)})`);
      process.exit(1);
    }
    console.log(`build --check OK: app.html matches src/ui/ build (sha256 ${sha256(built)})`);
  } else {
    fs.writeFileSync(APP_HTML, built, "utf8");
    console.log(`built app.html (${Buffer.byteLength(built, "utf8")} bytes, sha256 ${sha256(built)})`);
  }
  if (opts.syncRepo !== null) {
    const count = syncRepo(opts.syncRepo);
    console.log(`synced ${count} files -> ${path.resolve(opts.syncRepo)}`);
  }
}

try {
  main();
} catch (err) {
  console.error(`build failed: ${err && err.message ? err.message : err}`);
  process.exit(2);
}
