# 3. Project protocol

Kind code: `protocol` · main goal: `project/goals/goal-protocol/GOAL.md`

The form of the project: the protocol's own architecture — nodes, helpers, actions, tasks, orders, laws, and the **10-epic `stage:executor` contour model** (`.forma/board/boards.json`, `contract_version: "2.0"`): 2 production contours (`Intent` #9 and `Run` #7), 2 short gateways (`Plumb` #8 and `Kit` #3), and 6 trigger workshops (`Broker` #1, `Archivist` #2, `Describer` #4, `Core` #5, `Spec` #6, `Executor` #10).

| | |
|---|---|
| **Who forms the goal** | the core, by default: an engine assembled from whatever is available — fine-tuned along the way |
| **Contour (Epic 3 `Kit`)** | short gateway `spec:plumb -> kit:kit -> run:kit` + `role_quality_gate` -> re-check in `Plumb` (`gateway_no_human`): Epic 3 *only creates and extends `Run` roles* (plus `Kit` leads batch role-evaluation cards in Epic 8 `Plumb`). Cards never jump between epics (`card_stays_in_epic`). Protocol/infra edits route outside Epic 3: hygiene/config -> Epic 10 `Executor`, protocol engineering/scripts/hooks -> Epic 7 `Run` (with a standalone Epic 6 `Spec` card only for substantial spec/decomposition), micro-edits -> Epic 9 `Intent` |
| **Who confirms** | `role_quality_gate` + Epic 8 `Plumb` for Epic 3 role creation; `Intent` or the human for production contours (work of `Intent` — only the human) |

Complete reference documents of the engine live here — they are not divided into sections:

| File | About |
|---|---|
| [PROTOCOL.md](PROTOCOL.md) | structure and rationale: the five pairs, the 10-epic `stage:executor` architecture, the loss ladder, return, prohibitions, the schema language, the emotional compass |
| [SCHEME.md](SCHEME.md) | composition, environment requirements, cycle cache, cycles, who talks to the human, dashboard, reading levels |
| [KITTING.md](KITTING.md) | kitting of the project at deployment |
| [ZONES.md](ZONES.md) | zones of the protocol constructor |
| [LEVERS.md](LEVERS.md) | register of levers that raise efficiency and the leaks they close |
| [SKILLS.md](SKILLS.md) | skills of the nodes as skills of the environment |
| [five-nodes.md](five-nodes.md) | the route of the five nodes, diagram |
| [PLUMB.md](PLUMB.md) | the Plumb: role-fit measure and fast gateway (Epic 8) between slicing and execution, executors, scrubbing, what `Core` reads |
| [ROUTES.md](ROUTES.md) | contour choice for a task: the 10-epic `stage:executor` model (2 production contours, 2 gateways, 6 trigger workshops), the choice rule, waves at scale |
| [NAMES.md](NAMES.md) | registry of the names: 10 epics, 5 optimization vectors, law sections, prohibitions, named keys — a name and a description for each |
| [LAW-AND-CONSTRUCT.md](LAW-AND-CONSTRUCT.md) | law, nodes, and constructive enforcement: how rules map to executable hooks and check scripts |
| [LOCALIZATION.md](LOCALIZATION.md) | dashboard localization: two languages, dictionaries, the `locale-parity` check |
| [PROTOCOL-DEVELOPMENT.md](PROTOCOL-DEVELOPMENT.md) | developing the protocol from a project: clone, engine alignment, transfer, trace check, push |
| [ENGINE-MAP.md](ENGINE-MAP.md) | the engine map: three levels of rules with sizes, sources outside them, machinery, hooks, what the engine produces, gaps found |
| [FUNCTIONS.md](FUNCTIONS.md) | engine functions and architecture: virtual disk (RAM disk), CPU interaction, comparative benchmark results |

## Tasks, requirements, and mandatory skills

### Routing of protocol & role tasks
- **Epic 3 `Kit` (`protocol`) — gateway:** creating or extending `Run` roles (`role_quality_gate` -> re-check in `Plumb`), plus leading batch role-evaluation cards in Epic 8 `Plumb`.
- **Epic 7 `Run` (`channels`):** protocol engineering — modifying or adding scripts (`.cjs`, `.js`, `.sh`, `.ps1`), dashboard code, board tools (`new-card`, `check-board`, `card-move`), hooks, installers, engine adapters (`.claude/`, `.agents/`, `.zcode/`, `.qoder/`, `.dsh/`, `.forma/engines.json`), scaffold packages (`templates/_scaffold/`), skills (`SKILL.md`), manuals, and protocol releases to `.forma/protocol` (with a standalone Epic 6 `Spec` card only for substantial spec/decomposition work).
- **Epic 10 `Executor` (`template`):** project hygiene, config order, and template export.
- **Epic 9 `Intent` (`results`):** micro-edits within threshold and human decision cards (`human-row-trace`).

### Requirements
- **Language: English only.** All code, scripts, tools, tests, and agent skills (`SKILL.md`, role files) created or modified in Epic 3 must be authored strictly in English. Localized text is permitted only in user manuals (`manual/<lang>/`) and i18n catalogs (`.forma/i18n/`).
- **Clean zone compliance (prohibition 16):** zero project traces in files that ship with the protocol.
- **Verification gates:** must pass `node .forma/protocol/skills/forma/core/board/checks/check-english-code.cjs` and `node .claude/scripts/sync-engines.cjs --check` before completion.

### Mandatory skills for Epic 3
- `skill-authoring`: mandatory when creating or modifying skills in the arsenal.
- `vdisk-setup`: mandatory when running test suites, web page builds, or batch file I/O operations.
- `scaffold-sync`: mandatory when touching scaffold templates or verifying localized parity.
- `engine-switch`: mandatory when changing engine adapter configurations.

## Demo cycle

A fresh project (start gate closed, empty board) gets one offer in the first session: a short demonstration of the whole route on two small cards. The human answers **start**, **skip** or **later**; the answer is kept in `project/config/DEMO` (`none`, `declined`, `later:<n>`, `done`), so it is asked once. The demo cards carry the label `demo`: they are the only cards allowed under a closed gate, they stay out of the dashboard's spend and statistics, and the demo ends with a node-by-node table (attempts, tokens, time) and a clean-up — remove or keep. Procedure: `intent-demo.md`.
