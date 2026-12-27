# Law, nodes and constructive enforcement (hooks and scripts)

Detailed map of how textual rules (`AGENTS.md`, node roles and `on-demand` instructions) connect to executable enforcement (hooks and check scripts), their token weight, and how each rule is enforced in code.

## Volume and enforcement summary

- **Textual law and instruction files:** 42 files, 2187 lines, 275598 chars, **~68907 tokens** (`chars / 4` estimate).
- **Already enforced in code:** `adapters/claude/hooks/` (PreToolUse/Stop hooks), `core/rules/` (guard modules), and `core/board/checks/` (automated board and code checks).

## 1. The Law (`AGENTS.md` §1–7): breakdown by section and prohibition

| Section / Prohibition | Requirement | Status | Bound script / hook |
| --- | --- | --- | --- |
| §1 Five pairs & brief | Do not rewrite `project/brief` after 1st goal; `Intent` speaks outward | Enforced | `hooks/stop-names.cjs`, `guard-brief-freeze.cjs` |
| §2 Route | 10-epic `stage:executor` contours; no direct return to `Run` (via Epic 8 `Plumb` -> Epic 3 `Kit` or Epic 6 `Spec`); 5-field approval for solo/direct `Intent` entry | Enforced | `card-move.cjs`, `plumb-run.cjs`, `dispatch-node.cjs`, `guard-route-transition.cjs` |
| §3 Thresholds & spend | `attempts` and `volume` declared; spend counted by fact | Enforced | `hooks/check-thresholds-gate.sh`, `checks/thresholds-declared.cjs`, `checks/ledger-parity.cjs`, `checks/spend-language.cjs`, `guard-cycle-volume.cjs` |
| §4 Position marker | First line of every handoff carries position marker | Enforced | first-line check in `dispatch-prompt.cjs` |
| §5 Prohibition 1 | Only receiving node confirms work, never the doer | Enforced | actor check in `card-move.cjs` / `guard-run-boundaries.cjs` |
| §5 Prohibition 5 | "What was missing" filled in `JOURNAL.md` every cycle | Enforced | gate in `checks/core-closing.cjs` |
| §5 Prohibition 7 | `Run` receives clean card without past failure history | Enforced | auto-strip `## History` in `dispatch-prompt.cjs` |
| §5 Prohibition 8 | `GOAL.md` stays frozen until human confirmation | Enforced | `checks/goal-freeze.cjs`, `core/rules/guard-core-cycle.cjs` |
| §5 Prohibition 10 | Returning a task changes at least one of 6 `## Kit` units | Enforced | `kit-diff-gate.cjs` in `card-move.cjs` |
| §5 Prohibition 12 | Do not fix outside one's own scope | Enforced | `guard-kit-scope.cjs` (`PreToolUse`) |
| §5 Prohibition 14 | Second identical diagnosis in a row stops on human | Enforced | `core-repeat-diagnosis.cjs` |
| §5 Prohibition 15 | Credentials live only in `VARS/credentials.md` and `.env` | Enforced | `hooks/check-credentials.sh`, `checks/credentials-zone.cjs` |
| §5 Prohibition 16 | Clean zones carry no product traces | Enforced | `hooks/check-clean-zone.sh`, `scripts/check-release.cjs` |
| §5 Prohibition 17 | Scrubbing before external models | Enforced | `scripts/plumb-scrub.cjs` |
| §5 Prohibitions 18–19 | Protocol commits EN-only; executable code ASCII-only | Enforced | `scripts/forma-commit.cjs`, `checks/check-english-code.cjs` |
| §5 Prohibition 20 | Codes travel with human names in speech | Enforced | `hooks/stop-names.cjs`, `hooks/names-context.cjs`, `checks/names.cjs` |
| §6–7 Card & board | 5 fields, English keys, `check:` gate, materials in `card-NNN/`, `status`+`assignee` sync | Enforced | `hooks/check-card.sh`, `hooks/check-ready.sh`, `hooks/guard-cards.sh`, `checks/check-ready.cjs`, `checks/key-language.cjs`, `checks/card-materials.cjs`, `card-move.cjs` |

## 2. All law, rule and node files (lines, tokens and references)

| # | Group | Node | File | Lines | Chars | ~Tokens | Internal references |
| --- | --- | --- | --- | ---: | ---: | ---: | --- |
| 1 | Law (§1–7) | All nodes | `core/AGENTS.md` | 180 | 15874 | ~3969 | `CLAUDE.md`, `ECONOMY.md`, `GOAL.md`, `JOURNAL.md`, `NAMES.md`, `PROJECT.md`, `RULES.md`, `card-and-board.md`, `card-materials.cjs`, `card-move.cjs` (+25) |
| 2 | Engine rules (§8) | All nodes | `adapters/claude/rules/card-reminders.md` | 9 | 1054 | ~264 | `PROJECT.md` |
| 3 | Engine rules (§8) | All nodes | `adapters/claude/rules/claude-8.md` | 32 | 9910 | ~2478 | `AGENTS.md`, `CLAUDE.md`, `ECONOMY.md`, `GEMINI.md`, `JOURNAL.md`, `PROJECT.md`, `calls.js`, `card-move.cjs`, `card-session-spend.cjs`, `check-board.cjs` (+32) |
| 4 | Nodes (main prompts) | asset-describer-haiku | `adapters/claude/agents/asset-describer-haiku.md` | 25 | 1338 | ~335 | — |
| 5 | Nodes (main prompts) | core | `adapters/claude/agents/core.md` | 125 | 11613 | ~2903 | `AGENTS.md`, `GOAL.md`, `PROJECT.md`, `PROTOCOL.md`, `SETUP.md`, `card-move.cjs`, `citing-schema-to-human.md`, `core-balance.md`, `core-diagnosis.md`, `core-trend.cjs` (+6) |
| 6 | Nodes (main prompts) | extractor | `adapters/claude/agents/extractor.md` | 16 | 891 | ~223 | — |
| 7 | Nodes (main prompts) | intent | `adapters/claude/agents/intent.md` | 165 | 22154 | ~5539 | `AGENTS.md`, `GLOSSARY.md`, `GOAL.md`, `LEVERS.md`, `NAMES.md`, `PROJECT.md`, `PROTOCOL.md`, `auto-graphs.sh`, `build-kit-graphs.cjs`, `card-and-board.md` (+29) |
| 8 | Nodes (main prompts) | kit | `adapters/claude/agents/kit.md` | 259 | 27417 | ~6854 | `-bridge.cjs`, `AGENTS.md`, `CHANGELOG.md`, `CONFIG.md`, `PROJECT.md`, `PROTOCOL.md`, `README.md`, `SETUP.md`, `apply-json-pointer.cjs`, `build-done-cards-graph.cjs` (+38) |
| 9 | Nodes (main prompts) | plumb | `adapters/claude/agents/plumb.md` | 32 | 2219 | ~555 | — |
| 10 | Nodes (main prompts) | run | `adapters/claude/agents/run.md` | 117 | 11186 | ~2797 | `AGENTS.md`, `PROJECT.md`, `PROTOCOL.md`, `README.md`, `card-and-board.md`, `card-move.cjs`, `credentials.md`, `degraded-mode.md`, `external-model-bridge.cjs`, `intent-housekeeping.md` (+5) |
| 11 | Nodes (main prompts) | spec | `adapters/claude/agents/spec.md` | 139 | 15447 | ~3862 | `AGENTS.md`, `CONFIG.md`, `GOAL.md`, `PROJECT.md`, `PROTOCOL.md`, `ROADMAP.md`, `VALUE.md`, `card-and-board.md`, `claude-8.md`, `degraded-mode.md` (+15) |
| 12 | Extra rules (on-demand) | Shared | `adapters/claude/agents/on-demand/card-and-board.md` | 178 | 21943 | ~5486 | `AGENTS.md`, `CHANGELOG.md`, `ECONOMY.md`, `GLOSSARY.md`, `GOAL.md`, `PROJECT.md`, `ROUTES.md`, `SKILL.md`, `card-move.cjs`, `card-session-spend.cjs` (+19) |
| 13 | Extra rules (on-demand) | Shared | `adapters/claude/agents/on-demand/citing-schema-to-human.md` | 5 | 926 | ~232 | `AGENTS.md`, `CODEX-8.md`, `PROJECT.md`, `claude-8.md`, `gemini-8.md` |
| 14 | Extra rules (on-demand) | Core | `adapters/claude/agents/on-demand/core-balance.md` | 34 | 5803 | ~1451 | `AGENTS.md`, `JOURNAL.md`, `PROJECT.md`, `ROADMAP.md`, `ROUTES.md`, `SKILL.md`, `VALUE.md`, `card-and-board.md`, `core-trend.cjs`, `core.md` (+4) |
| 15 | Extra rules (on-demand) | Core | `adapters/claude/agents/on-demand/core-diagnosis.md` | 29 | 2265 | ~566 | `AGENTS.md`, `PROTOCOL.md`, `core.md` |
| 16 | Extra rules (on-demand) | Shared | `adapters/claude/agents/on-demand/degraded-mode.md` | 13 | 1382 | ~346 | — |
| 17 | Extra rules (on-demand) | Intent | `adapters/claude/agents/on-demand/intent-cycle-closing.md` | 36 | 3844 | ~961 | `GOAL.md`, `JOURNAL.md`, `PROJECT.md`, `README.md`, `ROADMAP.md`, `VALUE.md`, `card-move.cjs`, `intent.md`, `kit.md`, `spec-statistics.md` |
| 18 | Extra rules (on-demand) | Intent | `adapters/claude/agents/on-demand/intent-demo.md` | 53 | 3939 | ~985 | `AGENTS.md`, `PROJECT.md`, `about.md`, `check-board.cjs`, `cli.cjs`, `first-tasks.md`, `intent-session-start.md`, `intent.md`, `new-card.cjs`, `spend-line.md` (+1) |
| 19 | Extra rules (on-demand) | Intent | `adapters/claude/agents/on-demand/intent-documentation.md` | 17 | 2210 | ~553 | `PROJECT.md`, `intent.md` |
| 20 | Extra rules (on-demand) | Intent | `adapters/claude/agents/on-demand/intent-emergency.md` | 13 | 2129 | ~532 | `AGENTS.md`, `JOURNAL.md`, `credentials.md`, `intent.md` |
| 21 | Extra rules (on-demand) | Intent | `adapters/claude/agents/on-demand/intent-goal-opening.md` | 168 | 29007 | ~7252 | `AGENTS.md`, `CHANGELOG.md`, `GOAL.md`, `JOURNAL.md`, `PROJECT.md`, `PROTOCOL.md`, `ROADMAP.md`, `SCHEME.md`, `SETUP.md`, `core.md` (+7) |
| 22 | Extra rules (on-demand) | Intent | `adapters/claude/agents/on-demand/intent-housekeeping.md` | 49 | 13512 | ~3378 | `AGENTS.md`, `CHANGELOG.md`, `CODEX-8.md`, `ECONOMY.md`, `GEMINI.md`, `GOAL.md`, `JOURNAL.md`, `PROJECT.md`, `SKILL.md`, `claude-8.md` (+13) |
| 23 | Extra rules (on-demand) | Intent | `adapters/claude/agents/on-demand/intent-session-start.md` | 42 | 8314 | ~2079 | `AGENTS.md`, `GOAL.md`, `PROJECT.md`, `card-move.cjs`, `check-board.cjs`, `cli.cjs`, `intent-demo.md`, `intent-goal-opening.md`, `intent.md`, `local.js` (+4) |
| 24 | Extra rules (on-demand) | Intent | `adapters/claude/agents/on-demand/intent-visual-check.md` | 22 | 2146 | ~537 | `PROJECT.md`, `intent.md` |
| 25 | Extra rules (on-demand) | Kit | `adapters/claude/agents/on-demand/kit-arsenal.md` | 26 | 2553 | ~638 | `AGENTS.md`, `PROJECT.md`, `kit.md`, `tool-usage.cjs` |
| 26 | Extra rules (on-demand) | Kit | `adapters/claude/agents/on-demand/kit-catalog-growth.md` | 16 | 2054 | ~514 | `PROJECT.md`, `kit.md`, `plumb-measure.cjs`, `plumb-run.cjs` |
| 27 | Extra rules (on-demand) | Kit | `adapters/claude/agents/on-demand/kit-experience.md` | 7 | 884 | ~221 | `CONFIG.md`, `kit.md` |
| 28 | Extra rules (on-demand) | Kit | `adapters/claude/agents/on-demand/kit-graphs.md` | 20 | 2317 | ~579 | `ECONOMY.md`, `ROADMAP.md`, `build-kit-graphs.cjs`, `build-tendons.cjs`, `kit.md`, `spend-line.md` |
| 29 | Extra rules (on-demand) | Kit | `adapters/claude/agents/on-demand/kit-limits.md` | 33 | 2398 | ~600 | `SKILL.md`, `kit.md`, `spec-unattainable-value.md` |
| 30 | Extra rules (on-demand) | Kit | `adapters/claude/agents/on-demand/kit-project-kitting.md` | 27 | 3199 | ~800 | `AGENTS.md`, `CONFIG.md`, `GOAL.md`, `KITTING.md`, `SETUP.md`, `credentials.md`, `intent-goal-opening.md`, `interview.md`, `kit-recon.md`, `kit.md` (+2) |
| 31 | Extra rules (on-demand) | Kit | `adapters/claude/agents/on-demand/kit-recon.md` | 17 | 3161 | ~790 | `CONFIG.md`, `PROTOCOL.md`, `kit.md` |
| 32 | Extra rules (on-demand) | Kit | `adapters/claude/agents/on-demand/kit-route8.md` | 7 | 940 | ~235 | `CONFIG.md`, `GOAL.md`, `PROJECT.md`, `kit.md` |
| 33 | Extra rules (on-demand) | Shared | `adapters/claude/agents/on-demand/route-choice.md` | 110 | 14544 | ~3636 | `AGENTS.md`, `CONFIG.md`, `GOAL.md`, `PROJECT.md`, `ROUTES.md`, `card-subagent-spend.cjs`, `dispatch-address.cjs`, `dispatch-prompt.cjs`, `external-model-bridge.cjs`, `keys.js` (+5) |
| 34 | Extra rules (on-demand) | Run | `adapters/claude/agents/on-demand/run-entity-demo.md` | 5 | 956 | ~239 | `run.md` |
| 35 | Extra rules (on-demand) | Run | `adapters/claude/agents/on-demand/run-external-model.md` | 7 | 1395 | ~349 | `ECONOMY.md`, `external-model-bridge.cjs`, `run.md`, `spend-line.md` |
| 36 | Extra rules (on-demand) | Spec | `adapters/claude/agents/on-demand/spec-cycle-boundary.md` | 10 | 881 | ~220 | `GOAL.md`, `spec.md` |
| 37 | Extra rules (on-demand) | Spec | `adapters/claude/agents/on-demand/spec-route8.md` | 21 | 2114 | ~529 | `AGENTS.md`, `GOAL.md`, `route-choice.md`, `spec.md` |
| 38 | Extra rules (on-demand) | Spec | `adapters/claude/agents/on-demand/spec-slicing-details.md` | 47 | 5966 | ~1492 | `AGENTS.md`, `PROJECT.md`, `intent-goal-opening.md`, `kit.md`, `spec.md` |
| 39 | Extra rules (on-demand) | Spec | `adapters/claude/agents/on-demand/spec-statistics.md` | 7 | 980 | ~245 | `AGENTS.md`, `GOAL.md`, `VALUE.md`, `intent-cycle-closing.md`, `spec.md`, `tally.cjs` |
| 40 | Extra rules (on-demand) | Spec | `adapters/claude/agents/on-demand/spec-trial-pilot.md` | 17 | 2604 | ~651 | `CONFIG.md`, `kit.md`, `spec.md` |
| 41 | Extra rules (on-demand) | Spec | `adapters/claude/agents/on-demand/spec-unattainable-value.md` | 14 | 1160 | ~290 | `kit-limits.md`, `spec.md` |
| 42 | Extra rules (on-demand) | Shared | `adapters/claude/agents/on-demand/spend-line.md` | 38 | 10969 | ~2742 | `AGENTS.md`, `ECONOMY.md`, `calls.js`, `card-move.cjs`, `card-session-spend.cjs`, `check-board.cjs`, `claude-economy.cjs`, `kit.md`, `ledger-recorder.cjs`, `session-economy.cjs` (+5) |

## 3. Constructive map by node (shipped hooks and scripts)

| Node | Rule to convert into code | Target hook / script |
| --- | --- | --- |
| **Intent** | Freeze `project/brief/*` after 1st goal; require 5-field approval before solo (Epic 9) or direct `spec:intent` (Epic 7) start | `guard-brief-freeze.cjs`, `card-move.cjs` |
| **Spec** | Enforce per-epic cycle volume cap; require `Plumb` reading (Epic 8) before entering Epic 7 `Run` | `guard-cycle-volume.cjs`, `dispatch-node.cjs` |
| **Kit** | Require all 6 `## Kit` units; block product-code edits; require kit diff on return | `kit-completeness-gate.cjs`, `guard-kit-scope.cjs`, `kit-diff-gate.cjs` |
| **Run** | Block `done` transition, `GOAL.md` edits, and writes outside `card-NNN/` | `guard-run-boundaries.cjs` (`PreToolUse`) |
| **Core** | Auto-stop on repeat diagnosis (Prohibition 14); verify "What was missing" in `JOURNAL.md` (Prohibition 5) | `core-repeat-diagnosis.cjs`, `checks/core-closing.cjs` |
| **Plumb** | Strict read-only mode without board or project write access | `dispatch-node.cjs`, `plumb-run.cjs` |
