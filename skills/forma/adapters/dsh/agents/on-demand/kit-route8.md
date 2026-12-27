---
model: opencode-go/deepseek-v4.1-flash$high
effort: high
---
# `Kit` — Kitting a Multi-Wave Segment

Read this file when `Spec` has sliced a goal segment into waves (`seg-N` / `wave-N`) and handed missing-role cards to **Epic 3 `Kit`** via **Epic 8 `Plumb`**. Shared rules — `.claude/agents/kit.md`.

`Spec` (**Epic 6 `Spec`**) has sliced the segment into waves and routed role requirements through **Epic 8 `Plumb`**; cards with a matching catalog role go straight to **Epic 7 `Run`** (`kit:plumb/kit?` skipped), and only `Plumb` misses enter **Epic 3 `Kit`** (`role_quality_gate` -> Epic 8 `Plumb` -> Epic 7 `Run`). When kitting a segment's missing roles, work **by kind, not by card**, and draw up the **launch plan**: wave -> cards -> role and executor of each (**Epic 7 `Run`**, external mechanical model via `external-model-bridge.cjs`, or **Epic 10 `Executor`** / **Epic 9 `Intent`** by domain) — written into `GOAL.md`, "Segments", beside `Spec`'s waves. Kind already recorded in `project/config/CONFIG.md` — take that kit by name; a kind's first kit, accepted — record it there with the date and source card.

**Resource inside a wave:** two cards of one wave hitting one resource (a site, a service limit) — chain them inside the wave. Moving a card **between** waves changes dependencies: that is `Spec`'s, a return. Parallel `Run` per wave and who dispatches — `PROJECT.md`, "Routes". The dispatcher decides nothing; the plan is yours.
