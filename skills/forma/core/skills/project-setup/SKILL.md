---
name: project-setup
description: Initial setup wizard for a new project in the Forma protocol. Guides step-by-step mandatory opening and closing of setup card on the board, configuration of virtual RAM disk, project thresholds (volume=25, attempts=3), route settings (enabled routes, route-0 threshold, over-2 model and limit, over-4 batch, dispatcher), the Claude Code auto-compact window (250000 or off), Plumb calibration and models (the external executor from project/config/PROJECT.md or the engine zone's builtin fallback, calibration thresholds, and .env key), language localization (ru, en, or package generation), and the market & promotion interview (market-interview, with explicit opt-out for purely internal/technical projects). Invoke when starting the protocol in a new project, when "STOP START" appears in the session start report, or upon project configuration requests.
---

# project-setup — initial project setup wizard

A core Forma protocol skill. Guides `Intent` through the first-run procedure in a fresh project, fills mandatory configuration fields in `project/config/PROJECT.md`, and clears the start gate (`AGENTS.md` §3).

Without clearing the start gate, no production cycles can open: all work remains in `backlog` until configuration is complete.

---

## When to invoke

- First launch of an agent session in a fresh project (after `forma init`).
- Session start hook report indicates **"STOP START"** (`check-ready`).
- Missing thresholds (`attempts`, `volume`) or Plumb settings in `project/config/PROJECT.md`.
- User explicitly requests "setup project", "configure project", or "initial setup".

---

## 8 Setup Steps

```
0. Open setup card ➔ 1. RAM disk (vdisk-setup) ➔ 2. Thresholds (25 / 3) ➔ 3. Routes (route table) ➔ 4. Plumb (role fit / model) ➔ 5. Localization (i18n) ➔ 6. Market interview (market-interview) ➔ 7. Close setup card & Clear STOP START
```

### Step 0. Open setup task card on the board

Before making any changes to `project/config/PROJECT.md` or settings files, `Intent` MUST open a task card on the board in Epic "3. Project protocol" (`goal-protocol`, `route-0`):
```bash
node .forma/board/new-card.cjs --kind protocol --title "Initial project configuration, thresholds and routes" --goal goal-protocol --type tooling --delivers "Configure mandatory thresholds and routes in PROJECT.md" --criterion "check: node .forma/board/checks/thresholds-declared.cjs --project; gate is green" --budget 3 --next "human" --route 0 --why ready --stage card
```
In a fresh project, this creates the first card (`card-NNN`). In projects with existing cards, the next sequential card number is allocated. Localize `--title` and `--delivers` to the project language as appropriate.

The setup card may already exist: the start gate (`AGENTS.md` §3) opens it by itself — `node .forma/i18n/cli.cjs gate` creates the setup card in an unconfigured project at session start. Do not duplicate it: find the open setup card (its readiness criterion names `thresholds-declared.cjs`), verify its fields against this step and continue with it.

Record human approval in card `## History` and transition to execution:
```bash
node .forma/board/card-move.cjs <card> --to run --note "human approved project configuration setup"
```
No configuration edits occur off-board or empty-handed without this card.

### Step 1. Virtual RAM disk

Invoke [`vdisk-setup`](../vdisk-setup/SKILL.md).
1. Check status: `node ../vdisk-setup/scripts/check-vdisk.cjs --status`
2. If unmounted, propose setup to the user:
   - Explain advantages: **2–8x faster** filesystem and test I/O (up to 7.5x in protocol tests), zero NAND flash wear and host disk clutter.
   - Provide choice: mount disk (`powershell -ExecutionPolicy Bypass -File ../vdisk-setup/scripts/setup-ramdisk.ps1`) or continue in graceful degradation mode (`os.tmpdir()`).
3. Configuring the RAM disk at this step ensures subsequent tests, page builds, and artifact generation operate directly in memory.

### Step 2. Protocol thresholds

Record the two fundamental protocol thresholds in `project/config/PROJECT.md` under section `## Thresholds` (`<!-- k:thresholds -->`):

| Threshold | Value | Meaning |
|---|---|---|
| Task attempt budget <!-- k:attempts --> | **3** | Maximum execution attempts by node `Run` before returning for re-slicing |
| Cycle volume cap, cards (per epic) <!-- k:volume --> | **25** | Standard card cap per production cycle of an epic before submission to `Core` |

> [!NOTE]
> Token spend and elapsed time are statistics, not thresholds. They are recorded by fact in card history and are never capped or set in advance (`AGENTS.md` §3). No spending limit in dollars is ever set.

**Auto-compact window for Claude Code** (when the project runs Claude Code). Ask the user: the token window after which Claude Code compacts the conversation in this project — recommended **250000**, or `off` (Claude Code's own default). The user fills in the value — never write it silently:
- write `CLAUDE_CODE_AUTO_COMPACT_WINDOW` into the `env` of `.claude/settings.json` (the hooks wiring in the same file stays intact);
- a value of the human's own — environment variable, `~/.claude/settings.json`, `settings.local.json`, or an edited project value — is **never** overwritten: report it and keep it;
- the installer's `--compact <n>|off` writes the same key explicitly, without the wizard.

### Step 3. Routes

Fill the route settings with the user in `project/config/PROJECT.md` under `## Routes` (`<!-- k:routes -->`). Ask each question with its recommended starting value; **the user fills in the values** — never write them into `PROJECT.md` silently:

| Question | Recommended starting value |
|---|---|
| Enabled routes | all `route-0`…`route-8` and overlays `over-1`…`over-4` enabled |
| `route-0` small-task threshold | work smaller than its own card: up to 3 edits in up to 3 files, mechanical, without interpretation |
| `over-2` (external cheap model) | enabled — mechanical "was → becomes" edits through `external-model-bridge.cjs`; the external executor's address comes from `project/config/PROJECT.md` (`k:routes.over2`), cycle call limit **100** |
| `over-4` (batch acceptance) | enabled — batch up to **10** cards, one acceptance per batch |
| Dispatcher | `Intent` (Workflow not connected; no threshold for switching to Workflow) |

> [!NOTE]
> Route codes and the choice rule — `route-choice.md`, costs and movement names — `.forma/manual/en/03-protocol/ROUTES.md` §3–§6. Route settings are project configuration, not thresholds of the law (`AGENTS.md` §3): every value is the project's own choice, the table only proposes a start.

### Step 4. Plumb calibration and role fit

Configure Plumb in `project/config/PROJECT.md` under `## Routes` (`<!-- k:routes -->`):
1. **Calibration thresholds:**
   - `leadThreshold: 0.65` — minimum confidence for primary role fit.
   - `gapThreshold: 0.15` — minimum margin between top role and second candidate.
2. **Model and provider:**
   - Recommended external executor: its address lives in `project/config/PROJECT.md` (`k:routes.plumb_model`).
   - Built-in fallback: the engine zone's weakest and cheapest executor; its address is a project value too, never baked into the skill.
3. **Credentials check:**
   - Verify OpenRouter API key presence in `.env` (`OPENROUTER_API_KEY`).
   - If absent and external Plumb is chosen, prompt user to supply key.

### Step 4b. Active harness model preset (5 nodes + 5 helpers)

Select the active model preset for the current harness in `project/config/models.json` (`harness_presets.<activeEngine>.active_preset`) and verify the active engine marker in `.forma/living/active-engine.json` (`node .forma/scripts/active-engine.cjs --get`).

Present the 4 preset choices to the user (never pick silently):
1. `default` - baseline balanced preset for the active harness (5 nodes: Intent, Spec, Kit, Run, Core + 5 helpers: Plumb, Broker, Archivist, Describer, Executor).
2. `tier2` - secondary preset (e.g. faster or economy tier depending on harness).
3. `tier3` - tertiary / external API preset.
4. `custom` - explicit per-node and per-helper model mapping chosen by the user.

Note: a card-level `## Kit -> - Model:` override (non-empty and non-`inherit`) takes Priority 1 over the active preset (Priority 2).

### Step 5. Language localization

Verify `<!-- k:language -->` in `project/config/PROJECT.md`:
- `Russian` for Russian (`ru`).
- `English` for English (`en`).
- For unbundled languages (e.g. `de`, `fr`), verify `.forma/translation-pending.json` schedule.

### Step 6. Market & Promotion Interview (`market-interview`)

Invoke [`market-interview`](../market-interview/SKILL.md) as the standard second interview for product projects (paired with the product interview):
1. Run the five structured rounds via [`forma-grill-with-ui`](../forma-grill-with-ui/SKILL.md) (**Market interview** preset) or terminal `grilling`: audience & dominant stake, territory & listening channels, offer & proof before commitment, content & distribution formats, and feedback loop back to product.
2. Record the resulting brief in `project/ops/MARKET.md`, create initial market/promotion goal(s) in `project/goals/`, and optionally hand off `market.scan_requested` to Epic 4 `Describer`.
3. **Explicit opt-out (purely internal / technical / infrastructure projects):** if the project has no external audience or market offer, the human may explicitly skip this step. Never omit it silently — write `project/ops/MARKET.md` with `status: skipped` and a one-line reason.

### Step 7. Verify and close setup card, clear STOP START gate

1. Verify thresholds and configuration integrity:
   ```bash
   node .forma/board/checks/thresholds-declared.cjs --project
   node .forma/board/check-board.cjs
   ```
2. Confirm green gate across all checks.
3. Record results in the card and move it to `done` (`close`):
   ```bash
   node .forma/board/card-move.cjs <card> --to close --note "project configuration complete: thresholds, routes and Plumb recorded, gates green"
   ```
4. Inform the user that project initialization is complete and production cycles may begin. Only after this setup card is closed may `Intent` proceed to intake of applied user requests.
