// FormaMind host routes: read-only JSON endpoints served by the DeepSeek
// Harness web server. Every builder is the copied MCP server data module
// (src/server/*.mjs) - the same code the stdio MCP server uses - so the
// panel payloads and the MCP tool results cannot drift apart. Nothing here
// reads the legacy .forma/dashboard/data readers.
//
// Response shape: the payload itself, with no envelope. The panel client
// (src/ui/core.js) hands the parsed body straight to its payload dispatcher,
// which consumes the board payload keys and the read-kind `kind` field
// exactly as the MCP structuredContent used to arrive.

import path from 'node:path'

import { buildPayload } from '../src/server/payload.mjs'
import { HOST_WORKSPACE, readConfig, normWs, getActiveWorkspace } from '../src/server/config.mjs'
import { findCardFile } from '../src/server/mcp-handlers.mjs'
import { readCard } from '../src/server/card-parser.mjs'
import {
  loadDocsBooks,
  readDocPage,
  searchDocPages,
  loadInterview,
  loadInterviewCatalog,
  readInterviewPage,
  readInterviewCover,
  loadTemplateData,
  readGoalPage,
} from '../src/server/project-data.mjs'
import {
  loadFormaCatalogLite,
  loadFormaEngineDetail,
  loadFormaLaw,
  loadGraphSummaries,
  loadGraphifyStatus,
  loadGraphData,
  loadGoalTexts,
  loadProduction,
  loadProductionCardDetail,
} from '../src/server/forma-catalog.mjs'

const ROUTE_PATHS = {
  board: '/formamind/api/board',
  card: '/formamind/api/card',
  graphs: '/formamind/api/graphs',
  economy: '/formamind/api/economy',
  dashboard: '/formamind/api/dashboard',
  docs: '/formamind/api/docs',
  docsSearch: '/formamind/api/docs/search',
  doc: '/formamind/api/doc',
  read: '/formamind/api/read',
}

const READ_KINDS = [
  'interview', 'docs', 'forma', 'forma_engine', 'forma_law',
  'graphs', 'graph_data', 'goals', 'production', 'production_card', 'template',
]

function errorMessage(error) {
  if (error instanceof Error && error.message) return error.message
  return String(error || 'unknown error')
}

function jsonResponse(payload, status) {
  return new Response(JSON.stringify(payload), {
    status: status || 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  })
}

function queryOf(request) {
  const raw = request && typeof request.url === 'string' ? request.url : ''
  try {
    return new URL(raw, 'http://127.0.0.1').searchParams
  } catch {
    return new URLSearchParams()
  }
}

// Workspace resolution mirrors the MCP server precedence exactly
// (mcp-handlers.resolveWorkspace): FORMA_WORKSPACE_ROOT outranks the
// explicit ?workspace= argument / configured root, which outranks the
// session binding, which outranks the synced workspace in
// FORMA_PLUGIN_DATA/config.json. The env value is read per request rather
// than only at import: these routes live in the long-lived host process,
// and an explicitly empty env (host/tests cleared it) must fall through to
// the explicit argument instead of sticking to whatever cwd the import
// captured. When the env is unset, HOST_WORKSPACE (config.mjs: env, else
// process.cwd()) supplies the same top of the chain the MCP server sees.
function workspaceOf(request, fallbackRoot) {
  const fromEnv = process.env.FORMA_WORKSPACE_ROOT
  if (fromEnv !== undefined) {
    const envWs = normWs(fromEnv)
    if (envWs) return envWs
  } else if (HOST_WORKSPACE) {
    return normWs(HOST_WORKSPACE)
  }
  const explicit = normWs(queryOf(request).get('workspace') || fallbackRoot || '')
  return normWs(explicit || getActiveWorkspace() || readConfig().workspace)
}

function param(request, name) {
  const value = queryOf(request).get(name)
  return value === null || value === '' ? undefined : value
}

// The economy slice: the economy view and its tests consume the board
// payload's stats / cards / broker / project keys, so /economy returns
// exactly that slice of the same buildPayload result (no second builder).
function buildEconomyData(workspaceDir) {
  const payload = buildPayload(workspaceDir)
  return {
    workspace: payload.workspace,
    hasBoard: payload.hasBoard,
    signature: payload.signature,
    updatedAt: payload.updatedAt,
    stats: payload.stats,
    cards: payload.cards,
    broker: payload.broker,
    project: payload.project,
  }
}

// Mirrors the MCP read_text handler (mcp-handlers.mjs) field for field,
// calling the same builders and returning the same structured payloads.
// `params` carries query-string values: kind, page, cover, book, lang, q,
// name, engine, code.
export function buildReadTextPayload(workspaceDir, params) {
  const p = params || {}
  const rawKind = p.kind
  const kind = READ_KINDS.includes(rawKind) ? rawKind : 'interview'
  const page = p.page || undefined
  const cover = p.cover || undefined

  if (kind === 'forma') {
    return { kind, forma: loadFormaCatalogLite(workspaceDir) }
  }
  if (kind === 'forma_engine') {
    return { kind, detail: loadFormaEngineDetail(workspaceDir, String(p.engine || '')) }
  }
  if (kind === 'forma_law') {
    return { kind, law: loadFormaLaw(workspaceDir) }
  }
  if (kind === 'graphs') {
    return {
      kind,
      graphs: loadGraphSummaries(workspaceDir),
      graphify: loadGraphifyStatus(workspaceDir),
    }
  }
  if (kind === 'graph_data') {
    return { kind, graph: loadGraphData(workspaceDir, p.name) }
  }
  if (kind === 'goals') {
    if (page) {
      const pageData = readGoalPage(workspaceDir, page)
      return { ...pageData, goalKind: pageData.kind, kind: 'goal_page' }
    }
    return { kind, files: loadGoalTexts(workspaceDir) }
  }
  if (kind === 'production') {
    return { kind, production: loadProduction(workspaceDir) }
  }
  if (kind === 'production_card') {
    return { kind, detail: loadProductionCardDetail(workspaceDir, String(p.code || '')) }
  }
  if (kind === 'template') {
    return { kind, template: loadTemplateData(workspaceDir) }
  }
  if (kind === 'docs') {
    const book = p.book || undefined
    const lang = p.lang || undefined
    const q = p.q || undefined
    if (page) {
      return { kind: 'docs_page', ...readDocPage(workspaceDir, { book, lang, page }) }
    }
    if (q && String(q).trim()) {
      return {
        kind: 'docs_search',
        book: book || 'project',
        lang: lang || null,
        q: String(q),
        results: searchDocPages(workspaceDir, { book, lang, q }),
      }
    }
    return { kind: 'docs', books: loadDocsBooks(workspaceDir, { includeText: false }).books }
  }
  // interview (the MCP default branch, unknown kinds land here too)
  if (page) {
    return { kind: 'interview_page', ...readInterviewPage(workspaceDir, page) }
  }
  if (cover) {
    return { kind: 'interview_cover', ...readInterviewCover(workspaceDir, cover) }
  }
  return {
    kind,
    catalog: loadInterviewCatalog(workspaceDir),
    files: loadInterview(workspaceDir),
  }
}

function readParamsFrom(request) {
  return {
    kind: param(request, 'kind'),
    page: param(request, 'page'),
    cover: param(request, 'cover'),
    book: param(request, 'book'),
    lang: param(request, 'lang'),
    q: param(request, 'q'),
    name: param(request, 'name'),
    engine: param(request, 'engine'),
    code: param(request, 'code'),
  }
}

// Mirrors the MCP card_detail handler: a missing card is a payload
// ({detail: null}), not an HTTP error.
function buildCardData(workspaceDir, request) {
  const code = param(request, 'code') || ''
  const file = findCardFile(workspaceDir, code)
  if (!file) return { detail: null, code }
  const isDone = file.includes(`${path.sep}done${path.sep}`)
  const parsed = readCard(file, isDone)
  const card = {
    ...parsed.card,
    history: parsed.history,
    kit: parsed.kit,
    result: parsed.result,
  }
  return { detail: card, code: card.code, workspace: workspaceDir }
}

function route(routePath, build) {
  return {
    kind: 'exact',
    path: routePath,
    resource: async (request) => {
      try {
        return jsonResponse(build(request), 200)
      } catch (error) {
        const status = error && Number.isInteger(error.status) ? error.status : 500
        return jsonResponse({ error: errorMessage(error) }, status)
      }
    },
  }
}

/** Create the exact routes for one workspace resolution chain. `projectRoot`
 * is the configured explicit workspace (package Config `projectRoot`), used
 * below the host env and below a per-request ?workspace=, exactly where
 * mcp-handlers.resolveWorkspace puts an explicit argument. */
export function createRoutes(projectRoot) {
  const ws = (request) => workspaceOf(request, projectRoot || undefined)
  return [
    route(ROUTE_PATHS.board, (request) => buildPayload(ws(request))),
    route(ROUTE_PATHS.card, (request) => buildCardData(ws(request), request)),
    route(ROUTE_PATHS.graphs, (request) => {
      const workspaceDir = ws(request)
      const name = param(request, 'name')
      if (name) return { kind: 'graph_data', graph: loadGraphData(workspaceDir, name) }
      return {
        kind: 'graphs',
        graphs: loadGraphSummaries(workspaceDir),
        graphify: loadGraphifyStatus(workspaceDir),
      }
    }),
    route(ROUTE_PATHS.economy, (request) => buildEconomyData(ws(request))),
    // The dashboard tab renders from the board payload (lastData), so
    // /dashboard is the same buildPayload result as /board - one builder,
    // one shape, no second contract to keep in sync.
    route(ROUTE_PATHS.dashboard, (request) => buildPayload(ws(request))),
    route(ROUTE_PATHS.docs, (request) => ({
      kind: 'docs',
      books: loadDocsBooks(ws(request), { includeText: false }).books,
    })),
    route(ROUTE_PATHS.docsSearch, (request) => {
      const book = param(request, 'book')
      const lang = param(request, 'lang')
      const q = param(request, 'q') || ''
      return {
        kind: 'docs_search',
        book: book || 'project',
        lang: lang || null,
        q: String(q),
        results: searchDocPages(ws(request), { book, lang, q }),
      }
    }),
    route(ROUTE_PATHS.doc, (request) => ({
      kind: 'docs_page',
      ...readDocPage(ws(request), {
        book: param(request, 'book'),
        lang: param(request, 'lang'),
        page: param(request, 'page'),
      }),
    })),
    route(ROUTE_PATHS.read, (request) => buildReadTextPayload(ws(request), readParamsFrom(request))),
  ]
}

/** Register the routes on a web server; returns one disposer for all of them. */
export function registerRoutes(webServer, projectRoot) {
  if (!webServer || typeof webServer.register !== 'function') {
    throw new Error('webServer.register is not available')
  }
  const disposers = createRoutes(projectRoot).map((entry) => webServer.register(entry))
  return () => {
    for (const dispose of disposers) {
      if (typeof dispose === 'function') dispose()
    }
  }
}

export { ROUTE_PATHS }
