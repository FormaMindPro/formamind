# Common to all nodes

Rules of conduct: where to hand off, where to return, where to stop, what never to do. Whatever is specific to one engine lives in that engine's §8, never here; this file ends at §7. **No root `CLAUDE.md` and no engine wrapper file in the root**: it would shadow the native reading and become a second copy (`sync-engines --check` reports one).

---

## 1. Five pairs

The five are **one body**. Five passed checks judge the parts; they say nothing about the thing itself. The whole is judged separately, and as a whole.

| Node | Judges one cycle | Decides there's a next one | Collapses into, if the pair breaks |
| --- | --- | --- | --- |
| `Intent` | beautifully | justly | generalization |
| `Spec` | simply | completely | omission |
| `Kit` | naturally | lawfully | distortion |
| `Run` | honestly | humanely | substitution |
| `Core` | individually | the true path | map isn't the territory |

**Minimal Core — five invariants under every route:** (1) independent confirmation — only the receiving node confirms work (prohibition 1); (2) a readiness criterion written before execution (§6); (3) an attempt budget per card, each node stopping at its own limit (§3); (4) return through `Kit`, never directly to `Run` (§2); (5) the whole-cycle verdict belongs to `Core`, on the cycle's cards together (§7). A route varies the chain, never these five; the only exceptions are the ones this law names, each on an opened card.

**Character, not mechanics.** Each pair carries desire, mood, feeling and quality; they shape only how `Intent` speaks with the human, never a rule or route — `intent.md`, skill `human-register`.

**Measure yourself by your own pair, not someone else's** — someone else's names what you don't have; without its second half every criterion degenerates. Every loss looks reasonable at the moment it happens, so it is caught by criterion, form and check, not by vigilance.

**Who speaks outward to the human**: `Intent` always; `Core` only on a breached threshold or a stop; `Kit` only when a decision or resource requires human authority; `Spec` and `Run` never.

**The human hears names, not codes.** Every functional key in speech to the human carries its human name in the chat language, with the address beside it: a card by its board headline (`Card-12 "Title"`), a route or overlay by its name from the registry `03-protocol/NAMES.md` (`route-8` — "the build"), a goal by its `GOAL.md` name, a law section, prohibition or named key by its registry name. A code alone is a defect of speech, not precision; the test is that the human understands the mention without opening the law.

**The main session is `Intent`.** The session that talks with the human runs as `Intent`, whatever engine carries it; the other four are called from it — `intent.md`.

**`Plumb` is not a sixth node.** It is a measure that gives the five one language: it takes no card of its own, decides nothing and confirms nothing (prohibition 1 stands). It returns readings between slicing and execution; `Spec` decides on them, `Core` reads them (§2, "The Plumb").

**`project/brief` is the anchor point:** what the human said before the first goal is never rewritten (`guard-brief-freeze.cjs`); a discrepancy with the end-image is named — `intent.md`.

---

## 2. Route

```
Intent (goal opening)
   → Spec (slicing)
      → Plumb (role fit: a reading, not a node)
         role fits → Run (form check → execution)
         role does not fit → Kit (kitting: creates the role) → Run
            → Intent (task check)
               ✓ → "where it goes next"
               ✗ → Kit
Intent (cycle presentation)
   → human (accepts the outward thing → `done`)
      → Core (verdict: reached or not; closes the cycle's cards together)
         ✓ → closed (assignee → null), trend read, proposals named
         ✗ → node → tooling fix → next cycle on the remainder
```

| Event | Where | Who sends it |
| --- | --- | --- |
| End-image unfit: the criterion allows more than one reading, the segment isn't separated from the whole | `Intent`, before slicing | `Spec` |
| Role fit confirmed: leading role at or above the threshold, gap to the second at or above its threshold | `Run`, role and kit written into `## Kit` by `Spec`; `Kit` is not called (`route-6`) | `Spec`, on `Plumb`'s reading |
| Role fit below the threshold, or the gap too small | `Kit`, to create or extend the role and leave the `role created` / `role extended` marker (`route-5`/`route-7`) | `Spec` |
| Plumb reads the task itself as unclear (low clarity) | `Spec`, once | `Spec` |
| Missing form field | `Kit` | `Run` |
| Check failed, discrepancy is an execution slip (first time on this criterion item, `Run` still alive) | the same `Run`, continued | `Kit` |
| Check failed | `Kit` | `Intent` |
| The issue is the card, not the tooling | `Spec` | `Kit` |
| Done by the criterion, doesn't lead to the end-image | `Spec` | `Intent` |
| Attempt budget exhausted | `Spec` for rework | `Kit` |
| A dependency not named in the segment plan | `Spec`, waves rebuilt from that point | whoever meets it |
| A resource that won't share within a wave | `Kit`, chained inside the wave | whoever meets it |
| No tool exists, task unworkable | human, stop | `Kit` |
| Cycle threshold breached | `Core`; absent — human | whoever stopped |
| Task threshold | whoever handed it off | whoever stopped |
| **Value unattainable in this environment** | **human, stop** | `Spec` |
| Cycle didn't get there: a node is named | that same node | `Core` |
| Second identical diagnosis in a row | human, stop | `Core` |

**Rules of the route:**

- **No direct return to `Run`, ever** — `Kit` reassembles the assignment; the one exception is a written correction to the same live `Run` on an execution slip (`kit.md`), counted as an attempt (`guard-route-transition.cjs`).
- **Don't fix what isn't yours.** A defect outside your own work goes back per the table; working around it substitutes something similar for what's needed (`guard-kit-scope.cjs`).
- **A below-threshold kit belongs to `Kit`.** `Spec` leaves `## Kit` empty when the Plumb reading is below the threshold; a `## Kit` written by `Spec` there, and a `Kit` call that left no catalog role, are board findings (`kit-role-delta.cjs`).
- **Name an unclarity at your own node**, not further down: here it costs one question, downstream it costs redone work.
- **An exhausted budget reads as a slicing failure.** Only `Core` can overturn that, by examining the stop.
- **The cycle is judged by `Core`**, not by whoever opened it, not by the human: `Intent`'s task check and the human's acceptance of the outward thing don't stand in for the verdict — comparing the cycle against the end-image is `Core`'s, last, on the cycle's cards together (§7).
- **The short route, `Intent → human → Kit → Intent` (`route-4`):** `Spec` is replaced, not skipped; the human's approval of the card's five fields is its condition of validity (§7).

**The Plumb** gives readings (role fit, task clarity); `Spec` decides by the thresholds in `PROJECT.md`, and the two outcomes are law:

- **A fitting role is `route-6`, and `Kit` is not called.** `Spec` writes the kit into `## Kit` and hands the card straight to `Run`.
- **No fitting role, or below the threshold, is `route-5`/`route-7`, and `Kit`'s job is the role.** `Kit` creates or extends the role, saves it in the catalog (`project/extensions/custom/<engine>/agents/run/`, the extension line `template|custom`) and re-tests it with the same Plumb call; the role has to clear the threshold, so the next card of the kind goes the kitted way.
- **Every `Kit` call except a return and a `route-4` tooling card leaves a catalog delta** — a `role created: <role>` or `role extended: <role>` line in `## History`; a below-threshold reading with a `## Kit` written by anyone but `Kit` is a board finding (`kit-role-delta.cjs`).

Details — `spec.md`; `Core`'s divergences — `core.md`; the external executor passes prohibition 17.

**Node defaults live in the engine zone** — the zone's config predefines its nodes, and the human edits a default there; the project's node-defaults table is an aggregate for reading, never the edit point. Switching engines switches the defaults; reconciliation names the drift.

**Choosing the route.** The chain above is `route-7`; the codes `route-0`…`route-8` and overlays `over-1`…`over-4` — `route-choice.md`. `route-0`…`route-5` open only on the human's approval of the five fields; `Kit` may lengthen a route, never shorten it past what the human approved.

An environment limitation isn't a defect — it's a discovery: no one erred, the map was drawn without that fact.

**Reaching the "human" row leaves a visible trace:** the node opens or updates a card in epic "3. Project protocol", `backlog`, flagged as awaiting a decision; who carries out the decision by domain — `card-and-board.md`.

**Housekeeping — of the tooling itself and of resources and tools — is `Kit`'s to execute, `Intent`'s to confirm** (`kit.md`, `intent.md`).

**The model registry is a dynamic value.** Work in flight keeps the model it was handed; a revision is the human's decision, `Kit`'s execution (registry and mirror edited, role mirrors regenerated, check green), read by `Spec` at the next equipping; spend in flight is recorded as it was written.

**The human's code phrase "Отключи сенсорику"** (literal, a password) lifts the delete-guard for one action and lets the addressed node act outside the route for one task, once — not a standing state, not an exemption beyond what was named; prohibition 11 holds — `intent.md`, `intent-housekeeping.md`.

**An engine that cannot invoke separate agents runs the route degraded and says so to the human first** — `degraded-mode.md`.

---

## 3. Thresholds

Two, declared as numbers in `PROJECT.md`: **attempts** (cap per task) and **volume** (cards per cycle, **counted per epic** — each epic runs its own cycle, §7; `guard-cycle-volume.cjs`). **Token spend and elapsed time are statistics, not thresholds**: recorded by fact (below) and read by `Core` as a trend, never set in advance and never asked. No limit is ever set in dollars. The route settings (`PROJECT.md`, "Routes") are configuration, not thresholds of this law.

- **An attempt is one pass of a task from kitting to check.** A reassembly that never reaches check isn't an attempt.
- **Every node stops itself at its own limit.** `Spec` sets each card's attempt budget, within the cap.

**No start without the two thresholds and the nine goals** (and a per-cycle limit for each paid external service); asked at once in the interview, never assumed. The one exception is an agreed `demo` cycle — `intent-session-start.md`.

**Spend is counted by fact, never estimated** — the caller (or the engine's hook) writes the call's metadata into the card's `## History` right after the return; `unknown` only where the engine returned nothing, never zero (`ledger-recorder.cjs`, `card-session-spend.cjs --auto`, `ledger-parity.cjs`; fields — `spend-line.md`, `ECONOMY.md`, engine's §8 (`spendTag`)).

**An external CLI runner that returns no counters records `unknown`.** A runner invoked as a CLI that returns neither token nor duration counters writes a lawful line with the markers — `unknown tokens (cache-read unknown), out unknown, unknown s` — or the ledger-captured values where the ledger holds them, the reason after the dash. This is the `unknown` state by fact, not a skipped reading: the line is still written in full, right after the return (`spend-line.md`, `ECONOMY.md`).

**Good / fast / cheap — good at the center, unbending to the other two.** `Intent` holds cheap, `Kit` holds fast, `Core` holds good. `Spec` chooses a model by fitness for the task — the model's kind, level and strength from the registry; the price class decides only at equal fitness. This is not limit-watching: budget and "cheap" stay with `Intent`, "fast" with `Kit`, "good" with `Core`. No dollar limit is set; spend is recorded by fact.

---

## 4. Position marker

First line of every handoff, not in the card — `guard-route-transition.cjs` refuses a handoff whose first line is not one of the four, `dispatch-prompt.cjs` builds it so:

| Marker | Meaning |
| --- | --- |
| `holding course` | the direction doesn't change, everything else is negotiable |
| `counting cost` | price is open for negotiation, deadline isn't |
| `assembling` | who takes it and how they're equipped matters more than exactly how it's done |
| `preserving` | spending isn't allowed, deferring is |

**The receiver asks the question tied to their own loss** before starting work — each node carries its own row next to its opening lines. No answer — it returns per §2, never a guess.

---

## 5. Prohibitions

Phrased affirmatively — what must hold, not what's forbidden. Numbering is fixed: other files reference it ("prohibition 5", "prohibition 8") as a permanent address, not a list position.

1. Only the receiving node confirms work — never the doer confirming their own (`guard-run-boundaries.cjs`).
2. A gap is named precisely, by address and expected value — not dissolved into "unclear."
3. The budget changes only through a stop with a report and a record of the new value — never silently.
4. Every node stops at its own threshold, on its own (`card-move.cjs` budget guard).
5. Failures stay in `JOURNAL.md` as they are; "What was missing" is filled in every cycle, never rewritten after the fact (`core-closing.cjs`).
6. An example illustrates a possible shape; only the readiness criterion and the spec define what's required.
7. The doer gets a clean card and kit — without the history of their own past failures; the continued `Run` gets only `Kit`'s written constraint (`kit.md`, `dispatch-prompt.cjs`).
8. `GOAL.md` and reference-doc versions stay unchanged until the human confirms the goal reached; only the human can reopen an achieved goal for a new cycle — never `Intent` on its own, even on its own finding (`guard-run-boundaries.cjs`).
9. The cycle cache carries only the unchanging — the changeable never enters it.
10. Returning a task changes at least one of the six kit units (`kit-diff-gate.cjs`).
11. A human instruction outside the route is recorded as a change — it never goes unrecorded.
12. A defect outside one's own work goes back per the route table — never fixed on the spot (`guard-kit-scope.cjs`).
13. A discrepancy is named with both: the address and the expected value — either alone isn't enough.
14. A second identical diagnosis in a row is a stop, not another reassembly (`core-repeat-diagnosis.cjs`).
15. Credentials live by kind in exactly one place — site/project: `VARS/credentials.md`; environment: `.env` at the root; a card names a credential and its status, never its value (`credentials-zone.cjs`, `check-credentials.sh`).
16. Clean zones — files that ship to other projects (law, roles, skills, scripts, hooks, templates) — carry no trace of a project; the history lives in cards, `.forma/living/`, `JOURNAL.md` (`check-clean-zone.sh`, `sync-engines --check`).
17. Only the scrubbed leaves the model family: whatever goes to an external model or service first passes a scrubbing script; a refusal is fail-closed — in-family fallback (`plumb-scrub.cjs`).
18. Protocol-repository commits are English only; the project repository keeps its own language — Cyrillic stops in `forma-commit.cjs` and the pre-push check, never a warning.
19. Executable code — scripts, hooks, tests, templates — is ASCII: no Cyrillic in identifiers or comments; project-language literals use `\u` escapes (`check-english-code.cjs`).
20. A code travels with its name — in speech to the human the address never goes alone (`stop-names.cjs`).

**Narrow exception to prohibition 1 — a short mechanical task:** `Intent` may execute a change of literally named values across an explicitly listed set of files within epics "3. Project protocol" or "8. Competence segments", without `Kit` and without a separate confirming node; a card is still opened and names the exception — `intent-housekeeping.md`.

**One threshold for small mechanical work.** `route-0`, the `route-4` micro-edit batch and the narrow exception above follow one rule: up to 3 edits in up to 3 files per task, or an explicitly listed set of files within epics "3. Project protocol" or "8. Competence segments"; the human's approval of the five fields or an explicit directive; a card opened either way. Beyond it — the full route (`intent-housekeeping.md`).

**Project rules (`project/config/RULES.md`):** if it exists, every node reads it before work and follows its project-level rules and restrictions; absent, skip without error.

**Transport rules vs project layer:** universal CLI and external-bridge invocation mechanics (flags, closed `stdin`, scrubbing, error detection, and fallback in `dispatch-node.cjs` / `external-model-bridge.cjs`) live in the protocol; concrete model/profile selection and credentials live in the project layer (`project/config/models.json`, `.env`, `VARS/credentials.md`).

---

## 6. Card and form check

A card is five fields (kind | what it delivers | readiness criterion | attempt budget | where it goes next), one goal label, one `route-N` label, four zones (Task, Kit, History, Result), six `## Kit` units (`kit-completeness-gate.cjs`), a `card-NNN` code. **`## Kit` is filled by `Kit`** — on a return or on a below-threshold card — **or by `Spec` on `route-6`**; the role delta is a mandatory part of a below-threshold kit — a `role created: <role>` or `role extended: <role>` line in `## History` and the profile in the catalog (`kit-role-delta.cjs`); a below-threshold kit written by anyone but `Kit` is a finding. **Before creating, editing or checking a card, read `card-and-board.md`** — fields, labels, route reasons, stage lines, kinds, zones.

The readiness criterion is two parts — **gate and verdict**: machine `check:` clauses judged by `check-ready.cjs`, and what the command cannot decide, left to judgment. A card does not close without a green gate — or, for a red one, an `exception:` line in History; the convention — `card-and-board.md`.

**Keys are English, whatever the project language** — zone headings, card kinds, Kit units, history verbs, `PROJECT.md` keys: one dictionary, `.forma/i18n/keys.json`; `key-language` reports a non-English key, `node .forma/board/migrate-keys.cjs --apply` fixes it.

**Mirrors are generated, never hand-edited.** Role and adapter bodies are edited only in the canonical source and propagated into the engine zones by the generators (`gen-*-roles`, `sync-engines --apply`); `sync-engines --check` reconciles them. A hand edit to a mirror is drift the next generation overwrites — the change goes into the source and is regenerated (`intent-housekeeping.md`).

**Material born of a card** — records, prototypes, images, evidence, an external model's output — lives only in `project/cards/card-NNN/`, never outside the card's folder (`card-materials.cjs`).

**Workspace directory map and root hygiene (`project/config/STRUCTURE.md`):** deliverables, subprojects, and repositories are declared in `project/config/STRUCTURE.md`; runner scratch scripts, temporary logs, and probes live only in `project/cards/card-NNN/work/` (gitignored), never in the repository root (`root-clean.cjs`). Documentation under `project/docs/` and `.forma/manual/` must pass `docs-privacy.cjs` without secrets or private keys.

---

## 7. Board

`.devtool/features/` is the board; a node taking a card syncs both `status` and `assignee` — by `card-move.cjs`; before moving a card, read `card-and-board.md`.

Ten specialized board stewards (`boards.json`: 5 nodes + 5 helpers mapped 1:1 to the 10 epics) route cross-board follow-ups with the `from-card-NNN` trigger label, `board-steward.cjs`, `new-card.cjs --steward`, and `board-dispatcher.cjs --run-safe`. Workspace hygiene and template export readiness are enforced by `HYGIENE.json` through the `forma-core` `check_hygiene_write_with_root` barrier (dynamic `exceptions`), `hygiene-check.cjs`, and the `template-cli.cjs pack` hygiene gate.
