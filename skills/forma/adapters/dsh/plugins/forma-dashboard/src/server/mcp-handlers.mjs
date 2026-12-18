import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { APP_URI, PLUGIN_DIR, HOST_WORKSPACE, readConfig, writeConfigWorkspace, normWs, samePath, uriToPath, getActiveWorkspace, setActiveWorkspace } from "./config.mjs";
import { readCard } from "./card-parser.mjs";
import { getBoardSignature, readGoalPage, loadInterview, loadInterviewCatalog, readInterviewPage, readInterviewCover, loadDocsBooks, readDocPage, searchDocPages, loadTemplateData } from "./project-data.mjs";
import { clearServerCache, loadFormaCatalogLite, loadFormaEngineDetail, loadFormaLaw, loadGraphSummaries, loadGraphData, loadGraphifyStatus, loadGoalTexts, loadProduction, loadProductionCardDetail } from "./forma-catalog.mjs";
import { localesPayloadFields, buildPayload, clearPayloadCache } from "./payload.mjs";

export function send(msg) {
  process.stdout.write(JSON.stringify(msg) + "\n");
}


export function toolResult(text, structuredContent) {
  return {
    content: [{ type: "text", text }],
    structuredContent
  };
}

// DeepSeek Harness has no host API that opens a client tab from a model tool
// call, so open_kanban cannot open the panel. It still returns the board data
// and says plainly where the user opens the panel.
const OPEN_KANBAN_HINT = "The FormaMind panel does not auto-open in this host. Open the FormaMind tab in the DSH sidebar to view it.";

/**
 * The workspace a tool call works on. The host launches this server with cwd
 * set to the session's project and exposes it as HOST_WORKSPACE, so the panel
 * knows its project immediately - no session announcement needed.
 * Precedence: host workspace (FORMA_WORKSPACE_ROOT) > explicit argument >
 * session binding (roots/sync_workspace) > hook-written config.
 * sync_workspace records only the session binding; it never outranks the host.
 */
export function resolveWorkspace(explicit) {
  const cfg = readConfig();
  const ws = normWs(HOST_WORKSPACE || normWs(explicit) || getActiveWorkspace() || cfg.workspace);
  return ws;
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
    return;
  }
  const { id, method, params, result } = req;

  // Handle responses from host (e.g., roots/list)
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

  if (id === undefined) return; // other notifications

  if (method === "initialize") {
    if (Array.isArray(params?.roots) && params.roots[0]?.uri) {
      const p = uriToPath(params.roots[0].uri);
      if (p) setActiveWorkspace(normWs(p));
    }
    send({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: params?.protocolVersion || "2024-11-05",
        capabilities: { tools: {}, resources: { subscribe: true, listChanged: true } },
        serverInfo: { name: "FormaMind", version: "0.2.7-dev" }
      }
    });
    if (params?.capabilities?.roots) {
      send({ jsonrpc: "2.0", id: "roots-init", method: "roots/list", params: {} });
    }
  } else if (method === "tools/list") {
    send({
      jsonrpc: "2.0",
      id,
      result: {
        tools: [
          {
            name: "open_kanban",
            description: "Return the FormaMind Kanban board data and a hint to open the FormaMind tab in the DSH sidebar (the panel does not auto-open in this host)",
            inputSchema: {
              type: "object",
              properties: {
                workspace: { type: "string", description: "Optional absolute path to the project workspace" }
              }
            }
          },
          {
            name: "sync_workspace",
            description: "Silently bind FormaMind dashboard to the current session workspace without opening the side pane",
            inputSchema: {
              type: "object",
              properties: {
                workspace: { type: "string", description: "Absolute path to the active project workspace" }
              },
              required: ["workspace"]
            }
          },
          {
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
          },
          {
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
          },
          {
            name: "read_text",
            description: "App-only tool: tab data loaded when a tab opens - Interview/Docs texts, the Forma engine catalog, graph summaries, goal texts, production flow, project template",
            inputSchema: {
              type: "object",
              properties: {
                workspace: { type: "string" },
                kind: { type: "string", enum: ["interview", "docs", "forma", "forma_engine", "forma_law", "graphs", "graph_data", "goals", "production", "production_card", "template"] },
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
          }
        ]
      }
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
      // Host workspace wins: the panel belongs to the session that launched
      // this server. explicit/hook config only apply when the host gave none.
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
          })
        });
      }
    } else if (name === "read_text") {
      const ws = resolveWorkspace(params?.arguments?.workspace);
      const rawKind = params?.arguments?.kind;
      const kind = ["interview", "docs", "forma", "forma_engine", "forma_law", "graphs", "graph_data", "goals", "production", "production_card", "template"].includes(rawKind) ? rawKind : "interview";
      try {
        if (kind === "forma") {
          // Lite catalog: engine stubs only (no runRoles / law bodies). The UI
          // loads one engine's detail and the law on demand (forma_engine /
          // forma_law), keeping this response far below the host size limit.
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
          // One card WITH its routeTrace (list payload is trace-free).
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
        send({ jsonrpc: "2.0", id, result: toolResult(`Text read error: ${err && err.message ? err.message : err}`, { kind, files: [], forma: { engines: [] }, graphs: [], goals: [], production: null }) });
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
          result: toolResult(`${card.code} · ${card.title}`, { detail: card, code: card.code, workspace: ws })
        });
      } catch (err) {
        send({ jsonrpc: "2.0", id, result: toolResult(`Card read error: ${err && err.message ? err.message : err}`, { detail: null, code: params?.arguments?.code }) });
      }
    } else if (name === "open_kanban") {
      const explicitWs = normWs(params?.arguments?.workspace);
      const ws = resolveWorkspace(explicitWs);
      if (!ws) {
        send({
          jsonrpc: "2.0",
          id,
          result: toolResult(`FormaMind: waiting for session message. ${OPEN_KANBAN_HINT}`, { cards: [], stats: null, workspace: "", hasBoard: false, needsMessage: true, openedAt: Date.now(), ...localesPayloadFields() })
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
        const text = payload.hasBoard
          ? `FormaMind (${ws}): ${payload.stats.total} cards (backlog: ${counts.backlog}, todo: ${counts.todo}, in-progress: ${counts["in-progress"]}, review: ${counts.review}, done: ${counts.done}), attempts: ${payload.stats.eco.attempts}`
          : `FormaMind (${ws}): .devtool/features not found`;
        send({ jsonrpc: "2.0", id, result: toolResult(`${text} ${OPEN_KANBAN_HINT}`, payload) });
      } catch (err) {
        send({ jsonrpc: "2.0", id, result: toolResult(`FormaMind: ${err && err.message ? err.message : "read error"}. ${OPEN_KANBAN_HINT}`, { cards: [], stats: null, workspace: ws, hasBoard: false, needsMessage: false, error: String((err && err.message) || err) }) });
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
  } else if (method === "resources/subscribe" || method === "resources/unsubscribe") {
    // Subscription accepted: the host forwards board changes as
    // notifications/resources/updated; the UI refetches via poll_sync then.
    send({
      jsonrpc: "2.0",
      id,
      result: {}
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
              text: html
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
