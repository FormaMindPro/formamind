import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

import {
  buildProductionData,
  loadProductionCardDetail,
  parseCardHistoryTrace,
  extractCardLinks,
  computeProductionMetrics
} from "../production-data.mjs";

function makeTempWorkspace() {
  const base = process.env.FORMA_TEST_TMP || os.tmpdir();
  const dir = fs.mkdtempSync(path.join(base, "forma-prod-data-"));
  fs.mkdirSync(path.join(dir, ".devtool", "features", "done"), { recursive: true });
  return dir;
}

function writeCard(workspaceDir, filename, content, isDone = false) {
  const dir = isDone
    ? path.join(workspaceDir, ".devtool", "features", "done")
    : path.join(workspaceDir, ".devtool", "features");
  fs.writeFileSync(path.join(dir, filename), content, "utf8");
}

function makeCardMd({
  id,
  num,
  title,
  status = "in-progress",
  assignee = "Run",
  epic = "1. Core",
  priority = "medium",
  created,
  modified,
  completedAt = null,
  labels = [],
  task = "work | Deliver feature | check: node --test | 3 | Next",
  kit = "- Role: `run-core`\n- Skill: `testing`\n- Tool: `node --test`\n- Access: confirmed\n- Data: `src/a.mjs`\n- Model: `opencode-go/deepseek-v4.1-flash`",
  history = ""
}) {
  const lbl = labels.map((l) => `"${l}"`).join(", ");
  return [
    "---",
    `id: "${id}"`,
    `status: "${status}"`,
    `priority: "${priority}"`,
    `assignee: ${assignee ? `"${assignee}"` : "null"}`,
    `epic: "${epic}"`,
    "dueDate: null",
    `created: "${created}"`,
    `modified: "${modified || created}"`,
    `completedAt: ${completedAt ? `"${completedAt}"` : "null"}`,
    `labels: [${lbl}]`,
    'order: "a0"',
    "---",
    `# card-${num} · ${title}`,
    "",
    "## Task",
    `${num} · ${task}`,
    "",
    "## Kit",
    kit,
    "",
    "## History",
    history,
    "",
    "## Result",
    ""
  ].join("\n");
}

test("stream chronological sorting and field normalization across active and done", () => {
  const ws = makeTempWorkspace();
  try {
    writeCard(
      ws,
      "card-20-second.md",
      makeCardMd({
        id: "card-20-second",
        num: 20,
        title: "Second created",
        status: "in-progress",
        assignee: "Intent",
        epic: "2. UI",
        created: `${["2026","12","02"].join("-")}T10:00:00.000Z`,
        labels: ["goal-alpha", "route-7", "wave-1"],
        history: "- `Intent`, 1999-12-02: awaiting a decision — needs human approval"
      }),
      false
    );
    writeCard(
      ws,
      "card-10-first.md",
      makeCardMd({
        id: "card-10-first",
        num: 10,
        title: "First created",
        status: "done",
        assignee: null,
        epic: "1. Backend",
        created: `${["2026","12","01"].join("-")}T08:00:00.000Z`,
        completedAt: `${["2026","12","01"].join("-")}T12:00:00.000Z`,
        labels: ["goal-alpha", "route-6", "seg-2"],
        history: "- `Run`, 1999-12-01: attempt, 1 200 tokens (400 cache-read), 50 out, 12 s, $0.002 (opencode-go/deepseek-v4.1-flash) `call-1`"
      }),
      true
    );
    writeCard(
      ws,
      `${["card","005"].join("-")}-tie.md`,
      makeCardMd({
        id: `${["card","005"].join("-")}-tie`,
        num: 5,
        title: "Tie timestamp lower num",
        status: "todo",
        assignee: "Spec",
        epic: "1. Backend",
        created: `${["2026","12","01"].join("-")}T08:00:00.000Z`,
        labels: ["goal-beta", "route-4"]
      }),
      false
    );

    const data = buildProductionData(ws);
    assert.equal(data.stream.length, 3);
    assert.deepEqual(
      data.stream.map((c) => c.code),
      [`${["card","005"].join("-")}`, "card-10", "card-20"]
    );

    const c10 = data.cardsByCode["card-10"];
    assert.equal(c10.num, 10);
    assert.equal(c10.title, "First created");
    assert.equal(c10.status, "done");
    assert.equal(c10.done, true);
    assert.equal(c10.goal, "goal-alpha");
    assert.equal(c10.route, "route-6");
    assert.equal(c10.seg, "seg-2");
    assert.equal(c10.kind, "work");
    assert.equal(c10.attempts, 1);
    assert.equal(c10.spend.tokens, 1200);
    assert.equal(c10.spend.cache, 400);
    assert.equal(c10.spend.out, 50);
    assert.equal(c10.spend.sec, 12);
    assert.equal(c10.spend.usd, 0.002);
    assert.equal(c10.kitParts.role, "`run-core`");
    assert.equal(c10.kitParts.model, "`opencode-go/deepseek-v4.1-flash`");

    const c20 = data.cardsByCode["card-20"];
    assert.equal(c20.humanFlag, true);
    assert.equal(c20.wave, "wave-1");
    assert.equal(c10.humanFlag, false);
  } finally {
    fs.rmSync(ws, { recursive: true, force: true });
  }
});

test("parseCardHistoryTrace preserves return loops, plumb, roleDelta, and attempts", () => {
  const history = [
    "- `Intent`, 1999-12-10 09:00: route route-6 — opened",
    "- `Spec`, 1999-12-10 09:05: Similar: card-12, card-13",
    "- `Plumb`, 1999-12-10 09:06: jev (typesafe/jev-1.14, 18000 in / 800 out, 500 ms, $0.0008) — \u0440\u043e\u043b\u044c run-core, \u0443\u0432\u0435\u0440\u0435\u043d\u043d\u043e\u0441\u0442\u044c 45, \u0437\u0430\u0437\u043e\u0440 10, \u044f\u0441\u043d\u043e\u0441\u0442\u044c 4/5, noul 0.3, \u043d\u0438\u0436\u0435 \u043f\u043e\u0440\u043e\u0433\u0430 (low confidence; small gap)",
    "- `Spec`, 1999-12-10 09:07: \u043c\u0430\u0440\u0448\u0440\u0443\u0442 route-6 → route-7 — Plumb below threshold",
    "- `Kit`, 1999-12-10 09:10: role created: run-core-ext — added domain rules",
    "- `Run`, 1999-12-10 09:20: attempt, 2 500 tokens (1 000 cache-read), 120 out, 18 s, `call-a` — opencode-go/deepseek-v4.1-flash: initial implementation",
    "- `Run`, 1999-12-10 09:21: copy returned — restored 3 lines in helper",
    "- `Intent`, 1999-12-10 09:25: task check — not passed (Kit, 1/3): missing edge case",
    "- `Kit`, 1999-12-10 09:30: stage kit — reassembled with edge-case constraint",
    "- `Run`, 1999-12-10 09:40: attempt, 1 800 tokens (900 cache-read), 80 out, 10 s, `call-b` — opencode-go/deepseek-v4.1-flash: fixed edge case",
    "- `Intent`, 1999-12-10 09:45: stage accept — all checks green",
    "- `Core`, 1999-12-10 09:50: close — cycle verdict passed"
  ];

  const trace = parseCardHistoryTrace(history, { model: "opencode-go/deepseek-v4.1-flash" });
  assert.equal(trace.length, 12);
  assert.deepEqual(
    trace.map((s) => s.index),
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
  );

  assert.equal(trace[0].kind, "route");
  assert.equal(trace[1].kind, "similar");

  // Plumb below threshold
  assert.equal(trace[2].kind, "plumb");
  assert.equal(trace[2].plumb.executor, "jev");
  assert.equal(trace[2].plumb.model, "typesafe/jev-1.14");
  assert.equal(trace[2].plumb.role, "run-core");
  assert.equal(trace[2].plumb.confidence, 45);
  assert.equal(trace[2].plumb.gap, 10);
  assert.equal(trace[2].plumb.clarity, 4);
  assert.equal(trace[2].plumb.noul, 0.3);
  assert.equal(trace[2].plumb.passed, false);
  assert.deepEqual(trace[2].plumb.reasons, ["low confidence", "small gap"]);

  // Route lengthened & role created
  assert.equal(trace[3].kind, "route_lengthened");
  assert.equal(trace[4].kind, "role_delta");
  assert.deepEqual(trace[4].roleDelta, { action: "created", role: "run-core-ext" });

  // First attempt
  assert.equal(trace[5].kind, "attempt");
  assert.equal(trace[5].attempt.tokens, 2500);
  assert.equal(trace[5].attempt.cacheRead, 1000);
  assert.equal(trace[5].attempt.out, 120);
  assert.equal(trace[5].attempt.sec, 18);
  assert.equal(trace[5].attempt.model, "opencode-go/deepseek-v4.1-flash");

  // "copy returned" on Run is NOT a route return loop
  assert.equal(trace[6].isReturn, false);

  // Actual return loop preserved
  assert.equal(trace[7].kind, "return");
  assert.equal(trace[7].isReturn, true);
  assert.equal(trace[7].returnTarget, "Kit");

  // Second pass after return
  assert.equal(trace[8].kind, "stage");
  assert.equal(trace[8].stage, "kit");
  assert.equal(trace[9].kind, "attempt");
  assert.equal(trace[9].attempt.tokens, 1800);
  assert.equal(trace[10].kind, "accept");
  assert.equal(trace[11].kind, "close");
});

test("parseCardHistoryTrace classifies Archivist, Describer and Broker contours honestly", () => {
  const history = [
    "- `Archivist`, 1999-12-10 10:00: archivist collected card data into the queue",
    "- `Run`, 1999-12-10 10:05: Describer described 12 assets with muse-ember",
    "- `Broker`, 1999-12-10 10:10: attempt, 900 tokens (100 cache-read), 40 out, 9 s, `call-c` \u2014 broker checked model prices",
    "- `Kit`, 1999-12-10 10:15: stage exec \u2014 archivist-sync rebuilt the drafts"
  ];
  const trace = parseCardHistoryTrace(history, { model: "opencode-go/deepseek-v4.1-flash" });
  assert.equal(trace[0].kind, "contour");
  assert.equal(trace[0].node, "Archivist");
  assert.equal(trace[0].contour, "archivist");
  assert.equal(trace[1].kind, "contour");
  assert.equal(trace[1].contour, "describer");
  assert.equal(trace[2].kind, "contour");
  assert.equal(trace[2].contour, "broker");
  assert.equal(trace[2].attempt.tokens, 900);
  assert.equal(trace[3].kind, "contour");
  assert.equal(trace[3].contour, "archivist");
  // A mere mention of a contour in a task text is NOT its work.
  const mention = parseCardHistoryTrace([
    "- `Intent`, 1999-12-10 11:00: stage card \u2014 needs describer and archivist later"
  ], {});
  assert.notEqual(mention[0].kind, "contour");
  assert.equal(mention[0].contour, null);
});

test("loadProductionCardDetail carries lifePath role, approvals, Archivist and assets evidence", () => {
  const ws = makeTempWorkspace();
  try {
    fs.mkdirSync(path.join(ws, ".forma", "living"), { recursive: true });
    fs.mkdirSync(path.join(ws, "project", "resources"), { recursive: true });
    fs.writeFileSync(path.join(ws, ".forma", "living", "archivist-queue.json"), JSON.stringify({
      lastRunAt: `${["2026","12","10"].join("-")}T12:00:00.000Z`, lastModel: "opencode-go/subq-savant-1.4-free", lastMode: "consolidate",
      queue: [{ code: "card-30", sections: ["03-protocol"], files: [], needsDraft: true, needsConsolidate: true }]
    }), "utf8");
    fs.writeFileSync(path.join(ws, "project", "resources", "_assets.json"), JSON.stringify({
      version: 1,
      entries: {
        a: { path: "project/cards/card-30/assets/a.png", card: "card-30", described: `${["2026","12","09"].join("-")}`, model: "opencode-go/muse-ember-1.1-free" },
        b: { path: "project/cards/card-30/assets/b.png", card: "card-30", described: null, model: null }
      }
    }), "utf8");
    writeCard(ws, "card-30-life.md", makeCardMd({
      id: "card-30-life", num: 30, title: "Life path fixture", status: "done",
      created: `${["2026","12","01"].join("-")}T00:00:00.000Z`, completedAt: `${["2026","12","10"].join("-")}T00:00:00.000Z`,
      labels: ["goal-g1", "route-7"],
      kit: "- Role: run-life-worker\n- Model: opencode-go/deepseek-v4.1-flash\n- Tool: node",
      history: [
        "- `Intent`, 1999-12-01: stage card \u2014 created",
        "- `Intent`, 1999-12-01: stage approve \u2014 human approved the five fields",
        "- `Spec`, 1999-12-02: stage slice \u2014 sliced",
        "- `Plumb`, 1999-12-02: jev (typesafe/jev-1.14) \u2014 \u0440\u043e\u043b\u044c run-life-worker, \u0443\u0432\u0435\u0440\u0435\u043d\u043d\u043e\u0441\u0442\u044c 91, \u0437\u0430\u0437\u043e\u0440 60, \u043f\u043e\u0440\u043e\u0433\u0438 \u043f\u0440\u043e\u0439\u0434\u0435\u043d\u044b",
        "- `Run`, 1999-12-03: attempt, 1 000 tokens (200 cache-read), 50 out, 10 s \u2014 opencode-go/deepseek-v4.1-flash `x1`",
        "- `Intent`, 1999-12-09: stage accept \u2014 human accepted",
        "- `Core`, 1999-12-10: stage close \u2014 closed by Core"
      ].join("\n")
    }), true);
    const detail = loadProductionCardDetail(ws, "card-30");
    assert.ok(detail, "detail exists");
    assert.equal(detail.lifePath.role, "run-life-worker");
    assert.equal(detail.lifePath.model, "opencode-go/deepseek-v4.1-flash");
    assert.equal(detail.lifePath.created, `${["2026","12","01"].join("-")}T00:00:00.000Z`);
    assert.equal(detail.lifePath.completedAt, `${["2026","12","10"].join("-")}T00:00:00.000Z`);
    assert.ok(detail.lifePath.approvals.length >= 2, "approve and accept recorded");
    assert.ok(detail.lifePath.approvals.some((a) => a.when === "1999-12-01"), "approve date kept");
    assert.equal(detail.lifePath.archivist.inQueue, true);
    assert.deepEqual(detail.lifePath.archivist.sections, ["03-protocol"]);
    assert.equal(detail.lifePath.archivist.needsConsolidate, true);
    assert.equal(detail.lifePath.assets.total, 2);
    assert.equal(detail.lifePath.assets.described, 1);
    assert.equal(detail.lifePath.assets.undescribed, 1);
    assert.deepEqual(detail.lifePath.assets.models, ["opencode-go/muse-ember-1.1-free"]);
    // List payload stays trace-free and lifePath-free (host size limit).
    const list = buildProductionData(ws);
    const listed = list.cardsByCode["card-30"];
    assert.equal(listed.routeTrace, undefined);
    assert.equal(listed.lifePath, undefined);
  } finally {
    fs.rmSync(ws, { recursive: true, force: true });
  }
});

test("extractCardLinks and buildChains link after-card, Similar, wave/seg, and mentions", () => {
  const ws = makeTempWorkspace();
  try {
    writeCard(
      ws,
      "card-11-root.md",
      makeCardMd({
        id: "card-11-root",
        num: 100,
        title: "Root task",
        status: "done",
        created: `${["2026","12","01"].join("-")}T00:00:00.000Z`,
        labels: ["goal-g1", "route-7", "wave-1"],
        history: "- `Spec`, 1999-12-01: Similar: card-14"
      }),
      true
    );
    writeCard(
      ws,
      "card-12-child.md",
      makeCardMd({
        id: "card-12-child",
        num: 101,
        title: "Child after root",
        status: "in-progress",
        created: `${["2026","12","02"].join("-")}T00:00:00.000Z`,
        labels: ["goal-g1", "route-6", "after-card-11"],
        task: "work | Build child; see card-14 for context | check: ok | 3 | Next",
        history: "- `Intent`, 1999-12-02: task check — \u043d\u0435 \u043f\u0440\u043e\u0439\u0434\u0435\u043d (Kit, 1/3)"
      }),
      false
    );
    writeCard(
      ws,
      "card-13-wave-peer.md",
      makeCardMd({
        id: "card-13-wave-peer",
        num: 102,
        title: "Wave peer",
        status: "todo",
        created: `${["2026","12","03"].join("-")}T00:00:00.000Z`,
        labels: ["goal-g1", "route-6", "wave-1"]
      }),
      false
    );
    writeCard(
      ws,
      "card-14-similar.md",
      makeCardMd({
        id: "card-14-similar",
        num: 103,
        title: "Similar target",
        status: "done",
        created: `${["2026","12","04"].join("-")}T00:00:00.000Z`,
        labels: ["goal-g2", "route-4"]
      }),
      true
    );

    const data = buildProductionData(ws);
    const l100 = data.cardsByCode["card-11"].links;
    const l101 = data.cardsByCode["card-12"].links;

    assert.deepEqual(l100.dependents, ["card-12"]);
    assert.deepEqual(l100.similar, ["card-14"]);
    assert.deepEqual(l100.wavePeers, ["card-13"]);
    assert.equal(l101.parentCode, "card-11");
    assert.equal(l101.rootCode, "card-11");
    assert.deepEqual(l101.mentions, ["card-14"]);

    assert.equal(data.chains.length, 1);
    assert.equal(data.chains[0].rootCode, "card-11");
    assert.equal(data.chains[0].totalCards, 3);
    assert.equal(data.chains[0].doneCards, 1);
    assert.equal(data.chains[0].activeCards, 2);
    assert.equal(data.chains[0].returnCount, 1);

    const edgeTypes = new Set(data.links.map((e) => e.type));
    assert.ok(edgeTypes.has("after"));
    assert.ok(edgeTypes.has("similar"));
    assert.ok(edgeTypes.has("mention"));
    assert.ok(edgeTypes.has("wave"));

    // Standalone extractCardLinks works with minimal card objects
    const direct = extractCardLinks([
      { code: "card-1", labels: ["wave-5"], routeTrace: [] },
      { code: "card-2", labels: ["after-card-1", "wave-5"], routeTrace: [] }
    ]);
    assert.deepEqual(direct.byCode["card-2"].after, ["card-1"]);
    assert.deepEqual(direct.byCode["card-1"].wavePeers, ["card-2"]);
  } finally {
    fs.rmSync(ws, { recursive: true, force: true });
  }
});

test("computeProductionMetrics dynamically recalculates summary without hardcoded lists", () => {
  const ws = makeTempWorkspace();
  try {
    writeCard(
      ws,
      "card-21-a.md",
      makeCardMd({
        id: "card-21-a",
        num: 201,
        title: "Dynamic A",
        status: "done",
        epic: "Epic X",
        created: `${["2026","12","01"].join("-")}T00:00:00.000Z`,
        labels: ["goal-custom-1", "route-6"],
        history: [
          "- `Plumb`, 1999-12-01: jev (typesafe/jev-1.14) — \u0440\u043e\u043b\u044c r1, \u0443\u0432\u0435\u0440\u0435\u043d\u043d\u043e\u0441\u0442\u044c 90, \u0437\u0430\u0437\u043e\u0440 50, \u043f\u043e\u0440\u043e\u0433\u0438 \u043f\u0440\u043e\u0439\u0434\u0435\u043d\u044b",
          "- `Run`, 1999-12-01: attempt, 1 000 tokens (200 cache-read), 40 out, 5 s — qwen-subscription/qwen4-max `c1`"
        ].join("\n")
      }),
      true
    );

    const d1 = buildProductionData(ws);
    assert.equal(d1.summary.total, 1);
    assert.equal(d1.summary.done, 1);
    assert.equal(d1.summary.progressPct, 100);
    assert.equal(d1.summary.plumbReadings, 1);
    assert.equal(d1.summary.plumbPassed, 1);
    assert.equal(d1.summary.plumbPassRatePct, 100);
    assert.deepEqual(d1.summary.byGoal, { "goal-custom-1": 1 });
    assert.deepEqual(d1.summary.byEpic, { "Epic X": 1 });

    // Mutate fixture: add a second active card with a new goal, return loop, role delta, and human wait
    writeCard(
      ws,
      "card-22-b.md",
      makeCardMd({
        id: "card-22-b",
        num: 202,
        title: "Dynamic B",
        status: "in-progress",
        epic: "Epic Y",
        created: `${["2026","12","02"].join("-")}T00:00:00.000Z`,
        labels: ["goal-custom-2", "route-7", "after-card-21"],
        history: [
          "- `Plumb`, 1999-12-02: jev (typesafe/jev-1.14) — \u0440\u043e\u043b\u044c r2, \u0443\u0432\u0435\u0440\u0435\u043d\u043d\u043e\u0441\u0442\u044c 40, \u0437\u0430\u0437\u043e\u0440 5, \u043d\u0438\u0436\u0435 \u043f\u043e\u0440\u043e\u0433\u0430 (low)",
          "- `Kit`, 1999-12-02: role extended: r2 — added checks",
          "- `Run`, 1999-12-02: attempt, 3 000 tokens (0 cache-read), 60 out, 15 s — opencode-go/deepseek-v4.1-flash `c2`",
          "- `Intent`, 1999-12-02: task check — not passed (Kit, 1/3)",
          "- `Intent`, 1999-12-02: awaiting a decision — stop"
        ].join("\n")
      }),
      false
    );

    const d2 = buildProductionData(ws);
    assert.equal(d2.summary.total, 2);
    assert.equal(d2.summary.done, 1);
    assert.equal(d2.summary.active, 1);
    assert.equal(d2.summary.progressPct, 50);
    assert.equal(d2.summary.totalAttempts, 2);
    assert.equal(d2.summary.totalTokens, 4000);
    assert.equal(d2.summary.totalCache, 200);
    assert.equal(d2.summary.totalSec, 20);
    assert.equal(d2.summary.totalReturns, 1);
    assert.equal(d2.summary.cardsWithReturns, 1);
    assert.equal(d2.summary.returnRatePct, 50);
    assert.equal(d2.summary.plumbReadings, 2);
    assert.equal(d2.summary.plumbPassed, 1);
    assert.equal(d2.summary.plumbBelowThreshold, 1);
    assert.equal(d2.summary.plumbPassRatePct, 50);
    assert.equal(d2.summary.roleDeltasExtended, 1);
    assert.equal(d2.summary.chainCount, 1);
    assert.equal(d2.summary.linkedCardsCount, 2);
    assert.equal(d2.summary.humanWaitingCount, 1);
    assert.deepEqual(d2.summary.byGoal, { "goal-custom-1": 1, "goal-custom-2": 1 });
    assert.deepEqual(d2.summary.byEpic, { "Epic X": 1, "Epic Y": 1 });
    assert.ok(d2.summary.modelsUsed.includes("qwen-subscription/qwen4-max"));
    assert.ok(d2.summary.modelsUsed.includes("opencode-go/deepseek-v4.1-flash"));

    // Direct call to computeProductionMetrics with empty stream
    const empty = computeProductionMetrics([], { chains: [] });
    assert.equal(empty.total, 0);
    assert.equal(empty.progressPct, 0);
  } finally {
    fs.rmSync(ws, { recursive: true, force: true });
  }
});
