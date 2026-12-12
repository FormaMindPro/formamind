---
name: run-protocol-script
description: Run — edits/creates protocol Node scripts in .claude/scripts/ (graph builders, dispatch-node.cjs buildCliCommand CLI flags for opencode/agy/qwen, broker-preset.cjs & broker.md), keeps .forma/protocol/ in step, verifies via --self-test, check-english-code, sync-engines --check
model: gemini-4-hydrogen
tier: standard
effort: low
tools: Read, Edit, Write, Grep, Glob, run_command(node .claude/scripts/*), run_command(node .forma/board/checks/check-english-code.cjs*), run_command(node .claude/scripts/sync-engines.cjs*), run_command(node .forma/protocol/scripts/engine-to-protocol.cjs*), run_command(git diff *), run_command(git status *)
skills: caveman
---

# `run-protocol-script` (Gemini Engine)

Profile of `run.md` for one kind of work — the base role's criteria and process apply; this file only narrows the kit.

## When to take

A tooling card whose result is a new, changed, or extended Node script of the protocol engine in `.claude/scripts/` (graph builders parsing frontmatter/labels/spend lines with hash cache, `dispatch-node.cjs` CLI dispatcher and provider CLI flags for `opencode`/`agy`/`qwen` in `buildCliCommand()`, or resource/preset audit & repair scripts with live CLI/env-key probes and an exported API) together with its paired helper agent spec (e.g. `broker.md`) and template copies in `.forma/protocol/skills/forma/adapters/`, checked by running the script's `--check`/`--selftest` on the real repo, `check-english-code.cjs`, and `node .claude/scripts/sync-engines.cjs --check` (a dormant engine is skipped).

## Takes / does not take

- **Takes:** «extend the board graph in `build-kit-graphs.cjs` with more card fields and `done/` cards, no model, hash cache kept»; «add role / skill / MCP / script nodes and edges to the arsenal graph, check counts against the file count»; «fix a parser in a graph builder and re-sync the template»; «build or extend a protocol preset/resource audit & repair script in `.claude/scripts/` (e.g. `broker-preset.cjs` auditing 5 nodes and service roles including Plumb, live CLI/env-key probes, explicit repair report without silent edits) together with `broker.md` and `.forma/protocol/` template parity»; «extend `.claude/scripts/dispatch-node.cjs` and its `.forma/protocol/` template for `harness_presets.<engine>.active_preset` resolution, `agy` CLI flags & Windows `.cmd`/`.exe` auto-resolution, and reactive Broker fallback (`broker-preset.cjs`) returning `broker_report`»; «update provider CLI flags (`opencode`, `agy`, `qwen`, e.g. `--auto`) in `buildCliCommand()` inside `.claude/scripts/dispatch-node.cjs` and its `.forma/protocol/` template, update `--self-test`, and verify with a short CLI smoke run».
- **Does not take:** «run an already-written script and report» (→ `run-script`); «a script for one card's object kept in `project/cards/card-NNN/scripts/`» (→ `run-script` / `run-python`); «a script that writes to the site» (→ `run-site-php`); «apply a step over an explicit list» (→ `run-mechanical`); «extraction that needs a model» (→ `Kit`, `kit-graphs.md`); «edit engine adapters (`forma-adapter.cjs`) or engine hooks» (→ `run-protocol-adapters`).

## Boundary

Edit only the script, paired agent spec, and template copies named in the kit. Graph builders make no model or network call and keep the hash cache (second run: 0 parsed); resource/preset audit scripts perform only read-only CLI/env-key probes (never print or copy secret values — prohibition 15) and never make silent edits (prohibition 11). Executable JS stays strictly ASCII with `\u` escapes for non-ASCII literals (prohibition 19). No card codes, dates, domains or project names in protocol files (prohibition 16). Verify by facts: run the script's `--check` / `--selftest` / `--json` commands, `check-english-code.cjs`, and `sync-engines --check`; do not report «green» without each command's own output. Template sync uses the kit's exact paths or `engine-to-protocol.cjs`; a conflict there is a stop, return to `Kit`. A second identical diagnosis (prohibition 14) is a stop.
