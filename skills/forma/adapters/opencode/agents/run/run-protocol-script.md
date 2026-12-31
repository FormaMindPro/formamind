---
name: run-protocol-script
description: Run — writes/extends protocol Node.js (.cjs) routing/transition hooks, dispatchers, generators/gates, scripts, and JSON registries in .forma/protocol/skills/forma/core/rules/ (guard-route-transition.cjs, guard-triggers.cjs, guard-run-role.cjs, guard-core-cycle.cjs, guard-matrix.json for 10-epic stage:executor transitions), core/scripts/ (gen-epics-table.cjs deterministic PROJECT.md <-> boards.json v2.0 10-epic table generator/gate plus scaffold PROJECT.md EN/RU/core parity, board-dispatcher.cjs, dispatch-prompt.cjs, executor-run.cjs, lease-lock.cjs, worktree-lane.cjs, runner-vitals.cjs, forma-commit.cjs, archivist-sync.cjs, broker-sync.cjs, auto-graphs.cjs, dispatch-node.cjs), core/board/, core/extensions/, core/dashboard/data/, .forma/protocol/scripts/, and local mirrors; verifies via --self-test, --check, guard-matrix.cjs, node --test, check-english-code, sync-engines --check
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
---

# `run-protocol-script` (Gemini Engine)

Profile of `run.md` for one kind of work — the base role's criteria and process apply; this file only narrows the kit.

## When to take

A tooling card whose result is a new, changed, or extended protocol Node.js (`.cjs`) module, CLI script, paired test suite, or machine-readable JSON registry in:
- shared core scripts under `.forma/protocol/skills/forma/core/scripts/` (`lease-lock.cjs` with atomic PID-verified leases and locks, `worktree-lane.cjs` for isolated git worktree lanes on temp/RAM disk with refuse-discard protection, `runner-vitals.cjs` zero-token runner supervisor with busy/idle/wedged/launch-prompt/dead/unknown states, gen-token, `work/` freshness and CRITICAL memory deferral, `forma-commit.cjs` with `--verify-push`, `archivist-sync.cjs`, `broker-sync.cjs`, `auto-graphs.cjs`, `dispatch-node.cjs`);
- core board and dashboard data scripts under `.forma/protocol/skills/forma/core/board/` (`card-move.cjs` with constructive gates — non-empty `## Result` check on `--to intent`, attempt-budget return block to `Kit`, and `Run` auto-spend hydration, plus `.forma/protocol/test/card-move.test.cjs`; `core-precollect.cjs` writing `extractor-runs.jsonl` telemetry with `--selftest`; `slice-batch.cjs` batch wave slicing splitting `route-6`/`route-7` in one pass) and `.forma/protocol/skills/forma/core/dashboard/data/` (`waves.cjs` live lane telemetry integration);
- core extension CLI modules under `.forma/protocol/skills/forma/core/extensions/` (`template-cli.cjs` and `.forma/protocol/test/template-cli.test.cjs` enforcing deterministic `treeDigest` SHA-256 with CRLF/LF normalization, `lstat` symlink rejection, and `requiredConsents` / `--consent` gating);
- protocol governance/release scripts and registries under `.forma/protocol/scripts/` and `.forma/protocol/` (`docs-audiences.json`, `check-doc-audiences.cjs` wired into `check-release.cjs`);
- engine scripts under `.claude/scripts/` (graph builders, `dispatch-node.cjs`, `broker-preset.cjs` & `broker.md`) together with their template copies in `.forma/protocol/skills/forma/adapters/`.

Verified by running each script's `--self-test` / `--check`, `node --test`, `check-english-code.cjs`, and `node .claude/scripts/sync-engines.cjs --check` (a dormant engine is skipped).

## Takes / does not take

- **Takes:** «extend `.forma/protocol/skills/forma/core/scripts/gen-epics-table.cjs` (and its `.forma/scripts/` mirror + `.forma/protocol/test/gen-epics-table.test.cjs`) with a deterministic `PROJECT.md` <-> `boards.json` v2.0 10-epic table generator/gate (exit 1 on drift), update scaffold `PROJECT.md` templates (`core/project/config/PROJECT.md`, `templates/_scaffold/{en,ru}/config/PROJECT.md`), and verify live `project/config/PROJECT.md` via `gen-epics-table.cjs --check`, `node --test` (`gen-epics-table.test.cjs`, `scaffold-parity.test.cjs`), `check-english-code.cjs`, and `sync-engines.cjs --check`»; «update routing/transition hooks and dispatchers (`core/rules/{guard-route-transition,guard-triggers,guard-run-role,guard-core-cycle}.cjs`, `guard-matrix.json`, and `core/scripts/{board-dispatcher,dispatch-prompt,executor-run}.cjs` plus local mirrors) for the 10-epic `stage:executor` model (no direct return to `Run`, Epic 8 `Plumb` <-> Epic 3 `Kit` gateway, conditional `kit` in Epic 7 `Run`, `Core` contour in Epics 2/4/5/10), verified by `check-english-code.cjs`, `core/verify/guard-matrix.cjs`, and `sync-engines.cjs --check`»; «add constructive gates to `.forma/protocol/skills/forma/core/board/card-move.cjs` (non-empty `## Result` on `--to intent`, attempt-budget return block to `Kit`, `Run` auto-spend hydration) with `.forma/protocol/test/card-move.test.cjs`, add `--verify-push` to `forma-commit.cjs`, and add `extractor-runs.jsonl` telemetry + `--selftest` to `core-precollect.cjs`»; «implement deterministic `treeDigest` SHA-256 (CRLF/LF normalized), `lstat` symlink rejection, and `requiredConsents` / `--consent` gating in `.forma/protocol/skills/forma/core/extensions/template-cli.cjs` and `.forma/protocol/test/template-cli.test.cjs`»; «build batch wave slicer `.forma/protocol/skills/forma/core/board/slice-batch.cjs` and isolated git worktree lane manager `.forma/protocol/skills/forma/core/scripts/worktree-lane.cjs` with refuse-discard protection»; «build zero-token runner supervisor `.forma/protocol/skills/forma/core/scripts/runner-vitals.cjs` (busy/idle/wedged/launch-prompt/dead/unknown, gen-token, `work/` freshness, CRITICAL memory deferral) and integrate live lane telemetry into `.forma/protocol/skills/forma/core/dashboard/data/waves.cjs`»; «build `.forma/protocol/skills/forma/core/scripts/lease-lock.cjs` with atomic PID-verified lock/lease recovery and integrate it into core scripts and `card-move.cjs` with `--self-test`»; «build `.forma/protocol/docs-audiences.json` and `.forma/protocol/scripts/check-doc-audiences.cjs` wired into `check-release.cjs`»; «extend graph builders (`build-kit-graphs.cjs`), `dispatch-node.cjs`, or `broker-preset.cjs` with `.forma/protocol/` template parity and `--self-test`».
- **Does not take:** «run an already-written script without editing it» (→ `run-script`); «a card-local script kept in `project/cards/card-NNN/scripts/`» (→ `run-script` / `run-python`); «Rust/Cargo native binary work in `native/forma-core/` including `guard.rs` zero-eval lexer + `command-policy.cjs` parity or `test-parallel.cjs` + `forma lab` with `FORMA_LAB_GATE=1` in `guard.rs`» (→ `run-protocol-rust`); «a script that writes to the site» (→ `run-site-php`); «apply a step over an explicit list» (→ `run-mechanical`); «edit engine adapters (`forma-adapter.cjs`) or engine hooks» (→ `run-protocol-adapters`); «prose-only protocol documentation edits without scripts or registries» (→ `run-protocol-docs`).

## Boundary

Edit only the canonical scripts, JSON registries, paired agent specs, and template copies named in the kit. Graph builders make no model or network call and keep the hash cache; resource/preset audit scripts perform only read-only CLI/env-key probes (never print or copy secret values — prohibition 15) and never make silent edits (prohibition 11). Executable JS stays strictly ASCII with `\u` escapes for non-ASCII literals (prohibition 19). No card codes, dates, domains or project names in protocol files (prohibition 16). Verify by facts: run the script's `--self-test` / `--check` / `--json` commands, `check-english-code.cjs`, and `sync-engines --check`; do not report «green» without each command's own output. Template sync uses the kit's exact paths or `engine-to-protocol.cjs`; a conflict there is a stop, return to `Kit`. A second identical diagnosis (prohibition 14) is a stop.
