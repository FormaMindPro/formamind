# Names of the protocol

Every code carries a human name beside it; the code is the address, the name rides with it (the chat rule — skill `human-register`, "Names in the chat language"). This section is the registry of the names: the 10 epics (contour templates), the 5 optimization vectors, law sections, prohibitions, and named keys. Keys stay English whatever the language; each language of the manual carries its own names in its own mirror.

## 10 Epics (contour templates, `boards.json`)

Under the clean v2.0 `stage:executor` contour model (`contract_version: "2.0"`), each epic on the board is a contour template over the universal spine `intent -> spec -> kit -> run -> intent -> human -> core` — organized into **2 production contours** (`Intent` #9, `Run` #7), **2 short gateways** (`Plumb` #8, `Kit` #3), and **6 trigger workshops** (`Broker` #1, `Archivist` #2, `Describer` #4, `Core` #5, `Spec` #6, `Executor` #10):

| № | Code | Owner | Class | Lane class | Approval mode | Mono-function |
|---|---|---|---|---|---|---|
| 1 | `analytics` | `Broker` | helper | workshop | `human_required` | only configures models, presets, and routing economics |
| 2 | `structure` | `Archivist` | helper | workshop | `core_auto_human_on_alert` | only collects and maintains project documentation |
| 3 | `protocol` | `Kit` | node | gateway | `gateway_no_human` | only creates and extends `Run` roles (mandatory `role_quality_gate` before returning to Epic 8 `Plumb`) |
| 4 | `resources` | `Describer` | helper | workshop | `core_auto_human_on_alert` | only describes and indexes project assets |
| 5 | `balance` | `Core` | node | workshop | `human_on_verdict` | only audits cycle balance and systemic order (internal slots `spec:core -> kit:core -> run:core -> human:human -> core:core`) |
| 6 | `discussion` | `Spec` | node | workshop | `core_only` | only slices goals into executable tasks and waves |
| 7 | `channels` | `Run` | node | production | `human_on_accept` | only executes production work by card and kit (`spec:spec/intent`, conditional `kit:plumb/kit?`) |
| 8 | `competencies` | `Plumb` | helper | gateway | `gateway_no_human` | only matches tasks to catalog roles and runs serial role evaluations (batch tasks in Epic 8 are led by `Kit`) |
| 9 | `results` | `Intent` | node | production | `human_required` | only runs solo production, umbrella checklists, and human decisions |
| 10 | `template` | `Executor` | helper | workshop | `core_only` | only maintains project hygiene, config order, and template export |

**Card residency (`card_stays_in_epic`) & protocol edits outside Epic 3:** cards never jump between epics — a card born in Epic 6 (`Spec`), Epic 7 (`Run`), or Epic 8 (`Plumb`) lives and closes in its own epic. Epic 3 `Kit` (`protocol`) exclusively creates and extends `Run` roles (and leads batch role-evaluation tasks in Epic 8 `Plumb`); protocol/infra changes route by domain: project hygiene and config order -> Epic 10 `Executor` (`template`); protocol engineering, scripts, and hooks -> Epic 7 `Run` (with a standalone Epic 6 `Spec` card only for substantial spec/decomposition work); micro-edits -> Epic 9 `Intent` (`results`).

## Optimization vectors (`boards.json`)

| Vector ID | Pair | Epics | Target | KPI key |
|---|---|---|---|---|
| `kit_to_plumb` | `Kit <-> Plumb` | 3, 8 | Displace `Kit` into `Plumb`: `Kit` calls per cycle -> 0, `Plumb` hit rate -> 100% | `plumb_hit_rate` |
| `spec_broker_efficiency` | `Spec <-> Broker -> Run & Archivist` | 6, 1, 7, 2 | Lower cost and increase execution speed while preserving quality through model selection and role reuse | `run_cost_per_closed_card` |
| `intent_describer_run_graphs` | `Intent <-> Describer -> Run` | 9, 4, 7 | Maximize indexed input resources so `Run` reads resource graphs directly with zero orphan assets | `resource_coverage` |
| `core_constructive_ratio` | `Core <-> Constructive` | 5 | Shift repeatable checks from LLM reasoning into deterministic zero-token scripts and gates | `constructive_ratio` |
| `executor_hygiene_template` | `Executor <-> Hygiene & Template` | 10 | Maintain zero hygiene violations on a configurable interval and keep the project exportable as a template | `hygiene_score` |

## Law sections §1–7

| § | Registry key | Name | Description |
|---|---|---|---|
| §1 | `law-1` | Five pairs | The five nodes as one body, the minimal Core invariants, and who speaks to the human. |
| §2 | `law-2` | Route | The universal `stage:executor` spine and 10 epics as route templates (`boards.json`); the table of events says where every handoff and return goes. |
| §3 | `law-3` | Thresholds | The two declared numbers — attempts per task and cards per cycle (counted per epic) — while token spend and elapsed time are statistics, not thresholds. |
| §4 | `law-4` | Position marker | The marker on the first line of every handoff, and the receiver's question tied to its own loss before starting work. |
| §5 | `law-5` | Prohibitions | The 20 prohibitions phrased affirmatively; each carries a name and lives in this registry. |
| §6 | `law-6` | Card and form check | The card as five fields, epic lane, and four zones; the readiness criterion as a machine gate and a judged verdict; English keys; card material inside the card's folder. |
| §7 | `law-7` | Board | The board lives in `.devtool/features/` under 10 stewards (`boards.json`); a node taking a card syncs both `status` and `assignee` by `card-move.cjs`. |

## Prohibitions 1–20

| № | Registry key | Name | Description |
|---|---|---|---|
| 1 | `prohibition-1` | foreign acceptance | Only the receiving node confirms work — never the doer confirming their own. |
| 2 | `prohibition-2` | exact address | A gap is named precisely, by address and expected value — not dissolved into "unclear." |
| 3 | `prohibition-3` | budget through a stop | The budget changes only through a stop with a report and a record of the new value. |
| 4 | `prohibition-4` | own threshold | Every node stops at its own threshold, on its own. |
| 5 | `prohibition-5` | journal as is | Failures stay in `JOURNAL.md` as they are; "What was missing" is filled in every cycle, never rewritten after the fact. |
| 6 | `prohibition-6` | example is no measure | An example illustrates a possible shape; only the readiness criterion and the spec define what's required. |
| 7 | `prohibition-7` | clean card | The doer gets a clean card and kit — without the history of their own past failures. |
| 8 | `prohibition-8` | goal under lock | `GOAL.md` and reference-doc versions stay unchanged until the human confirms the goal reached; only the human can reopen an achieved goal. |
| 9 | `prohibition-9` | cache of the unchanging | The cycle cache carries only the unchanging — the changeable never enters it. |
| 10 | `prohibition-10` | a return changes the kit | Returning a task changes at least one of the six kit units. |
| 11 | `prohibition-11` | instruction into the record | A human instruction outside the route is recorded as a change — it never goes unrecorded. |
| 12 | `prohibition-12` | a foreign defect goes back | A defect outside one's own work goes back per the route table — never fixed on the spot. |
| 13 | `prohibition-13` | address and expectation | A discrepancy is named with both the address and the expected value — either alone isn't enough. |
| 14 | `prohibition-14` | second diagnosis is a stop | A second identical diagnosis in a row is a stop, not another reassembly. |
| 15 | `prohibition-15` | key in one house | Credentials live by kind in exactly one place; a card names a credential and its status, never its value. |
| 16 | `prohibition-16` | clean zones | Files that ship to other projects carry no trace of a project; the history lives in cards, `.forma/living/` and `JOURNAL.md`. |
| 17 | `prohibition-17` | exit through the scrub | Whatever leaves for an external model or service passes a scrubbing script first; a refusal is fail-closed. |
| 18 | `prohibition-18` | commit in English | Commit messages of the protocol repository are English only; the project repository keeps its own language. |
| 19 | `prohibition-19` | code is ASCII | Executable code is ASCII: no Cyrillic in identifiers or comments; project-language data literals use `\u` escapes. |
| 20 | `prohibition-20` | a code travels with its name | In speech to the human the address never goes alone; the human name rides beside it. |

## Named keys

| Key | Name | In the ru mirror |
|---|---|---|
| `Plumb` | Plumb | отвес |
| `modelRegistry` | Model registry | реестр моделей |
| `roleModel` | Role-model binding | привязка роль — модель |
| `modelLedger` | Model ledger | модельная ведомость |

The Plumb: role-fit measure and fast gateway (Epic 8 `Plumb`) between slicing and execution (`PLUMB.md`). The ru mirror of this registry carries the Russian name «отвес». The three model keys are the protocol's dictionary (the mechanism of names), never project data: model addresses and values stay in `project/**` (prohibition 16). The model registry is the project's machine and human registry of models (maintained in Epic 1 `Broker`); the role-model binding is the registry's row "role × engine → address" and its candidate list (1–4); the model ledger is the per-role, per-model statistics `Core` reads.

## Where the name lives

- chat — skill `human-register`, "Names in the chat language";
- machine dictionary — `.forma/i18n/keys.json` (`lawSections` for law sections, `prohibitionNames` for prohibitions, `namedKeys` for named keys);
- 10 epics and vectors — `.forma/board/boards.json` (`contract_version: "2.0"`);
- law sections and prohibitions — this registry;
- cards — the board's card headlines; the chat form rides the dictionary mask `cardMask` (`.forma/i18n/keys.json`): Card-NNN "Title";
- goals and project epics — project data, never the machine dictionary (prohibition 16): a goal's name is the part after `·` in its `GOAL.md` heading, a project epic's name is the second column of `PROJECT.md`, "Project epics".
