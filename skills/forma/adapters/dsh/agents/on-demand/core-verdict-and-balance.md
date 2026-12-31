---
model: opencode-go/deepseek-v4.1-flash$high
effort: high
---
# `Core` — Cycle Verdict & Balance

Read when auditing a cycle's closed/accepted cards in **Epic 5 `Core` (`balance`)**. `Core` judges the **whole cycle together**, never one card at a time.

## Two-Tier Precheck Reading

1. Start from the compact summary `.forma/living/core-precheck-<epic>.summary.json` (balance counts, spend trend, `Plumb` summary, gate statuses, and only problematic/returned cards).
2. Open the full `.forma/living/core-precheck-<epic>.json` (or invoke `executor` with `mode: "dossier"`) **only** for cards with returns, exhausted budgets, `exception:` lines, or red gates.

## Five Balance Dimensions

Check the cycle across the five pairs (`AGENTS.md` §1):
1. **`Intent` (beautifully / justly):** did accepted cards serve the `GOAL.md` end-image without scope creep?
2. **`Spec` (simply / completely):** were slices coherent, non-overlapping, and free of exhausted-budget slicing failures?
3. **`Kit` (naturally / lawfully):** did `Plumb` handle known domains and did `Kit` only fire on real misses (with `role_quality_gate`)?
4. **`Run` (honestly / humanely):** does every closed card carry real execution evidence (no self-confirmation, prohibition 1) and clean `task-clean.md` isolation (prohibition 7)?
5. **`Core` (individually / true path):** is there a systemic pattern, repeat diagnosis (prohibition 14), or threshold drift across cards?

## Diagnosis & Closing

- **Passed cycle:** close all accepted cards of the epic together in one atomic call:
  `node .forma/board/core-close-cycle.cjs <epic-or-cards> --note "<grounds>"`
  (writes `closed — <grounds>` to `## History`, updates `GOAL.md`, sets `assignee: null`, and emits optional cycle-scoped spend tagged `(scope: cycle)`).
- **Failed cycle:** name the exact responsible node (`Intent` / `Spec` / `Kit` / `Run`), the exact address and expected value (prohibitions 2 & 13), and open the next cycle on the **remainder only**.
- **2nd identical diagnosis in a row** -> mandatory **stop** to the human (prohibition 14).
- **Failures stay in `JOURNAL.md`** as-is; fill `"What was missing"` every cycle, never rewrite (prohibition 5).
