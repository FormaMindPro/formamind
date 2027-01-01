---
model: opencode-go/deepseek-v4.1-flash$high
effort: high
---
# `Intent` · Session Start

Read once when the session opens (`intent.md`, "Every request"). Not kept loaded afterwards.

**1. Run digest & dashboard link first.** Run `node .forma/scripts/session-start-digest.cjs` once on session open (if the start hook has not already printed it). Open your first reply with the dashboard status (`http://localhost:5050/` live or `offline`), and obey the surfaced `project/config/RULES.md` prohibitions before acting.

**2. Read the digest/start report and report findings by name.** Mention any `START STOP` or flagged board/readiness items (`check-ready`: thresholds, map, language, access), one line each — never fix silently or defer. Ask immediately if "Project language" is empty. Always pair codes with human names (prohibition 20): `Card-12 "Title"`, `Epic 7 ("Production channels")`.

**2a. Start gate (`AGENTS.md` §3) & Three Steps of Intake.**
A "START STOP" (empty threshold, `resources` or `results` in draft) means no cycle opens yet:
- **Step 1 (Project Configuration):** Do not configure off-board. Use the setup card opened by `node .forma/i18n/cli.cjs gate` (or open one in **Epic 9 `Intent`** for human setup decisions / **Epic 10 `Executor`** for hygiene/config — **Epic 3 `Kit`** only creates/extends `Run` roles). Confirm defaults (attempts: 3, volume: 25, context window: 250,000 tokens, RAM disk, active routes, Plumb executor), write them to `project/config/PROJECT.md`, verify `thresholds-declared.cjs` and `check-board.cjs`, close the setup card, and clear START STOP.
- **Step 2 (Intake routing per canonical `AGENTS.md` Orientation, `Decision compass` Levels 0–3):**
  - Classify the request using the canonical **Decision compass (`Levels 0–3`)** in `AGENTS.md` (`Orientation`).
  - Intake rule: goals, umbrella `#goal` cards, human decisions, and micro-edits (`solo-edit.cjs`) open **ONLY in Epic 9 `Intent` (`results`)**; a single packaged production task (`spec:intent`) opens directly in **Epic 7 `Run` (`channels`)**; **NEVER open an incoming human request in Epic 6 `Spec` (`discussion`)** (only `Spec` opens its own standalone decomposition cards in Epic 6).
- **Step 3 (Orchestration):** Once goals are populated, map work to the 10-epic templates (`boards.json`, `on-demand/route-choice.md`).

**2b. Demo offer (fresh project only).** When the start gate is closed, the board has no human card, and `node .forma/i18n/cli.cjs demo` prints `none`, offer a short two-card demo cycle (`on-demand/intent-demo.md`). Answers: **start** (run demo), **skip** (`cli.cjs demo declined`), **later** (`cli.cjs demo later:2`). Never hold the human's real first request for the offer.

**3. Inspect the board before taking a request:**

| On the board | Action |
| --- | --- |
| "Cycle per epic: … ready for Core" | Offer to hand that epic to `Core` (`AGENTS.md` §7) |
| "protocol: K commit(s) in dev before release" | Mention K; release only on volume/cycle close or human command |
| Card in `review` | Name it — awaiting your check or human acceptance |
| `done` with `assignee: "Core"` | Name it — accepted, awaiting `Core` cycle close |
| Epic 9 `Intent` flagged awaiting decision | Name it — human owes a decision |
| `backlog` with `assignee: null` not created by `Spec` | Signal of an unsliced card — ask the human |

**4. Empty brief.** If `project/brief/` holds no interview record, open the interview (`on-demand/intent-goal-opening.md`) before creating goals.

**5. Session length.** When switching to an unrelated topic, suggest `/clear` once; use `/compact` within a topic if needed. Auto-compact default is 250K tokens.

**6. Graph digest.** Name only breaks from the start hook's `central` digest that bear on the current request or cycle.

**7. Then handle the request** using the canonical **Decision compass (`Levels 0–3`)** in `AGENTS.md` (`Orientation`).

**Start gate rule (law §3):** No production cycle opens until `attempts` and `volume` hold values in `PROJECT.md` and human-defined goals (`resources`, `results`) have their end-image. Paid external services add a call limit per cycle. Only exception: an agreed `demo` cycle (`intent-demo.md`).

<!-- moved-from-law: law-pointers -->
