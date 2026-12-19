# 8. Engine architecture in DeepSeek Harness

Eighth section of the law for DeepSeek Harness (zone `.dsh`). Sections 1–7 live in `AGENTS.md` and are not repeated here. Bracketed numbers reference `ENGINE-CONTRACT.md`. Verify via `node .dsh/tests/test-dsh-adapter.cjs` and `node .forma/dashboard/lib/engines.cjs check dsh`.

## Root rules (Contract 1: constructive)

The host reads `AGENTS.md` natively (root down to cwd; `CLAUDE.md` only if `AGENTS.md` is absent; 65,536-byte chain budget). It does not expand `@path` imports or `.claude/rules/`. `.dsh/rules/dsh-8.md` is delivered by the `forma-mind` plugin alongside native `AGENTS.md`. No root `CLAUDE.md` is permitted (`sync-engines --check` reports it).

## Isolation of nodes (Contract 2: constructive, worktree gap declared)

Full (non-degraded) mode via `subagent` (isolated child context; parent gets returned result only) and `send_message` (instruct live child or resume sleeping session by id). `list_agents` shows turn state (`running`/`inactive`), not task verdict. Parallel waves invoke multiple `subagent` calls in one turn.

## Main session = `Intent` (§1) (Contract 3: constructive)

On `agent.created`, `forma-mind` delivers `intent.md` and `intent-session-start.md` (start gates, backlog digest, newer-version notice, RAM-disk line), spawns non-blocking background syncs (`.forma/scripts/broker-sync.cjs --bg --ttl-hours 12`, `.forma/scripts/archivist-sync.cjs --bg --event idle`, `.forma/scripts/broker-preset.cjs --check --no-probe --json`), and raises the dashboard via `.forma/dashboard/ensure-running.js` once per main session (failures log to `.dsh/.state/dashboard.log`).

## Host facts

- No file hooks; plugin `@formamindpro/dsh-forma-mind` handles session events (`plugin_manager install_bundle`, profile `desktop`; zone bundle `.dsh/plugins/forma-dashboard/`).
- Sessions are zstd-JSONL at `~/.dsh/sessions/<workspace-key>/<session-id>/session.v4.jsonl.zstd`; CLI is `dsh` (`resources/runtime/cli/bin/dsh.cmd`).
- `.dsh/skills` is the native project skills root (priority 100), seeded from `.forma/skills`.
- Agent tools: `subagent`, `send_message`, `list_agents`. Installer lays down bundles only; profile install is the human's step.

## Continuation of the same `Run` (Contract 4: constructive)

Continue a live `Run` with `send_message` carrying `Kit`'s written constraint; a repeated `subagent` call is a new `Run` attempt (§2). On `tools/result`, `forma-mind` checks edited cards via `check-board`, syncs `project/extensions/**`, schedules `auto-graphs.cjs touch` (skipping `project/cards/*/work/`), and logs tool usage without blocking (failures log to `.dsh/.state`). The guard restricts `Run`/`Verifier` from law/goal/other cards, `card-move --to done|close|accept|core-close`, and writes outside `project/cards/card-NNN/work/` or `FORMA_TEST_TMP` for `Verifier`; main session receives the names reminder every step.

## Helpers and atomic cycle closing

- `executor` (`executor.md`, low effort): unified Core helper (modes `suite | dossier | graph`, temp output in `FORMA_TEST_TMP` or `os.tmpdir()`).
- `run-protocol-rust.md`: `Run` profile for `native/forma-core/` builds/tests with off-workspace `CARGO_TARGET_DIR`.
- Atomic close: `node .forma/board/core-close-cycle.cjs --goal <goal-label> --verdict <reached|not-reached> --note "<grounds>" [--node-diag "<node>"] [--added "<tooling>"] <NNN...>` (updates `## Cycles` in `GOAL.md`, closes cards via `core-close`, rolls back byte-for-byte on failure).

## Native `forma-core` acceleration

`lib/engine/lib/guard.mjs` (`native-guard.mjs`) invokes `.forma/bin/forma-core` (`forma-core.exe`) synchronously when present and `FORMA_DISABLE_NATIVE!=1` for quote-aware Bash/PowerShell lexing, `kit-scope`, `PreToolUse` credential scanning (prohibition 15), `Verifier` write isolation, and `Run` clean-card read protection (`work/task-clean.md`). Missing binary, timeout, or error falls back transparently to JS (`protect.mjs`, `run-bounds.mjs`). The one-use unlock phrase applies only to delete-guard and write-law denials, never credentials, `kit-scope`, `verifier`, or `Run` boundaries.

## Spend fields (§3) (Contract 5: constructive)

Source: `.dsh/.ledger/calls.jsonl` written from `assistant/message` events (`time`, `id`, `session`, `turn`, `step`, `provider`, `model`, `usage{inputTokens,outputTokens,cacheReadTokens,totalTokens}`). Call id format: `dsh-<session>-<turn>-<step>` (backticked in spend lines). `inputTokens` is uncached input; cache read/write are separate. Host returns no duration, so spend lines record `unknown s` (never `0` or estimates). `node .dsh/scripts/spend.cjs --last [--card NNN]` formats `N tokens (R cache-read), O out, T s, \`dsh-<id>\`` via `.dsh/forma-adapter.cjs` (`parseUsage`), resolving `--card` through `## History` spend lines.

## Deletion guard (§1, §2) (Contract 6: constructive)

`forma-mind` checks `.forma/rules/protected-paths.json` before destructive commands and blocks protected paths with address and reason. "Отключи сенсорику" lifts it once. Write guard covers `AGENTS.md`, `CLAUDE.md`, `GOAL.md`; `PROJECT.md` and `dsh-8.md` follow normal route edits.

## The board and the card path (Contract 7: constructive)

Board lives at `.devtool/features/`. Mutate cards, budgets, and `status`/`assignee` only through `.forma/board/` scripts (`card-move.cjs`, `check-board.cjs`, etc.), never by hand.

## The Plumb (Contract 8: constructive)

Selector (`plumb: local | jev`) and thresholds come from `PROJECT.md`. Local executor: `plumb` (`.dsh/agents/plumb.md`, `opencode-go/deepseek-v4.1-flash$low`). On `jev`, `Intent` runs `node .forma/plumb/plumb-run.cjs <card> --engine dsh --write`; on `{"fallback":"local",...}`, invoke local `plumb` via `subagent` and hand readings to `Spec`.

## Preflight verification (Contract 9: constructive)

Install gate: `node .forma/verify/verify-install.cjs` (reads manifest and runs `.dsh/verify-profile.cjs`).

## Names reminder (§1, prohibition 20) (Contract 10: constructive)

Every functional key in speech to the human carries its human name (`Card-NN "Title"`, route/law/prohibition names from `NAMES.md`).

## Models per node

The table is the decision approved by the human on the project round; it is also the source of `nodeModels` in `.dsh/forma-adapter.cjs`, and the role mirror takes its addresses from here. <!-- k:dsh.node_defaults -->

| Node | Model | Effort |
| --- | --- | --- |
| `Intent` | `opencode-go/deepseek-v4.1-flash` | `max` |
| `Spec` | `opencode-go/deepseek-v4-pro` | `high` |
| `Kit` | `opencode-go/deepseek-v4.1-flash` | `high` |
| `Run` | `opencode-go/deepseek-v4.1-flash` | `high` |
| `Core` | `opencode-go/deepseek-v4-pro` | `high` |

Launch address format: `<provider>/<model>$<effort>`. Project `project/config/models.json` is managed separately by the protocol layer.

## Zone of edits

Zone edits `.dsh/**` and `.devtool/features/**` only. `AGENTS.md`, `.forma/**`, `.claude/**`, `project/config/**`, and card folders belong to their owners.

## Credentials

Site/project: `VARS/credentials.md`; environment: `.env` at root. Cards name credentials and status only, never values (prohibition 15).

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

First six expected green; report any inherited `sync-engines --check` baseline findings distinctly.
