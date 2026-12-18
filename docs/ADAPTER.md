# Engine Adapter Authoring Playbook

Step-by-step engineering playbook for building a brand-new FormaMind protocol engine adapter inside a fresh, standalone session. This guide is self-contained: another AI agent can follow it from host reconnaissance through green verification gates without carrying over unverified assumptions and without editing the shared core. Appendix A provides a concrete blueprint and copy-paste session starter prompt for **OpenCode Harness** (`.opencode/`).

For protocol developers and adapter authors; not installed into projects. Paths like `.forma/...` and `.<engine>/...` refer to an installed project layout; paths like `skills/forma/...` and `native/forma-core/...` refer to the protocol repository.

---

## Architecture Families & Core / Adapter Boundary

Two adapter families ship in the box:

- **Hook-driven CLI/IDE adapter** (`.claude/`, `.agents/`, `.zcode/`): intercepts lifecycle events (`PreToolUse`, `PostToolUse`, `PreInvocation` / `UserPromptSubmit`, `PostInvocation` / `Stop`, `SessionStart`) via external commands communicating JSON over stdin/stdout.
- **Host-native plugin-bundle adapter** (`.dsh/`): no file hooks; a host plugin bundle delivers rules, intercepts tool calls, and appends the call ledger while nodes execute as native subagents.

| Core — shared, never edited per engine | Adapter — owned by each engine (`<engine>`) |
| --- | --- |
| `AGENTS.md` (§§1–7 of the law) | `.<engine>/rules/<engine>-8.md` (§8 host facts only) |
| `.forma/engines.json` (zone registry) | `.<engine>/forma-adapter.cjs` (core & dashboard contract) |
| `.forma/rules/guard-delete.cjs`, `protected-paths.json`, `guard-matrix.json` | `.<engine>/hooks/` (`forma-hook.cjs` multiplexer + thin wrappers) or host bundle |
| `.forma/bin/forma-core` (optional native Rust binary) | `.<engine>/agents/` (5 nodes, 6 helpers, `on-demand/`, `run/*.md`) |
| `.forma/scripts/*.cjs` (14 shared runtime scripts) | `.<engine>/scripts/` (`gen-roles.cjs`, spend readers) |
| `.forma/board/*.cjs`, `.forma/plumb/plumb-run.cjs`, `.forma/i18n/` | `.<engine>/tests/test-<engine>-adapter.cjs` and `.<engine>/verify-profile.cjs` |
| `.forma/dashboard/` (single economy math & UI) | `.<engine>/.ledger/calls.jsonl`, `.<engine>/.state/` (runtime state) |
| `.forma/skills/` (shared core skills) | `.<engine>/skills/` (only when the host requires a zone copy) |

**Hard invariants throughout the build:**

- **Zone boundary:** an adapter owns only `.<engine>/` and (through board scripts) `.devtool/features/`. Core registry files (`.forma/engines.json`, `.forma/rules/guard-matrix.json`, `.forma/install-manifest.json`, `.forma/protocol/bin/forma.cjs`) are edited only in dedicated protocol tasks.
- **Prohibition 15 (credentials):** zero secret/token values in adapter files, logs, cards, or prompts; variable names and status only.
- **Prohibition 16 (clean zone):** zero project traces in protocol or adapter files (no product names, no live `card-NNN` codes outside reserved doc placeholders `card-001`..`card-009`/`card-099`, no real `YYYY-MM-DD` dates, no personal emails/domains, no commit hashes). Only RFC 2606/6761 domains (`example.com`, `example.org`, `example.net`, `example.invalid`) are allowed as placeholders.
- **Prohibition 19 (ASCII executable code):** all `.cjs`, `.js`, `.mjs`, `.sh`, `.ps1`, `.rs` files must be strictly ASCII; non-ASCII JS string literals use `\u` escapes.

---

## Phase 0 — Host Recon (`R1–R6`)

Every claim about a new host must be verified by a **live probe** in the installed environment — never assumed by analogy with Claude Code or another adapter. Record the exact command, raw output, and outcome for `R1–R6` before writing §8 or adapter code.

| ID | What to verify | Probe method | Evidence of "yes" | Fallback / common trap |
| --- | --- | --- | --- | --- |
| `R1` | Root rules reading (`AGENTS.md`) | Start a minimal session with a unique marker inside `AGENTS.md` and no wrapper files (`CLAUDE.md`, `GEMINI.md`, etc.). Check byte budget and `@path` expansion. | Model quotes the `AGENTS.md` marker on turn 1 without any import inside §8. | Wrapper files shadow native `AGENTS.md` reading and create a duplicate — never ship one. If the host does not read `AGENTS.md` natively, inject via hook/plugin or declare discipline honestly. |
| `R2` | Hook / plugin lifecycle | Test hook config or plugin bundle API across `PreToolUse`, `PostToolUse`, `PreInvocation` / `UserPromptSubmit`, `PostInvocation` / `Stop`, `SessionStart`. Verify: (a) stdin JSON shape; (b) plain stdout vs strict JSON (`{ decision }`, `{ injectSteps }`, `{ hookSpecificOutput }`); (c) fail-open / fail-closed semantics. | A logging probe records stdin JSON and a `{ decision: "deny", reason }` response physically blocks a tool call. | Common trap: plain stdout is silently dropped (strict JSON like `injectSteps` or `additionalContext` is required). Without file hooks, build a host plugin bundle (modeled on `.dsh/plugins/forma-dashboard/`) and declare `hooks: false`. |
| `R3` | Native subagents, `send_message`, `worktree` | Test spawning a child agent, sending a follow-up message to a live `conversationId`/`sessionID`, listing agents, and `git worktree` support for parallel cards. | Child runs with isolated context, parent receives only the final output, and `send_message` continues the same session by ID. | No subagent isolation -> degraded mode (`AGENTS.md` §2, `capabilities.subagents: false`). No worktree support -> declare `isolation: { worktree: false, gap: '...' }` honestly in `forma-adapter.cjs`. |
| `R4` | Transcript / SQLite spend format | Locate session storage (JSONL, zstd-JSONL, SQLite, or export CLI). Capture a real assistant turn and inspect `input_tokens`, `output_tokens`, `cache_read`, `cache_write`, `duration_s`, call ID, and whether `input_tokens` **excludes or includes** cache tokens. | Exact field names confirmed on a live record; disjoint (`inputTokens` uncached) vs cache-inclusive (`promptTokenCount`) verified. | Absent fields **always** stay `null` / `unknown` (e.g. `unknown s`) — **never** `0` and never an estimate. |
| `R5` | MCP & UI plugin surface | Identify where MCP servers are registered (project JSON, plugin manifest, global profile) and whether UI panels/tabs exist for the dashboard. | A test MCP server appears in the tool list; registration avoids hardcoded absolute paths in zone sources. | When MCP is injected only by a host profile patch, keep `sources.mcpConfigs: []` truthfully and set `capabilities.mcp: true` only with live evidence. |
| `R6` | Agent frontmatter schema | Check accepted YAML keys (`name`, `description`, `model`, `effort`, `tools`, `skills`), tool-name syntax, and context-stripping flags (`omitClaudeMd`, `excludeDefaultComponents`, or host equivalent) for helper roles. | Host loads a sample profile, honors model/tools, and omits `AGENTS.md` / project context when the strip flag is set. | Unknown frontmatter keys may break host parsing; placeholder tool names (`mcp__<...>`) are rejected by `verify-profile.cjs`. |

**Safety note during recon:** direct external agent CLI calls (`opencode run`, `claude -p`, `qwen`, `codex`) are blocked by `forma-core guard` as dispatcher bypasses. Use read-only probes (`--version`, `--help`, `models`, `auth`) during recon and route real calls through `.forma/scripts/dispatch-node.cjs`.

---

## Phase 1 — Directory Layout & `.<engine>/forma-adapter.cjs`

### 1.1. Recommended `.<engine>/` tree

```text
.<engine>/
├── forma-adapter.cjs              # Core contract (.forma/dashboard/lib/engines.cjs)
├── verify-profile.cjs             # Install verifier profile (.forma/verify/verify-install.cjs)
├── rules/
│   └── <engine>-8.md              # Section 8: host facts & Contracts 1-10 table
├── agents/
│   ├── intent.md                  # 5 protocol nodes
│   ├── spec.md
│   ├── kit.md
│   ├── run.md                     # Base template, not a catalog role
│   ├── core.md
│   ├── plumb.md                   # 6 helpers (omitClaudeMd / host equivalent)
│   ├── broker.md
│   ├── archivist.md
│   ├── extractor.md
│   ├── asset-describer.md         # or asset-describer-<engine>.md
│   ├── verifier.md                # Read-only-on-workspace test/gate executor
│   ├── on-demand/                 # On-demand guidance layer (*.md)
│   └── run/                       # Subject profiles catalog for Run (28 *.md files)
├── hooks/                         # For hook-driven engines
│   ├── forma-hook.cjs             # Unified event multiplexer over forma-core + JS fallback
│   ├── unlock-delete.cjs          # Single-use unlock phrase interceptor
│   ├── names-context.cjs          # Contract 10 (inbound prompt -> human names)
│   ├── stop-names.cjs             # Contract 10 (outbound reply -> URL-safe bare-code scan)
│   ├── check-write-safety.cjs     # PostToolUse: secrets (prohibition 15) + clean-zone (prohibition 16)
│   └── post-invocation.cjs        # Appends .ledger/calls.jsonl
├── scripts/
│   ├── gen-roles.cjs              # Role mirror generator/checker (--check)
│   └── spend.cjs                  # Formats latest spend record per §3
├── skills/                        # Copy/link of core .forma/skills/ if required by host
├── tests/
│   └── test-<engine>-adapter.cjs  # Conformance, parseUsage, hook, fail-open, clean-zone tests
├── .ledger/
│   └── calls.jsonl                # Live call ledger (runtime state)
└── .state/                        # Start-gate markers, capabilities.json, logs
```

### 1.2. Field-by-field `forma-adapter.cjs` contract

`.forma/dashboard/lib/engines.cjs` auto-discovers every root dot-directory containing `forma-adapter.cjs`. Every field is optional; unknown top-level fields fail `validateAdapter`; paths are project-root-relative with `/`.

| Field | Type | Meaning | When missing |
| --- | --- | --- | --- |
| `engine` | `string` | Engine tag (e.g. `opencode`) | `'unknown'` |
| `id` | `string` | Identifier for `engines.cjs check <id>` | folder name without dot |
| `spendTag` | `string` | Tag opening the spend-line description (§3) | value of `engine` |
| `sources` | `object` | `{ rolesDir, onDemandRolesDir, runRolesDir, scriptsDir, skillsDir, testsDir, packageManifest, mcpConfigs[] }` | `sourcesOf` folder convention |
| `capabilities` | `object` | `{ subagents, sendMessage, hooks, mcp }` (all 4 booleans) | degraded mode |
| `isolation` | `object` | `{ worktree: boolean, gap?: string }` (optional honest gap declaration) | omitted |
| `nodeModels` | `object` | `{ Intent, Spec, Kit, Run, Core }`, each `{ model: string, effort: string }` | no table |
| `writeZones` | `string[]` | Permitted write zones: own folder `.<engine>` and `.devtool/features` (plus `packageManifest` zone) | own folder only |
| `rolesDir`, `onDemandRolesDir`, `engineRulesFile`, `skillsDir` | `string` | Direct paths for dashboard tabs | unread / `'unknown'` |
| `templateSkills` | `string[]` | Skills shipped by template | `'-'` |
| `syncScript` | `string` | Sync checker script (`--check`) | skipped |
| `transcriptsDir(root)` | `function` | Absolute transcript directory or `null` | no transcripts |
| `findSubagent(agentId, root)` | `function` | Locate subagent transcript -> `{ file, mtimeMs, sessionId } \| null` | `message.usage` fallback |
| `stepOf(line)` | `function` | Transcript line -> `{ usage, requestId, model, timestamp } \| null` | fallback |
| `mainSessions(root)` | `function` | Main session journals -> `[{ id, file }]` | main journal unread |
| `mainStepOf(line, prev)` | `function` | Main journal entry -> `{ ts, key, usage, toolCalls, human, model }` | main journal unread |
| `parseUsage(step)` | `function` | Step/record -> `{ tokens_in, tokens_out, cache_read, cache_write }` (`null` for missing; `tokens_in` **excludes** cache!) | no spend |
| `usageRefresh` | `array` | `[{ script, args, cache }]` cache refresh commands | skipped |
| `cost` | `object` | `{ script, label, currency, ttlMs }` (optional) | no cost block |
| `engineSettings(root)` | `function` | `{ present, env, hooks, nodes, skills, mcp, check }` for "Engine" tab | `present: false` |
| `formaRoles(root)` | `function` | `{ title, nodes[], runRoles[], runNote, rolesMissing, plugins? }` for "Forma" tab | no engine tab |
| `instructionWeight()`, `stepsFromCacheRead(cacheRead, perStep)`, `toolUsage`, `mcpConfigs(root)`, `structure` | `function` / `object` | Instruction weight estimate, tool-usage parser, MCP files, structure tree | `'unknown'` / empty |

**`parseUsage` probe note:** `engines.cjs check <id>` passes a synthetic object `{ tokens_out: 7, output_tokens: 7, outputTokens: 7, completion_tokens: 7, candidatesTokenCount: 7 }` (flat and under `usage`) and requires `tokens_out === 7`.

### 1.3. Copy-ready `.<engine>/forma-adapter.cjs` template (strict ASCII)

```js
'use strict';

const fs = require('node:fs');
const path = require('node:path');

function resolveModule(candidates) {
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return candidates[0];
}

function getFormaRolesModule() {
  const p = resolveModule([
    path.resolve(__dirname, '../.forma/dashboard/lib/forma-roles.cjs'),
    path.resolve(__dirname, '../../.forma/dashboard/lib/forma-roles.cjs'),
    path.resolve(process.cwd(), '.forma/dashboard/lib/forma-roles.cjs'),
  ]);
  return require(p);
}

function asNumber(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function transcriptsDir(root = process.cwd()) {
  const localDir = path.join(root, '.myengine', 'transcripts');
  return fs.existsSync(localDir) ? localDir : null;
}

function findSubagent(agentId, root = process.cwd()) {
  const dir = transcriptsDir(root);
  const raw = String(agentId || '');
  if (!dir || !/^[A-Za-z0-9_-]+$/.test(raw)) return null;
  const cand = path.join(dir, raw + '.jsonl');
  try {
    const st = fs.statSync(cand);
    return st.isFile() ? { file: cand, mtimeMs: st.mtimeMs, sessionId: raw } : null;
  } catch {
    return null;
  }
}

function stepOf(line) {
  if (!line || typeof line !== 'object') return null;
  const u = (line.response && line.response.usage) || line.usage;
  if (!u || typeof u !== 'object') return null;
  return {
    usage: u,
    requestId: line.id || line.requestId || null,
    model: line.model || null,
    timestamp: line.timestamp || line.created_at || null,
  };
}

function parseUsage(step) {
  if (!step || typeof step !== 'object') return null;
  const source = (step.message && step.message.usage) || step.usage || step;
  if (!source || typeof source !== 'object') return null;
  const pick = (keys) => {
    for (const k of keys) {
      const n = asNumber(source[k]);
      if (n != null) return n;
    }
    return null;
  };
  const cacheRead = pick(['cacheReadTokens', 'cache_read_tokens', 'cache_read_input_tokens', 'cache_read']);
  const cacheWrite = pick(['cacheWriteTokens', 'cache_write_tokens', 'cache_creation_input_tokens', 'cache_write']);
  let tokensIn = pick(['inputTokens', 'input_tokens', 'tokens_in']);
  if (tokensIn == null) {
    const total = pick(['promptTokenCount', 'prompt_token_count']);
    if (total != null) tokensIn = Math.max(0, total - (cacheRead || 0) - (cacheWrite || 0));
  }
  const tokensOut = pick(['outputTokens', 'output_tokens', 'tokens_out', 'completion_tokens', 'candidatesTokenCount']);
  if (tokensIn == null && tokensOut == null && cacheRead == null && cacheWrite == null) return null;
  return { tokens_in: tokensIn, tokens_out: tokensOut, cache_read: cacheRead, cache_write: cacheWrite };
}

function engineSettings(root = process.cwd()) {
  const present = fs.existsSync(path.join(root, '.myengine'));
  return {
    present,
    env: {},
    hooks: [],
    nodes: [],
    skills: [],
    mcp: { project: [], user: [], userProject: [] },
    check: { ran: false, ok: present },
  };
}

function formaRoles(root = process.cwd()) {
  const { readMdCatalog } = getFormaRolesModule();
  const cat = readMdCatalog(root, {
    title: 'MyEngine',
    rolesDir: '.myengine/agents',
    mcpFiles: [],
  });
  cat.plugins = null;
  return cat;
}

module.exports = {
  engine: 'myengine',
  id: 'myengine',
  spendTag: 'myengine',
  sources: {
    rolesDir: '.myengine/agents',
    onDemandRolesDir: '.myengine/agents/on-demand',
    runRolesDir: '.myengine/agents/run',
    scriptsDir: '.myengine/scripts',
    skillsDir: '.myengine/skills',
    testsDir: '.myengine/tests',
    packageManifest: '.myengine/package.json',
    mcpConfigs: [],
  },
  capabilities: { subagents: true, sendMessage: true, hooks: true, mcp: false },
  isolation: { worktree: false, gap: 'verify worktree support in Phase 0 R3' },
  nodeModels: {
    Intent: { model: 'provider/model-main', effort: 'medium' },
    Spec: { model: 'provider/model-strong', effort: 'high' },
    Kit: { model: 'provider/model-main', effort: 'high' },
    Run: { model: 'provider/model-fast', effort: 'medium' },
    Core: { model: 'provider/model-strong', effort: 'high' },
  },
  writeZones: ['.myengine', '.devtool/features'],
  engineRulesFile: '.myengine/rules/myengine-8.md',
  transcriptsDir,
  findSubagent,
  stepOf,
  parseUsage,
  usageRefresh: [],
  engineSettings,
  formaRoles,
};
```

### 1.4. Registration in the 4 protocol touchpoints (protocol task)

1. **`.forma/engines.json`** (and canonical `skills/forma/core/engines.json`):
   ```json
   {
     "id": "myengine",
     "zone": ".myengine",
     "adapter": "myengine",
     "dormant": false,
     "label": "MyEngine",
     "producers": { "installer": true, "switch": true, "dispatch": true, "presence": true },
     "dispatch": ["myengine"]
   }
   ```
2. **`.forma/rules/guard-matrix.json`** — add `engines.<id>` with honest states across all 7 guard functions (`deletion` [required], `write-law`, `write-cards`, `run-boundaries`, `kit-scope`, `credentials`, `clean-zone`). Valid states: `platform`, `ready`, `discipline`, `absent`, `dormant`. Include `evidence: [...]` (and `note` when not `platform`).
3. **`.forma/install-manifest.json`** — append to `engines[]`:
   ```json
   {
     "id": "myengine",
     "profile": ".myengine/verify-profile.cjs",
     "expect": {
       "files": [".myengine/forma-adapter.cjs", ".myengine/rules/myengine-8.md", "..."],
       "mirrorFrom": ".claude/agents",
       "hooks": true
     }
   }
   ```
4. **`.forma/protocol/bin/forma.cjs`** — implement `install<Engine>(root)` and wire it into the init switch (`ENGINE_ROWS` reads `skills/forma/core/engines.json` automatically for `producers.installer === true`). In the same protocol pass, also update:
   - transport routing in `.forma/protocol/skills/forma/core/scripts/dispatch-node.cjs` (native payload or CLI args);
   - `CLEAN_ROOTS` and the dot-directory allowlist in `inCleanZone` inside `clean-zone.cjs`.

---

## Phase 2 — Engine Law §8 & All 10 Contracts

`.<engine>/rules/<engine>-8.md` never duplicates `AGENTS.md` §§1–7. For **every one** of the 10 contracts (see `ENGINE-CONTRACT.md`), explicitly declare **`constructive`** (platform-enforced, hook-gated, or ledger-derived) or **`discipline`** (held by agent awareness with decisive probe evidence).

| # | Contract | Guarantee & proof | Typical wiring |
| --- | --- | --- | --- |
| 1 | `root-rules` | Single source of §§1–7 in `AGENTS.md`, no wrapper duplicates | Native reading / `@AGENTS.md`; checked by `sync-engines.cjs --check` |
| 2 | `isolation` | Separate contexts for `Intent`/`Spec`/`Kit`/`Run`/`Core`, parallel `git worktree` (branch from `dev`, explicit commit paths, unified board via `--root`, serialized merge, `.claim-card-NNN`) | Native subagents (Mode 2) + `.state/capabilities.json` (gated by `new-card.cjs`); honest `isolation.worktree` |
| 3 | `role-delivery` | Main session = `Intent`, receives `intent.md`, `intent-session-start.md`, and **constructive start-gate** before turn 1 | `SessionStart` or `PreInvocation` running `node .forma/i18n/cli.cjs gate --root <root>` once per conversation (marker `.<engine>/.state/session-<safeId>.started`, 3s timeout, fail-open; optional `backlog-line`; `cli.cjs` appends the `project/config/RULES.md` notice automatically). Return `{ injectSteps: [{ systemMessage }] }` on `PreInvocation` hosts or use `--json` (`hookSpecificOutput.additionalContext`) on config-hook hosts. |
| 4 | `call-continuation` | Local slips of the same `Run` continued via `send_message` with constraints only, else reassemble (variant B) | Messaging tool + live status check (`list_agents` / `manage_subagents list`) |
| 5 | `spend-line` | Every attempt line in `## History` carries `N tokens (R cache-read), O out, T s, \`<id>\` — <spendTag>: ...` from platform facts | `.<engine>/.ledger/calls.jsonl`, `parseUsage`, `card-subagent-spend.cjs`, 1:1 `ledger-parity.cjs` |
| 6 | `deletion-guard` | Blocks deletion/move of protected paths in `.forma/rules/protected-paths.json`; one-time unlock via «Отключи сенсорику» | `forma-core guard PreToolUse` (or `.forma/rules/guard-delete.cjs`) + `unlock-delete.cjs` (marker consumed on first allowed action) |
| 7 | `board-protocol` | Five fields, kinds, `status`/`assignee` sync, stage/route lines | Only `.forma/board/new-card.cjs`, `card-move.cjs`, `check-board.cjs`, `core-close-cycle.cjs` |
| 8 | `plumb` | Independent `{choice, score, noul}` role fit with fail-closed secret scrubbing | Local `plumb.md` helper + external `.forma/plumb/plumb-run.cjs <card> --engine <id>` + `.forma/scripts/plumb-scrub.cjs` / `forma-core scrub` |
| 9 | `preflight` | Adapter wiring verifiable on install/update | `.forma/install-manifest.json` + `.<engine>/verify-profile.cjs` + `node .forma/verify/verify-install.cjs` |
| 10 | `names-reminder` | Prohibition 20: no bare protocol codes without human name from `.forma/i18n/names.cjs` | Inbound: `names-context.cjs` (`PreInvocation` / `UserPromptSubmit`) -> `{ injectSteps: [{ systemMessage }] }`; outbound: `stop-names.cjs` (`PostInvocation` / `Stop`) with **URL-safe bare-code scanning** that strips fenced code blocks (`` ``` ``), markdown link URL targets `[label](file://...)` / `[label](https://...)` (keeping visible `[label]`), and inline bare `file://...` URLs before scanning. Fail-open, exit `0`. |

**Skeleton for `.<engine>/rules/<engine>-8.md`:**

1. Preamble (host-only facts, pointers to `AGENTS.md` and `ENGINE-CONTRACT.md`).
2. `Root rules (Contract 1: constructive | discipline)`
3. `Isolation of nodes (Contract 2: constructive | discipline)` — incl. worktrees and single-session override.
4. `Main session = Intent (Contract 3: constructive | discipline)` — probe evidence and `cli.cjs gate`.
5. `Call continuation (Contract 4: constructive | discipline)`
6. `Spend fields (Contract 5: constructive | discipline)` — transcript/DB path, `spendTag`, absent fields (`unknown`).
7. `Deletion guard & write boundaries (Contract 6: constructive)` — `forma-hook.cjs` / `forma-core` + unlock marker.
8. `Board protocol (Contract 7: constructive)`
9. `Plumb & helpers (Contract 8: constructive)`
10. `Preflight verification (Contract 9: constructive)`
11. `Names reminder (Contract 10: constructive | discipline)` — `names-context.cjs` + URL-safe `stop-names.cjs`.
12. `Models per node` — `Intent`, `Spec`, `Kit`, `Run`, `Core` table matching `nodeModels` in `forma-adapter.cjs`.
13. `Zone of edits`, `Credentials`, `Verification of this zone`.

---

## Phase 3 — Roles, Helpers & `Verifier`

### 3.1. Five protocol nodes

| Node | File | Key responsibilities in a new adapter |
| --- | --- | --- |
| `Intent` | `agents/intent.md` | Main session; dispatches other nodes; opens setup card when `cli.cjs gate` fires. |
| `Spec` | `agents/spec.md` | Slices cycles; runs Plumb; leaves `## Kit` empty when below threshold. |
| `Kit` | `agents/kit.md` | Kits cards and creates profiles in **this** engine's `rolesDir`/`runRolesDir`; never edits product code (enforced by `forma-core guard`). |
| `Run` | `agents/run.md` | Base template, **not** a catalog role; never writes cards directly or moves them to `done`. |
| `Core` | `agents/core.md` | Closes a cycle's cards **together** via atomic `node .forma/board/core-close-cycle.cjs --goal <label> --verdict <reached\|not-reached> --note "<grounds>" [--node-diag "<node>"] [--added "<tooling>"] [--root <dir>] [--dry] <card-NNN...>` (appends one row to `GOAL.md` `## Cycles`, calls `card-move.cjs --to core-close`, rolls back `GOAL.md` byte-for-byte on failure). Files proposals in the `balance` epic; reads `on-demand/core-balance.md`; delegates live test runs to `verifier`. |

### 3.2. Six helpers (outside the five nodes)

Equip every helper with the weakest/cheapest model tier, minimal tools, and the context-stripping flag (`omitClaudeMd: true` or host equivalent from `R6`):

1. **`plumb.md`** — local role-fit scorer (read-only, strict JSON `{choice, score, noul}`); external path: `node .forma/plumb/plumb-run.cjs <card> --engine <id>` with fail-closed scrubbing (`.forma/scripts/plumb-scrub.cjs` / `forma-core scrub`).
2. **`broker.md`** — resource inventory, availability & latency probes, exact wiring links for missing resources; credential names and status only (prohibition 15).
3. **`archivist.md`** — experience/log archiving helper (paired with `.forma/scripts/archivist-sync.cjs`).
4. **`extractor.md`** — graph extraction helper.
5. **`asset-describer.md`** (or `asset-describer-<engine>.md`) — image/asset description helper returning JSON without project context.
6. **`verifier.md`** — **read-only-on-workspace** test and gate executor helper for `Core` and `Intent`: runs only requested suites/gates (`check-board.cjs`, `check-ready.cjs`, `check-english-code.cjs`, `sync-engines.cjs --check`, `cargo test`), redirects temp outputs and `CARGO_TARGET_DIR` to RAM disk (`R:\forma-tmp`, `FORMA_TEST_TMP`, or `os.tmpdir()`), and returns strict JSON:
   ```json
   { "suite": "<name>", "exit_code": 0, "passed": 0, "failed": 0, "duration_ms": 0, "failing_addresses": [], "stdout_tail": "" }
   ```
   Writes by `verifier` outside `project/cards/card-NNN/work/` and `R:/forma-tmp/` are blocked constructively by `forma-core guard PreToolUse`.

### 3.3. The 28 `agents/run/*.md` profiles & `on-demand/` layer

Keep parity with the canonical 28 `Run` subject profiles under `agents/run/`:

`run-code-lang-audit.md`, `run-dashboard-schema.md`, `run-image-series.md`, `run-image.md`, `run-mechanical.md`, `run-protocol-adapters.md`, `run-protocol-anglicize.md`, `run-protocol-audit.md`, `run-protocol-board.md`, `run-protocol-core.md`, `run-protocol-dashboard.md`, `run-protocol-docs.md`, `run-protocol-driver.md`, `run-protocol-engine.md`, `run-protocol-law.md`, `run-protocol-rust.md`, `run-protocol-script.md`, `run-protocol-summary.md`, `run-protocol-testfix.md`, `run-python-http-api.md`, `run-python-tkinter.md`, `run-python.md`, `run-resources-registry.md`, `run-schema-markup.md`, `run-script.md`, `run-text.md`, `run-vector.md`, `run-visual-check.md`.

Keep `agents/on-demand/*.md` (e.g. `card-and-board.md`, `core-balance.md`, `core-diagnosis.md`, `degraded-mode.md`, `intent-session-start.md`, `route-choice.md`, `spend-line.md`) in sync via `.<engine>/scripts/gen-roles.cjs --check` (modeled on `.dsh/scripts/gen-roles.cjs`).

### 3.4. Script path rule

Always invoke shared runtime scripts via **`.forma/scripts/`** — **never** hardcode `.claude/scripts/` inside new adapter prompts, hooks, or scripts!

- `.forma/scripts/`: `archivist-sync.cjs`, `auto-graphs.cjs`, `broker-preset.cjs`, `broker-sync.cjs`, `card-subagent-spend.cjs`, `cycle-status.cjs`, `dispatch-address.cjs`, `dispatch-node.cjs`, `dispatch-prompt.cjs`, `external-model-bridge.cjs`, `graph-query.cjs`, `plumb-scrub.cjs`, `resource-scanner.cjs`, `subagent-spend.cjs`.
- `.forma/board/`: `new-card.cjs`, `card-move.cjs`, `check-board.cjs`, `core-close-cycle.cjs`, `checks/check-ready.cjs`, `checks/check-english-code.cjs`, `checks/ledger-parity.cjs`.
- `.forma/plumb/plumb-run.cjs`, `.forma/i18n/cli.cjs`, `.forma/i18n/names.cjs`, `.forma/verify/verify-install.cjs`.

Only protocol-maintainer cross-engine checks (`sync-engines.cjs`, `checks/guard-matrix.cjs`, `checks/support/clean-zone.cjs`) currently still live under `.claude/scripts/`.

---

## Phase 4 — Plug-and-Play Constructive Guards via `.forma/bin/forma-core`

`.forma/bin/forma-core` (`forma-core.exe` on Windows) is a fast, zero-dependency Rust native binary (source: `.forma/protocol/native/forma-core/`). New adapters inherit hardened Bash/PowerShell lexing, boundary guards, secret scanning, board validation, and incremental indexing without reimplementing them. Set `FORMA_DISABLE_NATIVE=1` to bypass the binary and exercise JS fallbacks.

### 4.1. Exact CLI & JSON contract

| Subcommand | Input | Stdout JSON | Exit codes |
| --- | --- | --- | --- |
| `forma-core --version` | — | `forma-core 0.1.0` | `0` |
| `forma-core guard <PreToolUse\|PostToolUse\|PreInvocation\|PostInvocation>` | Stdin JSON: `{ workspacePaths?: [root], agent_type\|agentType\|TypeName?, toolCall: { name, args } }` (also accepts `tool_name`+`tool_input`, `toolName`+`toolInput`, `args`, `sanction`/`sanctioned`). | `{"decision":"allow"}` or `{"decision":"deny","reason":"..."}`. Events other than `PreToolUse` currently return `{"decision":"allow"}`. | `0` (fail-open on stdin/JSON error) |
| `forma-core scrub [--file <path> \| --stdin] [--root <dir>] [--mode <secrets\|clean-zone\|scrub\|all>]` | File or stdin (max 16 MB). Default mode: `all`. | `{ mode, file, clean, ... }`:<br>- `secrets`: `findings: [{ kind, line, masked_preview }]`, `skipped_allowed_place?`<br>- `clean-zone`: `findings: [{ kind, line, preview }]` (`card_id`, `email`, `domain`, `non_ascii_cyrillic`)<br>- `scrub`: `scrubbed` (string or `null` when `!residue_clean`), `replacements`, `residue_clean`, `residue_reasons`<br>- `all`: `secrets`, `clean_zone`, `findings` (tagged `category: "secret"\|"clean-zone"`) | `0` clean<br>`1` findings/residue<br>`2` CLI/IO error |
| `forma-core board [--root <dir>] [--card <NNN>] [--json]` | Project root (default `.`). | `{ cards, live, done, core_queue, elapsed_ms, findings: string[] }` | `0` clean<br>`1` findings<br>`2` CLI error |
| `forma-core index transcript <transcript.jsonl> [--state <offset-state.json>] [--out-ledger <calls.jsonl>]` | JSONL transcript path. | `{ file, prev_offset, new_offset, new_lines, steps_with_usage, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, subagents_found, elapsed_ms }` | `0` ok<br>`1` IO error<br>`2` CLI error |
| `forma-core index graph <query> [--root <dir>] [--graph <board\|central\|arsenal\|resources>] [--limit <N>]` | Search string (default graph `central`, limit `50`). | `{ graph, query, matches: [{ id, label, type, path }], elapsed_ms }` | `0` ok<br>`1` IO error<br>`2` CLI error |

**Coverage of the 7 guard-matrix functions:**

1. `deletion` (`guard PreToolUse`): denies destructive shell verbs (`rm`, `rmdir`, `unlink`, `del`, `erase`, `rd`, `ri`, `remove-item`, `mv`, `move`, `mi`, `move-item`, `git clean -fd`, `find ... -delete`, `rm -rf *`) on protected roots (`.claude`, `.agents`, `.codex`, `.zcode`, `.dsh`, `.qoder`, `.devtool`, `.forma`, `manual`, `living`, `vars`) and files (`agents.md`, `claude.md`, `project.md`, `goal.md`, `protected-paths.json`, `*-8.md`). Supports one-time unlock markers (`.forma/.delete-unlock`, `.agents/.state/.delete-unlock`, `.claude/hooks/.delete-unlock`, `.zcode/.state/.delete-unlock`) consumed only when the call is allowed.
2. `write-law` (`guard PreToolUse`): denies writes to `agents.md`, `claude.md`, `goal.md`, `protected-paths.json` (including unquoted redirections `>`, `>>`, `>|` and nested `bash -c` / `pwsh -Command` / `cmd /c`) without `sanction` or an unlock marker.
3. `write-cards` (`guard PreToolUse`): denies `Run` writing directly into `.devtool/features` (must use `new-card.cjs` / `card-move.cjs`) and writing card material outside `project/cards/card-NNN/`.
4. `run-boundaries` (`guard PreToolUse`): denies `Run` moving cards to `done` (`--to done` or `status: done`), denies `Run` reading `.devtool/features/card-NNN*.md` when `project/cards/card-NNN/work/task-clean.md` exists (prohibition 7), fences `verifier` writes to `project/cards/card-NNN/work/` and `R:/forma-tmp/`, and denies direct external agent CLI calls (`opencode run`, `claude -p`, `qwen`, `codex`) while allowing read-only probes (`--version`, `--help`, `models`, `auth`) and `dispatch-node.cjs`.
5. `kit-scope` (`guard PreToolUse`): denies `Kit` editing product code under `project/` outside bookkeeping dirs (`config`, `cards`, `goals`, `experience`, `extensions`, `docs`, `reference`, `brief`).
6. `credentials` (`guard PreToolUse` + `scrub --mode secrets`): scans incoming write payloads for `sk-or-v1-`, `sk-`, `ghp_`, `gho_`, `ghu_`, `ghs_`, `ghr_`, `github_pat_`, `AKIA`/`ASIA`, and PEM private keys outside `.env`, `.env.example`, `project/VARS/credentials.md` without printing values.
7. `clean-zone` (`PostToolUse` via `scrub --file <path> --root <dir> --mode all`): reports `card_id`, `email`, `domain`, `non_ascii_cyrillic`, and secrets after file writes.

### 4.2. Minimal `forma-hook.cjs` multiplexer glue (~15 lines)

```js
#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const binName = process.platform === 'win32' ? 'forma-core.exe' : 'forma-core';
const event = process.argv[2] || 'PreToolUse';
let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (c) => { raw += c; });
process.stdin.on('end', () => {
  const p = raw.trim() ? JSON.parse(raw) : {};
  const root = (p.workspacePaths && p.workspacePaths[0]) || process.cwd();
  const bin = process.env.FORMA_DISABLE_NATIVE === '1' ? '' : path.join(root, '.forma', 'bin', binName);
  if (event === 'PreToolUse' && bin && fs.existsSync(bin)) {
    const r = spawnSync(bin, ['guard', 'PreToolUse'], { input: raw, encoding: 'utf8', cwd: root, timeout: 5000, windowsHide: true });
    if (!r.error && r.status === 0 && r.stdout.trim()) { process.stdout.write(r.stdout.trim() + '\n'); process.exit(0); }
  }
  const fallback = event === 'PreToolUse' ? { decision: 'allow' } : { injectSteps: [] };
  process.stdout.write(JSON.stringify(fallback) + '\n');
});
```

Extend this pattern (modeled on `.agents/hooks/forma-hook.cjs`) with:
- JS fallbacks to `.forma/rules/guard-delete.cjs` (fail-closed) and `guard-write-boundaries.cjs` when `forma-core` is absent or `FORMA_DISABLE_NATIVE=1`;
- `PostToolUse`: `forma-core scrub --file <path> --root <root> --mode all` (secret exit `1` -> stop with exit `2`, never printing values; clean-zone findings -> stderr warning);
- `PreInvocation`: `unlock-delete.cjs`, `names-context.cjs`, and once-per-conversation `node .forma/i18n/cli.cjs gate --root <root>` (marker `.<engine>/.state/session-<safeId>.started`, 3s timeout);
- `PostInvocation`: append `.<engine>/.ledger/calls.jsonl` and run URL-safe `stop-names.cjs`.

---

## Phase 5 — Verification & Definition of Done

Run the full checklist (keep temp dirs and `CARGO_TARGET_DIR` inside `FORMA_TEST_TMP` / `R:\forma-tmp`):

| Command | Expected result |
| --- | --- |
| `node --check .<engine>/forma-adapter.cjs` (plus all `.cjs` in `hooks/`, `scripts/`, `tests/`) | exit `0`, zero syntax errors |
| `node .forma/dashboard/lib/engines.cjs check <id>` | `failed 0`, exit `0` (`parseUsage` yields `tokens_out === 7`, valid `writeZones`, 4 boolean `capabilities`, 5 `nodeModels`, all declared `sources` exist) |
| `node .<engine>/scripts/gen-roles.cjs --check` | exit `0`, 5 nodes, 6 helpers (incl. `verifier`), 28 `run/*.md`, and `on-demand/` in parity |
| `node .<engine>/verify-profile.cjs --check` | exit `0`, 0 findings |
| `node .<engine>/tests/test-<engine>-adapter.cjs` | exit `0` (shape, `parseUsage` null-handling, hooks, fail-open, clean-zone) |
| `node .forma/board/checks/check-english-code.cjs` | exit `0` (all executable code strictly ASCII) |
| `node .claude/scripts/checks/support/clean-zone.cjs .<engine>/...` | `clean-zone: 0 finding(s)`, exit `0` |
| `node .claude/scripts/sync-engines.cjs --check --zones-only` | 0 new findings over baseline |
| `node .claude/scripts/checks/guard-matrix.cjs` | new `<id>` row valid and honest (no inflating `discipline` to `platform`) |
| `node .forma/verify/verify-install.cjs` (after manifest registration) | `<id>` profile green |
| `.forma/bin/forma-core board --json` (or `node .forma/board/check-board.cjs`) | 0 findings on test board |

**Definition of Done:**

1. `engines.cjs check <id>` prints `failed 0`;
2. conformance test `test-<engine>-adapter.cjs` passes;
3. all 7 cells in `.forma/rules/guard-matrix.json` are filled honestly;
4. all 10 contracts in `.<engine>/rules/<engine>-8.md` explicitly declare `constructive` or `discipline`;
5. `check-english-code.cjs` and `clean-zone.cjs` report `0` findings;
6. all runtime script references in roles/hooks point to `.forma/scripts/`, never `.claude/scripts/`;
7. live `R1–R6` probe evidence is recorded.

---

## Appendix A — OpenCode Harness (`.opencode/`) Target Blueprint & Session Starter Prompt

### A.1. Verified OpenCode CLI Anchor Facts

Facts observed directly from `opencode --help` / `opencode <cmd> --help` and `.forma/scripts/dispatch-node.cjs` (all remaining host behavior must be verified live in `R1–R6`):

- **Existing model routing:** `dispatch-node.cjs` already routes `opencode/*` and `opencode-go/*` over `cli` transport to the `opencode` binary (`run -m <provider/model> --auto <prompt>`); `.dsh/forma-adapter.cjs` uses `<provider>/<model>$<effort>`.
- **Guard rule:** direct `opencode run` calls are intentionally denied by `forma-core guard` to prevent bypassing `card-move.cjs` and `dispatch-node.cjs`. Read-only probes (`--version`, `--help`, `models`, `auth`) stay allowed.
- **CLI surface for recon and spend:**
  - `opencode db [query] --format json|tsv` and `opencode db path` (SQLite session store);
  - `opencode export [sessionID]` (JSON session export);
  - `opencode session list`, `opencode agent list`, `opencode stats [--days N] [--models] [--project]`;
  - `opencode plugin <module>`, `opencode mcp`, `opencode serve`, `opencode acp`.

### A.2. `.opencode/` Build Checklist

- [ ] **Phase 0 (`R1–R6`):**
  - `R1`: verify native `AGENTS.md` reading, byte budget, and `@path` expansion.
  - `R2`: verify OpenCode plugin/hook API (`opencode plugin` / local plugin under `.opencode/`) — events before/after tool use, before/after turn, session start, and deny/inject JSON contract.
  - `R3`: verify native subagents (`opencode agent list`), continuation by `sessionID`, parallel wave calls, and `git worktree` support.
  - `R4`: inspect exact SQLite tables/columns via `opencode db` and JSON via `opencode export <id>` for `input_tokens`, `output_tokens`, `cache_read`, `cache_write`, duration, call ID, and disjointness. Missing -> `null`/`unknown`.
  - `R5`: verify `opencode mcp` config path, schema, and UI plugin surface.
  - `R6`: verify OpenCode agent YAML frontmatter (model, tools, and `omitClaudeMd` equivalent).
- [ ] **Phase 1:** author `.opencode/forma-adapter.cjs` (`engine: 'opencode'`, `id: 'opencode'`, `spendTag: 'opencode'`, `nodeModels` on `opencode-go/*`, `writeZones: ['.opencode', '.devtool/features']`, `parseUsage` matching `R4`). Prepare registration patches for `.forma/engines.json`, `.forma/rules/guard-matrix.json`, `.forma/install-manifest.json`, and `.forma/protocol/bin/forma.cjs` (plus `dispatch-node.cjs` if needed).
- [ ] **Phase 2:** author `.opencode/rules/opencode-8.md` honestly declaring `constructive` vs `discipline` across Contracts 1–10 (including Contract 3 `cli.cjs gate` and Contract 10 `names-context` + URL-safe `stop-names`).
- [ ] **Phase 3:** build `.opencode/agents/` (5 nodes with `core-close-cycle.cjs` & `balance` epic, 6 helpers including read-only `verifier.md` and `plumb.md` / `plumb-run.cjs --engine opencode`, 28 `run/*.md` profiles, `on-demand/`), `.opencode/scripts/gen-roles.cjs`, and `spend.cjs` — referencing `.forma/scripts/`, never `.claude/scripts/`.
- [ ] **Phase 4:** wire `.forma/bin/forma-core` (`guard PreToolUse` + `scrub --mode all` on `PostToolUse`) inside `.opencode/hooks/forma-hook.cjs` (or host plugin bundle per `R2`) with JS fallback and `FORMA_DISABLE_NATIVE=1`.
- [ ] **Phase 5:** write `.opencode/verify-profile.cjs` and `.opencode/tests/test-opencode-adapter.cjs`; execute every check in Phase 5.

### A.3. Copy-Paste Session Starter Prompt

Paste this block into a fresh OpenCode session at the project root:

```text
Task: build the OpenCode Harness engine adapter (.opencode/) for the FormaMind protocol following .forma/protocol/docs/ADAPTER.md and .forma/manual/en/03-protocol/ENGINE-CONTRACT.md.

Mandatory rules:
1. Read AGENTS.md, project/config/RULES.md (if present), .forma/protocol/docs/ADAPTER.md, .forma/manual/en/03-protocol/ENGINE-CONTRACT.md, .dsh/forma-adapter.cjs, and .agents/hooks/forma-hook.cjs first.
2. NO git commit, NO git push, NO tags. Do NOT touch .claude/, .agents/, .zcode/, .dsh/, or .devtool/features/. Put temporary test outputs in FORMA_TEST_TMP / R:\forma-tmp.
3. Prohibition 15: zero credential values anywhere in code, logs, or reports. Prohibition 16: zero project traces (product names, live card-NNN ids, dates, personal emails/domains) inside adapter files. Prohibition 19: all executable code (.cjs/.js/.mjs/.sh/.ps1) strictly ASCII (use \u escapes for non-ASCII JS literals).
4. Never invoke `opencode run` directly (blocked by forma-core guard as a dispatcher bypass). Use read-only probes (--version, --help, models, auth, db, session list, agent list, mcp, stats) and route real calls through .forma/scripts/dispatch-node.cjs.

Execution phases:
- Phase 0 (Recon R1-R6): run live probes for AGENTS.md loading, plugin/hook lifecycle, subagents/continuation/worktrees, SQLite & export spend schema (missing = null/unknown, never 0), MCP config surface, and agent YAML frontmatter (incl. omitClaudeMd equivalent). Present the R1-R6 evidence table before writing adapter code.
- Phase 1: create .opencode/forma-adapter.cjs (engine/id/spendTag = 'opencode', nodeModels using opencode-go/*, writeZones: ['.opencode', '.devtool/features'], parseUsage verified against R4) and propose (do not edit outside zone without approval) the exact registration diffs for .forma/engines.json, .forma/rules/guard-matrix.json, .forma/install-manifest.json, and .forma/protocol/bin/forma.cjs.
- Phase 2: create .opencode/rules/opencode-8.md honestly declaring constructive vs discipline for all 10 contracts (incl. Contract 3 start-gate via .forma/i18n/cli.cjs gate and Contract 10 names-context + URL-safe stop-names).
- Phase 3: build .opencode/agents/ (5 nodes using core-close-cycle.cjs and balance epic, 6 helpers incl. read-only verifier.md and plumb.md + .forma/plumb/plumb-run.cjs --engine opencode, 28 run/*.md profiles, on-demand/), gen-roles.cjs, and spend.cjs. Reference .forma/scripts/ exclusively (never hardcode .claude/scripts/).
- Phase 4: wire native .forma/bin/forma-core (guard PreToolUse + scrub --mode all on PostToolUse) with JS fallback (FORMA_DISABLE_NATIVE=1) inside .opencode/hooks/forma-hook.cjs (or host plugin bundle per R2).
- Phase 5: create .opencode/verify-profile.cjs and .opencode/tests/test-opencode-adapter.cjs. Run node --check, engines.cjs check opencode, gen-roles.cjs --check, verify-profile.cjs --check, test-opencode-adapter.cjs, check-english-code.cjs, clean-zone.cjs, sync-engines.cjs --check --zones-only, and guard-matrix.cjs.

Return exact created/changed paths, the R1-R6 evidence table, the honest Contracts 1-10 status table, and raw outputs from every verification command.
```
