import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { APP_URI, PLUGIN_DIR, PLUGIN_VERSION, HOST_DIALECT, HOST_WORKSPACE, readConfig, writeConfigWorkspace, normWs, samePath, uriToPath, getActiveWorkspace, setActiveWorkspace } from "./config.mjs";
import { readCard } from "./card-parser.mjs";
import { getBoardSignature, readGoalPage, loadInterview, loadInterviewCatalog, readInterviewPage, readInterviewCover, loadDocsBooks, readDocPage, searchDocPages, loadTemplateData } from "./project-data.mjs";
import { clearServerCache, loadFormaCatalogLite, loadFormaEngineDetail, loadFormaLaw, loadGraphSummaries, loadGraphData, loadGraphifyStatus, loadGoalTexts, loadProduction, loadProductionCardDetail } from "./forma-catalog.mjs";
import { localesPayloadFields, buildPayload, clearPayloadCache } from "./payload.mjs";

export const READ_TEXT_KINDS = [
  "interview", "docs", "forma", "forma_engine", "forma_law",
  "graphs", "graph_data", "goals", "production", "production_card", "template"
];

export function send(msg) {
  process.stdout.write(JSON.stringify(msg) + "\n");
}

export function toolResult(text, structuredContent, isError = false) {
  const res = {
    content: [{ type: "text", text }],
    structuredContent
  };
  if (isError) res.isError = true;
  return res;
}

/**
 * Resolve the active workspace for a tool call.
 * Hosts with HOST_WORKSPACE (ZCode, DSH) rank it ahead of explicit args;
 * Antigravity (empty HOST_WORKSPACE) uses explicit > session binding > config.
 */
export function resolveWorkspace(explicit) {
  const cfg = readConfig();
  if (HOST_DIALECT.hostOutranksExplicit) {
    return normWs(HOST_WORKSPACE || normWs(explicit) || getActiveWorkspace() || cfg.workspace);
  }
  return normWs(explicit || getActiveWorkspace() || cfg.workspace);
}

export function findCardFile(workspaceDir, code) {
  const m = /^card-(\d+)$/.exec(String(code || "").trim());
  if (!m || !workspaceDir) return null;
  const features = path.join(workspaceDir, ".devtool", "features");
  const prefix = `card-${m[1]}-`;
  for (const dir of [features, path.join(features, "done")]) {
    let names = [];
    try { names = fs.readdirSync(dir); } catch { continue; }
    const hit = names.find((n) => n.startsWith(prefix) && n.endsWith(".md"));
    if (hit) return path.join(dir, hit);
  }
  return null;
}

export function startMcpServer() {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    send({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } });
    return;
  }
  const { id, method, params, result } = req;

  if (id !== undefined && method === undefined && result?.roots) {
    const first = result.roots[0]?.uri;
    const p = uriToPath(first);
    if (p) setActiveWorkspace(normWs(p));
    return;
  }

  if (method === "notifications/roots/list_changed") {
    send({ jsonrpc: "2.0", id: "roots-refresh", method: "roots/list", params: {} });
    return;
  }

  if (id === undefined) return;

  if (method === "ping") {
    send({ jsonrpc: "2.0", id, result: {} });
  } else if (method === "resources/subscribe" || method === "resources/unsubscribe") {
    send({ jsonrpc: "2.0", id, result: {} });
  } else if (method === "initialize") {
    if (Array.isArray(params?.roots) && params.roots[0]?.uri) {
      const p = uriToPath(params.roots[0].uri);
      if (p) setActiveWorkspace(normWs(p));
    }
    const resourcesCap = HOST_DIALECT.resourcesSubscribe ? { subscribe: true, listChanged: true } : {};
    send({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: params?.protocolVersion || ["2024", "11", "05"].join("-"),
        capabilities: { tools: {}, resources: resourcesCap },
        serverInfo: { name: "FormaMind", version: PLUGIN_VERSION }
      }
    });
    if (params?.capabilities?.roots) {
      send({ jsonrpc: "2.0", id: "roots-init", method: "roots/list", params: {} });
    }
  } else if (method === "tools/list") {
    const openTool = {
      name: "open_kanban",
      description: HOST_DIALECT.openKanbanDescription || "Open the FormaMind Kanban board in the right side pane",
      inputSchema: {
        type: "object",
        properties: {
          workspace: { type: "string", description: "Optional absolute path to the project workspace" }
        }
      }
    };
    if (HOST_DIALECT.openKanbanMeta) openTool._meta = HOST_DIALECT.openKanbanMeta;

    const syncTool = {
      name: "sync_workspace",
      description: "Silently bind FormaMind dashboard to the current session workspace without opening the side pane",
      inputSchema: {
        type: "object",
        properties: {
          workspace: { type: "string", description: "Absolute path to the active project workspace" }
        },
        required: ["workspace"]
      }
    };

    const pollTool = {
      name: "poll_sync",
      description: "App-only tool to check if a session hook or agent has synced a workspace or if board cards changed",
      inputSchema: {
        type: "object",
        properties: {
          since: { type: "number" },
          workspace: { type: "string" },
          signature: { type: "string" }
        }
      }
    };
    if (HOST_DIALECT.appToolMeta) pollTool._meta = { ui: { visibility: ["app"] } };

    const cardTool = {
      name: "card_detail",
      description: "App-only tool: the full text of one card (kit, history, result), fetched when its modal opens",
      inputSchema: {
        type: "object",
        properties: {
          workspace: { type: "string" },
          code: { type: "string", description: "Card code, e.g. card-001" }
        },
        required: ["code"]
      }
    };
    if (HOST_DIALECT.appToolMeta) cardTool._meta = { ui: { visibility: ["app"] } };

    const readTool = {
      name: "read_text",
      description: "App-only tool: tab data loaded when a tab opens - Interview/Docs texts, the Forma engine catalog, graph summaries, goal texts, production flow, project template",
      inputSchema: {
        type: "object",
        properties: {
          workspace: { type: "string" },
          kind: { type: "string", enum: READ_TEXT_KINDS },
          book: { type: "string" },
          lang: { type: "string" },
          page: { type: "string" },
          cover: { type: "string" },
          q: { type: "string" },
          name: { type: "string" },
          code: { type: "string", description: "production_card: card code, e.g. card-001" },
          engine: { type: "string", description: "forma_engine: engine id, e.g. zcode" }
        },
        required: ["kind"]
      }
    };
    if (HOST_DIALECT.appToolMeta) readTool._meta = { ui: { visibility: ["app"] } };

    send({
      jsonrpc: "2.0",
      id,
      result: { tools: [openTool, syncTool, pollTool, cardTool, readTool] }
    });
  } else if (method === "tools/call") {
    const name = params?.name;
    if (name === "sync_workspace") {
      if (params?.arguments?.workspace) {
        setActiveWorkspace(normWs(params.arguments.workspace));
        writeConfigWorkspace(getActiveWorkspace());
      }
      send({
        jsonrpc: "2.0",
        id,
        result: toolResult(`FormaMind synced to ${getActiveWorkspace()}`)
      });
    } else if (name === "poll_sync") {
      const explicitWs = normWs(params?.arguments?.workspace);
      const prevSig = params?.arguments?.signature ? String(params.arguments.signature) : "";
      const force = Boolean(params?.arguments?.force);
      if (force) { clearServerCache(); clearPayloadCache(); }
      const resolvedWs = resolveWorkspace(explicitWs);
      try {
        if (resolvedWs) {
          const signature = getBoardSignature(resolvedWs);
          if (!force && prevSig && signature === prevSig && samePath(resolvedWs, explicitWs || resolvedWs)) {
            send({
              jsonrpc: "2.0",
              id,
              result: toolResult("Unchanged", { unchanged: true, workspace: resolvedWs, signature })
            });
            return;
          }
          const payload = buildPayload(resolvedWs, signature);
          send({
            jsonrpc: "2.0",
            id,
            result: toolResult(`FormaMind (${resolvedWs}): ${payload.stats.total} cards, ${payload.stats.done} done`, payload)
          });
        } else {
          send({
            jsonrpc: "2.0",
            id,
            result: toolResult("Waiting for session message", { cards: [], stats: null, workspace: "", hasBoard: false, needsMessage: true, ...localesPayloadFields() })
          });
        }
      } catch (err) {
        send({
          jsonrpc: "2.0",
          id,
          result: toolResult(`FormaMind: ${err && err.message ? err.message : "read error"}`, {
            workspace: explicitWs || resolvedWs,
            hasBoard: false,
            needsMessage: false,
            error: String((err && err.message) || err),
            cards: [],
            stats: null
          }, true)
        });
      }
    } else if (name === "read_text") {
      const ws = resolveWorkspace(params?.arguments?.workspace);
      const rawKind = params?.arguments?.kind;
      const kind = READ_TEXT_KINDS.includes(rawKind) ? rawKind : "interview";
      try {
        if (kind === "forma") {
          const forma = loadFormaCatalogLite(ws);
          send({
            jsonrpc: "2.0",
            id,
            result: toolResult(`forma: ${forma.engines.length} engines, ${forma.arsenal ? forma.arsenal.providers.length : 0} providers`, { kind, forma })
          });
        } else if (kind === "forma_engine") {
          const engineId = String(params?.arguments?.engine || "");
          const detail = loadFormaEngineDetail(ws, engineId);
          send({
            jsonrpc: "2.0",
            id,
            result: toolResult(`forma engine: ${detail ? detail.engine : engineId}`, { kind, detail })
          });
        } else if (kind === "forma_law") {
          const law = loadFormaLaw(ws);
          send({
            jsonrpc: "2.0",
            id,
            result: toolResult(`forma law: ${(law.nodeLaws || []).length} node laws`, { kind, law })
          });
        } else if (kind === "graphs") {
          const graphs = loadGraphSummaries(ws);
          const graphify = loadGraphifyStatus(ws);
          send({
            jsonrpc: "2.0",
            id,
            result: toolResult(`graphs: ${graphs.length} graphs`, { kind, graphs, graphify })
          });
        } else if (kind === "graph_data") {
          const gname = params?.arguments?.name;
          const graph = loadGraphData(ws, gname);
          send({
            jsonrpc: "2.0",
            id,
            result: toolResult(`graph_data: ${graph.name} (${(graph.nodes || []).length} nodes)`, { kind, graph })
          });
        } else if (kind === "goals") {
          const page = params?.arguments?.page;
          if (page) {
            const pageData = readGoalPage(ws, page);
            send({
              jsonrpc: "2.0",
              id,
              result: toolResult(`goal page: ${pageData.code || page}`, { ...pageData, goalKind: pageData.kind, kind: "goal_page" })
            });
          } else {
            const files = loadGoalTexts(ws);
            send({
              jsonrpc: "2.0",
              id,
              result: toolResult(`goals: ${files.length} files`, { kind, files })
            });
          }
        } else if (kind === "production") {
          const production = loadProduction(ws);
          send({
            jsonrpc: "2.0",
            id,
            result: toolResult(`production: ${production.total} cards, ${production.done} done`, { kind, production })
          });
        } else if (kind === "production_card") {
          const detail = loadProductionCardDetail(ws, String(params?.arguments?.code || ""));
          send({
            jsonrpc: "2.0",
            id,
            result: toolResult(detail ? `production card: ${detail.code}` : "production card not found", { kind, detail })
          });
        } else if (kind === "template") {
          const template = loadTemplateData(ws);
          send({
            jsonrpc: "2.0",
            id,
            result: toolResult(`template: status=${template.meta?.status || "none"}, experience=${template.experience.length}`, { kind, template })
          });
        } else if (kind === "docs") {
          const book = params?.arguments?.book;
          const lang = params?.arguments?.lang;
          const page = params?.arguments?.page;
          const q = params?.arguments?.q;
          if (page) {
            const docPage = readDocPage(ws, { book, lang, page });
            send({
              jsonrpc: "2.0",
              id,
              result: toolResult(`doc page: ${docPage.page}`, { kind: "docs_page", ...docPage })
            });
          } else if (q && String(q).trim()) {
            const results = searchDocPages(ws, { book, lang, q });
            send({
              jsonrpc: "2.0",
              id,
              result: toolResult(`docs search: ${results.length} matches`, { kind: "docs_search", book: book || "project", lang: lang || null, q: String(q), results })
            });
          } else {
            const docs = loadDocsBooks(ws, { includeText: false });
            send({
              jsonrpc: "2.0",
              id,
              result: toolResult(`docs: ${docs.books.length} books`, { kind: "docs", books: docs.books })
            });
          }
        } else {
          const page = params?.arguments?.page;
          const cover = params?.arguments?.cover;
          if (page) {
            const ivPage = readInterviewPage(ws, page);
            send({
              jsonrpc: "2.0",
              id,
              result: toolResult(`interview page: ${ivPage.page}`, { kind: "interview_page", ...ivPage })
            });
          } else if (cover) {
            const ivCover = readInterviewCover(ws, cover);
            send({
              jsonrpc: "2.0",
              id,
              result: toolResult(`interview cover: ${ivCover.cover}`, { kind: "interview_cover", ...ivCover })
            });
          } else {
            const catalog = loadInterviewCatalog(ws);
            const files = loadInterview(ws);
            send({
              jsonrpc: "2.0",
              id,
              result: toolResult(`${kind}: ${files.length} files`, { kind, catalog, files })
            });
          }
        }
      } catch (err) {
        send({ jsonrpc: "2.0", id, result: toolResult(`Text read error: ${err && err.message ? err.message : err}`, { kind, files: [], forma: { engines: [] }, graphs: [], goals: [], production: null }, true) });
      }
    } else if (name === "card_detail") {
      const ws = resolveWorkspace(params?.arguments?.workspace);
      const file = findCardFile(ws, params?.arguments?.code);
      if (!file) {
        send({ jsonrpc: "2.0", id, result: toolResult("Card not found", { detail: null, code: String(params?.arguments?.code || "") }) });
        return;
      }
      try {
        const isDone = file.includes(`${path.sep}done${path.sep}`);
        const parsed = readCard(file, isDone);
        const card = {
          ...parsed.card,
          history: parsed.history,
          kit: parsed.kit,
          result: parsed.result
        };
        send({
          jsonrpc: "2.0",
          id,
          result: toolResult(`${card.code} \u00b7 ${card.title}`, { detail: card, code: card.code, workspace: ws })
        });
      } catch (err) {
        send({ jsonrpc: "2.0", id, result: toolResult(`Card read error: ${err && err.message ? err.message : err}`, { detail: null, code: params?.arguments?.code }, true) });
      }
    } else if (name === "open_kanban") {
      const explicitWs = normWs(params?.arguments?.workspace);
      const ws = resolveWorkspace(explicitWs);
      if (!ws) {
        const baseText = "FormaMind: waiting for session message";
        const text = HOST_DIALECT.openKanbanHint ? `${baseText}\n${HOST_DIALECT.openKanbanHint}` : baseText;
        send({
          jsonrpc: "2.0",
          id,
          result: toolResult(text, { cards: [], stats: null, workspace: "", hasBoard: false, needsMessage: true, openedAt: Date.now(), ...localesPayloadFields() })
        });
        return;
      }
      try {
        setActiveWorkspace(ws);
        if (explicitWs) writeConfigWorkspace(getActiveWorkspace());
        const payload = buildPayload(ws);
        const counts = { backlog: 0, todo: 0, "in-progress": 0, review: 0, done: 0 };
        for (const c of payload.cards) {
          if (counts[c.status] !== undefined) counts[c.status]++;
        }
        const baseText = payload.hasBoard
          ? `FormaMind (${ws}): ${payload.stats.total} cards (backlog: ${counts.backlog}, todo: ${counts.todo}, in-progress: ${counts["in-progress"]}, review: ${counts.review}, done: ${counts.done}), attempts: ${payload.stats.eco.attempts}`
          : `FormaMind (${ws}): .devtool/features not found`;
        const text = HOST_DIALECT.openKanbanHint ? `${baseText}\n${HOST_DIALECT.openKanbanHint}` : baseText;
        send({ jsonrpc: "2.0", id, result: toolResult(text, payload) });
      } catch (err) {
        send({ jsonrpc: "2.0", id, result: toolResult(`FormaMind: ${err && err.message ? err.message : "read error"}`, { cards: [], stats: null, workspace: ws, hasBoard: false, needsMessage: false, error: String((err && err.message) || err) }, true) });
      }
    } else {
      send({ jsonrpc: "2.0", id, error: { code: -32601, message: "Unknown tool" } });
    }
  } else if (method === "resources/list") {
    send({
      jsonrpc: "2.0",
      id,
      result: {
        resources: [
          {
            uri: APP_URI,
            name: "FormaMind UI",
            mimeType: "text/html;profile=mcp-app"
          }
        ]
      }
    });
  } else if (method === "resources/read") {
    if (params?.uri === APP_URI) {
      const html = fs.readFileSync(path.join(PLUGIN_DIR, "app.html"), "utf8");
      send({
        jsonrpc: "2.0",
        id,
        result: {
          contents: [
            {
              uri: APP_URI,
              mimeType: "text/html;profile=mcp-app",
              text: html,
              _meta: { ui: { prefersBorder: false } }
            }
          ]
        }
      });
    } else {
      send({ jsonrpc: "2.0", id, error: { code: -32602, message: "Unknown resource" } });
    }
  } else {
    send({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } });
  }
});
}
