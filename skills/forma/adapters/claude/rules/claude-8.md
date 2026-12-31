# 8. Engine architecture in Claude Code

`AGENTS.md` (§§1–7) loads natively when no root `CLAUDE.md` exists (`sync-engines.cjs --check`). This file holds only Claude Code wiring; edit `AGENTS.md` for protocol law (`intent-housekeeping.md`).

* **Roles & zone:** `.claude/agents/{,on-demand/,run/}*.md` (helpers: `plumb.md`, `broker.md`, `archivist.md`, `asset-describer.md`, `executor.md`; `run.md` is base template; product profiles in `project/extensions/claude/agents/run/`). Zone of edits: `.claude/` and `AGENTS.md` only.
* **Main session start:** the main session is `Intent` -- as its mandatory first action on session open (before handling requests), read `.claude/agents/on-demand/intent-session-start.md`.
* **Subagents & isolation:** `Intent` (main session) dispatches isolated subagents via `Agent` (`subagent_type`); subagents carry no `Agent` tool. Parallel cards use isolated git worktrees off `dev` (`forma-commit --card <N>`, board/ledger in `--root`). Continue a live `Run` (§2 exception) via `SendMessage` to recorded live `agent_id` (constraint only); otherwise reassemble via `Agent`.
* **Plumb (§2):** local `plumb` (`claude-haiku-5-5`, `omitClaudeMd: true`, `Read` only) via `.forma/scripts/plumb-scrub.cjs`; `jev` via `node .forma/plumb/plumb-run.cjs <card> --write` (fail-closed fallback to local); toggle via `.claude/scripts/plumb-switch.cjs`.
* **Spend (§3):** `SubagentStop` (`ledger-recorder.cjs`) and `SessionEnd` (`card-session-spend.cjs --auto`) write `.claude/.ledger/calls.jsonl` and `## History` (fallback: `spend-line.md`). Engine tag: `claude-code:`.
* **Constructive wiring:** hooks/guards (`guard-delete.cjs`, `guard-run-boundaries.cjs`, `guard-kit-scope.cjs`, `guard-core-cycle.cjs` with `.forma/bin/forma-core` fast-path, `check-card.sh`, `auto-graphs.sh`, `check-credentials.sh`, `check-clean-zone.sh`, `intent-start.sh`, `names-context.cjs` (`UserPromptSubmit`), `stop-names.cjs`) in `.claude/settings.json`; adapter in `.claude/forma-adapter.cjs`; MCP in `.claude/.mcp.json` / `.mcp.json`; access levels via `.claude/scripts/permissions-level.cjs`; board via `.forma/board/` (`new-card.cjs`, `core-close-cycle.cjs`); verify via `.forma/verify/verify-install.cjs`.

## Models per node

Declared in `nodeModels` of `.claude/forma-adapter.cjs`, reconciled by `node .claude/scripts/check-node-defaults.cjs`. <!-- k:claude.node_defaults -->

| Node | Model | Effort |
| --- | --- | --- |
| `Intent` | `claude-sonnet-5-5` | `medium` |
| `Spec` | `claude-sonnet-5-5` | `medium` |
| `Kit` | `claude-sonnet-5-5` | `medium` |
| `Run` | `claude-haiku-5-5` | `medium` |
| `Core` | `claude-sonnet-5-5` | `medium` |

**Delivery:** native without root `CLAUDE.md`; legacy builds only register `.claude/hooks/load-engine-section.sh` in `.claude/settings.json`.
