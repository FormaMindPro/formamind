---
name: run-protocol-docs
description: Run — text-only edit of protocol markdown: role and skill files with their byte-identical protocol-clone copies, and the public README pair (README.md + README.ru.md) aligned with the installer CLI HELP — install, update and removal matrices, one command set in both languages; closed by the card gate check-readme-install.cjs with --selftest, check-english-code and the engine check; a protocol-clone commit on dev for role/skill work, no commit at all for the README
model: opencode-go/deepseek-v4.1-flash$high
effort: high
tier: light
tools: Read, Edit, Write, Grep, Glob, Bash(node .claude/scripts/sync-engines.cjs*), Bash(node .forma/protocol/scripts/engine-to-protocol.cjs*), Bash(git diff *), Bash(git status *), Bash(git -C .forma/protocol add *), Bash(git -C .forma/protocol commit *), Bash(git -C .forma/protocol status*), Bash(git -C .forma/protocol diff *), Bash(git -C .forma/protocol branch*), Bash(cmp *), Bash(node .claude/scripts/engine-switch.cjs rebuild*), Bash(node .claude/scripts/engine-switch.cjs status*), Bash(node project/cards/*/check-readme*.cjs*), Bash(node --check *), Bash(node .forma/protocol/bin/forma.cjs --help*), Bash(node .forma/protocol/bin/forma.cjs --version*), Bash(node .forma/protocol/skills/forma/core/board/checks/check-english-code.cjs*)
uses: caveman
---

# `run-protocol-docs`

Profile of `run.md` for one kind of work — the base role's criteria and process apply; this file only narrows the kit.

## When to take

A tooling card whose result is changed wording in named protocol markdown files (a role in `agents/`, a skill `SKILL.md`) and their copies in the protocol clone `.forma/protocol/` (branch `dev`), with no code and no scripts; closed by byte-equality of each pair, the engine check (`sync-engines --check`; a dormant engine is skipped), and a commit in the protocol clone (English message, no push).

Also a tooling card whose result is the public pair `.forma/protocol/README.md` + `README.ru.md` — the installation, update and removal matrices brought to the installer CLI `HELP` in `.forma/protocol/bin/forma.cjs` (interactive and non-interactive install, pinned version, offline tarball, git clone, Claude Code plugin, the DSH profile step; update by the same command, `--yes`, `--all`, refresh of the same version, update and remove phrases, `uninstall`, `extensions --check`, `verify-install`), one structure and one command set in both languages; closed by the card's gate `project/cards/<card>/check-readme-install.cjs` — `--selftest` and a bare run both green — plus `check-english-code.cjs`, no project traces (prohibition 16), and en/ru flag and marker parity; no commit, no tag, no branch switch.

## Takes / does not take

- **Takes:** «in `kit.md` require choosing template or custom for a new extension file and logging the choice in History; same text in the protocol copy»; «switch `model`/`tier` in the frontmatter of named `agents/run/*.md` profiles (and their template copy), then rebuild the engine mirrors with `engine-switch.cjs rebuild`»; «in a skill, take template tooling from `template/`, delete the lines about the old layer list»; «bring install, update and removal in the public README pair to the CLI `HELP`: every flag in a command line exists in `HELP`, nothing invented, the same command set in en and ru, the quick-install, installation, update and contribution pins all naming the same version»; «write and run the card's gate `project/cards/<card>/check-readme-install.cjs` with `--selftest`, the bare run and `node --check`».
- **Does not take:** «draft prose with no repository files or commits» (→ `run-text`); «change `extensions.cjs` or `engine-to-protocol.cjs`, sort files» (→ `run-protocol-engine`); «edit a Node script» (→ `run-protocol-script`); «write wording into the site» (→ `run-site-php`); «release: version in `package.json`/`CHANGELOG`, tag, publish» (→ `run-protocol-release`); «installer code `bin/forma.cjs`, its generators and flags» (→ `run-protocol-install`); «the product README of VibeForma» (→ the product profile, outside the protocol). Role and skill markdown stay in this profile's subject.

## Boundary

Edit only the files the kit names, and only the passages the criterion names; no code, no scripts. Each project/protocol role or skill pair must end byte-identical (`cmp`); a mismatch is reported, not tolerated. Protocol files carry no project traces (prohibition 16).

On a role or skill markdown card: commit only in `.forma/protocol` on `dev` (check the branch first), English message with no Cyrillic (prohibition 18), never push; quote the last line of the engine check and each `cmp` result.

On the public README card: exactly the two protocol README files — `.forma/protocol/README.md` and `.forma/protocol/README.ru.md` — and the card folder (gate, evidence); no `package.json`, `CHANGELOG`, tag or commit — the release card carries the package, the protocol clone stays on `main` with a clean tree, the branch is not switched. Both languages carry the same flags and markers; every command line is checked against `HELP` (no `--force`, `-y`, `--silent` — they do not exist); a discrepancy the gate names is fixed in those same two files. Test output goes to the RAM disk (`FORMA_TEST_TMP`); the gate prints `GATE: GREEN` and `selftest: PASS`, and those lines are quoted as the fact.

A conflict reported by `engine-to-protocol.cjs` is a stop, return to `Kit`. A second identical diagnosis (prohibition 14) is a stop.
