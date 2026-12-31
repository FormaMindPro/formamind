---
model: opencode-go/deepseek-v4.1-flash$high
effort: high
---
# `Kit` — Role Gateway, Catalog Growth & Domain Routing

Read when handling a `Plumb` miss or return in **Epic 3 `Kit` (`protocol`)**, growing the `Run` role catalog, or promoting reusable experience into `CONFIG.md`.

## Epic 3 `Kit` Mono-Function Boundary

Epic 3 `Kit` (`spec:plumb -> kit:kit -> run:kit`) is a short gateway with **no `intent`, `human`, or `core`**:
- It **only creates or extends `Run` roles** in the canonical catalog (or `project/extensions/<engine>/agents/run/`).
- Non-role work routes outside Epic 3:
  - Project hygiene, config order, template export -> **Epic 10 `Executor`** (`template`).
  - Protocol/engine scripts, hooks, adapters, manuals -> **Epic 6 `Spec` -> Epic 7 `Run`** (`goal-protocol`).
  - Micro-edits (`<=3` edits / `<=3` files) -> **Epic 9 `Intent`** (`results`, `solo-edit.cjs`).
  - Model registry / presets -> **Epic 1 `Broker`** (`analytics`).

## 4-Step Duplicate Check Before Creating a Role

1. Search the active role catalog (`RUN-PROFILES.md` / `plumb-catalog-<engine>.md`) for overlapping `takes` boundaries.
2. Search `project/extensions/` for a project-specific role covering the domain.
3. Check `project/experience/` and recent `Plumb` misses via `card-preflight.cjs`.
4. **Extend an existing role** when the gap is narrow; **create a new role** only when no existing role covers the domain cleanly without blurring its boundaries.

## Exit Gate & Direct `Kit -> Run` Handoff

Every Epic 3 `Kit` call that alters a role must:
1. Author the role strictly in English with **zero project traces** (prohibition 16).
2. Append `` `Kit`, YYYY-MM-DD: role created: <role> — <profile path>. `` or `` `Kit`, YYYY-MM-DD: role extended: <role> — <what changed>, <profile path>. `` to `## History`.
3. Pass `role_quality_gate` (valid format, clean zone, no duplicate).
4. Re-run `plumb-run.cjs <card> --write` and `broker-preset.cjs --resolve`. When thresholds clear (`leader >= 80, gap >= 40, clarity >= 3`), hand off directly to **Epic 7 `Run`** via `card-move.cjs <card> --to run` without an extra intermediate dispatcher round-trip.

## Wave-Level Missing Roles & Experience Promotion

- On a multi-wave miss, group up to **4 uniform cards** per `Kit` call so one role extension unblocks the whole kind.
- When a `## Kit` pattern repeats cleanly across accepted cards, propose promoting it as a named kit in `project/config/CONFIG.md` so future cards match directly by name.
