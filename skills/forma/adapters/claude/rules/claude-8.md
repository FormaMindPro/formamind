# 8. Engine architecture in Claude Code

`AGENTS.md` (§§1–7) is read natively by Claude Code when no root `CLAUDE.md` exists. This file holds only Claude Code–specific wiring; nothing here overrides `AGENTS.md`.

* **Root rules:** `AGENTS.md` is the single source of law (§§1–7). Edit `AGENTS.md` for protocol rules; edit this file only for Claude Code machinery (`intent-housekeeping.md`).
* **Agent definitions:** `.claude/agents/*.md` and `.claude/agents/on-demand/*.md` (role directory for bare filenames). Helpers outside the five nodes: `plumb.md`, `broker.md`, `archivist.md`, `asset-describer.md`, and `executor.md` (`claude-haiku-5-5`, modes `suite | dossier | graph`, strict JSON; prefer zero-token `node .forma/scripts/executor-run.cjs` for `suite`; temp output in `project/cards/card-NNN/work/` or `FORMA_TEST_TMP`). `Core` closes cycles via `.forma/board/core-close-cycle.cjs` and delegates missing/stale suite runs or grounded dossiers to `executor`. **Run catalog:** `.claude/agents/run/*.md` (25 pure protocol profiles); product-only profiles live in `project/extensions/claude/agents/run/` (synced by `.forma/extensions/extensions.cjs`) and `PROJECT.md`. `run.md` is the base template, never a selectable role.
* **Execution:** Subagents run via `Agent` (`subagent_type`), held only by the main session (`Intent`). Subagents carry no `Agent` tool: `Kit` returns the six-unit kit to `Intent`, which launches `Run` (exception: `route-4`, where `Kit` executes directly). Parallel cards run in isolated git worktrees off `dev`, committing explicit card paths (`forma-commit --card <number>`); board, `JOURNAL.md`, and ledger stay in `--root`; merges to `dev` serialize.
* **Continuation of the same `Run` (§2 exception):** `SendMessage` addressed to the live `agent_id` (`spend-line.md`), held only by `Intent`. Two gates before option A: `agent_id` recorded, and call still live; otherwise reassemble via option B (`Agent`). Only `Kit`'s written correction travels — tools, role, and model never change underneath.
* **The Plumb (§2):** Local executor is `plumb` (`.claude/agents/plumb.md`: `claude-haiku-5-5`, `omitClaudeMd: true`, `Read` only), invoked by `Intent` via `Agent` after `node .forma/scripts/plumb-scrub.cjs <card>`. Settings (`plumb: local | jev`, thresholds) live in `project/config/PROJECT.md`.
* **`jev`:** When `plumb: jev`, `Intent` runs `node .forma/plumb/plumb-run.cjs <card> --write` (self-scrubbing via `plumb-scrub.cjs`, OpenRouter Decisions API `typesafe/jev-1.14` through `external-model-bridge.cjs`). On missing `OPENROUTER_API_KEY`, bridge error, or scrub refusal it prints `{"fallback":"local","reason":...}` and exits `0` without writing a line — `Intent` then dispatches local `plumb` with scrub and records `local`. `node .claude/scripts/plumb-switch.cjs` toggles only the selector in `PROJECT.md` (requires key; never sets limits/thresholds).
* **Automatic spend & `Intent` recording (§3, `ECONOMY.md`):** `SubagentStop` hook runs `.claude/scripts/ledger-recorder.cjs` (writes `.claude/.ledger/calls.jsonl` + deduplicated spend lines in `## History`; errors log to `.claude/.ledger/errors.log`). `SessionEnd` hook runs `.claude/scripts/card-session-spend.cjs --auto`. Manual commands in `on-demand/spend-line.md` are fallback only. Engine tag: `claude-code:`.
* **MCP configuration:** `.claude/.mcp.json` and `.mcp.json`.
* **Access levels:** `minimal | standard | site | full` (`малый | средний | сайт | полный`), defined in `.claude/permission-levels.json`, applied into `.claude/settings.local.json` by `node .claude/scripts/permissions-level.cjs <level>` (state in gitignored `.claude/permission-level.state.json`). Applied only on the human's word; never raised silently.
* **Hooks (`.claude/settings.json`):**
  - `PreToolUse`: `.claude/hooks/guard-delete.cjs` (primary §2 delete guard), `.claude/hooks/guard-run-boundaries.cjs` (write law, `Run`/`executor` `card-move` blocks, `executor` isolation to `work/` or `FORMA_TEST_TMP`, `dispatch-node.cjs` checks), `.claude/hooks/guard-kit-scope.cjs`, `.claude/hooks/guard-core-cycle.cjs` (delegates to `.forma/rules/guard-core-cycle.cjs`).
  - `PostToolUse`: `.claude/hooks/check-card.sh` (`check-board.cjs` on `.devtool/features/` writes), `.claude/hooks/auto-graphs.sh` (dirty graphs + asset indexing, skipping `work/`), `.claude/hooks/check-credentials.sh`, `.claude/hooks/check-clean-zone.sh`.
  - Session/prompt: `intent-start.sh` (`SessionStart` — delivers `intent.md` + `intent-session-start.md`, triggers `broker-sync.cjs`, `archivist-sync.cjs`, `broker-preset.cjs --check --no-probe`, shows dashboard link), `names-context.cjs` (`UserPromptSubmit`), `stop-names.cjs` (`Stop`), `check-ready.sh`.
  - When `.forma/bin/forma-core` (`forma-core.exe`) is present and `FORMA_DISABLE_NATIVE!=1`, `guard-delete.cjs` and `guard-run-boundaries.cjs` use it as a fast path with transparent JS fallback.
* **Main session = `Intent` (§1):** Create cards only via `node .forma/board/new-card.cjs`.
* **Zone of edits:** Claude Code edits `.claude/` and shared `AGENTS.md` only; divergences in other engine zones are reported, never hand-edited (`intent-housekeeping.md`).

## Models per node

Declared in `nodeModels` of `.claude/forma-adapter.cjs`; this table is its view, reconciled by `node .claude/scripts/check-node-defaults.cjs`. `PROJECT.md` "Node defaults" is an aggregate summary only. <!-- k:claude.node_defaults -->

| Node | Model | Effort |
| --- | --- | --- |
| `Intent` | `claude-sonnet-5-5` | `medium` |
| `Spec` | `claude-sonnet-5-5` | `medium` |
| `Kit` | `claude-sonnet-5-5` | `medium` |
| `Run` | `claude-haiku-5-5` | `medium` |
| `Core` | `claude-sonnet-5-5` | `medium` |

**Delivery.** Without a root `CLAUDE.md`, Claude Code loads `AGENTS.md` (§§1–7) and this file natively (`sync-engines --check` flags a root `CLAUDE.md`). Only on legacy builds lacking native reading register `.claude/hooks/load-engine-section.sh` (`startup|resume|clear`) in `.claude/settings.json`.
