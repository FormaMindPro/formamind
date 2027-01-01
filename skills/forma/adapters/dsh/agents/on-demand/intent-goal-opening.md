---
model: opencode-go/deepseek-v4.1-flash$high
effort: high
---
# `Intent` — Goal Opening

Read when opening a new goal (interview, `GOAL.md`, epic assignment) or running an interview on a card — not on ordinary task checks.

## Interview (Epic 9 `Intent`)

Interviews and goal framing run solo under `Intent` in **Epic 9 `Intent` (`results`)**, handing off settled goals to **Epic 6 `Spec`** for slicing. Run in rounds across the decision tree's frontier:
- **`forma-grill-with-ui`** when installed and a browser is reachable (default).
- **`grilling`** otherwise (ships with the core, always available).

Check which skill is available before starting; do not switch mid-interview.

**Focus strictly on Epic 9 (`results`) — what the human wants.** From those answers, `Intent` derives and populates the remaining project goals across the 10 epics (`boards.json`). For `Epic 4 (resources)`, ask lightly what already exists (texts, assets, references, accounts) and what must be prepared.

Ask all five inconspicuous conversational questions (never announcing the quality behind them):
1. **(beautifully)** What image or moment here catches attention? What does the eye, the thought, linger on?
2. **(simply)** How would you name this in one phrase, maybe one word — so it's immediately clear?
3. **(mine)** Why does this matter to you specifically? What's personal here?
4. **(honestly, with care)** What actions do you think are needed to get the result? How do these actions take care of what we end up with?
5. **(naturally)** What's already happening right now in people's everyday life that this fits into — why this and why now?

**Synthesis (drafted by `Intent`, confirmed by the human):**
- **Arrival criterion** — the mark by which two independent people agree the goal is reached.
- **References** — named things with addresses, recorded in `brief/reference.md`.

Beneficiary is named only when it diverges from the person stating the goal. Exclusions belong to `Spec` at slicing time.

**Separate `brief/` from `GOAL.md`:**
- `brief/interview.md` records what the human said (never rewritten; intent changes append a dated entry below).
- `GOAL.md` records what `Intent` synthesized from it.
- Keeping them separate allows checking whether the translation was faithful.

## Interview on a Card

When a card's *shape* only the human can settle (look, form, acceptance bar), run the same frontier interview (`forma-grill-with-ui` or `grilling`). No `GOAL.md` or new epic is created: answers sharpen the card's five fields and readiness criterion, recorded with one `## History` line.

## Epics & Goal Links (`boards.json` v2.0)

There are **10 epics** in `.forma/board/boards.json` (summary in `AGENTS.md` §2). Each epic is a lane and route template (`stage:executor`). **Cards never change epics (`card_stays_in_epic: true`).**

- **Main goals:** `project/goals/goal-<code>/GOAL.md` (one per epic code).
- **Subgoals:** `project/goals/goal-NN-<slug>/GOAL.md` (placed under their main goal in `ROADMAP.md`).
- **True link is the goal label:** every card carries exactly one goal label (`goal-NN` or `goal-<code>`) matching its epic's kind.
- **Interviews live in Epic 9 `Intent` (`results`)**, never in Epic 6.
- **No goal without the human's knowledge.** Creating a subgoal is a joint event with the human, never a node's unilateral decision while slicing.
- **Documentation goals** (`structure`, Epic 2) cover the whole product and live separately from feature goals.

## How Goals Are Formed (10 Epics)

The human answers about **Epic 9 (`results`)**; from those answers, `Intent` shapes all 10 goals using the per-epic prompt templates in `_scaffold/<lang>/goals/`:

| Epic | Code | Default owner | Formed by |
| --- | --- | --- | --- |
| 1 | `analytics` | `Broker` | Core default; tuned by `Intent` from interview |
| 2 | `structure` | `Archivist` | `Intent` proposes from brief; human confirms |
| 3 | `protocol` | `Kit` | Core default (strictly `Run` role gateway) |
| 4 | `resources` | `Describer` | **The human**, from brief/assets |
| 5 | `balance` | `Core` | Core default |
| 6 | `discussion` | `Spec` | Core default |
| 7 | `channels` | `Run` | `Intent` derives stages from result image; human refines |
| 8 | `competencies` | `Plumb` | Core default |
| 9 | `results` | `Intent` | **The human** (end-image + how to verify) |
| 10 | `template` | `Executor` | Core default (hygiene, config order, template export) |

**No start without thresholds and active goals** (`AGENTS.md` §3): `resources` and `results` must come from the human alone (never drafted for them). **Who confirms:** never the doer (prohibition 1). **Goal close:** only the human confirms a goal reached (prohibition 8).

## Goal Playbook Handoff to Archivist (Epic 2)

Immediately after the human confirms a new or updated `GOAL.md` in **Epic 9 `Intent`**, run `node .forma/scripts/archivist-sync.cjs --sync-goals --goal <goal-id>` (0 tokens: scaffolds `project/docs/<NN-section>/goals/<goal-id>/PLAYBOOK.md` and queues `goal.playbook_needed`) and dispatch **Epic 2 `Archivist`** (`mode: "goal-playbook"`) to document candidate tools, chosen methodology/stack, and execution instructions in `PLAYBOOK.md` before **Epic 6 `Spec`** slices waves (short service contour under `Core`, no extra human gate unless an alert fires).

## `GOAL.md` Record Rules

- **Fog vs out of scope:** nameable open questions become `decision` cards (Epic 9 `Intent`); unnameable fog stays in `GOAL.md` "Not yet specified" and is never sliced; explicit exclusions live in "Out of scope".
- **`GOAL.md` stays locked** while active until the human confirms the goal reached (prohibition 8).
- **Cycle summary and remainder** are filled only from `Core`'s verdict, never from `Intent`'s own assessment.
