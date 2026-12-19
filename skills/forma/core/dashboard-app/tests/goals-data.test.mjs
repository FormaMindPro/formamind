import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

import {
  STANDARD_GOAL_KINDS,
  getBoardSignature,
  parseRoadmap,
  loadGoalsTree,
  readGoalPage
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
  const ws = fs.mkdtempSync(path.join(testTmpBase(), "forma-goals-test-"));
  fs.mkdirSync(path.join(ws, ".devtool", "features", "done"), { recursive: true });
  fs.mkdirSync(path.join(ws, "project", "goals"), { recursive: true });
  fs.mkdirSync(path.join(ws, "project", "ops"), { recursive: true });
  fs.mkdirSync(path.join(ws, "project", "config"), { recursive: true });
  return ws;
}

function writeFile(ws, rel, content) {
  const abs = path.join(ws, ...rel.split("/"));
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, "utf8");
}

function makeCard(ws, { num, status = "todo", epic = "7. \u041a\u0430\u043d\u0430\u043b\u044b \u043f\u0440\u043e\u0438\u0437\u0432\u043e\u0434\u0441\u0442\u0432\u0430", goal = "goal-channels", tokens = 1000, done = false }) {
  const folder = done ? ".devtool/features/done" : ".devtool/features";
  const st = done ? "done" : status;
  const histLine = tokens
    ? `- \`Run\`, ${["2026","12","13"].join("-")}: attempt, ${tokens} tokens (200 cache-read), out 100, 5 s \u2014 test:m, \`id-c-${num}\``
    : "";
  writeFile(ws, `${folder}/card-${num}-task.md`, [
    "---",
    `id: "card-${num}-task"`,
    `status: "${st}"`,
    'priority: "medium"',
    done ? "assignee: null" : 'assignee: "Run"',
    `epic: "${epic}"`,
    "dueDate: null",
    `created: "${["2026","12","13"].join("-")}T00:00:00.000Z"`,
    `modified: "${["2026","12","13"].join("-")}T00:00:00.000Z"`,
    done ? `completedAt: "${["2026","12","13"].join("-")}T01:00:00.000Z"` : "completedAt: null",
    `labels: ["${goal}", "route-7"]`,
    'order: "a0"',
    "---",
    `# card-${num} \u00b7 Task ${num}`,
    "",
    "## Task",
    `${num} \u00b7 work | Deliver ${num} | check: echo ok | 3 | Intent`,
    "",
    "## Kit",
    "Role: run",
    "Skill: none",
    "Tool: node",
    "Access: none",
    "Data: none",
    "Model: test:m",
    "",
    "## History",
    histLine,
    "",
    "## Result",
    done ? "Done" : ""
  ].join("\n"));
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

test("parseRoadmap extracts whole <= 260, tree hierarchy, all statuses, and deps (with ROADMAP.md fallback)", () => {
  const ws = makeWorkspace();
  try {
    const longWhole = "Whole vision ".repeat(30).trim();
    writeFile(ws, "project/ops/ROADMAP.md", [
      "# Roadmap",
      "",
      "## \u0426\u0435\u043b\u043e\u0435",
      "",
      longWhole,
      "",
      "## \u041a\u0430\u0440\u0442\u0430",
      "",
      "```",
      "Project Whole",
      "\u251c\u2500\u2500 goal-analytics \u00b7 1. Analytics \u00b7 open",
      "\u251c\u2500\u2500 goal-structure \u00b7 2. Structure \u00b7 reached",
      "\u251c\u2500\u2500 goal-channels \u00b7 7. Channels \u00b7 open",
      "\u2502   \u251c\u2500\u2500 goal-01 \u00b7 Site \u00b7 closed",
      "\u2502   \u2514\u2500\u2500 goal-02 \u00b7 CLI \u00b7 postponed",
      "\u2502       \u2514\u2500\u2500 goal-03 \u00b7 Sub-CLI \u00b7 not started",
      "\u2514\u2500\u2500 goal-template \u00b7 10. Template \u00b7 not started",
      "```",
      "",
      "## \u0421\u0432\u044f\u0437\u0438 \u043f\u043e\u043c\u0438\u043c\u043e \u0432\u043b\u043e\u0436\u0435\u043d\u043d\u043e\u0441\u0442\u0438",
      "",
      "| \u0426\u0435\u043b\u044c | \u0416\u0434\u0451\u0442 | \u0427\u0442\u043e \u0438\u043c\u0435\u043d\u043d\u043e \u0436\u0434\u0451\u0442 |",
      "|---|---|---|",
      "| `goal-01` | `goal-structure` | Documentation pages ready |",
      "| | | |"
    ].join("\n"));

    const rm = parseRoadmap(ws);
    assert.equal(rm.file, "project/ops/ROADMAP.md");
    assert.ok(rm.whole.length > 0 && rm.whole.length <= 260);
    assert.equal(rm.nodes.length, 7);
    assert.deepEqual(rm.nodes.map((n) => [n.code, n.parent, n.status, n.order]), [
      ["goal-analytics", null, "open", 0],
      ["goal-structure", null, "reached", 1],
      ["goal-channels", null, "open", 2],
      ["goal-01", "goal-channels", "closed", 3],
      ["goal-02", "goal-channels", "postponed", 4],
      ["goal-03", "goal-02", "not started", 5],
      ["goal-template", null, "not started", 6]
    ]);
    assert.deepEqual(rm.deps, [
      { goal: "goal-01", waits: "goal-structure", detail: "Documentation pages ready" }
    ]);

    // Root ROADMAP.md fallback when project/ops/ROADMAP.md is absent
    fs.rmSync(path.join(ws, "project", "ops", "ROADMAP.md"));
    writeFile(ws, "ROADMAP.md", "## \u0426\u0435\u043b\u043e\u0435\nShort whole.\n## \u041a\u0430\u0440\u0442\u0430\n- goal-analytics \u00b7 Analytics \u00b7 open\n");
    const rmFallback = parseRoadmap(ws);
    assert.equal(rmFallback.file, "ROADMAP.md");
    assert.equal(rmFallback.whole, "Short whole.");
    assert.equal(rmFallback.nodes.length, 1);
  } finally {
    fs.rmSync(ws, { recursive: true, force: true });
  }
});

test("loadGoalsTree builds 10 epics in order, links subgoals via ROADMAP/Parent/Kind, aggregates own + total without content", () => {
  const ws = makeWorkspace();
  try {
    writeFile(ws, "project/config/PROJECT.md", [
      "# Project",
      "<!-- k:epics -->",
      "| Code | Epic | Purpose |",
      "|---|---|---|",
      ...STANDARD_GOAL_KINDS.map((k, idx) => `| \`${k}\` | ${idx + 1}. Epic ${k} | Purpose ${k} |`)
    ].join("\n"));

    writeFile(ws, "project/ops/ROADMAP.md", [
      "## \u0426\u0435\u043b\u043e\u0435",
      "Unified product and docs.",
      "## \u041a\u0430\u0440\u0442\u0430",
      "```",
      "\u251c\u2500\u2500 goal-channels \u00b7 7. Channels \u00b7 open",
      "\u2502   \u2514\u2500\u2500 goal-01 \u00b7 Docs Site \u00b7 open",
      "\u2514\u2500\u2500 goal-structure \u00b7 2. Structure \u00b7 reached",
      "```"
    ].join("\n"));

    writeFile(ws, "project/goals/goal-channels/GOAL.md", [
      "# Main Channels",
      "**\u0412\u0438\u0434**: `channels`",
      "**\u041c\u0435\u0442\u043a\u0430 \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a**: `goal-channels`",
      "**\u041e\u0431\u0440\u0430\u0437 \u0432 \u044d\u0442\u043e\u043c \u043f\u0440\u043e\u0435\u043a\u0442\u0435**: Main channels image",
      "",
      "## Cycles",
      "| \u041a\u0440\u0443\u0433 | \u0427\u0442\u043e \u0432\u0437\u044f\u0442\u043e | \u0421\u043e\u0441\u0442\u043e\u044f\u043d\u0438\u0435 |",
      "|---|---|---|",
      `| 1 | Core app | reached ${["2026","12","01"].join("-")} |`
    ].join("\n"));

    // Subgoal 01 linked via ROADMAP
    writeFile(ws, "project/goals/goal-01-doc-site/GOAL.md", [
      "# Subgoal 01 Site",
      "**\u0412\u0438\u0434**: `channels` \u00b7 **\u041c\u0435\u0442\u043a\u0430 \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a**: `goal-01` \u00b7 **\u0420\u043e\u0434\u0438\u0442\u0435\u043b\u044c**: `goal-channels`",
      "",
      "## Cycles",
      "| \u041a\u0440\u0443\u0433 | \u0427\u0442\u043e \u0432\u0437\u044f\u0442\u043e | \u0421\u043e\u0441\u0442\u043e\u044f\u043d\u0438\u0435 |",
      "|---|---|---|",
      "| 1 | Landing | open |",
      `| 2 | Blog | reached ${["2026","12","02"].join("-")} |`
    ].join("\n"));

    // Subgoal 02 linked only via Parent (not in ROADMAP)
    writeFile(ws, "project/goals/goal-02-cli/GOAL.md", [
      "# Subgoal 02 CLI",
      "**\u041c\u0435\u0442\u043a\u0430 \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a**: `goal-02` \u00b7 **\u0420\u043e\u0434\u0438\u0442\u0435\u043b\u044c**: `goal-channels`"
    ].join("\n"));

    // Subgoal 03 linked only via Kind
    writeFile(ws, "project/goals/goal-03-guide/GOAL.md", [
      "# Subgoal 03 Guide",
      "**\u0412\u0438\u0434**: `structure` \u00b7 **\u041c\u0435\u0442\u043a\u0430 \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a**: `goal-03`"
    ].join("\n"));

    // Orphan subgoal (unknown parent & no matching kind)
    writeFile(ws, "project/goals/goal-99-orphan/GOAL.md", [
      "# Subgoal 99 Orphan",
      "**\u041c\u0435\u0442\u043a\u0430 \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a**: `goal-99` \u00b7 **\u0420\u043e\u0434\u0438\u0442\u0435\u043b\u044c**: `goal-nonexistent`"
    ].join("\n"));

    // Cards on the board
    makeCard(ws, { num: 1, goal: "goal-channels", tokens: 1000, done: true });
    makeCard(ws, { num: 2, goal: "goal-channels", tokens: 500, done: false });
    makeCard(ws, { num: 3, goal: "goal-01", tokens: 2000, done: true });
    makeCard(ws, { num: 4, goal: "goal-02", tokens: 300, done: false });
    makeCard(ws, { num: 5, goal: "goal-03", tokens: 400, done: true });

    const tree = loadGoalsTree(ws);
    assert.equal(tree.whole, "Unified product and docs.");
    assert.equal(tree.totalMain, 10);
    assert.equal(tree.totalSub, 4);
    assert.deepEqual(tree.main.map((m) => m.kind), STANDARD_GOAL_KINDS);
    assert.equal(tree.orphanSubs.length, 1);
    assert.equal(tree.orphanSubs[0].label, "goal-99");

    const channels = tree.main.find((m) => m.kind === "channels");
    assert.ok(channels);
    assert.equal(channels.status, "open");
    assert.equal(channels.subgoals.length, 2);
    assert.deepEqual(channels.subgoals.map((s) => s.label), ["goal-01", "goal-02"]);
    assert.deepEqual(channels.own, {
      cards: 2, done: 1, active: 1, pct: 50, attempts: 2, tokens: 1500, cache: 400, cycles: 1
    });
    assert.deepEqual(channels.total, {
      cards: 4, done: 2, active: 2, pct: 50, attempts: 4, tokens: 3800, cache: 800, cycles: 3
    });

    const structure = tree.main.find((m) => m.kind === "structure");
    assert.equal(structure.status, "reached");
    assert.equal(structure.subgoals.length, 1);
    assert.equal(structure.subgoals[0].label, "goal-03");
    assert.equal(structure.total.cards, 1);
    assert.equal(structure.total.done, 1);
    assert.equal(structure.total.pct, 100);

    // Ensure no raw passport content leaked into goalsTree
    for (const m of tree.main) {
      assert.equal("content" in m, false);
      for (const s of m.subgoals) assert.equal("content" in s, false);
    }
  } finally {
    fs.rmSync(ws, { recursive: true, force: true });
  }
});

test("readGoalPage parses arrivalCriteria, outOfScope, fog, cycles and blocks traversal via safeDocPath", () => {
  const ws = makeWorkspace();
  try {
    writeFile(ws, "outside-secret.md", "# Secret\nShould never leak.\n");
    writeFile(ws, "project/ops/ROADMAP.md", "## \u041a\u0430\u0440\u0442\u0430\n```\n\u251c\u2500\u2500 goal-channels \u00b7 Channels \u00b7 open\n\u2502   \u2514\u2500\u2500 goal-01 \u00b7 Docs \u00b7 reached\n```\n");
    writeFile(ws, "project/goals/goal-01-doc-site/GOAL.md", [
      "# \u041f\u043e\u0434\u0446\u0435\u043b\u044c `01` \u00b7 \u0421\u0430\u0439\u0442",
      "",
      "**\u0412\u0438\u0434**: `channels` \u00b7 **\u041c\u0435\u0442\u043a\u0430 \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a**: `goal-01` \u00b7 **\u0420\u043e\u0434\u0438\u0442\u0435\u043b\u044c**: `goal-channels`",
      "**\u041e\u0431\u0440\u0430\u0437 \u0432 \u044d\u0442\u043e\u043c \u043f\u0440\u043e\u0435\u043a\u0442\u0435**: Astro Starlight site",
      "",
      "## Segment",
      "Docs site segment text.",
      "",
      "## Arrival criterion",
      "- [x] Build passes",
      "- [ ] Routes verified",
      "",
      "## Not yet specified (fog)",
      "- Final domain",
      "",
      "## Out of scope",
      "- Deploy automation",
      "",
      "## Cycles",
      "| \u041a\u0440\u0443\u0433 | \u0427\u0442\u043e \u0432\u0437\u044f\u0442\u043e | \u0421\u043e\u0441\u0442\u043e\u044f\u043d\u0438\u0435 |",
      "|---|---|---|",
      `| 1 | Scaffold (${["card","004"].join("-")}) | open |`,
      `| 2 | OG previews | reached ${["2026","11","22"].join("-")}: PASS |`
    ].join("\n"));

    const page = readGoalPage(ws, "goal-01-doc-site");
    assert.equal(page.error, undefined);
    assert.equal(page.code, "goal-01-doc-site");
    assert.equal(page.name, "project/goals/goal-01-doc-site/GOAL.md");
    assert.equal(page.status, "reached");
    assert.equal(page.parent, "goal-channels");
    assert.equal(page.kind, "channels");
    assert.equal(page.label, "goal-01");
    assert.equal(page.image, "Astro Starlight site");
    assert.equal(page.segment, "Docs site segment text.");
    assert.deepEqual(page.arrivalCriteria, [
      { done: true, text: "Build passes" },
      { done: false, text: "Routes verified" }
    ]);
    assert.deepEqual(page.fog, ["Final domain"]);
    assert.deepEqual(page.outOfScope, ["Deploy automation"]);
    assert.equal(page.cycles.length, 2);
    assert.deepEqual(page.cycles[0], { num: 1, taken: `Scaffold (${["card","004"].join("-")})`, state: "open", outcome: "open", date: "" });
    assert.deepEqual(page.cycles[1], { num: 2, taken: "OG previews", state: `reached ${["2026","11","22"].join("-")}: PASS`, outcome: "reached", date: `${["2026","11","22"].join("-")}` });
    assert.ok(page.content.includes("## Arrival criterion"));

    // Short label resolution works
    const byShort = readGoalPage(ws, "goal-01");
    assert.equal(byShort.error, undefined);
    assert.equal(byShort.code, "goal-01-doc-site");

    // Path traversal is blocked by safeDocPath
    for (const bad of ["../outside-secret.md", "../../outside-secret", "goal-01-doc-site/../../outside-secret", "..\\outside-secret", "."]) {
      const res = readGoalPage(ws, bad);
      assert.ok(res.error, `Expected error for traversal input ${bad}`);
      assert.equal(res.content, "");
    }
  } finally {
    fs.rmSync(ws, { recursive: true, force: true });
  }
});

test("getBoardSignature reacts to ROADMAP.md and project/goals/*/GOAL.md edits", async () => {
  const ws = makeWorkspace();
  try {
    writeFile(ws, "project/ops/ROADMAP.md", "## \u0426\u0435\u043b\u043e\u0435\nInitial.\n");
    writeFile(ws, "project/goals/goal-analytics/GOAL.md", "# Analytics\nInitial.\n");
    const sig1 = getBoardSignature(ws);

    await new Promise((r) => setTimeout(r, 20));
    writeFile(ws, "project/ops/ROADMAP.md", "## \u0426\u0435\u043b\u043e\u0435\nUpdated roadmap text.\n");
    const sig2 = getBoardSignature(ws);
    assert.notEqual(sig2, sig1);

    await new Promise((r) => setTimeout(r, 20));
    writeFile(ws, "project/goals/goal-analytics/GOAL.md", "# Analytics\nUpdated goal passport text.\n");
    const sig3 = getBoardSignature(ws);
    assert.notEqual(sig3, sig2);
  } finally {
    fs.rmSync(ws, { recursive: true, force: true });
  }
});

test("buildPayload includes lean goalsTree and preserves project.goals and stats.goals", () => {
  const ws = makeWorkspace();
  try {
    writeFile(ws, "project/ops/ROADMAP.md", "## \u0426\u0435\u043b\u043e\u0435\nWhole.\n## \u041a\u0430\u0440\u0442\u0430\n```\n\u2514\u2500\u2500 goal-analytics \u00b7 Analytics \u00b7 open\n```");
    writeFile(ws, "project/goals/goal-analytics/GOAL.md", "# Analytics\n**\u0412\u0438\u0434**: `analytics`\n**\u041c\u0435\u0442\u043a\u0430 \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a**: `goal-analytics`\nSecret long passport body.\n");
    makeCard(ws, { num: 10, goal: "goal-analytics", tokens: 700, done: true });

    const payload = buildPayload(ws);
    assert.ok(payload.goalsTree);
    assert.equal(payload.goalsTree.totalMain, 10);
    assert.equal(payload.goalsTree.whole, "Whole.");
    const analytics = payload.goalsTree.main.find((m) => m.kind === "analytics");
    assert.equal(analytics.own.cards, 1);
    assert.equal(analytics.own.done, 1);
    assert.equal(analytics.own.tokens, 700);
    assert.equal("content" in analytics, false);

    // Backward compatibility preserved
    assert.ok(Array.isArray(payload.project.goals));
    assert.ok(Array.isArray(payload.stats.goals));
    assert.equal(payload.project.goals.length, 1);
    assert.equal(payload.project.goals[0].code, "goal-analytics");
    assert.equal(payload.stats.goals[0].done, 1);
  } finally {
    fs.rmSync(ws, { recursive: true, force: true });
  }
});

test("MCP read_text(kind='goals') supports on-demand page with goalKind and keeps legacy list without page", async () => {
  const ws = makeWorkspace();
  const wsNorm = ws.replace(/\\/g, "/");
  const configPath = path.join(PLUGIN_DIR, "config.json");
  const configBefore = fs.existsSync(configPath) ? fs.readFileSync(configPath) : null;
  const client = new McpClient();
  try {
    writeFile(ws, "outside.md", "# Secret\nNo leak.\n");
    writeFile(ws, "project/goals/goal-channels/GOAL.md", [
      "# Channels Goal",
      "**\u0412\u0438\u0434**: `channels`",
      "**\u041c\u0435\u0442\u043a\u0430 \u043a\u0430\u0440\u0442\u043e\u0447\u0435\u043a**: `goal-channels`",
      "",
      "## Arrival criterion",
      "- [x] Item 1",
      "",
      "## Cycles",
      "| \u041a\u0440\u0443\u0433 | \u0427\u0442\u043e \u0432\u0437\u044f\u0442\u043e | \u0421\u043e\u0441\u0442\u043e\u044f\u043d\u0438\u0435 |",
      "|---|---|---|",
      `| 1 | Work | reached ${["2026","12","10"].join("-")} |`
    ].join("\n"));

    await client.request(1, "initialize", {});

    const listRes = await client.request(2, "tools/call", {
      name: "read_text",
      arguments: { workspace: wsNorm, kind: "goals" }
    });
    const listBody = listRes.result?.structuredContent || {};
    assert.equal(listBody.kind, "goals");
    assert.equal(listBody.files?.length, 1);
    assert.equal(listBody.files[0].code, "goal-channels");

    const pageRes = await client.request(3, "tools/call", {
      name: "read_text",
      arguments: { workspace: wsNorm, kind: "goals", page: "goal-channels" }
    });
    const pageBody = pageRes.result?.structuredContent || {};
    assert.equal(pageBody.kind, "goal_page");
    assert.equal(pageBody.goalKind, "channels");
    assert.equal(pageBody.code, "goal-channels");
    assert.equal(pageBody.arrivalCriteria?.length, 1);
    assert.equal(pageBody.cycles?.length, 1);
    assert.ok(pageBody.content.includes("# Channels Goal"));

    const travRes = await client.request(4, "tools/call", {
      name: "read_text",
      arguments: { workspace: wsNorm, kind: "goals", page: "../outside.md" }
    });
    const travBody = travRes.result?.structuredContent || {};
    assert.equal(travBody.kind, "goal_page");
    assert.ok(travBody.error);
    assert.equal(travBody.content, "");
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

test("goals server sources and tests contain strict ASCII only (no raw Cyrillic)", () => {
  const files = [
    "src/server/project-data.mjs",
    "src/server/payload.mjs",
    "src/server/mcp-handlers.mjs",
    "tests/goals-data.test.mjs"
  ];
  for (const rel of files) {
    const src = fs.readFileSync(path.join(PLUGIN_DIR, rel), "utf8");
    assert.equal(/[\u0400-\u04FF]/.test(src), false, `Raw Cyrillic character found in ${rel}`);
  }
  const testSrc = fs.readFileSync(path.join(PLUGIN_DIR, "tests/goals-data.test.mjs"), "utf8");
  assert.equal(/[^\x00-\x7F]/.test(testSrc), false, "Non-ASCII character found in tests/goals-data.test.mjs");
});
