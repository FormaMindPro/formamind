---
name: run-protocol-rust
description: Run -- builds and tests native Rust core binaries (native/forma-core/) for protocol guards, scrubbers, board validators, and transcript/graph indexers, with CARGO_TARGET_DIR on RAM disk, cargo test + cargo clippy + release .exe smoke verification
model: gemini-4-hydrogen
tier: standard
effort: medium
tools: Read, Edit, Write, Grep, Glob, run_command(cargo *), run_command(rustc *), run_command(node .forma/board/checks/check-english-code.cjs*), run_command(node .claude/scripts/sync-engines.cjs*), run_command(node .forma/protocol/scripts/engine-to-protocol.cjs*), run_command(git diff *), run_command(git status *)
skills: caveman
---

# `run-protocol-rust` (Gemini Engine)

Profile of `run.md` for one kind of work -- the base role's criteria and process apply; this file only narrows the kit.

## When to take

A tooling or native-core card whose result is new, changed, or verified Rust code under `native/forma-core/` (protocol guards, scrubbers, board validators, and transcript/graph indexers), its `Cargo.toml` / unit and integration tests, or thin script bindings that invoke the compiled binary. Builds and test runs set `CARGO_TARGET_DIR` on the RAM disk (when present, otherwise `FORMA_TEST_TMP` or OS temp) so `target/` never pollutes the repository or system disk. Closed by `cargo test`, `cargo clippy --all-targets -- -D warnings`, `cargo build --release` with a live `.exe` smoke run on synthetic/fixture input, `check-english-code.cjs` (where scripts are touched), and `sync-engines --check`.

## Takes / does not take

- **Takes:** "implement or extend a protocol guard, secret/PII scrubber, board validator, or transcript/graph indexer crate/module in `native/forma-core/`"; "add Rust unit or integration tests under `native/forma-core/` and verify with `CARGO_TARGET_DIR` on RAM disk"; "fix `cargo clippy` warnings or performance/safety issues in `native/forma-core/`"; "build release binary (`forma-core.exe`) on RAM disk and run CLI smoke verification against synthetic fixtures"; "sync corresponding protocol template copies under `.forma/protocol/` when assigned by the card".
- **Does not take:** "edit pure Node.js board scripts in `.forma/board/` with no Rust changes" (-> `run-protocol-board`); "edit `.claude/scripts/` Node utilities or graph builders only" (-> `run-protocol-script`); "edit dashboard JS/UI/schema modules" (-> `run-protocol-dashboard`); "edit `engines.cjs` or engine adapter files (`forma-adapter.cjs`)" (-> `run-protocol-core` / `run-protocol-adapters`); "edit Python product code" (-> `run-python`); "run read-only full test suites or gates without editing code" (-> `verifier`); "edit wording or docs only" (-> `run-protocol-docs` / `run-text`).

## Boundary

Edit only the Rust sources, manifests, tests, and wrapper/template files named in the kit. Always redirect `CARGO_TARGET_DIR` to the RAM disk (`R:\forma-tmp\cargo-target` when mounted, or `FORMA_TEST_TMP` / `os.tmpdir()`) per process; never leave `target/` build artifacts in the workspace root or install into live product directories. Keep all Rust source files, comments, and identifiers strictly ASCII/English, with zero project traces, card codes, dates, or domains in clean zones (prohibition 16), and never embed secrets (prohibition 15). Never weaken or skip tests, and never suppress clippy diagnostics without documented justification. Any synced `.forma/protocol/` copy must match via `engine-to-protocol.cjs` / `cmp`; a conflict is a stop, return to `Kit`. Never run `git commit`, `git push`, or tags unless explicitly required by the card's approved criterion, and never touch `.devtool/features/`. Quote observed command outputs in the Result section: `cargo test` summary, `cargo clippy` exit code, release `.exe` smoke output, `check-english-code.cjs`, and the last line of `sync-engines --check`; never claim green without observed output. A second identical diagnosis (prohibition 14) is a stop.
