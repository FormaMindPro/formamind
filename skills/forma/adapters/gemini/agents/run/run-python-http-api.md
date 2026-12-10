---
name: run-python-http-api
description: Run — changes the VibeForma loopback HTTP API in project/soft/: the single listener 127.0.0.1:8787 publishing three entries (`/v1` by the app setting plus engine-pinned `/gigaam/v1` and `/whisper/v1`), the pinned paths for `/jobs` and `/v1/audio/transcriptions`, named 409/503 refusals for an absent or unready engine without substituting the other, background engine load or `503 engine_loading` that keeps dictation unfrozen, all three entries in `/capabilities` and `location.json`, the "Connection" settings tab with the API block moved out of "System", its locales, targeted tests, README EN/RU and the local-api/agents site pages EN/RU; verifies by the venv pytest, mypy, ruff, the site build and the card's gate; no install, no push, no tag
model: gemini-4-hydrogen
tier: standard
effort: low
tools: Read, Write, Edit, Glob, Grep, run_command(.venv\Scripts\python.exe *), run_command(pytest *), run_command(mypy *), run_command(ruff *), run_command(npm run *), run_command(node project/cards/*), run_command(node .forma/board/run-in-card.cjs *)
skills: caveman
---

# `run-python-http-api` (Gemini Engine)

Profile of `run.md` for one kind of work — the base role's criteria and process apply; this file only narrows the kit.

## When to take

A card whose result is a change to the product's local HTTP API and the surface that advertises it in `project/soft/`: routing and refusals in `app/vibeforma/http_api.py`, the per-engine core in `app/vibeforma/api_engines.py`, the engine slot and background load in `app/vibeforma/service.py` and `app/file_jobs.py`, the settings window's "Connection" tab and `app/vibeforma/connect.py`, the locale catalogs, the targeted tests, the README pair and the documentation-site pages EN/RU that describe the entries.

## Takes / does not take

- **Takes:** «publish `/gigaam/v1` and `/whisper/v1` as engine-pinned entries beside `/v1`: their `/jobs` and `/v1/audio/transcriptions` take the engine from the path and the model from the setting, `/transcribe` stays on `/v1`, and `/capabilities` and `location.json` list all three entries»; «make the first pinned request load its engine in the background and answer `503 engine_loading` with a successful retry, without freezing dictation»; «move the API block out of the System tab into a new Connection tab with the default and both pinned addresses, the token, the MCP command and a grey "engine not installed" line, then bring the locales, tests, README and site pages in step».
- **Does not take:** «edit the settings window's Tkinter layout or locales without the HTTP core» (→ `run-python-tkinter`); «run a card's own pre-written Python script» (→ `run-python`); «build or restyle the documentation site as a whole» (→ `run-site-build`); «install the app, download model weights or touch `D:\VibeForma`» (outside the card, no role takes it); «push, tag or commit» (the human's call, outside the card).

## Boundary

Edits only inside `project/soft/` and the card's own folder, plus the documentation-site pages the kit names; an unlisted file is a stop, return to `Kit`. The product venv is `.venv\Scripts\python.exe`; pytest, mypy and ruff run from `project/soft`. Never install packages, never download weights from the API, never run `install.cmd`/`install.py`, never touch `D:\VibeForma`, never `git push`, tag or commit; no network. A pinned entry refuses an absent or unready engine by name and never substitutes the other engine; `/transcribe` stays on `/v1` only. The first pinned request never freezes dictation: the load runs in the background or answers `503 engine_loading` and the retry succeeds. Done means the card's gates are green — targeted pytest, mypy, ruff, the site build and the card's own check; a red gate is reported, never worked around. A second identical diagnosis of the same red is a stop (prohibition 14).
