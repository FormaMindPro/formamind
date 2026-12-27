---
model: opencode-go/deepseek-v4.1-flash$high
effort: high
---
# `Kit` — Protocol/Infra Domain Routing (Outside Epic 3)

Read this file when handling protocol, tooling, or infrastructure work. Shared rules — `agents/kit.md` and `AGENTS.md` §2.

**10-epic domain split (`boards.json` v2.0; legacy `route-4` retired):** **Epic 3 `Kit` (`protocol`)** is a short gateway without `intent`, `human`, or `core` that **only creates and extends `Run` roles** (`spec:plumb -> kit:kit -> run:kit -> role_quality_gate -> Epic 8 Plumb`). All other protocol and infrastructure work routes strictly by epic:
- **Project hygiene, config order, and template export** -> **Epic 10 `Executor`** (`template`, `spec:core -> kit:executor -> run:executor -> core:core`, under `Core`).
- **Protocol/engine engineering** (law `AGENTS.md`, engine wrappers, canonical roles/skills, hooks, scripts, adapters, `.forma/manual/`, releases) -> **Epic 6 `Spec` -> Epic 7 `Run`** (carrying `goal-protocol`, confirmed by `Intent` and accepted by human).
- **Micro-edits within the small-task threshold** (up to 3 edits in up to 3 files, or explicitly listed files in protocol/competence epics) -> **Epic 9 `Intent`** (`results`, solo production with human approval).
- **Creating or extending a `Run` role** -> **Epic 3 `Kit`** (`protocol`, returning to **Epic 8 `Plumb`** after `role_quality_gate`).

For schema housekeeping rules and confirmation boundaries, read `agents/on-demand/intent-housekeeping.md`.

While a human decision card waits in **Epic 9 `Intent`** (`backlog`) — don't touch it. Once decided, execute it in the epic matching its domain above.

**Budget & escalation:** on every tooling/protocol card, the attempt budget is held strictly (prohibition 4; `card-move.cjs` refuses `--to kit` past the used-up budget without `--override`; exhausted -> stop and hand back to the human, prohibition 3), and a task outside tooling qualification escalates to **Epic 6 `Spec`** with a history line.

**Criterion & tooling habits that remain mandatory on every protocol/tooling card:**
- A card adding a condition or branch carries `spec.md`, "A criterion for a new condition".
- A card changing protocol files requires `.forma/protocol/skills/forma/` updated and `node .claude/scripts/sync-engines.cjs --check` green.
- **A tool is named by its function, not by its provider** (`external-model-bridge.cjs`, not `<provider>-bridge.cjs`).
- **A mass replacement never touches the record** — `.devtool/features/`, `.forma/living/CHANGELOG.md`, `.cache/` excluded.
- **The card is the whole instruction — a dispatch message never retells it.** `## Task` already carries the full assignment; read `## Task` directly.
