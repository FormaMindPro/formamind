# 8. Engine architecture in DeepSeek Harness

Zone `.dsh` wiring under `ENGINE-CONTRACT.md`; §§1–7 live in `AGENTS.md`. Zone of edits: `.dsh/**` and `.devtool/features/**` only.

## Root rules
Host reads `AGENTS.md` natively (no root `CLAUDE.md`, no `@path` expansion); plugin `@formamindpro/dsh-forma-mind` delivers `.dsh/rules/dsh-8.md`. Skills: `.dsh/skills` (seeded from `.forma/skills`).
## Isolation of nodes
Full mode via `subagent`, `send_message` (live continuation / §2 exception), and `list_agents` (worktree gap declared). Helpers: `executor.md`, `run-protocol-rust.md`.
## Main session = `Intent`
The main session is `Intent` -- as its mandatory first action on session open (before handling requests), read `.dsh/agents/on-demand/intent-session-start.md`. On `agent.created`, `forma-mind` delivers `intent.md` + `intent-session-start.md`, spawns `broker-sync.cjs`/`archivist-sync.cjs`/`broker-preset.cjs`, and raises dashboard via `.forma/dashboard/ensure-running.js`.
## Spend fields
`.dsh/.ledger/calls.jsonl` (`dsh-<session>-<turn>-<step>`, uncached `inputTokens`, duration `unknown s`); formatted by `node .dsh/scripts/spend.cjs` via `.dsh/forma-adapter.cjs`. Engine tag: `dsh:`.
## Deletion guard
`forma-mind` (`lib/engine/lib/guard.mjs` + `.forma/bin/forma-core` fast-path with JS fallback) enforces `.forma/rules/protected-paths.json`, write law, `kit-scope`, `Run`/`Executor` isolation, credentials (`VARS/credentials.md`/`.env`), and names reminder (C10).
## The board and the card path
Mutate `.devtool/features/` only via `.forma/board/*` (`card-move.cjs`, `check-board.cjs`, `core-close-cycle.cjs`).
## The Plumb
Local `.dsh/agents/plumb.md` (`opencode-go/deepseek-v4.1-flash$low`); `jev` via `node .forma/plumb/plumb-run.cjs <card> --engine dsh --write` with local fallback.
## Preflight verification
`node .forma/verify/verify-install.cjs` (runs `.dsh/verify-profile.cjs`).

## Models per node
The table is the decision approved by the human on the project round; source of `nodeModels` in `.dsh/forma-adapter.cjs` (`<provider>/<model>$<effort>`). <!-- k:dsh.node_defaults -->

| Node | Model | Effort |
| --- | --- | --- |
| `Intent` | `opencode-go/deepseek-v4.1-flash` | `max` |
| `Spec` | `opencode-go/deepseek-v4-pro` | `high` |
| `Kit` | `opencode-go/deepseek-v4.1-flash` | `high` |
| `Run` | `opencode-go/deepseek-v4.1-flash` | `high` |
| `Core` | `opencode-go/deepseek-v4-pro` | `high` |

## Verification of this zone
`node --check .dsh/forma-adapter.cjs`, `node .dsh/scripts/gen-roles.cjs --check`, `node .dsh/scripts/lint-agent-keys.cjs`, `node .forma/dashboard/lib/engines.cjs check dsh`, `node .dsh/tests/test-dsh-adapter.cjs`, `node .dsh/verify-profile.cjs --check`, `node .claude/scripts/sync-engines.cjs --check`.
