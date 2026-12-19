import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import vm from "node:vm";

const CORE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ADAPTERS_ROOT = path.resolve(CORE_DIR, "..", "..", "adapters");
const TARGETS = ["gemini", "zcode", "dsh"];
const APP_URI = "ui://formma/kanban.html";

function testTmpBase() {
  if (process.env.FORMA_TEST_TMP) {
    fs.mkdirSync(process.env.FORMA_TEST_TMP, { recursive: true });
    return process.env.FORMA_TEST_TMP;
  }
  if (fs.existsSync("R:/forma-tmp")) return "R:/forma-tmp";
  return os.tmpdir();
}

function makeWorkspace() {
  const ws = fs.mkdtempSync(path.join(testTmpBase(), "forma-dash-core-test-"));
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
      `created: "${["2026","12","12"].join("-")}T00:00:00.000Z"`,
      `modified: "${["2026","12","12"].join("-")}T00:00:00.000Z"`,
      "completedAt: null",
      'labels: ["goal-smoke", "route-7"]',
      'order: "a0"',
      "---",
      "# card-1 \u00b7 Smoke card",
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
      ""
    ].join("\n"),
    "utf8"
  );
  return ws;
}

function sendRpc(proc, msg) {
  proc.stdin.write(JSON.stringify(msg) + "\n");
}

function readResponses(proc, count, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    const out = [];
    let buf = "";
    const timer = setTimeout(() => {
      proc.kill();
      reject(new Error(`timeout waiting for ${count} MCP responses (got ${out.length})`));
    }, timeoutMs);
    proc.stdout.on("data", (chunk) => {
      buf += chunk.toString("utf8");
      let nl;
      while ((nl = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (!line) continue;
        try {
          out.push(JSON.parse(line));
          if (out.length >= count) {
            clearTimeout(timer);
            resolve(out);
          }
        } catch {}
      }
    });
    proc.on("error", (err) => { clearTimeout(timer); reject(err); });
  });
}

for (const target of TARGETS) {
  const pluginDir = path.join(ADAPTERS_ROOT, target, "plugins", "forma-dashboard");
  const buildPath = path.join(pluginDir, "build.mjs");
  const htmlPath = path.join(pluginDir, "app.html");
  const serverPath = path.join(pluginDir, "server.mjs");

  test(`${target}: thin build.mjs --check passes deterministically`, () => {
    const out = execFileSync(process.execPath, [buildPath, "--check"], { encoding: "utf8" });
    assert.match(out, /build --check OK/);
  });

  test(`${target}: app.html is self-contained and parses cleanly with vm.Script`, () => {
    const html = fs.readFileSync(htmlPath, "utf8");
    assert.ok(!/<(script|link)\b[^>]*\b(src|href)\s*=\s*["']https?:\/\//i.test(html), "no external CDN links");
    const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)];
    assert.ok(scripts.length >= 1, "at least one inline script block");
    for (let i = 0; i < scripts.length; i++) {
      assert.doesNotThrow(() => new vm.Script(scripts[i][1], { filename: `${target}-script-${i}.js` }));
    }
    if (target === "dsh") {
      assert.ok(html.includes('id="formamindApp"'), "dsh wraps root in #formamindApp");
      assert.ok(html.includes(".formamind-app .tabs { display: flex;"), "dsh scoped CSS keeps .tabs declarations");
    }
  });

  test(`${target}: server.mjs passes MCP stdio handshake and open_kanban on temp workspace`, async () => {
    const ws = makeWorkspace();
    const env = { ...process.env };
    if (target === "zcode") { env.ZCODE_WORKSPACE_ROOT = ws; env.ZCODE_PROJECT_DIR = ws; }
    if (target === "dsh") { env.FORMA_WORKSPACE_ROOT = ws; }
    const proc = spawn(process.execPath, [serverPath], { stdio: ["pipe", "pipe", "pipe"], env });
    try {
      const replies = readResponses(proc, 4);
      sendRpc(proc, { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: ["2024", "11", "05"].join("-"), capabilities: {}, clientInfo: { name: "test", version: "1.0" } } });
      sendRpc(proc, { jsonrpc: "2.0", id: 2, method: "tools/list", params: {} });
      sendRpc(proc, { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "open_kanban", arguments: { workspace: ws } } });
      sendRpc(proc, { jsonrpc: "2.0", id: 4, method: "resources/read", params: { uri: APP_URI } });
      const [initRes, listRes, openRes, readRes] = await replies;
      assert.equal(initRes.result.serverInfo.name, "FormaMind");
      assert.ok(listRes.result.tools.some((t) => t.name === "open_kanban"));
      assert.equal(openRes.result.structuredContent.stats.total, 1);
      assert.ok(openRes.result.structuredContent.locales.en, "embedded EN locale loaded");
      assert.ok(openRes.result.structuredContent.locales.ru, "embedded RU locale loaded");
      assert.ok(readRes.result.contents[0].text.includes("<!DOCTYPE html>"));
    } finally {
      proc.kill();
      fs.rmSync(ws, { recursive: true, force: true });
    }
  });
}

test("dsh: server.mjs exports all route helper symbols without starting stdio loop", async () => {
  const serverPath = path.join(ADAPTERS_ROOT, "dsh", "plugins", "forma-dashboard", "server.mjs");
  const mod = await import(pathToFileURL(serverPath).href);
  const expected = [
    "buildPayload", "HOST_WORKSPACE", "readConfig", "normWs", "getActiveWorkspace",
    "findCardFile", "readCard", "loadDocsBooks", "readDocPage", "searchDocPages",
    "loadInterview", "loadInterviewCatalog", "readInterviewPage", "readInterviewCover",
    "loadTemplateData", "readGoalPage", "loadFormaCatalogLite", "loadFormaEngineDetail",
    "loadFormaLaw", "loadGraphSummaries", "loadGraphifyStatus", "loadGraphData",
    "loadGoalTexts", "loadProduction", "loadProductionCardDetail", "startMcpServer"
  ];
  for (const name of expected) {
    assert.equal(typeof mod[name], name === "HOST_WORKSPACE" ? "string" : "function", `export ${name}`);
  }
});
