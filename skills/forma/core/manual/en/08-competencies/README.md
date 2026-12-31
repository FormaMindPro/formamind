# 8. Competence segments (`Plumb`)

Code kind: `competencies` · main goal: `project/goals/goal-competencies/GOAL.md`

Gateway for role-matching accuracy and structured evaluations (**`Plumb`**, `boards.json`, `contract_version: "2.0"`). Plumb is a lightweight measure (`light` tier for the active harness or external decision service `jev`, read-only, strict JSON): it measures task-to-role fit (`choice`, `noul`), scores task clarity (`score` 0–4), selects from a named candidate list (`List mode`), and runs role dup-checks before role creation.

| | |
|---|---|
| **Epic owner** | **`Plumb`** (`approval_mode: gateway_no_human`, `exit_gate: plumb_reading_recorded`) |
| **Who leads batch tasks** | **`Kit`** — when a wave needs bulk/serial role evaluation (e.g. matching roles for 10 tasks at once), `Kit` leads and provisions the batch card in Epic 8 (`spec:spec/kit -> kit:kit/plumb -> run:plumb`), while `Plumb` executes the serial comparisons |
| **Card residency** | production cards **never jump** from Epic 7 into Epic 8 (`card_stays_in_epic`): Epic 8 holds only standalone/batch professional evaluation tasks for `Plumb`. Creating and extending `Run` roles belongs to **Epic 3 `Kit`** (`protocol`) |
| **Who decides** | `Plumb` confirms nothing — it returns readings; the caller (`Spec`, `Kit`, or `Intent`) decides by thresholds |

## Boundary between Epic 8 `Plumb` and Epic 3 `Kit`

- **Epic 8 `Plumb` (`competencies`)** — *evaluation and comparison*: catalog role matching, `Kit`-led batch serial evaluations, candidate list selection (`List mode`), clarity scoring (`score`), and role dup-checks.
- **Epic 3 `Kit` (`protocol`)** — *creating and extending `Run` roles* (with mandatory constructive `role_quality_gate` before returning to `Plumb` for re-matching).
- **Experience store (`project/experience/`):** accumulated project experience feeds `Run` role profiles and reduces `Kit` calls (`kit_to_plumb` vector: `Kit` calls → 0, `Plumb` hit rate → 100%).

## Why this way — where it's explained

- [PLUMB.md](../03-protocol/PLUMB.md) — full Plumb specification (`choice`, `score`, `noul`, `List mode`, prohibition 17 scrubbing, executor measurement)
- [PROTOCOL.md](../03-protocol/PROTOCOL.md) — "Project memory", "A skill is an environment skill", "Reference materials"

Dynamics — graphs, change journal, dictionary — live in `.forma/living/`; the experience repository lives in `project/experience/`.

**Not to be confused.** "Competence segments" is section 8 (the `Plumb` role-evaluation gateway and competence experience). A "goal segment" (labels `seg-N`, `wave-N`) is a unit of slicing a goal into work (`GOAL.md`, "Segments"): a `seg-N` label never places a card in section 8.
