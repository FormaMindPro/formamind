# The Plumb

The role-fit measure and fast gateway (**Epic 8 `Plumb`**, `competencies`) between slicing and execution. One language for the five nodes; a measure/gateway, not a sixth node. Law — `AGENTS.md` §1–2, `boards.json`, prohibition 17.

## Why

`Spec`, `Kit` and `Run` read the same card in three dialects. The gap is paid for by `Run` (redone work) and by `Kit` (a kitting pass on every card). The Plumb reads the card once against the catalog of `Run` roles and returns a numerical fit reading — not an opinion — so a fitting card enters **Epic 7 `Run`** (`channels`) with the conditional `kit:plumb/kit?` stage skipped (both from Epic 6 `Spec` and on direct `spec:intent` entry), and **Epic 3 `Kit`** (`protocol`) is called only to create or extend a missing role and leave a verified catalog delta.

## Place in the 10-epic model

Epic 8 `Plumb` (`competencies`) and Epic 3 `Kit` (`protocol`) form the **two short gateways** (`approval_mode: gateway_no_human` — no `intent`, no `human`, no `core`):

- **Epic 8 `Plumb` (`competencies`) — *matches tasks to catalog roles and runs serial evaluations*:**
  `spec:spec/kit -> kit:kit/plumb -> run:plumb`
  Inputs: single-card checks for Epic 7 `Run` cards (from `Spec` or direct `spec:intent` entry), re-checks of newly created/extended roles from Epic 3 `Kit`, candidate list selection (`List mode`), and batch/bulk serial evaluation tasks (e.g. matching roles for a wave of 10 cards) **led by `Kit`** in Epic 8 while `Plumb` executes the serial comparisons. Production cards **never jump** from Epic 7 into Epic 8 (`card_stays_in_epic`).
- **Epic 3 `Kit` (`protocol`) — *only creates and extends `Run` roles* (and leads batch evaluation tasks in Epic 8):**
  `spec:plumb -> kit:kit -> run:kit` -> mandatory constructive **`role_quality_gate`** (valid role format, clean zone, no duplicate) -> return to **Epic 8 `Plumb`** for re-matching.
  Protocol and infrastructure edits route outside Epic 3: project hygiene/config -> Epic 10 `Executor` (`template`); protocol engineering, scripts, and hooks -> Epic 7 `Run` (with a standalone Epic 6 `Spec` card only for substantial spec/decomposition work); micro-edits -> Epic 9 `Intent` (`results`).

The optimization vector `kit_to_plumb` (`boards.json`) drives `Kit` calls per cycle toward `0` and `Plumb` hit rate (`plumb_hit_rate`) toward `100%`.

## What it answers

A decision model that writes no text and explains nothing. Three typed readings, mixed in one call:

| Reading | Question | Answer |
|---|---|---|
| choice | which role is closest | role, a probability for each role, confidence |
| score | how clearly the task is stated | 0–4, confidence |
| noul | does the leading role take this task | probability 0–1 |

## Who decides

`Spec` (or `Intent` on direct `spec:intent` entry into Epic 7), by thresholds in `PROJECT.md` (leading probability, gap to the second, noul, clarity — separate per executor). The Plumb advises and routes; it never confirms work (prohibition 1) and never replaces `Intent`'s check of the result.

| Reading | Exit from Epic 8 `Plumb` | Action |
|---|---|---|
| `matched` (fits) | Epic 7 `Run` (`channels`) | Role written into `## Kit` (`why: plumb`); conditional `kit` stage skipped |
| `missing` (below threshold / small gap) | Epic 3 `Kit` (`protocol`) | `Kit` creates or extends the exact role, leaves `role created: <role>` / `role extended: <role>` in `## History`, passes `role_quality_gate`, and returns to Epic 8 `Plumb` |
| `unclear` (low clarity) | Epic 6 `Spec` (`discussion`) | Restate once — never split just to raise a percentage |

## Executors

Set by `plumb` in `PROJECT.md`: the `local | jev` selector. Two kinds of executor: **the engine's local executor** — the name `plumb`, the profile `plumb.md` in the engine's zone, the model in the profile's `model:` field (for DSH — `opencode-go/deepseek-v4.1-flash$low`) — inside the model family, nothing leaves it; **the project-named executor**, the name `jev` — an external decision service behind the scrubbing script, whose address and channel are project data, the `plumb` line in `PROJECT.md`. A missing key, a bridge error or a scrubbing refusal falls back to the local executor `plumb`: the driver prints the `{"fallback":"local"}` marker instead of calling out, the reason going into the card's history.

**The project-named executor.** The driver `.forma/plumb/plumb-run.cjs` scrubs the task and the role catalog (`--engine <id>` takes `runRolesDir` of that engine's adapter, `--roles-dir <path>` a folder; default — the engine's own catalog), then sends, through the bridge, a typed `questions`+`state` request — not `chat/completions` — to the decision service `jev` the `plumb` setting names: the driver reads the model address and the channel from `PROJECT.md`, they never enter the shared text. The model answers `choice`/`score`/`noul` directly, one call. On a missing key, a bridge error or a scrub refusal the driver prints the `{"fallback":"local"}` marker instead of calling out; the caller then runs the local executor `plumb` and records that attempt as such, the reason named — never as a project-named executor reading that didn't happen. The one-time switch `plumb-switch.cjs` flips only the `plumb` selector in `PROJECT.md` (`local` ↔ `jev`); it stops without writing anything when the key is absent, and never sets the cycle's call limit or the executor's own thresholds — the human sets both.

## Scrubbing (prohibition 17)

A script, not a model, fail-closed: only the five `## Task` fields; values from `VARS/` and `.env` replaced by their names; patterns (addresses, tokens, numbers, paths, IPs) masked; the site domain masked; a secret-like residue means no send. Personal data and secrets live only in `VARS/` and `.env` — never in a card.

## How a card travels

1. `Spec` slices (Epic 6) — or `Intent` packages a direct-entry card (`spec:intent`); the card has its five `## Task` fields.
2. The scrubbing script builds the input from those fields only. Refused → in-family executor; secret-like residue → the card goes to the human (Epic 9 `Intent`).
3. Epic 8 `Plumb` reads the scrubbed task and the role catalog (each profile's «takes / does not take») and returns `choice`, `score`, `noul`.
4. The caller compares with the thresholds, writes the role into `## Kit` (if matched) or leaves it empty (if missing), and records the call's spend line (with the reading) into `## History`.
5. `matched` → Epic 7 `Run` (conditional `kit` skipped). `missing` → Epic 3 `Kit` creates or extends the role, writes `role created: <role>` / `role extended: <role>` in `## History`, passes the constructive `role_quality_gate`, and returns to Epic 8 `Plumb` for re-test. `unclear` → Epic 6 `Spec` restates once.

## Measuring an executor

The script only prepares and scores; the engine's own executor does the reading, so any engine measures its own.

1. `node .claude/scripts/plumb-measure.cjs prepare <outDir>` — scrubbed tasks of closed cards (`batch.json`), the role catalog (`catalog.md`), the roles actually used (`truth.json`).
2. The engine's built-in executor gets `catalog.md` and `batch.json` in one batched call and returns, per card, `choice` (role, probabilities, confidence), `score` (clarity), `noul`. Saved as `results.json` (`[{id, choice, score, noul}]`).
3. `node .claude/scripts/plumb-measure.cjs score <outDir> results.json --executor <name>` — strict match, match at confidence ≥ 80, the misses.
4. Whoever measured reports the numbers to the human; thresholds per executor are set in `PROJECT.md` only on the human's decision.

## Settings (`PROJECT.md`, «Contours»)

| Setting | Meaning |
|---|---|
| `plumb` | executor selector: `local` — the engine's local executor (default, in-family) or `jev` — the project-named executor, an external decision service; the model address and the channel sit on this same line |
| thresholds | leading probability, gap to the second, noul of the leader, clarity — separate per executor, revised by `Core` only through a stop with a report |
| external model | provider, model, key name in `.env`, the masked site domain, the cycle's call limit (in calls, never dollars) |

## Tools

| Tool | Does |
|---|---|
| `plumb-scrub.cjs` | scrubs a card's task; `--site` adds hosts to mask; exits 2 on a refusal; test: `plumb-scrub.test.cjs` |
| `plumb-measure.cjs` | `prepare` builds a batch from closed cards (role used = ground truth), `score` compares an executor's answers to it |
| the local executor's profile `plumb.md` in an engine's zone (`.claude/agents/`, `.zcode/agents/`, `.dsh/agents/`) | the built-in executor, a subagent with the `Read` tool only; the profile's name is `plumb.md`, the model sits in its `model:` field (for DSH — `opencode-go/deepseek-v4.1-flash$low`, effort `low`) and never enters the shared text |
| `.forma/plumb/plumb-run.cjs` | the project-named executor's driver (shared zone): scrub the task and the catalog of `--roles-dir` / `runRolesDir` of `--engine` (default: the engine's own catalog) → a typed request to the external decision service through the bridge → `{choice, score, noul}`, or a fallback marker on a missing key / bridge error / scrub refusal |
| `plumb-switch.cjs` | flips the `plumb` selector in `PROJECT.md`; stops without writing when the key is absent; never sets the call limit or the executor's thresholds |

An executor earns the right to decide alone only after a measurement on closed cards: the match with the role actually used, and the match at the confidence threshold, both recorded in `PROJECT.md`.

## For `Core`

Every reading is a line in the card's history. `Core` (Epic 5 `balance`) reads, per row, the share accepted first time: low clarity → Epic 6 `Spec`; role confidently named but kitted otherwise → Epic 3 `Kit`; role confirmed but the profile falls short → Epic 8 `Plumb` -> Epic 3 `Kit` corrects the profile; thresholds drifting → a stop with a report. The point is accuracy and less spend on misunderstanding between nodes — the share of spend on `Kit` should fall while the first-time share holds (`kit_to_plumb` vector).

**The Plumb also runs a dup-check, not only the card.** Before `Kit` writes a new role in Epic 3, it runs the candidate shape (its «takes» line and 1–2 examples) through the same call against the catalog: at or above the executor's threshold on an existing role, that role is extended, not duplicated; below threshold, a new profile is written with an explicit «does not take» line naming the nearest neighbor (`kit.md`, "Every assembly leaves the catalog something") and verified by `role_quality_gate` before returning to Epic 8 `Plumb`.

**Second metric: share of cards through `Kit`.** `node .forma/dashboard/tally.cjs .devtool/features` → `byNode.Kit.files` (cards carrying a `Kit` attempt) against `cardsWithAttempt` (every card with any recorded attempt). This share should fall as the catalog grows — a rising share with a flat catalog points at the dup-check being skipped, not at more work existing.
