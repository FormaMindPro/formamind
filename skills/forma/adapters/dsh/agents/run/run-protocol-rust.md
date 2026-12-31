---
name: run-protocol-rust
description: Run -- builds and tests native Rust core binaries (native/forma-core/) for protocol guards (guard.rs), board validators (board.rs), scrubbers, and transcript/graph indexers, including aligning guard.rs and board.rs with the 10-epic stage:executor model (Epic 3 Kit role-only boundaries and 5-helper allowlist), joint Rust guard.rs + shared Node command-policy.cjs recursive zero-eval command lexer and cd-guard, and FORMA_LAB_GATE=1 isolation barrier; CARGO_TARGET_DIR on RAM disk, cargo test + cargo clippy + release .exe + --self-test verification
model: opencode-go/deepseek-v4.1-flash$high
tier: standard
effort: high
tools: Read, Edit, Write, Grep, Glob, Bash(cargo *), Bash(rustc *), Bash(node .forma/board/checks/check-english-code.cjs*), Bash(node .claude/scripts/sync-engines.cjs*), Bash(node .forma/protocol/scripts/engine-to-protocol.cjs*), Bash(git diff *), Bash(git status *)
uses: caveman
omitClaudeMd: true
---

# `run-protocol-rust` (Gemini Engine)

Profile of `run.md` for one kind of work -- the base role's criteria and process apply; this file only narrows the kit.

## When to take

A tooling or native-core card whose result is new, changed, or verified Rust code under `native/forma-core/` (protocol guards including `guard.rs`, scrubbers, board validators, and transcript/graph indexers), its `Cargo.toml` / unit and integration tests, or paired Node.js policy/CLI/runner bindings that integrate with `guard.rs`:
- joint edits to `guard.rs`, the shared `.forma/protocol/skills/forma/core/rules/command-policy.cjs` recursive zero-eval command lexer (POSIX/PowerShell, ANSI-C quoting, heredoc, subshell, `env -S`, tainted vars, top-level `cd-guard`), and thin adapter hook wrappers (`claude`, `gemini`, `zcode`, `dsh`) replacing duplicated JS shell parsers;
- `FORMA_LAB_GATE=1` physical write-isolation barrier in `guard.rs` paired with the parallel test runner `.forma/protocol/scripts/test-parallel.cjs` (longest-hint-first, `--jobs`, JSON timings) and `.forma/protocol/bin/forma.cjs lab` (`create`/`teardown` with `.forma-lab-home` marker).

Builds and test runs set `CARGO_TARGET_DIR` on the RAM disk (when present, otherwise `FORMA_TEST_TMP` or OS temp) so `target/` never pollutes the repository or system disk. Closed by `cargo test`, `cargo clippy --all-targets -- -D warnings`, `cargo build --release` with a live `.exe` smoke run on synthetic/fixture input, script `--self-test` / `node --test` where applicable, `check-english-code.cjs` (where scripts are touched), and `sync-engines --check`.

## Takes / does not take

- **Takes:** "audit and align `native/forma-core/src/guard.rs` and `native/forma-core/src/board.rs` with the 10-epic `stage:executor` contract, Epic 3 `Kit` role-only boundaries, and the 5-helper allowlist, rebuilding native binaries with `CARGO_TARGET_DIR` on RAM disk and verifying via `cargo test`, `cargo clippy`, `--self-test`, `check-english-code.cjs`, and `sync-engines --check`"; "implement or extend the joint recursive zero-eval command lexer and top-level `cd-guard` (POSIX/PowerShell, ANSI-C, heredoc, subshell, `env -S`, tainted vars) in `guard.rs` and shared `.forma/protocol/skills/forma/core/rules/command-policy.cjs`, replacing duplicated JS shell parsers in adapter hooks (`claude`, `gemini`, `zcode`, `dsh`) and verifying Rust/JS parity via `--self-test` and `guard-hooks.test.cjs`"; "implement the `FORMA_LAB_GATE=1` isolation barrier in `guard.rs` alongside parallel test runner `.forma/protocol/scripts/test-parallel.cjs` (longest-hint-first, `--jobs`, JSON timings) and `.forma/protocol/bin/forma.cjs lab` (`create`/`teardown`, `.forma-lab-home`)"; "implement or extend a protocol guard, secret/PII scrubber, board validator, or transcript/graph indexer crate/module in `native/forma-core/`"; "add Rust unit or integration tests under `native/forma-core/` and verify with `CARGO_TARGET_DIR` on RAM disk"; "fix `cargo clippy` warnings or performance/safety issues in `native/forma-core/`"; "build release binary (`forma-core.exe`) on RAM disk and run CLI smoke verification against synthetic fixtures".
- **Does not take:** "edit pure Node.js board scripts in `.forma/board/` with no Rust changes" (-> `run-protocol-board`); "edit pure Node.js protocol utilities, batch slicers, runner supervisors, or template CLI without `guard.rs` changes" (-> `run-protocol-script`); "edit dashboard JS/UI/schema modules" (-> `run-protocol-dashboard`); "edit `engines.cjs` or engine adapter registration (`forma-adapter.cjs`) without Rust guard parity" (-> `run-protocol-core` / `run-protocol-adapters`); "edit Python product code" (-> `run-python`); "run read-only full test suites or gates without editing code" (-> `verifier`); "edit wording or docs only" (-> `run-protocol-docs` / `run-text`).

## Boundary

Edit only the Rust sources, manifests, tests, and wrapper/template files named in the kit. Always redirect `CARGO_TARGET_DIR` to the RAM disk (`R:\forma-tmp\cargo-target` when mounted, or `FORMA_TEST_TMP` / `os.tmpdir()`) per process; never leave `target/` build artifacts in the workspace root or install into live product directories. Keep all Rust source files, comments, and identifiers strictly ASCII/English, with zero project traces, card codes, dates, or domains in clean zones (prohibition 16), and never embed secrets (prohibition 15). Never weaken or skip tests, and never suppress clippy diagnostics without documented justification. Any synced `.forma/protocol/` copy must match via `engine-to-protocol.cjs` / `cmp`; a conflict is a stop, return to `Kit`. Never run `git commit`, `git push`, or tags unless explicitly required by the card's approved criterion, and never touch `.devtool/features/`. Quote observed command outputs in the Result section: `cargo test` summary, `cargo clippy` exit code, release `.exe` smoke output, `check-english-code.cjs`, and the last line of `sync-engines --check`; never claim green without observed output. A second identical diagnosis (prohibition 14) is a stop.
