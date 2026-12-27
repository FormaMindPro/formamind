---
model: opencode-go/deepseek-v4.1-flash$high
effort: high
---
# `Kit` — growing the run-role catalog (Epic 3 `Kit` gateway)

Read this file on every **Epic 3 `Kit`** call before closing it — creating and extending `Run` roles is Epic 3 `Kit`'s sole function (`spec:plumb -> kit:kit -> run:kit -> role_quality_gate -> Epic 8 Plumb`, `boards.json`). Shared rules — `.claude/agents/kit.md`.

`Kit` is called rarely on purpose; the target vector (`kit_to_plumb` in `boards.json`) drives `Kit` calls per cycle toward 0 and `Plumb` hit rate toward 100%. Every non-return Epic 3 call grows `.claude/agents/run/` (or `project/extensions/<template|custom>/<engine>/agents/run/`) so the next card like it clears **Epic 8 `Plumb`** and goes straight to **Epic 7 `Run`** without calling `Kit`. Before returning to **Epic 8 `Plumb`**, name the task's shape (subject + example), check it against the catalog, pass the constructive **`role_quality_gate`** (valid role format, clean zone / prohibition 16, no duplicate), and leave the delta: the `## History` line `role created: <role>` or `role extended: <role>` and the profile's extension line `template|custom` (`AGENTS.md` §2, `kit-role-delta.cjs`). Only a return that did not alter a role may close without a delta.

## Dup-check — four steps

1. **Dup-check, before writing a file.** Run the candidate shape (its «takes» line and 1–2 example tasks) through the Plumb against the current catalog (`plumb-run.cjs`/`plumb-measure.cjs`, same executor and thresholds `Spec` uses, `PROJECT.md` «Routes»).
2. **At or above the executor's threshold on an existing role** — that role already takes this shape. Extend it: add the example to its «takes» block, widen a criterion if the example needed it. No new file; the delta in `## History` is `role extended: <role>`.
3. **Below threshold** — no existing role takes this shape. Write the new profile, with an explicit «does not take» line naming the nearest neighbor by role name (the boundary the Plumb needs to keep telling them apart), the extension line `template|custom` and the delta `role created: <role>`.
4. **No catalog role fits a card's subject at all** — don't open a separate tooling card and don't make the card wait: create the role inline, same call, by steps 1–3 above, then kit the card against it.

## Startup pass

**A startup pass, on a goal's freshly sliced cards.** Once `Spec` finishes slicing a goal (or a multi-wave segment in **Epic 6 `Spec` -> Epic 7 `Run`**), `Kit` may run one pass over the batch's cards — dup-check and leave-a-role only, no kitting and no execution — before any of them is taken into work. This front-loads the catalog for the whole batch so later per-card `Kit` calls, one at a time as `Run` reaches them, mostly find a fit already there. Not mandatory on every batch; worth it when the batch is large or the subject is new to the catalog.
