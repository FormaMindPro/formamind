# 2. Project structure and documentation (`Archivist`)

Card type: `structure` · main goal: `project/goals/goal-structure/GOAL.md`

Workshop of the **`Archivist`** helper (`boards.json`, `contract_version: "2.0"`): collecting, systematizing, and maintaining project documentation (`project/docs/01..10`, `project/config/STRUCTURE.md`, `ROADMAP.md`) with zero duplicated sections and zero secret leaks (prohibition 15, `docs-privacy.cjs`).

| | |
|---|---|
| **Epic owner** | **`Archivist`** (`approval_mode: core_auto_human_on_alert`, `exit_gate: archivist_auto_gate`) |
| **Contour and triggers** | short service contour under `Core` (`spec:archivist -> kit:archivist -> run:archivist -> core:core`, side helper: `executor`) triggered by `cycle.volume_reached` (`archivist_interval`) and `goal.closed`. The human is involved only on alert or exception (`docs-privacy.cjs` failure, source contradiction) |
| **Card residency** | documentation cards live and close in Epic 2 (`card_stays_in_epic`); production tasks never jump into Epic 2 |
| **Who confirms** | `Core` via `archivist_auto_gate` (the human only on alert or explicit documentation review via `Intent`) |

The documents themselves live in `project/docs/`, not here: the manual explains how this contour is maintained.

## The documentation base: ten sections (1–10 matching epics)

`project/docs/` is a ten-part base whose sections match the ten epics and the ten sections of the Forma manual (`templates/_scaffold/<lang>/docs/`):

| # | Folder | Owner | What it documents |
|---|---|---|---|
| 1 | `01-analytics/` | `Broker` | AI model registry, presets, routing economics, and resource spend |
| 2 | `02-structure/` | `Archivist` | documentation structure, roadmap (`ROADMAP.md`), directory map (`STRUCTURE.md`) |
| 3 | `03-protocol/` | `Kit` | `Run` roles, protocol rules, processes, laws, and engine references |
| 4 | `04-resources/` | `Describer` | indexed project assets and resources (`project/resources/`), connector and template catalogs |
| 5 | `05-balance/` | `Core` | node balance, cycle verdicts, limits, systemic errors, and constructive gates |
| 6 | `06-discussion/` | `Spec` | specifications, goal decomposition into tasks and waves, execution order dependencies |
| 7 | `07-channels/` | `Run` | production channels and delivery outputs for product, content, and market intelligence |
| 8 | `08-competencies/` | `Plumb` | role-matching accuracy, serial evaluations, experience store (`project/experience/`) |
| 9 | `09-results/` | `Intent` | goals (`GOAL.md`), human interviews (including `market-interview`), decisions, and acceptance |
| 10 | `10-template/` | `Executor` | directory hygiene (`HYGIENE.json`), config order, and project template export |

Sections are populated from confirmed closed-card results and the live product (human escalation procedure: `intent-documentation.md`). Section 10 exists so the next project starts from a reusable template, not a blank page.
