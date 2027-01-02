# Project configuration

Filled in for the specific project and lives for its whole life. The rules are in `AGENTS.md` and do not change.

Here — what we work with and at what level. What we build and in what order — in `ROADMAP.md`. A segment — in `goals/goal-NN/GOAL.md`.

**Project language** <!-- k:language --> *(human, before start; sets the language of task cards, goals and documentation — `AGENTS.md` §6)*: English. The documentation of the scheme itself (`manual/`) is not translated into the project language: it exists only in English — the original, `manual/en/` — and Russian — an exact copy, `manual/ru/`.

**What we do** *(human, before start)*:

**Project template** <!-- k:template --> *(human, at install; `Intent` picks the branch of the fifth interview position by this field — reads it, does not infer it from which files exist)*:

| Field | Value |
|---|---|
| Name <!-- k:name --> | — |
| Source <!-- k:source --> | — |
| Status <!-- k:status --> | `none` |
| Route | `project/config/ROUTE.md` — the reference for the fifth interview position |

**Three possible statuses, a closed list:** `verified ready` — the route has been walked to a result, the fifth position reduces to a check; `forming with the human` — the route is partly written, check against what is written and build what is missing; `none` — unknown territory, no route exists, all five positions are worked through at equal depth. The interview script is the same either way and comes with the core: a template adds only a reference to the fifth position.

**Project epics** <!-- k:epics --> *(human, before start; 10-epic `stage:executor` contract — `.forma/board/boards.json` v2.0, `AGENTS.md` §2; the code in the first column cross-checks them; the name in the second column is the only thing customized per project here)*:

| Code | Epic in this project | Function | Curator |
|---|---|---|---|
| `analytics` | 1. Project analytics | **Workshop** (`human_required`, `spec:broker -> kit:broker -> run:broker -> intent:intent -> human:human -> core:core`): *only configures models, presets, and routing economics* | `Broker` |
| `structure` | 2. Project structure | **Workshop** (`core_auto_human_on_alert`, `spec:archivist -> kit:archivist -> run:archivist -> core:core`): *only collects and maintains project documentation* | `Archivist` |
| `protocol` | 3. Project protocol | **Gateway** (`gateway_no_human`, `spec:plumb -> kit:kit -> run:kit`): *only creates and extends Run roles* | `Kit` |
| `resources` | 4. Project resources | **Workshop** (`core_auto_human_on_alert`, `spec:cards -> kit:describer -> run:describer -> core:core`): *only describes and indexes project resources and assets* | `Describer` |
| `balance` | 5. Form balance | **Workshop** (`human_on_verdict`, `spec:core -> kit:core -> run:core -> human:human -> core:core`): *only audits cycle balance and systemic order* | `Core` |
| `discussion` | 6. Discussion of affairs | **Workshop** (`core_only`, `intent:intent -> spec:spec -> kit:spec -> run:spec -> core:core`): *only slices goals into executable tasks and waves* | `Spec` |
| `channels` | 7. Production channels | **Production** (`human_on_accept`, `spec:spec/intent -> kit:plumb/kit? -> run:run -> intent:intent -> human:human -> core:core`): *only executes production work by card and kit* | `Run` |
| `competencies` | 8. Competence segments | **Gateway** (`gateway_no_human`, `spec:spec/kit -> kit:kit/plumb -> run:plumb`): *only matches tasks to catalog roles and runs serial role evaluations (batch tasks led by Kit)* | `Plumb` |
| `results` | 9. Goal achievement | **Production** (`human_required`, `intent:intent -> spec:intent -> kit:intent -> run:intent -> intent:intent -> human:human -> core:core`): *only runs solo production, umbrella checklists, and human decisions* | `Intent` |
| `template` | 10. Project template | **Workshop** (`core_only`, `spec:core -> kit:executor -> run:executor -> core:core`): *only maintains project hygiene, config order, and template export* | `Executor` |

**An epic is a route template (`stage:executor`), a goal is a label.** The ten specialized epics (`boards.json` v2.0) form 2 production contours (Epics 9 and 7), 2 short gateways (Epics 8 and 3), and 6 specialized workshops (Epics 1, 2, 4, 5, 6, 10); each has a main goal `goal-<code>` and, if needed, subgoals `goal-NN` (continuous numbering). A card carries exactly one goal label in `labels` — that is the true link; the epic is the lane of its route template (`AGENTS.md` §2, §6, `card-and-board.md`, `route-choice.md`).

**Kinds of documentation** *(human, a decision per project; which kinds exist here at all is a list, not an obligation: which of them a specific goal owes is said by its result image, epic "4. Project resources")*:

| Kind | For whom | What it holds |
|---|---|---|
| | | |

**The list of kinds is not an obligation on every goal.** The project declares which kinds exist here; which of them a specific goal owes is named by its result image. A goal whose image is silent about documentation owes none — adding a kind after the fact would widen the promise after it was given, and that is the human reopening the image, not a node's decision.

**Where it lives.** `project/docs/goal-NN-<name>/`, one file per kind. A goal's section accumulates over cycles rather than being rebuilt: each closed cycle appends its own.

**Thresholds** <!-- k:thresholds --> *(human, before start; `Core` revises them only through a stop with a report)*:

| Threshold | Value |
|---|---|
| Attempts per task <!-- k:attempts --> | |
| Cycle volume, cards (per epic) <!-- k:volume --> | |

Spend in tokens and elapsed time are statistics, not thresholds: they are written by fact (`AGENTS.md` §3), never set in advance and never asked. No limit is set in dollars.

**Routes** <!-- k:routes --> *(human, before start; 10-epic `stage:executor` contract — `.forma/board/boards.json` v2.0, `AGENTS.md` §2, `route-choice.md`; details — `.forma/manual/en/03-protocol/ROUTES.md`)*:

| Field | Value |
|---|---|
| Route model <!-- k:routes.model --> | 10 epics-workshops `stage:executor` (`.forma/board/boards.json` v2.0): 2 production contours (Epic 9 `Intent`, Epic 7 `Run` with dual entry `spec:spec/intent` and conditional `kit:plumb/kit?`), 2 short gateways (Epic 8 `Plumb`, Epic 3 `Kit` roles-only + `role_quality_gate`), 6 workshops (Epic 1 `Broker`, Epic 2 `Archivist`, Epic 4 `Describer`, Epic 5 `Core`, Epic 6 `Spec`, Epic 10 `Executor`) |
| Enabled routes <!-- k:routes.enabled --> | all 10 epics (`.forma/board/boards.json` v2.0) |
| `Kit` batch ceiling <!-- k:routes.kit_cap --> | 4 cards per call (`kit.md`, "Task kitting") |
| Small-task threshold (Epic 9 `Intent`) <!-- k:routes.small_task --> | up to 3 edits in up to 3 files, mechanical work without interpretation |
| External cheap model (mechanical) <!-- k:routes.over2 --> | off by default; when enabled — mechanical edits via `external-model-bridge.cjs` with a per-cycle call limit (never dollars) |
| Batch acceptance <!-- k:routes.over4 --> | off by default; when enabled — up to 10 cards per batch acceptance |
| `Run` parallelism in a wave <!-- k:routes.parallel --> | 10 |
| Dispatcher <!-- k:routes.dispatcher --> | `Intent` |
| Plumb `plumb`, selector `local` (`AGENTS.md` §2, "The Plumb") <!-- k:routes.plumb --> | `local` (default; `local` \| `jev`). The engine's local fallback — the weakest and cheapest executor able to make the measurement (the engine's `plumb.md` profile); `jev` — an external executor when access exists, only after measurement (`plumb-measure.cjs`). Scrubbing — `.forma/scripts/plumb-scrub.cjs`. Thresholds (starting, separate per executor, revised by `Core` only through a stop with a report): see the rows below |
| Plumb local: leader threshold, % <!-- k:plumb.local.leader --> | 80 |
| Plumb local: gap threshold, pp <!-- k:plumb.local.gap --> | 40 |
| Plumb jev: leader threshold, % <!-- k:plumb.jev.leader --> | 80 |
| Plumb jev: gap threshold, pp <!-- k:plumb.jev.gap --> | 40 |
| Plumb jev: leader noul threshold, % <!-- k:plumb.jev.noul --> | 0.75 |
| Plumb jev: clarity threshold, of 4 <!-- k:plumb.jev.clarity --> | 3 |
| External model for the plumb <!-- k:routes.plumb_model --> | provider and model — ; key name in `.env` — ; the site's domain is masked; cycle call limit — number of calls, the human sets the value (never dollars) |
| An epic's default route <!-- k:routes.default_epic --> | determined by the card's epic in `.forma/board/boards.json` v2.0 (`stage:executor` model) |
| Archivist interval, cards <!-- k:archivist_interval --> | 25 |
| Executor hygiene interval, cards <!-- k:hygiene_interval --> | 25 |
| Kit batch wave <!-- k:kit_batch_wave --> | `true` |
| Through-line audit mode <!-- k:audit.mode --> | `user` *(closed list: `user` — normal zero-overhead mode; `audit` — always-on audit with local project fixes and scrubbed GitHub Issue recommendations for core; `dev` — core developer always-on audit with direct protocol source fixes)* |
| Core audit issues URL <!-- k:audit.issues_url --> | `https://github.com/FormaMindPro/formamind/issues` |

**Node defaults** <!-- k:routes.node_defaults --> *(a summary: each engine's zone declares its own defaults — the `nodeModels` of its adapter, the place a default is edited; the registry `project/config/models.json` holds the "role × engine" bindings and harness presets; until a card names a model in its `Model` unit, the node works on the active engine's default)*:

| Node | Active engine |
|---|---|
| Intent | — *(from adapter `nodeModels` / `models.json`)* |
| Spec | — *(from adapter `nodeModels` / `models.json`)* |
| Kit | — *(from adapter `nodeModels` / `models.json`)* |
| Run | — *(from adapter `nodeModels` / `models.json`)* |
| Core | — *(from adapter `nodeModels` / `models.json`)* |

**Node qualification** — not a separate field, not filled in beforehand. Each node has its own source of level, read on the spot when the node actually looks at a task:

| Node | Source of level |
|---|---|
| `Intent` | brief/interview — learns along the conversation who in this field judges the result |
| `Spec` | `ROADMAP.md`/`GOAL.md` of the specific goal — how work is customarily sliced here, on the spot, at slicing |
| `Kit` | its own search of the arsenal (skill `skill-authoring`, "Sources of the ready-made") — checks for itself what to work with |
| `Run` | card + the kit issued by `Kit` — the level is already in the task, no need to name it separately |
| `Core` | does not vary by project — a fixed role of the protocol (`PROTOCOL.md`, "Qualification") |

Level flows along the chain of documents that are in front of the node anyway (brief → `ROADMAP.md`/`GOAL.md` → card → kit), and is not stored as a separate line the human must invent before the start.

**Node tooling** <!-- k:tooling --> *(human; what each one works with. `Kit` checks this against the arsenal when a cycle opens and names the gap. Detailed technical contracts with a date and a source card — not here but in `project/config/CONFIG.md`, "Technical contracts of the environment" — this table holds only the tool name and one invariant line with a link to the anchor)*:

| Node | Works with | In the arsenal |
|---|---|---|
| `Intent` | | |
| `Spec` | | |
| `Kit` | | |
| `Run` | | |

<!--
Example, illustrative — not a set value:
  Intent — a browser and search for research, screenshots for checking, a tool to show the image;
  Spec — a task board, a calendar, a timeline chart;
  Kit — access to the arsenal inventory and to formalized skills;
  Run — by the subject of the work.
The tools per node are chosen by the human, not by `Kit`: what to form the image with
is decided by whoever holds the image. `Kit` only checks and names the shortfall.
-->

**Project references** <!-- k:references --> *(human; what the result must conform to in all cycles)*:

Design system, glossary, standards, naming rules, API contracts, brand book. Only what tasks of **several** cycles refer to goes here; a one-off is declared in the cycle's `GOAL.md`.

| Reference | Where it lives | What it defines | Version today |
|---|---|---|---|

<!--
A reference is neither a skill nor data.
A skill answers "how to do", a reference — "what to conform to",
data — "what to work with". Mixing these three is the most common corruption of a kit.
The version is fixed when a cycle opens and does not change within the cycle (prohibition 8):
a cycle closed on the second version cannot be judged by the third.
-->

**Access and data** *(human, before start; what exactly is available and where)*:

---

**What was missing — not here.** This field's setup is fixed (the rule is recorded, prohibition 5 of `AGENTS.md`): the field itself is filled by `Intent` each cycle in `JOURNAL.md` (the tail, not this table); a finding that needs fixing, not only recording, is a `.devtool/features/` card with label `what-was-missing` (routed to the epic of its domain: role creation -> Epic 3 `Kit`, protocol/engineering -> Epic 7 `Run`, hygiene -> Epic 10 `Executor`). `PROJECT.md` holds only this rule, not the findings themselves — otherwise the immutable settings file would turn into a growing journal.

---

## What goes into the cycle cache <!-- k:cycle_cache -->

From this file the cache takes: node tooling, thresholds, access and data, project references — by link and version. The result image arrives separately — from the current goal's `GOAL.md`.

Not included: "What was missing" (`JOURNAL.md` + `what-was-missing` cards) — that is material for `Spec` at slicing, not background for every call.
