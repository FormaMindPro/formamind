---
model: opencode-go/deepseek-v4.1-flash$high
effort: high
---
# `Spec` — Slicing Details & Unattainable Values

Read when detailing complex slices, reworking after a pilot, handling layers vs. tasks, or encountering an unattainable `VARS/` value.

## Post-Pilot Rework vs. Fresh Slicing

- On a `trial` pilot failure, update the parent pattern once before releasing dependent cards.
- Post-pilot defects on individual cards route back normally (role/kit -> **Epic 8 `Plumb` -> Epic 3 `Kit`**; slicing/criteria -> **Epic 6 `Spec`**).

## Cycle Homogeneity & Cache Reuse

- Keep a cycle's cards focused on coherent work inside one epic so `Core` can judge the cycle as a whole and `Run` calls share instruction/role prefixes for prompt caching.
- Mix `tooling` and `work` only when the `tooling` directly unblocks the current wave; label each card's `kind` accurately (`work` / `tooling` / `decision`).

## Layers vs. Tasks

- Slice by verifiable deliverable, not by abstract layer ("all CSS", "all backend") when a vertical slice can be verified independently.
- Every `work` card consumed by another node, script, or downstream card names that consumer and required output format in field 3 (`readiness criterion`).
- Describe what is needed positively; record explicit exclusions only as a short addendum to the positive description.
- Documentation cards (`structure`, Epic 2) cover the whole product and live separately from feature slices.

## Unattainable `VARS/` Value (Stop to Human)

When a card requires a credential, target value, or constraint from `VARS/` that **does not exist or cannot be obtained within the project's access**:
- Do not guess, mock, or silently substitute a value.
- Stop slicing that card (and any dependent `after-card-*` cards), open/update a decision card in **Epic 9 `Intent`** (`results`) naming the exact missing `[[key]]`, and leave the blocked task in `backlog` until the human supplies or waives the value.
