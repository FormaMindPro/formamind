---
name: forma-grill-with-ui
description: "The grilling interview on a local browser page instead of the terminal: all questions with their recommendations at once, answers in any order, a discussion per each, one \"Send to Agent\" button. Start - \"forma grill with ui\" or /forma-grill-with-ui <topic>; resume - /forma-grill-with-ui resume."
---

# grill-with-ui

A fork of `grill-with-ui` (jasonku09) for the "Forma" protocol (`UPSTREAM-README.md`).

`$SKILL` means this skill directory. Everything is plain Node with no install step: `node $SKILL/server.mjs <command>`.

## Files in this skill

- `server.mjs` — HTTP/SSE server, atomic `patch`, `wait`, `pending`, voice status proxy.
- `page.html` — standalone browser UI already served by `server.mjs` (`GET /`).
- `watch.mjs` — background watcher script for persistent-watcher harnesses.
- `visual-brief.md` — guidance for `visual.html` prototypes and diagrams.
- `locales/{en,ru}.json` — UI strings.
- `references/procedure.md` — **read before running a grill**: voice input, listening/wait modes, `patch` rules, Start, Resume, Handling a send, Interview method, Visualize, Finish, Wait mode.
- `references/state-schema.md` — full `state.json` and `events.jsonl` JSONC schema.

## Core state contract

Two files carry a grill. `state.json` is **yours alone** (questions, recommendations, thread replies, statuses, agent status). `events.jsonl` is **the page's alone** (one line per Send). Nobody writes the other's file. `visual.html` is optional and yours (`references/procedure.md`, "Visualize").

**Always modify `state.json` via `patch`, never full-file writes:**

```sh
node $SKILL/server.mjs patch --session <session> --file <patch.json>
# or heredoc: node $SKILL/server.mjs patch --session <session> <<'GRILL_PATCH'
```

- `null` deletes a key; `agent`/`visual` merge one level; `questions` merge by case-sensitive `id`; `thread` and `visual.queued` append; `terms` merge by `term`; other top-level keys replace whole.
- Omit timestamps — the server stamps `agent.since`, message `at`, `explore.at`, `visual.at`, `drawing.since`, `finished.at` (only copy `at` from a user send line).

## Listening mode (choose from real tools, not model name)

- **Persistent background watcher:** publish update and end the turn; the next event wakes you.
- **Wait mode (no persistent watcher):** keep the turn active and return to foreground `wait` after opening the page, every send, and every draw completion/failure. A timeout means wait again, not end the interview.

## Quick workflow

1. Read `references/procedure.md` (Start / Resume / Handling a send / Finish) before dispatching the first round.
2. Create or resume session via `node $SKILL/server.mjs start|serve ...` (see `references/procedure.md`).
3. Drain `pending` on resume; patch `state.json` incrementally on each send; never echo the full state back into chat.
4. Voice input auto-discovers `%LOCALAPPDATA%\VibeForma\location.json` (`GET /voice/status`); server keeps the token off the page.
5. On Finish, write final doc/visual, patch `finished`, and report completion.

## Interview presets

- **Product interview** (default): what we build — end-image, architecture, constraints, and acceptance criteria.
- **Market interview** ([`market-interview`](../market-interview/SKILL.md)): who we build for — five barriers ([`acceptance-market`](../acceptance-market/SKILL.md)), territory and listening channels, offer and proof before commitment, content formats, and feedback loop back to product → `project/ops/MARKET.md`.

## Reference

- Operational procedure: `$SKILL/references/procedure.md`
- State and event schema: `$SKILL/references/state-schema.md`
- UI asset: `$SKILL/page.html` (served directly by `server.mjs:463`)
