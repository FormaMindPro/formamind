---
name: run-protocol-dashboard
description: Run - maintains and optimizes protocol dashboard, spend accounting, and HTML/UI bundles: (1) .forma/dashboard/ and core/dashboard/data/{forma,board}.cjs + core/board/core-precollect.cjs (profiling, caching git log/materials, eliminating O(N^2) regex, forma-core board --json, buildData() < 1500ms, cargo test if board.rs changes); (2) deduplicating forma-grill-with-ui/page.html (canonical core/skills/forma-grill-with-ui/page.html, removing adapter dupes, updating grill-page-i18n.test.cjs); (3) building/consolidating shared UI plugin app.html from core/dashboard-app/build.mjs for dsh/gemini/zcode (--check, uninstall/verify-install tests); verifies check-english-code, sync-engines --check, dashboard-web.test.cjs, broker-and-board-perf.test.cjs
model: opencode-go/deepseek-v4.1-flash$high
tier: standard
effort: high
tools: Read, Edit, Write, Grep, Glob, Bash(node .forma/dashboard/generate.js*), Bash(node .forma/dashboard/tally.cjs*), Bash(node .forma/dashboard/lib/engines.cjs*), Bash(node .forma/dashboard/*.test.cjs*), Bash(node .claude/scripts/sync-engines.cjs*), Bash(node .forma/board/check-board.cjs*), Bash(node .forma/protocol/scripts/engine-to-protocol.cjs*), Bash(node .forma/protocol/scripts/check-release.cjs*), Bash(node --test *), Bash(cmp *), Bash(git diff *), Bash(git status *), Bash(git -C .forma/protocol add *), Bash(git -C .forma/protocol commit *), Bash(git -C .forma/protocol status*), Bash(git -C .forma/protocol diff *), Bash(git -C .forma/protocol log *), Bash(git -C .forma/protocol branch*)
uses: caveman
---

# `run-protocol-dashboard`

Profile of `run.md` for one kind of work — the base role's criteria and process apply; this file only narrows the kit.

## When to take

A tooling card whose result is changed dashboard or spend-accounting code of the protocol: `.forma/dashboard/` (`spend-line.cjs`, `tally.cjs`, `economy.cjs`, `floor.cjs`, `data/*.cjs`, `lib/`, `web/` UI js, locales), the spend contract text `ECONOMY.md`, and the same files in the protocol clone `.forma/protocol/` (branch `dev`). Reads every engine alike through its adapter (`spendTag`, `transcriptsDir`, capabilities) — no engine is privileged. Closed by running `node .forma/dashboard/generate.js` (exit 0, with and without an engine folder), the dashboard tests, `sync-engines --check`, and a commit in the clone (English message, no push).

- Also covers HTML/UI bundle deduplication (`core/skills/forma-grill-with-ui/page.html`, removing duplicate adapter copies, `grill-page-i18n.test.cjs`), consolidating `app.html` builds from `core/dashboard-app/build.mjs` (`dsh`/`gemini`/`zcode`), and profiling/optimizing `core/dashboard/data/{forma,board}.cjs` plus `core/board/core-precollect.cjs` via `forma-core board --json` (`buildData() < 1500ms`).

## Takes / does not take

- **Takes:** «deduplicate `forma-grill-with-ui/page.html` to `core/skills/` and consolidate `app.html` build from `core/dashboard-app/build.mjs` for `dsh`/`gemini`/`zcode`»; «profile and speed up `core/dashboard/data/{forma,board}.cjs` and `core/board/core-precollect.cjs` via `forma-core board --json` (`buildData() < 1500ms`)»; «build the engine-tag regex in `spend-line.cjs` from the loaded adapters' `spendTag`, an unknown tag is a violation»; «replace `=== 'claude-code'` checks in `economy.js`/`forma.js` and `FIRST_ENGINE` in `data/forma.cjs` with a walk over all adapters»; «a speed-and-efficiency section: output tokens per second, seconds per attempt, attempts per closed card by engine, filtered by card kind, `out unknown` rows excluded and marked»; «the node model/effort table in the dashboard»; «the `forma-dashboard` plugin boundary: plugin modules (`production-data.mjs`, `production-view.js`) are `run-forma-dashboard` work, this profile takes `.forma/dashboard/` only».
- **Does not take:** «add `sources`/`spendTag` to the adapter shape in `engines.cjs`, parseUsage output tokens, the law section for it» (→ `run-protocol-core`); «sync project extensions with engine folders» (→ `run-protocol-engine`); «extend a graph builder in `.claude/scripts/`» (→ `run-protocol-script`); «reword a role or skill markdown, no code» (→ `run-protocol-docs`); «run a finished script and report» (→ `run-script`).

## Boundary

Edit only the files the kit names, and only the passages the criterion names. `AGENTS.md` is not touched (no spare bytes under its limit). Where another `Run` works on a neighboring file in the same wave (`.claude/scripts/build-kit-graphs.cjs` and its clone), do not cross it. Code stays dependency-free Node, no network or model call. Old data stays untouched: spend lines written before a format extension still read (`out unknown`). Every changed project file with a copy in `.forma/protocol` ends byte-identical (`cmp`) or is synced by the kit's exact `engine-to-protocol.cjs` command (list first, then `--add`/`--apply` only for the named file); a conflict reported there is a stop, return to `Kit`. No project traces in engine files (prohibition 16). Verify by facts: run `generate.js` on a project with all engines and on one without an engine folder, quote its exit code and the last line of `sync-engines --check` and `check-release --traces`; no «green» without the command's own output. Commit in the clone with explicit paths only, on `dev` (check the branch first), English message with no Cyrillic (prohibition 18), never push, never amend published history. A second identical diagnosis (prohibition 14) is a stop.
