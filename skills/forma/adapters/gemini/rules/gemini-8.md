@AGENTS.md

# 8. Engine architecture in Antigravity

Protocol law lives in `AGENTS.md` (imported above, §§1–7). This file holds only Antigravity wiring under `ENGINE-CONTRACT.md`.

* **Zone, roles & MCP:** `.agents/plugins/forma/` (`plugin.json`, `agents/{,on-demand/,run/}*.md` — generated mirrors, never hand-edited; `run.md` is base template; skills in `.forma/skills/`). MCP: `.agents/mcp_config.json`, `.agents/plugins/forma/mcp_config.json`.
* **Main session start:** the main session is `Intent` -- as its mandatory first action on session open (before handling requests), read `.agents/plugins/forma/agents/on-demand/intent-session-start.md`.
* **Execution & isolation (C2):** Mode 2 registers roles via `define_subagent` and runs isolated waves via `invoke_subagent` (parallel edits in git worktrees off `dev`, board/ledger in `--root`; solo only on human override or approved Epic 9 `Intent`). Mode 1 fallback (`invoke_subagent` absent) is gated by `.agents/.state/capabilities.json` (`new-card.cjs`).
* **Continuation (C4):** `send_message` (`Recipient: <conversationId>`) carries plain-text `Kit` constraint only; verify liveness via `manage_subagents(Action: 'list')` and `.agents/.ledger/calls.jsonl`, else reassemble via `invoke_subagent`.
* **Spend (C5):** `PostInvocation` (`post-invocation.cjs`) logs `.agents/.ledger/calls.jsonl`; caller writes `## History` via `node .forma/scripts/card-subagent-spend.cjs <card> <conversationId> [--write]` (missing -> `unknown`, fallback `spend-line.md`). Engine tag: `gemini:`.
* **Constructive wiring (C3, C6, C9, C10, §5 P15–16):** hooks/guards (`forma-hook.cjs`, `guard-delete.cjs`, `guard-write-boundaries.cjs`, `guard-subagent-card.cjs`, `guard-core-cycle.cjs` with `.forma/bin/forma-core.exe` fast-path, `check-write-safety.cjs` -> `credentials-zone.cjs`, `post-invocation.cjs`, `stop-names.cjs`) live in `.agents/hooks.json` and `.agents/forma-adapter.cjs`. Main session = `Intent` (`intent-session-start.md`, `intent.md`, `cli.cjs gate|backlog`). Verify: `node .forma/verify/verify-install.cjs` (`.agents/verify-profile.cjs`) and `node .agents/tests/test-gemini-adapter.cjs`.

### The Plumb

Local `plumb` (`.agents/plugins/forma/agents/plumb.md`: `gemini-4-hydrogen`, read-only JSON) runs after fail-closed `node .forma/scripts/plumb-scrub.cjs <card>`. External `jev`: `node .forma/plumb/plumb-run.cjs <card> --engine gemini` (fallback to local on refusal/error). Helper `broker` (`broker.md`, `gemini-flash-lite`) is read-only inventory.

## Models per node

Mirrors `nodeModels` of `.agents/forma-adapter.cjs` (reconciled by `node .claude/scripts/check-node-defaults.cjs`). <!-- k:gemini.node_defaults -->

| Node | Model | Effort |
| --- | --- | --- |
| `Intent` | `gemini-4-hydrogen` | `medium` |
| `Spec` | `gemini-4-hydrogen` | `high` |
| `Kit` | `gemini-4-hydrogen` | `medium` |
| `Run` | `gemini-4-hydrogen` | `low` |
| `Core` | `gemini-4-hydrogen` | `high` |
