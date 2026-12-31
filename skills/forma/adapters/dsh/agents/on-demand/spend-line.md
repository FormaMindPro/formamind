---
model: opencode-go/deepseek-v4.1-flash$high
effort: high
---
# Spend Line — Contract & Recording

Engine-neutral contract for recording factual execution spend in a card's `## History` (`AGENTS.md` §3). Engine-specific transcript parsing lives in each engine's adapter zone.

## Template

```
- `Node`, YYYY-MM-DD: attempt, N tokens (R cache-read), O out, T s, `<call id>` — <engine>: <what was done, one sentence>.
```

- **Exact punctuation matters:** `attempt,` must be its own word; `<call id>` sits immediately before the em-dash (`—`); `<engine>:` opens the description tail. Parsers (`tally.cjs`, `check-board.cjs`, `ledger-parity.cjs`) read this exact shape.
- **English key part** before the em-dash; description after the em-dash follows the project language.
- **`R` (cache-read), `O out` (output tokens), and `T s` (duration)** are mandatory fields. Older lines lacking `O out` read as `out unknown`.
- **`unknown`, never `0`:** when an engine or external CLI runner returns no counter or has no transcript, write `unknown tokens (cache-read unknown), out unknown, unknown s, id unknown` (only after attempting to read the call's transcript) and state the reason after the em-dash.

## Recording

- **Automatic hooks:** engines supporting `SubagentStop` / `PostInvocation` / `SessionEnd` hooks write spend lines automatically to `.ledger/calls.jsonl` and each referenced card. Write manually only when a hook is absent or missed a line.
- **Universal handoff + spend:**
  `node .forma/board/card-move.cjs <card> --to <stage> --note "<what>" --agent-id <call_id> [--duration-ms <ms>] [--turns <n>]`
- **Subagent spend lookup:**
  `node .forma/scripts/card-subagent-spend.cjs <card> <call_id> [--model <id>] [--write]`
- **Main-session (`Intent`) spend:** pass `--session-spend <NNN>` to `card-move.cjs` on `--to accept|close`. Repeated calls deduplicate by ISO window boundary so answers are never double-counted.

## Special Markers (in the description tail after `— <engine>:`)

- **Batch split (`(batch I/K)`):** when one `Spec` or `Kit` call serves `K` cards, write `K` lines dividing `N`, `R`, `O`, and `T` evenly (remainder to the first shares) with `(batch I/K)` (`I` = `1..K`), same `<call id>` on all `K` cards. Never copy the full total onto each card.
- **Cycle-scoped `Core` spend (`(scope: cycle)`):** shared cycle-close overhead emitted by `core-close-cycle.cjs` is tagged `(scope: cycle)` and appended once to the primary closed card, keeping it separated from per-card totals.
- **Optional model tag (`@<model-id>`):** append ` @<model-id>` after the engine tag (or pass `--model <id>` to `card-subagent-spend.cjs`) to track spend per model across all five nodes.
- **Continuation call:** sending follow-up instructions to a live `Run` (`Kit` correction A) records a second line with the same `<call id>` marked as a continuation in the description.
- **External executor:** put any external-model/service cost segment in its own unit before the em-dash; `<call id>` stays last before the em-dash.

<!-- moved-from-law: law-pointers -->
