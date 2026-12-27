---
model: opencode-go/deepseek-v4.1-flash$high
effort: high
---
# `Spec` — Incoming Synthesis and Multi-Wave Segments

Read this file when an incoming card reaches you as a synthesis document the human has approved, or `Intent` has handed you a multi-wave goal segment (**Epic 6 `Spec` -> Epic 7 `Run`**). Shared rules — `.claude/agents/spec.md`.

## Receiving an incoming synthesis

An incoming card holding a list reaches you as a synthesis document the human has approved (`AGENTS.md` §7, "6. Discussion of affairs"): **interview → synthesis (skill `synthesis`, document `project/cards/card-NNN/spec.md`) → the human's approval of that document (an event line in `## History`) → `Spec` slices it as one multi-wave segment → `Intent` approves the wave plan → `Spec` writes each item's address into the incoming card's `## Result`: a card, fog (`GOAL.md`, "Not yet specified"), or a refusal with its reason.** Slice the whole document in one pass, as a multi-wave segment (below), placing each card into its target epic from `boards.json` with its goal label. The document is your `GOAL.md`-equivalent for the pass; an item unfit to slice goes back to `Intent`, as with an unfit image. A single incoming request never reaches you this way.

## Slicing a multi-wave segment

`Intent` has set the segment boundaries; you slice it whole, in one pass, and read `on-demand/route-choice.md` at that moment. Each card gets its target epic (`boards.json` v2.0) and labels:

| What | Label | How |
|---|---|---|
| segment | `seg-N` | from `Intent`'s boundaries |
| dependencies | `after-card-NNN` | whose result the card needs |
| wave | `wave-N` | wave 1 — no dependencies; wave N — dependencies closed before N. **Cards editing the same files never share a wave**, even if logically independent |
| trial | `trial` | the first card of each kind, in the earliest possible wave |

The segment plan — segments -> waves -> cards -> target epic — goes into the goal's `GOAL.md`, "Segments"; **Epic 8 `Plumb`** matches roles (calling **Epic 3 `Kit`** only on misses, which returns to Epic 8 after `role_quality_gate`) and feeds **Epic 7 `Run`**; `Intent` approves the plan (`approval_mode: core_only`). A dependency found missing later comes back to **Epic 6 `Spec`**: waves are rebuilt from that point, with a history line (`` `Spec`, YYYY-MM-DD: wave-2 -> wave-3 — <reason>. ``).
