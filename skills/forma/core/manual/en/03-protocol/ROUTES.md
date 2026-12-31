# Contour choice — who executes a task, when, and by which path

A reference for choosing a contour under the **clean v2.0 10-epic `stage:executor` model** (`.forma/board/boards.json`, `contract_version: "2.0"`, `AGENTS.md` §2). Written for two readers: the human who decides, and the model that routes a card at the moment a task opens.

---

## 1. The problem

- `Intent` can technically do everything itself, but **one context at once gets cluttered by the work and has to keep its record**. As the context grows, model accuracy degrades: `Intent` loses the thread of the conversation with the human and the key to the intent.
- Clearing the context erases the working memory of the task. Writing into the card keeps a trace, but also inflates the context of whoever writes.
- The way out: **execution lives in a separate context** and is recorded into the card there. `Intent` holds the intent and the acceptance and reads only the summary.

**Principle of distribution:** the task goes to whoever will have the cleanest and narrowest context for that work.

**What each node in a contour costs.** Every separate call pays a fixed part: loading the law and its own role (cache-read). On a small task that part is bigger than the work itself; on a series it is divided by the number of tasks. Hence the whole choice: a longer contour pays off either through the cost of error or through volume.

## 2. Axes of choice

| Axis | Question | Longer contour if |
|---|---|---|
| Cost of error | what breaks if the result is wrong, and who will notice | the error is expensive or invisible |
| Size | is the work shorter than its card; does it fit in one context | the work is large |
| Criterion precision | is the result checked by fact (file, comparison) or does it need an eye | the criterion is not obvious |
| Slicing readiness | the brief lies in an accepted document, or it has to be sliced | it has to be sliced (Epic 6 `Spec`) |
| Kit readiness | is there a ready `Run` role in the catalog (`Plumb` match) | no matching role (Epic 8 `Plumb` -> Epic 3 `Kit`) |
| Consumer | who reads the result: a human or another agent | an agent reads it — the criterion must name the form |
| Scale | one task, or the known volume of a whole goal | the volume is known → Epic 6 `Spec` -> Epic 7 `Run` wave pipeline |

## 3. Universal spine (`stage:executor`) and 10 epics as contour templates

Every card in FORMA follows one universal 7-stage vertical spine:
`intent -> spec -> kit -> run -> intent -> human -> core`

Routing is governed purely by **10 specialized epics** (`.forma/board/boards.json`, `contract_version: "2.0"`), with no separate route-number or overlay layer. **Each epic is a contour template** that instantiates the spine as `stage:executor` steps and defines its mono-function, approval mode, exit gate, return target, triggers, and side helpers (`broker`, `plumb`, `archivist`, `describer`, `executor`).

### Two production contours

1. **Epic 9 `Intent` (`results`) — *only runs solo production, umbrella checklists, and human decisions***
   - **Chain:** `intent:intent -> spec:intent -> kit:intent -> run:intent -> intent:intent -> human:human -> core:core` (side helpers: `archivist`, `describer`, `executor`; `approval_mode: human_required`).
   - Holds solo `Intent` micro-edits (within the small-task threshold), clean-context `Intent` copy tasks, umbrella checklists, and human decision cards (no `Run` execution).
2. **Epic 7 `Run` (`channels`) — *only executes production work by card and kit***
   - **Chain:** `spec:spec/intent -> [kit:plumb/kit?] -> run:run -> intent:intent -> human:human -> core:core` (side helpers: `broker`, `plumb`, `archivist`, `describer`, `executor`; `approval_mode: human_on_accept`).
   - **Dual entry (`spec:spec/intent`):** enters either from Epic 6 `Spec` (sliced task or wave) or directly from `Intent` (`spec:intent`) when the brief already lies in an accepted document and `Plumb` matches a ready role.
   - **Conditional `kit:plumb/kit?`:** when `Plumb` matches a ready role, the `kit` stage is skipped and Epic 3 `Kit` is not called.
   - **Return loop:** no direct return to `Run` (`guard-route-transition.cjs`) — role defects return to **Epic 8 `Plumb` -> Epic 3 `Kit`**; slicing defects or exhausted attempt budgets return to **Epic 6 `Spec`**. Sole exception: a written correction to the same live `Run` on a first local execution slip (`kit.md`).

### Two short gateways (no `intent`, no `human`, no `core`)

**Card residency (`card_stays_in_epic`):** cards **never jump** between epics — a production task is born, lives, and closes in Epic 7 `Run`; a standalone card in Epic 6 (`Spec`), Epic 8 (`Plumb`), or Epic 3 (`Kit`) is opened only when that contour has its own standalone professional front of work.

3. **Epic 8 `Plumb` (`competencies`) — *matches tasks to catalog roles and runs serial evaluations (batch tasks led by `Kit`)***
   - **Chain:** `spec:spec/kit -> kit:kit/plumb -> run:plumb` (`approval_mode: gateway_no_human`, exit gate `plumb_reading_recorded`).
   - Holds standalone/batch serial evaluation cards (e.g. bulk role matching for a wave of 10 cards, led by `Kit` while `Plumb` executes serial comparisons) and candidate list selection (`List mode`).
   - Reading outcomes: `matched` -> `Run` (in Epic 7); `missing` -> create/extend role in **Epic 3 `Kit`**; `unclear` -> restate once with `Spec`.
4. **Epic 3 `Kit` (`protocol`) — *only creates and extends `Run` roles* (and leads batch evaluations in Epic 8)**
   - **Chain:** `spec:plumb -> kit:kit -> run:kit` -> mandatory constructive **`role_quality_gate`** (valid role format, clean zone, no duplicate) -> re-check in **Epic 8 `Plumb`** (`approval_mode: gateway_no_human`).
   - **Protocol and infrastructure edits route outside Epic 3:** project hygiene and config order -> **Epic 10 `Executor`** (`template`); protocol engineering, scripts, and hooks -> **Epic 7 `Run`** (with a standalone Epic 6 `Spec` card only for substantial spec/decomposition work); micro-edits -> **Epic 9 `Intent`** (`results`).

### Six trigger workshops

5. **Epic 6 `Spec` (`discussion`) — *only slices goals into executable tasks and waves***
   - **Chain:** `intent:intent -> spec:spec -> kit:spec -> run:spec -> core:core` (side helpers: `broker`, `plumb`, `archivist`, `describer`, `executor`; `approval_mode: core_only`; triggers: `goal.opened`, `task.incoming`, `budget.exhausted`). Feeds Epic 8 `Plumb` and Epic 7 `Run`.
6. **Epic 1 `Broker` (`analytics`) — *only configures models, presets, and routing economics***
   - **Chain:** `spec:broker -> kit:broker -> run:broker -> intent:intent -> human:human -> core:core` (side helper: `executor`; `approval_mode: human_required`; triggers: `project.start`, `human.invoke`, `model.failure`, `budget.anomaly`, `core.cycle_closed`, `harness.change`, `model.research`). Retains human approval for model registry and preset changes; feeds Epic 6 `Spec` and Epic 7 `Run`.
7. **Epic 5 `Core` (`balance`) — *only audits cycle balance and systemic order***
   - **Chain:** `spec:core -> kit:core -> run:core -> human:human -> core:core` (side helpers: `archivist`, `describer`, `executor`; `approval_mode: human_on_verdict`; triggers: `cycle.volume_reached`, `cycle.accept`, `threshold.stop`, `repeat.diagnosis`). Internal slots belong strictly to **`core`**, never `intent`.
8. **Epic 4 `Describer` (`resources`) — *only describes and indexes project assets***
   - **Chain:** `spec:cards -> kit:describer -> run:describer -> core:core` (side helper: `executor`; `approval_mode: core_auto_human_on_alert`; trigger: `assets.unindexed`). Short service contour under `Core`; `human` is invoked only on alert or exception, not on routine cards.
9. **Epic 2 `Archivist` (`structure`) — *only collects and maintains project documentation***
   - **Chain:** `spec:archivist -> kit:archivist -> run:archivist -> core:core` (side helper: `executor`; `approval_mode: core_auto_human_on_alert`; triggers: `cycle.volume_reached`, `goal.closed`). Short service contour under `Core` on a configurable interval (`archivist_interval`); `human` only on alert or exception.
10. **Epic 10 `Executor` (`template`) — *only maintains project hygiene, config order, and template export***
    - **Chain:** `spec:core -> kit:executor -> run:executor -> core:core` (`approval_mode: core_only`; triggers: `core.cycle_closed`, `hygiene.alert`, `template.export`). Fully under `Core` on a configurable interval (`hygiene_interval`); no `intent` and no `human`.

## 4. Production modes inside the two production contours

Human approval of the five fields is required before solo or direct execution (`Intent` solo in Epic 9 or direct `spec:intent` entry into Epic 7); `Spec`-sliced work in Epic 6 -> Epic 7 already separates criterion author from acceptor.

### Solo micro-edit & clean-context copy (Epic 9 `Intent`)
- **Micro-edit:** `Intent` understands, executes within the small-task threshold (up to 3 edits in up to 3 files), records into the card, accepts; human approves. Not when the work needs searching across many files or multiple edits accumulate clutter.
- **Clean-context copy:** main `Intent` writes the card -> a clean-context copy of `Intent` executes from the card alone -> main `Intent` accepts; human approves the five fields. Not when the copy needs the whole conversation or the error is expensive.

### Human decision & umbrella checklist (Epic 9 `Intent`)
- **Chain:** `Intent` frames the question and options (or tracks an umbrella checklist) in Epic 9 `Intent` (`results`) -> the human decides -> `Intent` records the decision (and ADR if needed). No `Run` execution.

### Direct `spec:intent` production (Epic 7 `Run`)
- **With ready role:** `Intent` writes the card with the criterion (human approves the five fields) -> Epic 8 `Plumb` confirms a ready role -> Epic 7 `Run` executes (conditional `kit` skipped) -> `Intent` accepts.
- **With new role:** if Epic 8 `Plumb` reports `missing`, the card enters Epic 3 `Kit` (create/extend role + `role_quality_gate`) -> returns to Epic 8 `Plumb` -> enters Epic 7 `Run`.
- **Choose when:** the brief already lies in an accepted document (nothing to slice) and the criterion is verified by fact.

### Full sliced production (Epic 6 `Spec` -> Epic 8 `Plumb` -> Epic 7 `Run`)
- **On `Plumb` match:** Epic 6 `Spec` slices -> Epic 8 `Plumb` matches a catalog role (`why: plumb`) -> Epic 7 `Run` executes with conditional `kit` skipped -> `Intent` accepts. `Spec` picks models from the candidate list maintained in Epic 1 `Broker`.
- **On `Plumb` miss:** Epic 6 `Spec` slices -> Epic 8 `Plumb` reports `missing` -> Epic 3 `Kit` creates/extends the role and passes `role_quality_gate` -> Epic 8 `Plumb` confirms -> Epic 7 `Run` executes -> `Intent` accepts.
- **Choose when:** the brief needs slicing, the error is expensive or invisible, the stack is new, or no fitting `Run` role exists yet.

### Wave pipeline at scale (Epic 6 `Spec` waves -> Epic 7 `Run`)
- **Chain:** `Intent` opens the goal and segments -> Epic 6 `Spec` slices waves -> Epic 8 `Plumb` matches roles (batching misses to Epic 3 `Kit` when `kit_batch_wave: true`) -> Epic 7 `Run` × N executes in parallel waves -> `Intent` accepts -> Epic 5 `Core` audits the cycle.

### Execution optimizations (configured in `## Kit` and wave plan)
Rather than a separate overlay label layer, execution optimizations live directly in the catalog, `## Kit`, and wave plan:
- **Role catalog reuse:** `Plumb` matches an existing `Run` profile directly (`kit_to_plumb` vector); any missing field returns via Epic 8 `Plumb` -> Epic 3 `Kit` to update the profile.
- **External model channel:** `run-external-model.md` routes fact-checked mechanics (list replacement, formatting, extraction) through the scrubbed bridge — never where judgment is required.
- **Uniform series:** one slicing and one role/kit for N uniform executions; the first card runs as a `trial` before launching the rest.
- **Batch acceptance:** one acceptance check for a stream of uniform, low-risk, reversible small tasks sharing one criterion.

---

## 5. Choice at scale (Epic 6 `Spec` -> Epic 7 `Run` waves)

### Stratification of choice

| Level | Who chooses | What | Why them |
|---|---|---|---|
| Mode | `Intent` (Epic 9) | Wave pipeline or one by one; segment boundaries and order | sees the goal's image and knows whether it is stable |
| Card | `Spec` (Epic 6) | slices cards, dependencies, file overlaps, waves, and target contours | knows the kind, size, criterion and dependencies of each card |
| Role gateway | `Plumb` (Epic 8) / `Kit` (Epic 3) | matches catalog roles (`Plumb`), creates missing roles in batch (`Kit` + `role_quality_gate`), resolves wave resource limits | owns role catalog and arsenal |
| Approval | `Intent` (Epic 9) + human | approves the segment's wave map in one decision (`core_only`) | control without recounting every card |
| Audit | `Core` (Epic 5) | audits wave spend, returns, and `plumb_hit_rate` | learns from facts |

### Waves: order of execution inside a segment

| Step | Who | What |
|---|---|---|
| 1. Dependencies | `Spec` (Epic 6) | each card gets `after-card-NNN` for upstream results |
| 2. Overlaps | `Spec` (Epic 6) | cards editing the same files are never placed in the same wave |
| 3. Waves | `Spec` (Epic 6) | wave 1 has no dependencies; wave N waits on waves < N; first card of each kind runs as a `trial` |
| 4. Role matching & creation | `Plumb` (Epic 8) -> `Kit` (Epic 3) | matches roles; misses batch to Epic 3 `Kit` -> `role_quality_gate` -> Epic 8 `Plumb` |
| 5. Resource limits | `Kit` | chains cards hitting one shared external resource inside a wave; moving a card between waves returns to `Spec` |
| 6. Launch | dispatcher | executes the launch plan mechanically (script or `Intent`), deciding nothing |
| 7. Wave gate | `Intent` | accepts wave cards; next wave starts once its dependencies are accepted |

**Failure inside a wave:** a role/kit defect returns via **Epic 8 `Plumb` -> Epic 3 `Kit`** (never directly to `Run`); a missing dependency or slicing error returns to **Epic 6 `Spec`** to rebuild waves from that point.

## 6. The choice rule

Questions in order; the first "yes" determines the epic contour:

1. Is it a human decision, umbrella checklist, or solo micro-edit / clean-context copy within threshold? → **Epic 9 `Intent`** (`results`).
2. Is it configuring models, presets, or routing economics? → **Epic 1 `Broker`** (`analytics`).
3. Is it project hygiene, config order, or template export? → **Epic 10 `Executor`** (`template`).
4. Is it periodic documentation collection or asset indexing under `Core`? → **Epic 2 `Archivist`** (`structure`) or **Epic 4 `Describer`** (`resources`).
5. Is it a cycle audit, threshold stop, or systemic balance verdict? → **Epic 5 `Core`** (`balance`).
6. Is the whole volume of a goal known and the image stable? → **Epic 6 `Spec`** (`discussion`) wave slicing feeding **Epic 7 `Run`** (`channels`).
7. Does the brief need slicing, or is the error expensive / stack new? → **Epic 6 `Spec`** -> **Epic 8 `Plumb`**: `matched` -> **Epic 7 `Run`** (`kit` skipped), `missing` -> **Epic 3 `Kit`** (`role_quality_gate`) -> **Epic 8 `Plumb`** -> **Epic 7 `Run`**.
8. Does the brief already lie in an accepted document with a clear fact-checked criterion? → Direct `spec:intent` entry into **Epic 7 `Run`** via **Epic 8 `Plumb`** (and **Epic 3 `Kit`** only if no matching role exists).

---

## 7. How the choice lives in the engine

| What | File | Owner |
|---|---|---|
| 10-epic `stage:executor` contract, approval modes, triggers, vectors | `.forma/board/boards.json` | Protocol (`contract_version: "2.0"`) |
| Law: universal spine, 10 epics, event/return table | `AGENTS.md` §2, §7 | Protocol |
| Operational choice rule | `on-demand/route-choice.md` | `Intent` and `Spec` at choice time |
| Rationale and full reference | this file (`ROUTES.md`) | Manual |
| Project thresholds (`attempts`, `volume` per epic), `plumb` selector | `project/config/PROJECT.md` | Human before start |
| Per-card routing | epic lane + reason line in `## History` | `Intent` or `Spec` via `new-card.cjs` |
| Segment wave map | goal's `GOAL.md`, section "Segments" | `Spec` proposes, `Intent` approves |

---

## 8. Data: card labels, history lines, and board rules

Because `kanban-markdown` rewrites frontmatter to its fixed key set (`id, status, priority, assignee, epic, dueDate, created, modified, completedAt, labels, order`), routing metadata lives in the **epic lane** (`epic:` matching `boards.json`), **labels**, and `## History`:

| Label | How many | Who sets it | Meaning |
|---|---|---|---|
| `goal-*` | exactly one | `Intent` / `Spec` | goal ownership |
| `seg-N` | one, in wave pipelines | `Spec` | segment number |
| `wave-N` | one, in wave pipelines | `Spec` | wave number inside the segment |
| `after-card-NNN` | zero or more | `Spec` | dependency: starts after `card-NNN` is accepted |
| `from-card-NNN` | zero or more | spawning node | provenance link to parent/source card |
| `trial` | zero or one | `Spec` | trial card of a kind in a series or wave pipeline |

**Board rule:** every card's `epic` determines its `stage:executor` chain, approval mode, exit gate, and return target (`boards.json`). Every move syncs `status` and `assignee` via `card-move.cjs`; `guard-route-transition.cjs` blocks direct returns to `Run`, and `guard-cycle-volume.cjs` counts cycle volume **per epic**.

---

## 9. The Plumb gateway (Epic 8 `Plumb` <-> Epic 3 `Kit`)

Before execution in Epic 7 `Run`, role fit is measured through the **Epic 8 `Plumb`** gateway (`PLUMB.md`):
- **`matched` (at or above thresholds):** card enters **Epic 7 `Run`** with the matched role in `## Kit` (`why: plumb`) and the conditional `kit:plumb/kit?` stage skipped.
- **`missing` (below threshold or small gap):** card enters **Epic 3 `Kit`** (`protocol`), which creates or extends the exact `Run` role, writes `role created: <role>` / `role extended: <role>` in `## History`, passes the mandatory constructive **`role_quality_gate`**, and returns to **Epic 8 `Plumb`** for re-verification.
- **`unclear` (low clarity):** card returns to **Epic 6 `Spec`** once to restate the task cleanly.

`Plumb` is a measure/gateway, never a sixth node, and never confirms work (prohibition 1).
