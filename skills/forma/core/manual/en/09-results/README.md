# 9. Goal achievement

Code of the card type: `results` · main goal: `project/goals/goal-results/GOAL.md`

Every project starts here and ends here: it defines what we are after and what the goal of each of the nine sections is; at the end — the check, reached or not. The result image of a goal (`GOAL.md`) belongs here. The format is an ordinary task: what we want, what is needed, reached / not reached; tasks wait in `backlog` for the "verdict", checklists inside a task are allowed. Goals are formed from the interviews of section 6.

| | |
|---|---|
| **Who forms the goal** | **the human** — a single simple sentence is enough |
| **Route** | the addition is written next to the goal; `GOAL.md` is not changed (prohibition 8); only the human turns the addition into a new goal or a re-opening |
| **Who confirms** | the human |

The end-image and the final acceptance may differ — this section keeps the difference visible without rewriting the goal.

## Market-Driven Goals (`Intent` Epic 9 ↔ `Run` Epic 7)

Building only from internal assumptions is not enough for product projects. Market research and promotion run as full production cycles across **Epic 9 `Intent`** (human contact, discovery, and intent preparation) and **Epic 7 `Run`** (specialized scout, offer, content, and distribution roles); `Describer` (Epic 4) only indexes finished artifacts into the resource graph:

1. **Market interview (`market-interview`):** runs in Epic 9 `Intent` as the mandatory second interview (or explicit `status: skipped` for internal/infra projects) and writes `project/ops/MARKET.md` from `.forma/templates/market/MARKET.md`.
2. **Product & offer package:** `run-market-scout` and `run-offer-architect` in Epic 7 `Run` gather verbatim evidence (`competitors.md`, `language-bank.md`, `trends.md`) via `connectors-catalog.json`; `Intent` confirms `icp.md`, `cjm.md`, and `offer.md` with the human before slicing campaigns or product features.
3. **Closed-loop feedback (`feedback-to-goals`):** `run-distribution-analyst` (Epic 7 `Run`) analyzes support tickets, public comments, and refusal interviews and delivers structured goal candidates to `Intent` (Epic 9), and only the human approves turning a candidate into a new `GOAL.md` (Prohibition 8).

Later: a graph of events, agreeing every point with the human, creating new tasks when a goal is not reached.
