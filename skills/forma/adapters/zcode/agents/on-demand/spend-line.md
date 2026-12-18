---
model: glm-5.3-flash
tier: standard
effort: high
---
# Spend line — ZCode

**Write the line exactly to `AGENTS.md` §3's template, every field present in order — `attempt,` as its own word, never a bare number in its place; the dash before the engine tag (`zcode:`).** A line that drops a word or reshapes the punctuation still reads to a human, but `tally.cjs` and `check-board.cjs` parse it by that exact shape — a malformed line is invisible to both and the card can reach `done` without either ever having checked it. Prefer the script's own output over hand-typing the line; if you do type it, check it against the template before writing.

Read this file when you write a spend line into a card's `## History`: `Intent` after a node returns and before a card's commit; `Kit` or `Run` after an external-model call they made themselves. The contract itself — skeleton, fields, the `unknown` state, external model and service, `Intent`'s own lines — `.forma/manual/en/03-protocol/ECONOMY.md`; the law — `AGENTS.md` §3.

* **Host rollout transcripts:** ZCode writes model-IO transcripts natively under `~/.zcode/cli/rollout/model-io-sess_*.jsonl`:
  - Subagent / session call: `~/.zcode/cli/rollout/model-io-sess_<id>.jsonl`.
  - Dynamic-workflow (`CreateWorkflow`) actor: `model-io-sess_dwf-<run>-actor_<N>_<M>.jsonl`, matched by `<run>` (`dwfrun-*`). When multiple actors match a bare `dwfrun-*` id, pass the specific actor id `<run>-actor_<N>` (`route-choice.md`).
  - Steps carry `usage: { inputTokens, outputTokens, totalTokens, cacheReadTokens, cacheWriteTokens }` or provider fields `input_tokens`/`output_tokens`/`cache_read_input_tokens` (mapped via `.zcode/forma-adapter.cjs` `parseUsage`/`findSubagent`).
* **Subagent / actor spend line (`card-subagent-spend.cjs`):**
  `node .forma/scripts/card-subagent-spend.cjs <NNN|card-path> <agent_id> --node <Node> --engine zcode --write --desc "<what>"`
  Reads canonical sums through `.forma/scripts/subagent-spend.cjs` (deduplicated by `requestId`, `N = Σ tokens_in + cache_write + cache_read + tokens_out`, `T = spanSeconds` between first and last step timestamps) and appends the formatted line to `## History` (idempotent by `<agent_id>`). Without a rollout file, pass `--engine zcode` so it writes `unknown` markers with the reason rather than `0`.
* **Handover with stage move (`card-move.cjs`):**
  `node .forma/board/card-move.cjs <card> --to <stage> --note "<what>" --agent-id <agent_id> --engine zcode`
  Reads `N`, `R`, `O`, and `T` from the matching rollout transcript (`--duration-ms` is optional; `--tokens` only as a manual fallback when no rollout exists).
* **OpenCode Go allowance & cost estimates (`go-cost.cjs`):** `node .zcode/scripts/go-cost.cjs [--days N] [--project [dir]] [--json]` reports rolling 5h/weekly/monthly allowance percentages and estimated dollar cost from `~/.zcode/cli/db/db.sqlite` / rollout transcripts for the dashboard — **never copy estimated dollar cost into a card spend line** (`AGENTS.md` §3: spend lines record observed token/time facts only).
* **Splitting a batch call:** for K cards touched by one `Spec`/`Kit` call, divide `N`, `R`, and `T` equally across K lines and append `(batch I/K)` (`I` = `1..K`) to each description.
* **Plumb line (`spec.md`, "Role routing — the Plumb"):** written by `plumb-run.cjs --write` for the project-named executor, or by `Spec` / main session for the local executor with description `zcode: role <name>, N % (gap G, clarity C), <executor>, <outcome>`.

<!-- moved-from-law: law-spend-details -->
**Spend line, the contract in the law's words (law §3).**
- The caller writes the line into the card's `## History` right after the return — never the node itself, never late; numbers are read from the rollout transcript, never estimated.
- The line: `` `Node`, YYYY-MM-DD: attempt, N tokens (R cache-read), O out, T s, `<call id>` — zcode: <what was done, one sentence>. `` The key part (before the dash) is English in every project; the description after the dash is in the card's language and opens with `zcode:`.
- R and T are not optional: a line lacking either is reported by `sync-engines --check` (`ledger-parity.cjs`). `O out` is output tokens; an older line lacking it reads `out unknown`.
- When a rollout transcript is missing or lacks a counter, record `unknown` markers — `(cache-read unknown)`, `out unknown`, `unknown s`, `id unknown` — with the reason after the dash; never write `0` in place of a missing counter.
- The call id stands last in the spend block, immediately before the dash, after any external-model or external-service segment.
