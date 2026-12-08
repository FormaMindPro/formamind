# Project Directory Structure

Single map of the project workspace: where deliverables, configuration, task cards, runner scratch files, and protocol zones live.

---

## 1. Deliverables & Subprojects (inside `project/`)

Fill this table during project setup (`setup-0-project-setup` or goal opening) so every node knows where each deliverable lives:

| Path | What lives here | Separate repo / publish target |
| --- | --- | --- |
| `project/soft/` | *(Example: main application source)* | — |
| `project/production/` | *(Example: documentation site / web deliverable)* | — |

---

## 2. Task Cards, Materials & Runner Scratch Files

| Path | Purpose | Rule |
| --- | --- | --- |
| `.devtool/features/` | Kanban board of task cards (`backlog`, `in-progress`, `review`, `done`) | Move and close cards via `node .forma/board/card-move.cjs` |
| `project/cards/card-NNN/` | Card materials (`decision.md`, screenshots, reports) | `AGENTS.md` §6: card materials live **only** inside their card folder |
| `project/cards/card-NNN/work/` | **Runner scratch scripts, temporary logs, and probes** | Gitignored by default; keeps parallel runs isolated and the root clean |
| `project/cards/card-NNN/assets/` | Large card media and binary assets | Gitignored by default |

---

## 3. Configuration, Goals, Documentation & Secrets

| Path | What lives here |
| --- | --- |
| `project/config/PROJECT.md` | Project configuration, epics, thresholds, routes, `Plumb` model |
| `project/config/STRUCTURE.md` | This file — workspace directory map |
| `project/config/models.json` & `MODELS.md` | Registry of models, `api_providers`, node bindings, and service roles |
| `project/config/RULES.md`, `ROUTE.md`, `SETUP.md` | Project rules, route baseline, setup steps |
| `project/goals/` & `project/brief/` | Goals (`goal-NN/GOAL.md`) and frozen project brief |
| `project/docs/` | User-facing project documentation (checked by `docs-privacy.cjs`) |
| `project/VARS/credentials.md` & `.env` | Credentials and API keys (prohibition 15: never in code, cards, or docs) |
| `project/extensions/` | Canonical project-specific roles and skills before engine sync |

---

## 4. Protocol Core & Engine Zones

- `.forma/` — protocol core (`board/`, `dashboard/`, `manual/`, `plumb/`, `i18n/`, `verify/`, and `.forma/protocol/` in dev installs).
- `.agents/`, `.claude/`, `.zcode/`, `.dsh/`, `.qoder/` — engine adapters, hooks, and generated role mirrors.
- `.mimosa/` — Forma security hook state (do not delete).

---

## 5. Root Hygiene & Automated Checks

- **Never** create `scratch/`, `cards/`, `venv-*`, `.cache/`, `.mypy_cache/`, `.ruff_cache/`, `.pytest_cache/`, `.pnpm-store/`, `tmp/`, or `temp/` in the repository root.
- **Board & Core enforcement:** `root-clean` and `docs-privacy` live in `.forma/board/checks/index.cjs` and run automatically on `card-move.cjs`, card hooks, `sync-engines.cjs --check`, and `Core` cycle closing.
- **Auto-cleanup:** `node .forma/board/checks/root-clean.cjs --fix` removes stray temporary folders and tool caches in the root.
