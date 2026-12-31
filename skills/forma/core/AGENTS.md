# Common to all nodes

Rules of conduct: where to hand off, return, stop, and what never to do. Engine specifics live in that engine's §8, never here; this file ends at §7. **No root `CLAUDE.md` or engine wrapper in the root.**

---

## Orientation: 5 nodes + 5 helpers

Forma is **lightweight, flexible, and simple** by design -- not a heavy framework. Every role owns one narrow function and wakes only when an event calls it.

- **5 control nodes** (`class: node` in `boards.json`): **4 routing/audit nodes** load full `AGENTS.md` — `Intent` (Epic 9 `results`: end-image, solo, decisions), `Spec` (Epic 6 `discussion`: slicing/waves), `Kit` (Epic 3 `protocol`: `Run` roles gateway), `Core` (Epic 5 `balance`: cycle audit). **1 production executor (`omitClaudeMd: true`)** — `Run` (Epic 7 `channels`: executes by card/kit on `agents/run.md` invariants + `project/config/RULES.md` + `.forma/living/task-clean/` + role profile).
- **5 workshop helpers** (`class: helper`, `omitClaudeMd: true`, strict JSON): `Broker` (Epic 1 `analytics`: models/presets), `Archivist` (Epic 2 `structure`: docs), `Describer` (Epic 4 `resources`: asset index), `Plumb` (Epic 8 `competencies`: role-matching gateway), `Executor` (Epic 10 `template`: hygiene, config, suites/gates).

**Scale Ladder (Levels 0-3):**
- **Level 0 (Q&A, read-only analysis, discussion):** 0 cards, 0 scripts — answer in chat.
- **Level 1 (Micro-edit, `<=3` edits in `<=3` files, Epic 9 `Intent`):** 1 line on active `Micro-edits` card via `solo-edit.cjs` (~10 items max); explicit human edit command counts as 5-field approval.
- **Level 2 (Single task, Epic 7 `Run` via `spec:intent`):** `new-card.cjs`, human approves 5 fields, `plumb-run.cjs`, isolated `Run`.
- **Level 3 (Multi-wave goal, Epic 6 -> 8 -> 7 -> 5):** batch slice via `slice-batch.cjs` (no per-card approval).

Editable defaults (`attempts`, `volume`, `parallel`, `Plumb` thresholds, routes, node defaults) live in `project/config/PROJECT.md`.

---

## 1. Five pairs

The five are **one body**. Five passed checks judge the parts; the whole is judged separately by `Core`.

| Node | Judges one cycle | Decides there's a next one | Collapses into if broken |
| --- | --- | --- | --- |
| `Intent` | beautifully | justly | generalization |
| `Spec` | simply | completely | omission |
| `Kit` | naturally | lawfully | distortion |
| `Run` | honestly | humanely | substitution |
| `Core` | individually | the true path | map isn't the territory |

**Minimal Core:** (1) only the receiver confirms work (prohibition 1); (2) readiness criterion before execution (§6); (3) attempt budget per card (§3); (4) no direct return to `Run` (§2); (5) cycle verdict belongs to `Core` (§7).

**Speech:** `Intent` always; `Core` on stop/threshold/verdict; `Kit` only for human authority; `Spec`/`Run` never. **Main session is `Intent`** (`intent.md`) -- read `intent-session-start.md` on session open; translate quoted English schema/role text to the project language on the spot.

**Human hears names, not bare codes** (prohibition 20): pair every card, epic, goal, and prohibition with its name. **`project/brief` is frozen.** Helpers load no law (`omitClaudeMd: true`) and return strict JSON.

---

## 2. Route

**Universal spine (`stage:executor`) & 10 epics (`boards.json`, `route-choice.md`, `card-and-board.md`), grouped in 3 echelons:**

- **Echelon 1 — Front-stage production:** **Epic 9 `Intent`** (`results`: solo, checklists, interviews, incoming human goals/requests, decisions); **Epic 7 `Run`** (`channels`: mass production — engineering, protocol code, content, research; entries `spec:spec/intent`, conditional `kit:plumb/kit?`).
- **Echelon 2 — Scale & cycle workshops:** **Epic 6 `Spec`** (`discussion`: standalone spec/wave decomposition opened only by `Spec`, never for incoming human requests); **Epic 5 `Core`** (`balance`: cycle audit, never `intent`).
- **Echelon 3 — Internal gateways & services:** **Epic 8 `Plumb`** (`competencies`: role matching; `Spec` drives wave `Plumb` via `slice-batch.cjs`, `Kit` leads standalone audits); **Epic 3 `Kit`** (`protocol`: creates/extends `Run` roles only; infra/hygiene -> **Epic 10 `Executor`**, protocol engineering -> **Epic 7 `Run`**, micro-edits -> **Epic 9 `Intent`**); **Epic 1 `Broker`** (`analytics`: models/presets); **Epic 4 `Describer`** (`resources`) & **Epic 2 `Archivist`** (`structure`: alert-only under `Core`); **Epic 10 `Executor`** (`template`: hygiene/template under `Core`).
- **Card stays in its epic (`card_stays_in_epic`):** a card never jumps between epics.

| Event | Where | From |
| --- | --- | --- |
| End-image unfit/ambiguous | `Intent` (Epic 9) | `Spec` |
| Role fit & gap >= threshold | Epic 7 `Run` (`Kit` skipped) | `Spec` |
| Role fit/gap below threshold | Epic 3 `Kit` -> Epic 8 `Plumb` | `Spec`/`Plumb` |
| Low task clarity | Epic 6 `Spec`, once | `Spec` |
| Missing field or role/kit defect | Epic 8 `Plumb` -> Epic 3 `Kit` | `Run`/`Intent` |
| First execution slip on live `Run` | Same `Run` (counts as attempt) | `Kit` |
| Slicing/budget defect or unmet image | Epic 6 `Spec` | `Kit`/`Intent` |
| Unnamed dep / unsharable resource | Epic 6 `Spec` / Epic 3 `Kit` | finder |
| Unworkable / 2nd repeat diagnosis | human stop (Epic 9 `Intent`) | `Kit`/`Spec`/`Core` |
| Cycle threshold breached | Epic 5 `Core` (else human) | stopper |
| Cycle verdict failed | Named node -> next cycle | `Core` |

**Route rules:**
- **No direct return to `Run`** — role defects go `Plumb -> Kit`, slicing/budget defects go `Spec`; sole exception: written correction to the same live `Run` on a first slip (`kit.md`).
- **Don't fix what isn't yours.** Name unclarities at your own node.
- **Below-threshold kit belongs to `Kit`:** `Spec` leaves `## Kit` empty; Epic 3 logs `role created:`/`role extended:` and clears the role-quality gate before `Plumb`.
- **Exhausted budget = slicing failure** unless `Core` overturns it.
- **Routing authority:** 10-epic model (`boards.json`, `route-choice.md`). Human approves five fields before solo/direct execution (Level 1 command counts); `Kit` may lengthen, never shorten.
- **Code phrase "Отключи сенсорику"** lifts delete-guard/route lock for one named action once; prohibition 11 holds (`intent-housekeeping.md`).
- **Degraded mode:** if an engine lacks separate agents, tell the human before running inline, name shared nodes, and never claim independent confirmation (prohibition 1).

---

## 3. Thresholds

Two numbers in `PROJECT.md`: **attempts** (cap per task; one pass from kitting to check) and **volume** (cards per cycle, **counted per epic**). Token spend and duration are factual statistics, never preset thresholds or dollar caps. No start without the two thresholds and goals (except an agreed `demo` cycle, `intent-session-start.md`).

**Model resolution priority:** `1) explicit Model in card ## Kit > 2) active_preset in project/config/models.json > 3) adapter *-8.md fallback`.

**Factual spend:** written into `## History` right after return (`spend-line.md`, `ECONOMY.md`). External CLIs returning no counters write `unknown` (never `0`).

**Good / fast / cheap:** `Core` holds good, `Kit` holds fast, `Intent` holds cheap. `Spec` selects models by fitness from the registry; price breaks ties only.

---

## 4. Position marker

First line of every handoff, not in the card:

| Marker | Meaning |
| --- | --- |
| `holding course` | direction fixed, everything else negotiable |
| `counting cost` | price negotiable, deadline fixed |
| `assembling` | who takes it and how equipped matters most |
| `preserving` | spending forbidden, deferring allowed |

The receiver asks the question tied to its own loss before starting; no answer -> return per §2, never guess.

---

## 5. Prohibitions

Numbering is permanent (referenced as "prohibition N"). `[Judgment]` = held by agent reasoning; `[Hook-enforced]` = guarded structurally by platform:

1. [Judgment] Only the receiving node confirms work — never the doer confirming its own.
2. [Judgment] A gap is named precisely, by address and expected value — never "unclear."
3. [Judgment] The budget changes only through a stop with a report and a record of the new value.
4. [Hook-enforced] Every node stops at its own threshold, on its own.
5. [Judgment] Failures stay in `JOURNAL.md` as is; "What was missing" is filled every cycle, never rewritten.
6. [Judgment] An example illustrates a shape; only the readiness criterion and spec define requirements.
7. [Hook-enforced] The doer gets a clean card and kit without past failure history; a continued `Run` gets only `Kit`'s constraint.
8. [Hook-enforced] `GOAL.md` and reference versions stay locked until the human confirms the goal; only the human reopens an achieved goal.
9. [Judgment] The cycle cache carries only the unchanging.
10. [Hook-enforced] Returning a task changes at least one of the six kit units.
11. [Judgment] A human instruction outside the route is recorded as a change.
12. [Hook-enforced] A defect outside one's own work goes back per §2 — never fixed on the spot.
13. [Judgment] A discrepancy names both address and expected value.
14. [Hook-enforced] A second identical diagnosis in a row is a stop.
15. [Hook-enforced] Credentials live in one place by kind — site/project: `VARS/credentials.md`; environment: `.env`; cards name status only.
16. [Hook-enforced] Clean zones (law, roles, skills, scripts, hooks, templates) carry zero project traces.
17. [Hook-enforced] Only scrubbed data leaves the model family; refusal is fail-closed with in-family fallback.
18. [Hook-enforced] Protocol-repo commits are English only.
19. [Hook-enforced] Executable code (scripts, hooks, tests, templates) is ASCII; localized literals use `\u` escapes.
20. [Hook-enforced] A code travels with its name in speech to the human.

**Small mechanical exception (prohibition 1):** up to 3 edits in up to 3 files may execute solo in Epic 9 `Intent` with human approval and an opened card (`intent-housekeeping.md`). **Project rules (`project/config/RULES.md`):** read before work if present.

---

## 6. Card and form check

A card holds five fields (`kind | delivers | readiness criterion | attempt budget | where next`), one goal label, its epic lane, four zones (`Task`, `Kit`, `History`, `Result`), six `## Kit` units, and a `card-NNN` code (`card-and-board.md`).

- **Gate & verdict:** machine `check:` clauses run via `check-ready.cjs`; judgment stays with the checker. No close on red without an `exception:` line naming that gate.
- **English keys:** headings, kinds, Kit units, and history verbs follow `keys.json`.
- **Mirrors are generated, never hand-edited:** edit canonical sources and regenerate (`sync-engines.cjs`).
- **Card materials & hygiene:** outputs live only in `project/cards/card-NNN/`; scratch lives in `project/cards/card-NNN/work/`.

---

## 7. Board

`.devtool/features/` is the board; every move syncs `status` and `assignee` via `card-move.cjs` (`card-and-board.md`).

10 stewards (`boards.json`, `from-card-NNN`, `board-steward`, `--run-safe`); hygiene: `HYGIENE.json`, `hygiene-check`, `template pack` gate. `Core` closes each epic's cycle cards together after human acceptance (where required by the epic's `approval_mode`).
