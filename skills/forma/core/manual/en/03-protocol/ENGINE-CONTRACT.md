# Engine Contract (ENGINE-CONTRACT)

This specification defines the contract between the shared Forma protocol core and an engine adapter (`.claude/`, `.agents/`, `.codex/`, `.zcode/`, `.dsh/`, etc.).
Every engine must systematically declare for each of the ten contracts whether it is held **by construction** (platform-enforced, hook-gated, guard-enforced, or ledger-derived) or **by discipline** (maintained by agent awareness when the platform mechanism is physically unavailable).

---

## The Ten Engine Contracts

### 1. Root Rules (`root-rules`)
- **What it guarantees:** Sections 1–7 of `AGENTS.md` are the single source of truth for the protocol law. An engine adapter never duplicates §§1–7 in its own files and ships no root wrapper (`CLAUDE.md`, `GEMINI.md`, etc.).
- **Proof:** Native import (`@AGENTS.md`) or native reading; verified by the protocol-layer cross-engine check `node .claude/scripts/sync-engines.cjs --check` (shared runtime scripts live in `.forma/scripts/`; `sync-engines.cjs` remains a protocol-repo checker).

### 2. Context Isolation (`isolation`)
- **What it guarantees:** Physical separation of agent contexts between `Intent`, `Spec`, `Kit`, `Run`, and `Core` to satisfy Prohibitions 1 (independent confirmation) and 7 (clean context). By default, tasks are dispatched to isolated subagents (in parallel waves when independent) unless the human explicitly commands single-session execution ("Действуй сам").
- **Helpers outside the five nodes:** `plumb`, `broker`, `archivist`, `asset-describer`, and the unified `Core`/`Intent` helper `executor.md` (modes `suite | dossier | graph`, strict 14-field JSON in `suite` mode; prefer zero-token `.forma/scripts/executor-run.cjs`; redirects temp outputs to `R:\forma-tmp` / `FORMA_TEST_TMP` / `os.tmpdir()`; writes outside `project/cards/card-NNN/work/`, `R:/forma-tmp/`, `.forma/living/core-*.json`, and `graphify-out/**` are blocked by guard).
- **Parallel Worktree Isolation:**
  1. Each concurrent agent executes in an isolated git worktree on its own branch branched from `dev` (managed via `.forma/scripts/worktree-lane.cjs`), preventing dirtying a shared working tree.
  2. Agent commits stage only explicit card paths (`--card` or `--files`), avoiding blanket `git add -A`.
  3. Shared protocol state — the board (`.devtool/features/`), `JOURNAL.md`, and spend ledgers — remains unified and is written to the primary repository root via `--root`.
  4. Merging agent worktrees into `dev` is serialized (one agent branch at a time) with the protocol submodule pointer updated upon merge.
  5. Card numbering is never re-opened: atomic `.claim-card-NNN` reservation coordinates card number allocation.
- **Proof:** Mode 2 (subagent execution via separate conversations) with gate in `new-card.cjs` preventing production card creation in degraded Mode 1 without isolation; recorded in `.state/capabilities.json`. When a host lacks worktree tooling, the gap is declared honestly via `isolation: { worktree: false, gap: '...' }` in `forma-adapter.cjs`.

### 3. Role Delivery (`role-delivery`)
- **What it guarantees:** The main session runs as `Intent` and receives `intent.md`, `intent-session-start.md`, and the constructive start-gate (`node .forma/i18n/cli.cjs gate [--json] [--root <dir>]`) before the first turn (`cli.cjs` automatically appends the notice for `project/config/RULES.md`).
- **Proof:** Injection via platform session hooks (`SessionStart`, `PreInvocation` with once-per-conversation `{ injectSteps: [{ systemMessage }] }`, or `--json` config hook) or explicitly declared as discipline in §8 with decisive probe experiment facts.

### 4. Call Continuation (`call-continuation`)
- **What it guarantees:** Local execution slips of the same `Run` are continued by addressing the live conversation ID (`send_message`) with constraints only, rather than reassembling.
- **Proof:** Engine-native messaging to live conversation ID; verified by process/subagent listing (`manage_subagents list` / `list_agents`) and fallback to variant B on failure.

### 5. Spend Line (§3, `spend-line`)
- **What it guarantees:** Every attempt line in card `## History` carries tokens, cache-read, output tokens (`O out`), duration, and call ID (`N tokens (R cache-read), O out, T s, \`<id>\` — <spendTag>: ...`) read directly from the platform's execution result, never invented or typed from memory. Missing fields print `unknown`, never `0`.
- **Proof:** Raw execution journal (`calls.jsonl`) fed by `PostInvocation` hook / host bundle, recorded via `.forma/scripts/card-subagent-spend.cjs` / `.forma/scripts/subagent-spend.cjs`, formatted by `spend-line.cjs`, and verified 1:1 by `.forma/board/checks/ledger-parity.cjs`.

### 6. Deletion Guard & Write Boundaries (§2, Prohibitions 1, 7, 15, `deletion-guard`)
- **What it guarantees:** Destruction or movement of protected protocol files (`.claude/`, `.agents/`, `.codex/`, `.zcode/`, `.dsh/`, `.qoder/`, `.devtool/`, `.forma/`, `AGENTS.md`, `PROJECT.md`, `GOAL.md`), unsanctioned writes to root law, direct `Run` writes into cards or `done`, `Kit` edits to product code, `executor` (legacy aliases: `verifier`, `test-executor`, `extractor`) writes outside its allowed destinations, and credential value leaks are blocked. Direct external agent CLI calls (`opencode run`, `claude -p`, `qwen`, `codex`) are also blocked as bypasses of `.forma/scripts/dispatch-node.cjs` (read-only probes `--version`, `--help`, `models`, `auth` stay allowed). Single-use unlock is permitted only via the human code phrase "Отключи сенсорику".
- **Proof:** `PreToolUse` hook (via optional native `.forma/bin/forma-core guard PreToolUse` or cross-platform `.forma/rules/guard-delete.cjs` against `.forma/rules/protected-paths.json`) plus `PostToolUse` secret/clean-zone checks (`forma-core scrub` or JS scanners).

### 7. Board Protocol (§6–7, `board-protocol`)
- **What it guarantees:** Cards strictly conform to the 5 fields, kinds (`work`/`tooling`/`decision`), synchronized `status` and `assignee`, stage/route lines in `## History`, and atomic cycle closing (one row appended to `GOAL.md` `## Cycles` plus `assignee: null` across the cycle's cards together, with rollback on failure).
- **Proof:** Only `.forma/board/new-card.cjs`, `.forma/board/card-move.cjs`, and atomic `.forma/board/core-close-cycle.cjs` (rolls back `GOAL.md` byte-for-byte if `card-move.cjs` fails) mutate cards; verified by `node .forma/board/check-board.cjs <card>` or `.forma/bin/forma-core board --json`.

### 8. Plumb (§2, `plumb`)
- **What it guarantees:** Independent measurement of sliced tasks against catalog roles returning `{choice, score, noul}` with fail-closed secret scrubbing (`.forma/scripts/plumb-scrub.cjs` or `forma-core scrub --mode scrub`).
- **Proof:** The external executor from `project/config/PROJECT.md` (`k:routes.plumb_model`) or the engine zone's built-in fallback — its weakest and cheapest executor — via engine-agnostic `.forma/plumb/plumb-run.cjs`.

### 9. Preflight Verification (`preflight`)
- **What it guarantees:** The engine adapter's wiring (hooks, roles, permissions, capabilities) is systematically verifiable upon installation.
- **Proof:** Entry in `.forma/install-manifest.json`, verify profile `verify-profile.cjs`, and automated check via `node .forma/verify/verify-install.cjs`.

### 10. Names Reminder (§1, Prohibition 20, `names-reminder`)
- **What it guarantees:** In speech to the human, every protocol code (`card-NNN`, `route-N`, `over-N`, `goal-*`, `§N`, `prohibition-N`) carries its human name resolved via `.forma/i18n/names.cjs` (card from board headline, goal from `GOAL.md`, routes/sections/prohibitions from `keys.json`).
- **Proof:**
  - Inbound prompt: `PreInvocation` / `UserPromptSubmit` hook (`names-context.cjs`) detects codes in the human's message and injects the name block via `systemMessage` / `additionalContext`.
  - Outbound response: `PostInvocation` / `Stop` hook (`stop-names.cjs`) performs **URL-safe bare-code scanning** — stripping fenced code blocks (`` ``` ``), markdown link URL targets `[label](file://...)` / `[label](https://...)` (keeping visible `[label]`), and inline bare `file://...` URLs before scanning — and warns on stderr.
  - Both hooks are fail-open: unreadable input, invalid JSON, or a missing resolver returns empty output and exits `0`.

---

## Optional Native Acceleration (`.forma/bin/forma-core`)

Adapters may reuse the zero-dependency Rust binary `.forma/bin/forma-core` (`forma-core.exe` on Windows; source: `.forma/protocol/native/forma-core/`) with JS fallbacks. Set `FORMA_DISABLE_NATIVE=1` to disable it.

| Subcommand | Purpose | Output / exit codes |
| --- | --- | --- |
| `forma-core guard PreToolUse` | Fast 6-rule pre-tool guard (`deletion`, `write-law`, `write-cards`, `run-boundaries` incl. prohibition 7 and `executor`/legacy aliases, `kit-scope`, incoming secrets). Non-`PreToolUse` events currently return `{"decision":"allow"}`. | JSON `{"decision":"allow"\|"deny","reason"?}` on stdout, exit `0` |
| `forma-core scrub [--file <p>\|--stdin] [--root <d>] [--mode <secrets\|clean-zone\|scrub\|all>]` | Secret scanner (prohibition 15), clean-zone scanner (prohibition 16, incl. `non_ascii_cyrillic` for prohibition 19), and fail-closed scrubber (prohibition 17). | JSON with `clean`, `findings` / `scrubbed`; exit `0` (clean), `1` (findings/residue), `2` (error) |
| `forma-core board [--root <d>] [--card <NNN>] [--json]` | Parallel read-only board invariant scan (`status`, 4 zones, `route-*`, `goal-*`, duplicate numbers, `core_queue`). | JSON `{ cards, live, done, core_queue, elapsed_ms, findings }`; exit `0`/`1`/`2` |
| `forma-core index <transcript\|graph> ...` | Incremental byte-offset JSONL transcript indexer and streaming graph search (`board`, `central`, `arsenal`, `resources`). | JSON summary or matches; exit `0`/`1`/`2` |
| `forma-core health [--json]` | Cross-platform RAM & swap guard (Win32 `GlobalMemoryStatusEx`, `/proc/meminfo`, `sysctl`/`vm_stat`) used by `dispatch-node.cjs`, `runner-vitals.cjs`, `test-parallel.cjs`, and the dashboard. | JSON `{ status: "OK"\|"WARNING"\|"CRITICAL", ... }`; exit `0` (ok/warning/critical), `2` (error) |

---

## The Adapter Contract (`forma-adapter.cjs`)

An engine ships a folder named `.<engine>/` with a `forma-adapter.cjs` inside. The core (`.forma/dashboard/lib/engines.cjs`) finds it by that file name, reads sources, spend tag, capabilities, roles and the node-to-model table from it, and edits nothing in another engine's folder. Every field is optional; a missing field is `unknown` (or an empty list), never `0` and never a guess. Paths are relative to the project root, written with `/`.

| Field | Type | Meaning | When missing |
| --- | --- | --- | --- |
| `engine` | string | engine tag, e.g. `claude-code` | `unknown` |
| `id` | string | engine name for `check <engine>` | the folder name without the dot |
| `spendTag` | string | tag that opens the description of a spend line (AGENTS.md §3) | the value of `engine` |
| `sources` | object | where the engine keeps its material (below) | convention from the folder (`sourcesOf`) |
| `capabilities` | object | `{ subagents, sendMessage, hooks, mcp }`, each a boolean | mode «деградированный» |
| `isolation` | object | `{ worktree, gap }` — the worktree half of isolation and the gap it cannot close | omitted |
| `nodeModels` | object | `{ Intent, Spec, Kit, Run, Core }`, each `{ model, effort }` strings | no table |
| `writeZones` | array of strings | the engine's own folder and the cards (`.devtool/features`) | the engine's own folder only |
| `parseUsage(step)` | function | one transcript step to `{ tokens_in, tokens_out, cache_read, cache_write }`; unknown is `null` | no transcript spend |
| `rolesDir`, `onDemandRolesDir`, `skillsDir`, `engineRulesFile`, `templateSkills`, `syncScript`, `usageRefresh`, `cost`, `mcpConfigs`, `engineSettings`, `formaRoles`, `structure`, `toolUsage`, `instructionWeight`, `stepsFromCacheRead`, `transcriptsDir`, `findSubagent`, `stepOf`, `mainSessions`, `mainStepOf` | as in the header of `engines.cjs` | dashboard, economy, and transcript data | `unknown` or empty |

**`sources`** — `rolesDir` (node roles), `onDemandRolesDir` (roles loaded on demand), `runRolesDir` (the `Run` role catalog), `scriptsDir`, `skillsDir`, `testsDir`, `packageManifest` (strings), `mcpConfigs` (list of strings). `sourcesOf(adapter)` returns what is declared; an adapter without `sources` gets the convention: `<folder>/agents`, `/agents/on-demand`, `/agents/run`, `/scripts`, `/skills`, `/tests`, `packageManifest: null`, `mcpConfigs: []`. A declared path is never replaced by the convention.

**`capabilities` and the mode.** `modeOf(adapter)` returns «полный» (full) when `subagents` is `true` and «деградированный» (degraded) otherwise, including an adapter that declares no capabilities. The degraded mode is the one AGENTS.md §2 describes: the engine says so first, keeps the stages apart by markers and checks on inspected facts only.

**Roles and scripts.** `Kit` creates a role in the `rolesDir` (and `runRolesDir`) of the engine that will execute it — never in another engine's folder. Canonical protocol roles live in `skills/forma/core/agents-canon/` (5 nodes, 5 helpers, 33 `on-demand/*.md`, 25 pure protocol `run/*.md`) and propagate across all adapters via `.forma/verify/gen-adapter-roles.cjs`; product-only profiles live in `project/extensions/<template|custom>/<engine>/` (synced via `.forma/extensions/extensions.cjs`, skill delivery tracked in `.forma/verify/skill-delivery.json`, tracked Markdown classified in `docs-audiences.json`). An engine writes only inside its own folder and the cards (`writeZones`); a divergence in another engine's folder is named as a fact, not fixed by hand. Prompts and hooks invoke shared runtime scripts via `.forma/scripts/` (24 scripts as of v0.0.78: `archivist-sync.cjs`, `auto-graphs.cjs`, `broker-preset.cjs` (`--resolve`), `broker-sync.cjs`, `build-engine-graph.cjs`, `build-kit-graphs.cjs`, `card-subagent-spend.cjs`, `cycle-status.cjs`, `dispatch-address.cjs`, `dispatch-node.cjs`, `dispatch-prompt.cjs`, `executor-run.cjs`, `external-model-bridge.cjs`, `graph-query.cjs`, `graph-sanitize.cjs`, `helper-log.cjs`, `lab-home.cjs`, `lease-lock.cjs`, `plumb-scrub.cjs`, `resource-scanner.cjs`, `resources.cjs`, `runner-vitals.cjs`, `subagent-spend.cjs`, `worktree-lane.cjs`) and `.forma/board/` (`core-precollect.cjs`, `slice-batch.cjs`), never hardcoded `.claude/scripts/`.

**Spend.** `parseUsage` returns `tokens_out`. A spend line carries it as the segment `O out` after the cache-read and before the seconds: `N tokens (R cache-read), O out, T s, <call id>`. A line written before the segment existed reads as `out unknown` and stays as written.

### Checking an adapter

```
node .forma/dashboard/lib/engines.cjs check <engine>
```

`<engine>` is the `id`, the `engine` tag or the folder name. The command prints one line per contract item — `✓ item` passed, `✗ item — detail` failed — and a last line `<id>: passed N, failed M`. Items: the adapter matches the declared shape; a spend tag exists; every declared source exists; `capabilities` has the four booleans; the mode; `nodeModels` names the five nodes; `writeZones` stay inside the engine's folder and the cards; `rolesDir` is inside the engine's folder; `parseUsage` gives `tokens_out` for a step with output tokens. Exit code: `0` all passed, `1` at least one failed, `2` no such engine or a wrong call. The command writes nothing.

### Minimal adapter

```js
'use strict';
// .demo/forma-adapter.cjs
module.exports = {
  engine: 'demo-code',
  spendTag: 'demo-code',
  sources: {
    rolesDir: '.demo/agents',
    onDemandRolesDir: '.demo/agents/on-demand',
    runRolesDir: '.demo/agents/run',
    skillsDir: '.demo/skills',
  },
  capabilities: { subagents: true, sendMessage: false, hooks: true, mcp: false },
  nodeModels: {
    Intent: { model: 'demo-large', effort: 'medium' },
    Spec: { model: 'demo-large', effort: 'medium' },
    Kit: { model: 'demo-large', effort: 'medium' },
    Run: { model: 'demo-small', effort: 'low' },
    Core: { model: 'demo-large', effort: 'medium' },
  },
  writeZones: ['.demo', '.devtool/features'],
  parseUsage: (step) => ({
    tokens_in: step.in ?? null,
    tokens_out: step.out ?? null,
    cache_read: step.cached ?? null,
    cache_write: null,
  }),
};
```

---

## Engine zones in this release

A zone is a dot-folder in the project root carrying a `forma-adapter.cjs`; the core discovers zones by that file, so no list needs editing when another engine appears.

| Engine | Zone | State |
| --- | --- | --- |
| Claude Code | `.claude/` | ready - the reference adapter |
| Gemini (Antigravity) | `.agents/` | ready |
| ZCode | `.zcode/` | ready |
| Qoder | `.qoder/` | dormant (`core/engines.json`) |
| Codex | `.codex/` | dormant |
| DeepSeek Harness | `.dsh/` | ready |
| OpenCode Harness | `.opencode/` | planned — hybrid plugin adapter (`.opencode/plugins/` + `opencode.json` + SQLite `opencode db`) |

**DeepSeek Harness (id `dsh`).** A host-native engine: the DSH host runs a node as a real subagent (`subagent`, `send_message`, `list_agents`), so `.forma/scripts/dispatch-node.cjs` resolves the node's model and prints the native dispatch payload - `{ engine, provider, model, reasoningEffort, prompt, cwd }` - instead of spawning a CLI process or calling the external bridge. The adapter declares `capabilities: { subagents: true, sendMessage: true, hooks: false, mcp: true }`, honestly: DSH has no file hooks and no zonal MCP config (`sources.mcpConfigs: []`), while the host bundle patch wires MCP. The work a hook does in another engine is done by the host bundle `@formamindpro/dsh-forma-mind`, shipped as `.dsh/plugins/forma-dashboard/` and installed into the DSH profile by the human with `plugin_manager install_bundle <project>/.dsh/plugins/forma-dashboard`: it delivers the zone rules (`dsh-8.md`) and the project rules, injects the start files for the main `Intent` session, guards deletions against `protected-paths.json`, and writes the call ledger `.dsh/.ledger/calls.jsonl`. `AGENTS.md` is read by the host natively; the zone has no root wrapper file. A ledger record carries `time, id, session, turn, step, provider, model, usage` and no duration, so a spend line prints `unknown s` - never zero and never a guess. The zone writes `.dsh/**` and the cards; `PROJECT.md` and the zone's §8 are edited by the ordinary route, while the root law (`AGENTS.md`, `CLAUDE.md`, `GOAL.md`) stays write-protected.
