@AGENTS.md

# 8. Engine architecture in OpenCode Harness

Protocol law lives in `AGENTS.md` (imported above, §§1–7). This file holds only OpenCode Harness wiring under `ENGINE-CONTRACT.md` (always `.forma/scripts/`).

* **Zone, roles & skills:** `.opencode/` (`opencode.json`, `.opencode/plugins/forma-hooks.mjs`, `.opencode/agents/{,on-demand/,run/}*.md` generated via `.forma/verify/gen-adapter-roles.cjs`); skills in `.forma/skills/`.
* **Main session start:** the main session is `Intent` -- as its mandatory first action on session open (before handling requests), read `.opencode/agents/on-demand/intent-session-start.md`.
* **Contracts (1–10):** `root-rules` (discipline: `@AGENTS.md` + `opencode.json` instructions), `isolation` (subagents + git worktree via `.forma/scripts/worktree-lane.cjs`), `role-delivery` (`session.created` -> `forma-hook-core.cjs` + `cli.cjs gate`), `call-continuation` (discipline: `--session <id>` / `--fork`, `sendMessage: false`), `spend-line` (`opencode.db` via `.opencode/scripts/spend.cjs` + `forma-adapter.cjs`), `deletion-guard` (`tool.execute.before` -> `forma-core guard PreToolUse`), `board-protocol` (`.forma/board/*`), `plumb`, `preflight` (`.opencode/verify-profile.cjs`, `engines.cjs check opencode`, `test-opencode-adapter.cjs`), `names-reminder` (`message.before` / `session.idle` via `forma-hook-core.cjs`).
* **Execution & continuation:** `opencode/*` and `opencode-go/*` dispatch through `.forma/scripts/dispatch-node.cjs` (`opencode run -m <provider/model> --auto`; direct `opencode run` blocked by guard). Continue same session via `--session <id>` (constraint only, no failure history); tool/model/prompt change forces reassembly.
* **Spend & tag:** SQLite `opencode.db` (v1/v2, non-overlapping `input`, missing -> `unknown`, never `0`). Engine tag: `opencode:`.
* **Constructive wiring:** `.opencode/plugins/forma-hooks.mjs` bridges hooks/guards/credentials (`forma-core` + JS fallback when `FORMA_DISABLE_NATIVE=1`) to `.forma/scripts/forma-hook-core.cjs`. Verify: `node .forma/verify/verify-install.cjs`, `node .forma/dashboard/lib/engines.cjs check opencode`, `node .opencode/scripts/gen-roles.cjs --check`, `node .opencode/tests/test-opencode-adapter.cjs`.

### The Plumb

Local `plumb` (`.opencode/agents/plumb.md`, `opencode-go/deepseek-v4.1-flash-fast`, read-only JSON) + external `node .forma/plumb/plumb-run.cjs <card> --engine opencode` with fail-closed `.forma/scripts/plumb-scrub.cjs` (fallback to local on refusal/error). Helpers (all 5, `omitClaudeMd: true`, strict JSON): `broker.md`, `archivist.md`, `asset-describer.md`, `plumb.md`, `executor.md`.

## Models per node

Mirrors `nodeModels` of `.opencode/forma-adapter.cjs`. <!-- k:opencode.node_defaults -->

| Node | Model | Effort |
| --- | --- | --- |
| `Intent` | `opencode-go/muse-ember-1.1` | `high` |
| `Spec` | `opencode-go/muse-ember-1.1` | `high` |
| `Kit` | `opencode-go/muse-ember-1.1` | `high` |
| `Run` | `opencode-go/muse-ember-1.1` | `medium` |
| `Core` | `opencode-go/muse-ember-1.1` | `high` |
