---
name: run-protocol-docs
description: Run - maintains protocol documentation, bilingual manuals, README pairs, project config mirrors, and paired model-priority configs: (1) core/manual/{ru,en}/03-protocol/MANIFESTO.md (5 vectors), manual README/five-nodes links, docs-audiences.json, and README.md/README.ru.md 5-vector block & CLI HELP alignment; (2) paired config/priority updates in archivist-sync.cjs (Tier 1 priority), broker-sync.cjs / asset-describer.md (dynamic free-model routing from broker-index.json), project/config/models.json (custom node preset), and project/config/PROJECT.md; (3) run-catalog.cjs --write-mirror and bilingual templates/_scaffold/; verifies check-doc-audiences, check-english-code, archivist-sync --self-test, broker-sync --self-test, sync-engines --check
model: opencode-go/deepseek-v4.1-flash$high
tier: light
effort: high
tools: Read, Edit, Write, Grep, Glob, Bash(node .claude/scripts/sync-engines.cjs*), Bash(node .forma/protocol/scripts/engine-to-protocol.cjs*), Bash(git diff *), Bash(git status *), Bash(git -C .forma/protocol add *), Bash(git -C .forma/protocol commit *), Bash(git -C .forma/protocol status*), Bash(git -C .forma/protocol diff *), Bash(git -C .forma/protocol branch*), Bash(cmp *), Bash(node .claude/scripts/engine-switch.cjs rebuild*), Bash(node .claude/scripts/engine-switch.cjs status*), Bash(node project/cards/*/check-readme*.cjs*), Bash(node --check *), Bash(node .forma/protocol/bin/forma.cjs --help*), Bash(node .forma/protocol/bin/forma.cjs --version*), Bash(node .forma/protocol/skills/forma/core/board/checks/check-english-code.cjs*)
uses: caveman
---

# `run-protocol-docs`

Profile of `run.md` for one kind of work — the base role's criteria and process apply; this file only narrows the kit.

## When to take

A tooling card whose result is changed wording in named protocol markdown files (a role in `agents/`, a skill `SKILL.md`) and their copies in the protocol clone `.forma/protocol/` (branch `dev`), with no code and no scripts; closed by byte-equality of each pair, the engine check (`sync-engines --check`; a dormant engine is skipped), and a commit in the protocol clone (English message, no push).

Also a tooling card whose result is the public pair `.forma/protocol/README.md` + `README.ru.md` — the installation, update and removal matrices brought to the installer CLI `HELP` in `.forma/protocol/bin/forma.cjs` (interactive and non-interactive install, pinned version, offline tarball, git clone, Claude Code plugin, the DSH profile step; update by the same command, `--yes`, `--all`, refresh of the same version, update and remove phrases, `uninstall`, `extensions --check`, `verify-install`), one structure and one command set in both languages; closed by the card's gate `project/cards/<card>/check-readme-install.cjs` — `--selftest` and a bare run both green — plus `check-english-code.cjs`, no project traces (prohibition 16), and en/ru flag and marker parity; no commit, no tag, no branch switch.

- Also covers adding bilingual `core/manual/{ru,en}/03-protocol/MANIFESTO.md` (5 vectors), registering in `docs-audiences.json`, adding the compact 5-vector README block, and paired priority/config updates (`archivist-sync.cjs` Tier 1, `broker-sync.cjs` / `asset-describer.md` dynamic free models, `project/config/models.json` custom preset, `project/config/PROJECT.md`).

## Takes / does not take

- **Takes:** «add bilingual `core/manual/{ru,en}/03-protocol/MANIFESTO.md` (5 vectors) + `docs-audiences.json` + README 5-vector block, and update `archivist-sync.cjs` Tier 1 priority, Describer dynamic free-model routing (`broker-sync.cjs`/`asset-describer.md`), `project/config/models.json` custom preset, and `project/config/PROJECT.md`»; «in `kit.md` require choosing template or custom for a new extension file and logging the choice in History; same text in the protocol copy»; «switch `model`/`tier` in the frontmatter of named `agents/run/*.md` profiles (and their template copy), then rebuild the engine mirrors with `engine-switch.cjs rebuild`»; «in a skill, take template tooling from `template/`, delete the lines about the old layer list»; «bring install, update and removal in the public README pair to the CLI `HELP`: every flag in a command line exists in `HELP`, nothing invented, the same command set in en and ru, the quick-install, installation, update and contribution pins all naming the same version»; «write and run the card's gate `project/cards/<card>/check-readme-install.cjs` with `--selftest`, the bare run and `node --check`».
- **Does not take:** «draft prose with no repository files or commits» (→ `run-text`); «change `extensions.cjs` or `engine-to-protocol.cjs`, sort files» (→ `run-protocol-engine`); «edit a Node script» (→ `run-protocol-script`); «write wording into the site» (→ `run-site-php`); «release: version in `package.json`/`CHANGELOG`, tag, publish» (→ `run-protocol-release`); «installer code `bin/forma.cjs`, its generators and flags» (→ `run-protocol-install`); «the product README of VibeForma» (→ the product profile, outside the protocol). Role and skill markdown stay in this profile's subject.

## Boundary

Edit only the files the kit names, and only the passages the criterion names; no code, no scripts. Each project/protocol role or skill pair must end byte-identical (`cmp`); a mismatch is reported, not tolerated. Protocol files carry no project traces (prohibition 16).

On a role or skill markdown card: commit only in `.forma/protocol` on `dev` (check the branch first), English message with no Cyrillic (prohibition 18), never push; quote the last line of the engine check and each `cmp` result.

On the public README card: exactly the two protocol README files — `.forma/protocol/README.md` and `.forma/protocol/README.ru.md` — and the card folder (gate, evidence); no `package.json`, `CHANGELOG`, tag or commit — the release card carries the package, the protocol clone stays on `main` with a clean tree, the branch is not switched. Both languages carry the same flags and markers; every command line is checked against `HELP` (no `--force`, `-y`, `--silent` — they do not exist); a discrepancy the gate names is fixed in those same two files. Test output goes to the RAM disk (`FORMA_TEST_TMP`); the gate prints `GATE: GREEN` and `selftest: PASS`, and those lines are quoted as the fact.

A conflict reported by `engine-to-protocol.cjs` is a stop, return to `Kit`. A second identical diagnosis (prohibition 14) is a stop.
