@AGENTS.md

# 8. Engine architecture in OpenCode Harness

The protocol is `AGENTS.md` (imported above, sections 1-7, single source of truth). This file adds only OpenCode Harness host facts under `ENGINE-CONTRACT.md` without overriding sections 1-7.

* **Architecture:** hybrid plugin adapter (`opencode.json` + `.opencode/plugins/forma-hooks.mjs` + `.opencode/agents/*.md` + SQLite `opencode.db`).
* **Zone:** `.opencode/`
* **Roles:** `.opencode/agents/*.md`, `.opencode/agents/on-demand/*.md`, and `.opencode/agents/run/*.md` (68 canonical roles generated from `core/agents-canon/` via `.forma/verify/gen-adapter-roles.cjs`, never hand-edited).
* **Skills:** `.forma/skills/` (shared neutral canon; OpenCode also discovers project skills automatically).
* **Runtime scripts:** always `.forma/scripts/` (never hardcoded `.claude/scripts/`).

## Contract Status Matrix (1-10)

| # | Contract | Status | Grounding |
| --- | --- | --- | --- |
| 1 | `root-rules` | `discipline` | `AGENTS.md` imported above; OpenCode exposes `instructions` in `opencode.json`, live first-turn marker turn deferred to `dispatch-node.cjs`. |
| 2 | `isolation` | `constructive` | Primary/subagent roles (`explore`, `general`, generated `.opencode/agents/*.md`) and SQLite `worktree` table (`strategy: "git"`). Parallel waves follow `.forma/scripts/worktree-lane.cjs`. |
| 3 | `role-delivery` | `constructive` | `plugins/forma-hooks.mjs` wires `session.created` to `forma-hook-core.cjs` (`SessionStart` + `.forma/i18n/cli.cjs gate`). |
| 4 | `call-continuation` | `discipline` | CLI exposes `--session <id>` / `--fork`; no standalone live-child messaging tool verified (`capabilities.sendMessage: false`). Any change to tools, model, or prompt triggers reassembly (variant B). |
| 5 | `spend-line` | `constructive` | Verified `opencode.db` schema (`session_v2`/`session_message` and `session`/`message`) read via `.opencode/scripts/spend.cjs` and `forma-adapter.cjs`. |
| 6 | `deletion-guard` | `constructive` | `plugins/forma-hooks.mjs` wires `tool.execute.before` to `.forma/bin/forma-core guard PreToolUse` with JS fallback (`FORMA_DISABLE_NATIVE=1`). |
| 7 | `board-protocol` | `constructive` | Board mutations use only `.forma/board/new-card.cjs`, `card-move.cjs`, `check-board.cjs`, and `core-close-cycle.cjs`. |
| 8 | `plumb` | `constructive` | Local helper `plumb` (`.opencode/agents/plumb.md`) plus `.forma/plumb/plumb-run.cjs <card> --engine opencode` with fail-closed `.forma/scripts/plumb-scrub.cjs`. |
| 9 | `preflight` | `constructive` | `.opencode/verify-profile.cjs`, `engines.cjs check opencode`, and `.opencode/tests/test-opencode-adapter.cjs`. |
| 10 | `names-reminder` | `constructive` | `plugins/forma-hooks.mjs` wires `message.before` (`names-context.cjs`) and `session.idle` (URL-safe `stop-names.cjs`) via `forma-hook-core.cjs`. |

## Execution & Continuation (Contracts 2, 4)

* **Dispatch transport:** `opencode/*` and `opencode-go/*` route through `.forma/scripts/dispatch-node.cjs` (`opencode run -m <provider/model> --auto`). Direct `opencode run` calls are blocked by `forma-core guard PreToolUse` to prevent bypassing the dispatcher; read-only probes (`--version`, `--help`, `models`, `auth`, `db`, `export`, `debug`) remain allowed.
* **Subagents & worktree:** `capabilities.subagents: true`, `isolation.worktree: true` (git strategy observed in OpenCode DB; live parallel-wave runs remain verified via `dispatch-node.cjs`).
* **Continuation:** pass `--session <id>` for plain-text constraint correction on the same session; never append failure history (prohibition 7).

### The Plumb (Contract 8)

* **Local executor:** helper `plumb` (`.opencode/agents/plumb.md`, model `opencode-go/deepseek-v4.1-flash-fast`, read-only JSON output). Note: `omitClaudeMd` is not a native OpenCode agent field; isolation is enforced by role prompt and permission rules.
* **Scrubbing & fallback:** fail-closed via `.forma/scripts/plumb-scrub.cjs` (or native `forma-core scrub`). On scrub refusal, missing key, or external error, fall back to local `plumb` and record the reason in `## History`.
* **History line:** written with tag `opencode:`.

### The Broker & Executor (helpers)

* **Broker:** `.opencode/agents/broker.md` (read-only resource inventory; never prints secret values, prohibition 15).
* **Executor:** `.opencode/agents/executor.md` (14-field JSON `suite | dossier | graph`; prefer model-free `.forma/scripts/executor-run.cjs`).

## Models per node

Defaults live in `nodeModels` of `.opencode/forma-adapter.cjs`; this table mirrors them: <!-- k:opencode.node_defaults -->

| Node | Model | Effort |
| --- | --- | --- |
| `Intent` | `opencode-go/deepseek-v4.1-flash` | `high` |
| `Spec` | `opencode-go/deepseek-v4-pro` | `high` |
| `Kit` | `opencode-go/deepseek-v4.1-flash` | `high` |
| `Run` | `opencode-go/deepseek-v4.1-flash-fast` | `medium` |
| `Core` | `opencode-go/deepseek-v4-pro` | `high` |
| `plumb` | `opencode-go/deepseek-v4.1-flash-fast` | `low` |
| `broker` | `opencode-go/deepseek-v4.1-flash-fast` | `low` |
| `archivist` | `opencode-go/deepseek-v4.1-flash-fast` | `low` |
| `asset-describer` | `opencode-go/deepseek-v4.1-flash-fast` | `low` |
| `executor` | `opencode-go/deepseek-v4.1-flash-fast` | `low` |

## Spend fields (Contract 5)

* **Storage:** SQLite `opencode.db` (v2 `session_v2`/`session_message`, v1 `session`/`message`) and `opencode export <id> --sanitize`.
* **Token semantics:** `tokens = { input, output, reasoning, cache: { read, write } }` where `input` is non-overlapping (uncached input only). Duration is `(time.completed - time.created) / 1000` in seconds.
* **Line format (`opencode:` required):** `Node, YYYY-MM-DD: attempt, N tokens (R cache-read), O out, T s, \`opencode-<id>\` -- opencode: <summary>.`
* Missing counters or absent DB stay `unknown`, never `0`.

## Hooks, guards & safety (Contracts 6, 10; prohibitions 15, 16)

`.opencode/plugins/forma-hooks.mjs` bridges `tool.execute.before` (`forma-core guard PreToolUse`), `tool.execute.after` (`forma-core scrub --mode all`), `session.created` (`cli.cjs gate`), `message.before` (`names-context.cjs`), and `session.idle` (`stop-names.cjs`) to `.forma/scripts/forma-hook-core.cjs`. Setting `FORMA_DISABLE_NATIVE=1` switches guards to pure JS fallback. Secret values live only in `.env` and `project/VARS/credentials.md` and are never printed.

## Preflight Verification (Contract 9)

Verify with `node .forma/verify/verify-install.cjs`, `node .forma/dashboard/lib/engines.cjs check opencode`, `node .opencode/scripts/gen-roles.cjs --check`, and `node .opencode/tests/test-opencode-adapter.cjs`.
