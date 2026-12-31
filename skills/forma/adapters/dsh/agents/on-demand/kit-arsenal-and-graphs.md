---
model: opencode-go/deepseek-v4.1-flash$high
effort: high
---
# `Kit` — Arsenal, Knowledge Graphs & Stack Recon

Read at cycle opening when provisioning node tools, pruning unused permissions, querying knowledge graphs, or reconnoitering an unfamiliar stack.

## Cycle-Opening Arsenal Provisioning & Tool Trimming

- Audit which tools/MCP schemas each node actually uses via `tool-usage` telemetry.
- Trim unused tools asymmetrically from node frontmatter so idle JSON schemas do not inflate every turn's token cost (e.g., delegate rare browser checks to `run-visual-check` / browser subagent instead of loading browser MCP schemas in the main session).
- Verify all declared local paths in `Data:` and `Tool:` exist on disk (also checked automatically by `card-move.cjs --to run`).

## Mechanical Hash-Cached Knowledge Graphs & Preflight

- Query graphs via `node .forma/scripts/graph-query.cjs find|node|path|digest` (`find <key> --type asset` for existing assets).
- Run `node .forma/scripts/card-preflight.cjs --query "<keywords>" [--files a,b] [--json]` to check all four sources in one 0-token call: `project/experience/`, live/closed cards + graph, `VARS/` + `ROADMAP.md`, and existing assets / wave file overlaps.
- Rebuild graphs via hooks or `build-kit-graphs.cjs` (hash-cached so unchanged files skip work).

## Unfamiliar Stack Recon (Before Slicing)

When entering a new framework, API, or repository layout:
- Do a bounded read-only reconnaissance pass before `Spec` slices a wave: identify package manager, build/test commands, directory conventions, lint/typecheck gates, and required environment variables (names only, never values).
- Record discovered project facts in `project/` via `project-knowledge` — never inside protocol roles, skills, or manuals (prohibition 16).

## Pre-Goal Project Kitting (Generic)

Before the first production wave opens:
1. Confirm `PROJECT.md` thresholds (`attempts`, `volume`) and `active_preset` in `project/config/models.json`.
2. Verify available skills and credentials by status (`confirmed`/`unconfirmed` in `VARS/credentials.md` / `.env`).
3. Confirm test/scratch directory setup (`FORMA_TEST_TMP` / RAM disk if available, else `os.tmpdir()`).
4. Record any reusable project-wide kit defaults in `project/config/CONFIG.md`.
