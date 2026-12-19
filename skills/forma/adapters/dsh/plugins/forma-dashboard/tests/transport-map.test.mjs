import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const UI_DIR = path.resolve(HERE, "..", "..", "..", "..", "..", "core", "dashboard-app", "src", "ui");

function loadTransport() {
  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    setInterval() { return 1; },
    clearInterval() {}
  };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(UI_DIR, "transport-dsh.js"), "utf8"), sandbox, { filename: "transport-dsh.js" });
  return vm.runInContext("FormaMindTransport", sandbox);
}

test("tool-to-endpoint map covers the DSH route contract and rejects unknown calls", () => {
  const api = loadTransport();
  const map = (name, args) => api.endpointForToolCall(name, args);

  assert.equal(map("open_kanban", {}), "/formamind/api/board");
  assert.equal(map("poll_sync", { since: "x" }), "/formamind/api/board");
  assert.equal(map("card_detail", { code: "card-599" }), "/formamind/api/card?code=card-599");
  assert.equal(map("card_detail", {}), null);

  assert.equal(
    map("read_text", { kind: "docs", book: "project", lang: "ru", q: "board" }),
    "/formamind/api/docs/search?book=project&lang=ru&q=board"
  );
  assert.equal(
    map("read_text", { kind: "docs", book: "project", lang: "en", page: "idea.md" }),
    "/formamind/api/doc?book=project&lang=en&page=idea.md"
  );
  assert.equal(
    map("read_text", { kind: "docs", book: "project", lang: "en" }),
    "/formamind/api/docs?book=project&lang=en"
  );
  assert.equal(map("read_text", { kind: "graphs", name: "deps" }), "/formamind/api/graphs?name=deps");
  assert.equal(map("read_text", { kind: "graphs" }), "/formamind/api/graphs");
  assert.equal(map("read_text", { kind: "graph_data", name: "deps" }), "/formamind/api/graphs?name=deps");
  assert.equal(map("read_text", { kind: "graph_data" }), null);

  assert.equal(
    map("read_text", { kind: "goals", page: "goal-channels" }),
    "/formamind/api/read?kind=goals&page=goal-channels"
  );
  assert.equal(map("read_text", { kind: "goals" }), "/formamind/api/read?kind=goals");
  assert.equal(
    map("read_text", { kind: "interview", page: "idea.md" }),
    "/formamind/api/read?kind=interview&page=idea.md"
  );
  assert.equal(
    map("read_text", { kind: "interview", cover: "img/p.png" }),
    "/formamind/api/read?kind=interview&cover=img%2Fp.png"
  );
  assert.equal(map("read_text", { kind: "interview" }), "/formamind/api/read?kind=interview");
  assert.equal(map("read_text", { kind: "forma" }), "/formamind/api/read?kind=forma");
  assert.equal(
    map("read_text", { kind: "forma_engine", engine: "dsh" }),
    "/formamind/api/read?kind=forma_engine&engine=dsh"
  );
  assert.equal(map("read_text", { kind: "forma_law" }), "/formamind/api/read?kind=forma_law");
  assert.equal(map("read_text", { kind: "production" }), "/formamind/api/read?kind=production");
  assert.equal(
    map("read_text", { kind: "production_card", code: "card-7" }),
    "/formamind/api/read?kind=production_card&code=card-7"
  );
  assert.equal(map("read_text", { kind: "template" }), "/formamind/api/read?kind=template");
  assert.equal(map("read_text", { kind: "nope" }), null);
  assert.equal(map("unknown_tool", {}), null);
});
