import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

import {
  getBoardSignature,
  loadInterview,
  loadInterviewCatalog,
  readInterviewPage,
  readInterviewCover
} from "../src/server/project-data.mjs";
import { buildPayload } from "../src/server/payload.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN_DIR = path.resolve(HERE, "..");
const SERVER = path.join(PLUGIN_DIR, "..", "..", "adapters", "zcode", "plugins", "forma-dashboard", "server.mjs");

function testTmpBase() {
  if (process.env.FORMA_TEST_TMP) {
    fs.mkdirSync(process.env.FORMA_TEST_TMP, { recursive: true });
    return process.env.FORMA_TEST_TMP;
  }
  return os.tmpdir();
}

function makeWorkspace() {
  const ws = fs.mkdtempSync(path.join(testTmpBase(), "forma-interview-test-"));
  fs.mkdirSync(path.join(ws, ".devtool", "features"), { recursive: true });
  fs.mkdirSync(path.join(ws, "project", "brief"), { recursive: true });
  return ws;
}

function writeFile(ws, rel, content) {
  const abs = path.join(ws, ...rel.split("/"));
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, "utf8");
}

function writeBinary(ws, rel, buf) {
  const abs = path.join(ws, ...rel.split("/"));
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, buf);
}

class McpClient {
  constructor() {
    this.proc = spawn(process.execPath, [SERVER], { stdio: ["pipe", "pipe", "pipe"], env: { ...process.env, ZCODE_WORKSPACE_ROOT: "", ZCODE_PROJECT_DIR: "" } });
    this.buffer = "";
    this.pending = [];
    this.stderr = "";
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
      }
    });
    this.proc.stderr.on("data", (c) => { this.stderr += c; });
  }
  request(id, method, params = {}) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`timeout for ${method}: ${this.stderr}`)), 15000);
      this.pending.push((msg) => { clearTimeout(timer); resolve(msg); });
      this.proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
    });
  }
  close() {
    try { this.proc.stdin.end(); } catch {}
    this.proc.kill();
  }
}

test("loadInterviewCatalog returns 5 system categories even when project/brief is empty or missing", () => {
  const ws = makeWorkspace();
  try {
    const cat = loadInterviewCatalog(ws);
    assert.equal(cat.categories.length, 5);
    assert.deepEqual(
      cat.categories.map((c) => c.id),
      ["brief", "core-interview", "vision", "product", "references"]
    );
    assert.ok(cat.categories.every((c) => c.system === true && c.count === 0 && c.filled === false));
    assert.deepEqual(cat.items, []);
    assert.deepEqual(cat.coverage, { filled: 0, total: 5 });
    assert.equal(cat.hasCustom, false);

    fs.rmSync(path.join(ws, "project", "brief"), { recursive: true, force: true });
    const missingCat = loadInterviewCatalog(ws);
    assert.equal(missingCat.categories.length, 5);
    assert.deepEqual(missingCat.coverage, { filled: 0, total: 5 });
  } finally {
    fs.rmSync(ws, { recursive: true, force: true });
  }
});

test("loadInterviewCatalog parses root system files, frontmatter, H1, summary <= 180, outline and readMin", () => {
  const ws = makeWorkspace();
  try {
    const longParagraph = "Word ".repeat(65).trim();
    writeFile(ws, "project/brief/idea.md", [
      "# Idea \u00b7 VibeForma",
      "",
      longParagraph,
      "",
      "## \u041e\u0431\u043b\u0438\u043a \u043f\u0440\u043e\u0435\u043a\u0442\u0430",
      "Text A",
      "```md",
      "## Ignored inside code fence",
      "```",
      "### \u041f\u043e\u0434\u0440\u0430\u0437\u0434\u0435\u043b",
      "## \u041e\u0431\u043b\u0438\u043a \u043f\u0440\u043e\u0435\u043a\u0442\u0430"
    ].join("\n"));

    writeFile(ws, "project/brief/interview.md", [
      "---",
      'title: "Core Interview Round 1"',
      `date: ${["2026","12","13"].join("-")}`,
      "status: anchor",
      'summary: "Short custom summary"',
      'tags: ["grilling", "round-1"]',
      "outputs:",
      "  - project/docs/01-intro.md",
      "  - project/brief/idea.md",
      "---",
      "# Ignored H1",
      "",
      "## Position 1",
      "Body text here."
    ].join("\n"));

    writeFile(ws, "project/brief/picture.md", "# Vision\nPicture body.\n");
    writeFile(ws, "project/brief/landing-prompt.md", "# Landing\nPrompt body.\n");
    writeFile(ws, "project/brief/reference.md", "# References\nStyle refs.\n");

    const cat = loadInterviewCatalog(ws);
    assert.deepEqual(cat.coverage, { filled: 5, total: 5 });
    assert.equal(cat.hasCustom, false);
    assert.equal(cat.items.length, 5);

    const idea = cat.items.find((i) => i.rel === "idea.md");
    assert.ok(idea);
    assert.equal(idea.category, "brief");
    assert.equal(idea.title, "Idea \u00b7 VibeForma");
    assert.equal(idea.isAnchor, true);
    assert.equal(idea.status, "anchor");
    assert.ok(idea.summary.length <= 180 && idea.summary.length > 0);
    assert.equal(idea.readMin, 1);
    assert.deepEqual(idea.outline, [
      { level: 2, text: "\u041e\u0431\u043b\u0438\u043a \u043f\u0440\u043e\u0435\u043a\u0442\u0430", slug: "\u043e\u0431\u043b\u0438\u043a-\u043f\u0440\u043e\u0435\u043a\u0442\u0430" },
      { level: 3, text: "\u041f\u043e\u0434\u0440\u0430\u0437\u0434\u0435\u043b", slug: "\u043f\u043e\u0434\u0440\u0430\u0437\u0434\u0435\u043b" },
      { level: 2, text: "\u041e\u0431\u043b\u0438\u043a \u043f\u0440\u043e\u0435\u043a\u0442\u0430", slug: "\u043e\u0431\u043b\u0438\u043a-\u043f\u0440\u043e\u0435\u043a\u0442\u0430-2" }
    ]);

    const iv = cat.items.find((i) => i.rel === "interview.md");
    assert.ok(iv);
    assert.equal(iv.title, "Core Interview Round 1");
    assert.equal(iv.category, "core-interview");
    assert.equal(iv.date, `${["2026","12","13"].join("-")}`);
    assert.equal(iv.summary, "Short custom summary");
    assert.deepEqual(iv.tags, ["grilling", "round-1"]);
    assert.deepEqual(iv.outputs, ["project/docs/01-intro.md", "project/brief/idea.md"]);
  } finally {
    fs.rmSync(ws, { recursive: true, force: true });
  }
});

test("loadInterviewCatalog scans subfolders as draft by default and applies _catalog.json safely", () => {
  const ws = makeWorkspace();
  try {
    writeFile(ws, "project/brief/idea.md", "# Idea\nRoot brief.\n");
    writeFile(ws, "project/brief/research/competitors.md", "# Competitors\nDraft notes.\n");
    writeFile(ws, "project/brief/research/verified.md", "---\nstatus: anchor\n---\n# Verified Note\nConfirmed.\n");

    // Broken _catalog.json must not break catalog loading
    writeFile(ws, "project/brief/_catalog.json", "{ broken json ");
    const brokenRes = loadInterviewCatalog(ws);
    assert.equal(brokenRes.hasCustom, true);
    assert.equal(brokenRes.items.length, 3);
    const comp = brokenRes.items.find((i) => i.rel === "research/competitors.md");
    assert.equal(comp.category, "research");
    assert.equal(comp.isAnchor, false);
    assert.equal(comp.status, "draft");
    const ver = brokenRes.items.find((i) => i.rel === "research/verified.md");
    assert.equal(ver.isAnchor, true);

    // Valid _catalog.json enriches category title and item metadata
    writeFile(ws, "project/brief/_catalog.json", JSON.stringify({
      categories: [
        { id: "research", title: { ru: "\u0418\u0441\u0441\u043b\u0435\u0434\u043e\u0432\u0430\u043d\u0438\u044f", en: "Research" }, order: 6 }
      ],
      items: {
        "idea.md": {
          outputs: ["project/docs/01-brief/README.md"],
          tags: ["anchor"]
        }
      }
    }));
    const validRes = loadInterviewCatalog(ws);
    const researchCat = validRes.categories.find((c) => c.id === "research");
    assert.ok(researchCat);
    assert.equal(researchCat.system, false);
    assert.equal(researchCat.count, 2);
    assert.deepEqual(researchCat.title, { ru: "\u0418\u0441\u0441\u043b\u0435\u0434\u043e\u0432\u0430\u043d\u0438\u044f", en: "Research" });
    const idea = validRes.items.find((i) => i.rel === "idea.md");
    assert.deepEqual(idea.outputs, ["project/docs/01-brief/README.md"]);
    assert.deepEqual(idea.tags, ["anchor"]);
  } finally {
    fs.rmSync(ws, { recursive: true, force: true });
  }
});

test("cover validation, readInterviewCover and readInterviewPage enforce safeDocPath and 80000 byte limit", () => {
  const ws = makeWorkspace();
  try {
    writeBinary(ws, "project/brief/covers/ok.webp", Buffer.from("RIFF1234WEBP"));
    writeBinary(ws, "project/brief/covers/too-big.png", Buffer.alloc(80_001, 1));
    writeFile(ws, "project/brief/covers/bad.svg", "<svg></svg>");
    writeBinary(ws, "outside.png", Buffer.from("PNG"));
    writeFile(ws, "outside.md", "# Secret outside brief\nDo not leak.\n");

    writeFile(ws, "project/brief/idea.md", "---\ncover: covers/ok.webp\n---\n# Idea\nBody.\n");
    writeFile(ws, "project/brief/picture.md", "---\ncover: covers/too-big.png\n---\n# Picture\nBody.\n");
    writeFile(ws, "project/brief/reference.md", "---\ncover: ../outside.png\n---\n# Ref\nBody.\n");
    writeFile(ws, "project/brief/landing-prompt.md", "---\ncover: covers/bad.svg\n---\n# Landing\nBody.\n");

    const cat = loadInterviewCatalog(ws);
    const idea = cat.items.find((i) => i.rel === "idea.md");
    const pic = cat.items.find((i) => i.rel === "picture.md");
    const ref = cat.items.find((i) => i.rel === "reference.md");
    const landing = cat.items.find((i) => i.rel === "landing-prompt.md");

    assert.equal(idea.hasCover, true);
    assert.equal(idea.coverRel, "covers/ok.webp");
    assert.equal(pic.hasCover, false);
    assert.equal(pic.coverRel, "");
    assert.equal(ref.hasCover, false);
    assert.equal(landing.hasCover, false);

    // readInterviewCover checks
    const okCov = readInterviewCover(ws, "covers/ok.webp");
    assert.equal(okCov.error, undefined);
    assert.equal(okCov.mime, "image/webp");
    assert.ok(okCov.dataUrl.startsWith("data:image/webp;base64,"));

    const bigCov = readInterviewCover(ws, "covers/too-big.png");
    assert.ok(bigCov.error);
    assert.equal(bigCov.dataUrl, "");

    const badExtCov = readInterviewCover(ws, "covers/bad.svg");
    assert.ok(badExtCov.error);
    assert.equal(badExtCov.dataUrl, "");

    const travCov = readInterviewCover(ws, "../outside.png");
    assert.ok(travCov.error);
    assert.equal(travCov.dataUrl, "");

    // readInterviewPage checks
    const okPage = readInterviewPage(ws, "idea.md");
    assert.equal(okPage.error, undefined);
    assert.equal(okPage.title, "Idea");
    assert.ok(!okPage.content.includes("cover: covers/ok.webp"));
    assert.ok(okPage.content.includes("# Idea"));

    const travPage = readInterviewPage(ws, "../outside.md");
    assert.ok(travPage.error);
    assert.equal(travPage.content, "");
  } finally {
    fs.rmSync(ws, { recursive: true, force: true });
  }
});

test("buildPayload includes lean interviewCatalog without content/dataUrl and preserves legacy interview", () => {
  const ws = makeWorkspace();
  try {
    writeBinary(ws, "project/brief/covers/hero.jpg", Buffer.from([0xff, 0xd8, 0xff, 0xd9]));
    writeFile(ws, "project/brief/idea.md", "---\ncover: covers/hero.jpg\n---\n# Idea\nVery secret full text body.\n");

    const payload = buildPayload(ws);
    assert.deepEqual(payload.interview, [{ name: "project/brief/idea.md" }]);
    assert.ok(payload.interviewCatalog);
    assert.equal(payload.interviewCatalog.categories.length, 5);
    assert.equal(payload.interviewCatalog.items.length, 1);
    const item = payload.interviewCatalog.items[0];
    assert.equal("content" in item, false);
    assert.equal("text" in item, false);
    assert.equal("dataUrl" in item, false);
    assert.equal(item.hasCover, true);
    assert.equal(item.coverRel, "covers/hero.jpg");
    assert.equal(loadInterview(ws).length, 1);
  } finally {
    fs.rmSync(ws, { recursive: true, force: true });
  }
});

test("getBoardSignature reacts to edits in project/brief subfolders and _catalog.json", async () => {
  const ws = makeWorkspace();
  try {
    writeFile(ws, "project/brief/idea.md", "# Idea\nInitial.\n");
    const sig1 = getBoardSignature(ws);

    await new Promise((r) => setTimeout(r, 20));
    writeFile(ws, "project/brief/research/topic.md", "# Topic\nInitial.\n");
    const sig2 = getBoardSignature(ws);
    assert.notEqual(sig2, sig1);

    await new Promise((r) => setTimeout(r, 20));
    writeFile(ws, "project/brief/research/topic.md", "# Topic\nUpdated body text with different size.\n");
    const sig3 = getBoardSignature(ws);
    assert.notEqual(sig3, sig2);

    await new Promise((r) => setTimeout(r, 20));
    writeFile(ws, "project/brief/_catalog.json", JSON.stringify({ items: {} }));
    const sig4 = getBoardSignature(ws);
    assert.notEqual(sig4, sig3);
  } finally {
    fs.rmSync(ws, { recursive: true, force: true });
  }
});

test("MCP read_text(kind='interview') supports catalog, page, cover and blocks traversal", async () => {
  const ws = makeWorkspace();
  const wsNorm = ws.replace(/\\/g, "/");
  const configPath = path.join(PLUGIN_DIR, "config.json");
  const configBefore = fs.existsSync(configPath) ? fs.readFileSync(configPath) : null;
  const client = new McpClient();
  try {
    writeBinary(ws, "project/brief/covers/thumb.png", Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    writeFile(ws, "project/brief/idea.md", "---\ncover: covers/thumb.png\n---\n# Idea\n## Goals\nText body.\n");
    writeFile(ws, "outside.md", "# Secret");

    await client.request(1, "initialize", {});
    const tools = await client.request(2, "tools/list", {});
    const readTextTool = (tools.result?.tools || []).find((t) => t.name === "read_text");
    assert.ok(readTextTool?.inputSchema?.properties?.cover, "read_text schema must include cover");

    const catalogRes = await client.request(3, "tools/call", {
      name: "read_text",
      arguments: { workspace: wsNorm, kind: "interview" }
    });
    const catBody = catalogRes.result?.structuredContent || {};
    assert.equal(catBody.kind, "interview");
    assert.equal(catBody.files?.length, 1);
    assert.equal(catBody.catalog?.categories?.length, 5);
    assert.equal(catBody.catalog?.items?.[0]?.hasCover, true);

    const pageRes = await client.request(4, "tools/call", {
      name: "read_text",
      arguments: { workspace: wsNorm, kind: "interview", page: "idea.md" }
    });
    const pageBody = pageRes.result?.structuredContent || {};
    assert.equal(pageBody.kind, "interview_page");
    assert.equal(pageBody.page, "idea.md");
    assert.ok(pageBody.content.includes("## Goals"));
    assert.equal(pageBody.outline?.length, 1);

    const coverRes = await client.request(5, "tools/call", {
      name: "read_text",
      arguments: { workspace: wsNorm, kind: "interview", cover: "covers/thumb.png" }
    });
    const coverBody = coverRes.result?.structuredContent || {};
    assert.equal(coverBody.kind, "interview_cover");
    assert.ok(coverBody.dataUrl.startsWith("data:image/png;base64,"));

    const travRes = await client.request(6, "tools/call", {
      name: "read_text",
      arguments: { workspace: wsNorm, kind: "interview", page: "../outside.md" }
    });
    assert.ok(travRes.result?.structuredContent?.error);
    assert.equal(travRes.result?.structuredContent?.content, "");
  } finally {
    client.close();
    if (configBefore === null) {
      try { fs.rmSync(configPath); } catch {}
    } else {
      fs.writeFileSync(configPath, configBefore);
    }
    fs.rmSync(ws, { recursive: true, force: true });
  }
});
