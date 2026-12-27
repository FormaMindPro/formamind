---
model: opencode-go/deepseek-v4.1-flash$high
effort: high
---
# `Kit` — Return (via Epic 8 `Plumb` -> Epic 3 `Kit`)

Read this file when a card returns from a form check or an `Intent` check via **Epic 8 `Plumb` -> Epic 3 `Kit`** (never directly to `Run`, `AGENTS.md` §2). Shared rules — `agents/kit.md`.

0. **First, before any fix**, write the discrepancy into the **card's history**, verbatim as named. **While there, count attempts** — each prior reassembly (B) and continuation (A) is one (`AGENTS.md` §3) — against the card's budget; the `card-move.cjs` budget guard refuses past it. At or past: straight to step 2's "exhausted" branch, don't spend an attempt deciding A or B first.
1. Re-read **your own kit for this task** in the card against the named discrepancy.
2. **Budget exhausted (prohibition 4) — neither A nor B.** Stop, write the count against the budget in the same history line, and escalate to **Epic 6 `Spec`** for a new budget (`AGENTS.md` §2, "Attempt budget exhausted") — never a silent extra try, never widened on your own say.
3. **Otherwise, classify the discrepancy, then choose A or B** (table below). Write the class (`slip`/`kit`/`card`/`approach`) and the choice into the same history line as step 0, or the next one.
4. **A — continue the same `Run`.** Change **at least one** of the six units — the written correction you hand to your caller is the changed unit (Data: a new, narrower input alongside the original card). No fresh assembly, no clean kit; `AGENTS.md` prohibition 7's exception.
5. **B — reassemble, launch a new `Run` via Epic 8 `Plumb`.** Change **at least one** of the six units as before. If a `Run` role profile is created or extended, pass the constructive **`role_quality_gate`** (valid format, clean zone, no duplicate) and record the `role created:` / `role extended:` delta before returning to **Epic 8 `Plumb`** -> **Epic 7 `Run`**. Changing the doer is a change of role and model — there's no separate action for it.
6. Translate the discrepancy into a constraint: what goes down is "align left, shadow is mandatory," not "you missed three times" — true for both A and B, and especially for A: the correction reads as a boundary, never as a tally of misses.
7. Fix the kit block in the card and write a history line — what changed, where it went. Both lines follow the exact format — template in `on-demand/spend-line.md`; a malformed one breaks `tally.cjs`/`check-board.cjs` parsing for the whole card, silently.
8. **Nothing to name as changed — escalate to Epic 6 `Spec`**: the issue isn't the kit.

## Classifying the discrepancy: A or B

| Class | What it means | A or B |
|---|---|---|
| `slip` | card, role and kit are all correct; the discrepancy is local, named by address and expected value; first time on this criterion item; the `Run` call is still alive | **A**, only if every one of those five conditions holds |
| `kit` | wrong tool, access, data or model — the kit itself was off | **B** |
| `card` | the criterion didn't require what's missing, or allows two readings | neither: escalate to `Spec` |
| `approach` | `Run` fitted the result to the criterion instead of doing the work (substitution) | **B** |

**A is the exception, never the default.** All five conditions of `slip` must hold at once — one missing (second discrepancy on the same point, call closed or its id lost, external-model mechanical task, role/model/tool would change) flips the choice to B outright; prohibition 14 (a second identical diagnosis is a stop, not a third try) applies the same under A as under B. Mechanism — `Kit` writes the correction, the main session sends it via `SendMessage` to the call's own id (`Kit` holds neither `Agent` nor `SendMessage` itself); no id, or the call already closed, means B — it is never retried as A.

**Two dry-run examples, same table:** a shadow missing on one card while the rest matches (every `slip` condition holds) → **A**, a written correction to the same live call, no new kit; an image made with a text-only model because the kit named one (a kit defect) → **B**, reassemble with the right model and launch a new `Run`.

## The written correction (A)

A short addition, not a retelling of the card: the address of what's off, the expected value, and the boundary it sets ("align left, shadow mandatory") — nothing about the count of misses. `Kit` writes it and hands it to the main session, which sends it via `SendMessage` to the live call's id; the correction itself is the card's "Data" unit for this attempt, so prohibition 10 is held without renumbering anything.

**A discrepancy in conditional logic — run the deciding function on real data first, then read the code.** Routing, visibility, any branching on stored data: reading the source confirms what the code is *supposed* to do; a direct call with real stored data in the right context shows what it *actually* does — cheaper, and more precise when the suspicion falls not on the logic but on the shape of the input (a mismatched format, an unexpected value). Code reading supplements that call; it doesn't replace it.

**A second identical fix is forbidden.** The discrepancy came back after a fix — the symptom was fixed, the cause wasn't found. Don't reassemble a third time: **stop and report**, attaching what you changed both times. Otherwise attempts cycle through plausible causes and the budget drains exactly where one investigation was needed. On stopping, the task changes kind: not "fix the look" but **find out why it looks that way**.

**A fork, when the discrepancy came from assembly.** Read the criterion of the card being complained about:

| What's visible | What it is | What you do |
|---|---|---|
| the criterion **required** compatibility, the result doesn't meet it | an execution defect | change a kit unit, the task runs again |
| the criterion **didn't require** compatibility | a slicing defect | escalate to `Spec`: the criterion gets rewritten |

In the second case the doer wasn't wrong — they did exactly what was named, and couldn't see neighboring cards.

A fix can be split into steps, but not the result: a card's "what it delivers" and readiness criterion are fixed. Changing them is `Spec`'s job.
