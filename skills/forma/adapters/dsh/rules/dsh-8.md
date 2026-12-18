# 8. Engine architecture in DeepSeek Harness

This file is the eighth section of the law for the DeepSeek Harness engine (the zone directory `.dsh`). Sections 1-7 live in `AGENTS.md` and are not repeated here: the law is one, and an engine has only its own facts and its own wrappers. The numbers in brackets are the contracts of `ENGINE-CONTRACT.md`.

The zone is checked like this: `node .dsh/tests/test-dsh-adapter.cjs` (adapter shape, role directory, clean zones) and `node .forma/dashboard/lib/engines.cjs check dsh` (the dashboard gate). A live capability check is a probe run in an installed host profile; §8 promises nothing the host cannot do.

## Root rules (Contract 1)

The host reads `AGENTS.md` itself: at start it collects candidate files from the project root down to the session working directory - `AGENTS.md`, then `CLAUDE.md` when the first is absent; the depth runs from general to particular; the files are laid into one request, a duplicate is not repeated. The budget is 65 536 bytes per project chain. The host does not expand `@path` imports or `.claude/rules/`: inside the text of `AGENTS.md` they stay text.

`.dsh/rules/dsh-8.md` is neither a wrapper over `AGENTS.md` nor its copy: the `forma-mind` plugin delivers this file as the engine instruction, while sections 1-7 are delivered by the host itself. There must be no root `CLAUDE.md` in the project - it shadows the native reading and becomes a second copy; `sync-engines --check` reports it.

## Isolation of nodes (Contract 2)

The engine can invoke separate agents: the `subagent` tool creates a child session with its own context, and `send_message` continues it. The mode is therefore **full**, and the route is not degraded.

- `subagent` - a separate context; the parent receives only the returned result, intermediate steps stay with the child.
- `send_message` - works both as an instruction to a child already running (it receives it on its next step) and as a continuation of a child: a sleeping one gets a new turn, and a continuation by session id raises it again.
- `list_agents` shows the tree, but `running`/`inactive` is the state of a turn, not a verdict on a task; a name missing from the list does not mean failure.
- A batch of waves runs in parallel: several `subagent` calls in one turn, each in its own context; the coordinator waits for the results and collects them.
- Degradation is for a host that cannot invoke separate agents only: then the engine runs the route degraded and says so to the human first (`degraded-mode.md`).

## Main session = `Intent` (§1) (Contract 3)

The main session is always `Intent`, whoever launched the engine. On the `agent.created` event the `forma-mind` plugin delivers it `intent.md` and `intent-session-start.md`: the start gates (two thresholds and the nine goals), the backlog digest and, before the gates, one line about a newer installed version when the project check reports one - that line is not cut by the start budget. The same event adds one line about the RAM disk: mounted, provisioned or degraded to the platform temp directory, and spawns non-blocking detached background syncs (`.forma/scripts/broker-sync.cjs --bg --ttl-hours 12`, `.forma/scripts/archivist-sync.cjs --bg --event idle`, and `.forma/scripts/broker-preset.cjs --check --no-probe --json`). On the same event it raises the project dashboard by `.forma/dashboard/ensure-running.js`: the raise is a detached process that outlives the session, it happens once per main session, a child session never raises it, and a failed raise leaves one line in `.dsh/.state/dashboard.log` instead of surfacing. The other four nodes the main session calls itself, handing them the formulation of the task rather than its own conversation.

## Host facts (verified on the installed DSH build)

- The host has no file hooks: an event reaction "after a tool" does not exist. The role of hooks is carried by the protocol plugin (`forma-mind`), which listens to session events.
- The plugin is installed into the host profile through `plugin_manager install_bundle`; the profile is `desktop`. The engine's native bundles live in the zone - `.dsh/plugins/forma-dashboard/`.
- Sessions are zstd-JSONL: `~/.dsh/sessions/<workspace-key>/<session-id>/session.v4.jsonl.zstd`. A step record is available to the plugin inside the process (`session/event`), so the spend line appears in the ledger right after the answer.
- The CLI is `dsh` from the installation (`resources/runtime/cli/bin/dsh.cmd`); it also runs probe sessions.
- `.dsh/skills` is the native project skills root (priority 100); on install the installer lays the protocol canon there (`.forma/skills`), so a child session sees the protocol skills without a plugin.
- `AGENTS.md` is read natively; its candidates and budget are in "Root rules" above.
- Agent tools: `subagent`, `send_message`, `list_agents` (continuation is in "Isolation of nodes").
- The Host bundle `@formamindpro/dsh-forma-mind` carries the protocol automation: it delivers these rules, the deletion guard and the spend ledger. The installer only lays the bundle down in the zone; installing it into a profile is the human's step, never the installer's.

## Continuation of the same `Run` (Contract 4)

Continuing the same `Run` is not a new invocation but a continuation of the child: `send_message` to its session with the constraint `Kit` wrote. If the session has already ended, a continuation by id raises it again; the next task does not lose the execution context. Passing tasks through a repeated `subagent` is a new `Run`, not a continuation: the attempt count and the boundaries of §2 belong to `Kit`.

The host has no file hooks, so the bundle reacts to `tools/result` itself: a card file changed by a write or edit is checked by `check-board` and a red report becomes one line in the session; `project/extensions/**` is copied into the engine zones; a write to a graph source (including `project/cards/*/assets/`, while excluding `project/cards/*/work/`) schedules `.forma/scripts/auto-graphs.cjs touch` after five seconds of quiet; every call appends one line to the dashboard's tool-usage log. None of these reactions denies, delays or rewrites the call, and each failure leaves one line in `.dsh/.state`. The same guard holds a `Run` or `Verifier` child: writes to the law, the goal, a card other than its own, `card-move --to (done|close|accept|core-close)`, or outside `project/cards/card-NNN/work/` or the mounted RAM disk temp directory for `Verifier` are refused with the address, while `Intent` and `Kit` are not judged and an unnamed helper inherits the boundary of its parent. The main session is also reminded of the names on every step.

## Helpers and atomic cycle closing

- **`verifier` (`verifier.md`, low-effort helper):** read-only-on-workspace test and gate executor for `Core` and `Intent`. It runs requested suites and gates (Node suites, `check-board.cjs`, `check-ready.cjs`, `sync-engines.cjs --check`, `check-english-code.cjs`, `cargo test`), isolates temp outputs on the RAM disk when mounted (`FORMA_TEST_TMP` or `os.tmpdir()`), and returns strict JSON only.
- **Rust native-core profile (`run-protocol-rust.md`):** `Run` profile for building, testing, linting, and smoke-verifying `native/forma-core/` binaries with `CARGO_TARGET_DIR` redirected off the workspace.
- **Atomic cycle close (`core-close-cycle.cjs`):** `Core` closes a cycle's `done/` cards (with `assignee: "Core"`) through one atomic call: `node .forma/board/core-close-cycle.cjs --goal <goal-label> --verdict <reached|not-reached> --note "<grounds>" [--node-diag "<node>"] [--added "<tooling>"] <NNN...>`. It appends one row to `## Cycles` in `GOAL.md` without rewriting the goal image and invokes `card-move.cjs --to core-close`, rolling back `GOAL.md` byte-for-byte if card closing fails.

## Native `forma-core` acceleration

The host bundle guard (`lib/engine/lib/guard.mjs` via `lib/engine/lib/native-guard.mjs`) checks for `.forma/bin/forma-core.exe` (or `forma-core` on POSIX) before running the JS fallback. When present and not disabled via `FORMA_DISABLE_NATIVE=1`, it invokes `forma-core guard PreToolUse` synchronously for:

- quote-aware Bash/PowerShell AST lexing (quoted arrows and quoted command strings stay allowed; real redirections and destructive commands stay blocked);
- `kit-scope` enforcement (blocks `Kit` edits to product code while allowing bookkeeping directories);
- `PreToolUse` credential scanning (prohibition 15; blocks secret values outside `.env`, `.env.example`, and `project/VARS/credentials.md` without printing them);
- `Verifier` write restriction (only the active card's `work/` directory or the mounted RAM disk temp directory);
- `Run` clean-card read protection (blocks reading the raw board card when `work/task-clean.md` exists).

On missing binary, `FORMA_DISABLE_NATIVE=1`, timeout, spawn failure, or malformed output, the guard falls back transparently to the JS implementation (`protect.mjs` and `run-bounds.mjs`) with quote-aware arrow exclusions (`=>`/`->` are not treated as redirections), read-only `node -e` / `python -c` allowance (blocking only write-API invocations), and `Run`/`Verifier` boundaries (`card-move --to (done|close|accept|core-close)` and `Verifier` write destinations). Only delete-guard and write-law denials are eligible for the single-use unlock phrase; credential, `kit-scope`, `verifier`, `work/task-clean.md`, and `Run` boundary denials stay denied without consuming the unlock.

## Spend fields (§3) (Contract 5)

The spend source is `.dsh/.ledger/calls.jsonl`, written by the plugin from the `session/event` event of type `assistant/message`: `time`, `id`, `session`, `turn`, `step`, `provider`, `model`, `usage{inputTokens, outputTokens, cacheReadTokens, totalTokens}`. The record carries a call id `id` shaped `dsh-<session>-<turn>-<step>`; the spend line prints it backticked so the protocol's spend-line rule reads the call. The host returns the counters separately: `inputTokens` is the uncached input only, the cache is read and written in separate fields; their sum is the bill. The record carries no duration: the host returns none, so the line prints `unknown s` - the contract's "unknown, never zero" holds and no duration is estimated.

The spend line in `## History` is written by the caller right after the return: `parseUsage` in `.dsh/forma-adapter.cjs` yields `{tokens_in, tokens_out, cache_read, cache_write}` only from real data, otherwise `null`. The line is printed by `node .dsh/scripts/spend.cjs --last [--card NNN]`: `N tokens (R cache-read), O out, T s, `dsh-<id>``; a record without a usable id falls back to the sanitized `dsh-<session>-<turn>-<step>`, a record without a call key prints `id unknown`. No data - `unknown`, never zero and never an estimate.

The ledger record itself carries no card number: `--card NNN` resolves the card through the spend lines in `## History` of its board card (`.devtool/features/card-NNN-*.md`, including `done/`), keeping the calls those lines name; a card with no such line selects nothing, never the whole ledger.
## Deletion guard (§1, §2) (Contract 6)

The `forma-mind` plugin puts a guard on the tools that delete files and consults `.forma/rules/protected-paths.json`: a protected deletion is refused with the path and the reason. The code phrase "Отключи сенсорику" lifts the guard for one action and once - not for a session and not "until I say otherwise". A write guard covers the root law only - `AGENTS.md`, `CLAUDE.md`, `GOAL.md`; `PROJECT.md` (node defaults and routes) and `.dsh/rules/dsh-8.md` are written by the normal route, with ordinary file tools.

## The board and the card path (Contract 7)

The board is `.devtool/features/`; moving cards, budgets and the `status`/`assignee` sync - only with the scripts of `.forma/board/` (`card-move.cjs`, `check-board.cjs` and their neighbours). A card is never edited by hand in the zone.

## The Plumb (Contract 8)

The external executor, the selection and the threshold come from `PROJECT.md`. The local executor of this zone is the sub-agent profile `plumb` (`.dsh/agents/plumb.md`, its launchable address `opencode-go/deepseek-v4.1-flash$low` - a fact of the zone, kept by `gen-roles.cjs` beside the node defaults, not a registry row); the selector is `plumb: local | jev`, and on `jev` the main session runs `node .forma/plumb/plumb-run.cjs <card> --engine dsh --write` (its fallback prints `{"fallback":"local",...}` and the reading is then made by the local profile). Dispatching is as for the other engines, but the call goes out as a sub-agent: a separate child session receives the task and returns the result, and `Spec` decides. Another engine does not speak for `Plumb`.

## Preflight verification (Contract 9)

The install gate is `node .forma/verify/verify-install.cjs`: it reads the install manifest, finds this zone's `verify-profile.cjs` and asks it. An empty profile or an unaccepted answer is red, not "probably yes".

## Names reminder (§1, prohibition 20)

In speech to the human every functional key carries its human name: a card by the board headline, a route by its name from the `NAMES.md` registry, a law section and a prohibition by the registry name. A bare code is a defect of speech, not precision.

## Models per node

The table is the decision approved by the human on the project round; it is also the source of `nodeModels` in `.dsh/forma-adapter.cjs`, and the role mirror takes its addresses from here. <!-- k:dsh.node_defaults -->

| Node | Model | Effort |
| --- | --- | --- |
| `Intent` | `opencode-go/deepseek-v4.1-flash` | `max` |
| `Spec` | `opencode-go/deepseek-v4-pro` | `high` |
| `Kit` | `opencode-go/deepseek-v4.1-flash` | `high` |
| `Run` | `opencode-go/deepseek-v4.1-flash` | `high` |
| `Core` | `opencode-go/deepseek-v4-pro` | `high` |

The launch address is `<provider>/<model>$<effort>`; the project model registry (`project/config/models.json`) is a separate engine entry prepared by the protocol layer, the zone does not substitute it.

## Zone of edits

The zone edits itself: `.dsh/**` - roles, scripts, tests, §8, icons and the engine bundle; `.devtool/features/**` - the board. `AGENTS.md`, `.forma/**`, `.claude/**`, `project/config/**`, cards are not the engine's zone: they belong to the protocol and the project and are edited by their owners.

## Credentials

Credentials live by kind in exactly one place: site/project - `VARS/credentials.md`, environment - `.env` at the root; a card names a credential and its status, never its value (prohibition 15). The engine zone stores no values and prints none.

## Verification of this zone

```
node --check .dsh/forma-adapter.cjs
node .dsh/scripts/gen-roles.cjs --check
node .dsh/scripts/lint-agent-keys.cjs
node .forma/dashboard/lib/engines.cjs check dsh
node .dsh/tests/test-dsh-adapter.cjs
node .dsh/verify-profile.cjs --check
node .claude/scripts/sync-engines.cjs --check
```

Expected: the first six are green; `sync-engines --check` adds no findings to the baseline, and the findings inherited from the protocol or the project are named in the report rather than passed off as its own.
