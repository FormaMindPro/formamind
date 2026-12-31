---
name: run-protocol-testfix
description: Run — updates and turns green unit and integration tests of the protocol (.forma/protocol/test/*.test.cjs, including card-move, new-card, route-transition-guard, kit/spec/core/intent/run-plumb gates, guard-hooks, guard-triggers, checks-registry, roundtrip-install) for the 10-epic stage:executor model, runs the full parallel suite via test-parallel.cjs on RAM disk (FORMA_TEST_TMP / vdisk-setup) plus check-release.cjs --no-tests, check-english-code.cjs, sync-engines.cjs --check, and fixes clean-zone wording/trace issues in protocol manual files (e.g. manual/ru/03-protocol/ROUTES.md); classifies each failure by evidence (stale oracle / code defect / environment) and updates oracles only where code is proven right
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

# `run-protocol-testfix`

Profile of `run.md` for one kind of work — the base role's criteria and process apply; this file only narrows the kit.

## When to take

A card whose subject is updating and turning green a named group of tests or the full protocol test suite in `.forma/protocol/test/*.test.cjs` (including 10-epic `stage:executor` coverage across `card-move`, `new-card`, `route-transition-guard`, kit/spec/core/intent/run-plumb gates, `guard-hooks`, `guard-triggers`, `checks-registry`, and `roundtrip-install`), running `test-parallel.cjs` on RAM disk (`FORMA_TEST_TMP`, `vdisk-setup`) and `check-release.cjs` (including `--no-tests` and `--traces`), and resolving clean-zone trace/wording fixups in protocol manual files (such as `manual/ru/03-protocol/ROUTES.md` and its synced mirror). Closed by: every failure classified by a fact (file, line, expected vs actual) as `stale oracle`, `code defect` or `environment`, written in «Result»; the suite green under `test-parallel.cjs` on RAM disk (`FORMA_TEST_TMP`) and/or `npm test` in the clone (mask `test/**/*.test.cjs`, the same as `check-release`) with no test weakened, and `check-release` exit 0; red tests are named from the full failure list (`check-release` / `test-parallel` prints it), never from the output tail; `test/baseline.cjs` and `test/eval-start-context.cjs` are not tests and stay outside the criterion; `check-english-code.cjs`, `sync-engines --check`, and `check-release` summary lines quoted; commit in the clone on `dev` only when the kit explicitly authorizes it (never commit or push when the kit forbids commits).

## Takes / does not take

- **Takes:** «update unit and integration tests (`.forma/protocol/test/*.test.cjs`) for the 10-epic `stage:executor` contract, fix clean-zone wording traces in protocol manual files (`manual/ru/03-protocol/ROUTES.md`), and run the full `test-parallel.cjs` suite on RAM disk (`FORMA_TEST_TMP`) plus `check-release.cjs --no-tests`, `check-english-code.cjs`, and `sync-engines.cjs --check`»; «15 red tests of `test/checks-output.test.cjs`: classify each, fix code or the oracle by evidence»; «7 red tests of one spend test file go green»; «a test expects `22003` bytes, the file is `21998`: find out whether the oracle is stale, the code wrong or the environment differs (line endings, path)».
- **Does not take:** «add a new rule or a field to the core contract, with the law text» (→ `run-protocol-core`); «edit one engine's adapter or its per-engine test» (→ `run-protocol-adapters`); «sync extensions with engine folders» (→ `run-protocol-engine`); «extend a graph builder script» (→ `run-protocol-script`); «run a finished script and report» (→ `run-script`). The line: existing or new protocol tests to be updated and turned green (plus clean-zone trace fixups blocking `check-release`) belong to this role; a new contract is `run-protocol-core`.

## Boundary

Classify before editing; the evidence is a command output or a file line, never a guess. An oracle changes only where the classification proved the code right; a test is never skipped, loosened or deleted. A code defect is fixed in the source file, then carried into the clone with the kit's exact `engine-to-protocol.cjs` command (list first, then `--add`/`--apply` only for the named file); a conflict there is a stop, return to `Kit`. Every changed file with a clone copy ends byte-identical (`cmp`). Run full or parallel test suites using RAM-disk temp storage (`FORMA_TEST_TMP` per `vdisk-setup`). Dependency-free Node, no network. Version fields in `plugin.json`/`package.json` stay untouched unless the kit says otherwise. No project traces in engine or protocol files (prohibition 16). Follow the kit's commit rule strictly: never `git commit` or `git push` if forbidden by the kit or project rules; when authorized for the clone, commit only in `.forma/protocol` on `dev` (check the branch first) with an English message (prohibition 18), never push or amend. Quote the real `test-parallel.cjs` / `node --test`, `check-english-code.cjs`, `sync-engines --check`, and `check-release` summary lines. Second identical diagnosis (prohibition 14) is a stop.
