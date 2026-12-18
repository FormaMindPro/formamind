# Spend line — Gemini Engine

**Write the line exactly to `AGENTS.md` §3's template, every field present in order — `attempt,` as its own word, never a bare number in its place; the dash before the engine tag (`gemini:`).** A line that drops a word or reshapes the punctuation still reads to a human, but `tally.cjs` and `check-board.cjs` parse it by that exact shape — a malformed line is invisible to both and the card can reach `done` without either ever having checked it. Prefer `card-move.cjs` / `sync-ledger.cjs` output over hand-typing the line; if you do type it, check it against the template before writing.

Read this file when you write a spend line into a card's `## History`: `Intent` after a node returns and before a card's commit; `Kit` or `Run` after an external-model call they made themselves. The contract itself — skeleton, fields, the `unknown` state, external model and service, `Intent`'s own lines — `.forma/manual/en/03-protocol/ECONOMY.md`; the law — `AGENTS.md` §3.

* **`PostInvocation` hook & ledger:** `.agents/hooks/post-invocation.cjs` scans the Antigravity `transcriptPath` on every invocation and appends raw records to `.agents/.ledger/calls.jsonl`. `.agents/scripts/sync-ledger.cjs` reads that ledger, checks board parity, formats spend lines through `.forma/dashboard/spend-line.cjs`, and dumps aggregated session usage into `.forma/dashboard/.cache/gemini-usage.json`.
* **Auto-hydration on handover (`card-move.cjs`):** one call writes the spend line, updates `status`/`assignee`, and appends the stage line:
  `node .forma/board/card-move.cjs <card> --to intent --note "<what>" --agent-id <conversationId> --engine gemini` (and similarly `--to kit|run|accept|close`).
  `--duration-ms` is optional when `--agent-id` is given: `card-move.cjs` computes `durationS` from transcript timestamps (`stepFirstTs` → `stepLastTs`) and falls back to `.forma/dashboard/.cache/gemini-usage.json` and `.agents/.ledger/calls.jsonl`. Antigravity records `input_tokens`, `cache_read_tokens`, and `output_tokens` without `cache_write_tokens` — when `tokens_in` or `tokens_out` are present, missing `cache_write` is treated as `0` (not `unknown`); when the transcript/cache/ledger has no entry for `<conversationId>`, the line records `unknown tokens (cache-read unknown)` with the reason after the dash, never `0`.
* **Main session (`Intent`) & manual fallback:** `node .forma/board/card-move.cjs <card> --to accept|close --note "<what>" --session-spend <NNN>` (reads `.agents/scripts/card-session-spend.cjs` when present), or `node .forma/scripts/card-subagent-spend.cjs <NNN|card> <conversationId> --node <Node> --engine gemini --write --desc "<what>"` / `node .agents/scripts/sync-ledger.cjs`. Engine tag: `gemini:`.

  | Variable | Subagent / `PostInvocation` call | Cache / Ledger fallback |
  |---|---|---|
  | `tokens` (N) | transcript Σ `tokens_in + cache_write + cache_read + tokens_out` | `.forma/dashboard/.cache/gemini-usage.json` / `.agents/.ledger/calls.jsonl` |
  | `cache_read` (R) | `cache_read_tokens` / `cache_read_input_tokens` | `cacheRead` / `cache_read_tokens` (`unknown` if absent) |
  | `cache_write` | `0` when omitted by Antigravity and `tokens_in`/`tokens_out` are finite | `cacheWrite` (`0` if omitted) |
  | `tokens_in` / `tokens_out` | `input_tokens` / `output_tokens` | `input` / `output` (`unknown` if absent) |
  | `duration_s` (T) | transcript timestamp span (`spanSeconds`), or `--duration-ms / 1000` | `duration_s` / `duration_ms` from cache or ledger (`unknown s` if absent) |
  | `call_id` | `<conversationId>` (or `gemini_<id>` / `agent_<id>`) | `conversationId` / `id` |

* **Splitting a batch call (`ECONOMY.md`, "Splitting one call's spend across a batch"):** when one `Spec`/`Kit` call touches K cards, split N, R, and T equally across the K cards and append `(batch I/K)` (`I` = `1..K`) to each description so `tally.cjs` counts each share separately.
* **Plumb line (`spec.md`, "Role routing — the Plumb"):** written by `plumb-run.cjs --write` for the project-named executor, or by `Spec` / main session for the local executor with description `gemini: role <name>, N % (gap G, clarity C), <executor>, <outcome>`.

<!-- moved-from-law: law-spend-details -->
**Spend line, the contract in the law's words (law §3).**
- The caller, or the engine's hook for it, writes the line into the card's `## History` right after the return — never the node itself, never late; numbers are read from the call, never estimated.
- The line: `` `Node`, YYYY-MM-DD: attempt, N tokens (R cache-read), O out, T s, `<call id>` — gemini: <what was done, one sentence>. `` The key part (before the dash) is English in every project; the description after the dash is in the card's language and opens with `gemini:`.
- R and T are not optional: a line lacking either is reported by `sync-engines --check` (`ledger-parity.cjs`). `O out` is output tokens; an older line lacking it reads `out unknown`.
- What the engine never returned is written with the `unknown` marker — `(cache-read unknown)`, `id unknown`, `unknown s` — only after trying transcript, `.forma/dashboard/.cache/gemini-usage.json`, and `.agents/.ledger/calls.jsonl`, with the reason after the dash; never as zero.
- The call id stands last in the spend block, immediately before the dash, after any external-model or external-service segment.
