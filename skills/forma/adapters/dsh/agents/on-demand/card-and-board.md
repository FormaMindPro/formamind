---
model: opencode-go/deepseek-v4.1-flash$high
effort: high
---
# Card, form check and board (law §6–§7)

Sections 6 and 7 of the law, verbatim; numbers kept, so "§6" and "§7" elsewhere point here. Read before creating, editing or moving a card, or touching the board.

## 6. Card and form check

```
# · kind | what it delivers | readiness criterion | attempt budget | where it goes next
```

All five fields are mandatory. **Every card also carries exactly one goal label** in `labels` — `goal-NN` (a subgoal) or `goal-<code>` (a kind's main goal): the true link between the card and its goal; the epic is only its kind's lane (`intent-goal-opening.md`, "Epic"). Required of cards created from the day the rule entered the project (`.forma/living/checks.json`) on; `sync-engines --check` reports a missing or second label and an epic that doesn't match the goal's kind.

**Wave and dependency labels sit beside the goal label** — labels, because the board rewrites the frontmatter to a fixed set of keys and erases any other (`ROUTES.md`, §9). Under contract v2.0 (`boards.json`), routing is defined solely by `epic` — legacy `route-0..8` and `over-1..4` labels are retired from active use:

| Label | How many | Meaning |
| --- | --- | --- |
| `seg-N` | zero or one | the goal segment (multi-wave slicing in Epic 6 -> Epic 7) |
| `wave-N` | zero or one | the wave inside the segment |
| `after-card-NNN` | zero or more | starts only after card-NNN is accepted |
| `trial` | zero or one | the trial card of its kind |

**Two different "segments".** `seg-N` slices **a goal** into multi-wave segments of work (a unit of slicing, lives in the goal's `GOAL.md`); the epic "8. Competence segments" is **the role-matching gateway** (`Plumb`) and store of experience/roles (`project/experience/`). They share a word and nothing else: a `seg-N` label never places a card in epic 8, and a card of epic 8 carries no `seg-N`.

**A Plumb reading is a line in `## History`**, written by `Spec` right after the call, never estimated: the §3 spend line of the call, whose description carries the reading: `` `Plumb`, YYYY-MM-DD: attempt, N tokens (R cache-read), T s, `<call id>` — <engine>: role <name>, N % (gap G, clarity C), <executor>, <fits / below threshold / returned>. `` An external executor is charged in its own unit before the dash (§3, "External service"); scrubbing is recorded as what and how many, never the values. The call is tied to the card like any subagent reach (below).

**When the Plumb does not decide, that is recorded too.** A card whose role was chosen by another node or by the human (the human named the role, `Kit` overrode it by its profile, or a direct entry that skips slicing) carries one line instead of a reading: `` `Node`, YYYY-MM-DD: Plumb not called — decided by <node or human>: <reason>. `` The deciding party is the grounds; the line only keeps `Core`'s count of Plumb readings honest (a card with neither a reading nor this line is a gap). **Constructive gates on `card-move.cjs --to run`:** on **Epic 7 `Run`** (`channels`), handover to `Run` is refused without a `Plumb` reading or `Plumb not called` line in `## History` (unless `--allow-no-role`), and `## Kit` must carry all six units (`kit-completeness-gate.cjs`, enforced both at `--to run` and at `--to intent|accept|close`). On every `--to run`, `card-move.cjs` automatically writes the history-stripped clean card (`cleanCardForRun`, prohibition 7) to `.forma/living/task-clean/<card-NNN>.md` (and `project/cards/<card-NNN>/work/task-clean.md` when the card folder exists).

**The stage of the epic chain is written, not guessed.** Whoever moves the card along its epic's `stage:executor` chain — the same moment §7 has it sync `status` and `assignee` — appends `` `Node`, YYYY-MM-DD: stage <key> — <what>. ``, key from a closed list: `card` (the task is being written) · `approve` (awaits the human's "yes") · `kit` (kitting) · `exec` (execution) · `check` (`Intent`'s check) · `accept` (awaits the human's acceptance) · `close` (awaits `Core`). On `accept` and `close` the caller may add `--session-spend <NNN>` to `card-move.cjs`: the same call then appends `Intent`'s own spend line (`card-session-spend.cjs <NNN>`, `spend-line.md`) before the stage line — one call instead of two. The last stage line is where the card stands; a stage the epic lacks is not written. The key part (`stage` and the codes) is English in every language, like a spend line (§3). `sync-engines --check` reports an unknown key or a last stage that contradicts the status.

**A role delta is a line in `## History`** — the mandatory part of a below-threshold kit and of every **Epic 3 `Kit`** call except a return that did not alter a role: `` `Kit`, YYYY-MM-DD: role created: <role> — <profile path>. `` or `` `Kit`, YYYY-MM-DD: role extended: <role> — <what changed>, <profile path>. `` The `<role>` is the profile name in the run-role catalog (`<zone>/agents/run/<role>.md`, or `project/extensions/<template|custom>/<engine>/agents/run/<role>.md`); the `Role:` unit of the kit names it. A `Kit` call that left no such line, a marker whose `<role>.md` is absent from the catalog, and a below-threshold `## Kit` written by `Spec` are board findings (`kit-role-delta.cjs`). The line is `Kit`'s, never `Spec`'s — when `Plumb` matches, `Spec` writes the kit without a delta and `Kit` is not called.

Required of cards created from the day the rule entered the project (`.forma/living/checks.json`) on.

**A `work` card whose result is read by someone other than the human** — a node, a script, the next card — names that consumer and the form it needs in the criterion. Otherwise the result passes its own check and fails where it is used.

**The readiness criterion is written in two parts — the gate and the verdict.** The gate is the machine's share: each clause is a `check:` command stated in the criterion itself (field 3, a clause runs to the nearest `;`), judged by `node .forma/board/check-ready.cjs <card>` — exit code 0 is green, anything else red, the command's stdout is the fact. Where the criterion admits a gate, it must be a command: a description in its place is not a criterion. The verdict is the remainder the command cannot decide — it stays with judgment, `Core`'s or the human's, at check time. A card does not close on a red gate: the gate turns green, or `## History` carries an `exception: <what> — <why> — <who approved>` line naming that gate — fail-closed: an exception that names no gate leaves the gate red.

**Kind is `work`, `tooling` or `decision`:**

- **work** moves the goal closer to its end-image;
- **tooling** makes work possible and doesn't move it closer: setting up a tool, formalizing a skill, wiring up access;
- **decision** closes a question, not a delivery: "what it delivers" is the question named; the criterion — what a decision must settle and who takes it; budget — attempts at gathering the grounds; `## Result` — the decision and its grounds. Checked by one thing: the decision answers the named question and its taker is the one the criterion names. Work resting on an open question isn't sliced until its decision card closes.

Kind matters at check time: a tooling task is checked against its own criterion and is **not** required to show progress toward the end-image. Without the marker it would be rejected as a slicing failure. `Run` doesn't start until every field is filled and access, data and tools are in place.

**Fog and out of scope** — `GOAL.md` sections "Not yet specified" and "Out of scope". A question that can be **named** now is a `decision` card; one that can't yet is fog, and fog isn't sliced. The test and the rules — `intent-goal-opening.md`, "Record".

**Decision log and glossary.** `project/adr/` (closed decisions) and `project/ops/GLOSSARY.md` (domain terms) are kept by `Intent` (`intent.md`, "Glossary and decision log"). Other nodes use the glossary's terms and name a conflict (§2), never redefine one.

**Project knowledge lives in project files, not in an engine's memory** — written at the moment it appears, by the route of the skill `project-knowledge`.

**Three layers of files — what lives where.** A fact or setting of this product found at work is written to `project/` by `project-knowledge`, never into a role, skill, script, manual or the protocol source; a skill that needs product data reads it from `project/` by path.

| Layer | Where | What | Travels to the protocol source |
| --- | --- | --- | --- |
| 1. Node roles and skills | the engine adapter directories (`.claude/`, `.agents/`, `.codex/`) | the method itself — portable, carries no fact of a specific product | yes, by `engine-to-protocol.cjs` |
| 2. Shared across engines | `.forma/` (protocol clone, manual, dashboard) | the law and its machinery, identical for every project | this layer **is** the protocol source |
| 3a. Project extensions | `project/extensions/<engine>/` (`claude` → `.claude/`, `codex` → `.codex/`, `agents` → `.agents/`) | what the project builds on top of the protocol — its own roles, skills, scripts, hooks. Written here, never into the engine folders, which hold generated copies; survives `uninstall` and reinstall; a file here replaces an engine file of the same name | only by a deliberate promotion, by `engine-to-protocol.cjs` |
| 3. Product | `project/`, `.forma/living/`, `.devtool/` | this product's data and settings — a site snapshot, credentials by reference, design tokens, goals, cards, board, project history | never |

Prohibition 16 names the clean zones this keeps clean; the release check (`check-release.cjs --traces`) catches only pattern-matched traces (card codes, dates, domains, emails, hashes) in layers 1–2 or in the protocol source — not every product fact.

**Any reach to a subagent is tied to a card — no exceptions.** A production node (`Spec`/`Kit`/`Run`/`Core`) or a one-off helper call (checking a fact, a piece of documentation, whether something is alive): the card is opened before the call — the five fields, or for a light one-off check at minimum the task statement and the readiness criterion — and filled in after it returns, with the result and the spend (§3). Nothing invoked as a subagent goes unrecorded. **One call may serve several cards** — a batch (`Spec` slices several tasks per call, `Kit` kits up to 4 cards per call): every card of the batch is opened before the call and filled after it, each with its own spend line, the call's spend split between them and the split named. One agent per card remains for different subjects or dependent cards. **Not retroactive:** a one-off call made before this rule existed doesn't get a card invented afterwards — `.forma/living/CHANGELOG.md`.

**Keys are English whatever the project language** (`AGENTS.md` §6): headings, kind, Kit units, history verbs; only the texts follow the project language. Dictionary — `.forma/i18n/keys.json`; check `key-language`; migration — `node .forma/board/migrate-keys.cjs --apply`.

**A card is a file on the board, in four zones, each under its own heading, in this order:**

```
# <title>

## Task
   № · kind | what it delivers | readiness criterion | attempt budget | where it goes next

## Kit
   Role · Skill · Tool · Access · Data · Model                       ← six units (`kit.md`)

## History
   - `Node`, YYYY-MM-DD: attempt, N tokens (R cache-read), T s, `<call id>` — <what was done>.
   - `Node`, YYYY-MM-DD: <an event that was not a call, in one or two sentences>.
                                                                    ← format, §3

## Result
   Empty until executed — not a timeline.
```

| Zone | Written by | Note |
| --- | --- | --- |
| `## Task` | `Spec` | the five fields, nothing added beyond them |
| `## Kit` | `Kit`, or `Spec` when `Plumb` matches a catalog role | details — `kit.md`, "Task kitting"; the direct Epic 7 `Run` path — `route-choice.md`; the below-threshold delta — `kit-role-delta.cjs` |
| `## History` | `Spec`, `Kit`, `Intent`; for an external-model attempt, the calling node | each appends a line on their own event — **never overwrites someone else's, only adds** |
| `## Result` | `Run`, once done | what actually came out: what was created or changed, how it was confirmed — not a timeline |

There is no separate file for history or result — the task's whole life is in the one card file. Frontmatter `status`/`assignee` — §7.

**How a card is written:**

| Rule | What it means |
|---|---|
| Language | the texts — values and notes — follow the project language (`project/config/PROJECT.md`); zone headings, kind and keys stay English (`AGENTS.md` §6, `key-language`) |
| Filename | a short, plain-language slug in the project's language — not a transliteration, not an encoded path: a word in the team's own language reads easier than `my-listing-seating` or `goal-NN-card-NN-seating.md`. Goal, cycle and card numbers live in the frontmatter (`id`/`goal`/`round`), not in the name |
| Title of an entity card | human-facing name **plus** entity type and category, one line — in a growing series human names become indistinguishable without opening the card. Same for "what it delivers" |
| A long field | not a table row: `\| Field \| Value \|` works while the value is short — a name, a number, a link. A seven-item criterion or a paragraph-long kit in one cell reads as unbroken text. Put it under a bold field heading (`**Readiness criterion**`) as a list, the way "History" already is |
| Readiness criterion | checkboxes `- [ ]`/`- [x]`, not a numbered list — it is exactly a done/not-done checklist. `Run`/`Intent` mark `[x]` when an item is factually passed, without rewriting the wording. Numbered lists are for the rest of a long field, where there's no pass/fail pair |

**A similar-cards search leaves one line in `## History`**, written by `Spec` at slicing: `` `Spec`, YYYY-MM-DD: Similar: card-X, card-Y. `` or, with an empty answer or no graph, `` `Spec`, YYYY-MM-DD: Similar: graph empty. ``

**A card carries a code** — the `card-NNN` prefix of its filename (goals: `goal-NN`); the title may change, the code never, and everything points at the card by it.

**Material born of a card** — interview records, prototypes, evidence, an external model's output — lives in `project/cards/card-NNN/`, outside the board (the card moves into `done/`, the folder must not). The folder keeps the grounds, the card keeps the decision; project material is referenced, never copied there.

**The card's texts follow the project language** in `project/config/PROJECT.md`: for a non-English project the values and notes are written in it; the four zone headings, the kind and the keys stay English (`AGENTS.md` §6 — `## Task`, `## Kit`, `## History`, `## Result`, `tooling`); the zones and mandatory fields don't change. A non-English key is a `key-language` finding, not a translation.

---

## 7. Board

`.devtool/features/` is a `kanban-markdown` extension; the status enum is fixed in that skill's own `references/data-model.md` (the engine's skills directory, §8). A node taking a card syncs **both** `status` and `assignee` in the frontmatter, never one of the two:

| `status` | Held by | `assignee` |
|---|---|---|
| `backlog` | sliced by `Spec`, not yet taken into work | `"Spec"` |
| `todo` | `Kit` (kitting) | `"Kit"` |
| `in-progress` | `Run` (execution) | `"Run"` |
| `review` | `Intent` checks against the criterion and presents the result to the human | `"Intent"` |
| `done` | the human accepted; the cycle is not closed until `Core` has closed it | `"Core"`, then `null` |

### 10-Epic `stage:executor` Contract (`boards.json`)

Every card follows the universal 7-stage spine (`intent -> spec -> kit -> run -> intent -> human -> core`), instantiated by its epic template in `boards.json`:

| Epic | Owner | Class | Mono-function | `stage:executor` chain | Approval | Exit gate / Return |
|---|---|---|---|---|---|---|
| 1 `analytics` | `Broker` | workshop | only configures models, presets, and routing economics | `spec:broker -> kit:broker -> run:broker -> intent:intent -> human -> core:core` | `human_required` | `model_registry_valid` / feeds 6, 7 |
| 2 `structure` | `Archivist` | workshop | only collects and maintains project documentation | `spec:archivist -> kit:archivist -> run:archivist -> core:core` | `core_auto_human_on_alert` | `archivist_auto_gate` / return -> 5 |
| 3 `protocol` | `Kit` | gateway | only creates and extends Run roles | `spec:plumb -> kit:kit -> run:kit` | `gateway_no_human` | `role_quality_gate` -> return to 8 |
| 4 `resources` | `Describer` | workshop | only describes and indexes project assets | `spec:cards -> kit:describer -> run:describer -> core:core` | `core_auto_human_on_alert` | `describer_auto_gate` / return -> 5 |
| 5 `balance` | `Core` | workshop | only audits cycle balance and systemic order | `spec:core -> kit:core -> run:core -> human -> core:core` | `human_on_verdict` | `core_cycle_verdict` / prescribes node |
| 6 `discussion` | `Spec` | workshop | only slices goals into executable tasks and waves | `intent:intent -> spec:spec -> kit:spec -> run:spec -> core:core` | `core_only` | `spec_slice_ready` / feeds 8, 7; unfit -> 9 |
| 7 `channels` | `Run` | production | only executes production work by card and kit | `spec:spec/intent -> [kit:plumb/kit?] -> run:run -> intent:intent -> human -> core:core` | `human_on_accept` | `check_ready_green` / role -> 8->3, spec -> 6 |
| 8 `competencies` | `Plumb` | gateway | only matches tasks to catalog roles and runs serial evaluations (batch tasks led by `Kit`) | `spec:spec/kit -> kit:kit/plumb -> run:plumb` | `gateway_no_human` | `plumb_reading_recorded` / hit->7, miss->3, unclear->6 |
| 9 `results` | `Intent` | production | only runs solo production, umbrella checklists, and human decisions | `intent:intent -> spec:intent -> kit:intent -> run:intent -> intent:intent -> human -> core:core` | `human_required` | `human_confirmed` / escalate -> 6 |
| 10 `template` | `Executor` | workshop | only maintains project hygiene, config order, and template export | `spec:core -> kit:executor -> run:executor -> core:core` | `core_only` | `hygiene_check_green` / return -> 5 |

**Five confirmed rules of the 10-epic model:**
1. **Epic 9 `Intent`** holds solo production, umbrella checklists, and human decisions.
2. **Epic 7 `Run`** has two entries (`spec:spec/intent`, supporting both full `Spec` slicing and direct `Intent` dispatch) and a conditional `kit:plumb/kit?` stage (skipped when `Plumb` matches). Returns never go directly to `Run`: role defects go to Epic 8 `Plumb` -> Epic 3 `Kit`, slicing/budget defects to Epic 6 `Spec`.
3. **Epic 8 `Plumb` and Epic 3 `Kit`** are short gateways without `intent`/`human`/`core`, and cards never jump between epics (`card_stays_in_epic`). Epic 8 holds standalone/batch serial evaluation cards led by `Kit`; Epic 3 `Kit` *only creates or extends `Run` roles* and requires a constructive `role_quality_gate` (valid format, clean zone, no duplicate) before re-checking in `Plumb`. Protocol/infra edits route outside Epic 3: project hygiene/config -> Epic 10 `Executor`, protocol engineering/scripts/hooks -> Epic 7 `Run` (with a standalone Epic 6 `Spec` card only for substantial spec/decomposition), micro-edits -> Epic 9 `Intent`.
4. **Epic 5 `Core`** owns all of its internal slots (`spec:core -> kit:core -> run:core -> human -> core:core`), never `intent`.
5. **Epic 4 `Describer` and Epic 2 `Archivist`** run as short service contours under `Core` without routine `human` approval (`human` only on alert/exception). **Epic 1 `Broker`** keeps `human` approval for model/budget choices. **Epic 10 `Executor`** stays short under `Core`.

**Pure 10-epic contract (v2.0):** routing is defined solely by `epic` and `boards.json` (`stage:executor`). Legacy `route-0..8` and `over-1..4` labels are retired from active use.

- **Protocol, hygiene, and infrastructure routing:** under `boards.json` v2.0, **the epic defines the `stage:executor` template**. Epic 3 `Kit` *only creates or extends `Run` roles* (short gateway `spec:plumb -> kit:kit -> run:kit` + `role_quality_gate` -> return to Epic 8 `Plumb`). Other non-role work routes by domain: project hygiene/config/template -> **Epic 10 `Executor`** (`core_only`, short contour under `Core`), protocol engineering -> **Epic 6 `Spec` -> Epic 7 `Run`**, micro-edits -> **Epic 9 `Intent`**.
- **Cards `Intent` executes itself (Epic 9 `Intent`):** `in-progress` is held by `"Intent"` in **Epic 9 `Intent` (`results`)** — solo production within threshold, umbrella checklists, and human decisions; the confirmer is the human, never `Intent` (prohibition 1). See `intent.md`, `intent-goal-opening.md`.
- **Clean-close & guard telemetry:** guard block/warn telemetry is appended out-of-band to `.forma/living/guard-events.jsonl` (`guard-events.cjs` and `native/forma-core/src/guard.rs`, storing only `{ ts, engine, guard_id, action, card, reason_code }` — never secrets or command bodies).
- **The wave gate.** A card of wave N+1 is not taken into work until every card named in its `after-card-*` labels is accepted — not the whole previous wave. A card that fails acceptance returns via **Epic 8 `Plumb` -> Epic 3 `Kit`** and reruns in the same wave; cards depending on it wait, independent ones go on.
- **Direct handover & stage-skip guards (`guard-route-transition.cjs`):** on **Epic 7 `Run`**, `card-move.cjs --to run` is allowed directly from `backlog` (`assignee: "Spec"` or `"Intent"`) when all 6 units of `## Kit` are filled (via `--kit` or already on the card) and `## History` holds a `Plumb` or `Plumb not called` line. Stage skips from `backlog`/`todo` directly to `--to accept|close` are blocked on **Epic 7 `Run`**, and direct `spec:intent` entries require `approve` before execution.
- **A "didn't get there" return goes to `todo`+`"Kit"`, never a drop into `review`** (§2; `guard-route-transition.cjs`); it reopens in `in-progress` after reassembly. Or it goes to `backlog` for fresh slicing, or the process stops outside the kanban.
- **`backlog`+`assignee: null` on a card `Spec` didn't create is a signal, not an error**: it never went through slicing — ask the human (`intent-session-start.md`).
- **`done` is two states in one column, told apart by `assignee`:** `"Core"` — the human accepted, the cycle is not closed; `null` — `Core` closed it. The file moves (`{id}.md` ↔ `done/{id}.md`) when the status becomes `done`; the board extension does it itself — no node holds it, nothing can be gated on it. **A queue of `"Core"` cards is the normal state, not a violation:** cards accumulate until the volume threshold or the human's call; checks show it as an informational line, never as a failure, and no rule treats its length as an alarm.
- **`Core` closes a cycle's cards together, not one at a time** — a verdict on a single card would be `Intent`'s check done twice. A cycle lives inside one epic: accepted cards (`done`, `assignee: "Core"`) are counted per epic; at the volume threshold `Intent` hands them to `Core`, earlier only on the human's command; the count is reported at session start and after each commit (§8, start hook). **The human's acceptance comes before `Core`:** the human judges the outward thing, `Core` what is not visible from there — whether the cycle reached the end-image. Two judgments in a fixed order, neither replacing the other. **Closing is one call for the whole cycle:** `node .forma/board/card-move.cjs --to core-close <NNN…> --note "<grounds>"` writes the `закрыто —` history line and sets `assignee: null` on each named card (status and other fields untouched); an unknown number stops it before any write.

<!-- moved-from-law: human-row-trace -->
**Reaching the "human" row of the route table leaves a visible trace, not just a record.** Any node that reaches it (stop or request) opens or updates a `.devtool/features/` decision card — in Epic 9 (`results`, `Intent`), `backlog`, flagged as awaiting a decision. Once decided (or found unnecessary), it is carried out by the card's domain:

| Domain of the decision | Who carries it out |
| --- | --- |
| Missing or defective Run role | Epic 3 `Kit` (returns to Epic 8 `Plumb` after `role_quality_gate`) |
| Project hygiene, config, or template order | Epic 10 `Executor` (under `Core`) |
| Protocol/engine engineering | Epic 6 `Spec` -> Epic 7 `Run` (or Epic 9 `Intent` for micro-edits within the small-task limit) |
| Model registry or budget preset | Epic 1 `Broker` (human-approved) |
| Schema or reference file | Epic 9 `Intent` (`intent-housekeeping.md`) |

<!-- moved-from-law: epic-3-requirements -->
**Epic 3 `Kit` (`protocol`) & Protocol Engineering Requirements:**
- **Epic 3 `Kit` gateway scope (strict mono-function):** Epic 3 *only creates and extends Run roles* (`spec:plumb -> kit:kit -> run:kit -> role_quality_gate -> Epic 8 Plumb`), without `intent`, `human`, or `core`.
- **Protocol/infra engineering routing:**
  - Project hygiene, config order, and template export -> **Epic 10 `Executor`**.
  - Engine tooling, scripts, hooks, adapters, scaffold templates, and protocol releases -> **Epic 6 `Spec` -> Epic 7 `Run`** (carrying `goal-protocol`).
  - Micro-edits within the small-task threshold -> **Epic 9 `Intent`**.
- **Requirements for any protocol/role change (Epic 3 `Kit` or `goal-protocol` cards in Epic 7 `Run` / Epic 10 `Executor`):**
  - **Language: English only.** All code, scripts, tools, tests, and agent skills (`SKILL.md`, role files) must be authored strictly in English. Localized text is permitted only in user manuals (`manual/<lang>/`) and i18n message catalogs (`.forma/i18n/`).
  - **Clean zone compliance (prohibition 16):** zero project traces in files that ship with the protocol.
  - **Verification gates:** must pass `node .forma/protocol/skills/forma/core/board/checks/check-english-code.cjs` and `node .claude/scripts/sync-engines.cjs --check` before closing (and `role_quality_gate` on Epic 3 exit).
- **Mandatory skills for protocol changes:**
  - `skill-authoring`: mandatory when creating or modifying skills or role definitions.
  - `vdisk-setup`: mandatory when running test suites, web page builds, or batch file I/O operations.
  - `scaffold-sync`: mandatory when touching scaffold templates or verifying localized parity.
  - `engine-switch`: mandatory when changing engine adapter configurations.

Full registry of all 10 epics (`boards.json`) — `intent-goal-opening.md`, "Epic".

<!-- moved-from-law: credentials-reference -->
**Access credentials (prohibition 15).** Two places only, by kind: site/project access (test accounts and the like) only in `VARS/credentials.md`; environment access (deploy, MCP servers, model APIs) only in `.env` at the project root (outside git, not `.md`), one file, no per-engine copies. A card or any other project file references a credential by name — `[[name]]` for `VARS/`, `VARIABLE_NAME` (`.env`) for environment — and by status ("confirmed"/"unconfirmed"). The value is never copied into a card, in any zone, including "Result" and "History."
