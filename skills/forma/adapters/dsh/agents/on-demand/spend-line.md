---
model: opencode-go/deepseek-v4.1-flash$high
effort: high
---
# Spend line — DeepSeek Harness (DSH)

**Write the line exactly to `AGENTS.md` §3's template, every field present in order — `attempt,` as its own word, never a bare number in its place; the dash before the engine tag (`dsh:`).** A line that drops a word or reshapes the punctuation still reads to a human, but `tally.cjs` and `check-board.cjs` parse it by that exact shape — a malformed line is invisible to both and the card can reach `done` without either ever having checked it. Prefer `node .dsh/scripts/spend.cjs` / `card-move.cjs` output over hand-typing the line; if you do type it, check it against the template before writing.

Read this file when you write a spend line into a card's `## History`: `Intent` after a node returns and before a card's commit; `Kit` or `Run` after an external-model call they made themselves. The contract itself — skeleton, fields, the `unknown` state, external model and service, `Intent`'s own lines — `.forma/manual/en/03-protocol/ECONOMY.md`; the law — `AGENTS.md` §3.

* **DSH ledger & `forma-mind` plugin:** DSH has no file hooks; the `forma-mind` plugin (`.dsh/plugins/forma-dashboard`) writes one record per assistant message into `.dsh/.ledger/calls.jsonl` with call key `(session, turn, step)` and call id `dsh-<session>-<turn>-<step>`.
* **Disjoint `TokenUsage` counters (`.dsh/forma-adapter.cjs`):** `inputTokens` is uncached input only, reported separately from `cacheReadTokens`, `cacheWriteTokens`, and `outputTokens`. Canonical total `N = inputTokens + cacheReadTokens + cacheWriteTokens + outputTokens` (missing counters stay `null` → `unknown`, except when `totalTokens` equals the sum of present counters and an omitted zero counter can be proved `0`).
* **Formatting an attempt spend block (`spend.cjs`):**
  - Latest call/attempt: `node .dsh/scripts/spend.cjs --last [--card NNN] [--json]`
  - Specific session/turn/step: `node .dsh/scripts/spend.cjs --session <id> [--turn N] [--step N] [--card NNN] [--json]`
  - Single record without session aggregation: add `--call`
  By default, `spend.cjs` aggregates an **attempt** (all records of the matching session): `N` is the sum across those records and `T` is the span in whole seconds between the first and last record's `time`. Fewer than two records or an unparseable timestamp yields `unknown s` — never `0` and never an estimate. Output format: ``N tokens (R cache-read), O out, T s, `dsh-<call id>` ``.
* **Handover with stage move (`card-move.cjs`):**
  `node .forma/board/card-move.cjs <card> --to <stage> --note "<what>" --agent-id <call-id> --engine dsh`
  Hydrates from `.dsh/.ledger/calls.jsonl` when `<call-id>` matches `id` in the ledger (or uses explicit `--tokens`/`--duration-ms` when provided); otherwise writes `unknown` markers with the reason after `dsh:`.
* **External CLI / non-ledger calls & splitting:** when an external CLI runner returns no counters (`AGENTS.md` §3), write `unknown tokens (cache-read unknown), out unknown, unknown s, id unknown — dsh: <reason>`. For a batch call over K cards, divide `N`, `R`, and `T` equally across K lines and append `(batch I/K)` (`I` = `1..K`) to each description.
* **Plumb line (`spec.md`, "Role routing — the Plumb"):** written by `plumb-run.cjs --write` for the project-named executor, or by `Spec` / main session for the local executor with description `dsh: role <name>, N % (gap G, clarity C), <executor>, <outcome>`.

<!-- moved-from-law: law-spend-details -->
**Spend line, the contract in the law's words (law §3).**
- The caller writes the line into the card's `## History` right after the return — never the node itself, never late; numbers are read from `.dsh/.ledger/calls.jsonl` via `spend.cjs`, never estimated.
- The line: `` `Node`, YYYY-MM-DD: attempt, N tokens (R cache-read), O out, T s, `<call id>` — dsh: <what was done, one sentence>. `` The key part (before the dash) is English in every project; the description after the dash is in the card's language and opens with `dsh:`.
- R and T are not optional: a line lacking either is reported by `sync-engines --check` (`ledger-parity.cjs`). `O out` is output tokens; an older line lacking it reads `out unknown`.
- What the engine never returned is written with the `unknown` marker — `(cache-read unknown)`, `out unknown`, `unknown s`, `id unknown` — only after reading `.dsh/.ledger/calls.jsonl`, with the reason after the dash; never as zero.
- The call id stands last in the spend block, immediately before the dash, after any external-model or external-service segment.
