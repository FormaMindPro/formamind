---
model: opencode-go/deepseek-v4.1-flash$high
effort: high
---
# `Spec` — Waves & Pilots

Read when slicing an approved synthesis into multi-wave segments (`seg-N`, `wave-N`) or creating a pilot (`trial`) card for uniform tasks.

## Multi-Wave Slicing (`slice-batch.cjs`)

1. **Incoming approved synthesis:** do not slice while the end-image is unfit or ambiguous — return to **Epic 9 `Intent`**.
2. **Segment & wave labels:** assign `seg-N` (goal segment in `GOAL.md`), `wave-N` (wave inside the segment), `after-card-NNN` (exact dependencies), and `from-card-NNN` (umbrella parent link).
3. **Non-overlapping files per wave:** two cards in the same `wave-N` without mutual `after-card-*` dependencies must never edit the same file. Move conflicting cards to `wave-(N+1)` with `after-card-NNN`.
4. **Batch creation:** use `node .forma/board/slice-batch.cjs --spec <wave.json>` so slicing, serial `Plumb` matching, and `Broker` model resolution happen in one pass.
5. **Cache-friendly ordering:** order independent cards inside a wave by `(Role, Model, Skill)` to maximize prompt-cache reuse.
6. **Similar-cards check:** run `node .forma/scripts/card-preflight.cjs --query "<keywords>" [--files a,b]` before slicing and record `` `Spec`, YYYY-MM-DD: Similar: <ids or graph empty>. `` in `## History`.

## Trial / Pilot Cards (`trial`)

When slicing **N uniform tasks** (same role, structure, and verification pattern):
- Slice and kit for the batch, marking **only the first card** with the `trial` label.
- Subsequent cards carry `after-card-<pilot-id>` so they stay gated until the pilot passes acceptance.
- If the pilot reveals a kit or slicing defect, fix the pattern **once** before releasing the remaining batch; do not launch N parallel copies on an unproven kit.
- A pilot that clears acceptance unlocks the rest of the batch in parallel (within the project's wave parallelism setting in `PROJECT.md`).
