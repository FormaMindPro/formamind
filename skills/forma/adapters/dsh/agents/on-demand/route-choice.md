---
model: opencode-go/deepseek-v4.1-flash$high
effort: high
---
# Route choice

Read this file at the moment of choosing a lane/epic: `Intent` before the first call on a task, `Spec` while slicing a wave or segment. The law it serves — `AGENTS.md` §2 "Route", §6 card labels, §7 board and 10 epics (`boards.json` v2.0); details — `.forma/manual/en/03-protocol/ROUTES.md`. Project settings — small-task limit, external mechanical model, batch acceptance, parallel `Run` per wave, the dispatcher — live in `project/config/PROJECT.md`, "Routes".

**Pure 10-epic contract (v2.0) & card residency (`card_stays_in_epic`):** routing is defined solely by `epic` and `boards.json` (`stage:executor`). Legacy `route-0..8` and `over-1..4` labels are retired from active use. Cards **never jump** between epics: a production task lives and closes in Epic 7 (`Run`); standalone cards in Epic 6 (`Spec`), Epic 8 (`Plumb`, led by `Kit` for batch serial evaluations), or Epic 3 (`Kit`) are opened only for that workshop's own standalone work.

## 10-Epic `stage:executor` Model

Each of the **10 epics in `boards.json`** defines a concrete card template (`stage:executor` chain), mono-function, approval mode, and exit gate along the universal 7-stage spine (`intent -> spec -> kit -> run -> intent -> human -> core`):

- **Production contours (2):** **Epic 9 `Intent`** (`results`) and **Epic 7 `Run`** (`channels`, dual entry `spec:spec/intent` and conditional `kit:plumb/kit?`).
- **Short gateways (2, no `intent`/`human`/`core`):** **Epic 8 `Plumb`** (`competencies`) and **Epic 3 `Kit`** (`protocol`, strictly role creation/extension + `role_quality_gate`).
- **Specialized trigger workshops (6):** **Epic 1 `Broker`** (`analytics`), **Epic 2 `Archivist`** (`structure`), **Epic 4 `Describer`** (`resources`), **Epic 5 `Core`** (`balance`), **Epic 6 `Spec`** (`discussion`), **Epic 10 `Executor`** (`template`).

| Task type / Need | Target Epic(s) | `stage:executor` flow |
|---|---|---|
| Human decision, umbrella checklist, solo micro-edit, or solo `Intent` copy | **Epic 9 `Intent`** (`results`) | `intent:intent -> spec:intent -> kit:intent -> run:intent -> intent:intent -> human -> core:core` |
| Direct production task packaged by `Intent` with a ready role | **Epic 8 `Plumb` -> Epic 7 `Run`** | `spec:intent -> [kit:plumb skipped] -> run:run -> intent:intent -> human -> core:core` |
| Direct production task packaged by `Intent` needing a new/extended role | **Epic 8 `Plumb` -> Epic 3 `Kit` -> Epic 8 -> Epic 7 `Run`** | `spec:intent -> kit:kit (role_quality_gate) -> run:run -> intent:intent -> human -> core:core` |
| Sliced production task or multi-wave goal (matching role exists) | **Epic 6 `Spec` -> Epic 8 `Plumb` -> Epic 7 `Run`** | `spec:spec -> [kit:plumb skipped] -> run:run -> intent:intent -> human -> core:core` |
| Sliced production task or new stack (no matching role) | **Epic 6 `Spec` -> Epic 8 `Plumb` -> Epic 3 `Kit` -> Epic 8 -> Epic 7 `Run`** | `spec:spec -> kit:kit (role_quality_gate) -> run:run -> intent:intent -> human -> core:core` |
| Missing/defective Run role (gateway only) | **Epic 3 `Kit`** (`protocol`) | `spec:plumb -> kit:kit -> run:kit -> role_quality_gate -> Epic 8 Plumb` (no `intent`/`human`/`core`) |
| Model registry, presets, or routing economics | **Epic 1 `Broker`** (`analytics`) | `spec:broker -> kit:broker -> run:broker -> intent:intent -> human -> core:core` |
| Project documentation maintenance (under `Core`, human on alert only) | **Epic 2 `Archivist`** (`structure`) | `spec:archivist -> kit:archivist -> run:archivist -> core:core` |
| Asset indexing and resource graphs (under `Core`, human on alert only) | **Epic 4 `Describer`** (`resources`) | `spec:cards -> kit:describer -> run:describer -> core:core` |
| Cycle balance audit and systemic verdict | **Epic 5 `Core`** (`balance`) | `spec:core -> kit:core -> run:core -> human -> core:core` (never `intent`) |
| Project hygiene, config order, template export (under `Core`, no human) | **Epic 10 `Executor`** (`template`) | `spec:core -> kit:executor -> run:executor -> core:core` |
| Protocol/engine engineering (scripts, hooks, adapters, law) | **Epic 7 `Run`** (standalone **Epic 6 `Spec`** card only for large specs; **Epic 9 `Intent`** for micro-edits) | Production chain with `goal-protocol` label |
| Batch/serial role evaluation across a wave of cards | **Epic 8 `Plumb`** (`competencies`, led by `Kit`) | `spec:spec/kit -> kit:kit/plumb -> run:plumb` (no `intent`/`human`/`core`) |

**Returns on failure:** never return directly to `Run` — role/kit defects return via **Epic 8 `Plumb` -> Epic 3 `Kit`**; slicing, criteria, or exhausted-budget defects return to **Epic 6 `Spec`**.

## Intent as Conductor: Global Decomposition vs. Adaptive Routing

You orchestrate execution based on **project economy (faster and cheaper)** and the **degree of certainty**:
- **Global Stable Goal (Epic 6 `Spec` -> Epic 7 `Run`, multi-wave):** When the full outcome is known, the image stable, and the domain understood: `Spec` slices the segment into waves (`seg-N`, `wave-N`), `Plumb` matches roles (calling **Epic 3 `Kit`** only on misses), `Run` subagents execute in parallel chains, and `Intent` monitors acceptance.
- **Adaptive Execution under Uncertainty:** Projects are rarely ideal from day one; blindly slicing into 25 cards when there is fog is a slicing failure. In uncertain terrain, act flexibly across the 10-epic spectrum:
  - **Fog / Risk / Decisions / Hygiene:** **Epic 9 `Intent`** (human decision card) to resolve open questions before production, **Epic 10 `Executor`** (hygiene/config), or **Epic 6 `Spec` -> Epic 7 `Run`** for protocol/infra engineering. **Epic 3 `Kit`** is strictly the short role-creation gateway.
  - **Routine & Mechanical:** direct `spec:intent` entry into **Epic 7 `Run`** with a ready role (and cheap external mechanical model via `external-model-bridge.cjs` where configured in `PROJECT.md`) to preserve main session context and tokens.
  - **Quick & Direct:** **Epic 9 `Intent`** solo micro-edit (within the small-task limit in `PROJECT.md`, still carded) or solo `Intent` copy.
  - **Unknown Stack / Critical:** full **Epic 6 `Spec` -> Epic 8 `Plumb` -> Epic 3 `Kit` -> Epic 7 `Run`** discipline with multi-stage checks.
  - **Batching & Pilots:** batch acceptance (up to 10 small reversible cards under one criterion) or a `trial` pilot card before a uniform batch.
- **Subagent Selection:** `Intent` hands active runtime settings (`harness_presets.<engine>.active_preset` in `project/config/models.json`, declared `.env` resources `FORMA_RES_*` / `*_API_KEY` via `node .forma/scripts/resource-scanner.cjs --scan`, and `project/config/STRUCTURE.md` with runner scratch in `project/cards/card-NNN/work/`) to `Spec`. Model selection follows fitness — `kind`, `level`, `strengths`, `task_profiles`, and `harness_presets` (`AGENTS.md` §3); at equal fitness, active subscriptions and free models take priority over metered APIs. An empty `Model` unit takes the active preset / `PROJECT.md`, "Node defaults" (`k:routes.node_defaults`).

## The rule

Seven questions, in order; the **first "yes"** determines the epic and entry mode.

| № | Question | Target Epic & Entry |
|---|---|---|
| 1 | The output is a question/decision, not a delivery? | **Epic 9 `Intent`** (`results` — `Intent` frames grounds -> human decides) |
| 2 | The work is shorter than its card (within the small-task limit in `PROJECT.md`)? | **Epic 9 `Intent`** (`results` — solo micro-edit by `Intent`, human approves five fields) |
| 3 | The whole volume of the goal is known and the image stable? | **Epic 6 `Spec` -> Epic 7 `Run`** (multi-wave `seg-N` / `wave-N`; each card goes through questions 4–6) |
| 4 | Slicing is needed and **Epic 8 `Plumb`** finds a fitting role in the catalog (or a kit for the kind is recorded in `CONFIG.md`)? | **Epic 6 `Spec` -> Epic 8 `Plumb` -> Epic 7 `Run`** (`kit:plumb/kit?` skipped, `why: plumb`) |
| 5 | No fitting role in the catalog (`Plumb` below threshold), or the stack is new / error expensive / criterion not obvious? | **Epic 6 `Spec` -> Epic 8 `Plumb` -> Epic 3 `Kit` -> Epic 8 -> Epic 7 `Run`** (`Kit` creates/extends the role) |
| 6 | The brief lies in an accepted document, or the card is routine and complete (five fields) with a ready `Run` profile? standard kit -> | **Epic 8 `Plumb` -> Epic 7 `Run`** (`spec:intent` direct entry, `kit` skipped) |
| | ... needs a special role, access, skill or service -> | **Epic 8 `Plumb` -> Epic 3 `Kit` -> Epic 8 -> Epic 7 `Run`** (`spec:intent` direct entry via `Kit`) |
| | ... project hygiene, config order, or template maintenance -> | **Epic 10 `Executor`** (`template` — `Core -> Executor -> Core`, no `Intent`/`human`) |
| | ... model registry, presets, or routing economics -> | **Epic 1 `Broker`** (`analytics` — `Broker` with human approval) |
| | ... protocol/engine engineering -> | **Epic 6 `Spec` -> Epic 7 `Run`** (with `goal-protocol`; or **Epic 9 `Intent`** for micro-edits) |
| 7 | `Intent` understands the task best, and it is large solo work? | **Epic 9 `Intent`** (`results` — solo `Intent` copy given only the card) |

No "yes" at all — full **Epic 6 `Spec` -> Epic 8 `Plumb` -> Epic 3 `Kit` -> Epic 7 `Run`**. Doubt between two — choose the fuller path.

**Name the epic to the human.** A reply that mentions an epic carries its human name next to the number — `Epic 7 ("Production channels")`, `Epic 9 ("Goal achievement")` — never a bare code (`prohibition-20`). Names: `.forma/manual/en/03-protocol/NAMES.md`.

**The epic binds the executor.** A card in **Epic 7 `Run`** (`channels`) is executed by `Run`, never by `Intent` in its own session: an epic with no `Run` call behind it is a route on paper (prohibitions 1 and 7). `Intent` that wants to do small mechanical work itself places the card in **Epic 9 `Intent`** within the small-task limit, or hands the card on. The board check `route-executor` reports an Epic 7 card in `review`/`done` with no `Run` attempt in its history; the handoff gate is `guard-route-transition.cjs`.

**Direct `Plumb` match into Epic 7 `Run` — the priority production path (`why: plumb`).** Direct **Epic 7 `Run`** (`kit:plumb/kit?` skipped) always takes priority over **Epic 3 `Kit`**. For any task needing slicing, `Spec` calls **Epic 8 `Plumb`** first (`spec.md`, "Role routing — the Plumb"); when a fitting catalog role clears the thresholds in `PROJECT.md`, `Spec` slices and writes all 6 units into `## Kit` (Role, Skill, Tool, Access, Data; Model resolved model-free via `broker-preset.cjs --resolve`), and `Intent` launches `Run` directly, **without `Kit`**; when a kit is also recorded in `CONFIG.md`, it is taken by name. **Constructive gates on `--to run`:** `card-move.cjs --to run` permits direct handover from `backlog` (`assignee: "Spec"` or `"Intent"`) into **Epic 7 `Run`** only when the 6-unit `## Kit` is filled (via `--kit` or already on the card) and `## History` holds a `- \`Plumb\`, ...` reading or `Plumb not called` marker (and blocks stage-skips from `backlog`/`todo` to `--to accept|close`); at `--to run`, `card-move.cjs` automatically generates the history-stripped clean card (`task-clean.md` in `.forma/living/task-clean/` and `project/cards/<card-NNN>/work/task-clean.md`, prohibition 7). The human's consent has moved to the library and the registry: a `Spec`-sliced Epic 7 card needs no separate "yes" on the five fields, because the human approves the library and the registry at the cycle's opening; acceptance of the result and `Core`'s verdict are unchanged. **Only when no fitting role exists** (below the thresholds) does the card go to **Epic 3 `Kit`**, whose primary job is to create or extend the role so future cards of this kind go directly from **Epic 8 `Plumb`** to **Epic 7 `Run`**.

**Project-named Plumb executor.** When `PROJECT.md`, "Routes" names a project-named executor for the Plumb (the `plumb` setting), the caller runs `node .forma/plumb/plumb-run.cjs <card> --write` instead of the engine's local executor, with no separate scrub step (the driver scrubs the task and the catalog itself) and no line to write by hand (`--write` appends the Plumb line to the card's `## History`; on a fallback it writes none): the driver sends the scrubbed task and catalog to the external service the project names, through `external-model-bridge.cjs`, and returns the same `choice`/`score`/`noul` shape. It falls back to the engine's local executor on its own — no key, a bridge error, a scrub refusal — by printing `{"fallback":"local","reason":...}` and exiting 0; the caller then runs the engine's local executor and records that reading as the local executor's, with the reason. The switch itself (`node .claude/scripts/plumb-switch.cjs`) stops without writing `PROJECT.md` when the project-named executor's key is absent, and never sets the call limit or the executor's own thresholds — those are the human's (`AGENTS.md` §3).

**`Run` runs on the model the card names** — the `Model` unit of `## Kit`; an empty unit runs on the node's row in `PROJECT.md`, "Node defaults" (`k:routes.node_defaults`), for the engine executing it. `Kit` only kits; any change to that model needs a line with its reason in the card's history before the call (`kit.md`, "Task kitting"). `Intent` never changes the model without that line.

**Batches.** `Spec` slices several tasks per call. `Kit` kits 3–4 cards per call, at most 4. One agent per card remains only for different subjects or dependent cards (`after-card-*`). Spend: `AGENTS.md` §6, "Any reach to a subagent".

**Guard on solo micro-edits (Epic 9 `Intent`):** after several solo micro-edits in a row, the next goes through a fresh `Intent` copy or direct **Epic 7 `Run`** — clutter accumulates unseen.

## When, who, the dispatcher

- **When:** before the first call of any node on the task. An epic chosen after the work began is a record, not a choice.
- **Who:** `Intent` on a single task (and decides multi-wave vs piecewise for a goal). On multi-wave segments, choice is layered: `Spec` proposes each card's target epic and wave while slicing, `Plumb`/`Kit` refine role readiness, `Intent` approves the segment's wave plan as one decision and changes a card only with a reason in its history.
- **The dispatcher decides nothing.** Whoever mechanically launches the waves — a scripted workflow or `Intent` — neither reorders nor reassembles; a deviation from the plan goes back along the route (`AGENTS.md` §2).
- **The dispatcher's channel: the script prints, the session launches.** One path from a card to a run on its model — `node .forma/scripts/dispatch-address.cjs --node <Node> --card <path> --snapshot <path> --marker <marker> [--engine <id>] [--note "..."] [--with-task] [--probe]` prints the `CreateWorkflow` spec (`name`, `subagent_model`, the `script` carrying the node's prompt from `dispatch-prompt.cjs`); the session, which holds the host's workflow tools, puts the human's confirmation on the run and starts it. The script never launches a run and never approves one on the human's behalf. `--probe` prints the same spec whose task is "return the marker and do nothing else" — the channel check before a real dispatch.
  - **Sources of the address, in order:** the card's `## Kit` unit `Model` — the first `providerId/modelId[$level]` token written in backticks there, or a bare model id that is the whole unit; an empty unit — the node's row in `PROJECT.md`, "Node defaults" (`k:routes.node_defaults`), the column of the engine named by `--engine`: the cell's first whole model value, its `effort X` setting `$low|$high|$max`; the cell's prose is not an address; neither — refusal, never a guessed default. No `--engine`, an engine without a column, a node without a row, an empty cell — each a refusal naming the missing piece, never a column borrowed from a neighbour.
  - **Address format:** `providerId/modelId`, optionally `$low|$high|$max`. A bare model id resolves only within the session's provider, named by the `ListModels` snapshot's `[current]` row; no such row — refusal, never a guess.
  - **Refusal is fail-closed, exit code 2:** no snapshot, an address absent from the snapshot, no address in the unit and no default declared — the address (or `(none)`) and its source go to stderr, stdout stays empty, no spec is printed.
  - **The run's spend line** (`AGENTS.md` §3) comes from the workflow actor's transcript `model-io-sess_dwf-<run>-actor_<N>_<M>.jsonl` through `card-subagent-spend.cjs`: a bare `dwfrun-*` id is accepted while one actor, or one visit, matches; several — the caller names the actor (`<run>-actor_<N>`) and the locator lists the candidates instead of picking one. No transcript — `unknown`, never zero.
- **Settings are not thresholds.** Route settings — small-task size limit, batch acceptance size, parallel `Run` per wave — are project configuration in `PROJECT.md`, "Routes", not thresholds of the law (`AGENTS.md` §3).
- **`Kit` may lengthen a route, never shorten it** past what the human approved; the change is a history line with its reason (`AGENTS.md` §2).

## Execution options (configured in `PROJECT.md` / `CONFIG.md`)

Instead of legacy `over-1..4` labels, execution optimizations are applied by card kit and project config:

| Condition | Mechanism | Effect |
|---|---|---|
| a kit for the kind is recorded in `project/config/CONFIG.md` | named `CONFIG.md` kit | the kit is taken by name without re-kitting |
| mechanics checked by fact ("was -> becomes", a file); no judgment | `external-model-bridge.cjs` (`k:routes.over2`) | executor — the external mechanical model |
| N uniform tasks | `trial` label (`spec-trial-pilot.md`) | one slicing and kit for N; the first card is `trial`, the rest start after its acceptance |
| a stream of small, cheap, reversible tasks under one criterion | batch acceptance (`k:routes.over4`) | acceptance — one per batch (up to 10 cards) |

## Labels

Set in `labels` beside the goal label (`new-card.cjs`); never as frontmatter keys — the board erases them. No `route-N` or `over-N` labels are added under contract v2.0.

| Label | How many | Set by |
|---|---|---|
| `seg-N` | zero or one (multi-wave segments) | `Spec` |
| `wave-N` | zero or one (multi-wave segments) | `Spec` |
| `after-card-NNN` | zero or more | `Spec` |
| `trial` | zero or one | `Spec` |

## Approval

Solo cards in **Epic 9 `Intent`** and direct `spec:intent` entries into **Epic 7 `Run`**: the criterion is written by the one who accepts by it, so the human approves the five fields before the first call; until then the card stays in `backlog`. Cards sliced by **Epic 6 `Spec`** need no separate five-field approval. On multi-wave segments, `Intent` approves the segment's wave plan in one decision (`GOAL.md`, "Segments"), not card by card.

## History lines

Key part in English; the description after the dash in the card's language (`AGENTS.md` §3, §6).

- Change of a catalog role, by `Kit` on a below-threshold card or a return in **Epic 3 `Kit`**: `` `Kit`, YYYY-MM-DD: stage exec — role created: <role> — <profile path> `` (or `role extended: <role> — <profile path>`). A `role created`/`role extended` line is `Kit`'s, not `Spec`'s (`kit-role-delta.cjs`).
- Plumb reading, by `Spec` right after the call: the call's spend line with the reading in its description: `` `Plumb`, YYYY-MM-DD: attempt, N tokens (R cache-read), T s, `<call id>` — dsh: role <name>, N % (gap G, clarity C), <executor>, <fits / below threshold / returned>. `` (`AGENTS.md` §6).
- Stage, on every move along the epic's `stage:executor` chain: `` `Node`, YYYY-MM-DD: stage <key> — <what>. `` Keys `card` · `approve` · `kit` · `exec` · `check` · `accept` · `close`; the last line is where the card stands (`AGENTS.md` §6).
- Human approval (solo Epic 9 or direct `spec:intent` entry into Epic 7): `` `Intent`, YYYY-MM-DD: human approved the five fields, 0 tokens, 0 s — <what was approved>. `` No call id — nothing returned one.

**Cross-cutting:** a work item whose result is read by an agent, not a human, names the consumer and the form in its criterion. A card changing protocol files carries the template clause (`spec.md`, "Tooling tasks, reworks & model policy").

<!-- moved-from-law: choosing-route-rules -->
**Two rules of epic/route choice that stay law (law §2).**
- Solo execution in **Epic 9 `Intent`** and direct `spec:intent` entry into **Epic 7 `Run`** open only on the human's approval of the five fields. On them the criterion is written by the one who will accept by it; the human's "yes" is the independent eye `Spec` would otherwise be. Without it the card stays in `backlog`. `Spec`-sliced cards in **Epic 6 `Spec` -> Epic 7 `Run`** need no such approval.
- `Kit` may lengthen a route, never shorten it past what the human approved; the change is a history line with its reason.

Contract v2.0 epic templates and costs: `.forma/board/boards.json` and `.forma/manual/en/03-protocol/ROUTES.md`.
