@AGENTS.md

# 8. Engine architecture in Antigravity

The protocol is `AGENTS.md` (imported above, §1–7, single source of truth; parity via `node .claude/scripts/sync-engines.cjs --check`). This file adds only Antigravity-specific machinery under `ENGINE-CONTRACT.md` without overriding §1–7.

* **Zone & MCP:** `.agents/mcp_config.json`, `.agents/plugins/forma/mcp_config.json`.
* **Plugin & roles:** `.agents/plugins/forma/` (`plugin.json`, `agents/*.md`, `agents/on-demand/*.md` — the bare-filename role directory for §1–7). **Run catalog:** `.agents/plugins/forma/agents/run/*.md` (protocol profiles; product profiles live in project extensions and `PROJECT.md`; `run.md` is the base template). Role mirrors under `.agents/plugins/forma/agents/` are generated from canonical sources, never hand-edited.
* **Skills:** `.forma/skills/` (core canon).

### Execution Modes in Antigravity (Contract 2: constructive)

1. **Mode 2: Multi-Agent (`invoke_subagent`, `define_subagent` available)**
   * **Auto-Bootstrap:** `Intent` registers node and helper roles on demand via `define_subagent` from `.agents/plugins/forma/agents/<name>.md` (`spec`, `kit`, `run`, `core` + helpers `plumb`, `broker`, `extractor`, `asset-describer`, `verifier`). `verifier` (`Model: "flash"`) runs read-only-on-workspace tests/gates for `Core` and `Intent`, returning strict JSON with temp output on RAM disk / card `work/`.
   * **Routing & Isolation:** `Intent` dispatches isolated subagents via `invoke_subagent` in parallel waves (prohibitions 1, 7 held by construction). Parallel card edits use isolated git worktrees off `dev`; commits stage explicit card paths (`forma-commit --card <number>`); board, `JOURNAL.md`, and ledgers stay unified in `--root`; merges serialize into `dev`.
   * **Single-Session Override:** On explicit human command («Действуй сам», «делай в сессии») or approved `route-1` / `route-4`, `Intent` may execute directly in the main session.

2. **Mode 1: Single-Agent Fallback (`invoke_subagent` absent)**
   * `node .forma/board/new-card.cjs` checks `.agents/.state/capabilities.json` and refuses production cards when `isolation.available === false` unless explicitly overridden. Enable Teamwork mode (`/teamwork-preview` or `/boost`) for full isolation.

### Continuation of the same `Run` (Contract 4: constructive)

* **Mechanism:** `send_message` to `Recipient: <conversationId>` (plain-text constraint only; any change to tools, model, or role prompt forces reassembly B via `invoke_subagent`).
* **Liveness & hard gates (force B):** verify via `manage_subagents(Action: 'list')`. Reassemble (B) if (1) no `conversationId` is recorded in `.agents/.ledger/calls.jsonl` for that attempt, or (2) the target is missing or terminal (`errored`, `canceling`).
* **Mode 1:** no call IDs exist; only variant B (or degraded continuation under §2) is permitted.

### The Plumb (Contract 8: constructive)

* **Local executor:** subagent `plumb` (`.agents/plugins/forma/agents/plumb.md`: `gemini-4-hydrogen`, read-only, no project context, JSON only). When `Spec` lacks `invoke_subagent`, `Intent` runs `node .forma/scripts/plumb-scrub.cjs <card>`, invokes `plumb`, and returns the reading to `Spec`.
* **Scrubbing & fallback:** fail-closed via `plumb-scrub.cjs`. On scrub refusal, missing key, or external error, fall back to local `plumb` and record the reason in `## History`.
* **External executor:** configured in `PROJECT.md` («Маршруты», thresholds and `plumb: local | jev`). For `jev`, `node .forma/plumb/plumb-run.cjs <card> --engine gemini` calls OpenRouter Decisions (`typesafe/jev-1.14`) with scrubbed input and `.agents/plugins/forma/agents/run`.
* **History line:** written by `Spec` (or caller) with tag `gemini:`, e.g. `` `Plumb`, YYYY-MM-DD: attempt, N tokens (R cache-read), T s, `<id>` — gemini: role <name>, N % (gap G, clarity C), <executor>, <fits / below threshold / returned>. ``

### The Broker (Contract 8 helper: constructive)

* **Profile:** `.agents/plugins/forma/agents/broker.md` (`gemini-flash-lite`, read + bash, no project context, strict JSON, `omitClaudeMd: true`).
* **Use:** `Spec` or `Kit` calls it before writing a kit whose fit depends on resources (provider, CLI, MCP, model, credential status, price/latency) — read-only inventory, never a purchase, never prints credential values (prohibition 15) or decides route/role fit.

## Models per node

Defaults are declared in `nodeModels` of `.agents/forma-adapter.cjs`; this table is its declared view. `node .claude/scripts/check-node-defaults.cjs` reconciles the five nodes (`Intent`, `Spec`, `Kit`, `Run`, `Core`). <!-- k:gemini.node_defaults -->

| Node | Model | Effort |
| --- | --- | --- |
| `Intent` | `gemini-4-hydrogen` | `medium` |
| `Spec` | `gemini-4-hydrogen` | `high` |
| `Kit` | `gemini-4-hydrogen` | `medium` |
| `Run` | `gemini-4-hydrogen` | `low` |
| `Core` | `gemini-4-hydrogen` | `high` |
| `plumb` | `gemini-4-hydrogen` | `low` |
| `extractor` | `gemini-flash-lite` | `low` |
| `archivist` | `opencode/subq-savant-1.4` | `low` |
| `asset-describer` | `gemini-flash-lite` | `low` |
| `broker` | `gemini-flash-lite` | `low` |
| `verifier` | `flash` | `low` |

## Spend fields (§3) (Contract 5: constructive)

* **Writer & parity:** calling node records spend via `node .forma/scripts/card-subagent-spend.cjs <card> <conversationId> [--node Node] [--write]` from `brain/<conversationId>/.system_generated/logs/transcript.jsonl` (`findSubagent`, `stepOf`; missing transcript -> `unknown` with reason, never zero). Field mapping and manual fallback live in `spend-line.md`. `PostInvocation` (`post-invocation.cjs`) logs calls to `.agents/.ledger/calls.jsonl`; `ledger-parity.cjs` checks 1:1 parity.
* **Line format (`gemini:` required):** `` `Node`, YYYY-MM-DD: attempt, N tokens (R cache-read), T s, `<id>` — gemini: <what was done>. ``

## Hooks, guards & safety (Contracts 6, 10; §1, §2, §5: constructive)

Wired in `.agents/hooks.json` (merged by installer `mergeGeminiHooks`); `PreInvocation` context injection requires JSON `{ "injectSteps": [ { "systemMessage": "..." } ] }` (plain stdout is ignored by Antigravity). `guard-delete.cjs` and `guard-write-boundaries.cjs` use `.forma/bin/forma-core.exe` fast-path (`FORMA_DISABLE_NATIVE=1` disables) with transparent JS fallback.

| Event | Hook (`.agents/hooks/`) | Role / Contract |
| --- | --- | --- |
| `PreInvocation` | `forma-hook.cjs` (`unlock-delete.cjs`, `names-context.cjs`, start gate) | Unlocks one deletion on «Отключи сенсорику» (`.forma/.delete-unlock`); injects human names via `.forma/i18n/names.cjs` for protocol codes (Contract 10, fail-open); runs start-gate injection once per `conversationId`. |
| `PreToolUse` | `guard-delete.cjs` | Blocks destructive commands targeting `.forma/rules/protected-paths.json` (`.claude/`, `.agents/`, `.codex/`, `.devtool/`, `.forma/`, `AGENTS.md`, `PROJECT.md`, `GOAL.md`); consumes `.forma/.delete-unlock` once (Contract 6). |
| `PreToolUse` | `guard-write-boundaries.cjs`, `guard-subagent-card.cjs`, `guard-core-cycle.cjs` | Enforces write law (`AGENTS.md`, `CLAUDE.md`, `GOAL.md`, `protected-paths.json`), `Run`/`verifier` card/path isolation (`project/cards/card-NNN/`), `Kit` scope, `dispatch-node.cjs` policy (`command-policy.cjs`), and cycle volume before `Core` closes via `core-close-cycle.cjs`. |
| `PostToolUse` | `check-write-safety.cjs` | Runs `credentials-zone.cjs --file` (fail-closed exit 2, prohibition 15) and `sync-engines.cjs --file` (prohibition 16 warning). |
| `PostInvocation` | `post-invocation.cjs`, `stop-names.cjs` | Appends `.agents/.ledger/calls.jsonl`; warns on stderr for bare protocol codes in final response (prohibition 20, fail-open). |

## Main session = `Intent` (§1) (Contract 3: held by discipline)

`Intent` reads `.agents/rules/session-start.md`, `intent.md`, and `intent-session-start.md` on startup, then runs `node .forma/i18n/cli.cjs gate` and `node .forma/i18n/cli.cjs backlog` (constructive, non-blocking).

## Preflight Verification (Contract 9: constructive)

Manifest `.forma/install-manifest.json` registers `.agents/verify-profile.cjs` (`expect.hooks`). Verify with `node .forma/verify/verify-install.cjs` and `node .agents/tests/test-gemini-adapter.cjs`.

## Credentials guard (§5, prohibition 15: constructive)

Secret values live only in `.env` and `project/VARS/credentials.md`. `check-write-safety.cjs` scans every write with `credentials-zone.cjs --file` (fail-closed without printing the value). Named references (`[[name]]`, `VARIABLE_NAME`) are always allowed.
