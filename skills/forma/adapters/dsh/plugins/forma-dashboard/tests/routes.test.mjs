import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));

function testTmpBase() {
  if (process.env.FORMA_TEST_TMP) {
    fs.mkdirSync(process.env.FORMA_TEST_TMP, { recursive: true });
    return process.env.FORMA_TEST_TMP;
  }
  return os.tmpdir();
}

function writeFile(ws, rel, content) {
  const abs = path.join(ws, ...rel.split("/"));
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, "utf8");
}

function makeWorkspace() {
  const ws = fs.mkdtempSync(path.join(testTmpBase(), "forma-routes-test-"));
  fs.mkdirSync(path.join(ws, ".devtool", "features", "done"), { recursive: true });

  // One open board card, in the parser's native shape.
  writeFile(ws, ".devtool/features/card-7-task.md", [
    "---",
    'id: "card-7-task"',
    'status: "todo"',
    'priority: "medium"',
    'assignee: "Run"',
    'epic: "1. Test epic"',
    "dueDate: null",
    'created: "2026-12-13T00:00:00.000Z"',
    'modified: "2026-12-13T00:00:00.000Z"',
    "completedAt: null",
    'labels: ["goal-channels", "route-7"]',
    'order: "a0"',
    "---",
    "# card-7 \u00b7 Task seven",
    "",
    "## Task",
    "7 \u00b7 work | Deliver seven | check: echo ok | 3 | Intent",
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
    "- `Run`, 2026-12-13: attempt, 1000 tokens (200 cache-read), out 100, 5 s \u2014 test:m, `id-c-7`",
    "",
    "## Result",
    "",
  ].join("\n"));

  writeFile(ws, "project/config/PROJECT.md", [
    "# Project",
    "",
    "| Key | Value |",
    "| --- | --- |",
    "| Attempts cap | 3 |",
    "| Volume per epic | 25 |",
    "",
    "## Epics",
    "",
    "| Code | Epic |",
    "| --- | --- |",
    "| 1 | 1. Test epic |",
    "",
  ].join("\n"));

  writeFile(ws, "project/goals/goal-channels/GOAL.md", [
    "# Channels goal",
    "",
    "**\u041c\u0435\u0442\u043a\u0430 \u043a\u0430\u0440\u0435\u0447\u0435\u043a**: `goal-channels`",
    "",
    "channels goal body token",
    "",
  ].join("\n"));

  writeFile(ws, "project/brief/idea.md", "# Idea\n\nbrief text token\n");
  fs.mkdirSync(path.join(ws, "project", "brief", "img"), { recursive: true });
  fs.writeFileSync(path.join(ws, "project", "brief", "img", "p.png"), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  writeFile(ws, "secret.md", "SECRETTOKEN outside the brief\n");

  writeFile(ws, "project/docs/_toc.json", JSON.stringify({ items: [{ title: "Intro", page: "intro.md" }] }));
  writeFile(ws, "project/docs/intro.md", "# Intro\n\nboard search token in the intro page\n");

  writeFile(ws, ".forma/living/graphs/board/graph.json", JSON.stringify({
    built: "2026-01-01T00:00:00.000Z",
    nodes: [
      { id: "a", label: "A", type: "card" },
      { id: "b", label: "B", type: "card" },
    ],
    edges: [{ source: "a", target: "b", relation: "link" }],
  }));

  writeFile(ws, ".forma/living/broker-index.json", JSON.stringify({
    updatedAt: "2026-01-01T00:00:00.000Z",
    highlights: { freeCount: 1 },
  }));

  return ws;
}

const BOARD_KEYS = [
  "workspace", "hasBoard", "needsMessage", "signature", "stats", "project",
  "goalsTree", "journal", "structure", "interview", "interviewCatalog",
  "docs", "cards", "roleUsage", "boardExtras", "broker", "archivist",
  "locales", "localeList", "defaultLocale", "updatedAt",
];

let ws;
let otherWs;
let prevEnv;
let registered = new Map();
let routesApi;

async function callRoute(map, routePath) {
  const entry = map.get(routePath.split("?")[0]);
  assert.ok(entry, `route registered: ${routePath}`);
  const res = await entry.resource({ url: `http://127.0.0.1${routePath}` });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

function withEnv(value, fn) {
  const prev = process.env.FORMA_WORKSPACE_ROOT;
  if (value === undefined) delete process.env.FORMA_WORKSPACE_ROOT;
  else process.env.FORMA_WORKSPACE_ROOT = value;
  try {
    return fn();
  } finally {
    if (prev === undefined) delete process.env.FORMA_WORKSPACE_ROOT;
    else process.env.FORMA_WORKSPACE_ROOT = prev;
  }
}

before(async () => {
  prevEnv = process.env.FORMA_WORKSPACE_ROOT;
  ws = makeWorkspace();
  otherWs = makeWorkspace();
  process.env.FORMA_WORKSPACE_ROOT = ws;
  routesApi = await import("../lib/routes.mjs");
  routesApi.registerRoutes({
    register(entry) {
      registered.set(entry.path, entry);
      return () => registered.delete(entry.path);
    },
  }, null);
});

after(() => {
  if (prevEnv === undefined) delete process.env.FORMA_WORKSPACE_ROOT;
  else process.env.FORMA_WORKSPACE_ROOT = prevEnv;
  for (const dir of [ws, otherWs]) {
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  }
});

test("registerRoutes registers the zcode parity routes and no dead routes", () => {
  assert.deepEqual(
    [...registered.keys()].sort(),
    Object.values(routesApi.ROUTE_PATHS).sort()
  );
  assert.equal(registered.has("/formamind/api/read"), true);
  for (const deadName of ["engine", "stats", "graphfile"]) {
    const dead = "/formamind/api/" + deadName;
    assert.equal(registered.has(dead), false, dead);
  }
});

test("/board returns the full buildPayload shape the views consume", async () => {
  const { status, body } = await callRoute(registered, "/formamind/api/board");
  assert.equal(status, 200);
  for (const key of BOARD_KEYS) {
    assert.ok(Object.prototype.hasOwnProperty.call(body, key), `board key: ${key}`);
  }
  assert.equal(body.workspace, ws.replace(/\\/g, "/"));
  assert.equal(body.hasBoard, true);
  assert.equal(body.needsMessage, false);
  assert.equal(typeof body.signature, "string");
  assert.ok(Array.isArray(body.cards));
  assert.ok(body.cards.some((c) => c.code === "card-7"));
  assert.equal(typeof body.stats, "object");
  assert.ok(body.stats.eco, "stats.eco for the economy view");
  assert.ok(Array.isArray(body.broker.rows));
  assert.ok(body.broker.index && typeof body.broker.index === "object");
  assert.ok(Array.isArray(body.docs.books));
  assert.ok(Array.isArray(body.interview));
});

test("/dashboard is the board payload builder (same signature and cards)", async () => {
  const board = await callRoute(registered, "/formamind/api/board");
  const dash = await callRoute(registered, "/formamind/api/dashboard");
  assert.equal(dash.status, 200);
  assert.equal(dash.body.signature, board.body.signature);
  assert.deepEqual(dash.body.cards.map((c) => c.code), board.body.cards.map((c) => c.code));
});

test("/economy returns the economy slice of the board payload", async () => {
  const { status, body } = await callRoute(registered, "/formamind/api/economy");
  assert.equal(status, 200);
  for (const key of ["workspace", "hasBoard", "signature", "updatedAt", "stats", "cards", "broker", "project"]) {
    assert.ok(Object.prototype.hasOwnProperty.call(body, key), `economy key: ${key}`);
  }
  assert.ok(body.stats.eco);
  assert.ok(Array.isArray(body.cards));
  assert.ok(Array.isArray(body.broker.rows));
});

test("/card returns the MCP card_detail shape, missing card included", async () => {
  const hit = await callRoute(registered, "/formamind/api/card?code=card-7");
  assert.equal(hit.status, 200);
  assert.equal(hit.body.code, "card-7");
  assert.equal(hit.body.workspace, ws.replace(/\\/g, "/"));
  assert.ok(hit.body.detail);
  assert.equal(hit.body.detail.code, "card-7");
  assert.ok("history" in hit.body.detail);
  assert.ok("kit" in hit.body.detail);
  assert.ok("result" in hit.body.detail);

  const miss = await callRoute(registered, "/formamind/api/card?code=card-999");
  assert.equal(miss.status, 200);
  assert.deepEqual(miss.body, { detail: null, code: "card-999" });
});

test("/graphs lists summaries and /graphs?name= returns graph data", async () => {
  const list = await callRoute(registered, "/formamind/api/graphs");
  assert.equal(list.body.kind, "graphs");
  assert.ok(Array.isArray(list.body.graphs));
  assert.ok(list.body.graphs.some((g) => g.name === "board"));

  const data = await callRoute(registered, "/formamind/api/graphs?name=board");
  assert.equal(data.body.kind, "graph_data");
  assert.equal(data.body.graph.name, "board");
  assert.equal(data.body.graph.nodes.length, 2);
});

test("/docs, /docs/search and /doc mirror the MCP docs payloads", async () => {
  const list = await callRoute(registered, "/formamind/api/docs?book=project");
  assert.equal(list.body.kind, "docs");
  assert.ok(Array.isArray(list.body.books));
  assert.ok(list.body.books.some((b) => b.id === "project"));

  const search = await callRoute(registered, "/formamind/api/docs/search?book=project&q=board%20search%20token");
  assert.equal(search.body.kind, "docs_search");
  assert.equal(search.body.q, "board search token");
  assert.ok(search.body.results.some((r) => r.page === "intro.md"));

  const page = await callRoute(registered, "/formamind/api/doc?book=project&page=intro.md");
  assert.equal(page.body.kind, "docs_page");
  assert.equal(page.body.page, "intro.md");
  assert.match(page.body.text, /board search token/);
});

test("/read covers every MCP read_text kind with the MCP payload shape", async () => {
  const read = (qs) => callRoute(registered, `/formamind/api/read?${qs}`);

  const forma = await read("kind=forma");
  assert.equal(forma.body.kind, "forma");
  assert.ok(Array.isArray(forma.body.forma.engines));

  const engine = await read("kind=forma_engine&engine=dsh");
  assert.equal(engine.body.kind, "forma_engine");
  assert.ok("detail" in engine.body);

  const law = await read("kind=forma_law");
  assert.equal(law.body.kind, "forma_law");
  assert.ok("law" in law.body);

  const goals = await read("kind=goals");
  assert.equal(goals.body.kind, "goals");
  assert.ok(goals.body.files.some((f) => f.name.includes("goal-channels")));

  const goalPage = await read("kind=goals&page=goal-channels");
  assert.equal(goalPage.body.kind, "goal_page");
  assert.match(goalPage.body.content, /channels goal body token/);

  const production = await read("kind=production");
  assert.equal(production.body.kind, "production");
  assert.ok(production.body.production.total >= 1);

  const prodCard = await read("kind=production_card&code=card-7");
  assert.equal(prodCard.body.kind, "production_card");
  assert.ok(prodCard.body.detail);
  assert.equal(prodCard.body.detail.code, "card-7");

  const template = await read("kind=template");
  assert.equal(template.body.kind, "template");
  assert.ok(Array.isArray(template.body.template.experience));

  const graphs = await read("kind=graphs");
  assert.equal(graphs.body.kind, "graphs");
  assert.ok(graphs.body.graphs.some((g) => g.name === "board"));

  const graphData = await read("kind=graph_data&name=board");
  assert.equal(graphData.body.kind, "graph_data");
  assert.equal(graphData.body.graph.name, "board");

  const docPage = await read("kind=docs&page=intro.md&book=project");
  assert.equal(docPage.body.kind, "docs_page");
  assert.match(docPage.body.text, /board search token/);

  const unknown = await read("kind=nope");
  assert.equal(unknown.body.kind, "interview");
  assert.ok(unknown.body.files.some((f) => f.name.endsWith("idea.md")));
});

test("/read interview list, page and cover; traversal outside the brief is blocked", async () => {
  const list = await callRoute(registered, "/formamind/api/read?kind=interview");
  assert.equal(list.body.kind, "interview");
  assert.ok(list.body.files.some((f) => f.name.endsWith("project/brief/idea.md")));
  assert.match(list.body.files.find((f) => f.name.endsWith("idea.md")).content, /brief text token/);
  assert.ok(list.body.catalog && typeof list.body.catalog === "object");

  const page = await callRoute(registered, "/formamind/api/read?kind=interview&page=idea.md");
  assert.equal(page.body.kind, "interview_page");
  assert.match(page.body.text || page.body.content, /brief text token/);

  const cover = await callRoute(registered, "/formamind/api/read?kind=interview&cover=img%2Fp.png");
  assert.equal(cover.body.kind, "interview_cover");
  assert.match(cover.body.dataUrl, /^data:image\/png;base64,/);

  const traversal = await callRoute(
    registered,
    `/formamind/api/read?kind=interview&page=${encodeURIComponent("../secret.md")}`
  );
  assert.equal(traversal.body.kind, "interview_page");
  assert.equal(traversal.body.content, "");
  assert.ok(traversal.body.error);
  assert.doesNotMatch(JSON.stringify(traversal.body), /SECRETTOKEN/);
});

test("workspace resolution: env wins over ?workspace=, explicit and configured root fill in below", async () => {
  const other = otherWs.replace(/\\/g, "/");
  // Env set: the host workspace wins even when the request names another.
  await withEnv(ws, async () => {
    const { body } = await callRoute(registered, `/formamind/api/board?workspace=${encodeURIComponent(otherWs)}`);
    assert.equal(body.workspace, ws.replace(/\\/g, "/"));
  });
  // Env cleared: the explicit ?workspace= argument decides.
  await withEnv("", async () => {
    const { body } = await callRoute(registered, `/formamind/api/board?workspace=${encodeURIComponent(otherWs)}`);
    assert.equal(body.workspace, other);
  });
  // Env cleared, no argument: the configured root (createRoutes projectRoot).
  await withEnv("", async () => {
    const local = new Map();
    routesApi.registerRoutes({
      register(entry) { local.set(entry.path, entry); return () => local.delete(entry.path); },
    }, ws);
    const { body } = await callRoute(local, "/formamind/api/board");
    assert.equal(body.workspace, ws.replace(/\\/g, "/"));
  });
});
