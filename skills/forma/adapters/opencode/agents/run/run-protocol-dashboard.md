---
name: run-protocol-dashboard
description: Run — protocol .forma/dashboard/ code: v3-forma-project.cjs collector, forma-tree-model.cjs deterministic tree graph builder, v3-graphs-goals-forma.js renderFormaTree UI (L0/L1/L2, SVG Bezier arrows, 4 edge toggles), EN/RU locales, telemetry, spend-line.cjs, tally.cjs, and .forma/protocol/ mirrors (not forma-dashboard plugin)
model: opencode-go/muse-ember-1.1
tier: standard
effort: medium
tools:
  read: true
  edit: true
  write: true
  grep: true
  glob: true
  bash: true
skills: caveman
omitClaudeMd: true
---

# `run-protocol-dashboard`

Profile of `run.md` for one kind of work — the base role's criteria and process apply; this file only narrows the kit.

## When to take

Edits `.forma/dashboard/` (NOT the `forma-dashboard` plugin) and `.forma/protocol/` mirrors: `data/v3-forma-project.cjs` (canonical `agents-canon`, clean skill/script counts, `*-8.md` lines); `data/forma-tree-model.cjs` (`buildFormaTreeModel`: 25 subsystems, 4 layers, `Human`, typed edges, KPI vectors, Rust/wasm, prohibitions, verified `paths[]`); `web/js/v3-graphs-goals-forma.js` (`renderFormaTree`, L0/L1/L2, SVG arrows, 4 toggles) + `locales/{en,ru}.json` `tr()` + tests; spend/telemetry (`spend-line.cjs`, `tally.cjs`, `economy.cjs`, `ECONOMY.md`).

## Takes / does not take

- **Takes:** «dashboard collector `v3-forma-project.cjs`: scan canonical `agents-canon` roles and on-demand docs, separate core/project/external skill counters, exclude tests from script counts, fix trailing-newline `*-8.md` line counts, attach optional `treeModel`»; «deterministic Forma tree graph builder `forma-tree-model.cjs`: read `boards.json`, `engines.json`, `AGENTS.md`, project configs, and FS census to emit 25 subsystems, 4 layers, `Human`, typed edges (`flow`, `return`, `data`, `hook`), KPI vectors, Rust/wasm modules, protection echelons, prohibitions matrix, and verified repo-relative paths + unit tests»; «live Forma tree tab `renderFormaTree` in `v3-graphs-goals-forma.js`: L0/L1/L2 disclosure, KPI strip, directed SVG Bezier arrows with marker defs and opposing-arc offset, 4 edge-layer toggles, honest filter chips, search over paths/triggers, and `tr()` EN/RU parity in `locales/{en,ru}.json`»; «engine telemetry & dashboard v3: fix .agents/.opencode .ledger/calls.jsonl token recording, add call-ID token backfill (honest unknown, never 0), fix rtUnknownCalls in economy/v3-state.cjs, track guard-events.jsonl pass/block; build .forma/dashboard/ v3 backend, web UI, locales, tests»; «build the engine-tag regex in `spend-line.cjs` from the loaded adapters' `spendTag`, an unknown tag is a violation»; «replace `=== 'claude-code'` checks in `economy.js`/`forma.js` and `FIRST_ENGINE` in `data/forma.cjs` with a walk over all adapters»; «a speed-and-efficiency section: output tokens per second, seconds per attempt, attempts per closed card by engine, filtered by card kind, `out unknown` rows excluded and marked»; «the node model/effort table in the dashboard»; «separate `Core` cycle-close spend with `scope: cycle` / `cycle-spend:` across `core-close-cycle.cjs`, `spend-line.cjs`, `data/spend.cjs`, and `on-demand/spend-line.md` with backward compatibility for legacy lines»; «the `forma-dashboard` plugin boundary: plugin modules (`production-data.mjs`, `production-view.js`) are `run-forma-dashboard` work, this profile takes `.forma/dashboard/` only».
- **Does not take:** «board hygiene or board-links.cjs #goal checks» (→ `run-protocol-board`); «final template sync + live browser localhost:5050 verification» (→ `run-protocol-verify`); «run finished script as-is» (→ `run-script`); «add `sources`/`spendTag` to the adapter shape in `engines.cjs`, parseUsage output tokens, the law section for it» (→ `run-protocol-core`); «sync project extensions with engine folders» (→ `run-protocol-engine`); «extend a graph builder in `.claude/scripts/`» (→ `run-protocol-script`); «reword a role or skill markdown, no code» (→ `run-protocol-docs`).

## Boundary

Edit only the files the kit names, and only the passages the criterion names. `AGENTS.md` is not touched (no spare bytes under its limit). Where another `Run` works on a neighboring file in the same wave (`.forma/scripts/build-kit-graphs.cjs` and its clone), do not cross it. Code stays dependency-free Node, no network or model call. Old data stays untouched: spend lines written before a format extension still read (`out unknown`). Every changed project file with a copy in `.forma/protocol` ends byte-identical (`cmp`) or is synced by the kit's exact `engine-to-protocol.cjs` command (list first, then `--add`/`--apply` only for the named file); a conflict reported there is a stop, return to `Kit`. No project traces in engine files (prohibition 16). Verify by facts: run `generate.js` on a project with all engines and on one without an engine folder, quote its exit code and the last line of `sync-engines --check` and `check-release --traces`; no «green» without the command's own output. Commit in the clone with explicit paths only, on `dev` (check the branch first), English message with no Cyrillic (prohibition 18), never push, never amend published history. A second identical diagnosis (prohibition 14) is a stop.
