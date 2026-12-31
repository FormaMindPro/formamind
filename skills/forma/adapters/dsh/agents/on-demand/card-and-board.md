---
model: opencode-go/deepseek-v4.1-flash$high
effort: high
---
# Card, Form Check, and Board (law §6–§7)

Read before creating, editing, or moving a card, or touching the board. The 10-epic registry lives in `.forma/board/boards.json` (summary in `AGENTS.md` §2).

## 6. Card and form check

```
# · kind | what it delivers | readiness criterion | attempt budget | where it goes next
```

All five fields are mandatory. **Every card carries exactly one goal label** in `labels` — `goal-NN` (subgoal) or `goal-<code>` (kind's main goal).

**Wave and dependency labels sit beside the goal label** (because the board rewrites frontmatter to a fixed key set):

| Label | Count | Meaning |
| --- | --- | --- |
| `seg-N` | 0 or 1 | Goal segment (multi-wave slicing; distinct from Epic 8 `competencies`) |
| `wave-N` | 0 or 1 | Wave inside the segment |
| `after-card-NNN` | 0+ | Starts only after that dependency card is accepted |
| `from-card-NNN` | 0+ | Parent/umbrella card link |
| `trial` | 0 or 1 | First pilot card of a uniform batch |

**Plumb reading in `## History`:** written by `Spec` (or driver) right after the call using the §3 spend line format:
`` `Plumb`, YYYY-MM-DD: attempt, N tokens (R cache-read), O out, T s, `<call id>` — <engine>: role <name>, N % (gap G, clarity C), <executor>, <fits / below threshold / returned>. ``
When `Plumb` is skipped (human-named role, `Kit` override, or direct entry), record:
`` `Node`, YYYY-MM-DD: Plumb not called — decided by <node or human>: <reason>. ``

**Constructive gates on `card-move.cjs --to run`:** on Epic 7 `Run` (`channels`), handover to `Run` is refused without a `Plumb` reading or `Plumb not called` line in `## History` (unless `--allow-no-role`), and `## Kit` must carry all six units (`Role`, `Skill`, `Tool`, `Access`, `Data`, `Model`). On every `--to run`, `card-move.cjs` automatically writes the history-stripped clean card (`task-clean.md`, prohibition 7) to `.forma/living/task-clean/<id>.md` and `project/cards/<id>/work/task-clean.md`.

**Stage line:** whenever moving a card along its epic's `stage:executor` chain, append `` `Node`, YYYY-MM-DD: stage <key> — <what>. `` with `<key>` from the closed list: `card` · `approve` · `kit` · `exec` · `check` · `accept` · `close`. On `accept` and `close`, `--session-spend <NNN>` appends `Intent`'s own spend line before the stage line.

**Role delta line:** every Epic 3 `Kit` call that alters a role appends `` `Kit`, YYYY-MM-DD: role created: <role> — <profile path>. `` or `` `Kit`, YYYY-MM-DD: role extended: <role> — <what changed>, <profile path>. `` Never written by `Spec`.

**Readiness criterion — gate and verdict:**
- **Gate:** machine-verifiable `check:` commands stated in field 3 (each clause runs to the nearest `;`), executed by `node .forma/board/check-ready.cjs <card>`. Exit 0 is green; anything else is red.
- **Verdict:** the remainder requiring judgment (`Core` or human). A card never closes on a red gate unless `## History` carries `exception: <what> — <why> — <who approved>` naming that exact gate.
- A `work` card consumed by a node, script, or next card names that consumer and required format.

**Three card kinds:**
- `work` — moves the goal closer to its end-image.
- `tooling` — enables work (setup, skill, access); judged against its own criterion, not end-image progress.
- `decision` — settles a named question; `## Result` holds the decision and grounds. Dependent work waits until it closes.

**Fog vs out of scope** live in `GOAL.md` ("Not yet specified" / "Out of scope"). Nameable questions become `decision` cards; fog is never sliced. `project/adr/` (closed decisions) and `project/ops/GLOSSARY.md` (domain terms) are maintained by `Intent`.

**Three file layers:**

| Layer | Location | Contents | Ships to protocol |
| --- | --- | --- | --- |
| 1. Engine adapters | `.claude/`, `.agents/`, `.codex/`, `.opencode/` | Generated mirrors of roles and skills (portable, zero project facts) | yes |
| 2. Protocol core | `.forma/` | Law, scripts, hooks, manual, dashboard | source of truth |
| 3. Project & extensions | `project/`, `project/extensions/<engine>/`, `.forma/living/`, `.devtool/` | Product data, configs, project extensions, goals, board | never |

Prohibition 16 keeps layers 1–2 free of project traces.

**Every subagent reach is tied to a card** (opened before the call, filled with result and spend after). A batch call (`Spec` slicing or `Kit` kitting up to 4 cards) opens all cards beforehand and splits spend across them (`(batch I/K)`).

**Card structure (4 zones, English keys, project-language prose):**

```
# <title>

## Task
   # · kind | what it delivers | readiness criterion | attempt budget | where it goes next

## Kit
   Role · Skill · Tool · Access · Data · Model

## History
   - `Node`, YYYY-MM-DD: attempt, N tokens (R cache-read), O out, T s, `<call id>` — <engine>: <what>.
   - `Node`, YYYY-MM-DD: <event>.

## Result
   Empty until executed — factual outcome, not a timeline.
```

- **Filename:** short plain-language slug with its permanent card code prefix (`id`/`goal`/`round` live in frontmatter).
- **Entity titles:** human name + entity type + category.
- **Long fields & criteria:** bold heading + list (not one-line table cell). Readiness criteria use `- [ ]` / `- [x]` checkboxes.
- **Similar-cards search:** `Spec` records `` `Spec`, YYYY-MM-DD: Similar: <ids or graph empty>. ``
- **Card materials:** outputs live in `project/cards/<id>/`, outside the board.

## 7. Board

`.devtool/features/` is the board. Every transition syncs **both** `status` and `assignee`:

| `status` | Held by | `assignee` |
| --- | --- | --- |
| `backlog` | sliced by `Spec`, not yet taken | `"Spec"` |
| `todo` | `Kit` (kitting) | `"Kit"` |
| `in-progress` | `Run` (execution) | `"Run"` |
| `review` | `Intent` check and human presentation | `"Intent"` |
| `done` | human accepted; closed once `Core` runs | `"Core"`, then `null` |

**Contract v2.0 (`boards.json`):** routing is defined solely by `epic`, and cards never jump between epics (`card_stays_in_epic: true`). The full 10-epic `stage:executor` table lives in `.forma/board/boards.json` and `AGENTS.md` §2.

**Key board rules:**
- **Wave gate:** a wave N+1 card waits only for its named `after-card-*` dependencies, not the whole previous wave.
- **Direct handover & stage-skip guard:** on Epic 7 `Run`, `card-move.cjs --to run` is allowed directly from `backlog` when all 6 `## Kit` units are filled and `Plumb` / `Plumb not called` is recorded. Stage skips to `--to accept|close` are blocked.
- **No direct return to `Run`:** defects go to `todo`+`"Kit"` (via Epic 8 `Plumb` -> Epic 3 `Kit`) or `backlog`+`"Spec"`.
- **`backlog` + `assignee: null`** on a card `Spec` didn't create signals an unsliced card — ask the human.
- **`done` holds two states:** `"Core"` (accepted, awaiting cycle close) and `null` (closed). A queue of `"Core"` cards is normal until the volume threshold or human command.
- **Cycle closing (one atomic call):** `Core` closes a cycle's cards together inside one epic using `node .forma/board/core-close-cycle.cjs` (writing `closed — <grounds>` to `## History`, updating `GOAL.md`, and setting `assignee: null`). Human acceptance always precedes `Core`.
- **Guard telemetry:** blocks/warns append `{ ts, engine, guard_id, action, card, reason_code }` to `.forma/living/guard-events.jsonl` (never secrets or command bodies).

**Human-row trace:** any node stopping for a human decision opens/updates a decision card in Epic 9 `Intent` (`results`). Once decided, execution follows the domain: missing/defective `Run` role -> Epic 3 `Kit`; hygiene/config/template -> Epic 10 `Executor`; protocol/engine engineering -> Epic 6 `Spec` -> Epic 7 `Run`; model registry/preset -> Epic 1 `Broker`; schema/reference -> Epic 9 `Intent`.

**Epic 3 `Kit` gateway boundary:** Epic 3 *only creates and extends `Run` roles* (`spec:plumb -> kit:kit -> run:kit` + `role_quality_gate` -> return to Epic 8 `Plumb`). All protocol/role edits must be English-only, pass clean-zone checks (prohibition 16), and pass `check-english-code.cjs` + `sync-engines.cjs --check` before closing. Relevant skills: `skill-authoring`, `vdisk-setup`, `scaffold-sync`, `engine-switch`.

**Access credentials (prohibition 15):** site/project credentials live only in `VARS/credentials.md` (`[[name]]`); environment/API keys live only in `.env` at the project root (`VARIABLE_NAME`). Cards reference names and status (`confirmed`/`unconfirmed`), never values.

<!-- moved-from-law: law-pointers -->
