# 6. Slicing and specifications (`Spec`)

Kind code: `discussion` · main goal: `project/goals/goal-discussion/GOAL.md`

Workshop of the **`Spec`** node (`boards.json`, `contract_version: "2.0"`): writing specifications, decomposing large goals into executable production tasks and waves, organizing execution order (`after-card-NNN`), and verifying input coverage.

| | |
|---|---|
| **Epic owner** | **`Spec`** (`approval_mode: core_only`, `exit_gate: spec_slice_ready`) |
| **Card residency** | cards **never jump** between epics (`card_stays_in_epic`): a standalone card is opened in Epic 6 **only** when `Spec` has a substantial front of work (writing a specification or slicing a large goal into child production cards and waves). Ordinary production cards are born and live directly in **Epic 7 `Run`**, while `Spec` serves their `spec:spec` stage |
| **Boundary with `Intent`** | human communication, interviews (`forma-grill-with-ui` / `grilling` / `market-interview`), and intent shaping (`GOAL.md`) belong to **`Intent`** in **Epic 9 `results`**; `Spec` never speaks directly to the human |
| **Who confirms** | `Core` (Epic 5 `balance`); an ambiguous end-image returns to `Intent` (Epic 9) |

## When a standalone card opens in Epic 6

A card in Epic 6 (`discussion`) is opened as a **parent specification / decomposition task** when:
- a large goal or multi-part initiative needs its own specification document (`project/cards/card-NNN/spec.md`) and wave plan;
- an exhausted attempt budget (slicing failure) or cross-card dependency conflict requires restructuring work.

Once `Spec` completes the decomposition, the Epic 6 card stays and closes in Epic 6, while the sliced production tasks are born and executed in **Epic 7 `Run`** (or the matching domain epic).

## Card creation and `new-card.cjs`

Board cards are created exclusively through core scripts:
- **Batch wave slicing:** `node .forma/board/slice-batch.cjs --spec <wave.json>` — creates production cards in the target epic, runs role matching via `Plumb` and model selection via `Broker`, fills `## Kit` on a match, and sets `after-card-NNN` dependencies.
- **Single card:** `node .forma/board/new-card.cjs --kind <code> --assignee Spec ...` (`--help` for all flags).
- **Quick draft mode (`--quick`):** `node .forma/board/new-card.cjs --quick "<Task title>"` — registers a card and creates `project/cards/card-NNN/draft.md` in ~300 ms, preventing cold-start recursive repo scans before a card exists.

### Duplicate detection and incremental graph

- **Duplicate check (`dup-check`):** `new-card.cjs` matches title word stems against the board graph (`.forma/living/graphs/board/graph.json`) and warns about similar cards (`--strict-dup` aborts on overlap; `--no-dup-check` disables during batch imports).
- **Incremental graph assembly:** `new-card.cjs` immediately updates the board graph (~75 ms) and triggers a central graph touch (`auto-graphs.cjs touch`).

## Linking specifications to production cards

To preserve context integrity between a parent Epic 6 card and child Epic 7 `Run` cards:
- **Specification link:** child cards reference the parent spec or draft in `## Kit` (`project/cards/card-NNN/spec.md` or `draft.md`).
- **Ordering dependencies:** execution order across cards and waves is declared via `after-card-NNN` labels.
- **Closing the Epic 6 card:** the Epic 6 card records the created card/wave addresses in `## Result` and closes in Epic 6 under `Core`.

## Process diagrams

1. **Specification decomposition into production epics:**
   ![Epic 6 Decomposition into Production](../assets/epic6-incubator-pipeline.svg)

2. **Direct entry vs full decomposition:**
   ![Direct Entry vs Full Pipeline](../assets/epic6-two-routes.svg)
