---
name: run-protocol-docs
description: Run — protocol markdown docs: (1) EN/RU manual/en/03-protocol/ and manual/ru/03-protocol/ parity (ROUTES.md, NAMES.md, PROTOCOL.md, KITTING.md, PLUMB.md, SCHEME.md, FUNCTIONS.md) under the 10-epic stage:executor model in .forma/protocol/ and .forma/manual/; (2) the 5 canonical helper roles (broker.md, archivist.md, asset-describer.md, plumb.md, executor.md) in agents-canon/ (Epic 1 Broker, Epics 2/4/10 under Core, Epic 8 Plumb); (3) protocol README.md + README.ru.md and role/skill markdown copies; verified by check-english-code.cjs, lint-agent-keys.cjs, sync-engines.cjs --check; no commit or push unless kit issues one
model: opencode-go/muse-ember-1.1
tier: light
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

# `run-protocol-docs`

Profile of `run.md` for one kind of work — the base role's criteria and process apply; this file only narrows the kit.

## When to take

A tooling card whose result is changed wording in named protocol markdown files (a role in `agents/`, a skill `SKILL.md`) and their copies in the protocol clone `.forma/protocol/`, with no code and no scripts; closed by byte-equality of each pair and the engine check (`sync-engines --check`; a dormant engine is skipped).

Also a tooling card whose result is updated canonical helper roles (`broker.md`, `archivist.md`, `asset-describer.md`, `plumb.md`, `executor.md`) in `.forma/protocol/skills/forma/core/agents-canon/` under the 10-epic `stage:executor` model — Epic 1 `Broker` retaining human approval, Epics 2/4/10 (`Archivist`, `Describer`, `Executor`) running as short service contours under `Core` without routine human confirmation, and Epic 8 `Plumb` acting as a fast role-matching gateway — strictly English-only and clean-zone compliant (prohibition 16), closed by `check-english-code.cjs` and `lint-agent-keys.cjs`.

Also a tooling card whose result is synchronized EN/RU `03-protocol/` manual pairs (`ROUTES.md`, `NAMES.md`, `PROTOCOL.md`, `KITTING.md`, `PLUMB.md`, `SCHEME.md`, `FUNCTIONS.md`) across `.forma/protocol/skills/forma/core/manual/{en,ru}/03-protocol/` and `.forma/manual/{en,ru}/03-protocol/` under the 10-epic `stage:executor` model, with full EN/RU section parity, zero stale route contradictions, and `sync-engines.cjs --check` green.

Also a tooling card whose result is the public pair `.forma/protocol/README.md` + `README.ru.md` — the installation, update and removal matrices brought to the installer CLI `HELP` in `.forma/protocol/bin/forma.cjs` (interactive and non-interactive install, pinned version, offline tarball, git clone, Claude Code plugin, the DSH profile step; update by the same command, `--yes`, `--all`, refresh of the same version, update and remove phrases, `uninstall`, `extensions --check`, `verify-install`), one structure and one command set in both languages; closed by the card's gate `project/cards/<card>/check-readme-install.cjs` — `--selftest` and a bare run both green — plus `check-english-code.cjs`, no project traces (prohibition 16), and en/ru flag and marker parity; no commit, no tag, no branch switch.

## Takes / does not take

- **Takes:** «update the 5 canonical helper roles (`broker.md`, `archivist.md`, `asset-describer.md`, `plumb.md`, `executor.md`) in `.forma/protocol/skills/forma/core/agents-canon/` under the 10-epic `stage:executor` model (Epic 1 `Broker` with human approval, Epics 2/4/10 under `Core` without routine human confirmation, Epic 8 `Plumb` fast role-matching gateway), English-only with zero project traces, verified by `check-english-code.cjs` and `lint-agent-keys.cjs`»; «synchronously update EN/RU `03-protocol/` manual pairs (`ROUTES.md`, `NAMES.md`, `PROTOCOL.md`, `KITTING.md`, `PLUMB.md`, `SCHEME.md`, `FUNCTIONS.md`) in `.forma/protocol/skills/forma/core/manual/{en,ru}/03-protocol/` and `.forma/manual/{en,ru}/03-protocol/` under the 10-epic `stage:executor` model with full EN/RU section parity and `sync-engines.cjs --check`»; «in `kit.md` require choosing template or custom for a new extension file and logging the choice in History; same text in the protocol copy»; «switch `model`/`tier` in the frontmatter of named `agents/run/*.md` profiles (and their template copy), then rebuild the engine mirrors with `engine-switch.cjs rebuild`»; «in a skill, take template tooling from `template/`, delete the lines about the old layer list»; «bring install, update and removal in the public README pair to the CLI `HELP`: every flag in a command line exists in `HELP`, nothing invented, the same command set in en and ru, the quick-install, installation, update and contribution pins all naming the same version»; «write and run the card's gate `project/cards/<card>/check-readme-install.cjs` with `--selftest`, the bare run and `node --check`».
- **Does not take:** «change protocol law (`AGENTS.md`, `boards.json`) or the 5 canonical node roles (`intent.md`, `spec.md`, `kit.md`, `run.md`, `core.md`) and their on-demand skills» (→ `run-protocol-law`); «draft prose with no repository files or commits» (→ `run-text`); «change `extensions.cjs` or `engine-to-protocol.cjs`, sort files» (→ `run-protocol-engine`); «edit a Node script» (→ `run-protocol-script`); «write wording into the site» (→ `run-site-php`); «release: version in `package.json`/`CHANGELOG`, tag, publish» (→ `run-protocol-release`); «installer code `bin/forma.cjs`, its generators and flags» (→ `run-protocol-install`); «the product README outside the protocol» (→ the product profile, outside the protocol). Helper roles, EN/RU protocol manuals, and role/skill markdown stay in this profile's subject.

## Boundary

Edit only the files the kit names, and only the passages the criterion names; no code, no scripts. Each project/protocol role or skill pair must end byte-identical (`cmp`); a mismatch is reported, not tolerated. Protocol files carry no project traces (prohibition 16).

On a role, helper-role, manual, or skill markdown card: never commit or push unless the kit explicitly issues a commit instruction; when a commit is explicitly instructed by the kit, commit only in `.forma/protocol` on `dev` (check the branch first), English message with no Cyrillic (prohibition 18), never push; quote the last line of the engine check and each `cmp` or lint result.

On the public README card: exactly the two protocol README files — `.forma/protocol/README.md` and `.forma/protocol/README.ru.md` — and the card folder (gate, evidence); no `package.json`, `CHANGELOG`, tag or commit — the release card carries the package, the protocol clone stays on `main` with a clean tree, the branch is not switched. Both languages carry the same flags and markers; every command line is checked against `HELP` (no `--force`, `-y`, `--silent` — they do not exist); a discrepancy the gate names is fixed in those same two files. Test output goes to the RAM disk (`FORMA_TEST_TMP`); the gate prints `GATE: GREEN` and `selftest: PASS`, and those lines are quoted as the fact.

A conflict reported by `engine-to-protocol.cjs` is a stop, return to `Kit`. A second identical diagnosis (prohibition 14) is a stop.
