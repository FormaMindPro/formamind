---
name: feedback-to-goals
description: Closed-loop product feedback skill bridging customer support tickets, social comments, user feedback, and refusal interviews into structured goal candidates for Intent (Epic 9) and Spec (Epic 6) without ever mutating GOAL.md directly.
---

# feedback-to-goals - closed-loop signal routing

Turns external audience signals into disciplined product and messaging decisions. Bridges live market reality back into `Intent` (Epic 9) for human goal approval and `Spec` (Epic 6) for slicing.

## Inputs

- **Support tickets** - recurring friction, setup failures, billing confusion, refund reasons.
- **Social comments and reviews** - public reactions, questions under ads or posts, third-party reviews.
- **User feedback** - onboarding surveys, churn notes, feature requests, exit-path usage logs.
- **Refusal interviews** - structured conversations with people who considered buying and walked away. Under `acceptance-market`, **one refusal interview is worth three purchases**: the refuser stands at the exact barrier the message or product missed.

Every signal entry must keep its verbatim quote, source reference (ticket ID, URL, or interview log), date, and funnel stage where the person stood.

## Classification taxonomy

Assign every signal cluster to exactly one class:

| Class | Definition | Next route |
|---|---|---|
| `product-gap` | The product itself lacks a capability, breaks in real use, or fails to deliver what was honestly promised. | Goal candidate -> `Intent` (Epic 9) for human decision, then `Spec` (Epic 6) for slicing. |
| `message-gap` | The product works, but an artifact missed a barrier, skipped the acceptance order, or triggered creative overdose. | Offer/content revision card -> `Spec` (Epic 6) or `run-offer-architect` / `run-content-director`. |
| `channel-gap` | The message was sound, but the channel cannot hold the required mood (for example, proof asked of an interruption feed). | Channel reallocation -> `Intent` (Epic 9) / `Spec` (Epic 6) channel plan update. |
| `noise` | Isolated outlier, spam, off-segment traffic, or unverified claim with no repeatable pattern. | Log in digest and discard; do not open a goal or card. |

Never collapse a `product-gap` into a `message-gap` to avoid engineering work, and never turn a `message-gap` into a feature request when the real defect is unclear proof or hidden terms.

## Goal candidate format (for `Intent`)

Produce a structured report (saved in the card's output folder or `project/resources/market/feedback-digest.md`) containing:

1. **Signal summary** - window covered, total items processed, counts by class (`product-gap`, `message-gap`, `channel-gap`, `noise`), and refusal interview count.
2. **Barrier drop table** - funnel pass-rates and refund/exit usage mapped to the five barriers (`beauty`, `simplicity`, `individuality`, `honesty`, `naturalness`).
3. **Goal candidates** - one block per candidate:
   - `title`: concise human-readable goal candidate title
   - `class`: `product-gap` | `message-gap` | `channel-gap`
   - `barrier`: dominant barrier affected
   - `evidence`: at least two verbatim quotes (or one refusal interview particular) with source and date
   - `proposed_outcome`: concrete observable change that would close the gap
   - `recommended_route`: `Intent` (Epic 9) for new goal approval or `Spec` (Epic 6) for existing-goal re-slicing
   - `open_question`: single decision the human must make before committing scope

## Hard guards

- **Prohibition 8 - never mutate `GOAL.md`.** This skill produces goal *candidates* for `Intent` and the human. `GOAL.md` stays locked until the human explicitly confirms a new goal or reopens an achieved one.
- **No dark-pattern KPIs (`acceptance-market`).** Never propose a goal that raises commit rate by hiding price, delaying conditions, adding fake urgency, or making the exit harder.
- **Refund and exit usage is a health metric.** Rising exits after commitment indicate overselling (`message-gap`) or unmet delivery (`product-gap`), never buyer error.
- **Evidence over emotion.** Feelings explain what stake was hit; factual logs, counts, and verbatims justify the candidate.
