import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const PLUGIN_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SERVER = path.join(PLUGIN_DIR, "server.mjs");
const BUILD = path.join(PLUGIN_DIR, "build.mjs");
const APP_HTML = path.join(PLUGIN_DIR, "app.html");
const APP_URI = "ui://formma/kanban.html";
const DEFAULT_MIRROR = process.env.FORMA_MIRROR_DIR || "";

// Same synced set and exclusions as build.mjs --sync-repo (DSH plugin layout).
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

function listSyncedFiles(root) {
  const out = [];
  const walk = (abs, rel) => {
    const entries = fs.readdirSync(abs, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1));
    for (const e of entries) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (isExcluded(r)) continue;
      if (e.isDirectory()) walk(path.join(abs, e.name), r);
      else if (e.isFile()) out.push(r);
    }
  };
  for (const f of SYNC_FILES) if (!isExcluded(f) && fs.existsSync(path.join(root, f))) out.push(f);
  for (const d of SYNC_DIRS) {
    const abs = path.join(root, d);
    if (fs.existsSync(abs)) walk(abs, d);
  }
  return out.sort();
}

function testTmpBase() {
  if (process.env.FORMA_TEST_TMP) {
    fs.mkdirSync(process.env.FORMA_TEST_TMP, { recursive: true });
    return process.env.FORMA_TEST_TMP;
  }
  if (fs.existsSync("R:/forma-tmp")) return "R:/forma-tmp";
  return os.tmpdir();
}

function makeWorkspace() {
  const ws = fs.mkdtempSync(path.join(testTmpBase(), "forma-build-test-"));
  const features = path.join(ws, ".devtool", "features");
  fs.mkdirSync(features, { recursive: true });
  fs.writeFileSync(
    path.join(features, "card-1-smoke.md"),
    [
      "---",
      'id: "card-1-smoke"',
      'status: "todo"',
      'priority: "medium"',
      "assignee: null",
      'epic: "Smoke"',
      "dueDate: null",
      'created: "2026-12-12T00:00:00.000Z"',
      'modified: "2026-12-12T00:00:00.000Z"',
      "completedAt: null",
      'labels: ["goal-smoke", "route-7"]',
      'order: "a0"',
      "---",
      "# card-1 · Smoke card",
      "",
      "## Task",
      "Do smoke.",
      "",
      "## Kit",
      "Role: run",
      "",
      "## History",
      "",
      "## Result",
      "",
    ].join("\n"),
    "utf8"
  );
  const pdocs = path.join(ws, "project", "docs", "01-analytics");
  fs.mkdirSync(pdocs, { recursive: true });
  fs.writeFileSync(path.join(ws, "project", "docs", "_toc.json"), JSON.stringify({
    title: { en: "Project documentation", ru: "\u0414\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u0430\u0446\u0438\u044f \u043f\u0440\u043e\u0435\u043a\u0442\u0430" },
    items: [{ title: { en: "1. Value", ru: "1. \u0426\u0435\u043d\u043d\u043e\u0441\u0442\u044c" }, page: "01-analytics/README.md" }]
  }), "utf8");
  fs.writeFileSync(path.join(pdocs, "README.md"), "# Analytics\nProject analytics overview.\n", "utf8");

  const mru = path.join(ws, ".forma", "manual", "ru", "03-protocol");
  const men = path.join(ws, ".forma", "manual", "en", "03-protocol");
  fs.mkdirSync(mru, { recursive: true });
  fs.mkdirSync(men, { recursive: true });
  fs.writeFileSync(path.join(ws, ".forma", "manual", "_toc.json"), JSON.stringify({
    title: { en: "Manual · Form", ru: "\u041c\u0430\u043d\u0443\u0430\u043b · \u0424\u043e\u0440\u043c\u0430" },
    items: [{ title: { en: "3. Protocol", ru: "3. \u041f\u0440\u043e\u0442\u043e\u043a\u043e\u043b" }, items: [{ title: { en: "Overview", ru: "\u041e\u0431\u0437\u043e\u0440" }, page: "03-protocol/README.md" }] }]
  }), "utf8");
  fs.writeFileSync(path.join(mru, "README.md"), "# \u041f\u0440\u043e\u0442\u043e\u043a\u043e\u043b\n\u041e\u043f\u0438\u0441\u0430\u043d\u0438\u0435 \u043f\u0440\u043e\u0442\u043e\u043a\u043e\u043b\u0430.\n", "utf8");
  fs.writeFileSync(path.join(men, "README.md"), "# Protocol\nProtocol guide text.\n", "utf8");

  const gdir = path.join(ws, ".forma", "living", "graphs", "goals");
  fs.mkdirSync(gdir, { recursive: true });
  fs.writeFileSync(path.join(gdir, "graph.json"), JSON.stringify({
    built: "2026-12-12T10:00:00.000Z",
    extractor: "deterministic",
    nodes: [
      { id: "goal-smoke", label: "Smoke goal", type: "main_goal", source_file: "ROADMAP.md" },
      { id: "card-1", label: "card-1", type: "card", source_file: "card-1.md" }
    ],
    edges: [{ source: "card-1", target: "goal-smoke", relation: "serves_goal" }]
  }), "utf8");

  fs.writeFileSync(path.join(ws, ".forma", "living", "broker-index.json"), JSON.stringify({
    version: 1,
    updatedAt: "2026-12-12T12:00:00.000Z",
    ttlHours: 12,
    cli: [{ id: "opencode", version: "1.19.6", layer: "os-path" }],
    env: {
      keys: { OPENROUTER_API_KEY: true },
      declaredResources: { opencode: { envVar: "FORMA_RES_OPENCODE", plan: "opencode-go", active: true } },
      endpoints: { MCP_coolify: "cool.example.pro" }
    },
    sources: { opencode: { ok: true, count: 50 }, openrouter: { ok: true, count: 40 } },
    tiers: {
      fast_cheap: {
        spectrum: "fast_cheap",
        tier1_preset: "opencode-go/muse-ember-1.1-free",
        tier2_online: [{ address: "openrouter:test/free-model:free", priceIn1M: 0, free: true }],
        tier3_local: "ollama/qwen3"
      }
    },
    highlights: { freeCount: 2, visionFreeCount: 1, freeTop: [], cheapTop: [] },
    presetHealth: { engine: "claude", preset: "default", verdict: "complete", findingsCount: 0, findings: [] },
    diff: { addedFree: ["openrouter:test/free-model:free"], removedFree: [] }
  }), "utf8");

  fs.writeFileSync(path.join(ws, ".forma", "living", "archivist-queue.json"), JSON.stringify({
    version: 1,
    updatedAt: "2026-12-12T12:00:00.000Z",
    queue: [{ code: "card-1" }, { code: "card-2" }],
    pendingAcceptCount: 2,
    pendingCloseCount: 1,
    draftsCount: 1,
    experienceCount: 3,
    sections: [
      { id: "03-protocol", num: "03", title: "Protocol", fileCount: 2, tocItems: 1, draftExists: true, pendingCards: 1, status: "structured" },
      { id: "07-channels", num: "07", title: "Channels", fileCount: 1, tocItems: 0, draftExists: false, pendingCards: 1, status: "readme_only" }
    ]
  }), "utf8");
  return ws;
}

class McpClient {
  constructor(dataDir) {
    const env = { ...process.env, FORMA_WORKSPACE_ROOT: "" };
    if (dataDir) env.FORMA_PLUGIN_DATA = dataDir;
    this.proc = spawn(process.execPath, [SERVER], { stdio: ["pipe", "pipe", "pipe"], env });
    this.buffer = "";
    this.pending = [];
    this.stdoutError = "";
    this.proc.stdout.setEncoding("utf8");
    this.proc.stdout.on("data", (chunk) => {
      this.buffer += chunk;
      let idx;
      while ((idx = this.buffer.indexOf("\n")) >= 0) {
        const line = this.buffer.slice(0, idx);
        this.buffer = this.buffer.slice(idx + 1);
        if (!line.trim()) continue;
        const msg = JSON.parse(line);
        const waiter = this.pending.shift();
        if (waiter) waiter(msg);
        else this.extra = msg;
      }
    });
    this.proc.stderr.on("data", (c) => {
      this.stdoutError += c;
    });
  }
  request(id, method, params = {}) {
    if (this.extra && this.extra.id === id) {
      const m = this.extra;
      this.extra = null;
      return Promise.resolve(m);
    }
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`timeout waiting for ${method} (${this.stdoutError})`)), 15000);
      this.pending.push((msg) => {
        clearTimeout(timer);
        resolve(msg);
      });
      this.proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
    });
  }
  close() {
    try {
      this.proc.stdin.end();
    } catch {}
    this.proc.kill();
  }
}

test("MCP stdio handshake, open_kanban and sync_workspace on a temp workspace", async () => {
  const ws = makeWorkspace();
  const wsNorm = ws.replace(/\\/g, "/");
  const dataDir = path.join(ws, ".data");
  const client = new McpClient(dataDir);
  try {
    const init = await client.request(1, "initialize", {});
    assert.equal(init.result?.serverInfo?.name, "FormaMind");

    const tools = await client.request(2, "tools/list", {});
    const toolNames = (tools.result?.tools || []).map((t) => t.name);
    for (const name of ["open_kanban", "sync_workspace", "read_text", "card_detail"]) {
      assert.ok(toolNames.includes(name), `tools/list must include ${name}, got ${toolNames.join(",")}`);
    }
    for (const tool of tools.result?.tools || []) {
      assert.equal(Object.prototype.hasOwnProperty.call(tool, "_meta"), false, `${tool.name} must not carry a _meta UI payload`);
    }

    const resources = await client.request(3, "resources/list", {});
    assert.deepEqual((resources.result?.resources || []).map((r) => r.uri), [APP_URI]);

    const read = await client.request(4, "resources/read", { uri: APP_URI });
    const html = read.result?.contents?.[0]?.text || "";
    assert.equal(html, fs.readFileSync(APP_HTML, "utf8"));
    assert.equal(Object.prototype.hasOwnProperty.call(read.result?.contents?.[0] || {}, "_meta"), false, "resources/read must not carry a _meta UI payload");
    assert.ok(html.includes('id="view-production"'), "production view section preserved");
    assert.ok(html.includes("renderProduction"), "renderProduction preserved 1:1");

    const synced = await client.request(5, "tools/call", { name: "sync_workspace", arguments: { workspace: wsNorm } });
    assert.ok(String(synced.result?.content?.[0]?.text || "").includes("synced to"), "sync_workspace binds the workspace");
    assert.ok(fs.existsSync(path.join(dataDir, "config.json")), "FORMA_PLUGIN_DATA override receives config.json");

    const opened = await client.request(6, "tools/call", { name: "open_kanban", arguments: { workspace: wsNorm } });
    const openedText = String(opened.result?.content?.[0]?.text || "");
    assert.ok(openedText.includes("does not auto-open in this host"), "open_kanban states the panel does not auto-open");
    assert.ok(openedText.includes("FormaMind tab in the DSH sidebar"), "open_kanban points to the FormaMind tab in the DSH sidebar");
    assert.equal(opened.result?.isError, undefined, "open_kanban is not an error result");
    const payload = opened.result?.structuredContent || {};
    assert.equal(payload.stats?.total, 1);
    assert.equal((payload.cards || []).length, 1);
    assert.equal(payload.workspace, wsNorm);
    if (fs.existsSync(path.join(PLUGIN_DIR, "locales", "en.json"))) {
      assert.deepEqual(Object.keys(payload.locales || {}).sort(), ["en", "ru"], "localesPayloadFields reads locales/*.json");
    }

    const production = await client.request(7, "tools/call", { name: "read_text", arguments: { workspace: wsNorm, kind: "production" } });
    assert.equal(production.result?.structuredContent?.production?.total, 1);

    assert.deepEqual((payload.docs?.books || []).map((b) => b.id), ["project", ".forma/manual"]);
    assert.equal(payload.docs?.books?.[0]?.pages?.["01-analytics/README.md"]?.text, undefined, "payload docs index omits raw text");

    const docPage = await client.request(8, "tools/call", { name: "read_text", arguments: { workspace: wsNorm, kind: "docs", book: "project", page: "01-analytics/README.md" } });
    assert.equal(docPage.result?.structuredContent?.kind, "docs_page");
    assert.ok(String(docPage.result?.structuredContent?.text || "").includes("Project analytics overview"));

    const manualPage = await client.request(9, "tools/call", { name: "read_text", arguments: { workspace: wsNorm, kind: "docs", book: ".forma/manual", lang: "ru", page: "03-protocol/README.md" } });
    assert.equal(manualPage.result?.structuredContent?.kind, "docs_page");
    assert.ok(String(manualPage.result?.structuredContent?.text || "").includes("\u041e\u043f\u0438\u0441\u0430\u043d\u0438\u0435 \u043f\u0440\u043e\u0442\u043e\u043a\u043e\u043b\u0430"));

    const docSearch = await client.request(10, "tools/call", { name: "read_text", arguments: { workspace: wsNorm, kind: "docs", book: ".forma/manual", lang: "en", q: "guide" } });
    assert.equal(docSearch.result?.structuredContent?.kind, "docs_search");
    assert.equal(docSearch.result?.structuredContent?.results?.[0]?.page, "03-protocol/README.md");

    const graphsList = await client.request(11, "tools/call", { name: "read_text", arguments: { workspace: wsNorm, kind: "graphs" } });
    assert.equal(graphsList.result?.structuredContent?.kind, "graphs");
    assert.equal(graphsList.result?.structuredContent?.graphs?.[0]?.name, "goals");

    const graphData = await client.request(12, "tools/call", { name: "read_text", arguments: { workspace: wsNorm, kind: "graph_data", name: "goals" } });
    assert.equal(graphData.result?.structuredContent?.kind, "graph_data");
    assert.equal(graphData.result?.structuredContent?.graph?.totalNodes, 2);
    assert.equal(graphData.result?.structuredContent?.graph?.edges?.length, 1);

    assert.equal(payload.broker?.index?.cli?.[0]?.id, "opencode");
    assert.equal(payload.broker?.index?.env?.keys?.OPENROUTER_API_KEY, true);
    assert.equal(payload.broker?.index?.freeCount, 2);
    assert.equal(payload.broker?.index?.tiers?.fast_cheap?.tier3_local, "ollama/qwen3");
    assert.equal(payload.broker?.index?.presetHealth?.verdict, "complete");
    assert.equal(payload.archivist?.pendingAcceptCount, 2, "pendingAcceptCount is the queue length (recounted)");
    assert.equal(payload.archivist?.declaredAcceptCount, 2, "file counter kept as declaredAcceptCount");
    assert.equal(payload.archivist?.queueLength, 2);
    assert.equal(payload.archivist?.sectionsPendingCards, 2);
    assert.equal(payload.archivist?.sections?.length, 2);

    const tplData = await client.request(13, "tools/call", { name: "read_text", arguments: { workspace: wsNorm, kind: "template" } });
    assert.equal(tplData.result?.structuredContent?.kind, "template");
    assert.equal(tplData.result?.structuredContent?.template?.meta?.status, "none");
  } finally {
    client.close();
    fs.rmSync(ws, { recursive: true, force: true });
  }
});

test("build.mjs --check passes and rebuild is deterministic", () => {
  const check = execFileSync(process.execPath, [BUILD, "--check"], { cwd: PLUGIN_DIR, encoding: "utf8" });
  assert.ok(check.includes("OK"), check);
  execFileSync(process.execPath, [BUILD], { cwd: PLUGIN_DIR, encoding: "utf8" });
  const first = fs.readFileSync(APP_HTML);
  execFileSync(process.execPath, [BUILD], { cwd: PLUGIN_DIR, encoding: "utf8" });
  const second = fs.readFileSync(APP_HTML);
  assert.ok(first.equals(second), "repeated build must be byte-identical");
  execFileSync(process.execPath, [BUILD, "--check"], { cwd: PLUGIN_DIR, encoding: "utf8" });
});

test("app.html is self-contained (no external CDN script/link)", () => {
  const html = fs.readFileSync(APP_HTML, "utf8");
  assert.ok(!/<(script|link)\b[^>]*\b(src|href)\s*=\s*["']https?:\/\//i.test(html), "no http(s) script src / link href");
  assert.ok(!/<script\s[^>]*\bsrc\s*=/i.test(html), "no external script src at all");
});

test("every <script> block in app.html parses cleanly with vm.Script", () => {
  const html = fs.readFileSync(APP_HTML, "utf8");
  assert.ok(html.includes('id="view-template"'), "app.html must include 10th tab view-template");
  assert.ok(html.includes('"tab.template"'), "app.html must include tab.template locale key");
  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
  assert.ok(scripts.length > 0, "app.html must contain at least one <script> block");
  for (let i = 0; i < scripts.length; i++) {
    const code = scripts[i][1];
    assert.doesNotThrow(() => new vm.Script(code, { filename: `app.html#script-${i}` }), `script block #${i} must be valid JS`);
  }
});

test("repository mirror matches the synced source set", () => {
  const mirror = process.env.FORMA_MIRROR_DIR || DEFAULT_MIRROR; if (!mirror) return;
  if (path.resolve(mirror).toLowerCase() === path.resolve(PLUGIN_DIR).toLowerCase()) return;
  assert.ok(fs.existsSync(mirror), `mirror missing at ${mirror} - run: node build.mjs --sync-repo`);
  const expected = listSyncedFiles(PLUGIN_DIR);
  assert.ok(expected.includes("src/server/mcp-handlers.mjs"));
  assert.ok(expected.includes("src/ui/shell.html"));
  assert.ok(expected.includes("tests/build.test.mjs"));
  for (const rel of expected) {
    const mirrorFile = path.join(mirror, ...rel.split("/"));
    assert.ok(fs.existsSync(mirrorFile), `mirror is missing ${rel} - run: node build.mjs --sync-repo`);
    assert.ok(
      fs.readFileSync(path.join(PLUGIN_DIR, ...rel.split("/"))).equals(fs.readFileSync(mirrorFile)),
      `mirror file differs from plugin source: ${rel} - run: node build.mjs --sync-repo`
    );
  }
});
