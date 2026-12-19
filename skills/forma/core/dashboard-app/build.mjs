import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { HOST_DIALECTS } from "./src/server/host-dialect.mjs";

const CORE_DIR = path.dirname(fileURLToPath(import.meta.url));
const UI_DIR = path.join(CORE_DIR, "src", "ui");
const SERVER_DIR = path.join(CORE_DIR, "src", "server");
const LOCALES_DIR = path.join(CORE_DIR, "locales");
const DEFAULT_REPO_DIR = process.env.FORMA_MIRROR_DIR || "";

const UI_SCRIPTS = [
  "core.js",
  "views-board.js",
  "views-texts.js",
  "views-forma.js",
  "../../production-view.js",
  "views-extra.js",
  "init.js"
];

const SERVER_MODULES = [
  { id: "production_data", file: path.join(CORE_DIR, "production-data.mjs"), exports: ["zone", "parseFrontmatter", "spendOf", "parseCardHistoryTrace", "extractCardLinks", "computeProductionMetrics", "buildProductionData", "loadProductionCardDetail"] },
  { id: "broker_data", file: path.join(SERVER_DIR, "broker-data.mjs"), exports: ["brokerBare", "brokerLooksLikeModel", "brokerContextLimit", "brokerCaps", "buildBrokerRows", "loadBrokerIndex", "loadBrokerHealth", "loadArchivistStatus", "loadHelpersStatus", "loadWavesStatus", "loadSectionsStatus"] },
  { id: "host_dialect", file: path.join(SERVER_DIR, "host-dialect.mjs"), exports: ["HOST_DIALECTS", "getHostDialect"] },
  { id: "config", file: path.join(SERVER_DIR, "config.mjs"), exports: ["HOST_DIALECT", "PLUGIN_DIR", "APP_URI", "readPluginVersion", "PLUGIN_VERSION", "normWs", "HOST_WORKSPACE", "isValidWorkspace", "CONFIG_PATH", "readConfig", "writeConfigWorkspace", "samePath", "getActiveWorkspace", "setActiveWorkspace", "uriToPath"] },
  { id: "card_parser", file: path.join(SERVER_DIR, "card-parser.mjs"), exports: ["escapeRe", "ZONE_LABELS", "zone", "parseFrontmatter", "readCard", "compactCard", "emptyEco", "addRecord", "PRIO_KEYS", "loadBoard", "roleUsageOf"] },
  { id: "project_data", file: path.join(SERVER_DIR, "project-data.mjs"), exports: ["PROJECT_FILES", "readFirstExisting", "getBoardSignature", "loadProject", "loadJournal", "mergeEpics", "mergeGoals", "loadGoalsTree", "loadBoardExtras", "tocTitle", "readGoalPage", "loadInterview", "loadInterviewCatalog", "readInterviewPage", "readInterviewCover", "loadDocsBooks", "readDocPage", "searchDocPages", "loadTemplateData"] },
  { id: "forma_catalog", file: path.join(SERVER_DIR, "forma-catalog.mjs"), exports: ["ALLOWED_ENGINE_DIRS", "clearServerCache", "loadFormaExtra", "loadFormaCatalog", "enrichEngine", "loadFormaCatalogLite", "loadFormaEngineDetail", "loadFormaLaw", "GRAPH_ORDER", "loadGraphSummaries", "loadGraphifyStatus", "loadGraphData", "loadGoalTexts", "loadProduction", "loadProductionCardDetail"] },
  { id: "payload", file: path.join(SERVER_DIR, "payload.mjs"), exports: ["SKIP_DIRS", "buildStructure", "loadLocales", "detectProjectLang", "localesPayloadFields", "clearPayloadCache", "buildPayload"] },
  { id: "mcp_handlers", file: path.join(SERVER_DIR, "mcp-handlers.mjs"), exports: ["READ_TEXT_KINDS", "send", "toolResult", "resolveWorkspace", "findCardFile", "startMcpServer"] }
];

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

function sha256(text) {
  return crypto.createHash("sha256").update(text, "utf8").digest("hex");
}

function escapeAsciiJson(value) {
  return JSON.stringify(value).replace(/[\u007f-\uffff]/g, (ch) => {
    return "\\u" + ch.charCodeAt(0).toString(16).padStart(4, "0");
  });
}

function readPluginVersion(pluginDir, dialect) {
  const manifest = dialect.manifestFile || "plugin.json";
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(pluginDir, manifest), "utf8"));
    return pkg && pkg.version ? String(pkg.version) : (dialect.defaultVersion || "0.1.0");
  } catch {
    return dialect.defaultVersion || "0.1.0";
  }
}

// Brace-aware CSS selector scoper for DSH host embedding.
// Preserves @keyframes bodies and recurses into @media/@supports/@layer blocks.
function scopeCssSelectors(css, scope) {
  const len = css.length;
  function prefixSingle(sel) {
    const s = sel.trim();
    if (!s) return s;
    if (s === ":root" || s === "html" || s === "body" || s === "html, body") return scope;
    if (s === "*") return `${scope}, ${scope} *`;
    if (s.startsWith(scope + " ") || s.startsWith(scope + ":") || s.startsWith(scope + ".") || s === scope) return s;
    if (/^(html|body)(?=[\s.:#\[>+~]|$)/.test(s)) {
      return s.replace(/^(html|body)/, scope);
    }
    return `${scope} ${s}`;
  }
  function prefixList(prelude) {
    const parts = [];
    let cur = "";
    let depthParen = 0;
    let depthBrack = 0;
    let quote = "";
    for (let i = 0; i < prelude.length; i++) {
      const ch = prelude[i];
      if (quote) {
        cur += ch;
        if (ch === "\\" && i + 1 < prelude.length) { cur += prelude[++i]; continue; }
        if (ch === quote) quote = "";
        continue;
      }
      if (ch === '"' || ch === "'") { quote = ch; cur += ch; continue; }
      if (ch === "(") depthParen++;
      else if (ch === ")") depthParen = Math.max(0, depthParen - 1);
      else if (ch === "[") depthBrack++;
      else if (ch === "]") depthBrack = Math.max(0, depthBrack - 1);
      else if (ch === "," && depthParen === 0 && depthBrack === 0) {
        parts.push(prefixSingle(cur));
        cur = "";
        continue;
      }
      cur += ch;
    }
    parts.push(prefixSingle(cur));
    return parts.join(", ");
  }
  function processRange(start, stopAtBrace) {
    let out = "";
    let i = start;
    while (i < len) {
      if (css[i] === "/" && css[i + 1] === "*") {
        const end = css.indexOf("*/", i + 2);
        if (end < 0) { out += css.slice(i); return { out, next: len }; }
        out += css.slice(i, end + 2);
        i = end + 2;
        continue;
      }
      if (stopAtBrace && css[i] === "}") {
        return { out, next: i + 1 };
      }
      const wsStart = i;
      while (i < len && /\s/.test(css[i])) i++;
      if (wsStart < i) out += css.slice(wsStart, i);
      if (i >= len) break;
      if (stopAtBrace && css[i] === "}") return { out, next: i + 1 };
      if (css[i] === "/" && css[i + 1] === "*") continue;

      let preludeEnd = i;
      while (preludeEnd < len) {
        const c = css[preludeEnd];
        if (c === "/" && css[preludeEnd + 1] === "*") {
          const ce = css.indexOf("*/", preludeEnd + 2);
          preludeEnd = ce < 0 ? len : ce + 2;
          continue;
        }
        if (c === "{" || c === ";" || (stopAtBrace && c === "}")) break;
        preludeEnd++;
      }
      const prelude = css.slice(i, preludeEnd);
      const delim = css[preludeEnd];
      if (!delim) { out += prelude; i = len; break; }
      if (delim === ";") {
        out += prelude + ";";
        i = preludeEnd + 1;
        continue;
      }
      if (delim === "}") {
        out += prelude;
        return { out, next: preludeEnd + 1 };
      }
      // delim === "{"
      const trimmed = prelude.trim();
      const lower = trimmed.toLowerCase();
      if (lower.startsWith("@keyframes") || lower.startsWith("@-webkit-keyframes") || lower.startsWith("@font-face")) {
        // copy raw block verbatim
        let depth = 1;
        let j = preludeEnd + 1;
        while (j < len && depth > 0) {
          if (css[j] === "/" && css[j + 1] === "*") {
            const ce = css.indexOf("*/", j + 2);
            j = ce < 0 ? len : ce + 2;
            continue;
          }
          if (css[j] === "{") depth++;
          else if (css[j] === "}") depth--;
          j++;
        }
        out += prelude + css.slice(preludeEnd, j);
        i = j;
        continue;
      }
      if (lower.startsWith("@media") || lower.startsWith("@supports") || lower.startsWith("@layer") || lower.startsWith("@container")) {
        const inner = processRange(preludeEnd + 1, true);
        out += prelude + "{" + inner.out + "}";
        i = inner.next;
        continue;
      }
      // Normal style rule: scope selectors and copy declaration block verbatim
      const leadWs = (prelude.match(/^\s*/) || [""])[0];
      const trailWs = (prelude.match(/\s*$/) || [""])[0];
      const scoped = prefixList(prelude);
      let depth = 1;
      let j = preludeEnd + 1;
      while (j < len && depth > 0) {
        if (css[j] === "/" && css[j + 1] === "*") {
          const ce = css.indexOf("*/", j + 2);
          j = ce < 0 ? len : ce + 2;
          continue;
        }
        if (css[j] === "{") depth++;
        else if (css[j] === "}") depth--;
        j++;
      }
      out += leadWs + scoped + trailWs + css.slice(preludeEnd, j);
      i = j;
    }
    return { out, next: i };
  }
  return processRange(0, false).out;
}

function uiHostSnippets(dialect, pluginVersion) {
  if (dialect.uiTransport === "dsh-http") {
    return {
      transportFile: "transport-dsh.js",
      persistLangHost: "",
      setRootLang: [
        "const root = document.getElementById(\"formamindApp\");",
        "      if (root && root.setAttribute) root.setAttribute(\"lang\", lang);",
        "      else if (root) root.lang = lang;"
      ].join("\n"),
      initEvents: "// No ext-apps handshake: data arrives through same-origin fetch in core.js.",
      initBoot: [
        "setRootLang(currentLang);",
        "    buildTabs();",
        "    syncLangSelects();",
        "    applyStaticTexts();",
        "    setTab(\"dashboard\");",
        "    render({ cards: [], needsMessage: true });",
        "    startRealtime();",
        "    postRpc(\"tools/call\", { name: \"open_kanban\", arguments: {} });",
        "",
        "    function teardownFormaMind() {",
        "      if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }",
        "      formamindStopRealtime();",
        "      if (formamindKeyTarget && formamindKeyTarget.removeEventListener) {",
        "        formamindKeyTarget.removeEventListener(\"keydown\", formamindKeydown);",
        "      }",
        "    }",
        "    if (typeof window !== \"undefined\") window.__formamindTeardown = teardownFormaMind;"
      ].join("\n")
    };
  }
  const hostName = JSON.stringify(dialect.hostInfoName || "FormaMind");
  const verStr = JSON.stringify(pluginVersion);
  return {
    transportFile: "transport-extapps.js",
    persistLangHost: dialect.id === "zcode"
      ? [
          "try {",
          "        window.parent.postMessage({",
          "          jsonrpc: \"2.0\",",
          "          method: \"ui/set-widget-state\",",
          "          params: { widgetState: { lang } }",
          "        }, \"*\");",
          "      } catch {}"
        ].join("\n")
      : "",
    setRootLang: "document.documentElement.lang = lang;",
    initEvents: [
      "let uiInitialized = false;",
      "    window.addEventListener(\"message\", (event) => {",
      "      const msg = event.data;",
      "      if (!msg || msg.jsonrpc !== \"2.0\") return;",
      "      if (msg.method === \"ui/initialize\" && msg.id !== undefined) {",
      "        const hostContext = msg.params?.hostContext || {};",
      "        const wsLang = hostContext[\"zcode/widgetState\"]?.lang;",
      "        if (wsLang && LOCALES[wsLang]) { hasManualLang = true; currentLang = wsLang; setRootLang(wsLang); syncLangSelects(); }",
      "        window.parent.postMessage({",
      "          jsonrpc: \"2.0\",",
      "          id: msg.id,",
      "          result: {",
      "            protocolVersion: msg.params?.protocolVersion || [\"2025\", \"06\", \"18\"].join(\"-\"),",
      `            hostInfo: { name: ${hostName} },`,
      "            capabilities: { \"zcode/widgetState\": {}, \"zcode/resourceSubscribe\": {} },",
      "            hostContext",
      "          }",
      "        }, \"*\");",
      "        if (!uiInitialized) {",
      "          uiInitialized = true;",
      "          openedAt = Date.now();",
      "          postNotification(\"ui/notifications/initialized\", {});",
      "          postRpc(\"tools/call\", { name: \"open_kanban\", arguments: {} });",
      "          startRealtime();",
      "        }",
      "        return;",
      "      }",
      "      if (msg.id === 1 && msg.result && !uiInitialized) {",
      "        uiInitialized = true;",
      "        openedAt = Date.now();",
      "        postNotification(\"ui/notifications/initialized\", {});",
      "        postRpc(\"tools/call\", { name: \"open_kanban\", arguments: {} });",
      "        startRealtime();",
      "      }",
      "      if (msg.method === \"notifications/resources/updated\" || msg.method === \"resources/updated\") {",
      "        subscribed = true;",
      "        pollSyncNow();",
      "        return;",
      "      }",
      "      const sc = msg.method === \"ui/notifications/tool-result\" ? msg.params?.structuredContent : msg.result?.structuredContent;",
      "      if (sc) handlePayload(sc);",
      "    });"
    ].join("\n"),
    initBoot: [
      "setRootLang(currentLang);",
      "    buildTabs();",
      "    syncLangSelects();",
      "    applyStaticTexts();",
      "    setTab(\"dashboard\");",
      "    render({ cards: [], needsMessage: true });",
      "    postRpc(\"ui/initialize\", {",
      `      appInfo: { name: \"FormaMind\", version: ${verStr} },`,
      "      appCapabilities: {},",
      "      protocolVersion: [\"2026\", \"01\", \"26\"].join(\"-\")",
      "    });"
    ].join("\n")
  };
}

export function buildAppHtml(targetId, pluginDir) {
  const dialect = HOST_DIALECTS[targetId];
  if (!dialect) throw new Error(`unknown target: ${targetId}`);
  const pluginVersion = readPluginVersion(pluginDir, dialect);
  const snips = uiHostSnippets(dialect, pluginVersion);

  let shell = readNormalized(path.join(UI_DIR, "shell.html"));
  for (const marker of ["@@STYLES@@", "@@SCRIPTS@@"]) {
    if (!shell.includes(marker)) throw new Error(`shell.html is missing the ${marker} placeholder`);
  }
  if (dialect.cssScope === ".formamind-app") {
    shell = shell.replace("<body>\n", "<body>\n  <div class=\"formamind-app\" id=\"formamindApp\">\n");
    shell = shell.replace("\n  <script>", "\n  </div>\n\n  <script>");
  }

  let styles = stripOneTrailingNewline(readNormalized(path.join(UI_DIR, "styles.css")));
  if (dialect.cssScope) {
    styles = scopeCssSelectors(styles, dialect.cssScope);
  }

  const transportCode = stripOneTrailingNewline(readNormalized(path.join(UI_DIR, snips.transportFile)));
  let scripts = "";
  for (const name of UI_SCRIPTS) {
    let part = readNormalized(path.join(UI_DIR, name));
    if (name === "core.js") {
      part = part
        .replace("// @@PERSIST_LANG_HOST@@", () => snips.persistLangHost)
        .replace("// @@SET_ROOT_LANG@@", () => snips.setRootLang)
        .replace("    // @@TRANSPORT@@", () => transportCode);
    } else if (name === "init.js") {
      part = part
        .replace("// @@INIT_EVENTS@@", () => snips.initEvents)
        .replace("// @@INIT_BOOT@@", () => snips.initBoot);
    }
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

function loadEmbeddedLocales() {
  const out = {};
  if (!fs.existsSync(LOCALES_DIR)) return out;
  for (const name of fs.readdirSync(LOCALES_DIR).filter((f) => f.endsWith(".json")).sort()) {
    const lang = name.slice(0, -".json".length);
    out[lang] = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, name), "utf8"));
  }
  return out;
}

function rewriteModuleBody(raw, modId) {
  let code = raw.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  // Convert static imports of local modules into destructuring from __mod_*;
  // drop node:* built-in imports (hoisted to bundle top).
  code = code.replace(/^import\s+([\s\S]*?)\s+from\s+["']([^"']+)["'];\s*$/gm, (match, spec, fromPath) => {
    if (fromPath.startsWith("node:")) return "";
    const base = path.basename(fromPath, ".mjs").replace(/-/g, "_");
    const targetVar = `__mod_${base}`;
    const trimmed = spec.trim();
    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      const bindings = trimmed.slice(1, -1).split(",").map((p) => p.trim()).filter(Boolean).map((p) => {
        const m = /^(\w+)\s+as\s+(\w+)$/.exec(p);
        return m ? `${m[1]}: ${m[2]}` : p;
      });
      return `const { ${bindings.join(", ")} } = ${targetVar};`;
    }
    throw new Error(`unsupported import syntax in ${modId}: ${match}`);
  });
  // Strip `export ` prefix on top-level declarations (named exports are returned at factory end).
  code = code.replace(/^export\s+(?=(?:async\s+)?(?:function|const|let|var|class)\b)/gm, "");
  return code;
}

export function buildServerBundle(targetId) {
  const dialect = HOST_DIALECTS[targetId];
  if (!dialect) throw new Error(`unknown target: ${targetId}`);
  const locales = loadEmbeddedLocales();
  const chunks = [
    "// GENERATED by skills/forma/core/dashboard-app/build.mjs (target: " + targetId + ").",
    "// Do NOT edit directly; edit core/dashboard-app/ and rerun build.mjs.",
    "import fs from \"node:fs\";",
    "import path from \"node:path\";",
    "import os from \"node:os\";",
    "import crypto from \"node:crypto\";",
    "import readline from \"node:readline\";",
    "import { execFileSync } from \"node:child_process\";",
    "import { createRequire } from \"node:module\";",
    "import { fileURLToPath } from \"node:url\";",
    "",
    "const __formaBundleFile = fileURLToPath(import.meta.url);",
    "const __formaBundleDir = path.dirname(__formaBundleFile);",
    "globalThis.__FORMA_PLUGIN_DIR__ = __formaBundleDir;",
    `globalThis.__FORMA_HOST_DIALECT__ = Object.freeze(${escapeAsciiJson(dialect)});`,
    `globalThis.__FORMA_EMBEDDED_LOCALES__ = ${escapeAsciiJson(locales)};`,
    ""
  ];

  for (const mod of SERVER_MODULES) {
    const raw = readNormalized(mod.file);
    const body = rewriteModuleBody(raw, mod.id);
    const retObj = mod.exports.join(", ");
    chunks.push(`const __mod_${mod.id} = (() => {`);
    chunks.push(body);
    chunks.push(`return { ${retObj} };`);
    chunks.push("})();");
    chunks.push("");
  }

  // Named re-exports for host integrations (e.g., DSH lib/routes.mjs)
  chunks.push("export const {");
  chunks.push("  HOST_DIALECT, PLUGIN_DIR, APP_URI, PLUGIN_VERSION, HOST_WORKSPACE, CONFIG_PATH,");
  chunks.push("  readConfig, writeConfigWorkspace, normWs, samePath, isValidWorkspace,");
  chunks.push("  getActiveWorkspace, setActiveWorkspace, uriToPath");
  chunks.push("} = __mod_config;");
  chunks.push("export const { buildPayload, clearPayloadCache, loadLocales, localesPayloadFields } = __mod_payload;");
  chunks.push("export const { readCard, loadBoard, roleUsageOf, compactCard } = __mod_card_parser;");
  chunks.push("export const {");
  chunks.push("  getBoardSignature, loadProject, loadJournal, loadGoalsTree, loadBoardExtras,");
  chunks.push("  loadDocsBooks, readDocPage, searchDocPages, loadInterview, loadInterviewCatalog,");
  chunks.push("  readInterviewPage, readInterviewCover, loadTemplateData, readGoalPage");
  chunks.push("} = __mod_project_data;");
  chunks.push("export const {");
  chunks.push("  ALLOWED_ENGINE_DIRS, clearServerCache, loadFormaCatalog, loadFormaCatalogLite,");
  chunks.push("  loadFormaEngineDetail, loadFormaLaw, loadGraphSummaries, loadGraphifyStatus,");
  chunks.push("  loadGraphData, loadGoalTexts, loadProduction, loadProductionCardDetail");
  chunks.push("} = __mod_forma_catalog;");
  chunks.push("export const { READ_TEXT_KINDS, send, toolResult, resolveWorkspace, findCardFile, startMcpServer } = __mod_mcp_handlers;");
  chunks.push("");
  chunks.push("const __isMain = Boolean(process.argv[1]) && path.resolve(process.argv[1]) === path.resolve(__formaBundleFile);");
  chunks.push("if (__isMain) startMcpServer();");
  chunks.push("");

  const out = chunks.join("\n");
  if (/[\u0400-\u04ff]/.test(out)) {
    const idx = out.search(/[\u0400-\u04ff]/);
    throw new Error(`generated server.mjs contains Cyrillic char U+${out.charCodeAt(idx).toString(16)} at offset ${idx}`);
  }
  return out;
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

export function buildTarget({ target, pluginDir, check = false, syncRepoDir = null }) {
  const resolvedDir = path.resolve(pluginDir);
  const appHtmlPath = path.join(resolvedDir, "app.html");
  const serverMjsPath = path.join(resolvedDir, "server.mjs");

  const builtHtml = buildAppHtml(target, resolvedDir);
  const builtServer = buildServerBundle(target);

  if (check) {
    const diskHtml = fs.existsSync(appHtmlPath) ? readNormalized(appHtmlPath) : null;
    if (diskHtml !== builtHtml) {
      throw new Error(`build --check FAILED (${target}): app.html differs (disk ${diskHtml === null ? "missing" : sha256(diskHtml)}, built ${sha256(builtHtml)})`);
    }
    const diskServer = fs.existsSync(serverMjsPath) ? readNormalized(serverMjsPath) : null;
    if (diskServer !== builtServer) {
      throw new Error(`build --check FAILED (${target}): server.mjs differs (disk ${diskServer === null ? "missing" : sha256(diskServer)}, built ${sha256(builtServer)})`);
    }
    return {
      ok: true,
      target,
      htmlSha: sha256(builtHtml),
      serverSha: sha256(builtServer),
      htmlBytes: Buffer.byteLength(builtHtml, "utf8"),
      serverBytes: Buffer.byteLength(builtServer, "utf8")
    };
  }

  fs.mkdirSync(resolvedDir, { recursive: true });
  fs.writeFileSync(appHtmlPath, builtHtml, "utf8");
  fs.writeFileSync(serverMjsPath, builtServer, "utf8");

  let syncedCount = 0;
  if (syncRepoDir) {
    const destRoot = path.resolve(syncRepoDir);
    fs.mkdirSync(destRoot, { recursive: true });
    const counter = { count: 0 };
    copyTree(resolvedDir, destRoot, "", counter);
    syncedCount = counter.count;
  }

  return {
    ok: true,
    target,
    htmlSha: sha256(builtHtml),
    serverSha: sha256(builtServer),
    htmlBytes: Buffer.byteLength(builtHtml, "utf8"),
    serverBytes: Buffer.byteLength(builtServer, "utf8"),
    syncedCount
  };
}

function parseArgs(argv) {
  const opts = { target: "gemini", pluginDir: "", check: false, syncRepo: null, all: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--check") opts.check = true;
    else if (arg === "--all") opts.all = true;
    else if (arg === "--target" && argv[i + 1]) opts.target = argv[++i];
    else if (arg.startsWith("--target=")) opts.target = arg.slice("--target=".length);
    else if (arg === "--plugin-dir" && argv[i + 1]) opts.pluginDir = argv[++i];
    else if (arg.startsWith("--plugin-dir=")) opts.pluginDir = arg.slice("--plugin-dir=".length);
    else if (arg === "--sync-repo") {
      const next = argv[i + 1];
      if (next && !next.startsWith("--")) { opts.syncRepo = next; i++; }
      else opts.syncRepo = DEFAULT_REPO_DIR;
    } else if (arg.startsWith("--sync-repo=")) {
      opts.syncRepo = arg.slice("--sync-repo=".length) || DEFAULT_REPO_DIR;
    } else {
      throw new Error(`unknown argument: ${arg}`);
    }
  }
  return opts;
}

const isCli = Boolean(process.argv[1]) && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isCli) {
  try {
    const opts = parseArgs(process.argv.slice(2));
    const adaptersRoot = path.resolve(CORE_DIR, "..", "..", "adapters");
    const jobs = opts.all
      ? ["gemini", "zcode", "dsh"].map((t) => ({ target: t, pluginDir: path.join(adaptersRoot, t, "plugins", "forma-dashboard") }))
      : [{ target: opts.target, pluginDir: opts.pluginDir || path.join(adaptersRoot, opts.target, "plugins", "forma-dashboard") }];
    for (const job of jobs) {
      const res = buildTarget({ target: job.target, pluginDir: job.pluginDir, check: opts.check, syncRepoDir: opts.syncRepo });
      if (opts.check) {
        console.log(`build --check OK (${res.target}): app.html=${res.htmlSha.slice(0, 12)} server.mjs=${res.serverSha.slice(0, 12)}`);
      } else {
        console.log(`built (${res.target}): app.html (${res.htmlBytes}B ${res.htmlSha.slice(0, 12)}), server.mjs (${res.serverBytes}B ${res.serverSha.slice(0, 12)})`);
      }
      if (opts.syncRepo && res.syncedCount) console.log(`synced ${res.syncedCount} files -> ${path.resolve(opts.syncRepo)}`);
    }
  } catch (err) {
    console.error(err && err.message ? err.message : String(err));
    process.exit(1);
  }
}
