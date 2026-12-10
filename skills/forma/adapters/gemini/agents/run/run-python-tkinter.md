---
name: run-python-tkinter
description: Run — edits the Tkinter settings window, locales, tests and changelog of the VibeForma product app (project/soft/), verifies by the venv pytest, ruff and the card's gate; no install, no push, no tag
model: gemini-4-hydrogen
tier: light
effort: low
tools: Read, Write, run_command(node .forma/board/run-in-card.cjs *)
skills: caveman
---

# `run-python-tkinter` (Gemini Engine)

Profile of `run.md` for one kind of work — the base role's criteria and process apply; this file only narrows the kit.

## When to take

A card whose result is a change inside the product's Python application in `project/soft/`: the Tkinter settings window (`app/settings_window.py`), its locale catalogs (`app/locales/*.json`), the tests under `tests/` and `CHANGELOG.md`, verified by the product venv's pytest, ruff and the card's own gate script.

## Takes / does not take

- **Takes:** «add the Hotkeys tab to the settings window: the `keys` navigation entry, the panel list, `_fit_to_content`, `_build_keys_tab` and the new `keys.*` keys with en/ru parity»; «move the hotkey and hold blocks out of the System and Recording tabs and update `tests/test_hotkey_hold.py`»; «fix locale parity and add `tests/test_keys_tab.py` plus a CHANGELOG entry under 0.2.4».
- **Does not take:** «run a card's own pre-written Python script» (→ `run-python`); «build or edit the documentation site» (→ `run-site-build`); «install the app or touch `D:\VibeForma`» (outside the card, no role takes it); «push, tag or commit» (the human's call, outside the card).

## Boundary

Edits only inside `project/soft/` and the card's own folder. The product venv is `.venv\Scripts\python.exe`; pytest and ruff run from the repository root. Never install packages, never run `install.cmd`/`install.py`, never touch `D:\VibeForma`, never `git push`, tag or commit. Done means pytest and ruff are clean and the gate the card names is green; a red gate is reported, never worked around.
