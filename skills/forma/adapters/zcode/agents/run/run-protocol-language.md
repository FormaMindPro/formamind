---
name: run-protocol-language
description: Run — builds the engine language cross-cutting layer: the .forma/i18n/registers.json speech-mode map (epic code to speech mode, dictionary policy, report skeleton), the LANGUAGE.md human rule pair in manual/en and manual/ru, the human-register skill (Intent-only) delivered to every registry adapter (a dormant zone declares its delivery path without files), the register and skill-delivery check scripts, the Stop-hook bare-code warning, a visible PROJECT.md line; protocol copies in the clone (dev), commit without push
model: glm-5.3-flash
tier: standard
effort: low
tools: Read, Edit, Write, Grep, Glob, Bash(node .forma/board/checks/*), Bash(node .forma/verify/*), Bash(node .forma/board/check-ready.cjs *), Bash(node .forma/i18n/*), Bash(node .claude/scripts/sync-engines.cjs*), Bash(node .claude/scripts/engine-switch.cjs *), Bash(node .forma/protocol/scripts/engine-to-protocol.cjs *), Bash(node .forma/protocol/scripts/check-release.cjs *), Bash(node .forma/extensions/extensions.cjs *), Bash(node --test *), Bash(cmp *), Bash(git -C .forma/protocol add *), Bash(git -C .forma/protocol commit *), Bash(git -C .forma/protocol status*), Bash(git -C .forma/protocol diff *), Bash(git -C .forma/protocol branch*)
uses: skill-authoring, caveman
---

# `run-protocol-language`

Profile of `run.md` for one kind of work — the base role's criteria and process apply; this file only narrows the kit.

## When to take

A tooling card whose result is the language layer of the protocol: a machine-readable register under `.forma/i18n/` (speech modes keyed by epic code, a dictionary policy, a report skeleton), a human-readable rule pair `LANGUAGE.md` in `.forma/manual/en/03-protocol/` and `.forma/manual/ru/03-protocol/`, one skill delivered to every registry adapter (the skill is read by one named role only), two new check scripts (register validity; per-adapter delivery declaration), an adapter hook that warns on bare codes, and a visible line in the project config near the language row. Closed by the new checks' exit codes on real data, `sync-engines --check`, `check-release --traces`, and a commit in the protocol clone (English message, no push).

## Takes / does not take

- **Takes:** «create `.forma/i18n/registers.json` mapping each epic code to a speech mode, a dictionary policy and a report skeleton; a check script exits 1 on an epic code without a mode or a key without a human name»; «deliver one skill to every registry adapter, including dormant ones — a dormant zone without an installed folder declares its delivery path in the registry instead of receiving files; the delivery check fails an adapter with no declared delivery or a reading role other than the named one»; «the rule pair `LANGUAGE.md` in `manual/en/03-protocol/` and `manual/ru/03-protocol/`, the ru copy matching the en original in structure»; «a Stop-hook warning in the adapter zones that marks bare codes»; «a visible config line next to the language row».
- **Does not take:** «a rule inside the `sync-engines --check` machinery, `engines.cjs` contract fields, usage parsing» (→ `run-protocol-core`); «reword existing role or skill markdown only, no new files or scripts» (→ `run-protocol-docs`); «move adapter folders onto the engine contract (`packageManifest`, `spendTag`, `writeZones`, per-engine adapter tests)» (→ `run-protocol-adapters`); «extend a graph builder in `.claude/scripts/`» (→ `run-protocol-script`); «read-only inventory of engine zones» (→ `run-engine-inventory`).

## Boundary

Edit only the files the kit names; the set of registry adapters comes from the engines registry, the kit names it — a non-registry adapter is out of scope, an uninstalled dormant zone gets a declared delivery, never created files. Executable code is ASCII English (prohibition 19); localized strings go through the i18n dictionary. Skill text follows `skill-authoring`; the skill names exactly one reading role. Every changed project file with a copy in `.forma/protocol` ends byte-identical (`cmp`) or is synced by the kit's exact `engine-to-protocol.cjs` command (list first, then `--add`/`--apply` only for the named file); a conflict reported there is a stop, return to `Kit`. No project traces in protocol files (prohibition 16). New checks state what they print and their exit codes before issue. Verify by facts: run each gate and quote its exit code, quote the last line of `sync-engines --check` and `check-release --traces`. Commit only in `.forma/protocol` on `dev` (check the branch first), English message with no Cyrillic (prohibition 18), never push, never amend published history. A second identical diagnosis (prohibition 14) is a stop.
