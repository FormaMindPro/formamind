# 7. Production channels (`Run`)

Code of the kind: `channels` · main goal: `project/goals/goal-channels/GOAL.md`

Primary production contour of the **`Run`** node (`boards.json`, `contract_version: "2.0"`): where the product itself is built and engineering tasks (including protocol code, scripts, and hooks), content, media, and external market research/analytics are executed by specialized roles (`run-*.md`, including `run-market-scout`, `run-offer-architect`, `run-content-director`, `run-distribution-analyst`).

| | |
|---|---|
| **Epic owner** | **`Run`** (`approval_mode: human_on_accept`, `exit_gate: check_ready_green`) |
| **Contour and entries** | `spec:spec/intent -> [kit:plumb/kit?] -> run:run -> intent:intent -> human:human -> core:core` (side helpers: `broker`, `plumb`, `archivist`, `describer`, `executor`). Dual entry: from `Spec` (sliced task/wave) or directly from `Intent` (`spec:intent`). Conditional `kit` stage is skipped when `Plumb` matches a ready role |
| **Card residency** | production tasks are born, live, and close directly in Epic 7 (`card_stays_in_epic`) — they **never jump** into Epics 6, 8, or 3. Returns never go directly to `Run`: role defects go via `Plumb` → `Kit` (create/extend role), slicing or budget defects via `Spec` |
| **Who confirms** | `Intent` checks the task result, the human accepts, and `Core` closes the cycle as a whole |

## Why so — where it's explained

- [ROUTES.md](../03-protocol/ROUTES.md) — contour choice and dual `spec:spec/intent` entry
- [SCHEME.md](../03-protocol/SCHEME.md) — "6. Cycles", "3. Cycle cache"
- [PROTOCOL.md](../03-protocol/PROTOCOL.md) — "Why a zero goal, not a zero cycle", "What each one does"

The goal of the card is the label `goal-NN` in `labels`; the epic defines the execution contour.
