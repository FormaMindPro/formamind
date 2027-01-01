---
model: opencode-go/deepseek-v4.1-flash$high
effort: high
---
# Route Choice

Read before choosing a lane/epic: `Intent` before the first call on a task, `Spec` while slicing a wave or segment. The law lives in `AGENTS.md` §2; the 10-epic machine registry is `.forma/board/boards.json` (summary in `AGENTS.md` §2). Cards never jump between epics (`card_stays_in_epic: true`).

## Scale Ladder (Levels 0–3) & 3 Epic Echelons

- **Level 0 — Q&A / read-only analysis / discussion:** **0 cards, 0 scripts** — answer directly in chat.
- **Level 1 — Micro-edit (`<=3` edits in `<=3` files, mechanical):** Epic 9 `Intent` (`results`) batch card via `solo-edit.cjs`. A direct unambiguous human command counts as approval of the five fields; execute and present the check for acceptance.
- **Level 2 — Single packaged production task:** direct `spec:intent` entry into Epic 7 `Run` (`channels`), human approves the five fields, `plumb-run.cjs` picks the role, isolated `Run` executes from `task-clean.md`.
- **Level 3 — Multi-task / multi-wave goal:** Epic 6 `Spec` -> Epic 8 `Plumb` -> [Epic 3 `Kit`] -> Epic 7 `Run` -> Epic 5 `Core`, sliced via `slice-batch.cjs --spec <wave.json>`.

**3 Epic Echelons:**
1. **Production (2):** Epic 9 `Intent` (`results`), Epic 7 `Run` (`channels`).
2. **Short gateways (2, no `intent`/`human`/`core`):** Epic 8 `Plumb` (`competencies`), Epic 3 `Kit` (`protocol`, strictly `Run` role creation/extension + `role_quality_gate`).
3. **Specialized workshops (6):** Epic 1 `Broker` (`analytics`), Epic 2 `Archivist` (`structure`), Epic 4 `Describer` (`resources`), Epic 5 `Core` (`balance`), Epic 6 `Spec` (`discussion`), Epic 10 `Executor` (`template`).

## Seven-Question Decision Table

Ask in order; the **first "yes"** picks the epic and entry mode:

| # | Question | Target Epic & Entry |
| --- | --- | --- |
| 1 | Output is a question/decision, not a delivery? | **Epic 9 `Intent`** (`results` — `Intent` frames grounds -> human decides) |
| 2 | Work is within the small-task limit (`<=3` edits / `<=3` files)? | **Epic 9 `Intent`** (`results` — `solo-edit.cjs` micro-edit) |
| 3 | Whole volume of the goal is known and image stable? | **Epic 6 `Spec` -> Epic 7 `Run`** (multi-wave `seg-N` / `wave-N`; each card runs Q4–Q6) |
| 4 | Slicing needed and **Epic 8 `Plumb`** finds a fitting role (or named `CONFIG.md` kit)? | **Epic 6 `Spec` -> Epic 8 `Plumb` -> Epic 7 `Run`** (`why: plumb`, `Kit` skipped) |
| 5 | No fitting role (`Plumb` below threshold), or new stack / costly error? | **Epic 6 `Spec` -> Epic 8 `Plumb` -> Epic 3 `Kit` -> Epic 8 -> Epic 7 `Run`** |
| 6 | Routine, complete 5-field card with ready `Run` profile? | **Epic 8 `Plumb` -> Epic 7 `Run`** (`spec:intent` direct entry, `Kit` skipped) |
|   | ... needs special role, access, skill, or service? | **Epic 8 `Plumb` -> Epic 3 `Kit` -> Epic 8 -> Epic 7 `Run`** (`spec:intent`) |
|   | ... hygiene, config order, or template maintenance? | **Epic 10 `Executor`** (`template` — under `Core`, no human) |
|   | ... model registry, presets, or routing economics? | **Epic 1 `Broker`** (`analytics` — human approval) |
|   | ... protocol/engine engineering? | **Epic 6 `Spec` -> Epic 7 `Run`** (`goal-protocol`; micro-edits -> Epic 9) |
| 7 | `Intent` understands the task best and it is large solo work? | **Epic 9 `Intent`** (`results` — solo `Intent` copy given only the card) |

No "yes" -> full **Epic 6 `Spec` -> Epic 8 `Plumb` -> Epic 3 `Kit` -> Epic 7 `Run`**. Doubt between two -> choose the fuller path.

**Returns on failure:** never return directly to `Run` — role/kit defects go through **Epic 8 `Plumb` -> Epic 3 `Kit`**; slicing/criteria/budget defects go to **Epic 6 `Spec`**.

**Who owns the defect on return?** (prohibition 12 — never fix someone else's defect inline):

| Failure type | Owner & route |
| --- | --- |
| 1st minor execution slip on live `Run` | Same `Run` via 1 written `Kit` constraint (counts as attempt) |
| Missing/weak role, tool, or kit field | Epic 8 `Plumb` -> Epic 3 `Kit` -> Epic 8 `Plumb` -> fresh `Run` |
| Ambiguous criterion, bad slicing, or exhausted budget | Epic 6 `Spec` (or Epic 9 `Intent` if end-image itself is blurry) |
| 2nd identical diagnosis in a row | **STOP** -> Epic 9 `Intent` / human (prohibition 14) |

**Name the epic to the human** (prohibition 20): always pair the number with its human name (e.g., `Epic 7 ("Production channels")`, `Epic 9 ("Goal achievement")`).

## Direct `Plumb` Priority (`why: plumb`) & Constructive Gates

Direct **Epic 7 `Run`** (`kit:plumb/kit?` skipped) always takes priority over **Epic 3 `Kit`**.
- `Spec` runs **Epic 8 `Plumb`** first (`node .forma/plumb/plumb-run.cjs <card> --write`). When a catalog role clears `PROJECT.md` thresholds, `Spec` writes all 6 units of `## Kit` (Model resolved via `broker-preset.cjs --resolve`) and `Intent` dispatches `Run` directly.
- **Constructive gates on `card-move.cjs --to run`:** allows direct handover from `backlog` (`assignee: "Spec"` or `"Intent"`) when all 6 `## Kit` units are filled, declared local `Data:`/`Tool:` paths exist (0-token path check), and `## History` contains a `Plumb` reading or `Plumb not called` line. Blocks stage skips to `--to accept|close`. Auto-generates `task-clean.md` (prohibition 7).
- **Direct `Kit -> Run` exit:** once `Kit` creates/extends a role in Epic 3 and runs `role-quality-gate` -> `plumb-run.cjs <card> --write` -> `broker-preset.cjs --resolve` clearing thresholds, the card can move directly to `Run` without an extra dispatcher round-trip.
- **External Plumb executor:** `plumb-run.cjs` scrubs inputs automatically, calls `external-model-bridge.cjs`, and falls back cleanly to local execution (`{"fallback":"local","reason":...}`) on missing key, error, or scrub refusal.

**Model & batches:** `Run` uses `## Kit` `Model` (fallback: active preset in `models.json` -> `PROJECT.md` `Node defaults` -> engine adapter default). `Spec` slices several cards per call; `Kit` kits up to 4 cards per call. After several solo micro-edits in a row, route the next to a fresh `Intent` copy or direct Epic 7 `Run`.

## Dispatcher Address Resolution

`node .forma/scripts/dispatch-address.cjs --node <Node> --card <path> --snapshot <path> --marker <marker> [--engine <id>] [--note "..."] [--with-task] [--probe]` prints the workflow dispatch spec; the session launches it.
- **Address priority:** backticked `providerId/modelId[$level]` in `## Kit` `Model` -> bare model id in session provider -> `PROJECT.md` `Node defaults` column for `--engine`.
- **Fail-closed (exit 2):** missing snapshot, unknown address, or missing default prints error to stderr and empty stdout.
- **Spend:** read via `card-subagent-spend.cjs`; missing transcript records `unknown`, never `0`.

## Execution Options (`PROJECT.md` / `CONFIG.md`)

| Condition | Mechanism | Effect |
| --- | --- | --- |
| Kit recorded in `project/config/CONFIG.md` | Named kit | Taken by name without re-kitting |
| Pure mechanics ("was -> becomes", factual check) | `external-model-bridge.cjs` | Uses configured external mechanical model |
| N uniform tasks | `trial` label (`spec-waves-and-pilots.md`) | First card is pilot; rest start after acceptance |
| Stream of small reversible tasks, one criterion | Batch acceptance | One acceptance per batch (up to 10 cards) |

## Approval & History Keys

- Solo Epic 9 `Intent` and direct `spec:intent` Epic 7 `Run` cards require human approval of the five fields before execution (`backlog` until approved). `Spec`-sliced Epic 7 cards need no separate five-field approval.
- `Kit` may lengthen a route, never shorten it past what the human approved.
- Standard `## History` lines (English key before em-dash):
  - `role created:` / `role extended:` (by `Kit` only)
  - `` `Plumb`, YYYY-MM-DD: attempt, ... `` (by `Spec` or `plumb-run.cjs`)
  - `` `Node`, YYYY-MM-DD: stage <key> — <what>. ``
  - `` `Intent`, YYYY-MM-DD: human approved the five fields, 0 tokens, 0 s — <what>. ``

<!-- moved-from-law: law-pointers -->
