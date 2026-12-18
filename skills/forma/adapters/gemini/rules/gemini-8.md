@AGENTS.md

# 8. Engine architecture in Antigravity

The protocol itself is `AGENTS.md`, imported by the line above — sections 1–7, identical in every environment. This file adds only what is true of Antigravity and of no other engine. Nothing here overrides a rule above; it says where that rule's machinery lives according to the nine contracts of `ENGINE-CONTRACT.md`.

* **Root rules (Contract 1: constructive):** `AGENTS.md` (the import above). This file carries no copy of them — one source, never two. Editing the protocol means editing `AGENTS.md`; editing this file means changing something about Antigravity alone. Parity is verified via `node .claude/scripts/sync-engines.cjs --check`.
* **Zone of edits:** role files under `.agents/plugins/forma/agents/` are verified against the canonical specification; no other engine edits this zone by hand.
* **MCP configuration:** `.agents/mcp_config.json` and `.agents/plugins/forma/mcp_config.json`.
* **Plugin and node roles:** `.agents/plugins/forma/` (manifest `plugin.json` and agent prompts in `agents/`, including the "on-demand" layer `agents/on-demand/`) — this is the "role directory" that sections 1–7 refer to by bare filename (`kit.md`, `spec.md`, `intent-goal-opening.md` and so on). **Run's own catalog:** `.agents/plugins/forma/agents/run/*.md` — one profile per `Run` subject (`run-site-build`, `run-dsh-plugin`, `run-image`, `run-image-series`, `run-text`, `run-mechanical`, `run-script`, `run-python`, `run-vector`, `run-visual-check`, `run-schema-markup`); a profile of one product lives in the project's own catalog and is listed in `PROJECT.md`; `run.md` stays the base template, not a role.
* **Skills:** the core canon `.forma/skills/` — laid by the installer's core step.

### Execution Modes in Antigravity (Contract 2: constructive)

Antigravity operates in two distinct session modes depending on platform startup profile:

1. **Mode 2: Multi-Agent / Teamwork (`invoke_subagent` and `define_subagent` available)**
   * **Auto-Bootstrap routine:** The specialized node roles (`Spec`, `Kit`, `Run`, `Core`) are not pre-registered in the environment's default subagent list (which initially contains only `self` and `research`). When starting a cycle, `Intent` registers them on demand by calling `define_subagent` using the system prompts from `.agents/plugins/forma/agents/<node>.md`:
     - `Spec`: `model: gemini-4-hydrogen`, write tools enabled;
     - `Kit`: `model: gemini-4-hydrogen`, write tools enabled;
     - `Run`: `model: gemini-4-hydrogen`, write tools enabled (base template in `agents/run.md`, specific task profiles registered on demand from `agents/run/*.md` per the wave matrix);
     - `Core`: `model: gemini-4-hydrogen`, read tools + sanctioned `core-close-cycle.cjs` / `tally.cjs` / `core-trend.cjs`, delegating live full-suite test execution to the `verifier` helper (`verifier.md`, `Model: "flash"`, temp output on RAM disk, workspace writes blocked by `guard-write-boundaries.cjs`);
     - `plumb`: `model: gemini-4-hydrogen`, read-only tools, no project context, returns JSON only;
     - `extractor`: `model: gemini-flash-lite`, read/write tools (`Read, Glob, Grep, Write`), no project context — reads `.forma/living/core-precheck-<epic>.json` and builds the `core-dossier` for `Core` (while knowledge graphs are built deterministically by `build-kit-graphs.cjs` without a model);
     - `asset-describer`: `model: gemini-flash-lite`, read-only tools, no project context, returns JSON only;
     - `broker`: `model: gemini-flash-lite`, read + bash tools, no project context, returns JSON only (resource inventory, availability and latency, connecting a missing resource, price versus value — `Spec`/`Kit`'s helper);
     - `verifier`: `model: flash`, read + bash tools, no project context, returns strict JSON only (read-only-on-workspace test and gate executor helper for `Core` and `Intent`; temp output on RAM disk, workspace writes blocked by `guard-write-boundaries.cjs`).
   * **Execution & Default Routing:** By default in Mode 2, `Intent` delegates all tasks along the route to isolated subagents via `invoke_subagent`. Independent tasks run in parallel waves to prevent main session stall. Prohibitions 1 (independent confirmation) and 7 (clean context) are physically guaranteed.
   * **Parallel Worktree Isolation:** When parallel agents execute separate cards, each runs in an isolated git worktree on its own branch off `dev`. Commits stage only explicit card paths (`forma-commit --card <number>`). The board (`.devtool/features/`), `JOURNAL.md` and spend ledgers remain unified in the primary working tree (`--root`). Merging into `dev` is serialized.
   * **Single-Session Override («Действуй сам»):** When the human explicitly commands «Действуй сам», «делай в сессии», or directly approves short-route execution (`route-1` / `route-4`), `Intent` is authorized to carry out the task directly within the main session context without subagent dispatch.

2. **Mode 1: Single-Agent Session / Fallback (`invoke_subagent` absent in toolbox)**
   * In a standard quick chat session where subagent tools are missing, physical context isolation between nodes is unavailable.
   * **Gated by construction:** `node .forma/board/new-card.cjs` reads `.agents/.state/capabilities.json` and actively refuses to create production cards when `isolation.available === false`. The loop cannot start in degraded mode without an explicit override. The way out is enabling Teamwork mode (`/teamwork-preview` or `/boost`).

### Continuation of the same `Run` (Contract 4: constructive)

In Mode 2, Antigravity provides a native mechanism to continue a subagent:
* **Mechanism:** `send_message`, addressed to the live call's conversation ID (`Recipient: <conversationId>`). `Kit` sends the written correction there instead of invoking a new subagent.
* **How to verify the call is alive:** call `manage_subagents(Action: 'list')`. If the recorded `conversationId` is present with an active/receptive state (`idle`, `running`, `waiting_for_input`, `waiting_for_message`), the call is alive.
* **Hard gates (flips to B):** two conditions force variant B (reassemble, new subagent via `invoke_subagent`):
  1. No `conversationId` was recorded for that attempt in `.agents/.ledger/calls.jsonl`;
  2. The target is absent from `manage_subagents` list or reported in a terminal/error state (`errored`, `canceling`).
  Either gate means `send_message` has nothing to address; continuation is never retried as A.
* **Constraint:** the correction travels as plain text boundary ("align left, shadow mandatory"); nothing else about the subagent (tools, model, role prompt) changes underneath it — any change there is a kit change and forces B.
* **Mode 1 fallback:** in a single-agent session where subagent tools are absent, separate call IDs do not exist; continuation by call ID is unavailable, and only variant B (or degraded single-context continuation under §2) is permitted.

### The Plumb (Contract 8: constructive)

* **Local executor:** subagent on the small model (`.agents/plugins/forma/agents/plumb.md`: `gemini-4-hydrogen`, read-only tools, no project context, returns JSON only) — one profile name in every zone, the zone's model lives in its frontmatter.
* **Who calls it:** if `Spec` runs in an isolated subagent without subagent-invocation capability, the main session (`Intent`) runs the Plumb for `Spec`: `Spec` returns the sliced cards, the main session cleans the task using the shared script (`node .forma/scripts/plumb-scrub.cjs <card>`), invokes the executor, and hands the reading back to `Spec` to decide and record. In Mode 1 (single-agent session), `Intent`/`Spec` runs the cleanup script and executes the reading directly.
* **Scrubbing:** fail-closed via `node .forma/scripts/plumb-scrub.cjs <card>`. Do not copy the script. On refusal or secret-like residue, the call is blocked from any external model and falls back to the in-family built-in executor (or stops to the human if unscrubbable secrets remain).
* **Fallback:** on any error, missing API key for an external executor, or scrubbing refusal, execution falls back immediately to the local executor (`plumb`). The fallback reason is recorded in the card's `## History`.
* **External executor:** configured in `PROJECT.md`, «Маршруты», called over HTTPS with key from `.env` using scrubbed output only; the external executor adds its own unit count before the dash in spend accounting. **Selector:** read `plumb: local | jev` from `PROJECT.md`; `local` resolves to the local executor `plumb` (`gemini-4-hydrogen`). For `jev` execution is handled via `node .forma/plumb/plumb-run.cjs <card> --engine gemini` (OpenRouter Decisions API `typesafe/jev-1.14`) with roles directory `.agents/plugins/forma/agents/run`.
* **Spend and history line:** the Plumb spend line is written by `Spec` (or by the caller on its behalf) with engine tag `gemini:`, e.g.:
  `` `Plumb`, YYYY-MM-DD: attempt, N tokens (R cache-read), T s, `<id>` — gemini: role <name>, N % (gap G, clarity C), <executor>, <fits / below threshold / returned>. ``

### The Broker (Contract 8 helper: constructive)

* **Profile:** `.agents/plugins/forma/agents/broker.md` — a helper outside the five nodes, registered on demand like the Plumb (`gemini-flash-lite`, read + bash tools, no project context, returns strict JSON, `omitClaudeMd: true`).
* **Who calls it:** `Spec` before writing a kit whose fit rests on a resource — a provider, a CLI, an MCP server, a model, a credential, its price or latency; `Kit` when kitting rests on the same. It inventories resources, probes availability and latency, names the exact link that connects a missing one, and matches price class to value — a read, never a purchase.
* **Discipline:** it names a credential by variable and status, never a value (prohibition 15); a route, a card or a role fit is not its subject — it says so and the card travels the route table (`AGENTS.md` §2).

## Models per node

The five nodes' defaults are declared by the zone — `nodeModels` of `.agents/forma-adapter.cjs`; the declaration is what a default change edits, and this table is its declared view. Which model each node runs on is an engine matter, not a rule of the protocol — the five pairs in §1 hold whoever executes them. Roles outside the five nodes (`plumb`, `extractor`, `archivist`, `asset-describer`, `broker`, `verifier`) stay in this table as the zone's own view; `node .claude/scripts/check-node-defaults.cjs` reconciles the five nodes only. <!-- k:gemini.node_defaults -->

| Node | Model | Effort |
| --- | --- | --- |
| `Intent` | `gemini-4-hydrogen` | `medium` |
| `Spec` | `gemini-4-hydrogen` | `high` |
| `Kit` | `gemini-4-hydrogen` | `medium` |
| `Run` | `gemini-4-hydrogen` | `low` |
| `Core` | `gemini-4-hydrogen` | `high` |
| `plumb` | `gemini-4-hydrogen` | `low` |
| `extractor` | `gemini-flash-lite` | `low` |
| `archivist` | `opencode/subq-savant-1.4` | `low` |
| `asset-describer` | `gemini-flash-lite` | `low` |
| `broker` | `gemini-flash-lite` | `low` |
| `verifier` | `flash` | `low` |

## Spend fields (§3) (Contract 5: constructive)

Spend reporting is held **by construction**:
* **Subagent spend writer:** The calling node writes the spend line automatically after return using the universal command `node .forma/scripts/card-subagent-spend.cjs <card> <conversationId> [--node Node] [--write]` (or before return during background execution). Canonical sums (`N`, `R`, `out`, `T`) are read directly from the subagent's persistent transcript in `brain/<conversationId>/.system_generated/logs/transcript.jsonl` via the Gemini adapter (`findSubagent`, `stepOf`); if a transcript is not found, `unknown` markers are used with reason, never zero.
* **Call Ledger:** The `PostInvocation` hook (`.agents/hooks/post-invocation.cjs`) captures session invocations into `.agents/.ledger/calls.jsonl`.
* **Parity guarantee:** The core board check `ledger-parity.cjs` (`node .forma/board/check-board.cjs`) enforces strict 1:1 parity between recorded calls and attempt lines in cards.

**Line format on this engine (checked by `check-board.cjs`, `agent-id` and `engine-tag`):** `` `Node`, YYYY-MM-DD: attempt, N tokens (R cache-read), T s, `<id>` — gemini: <what was done>. ``

- **The engine tag `gemini:` opens the description after the dash** — always, on every attempt line, including lines of `Run` written from the shared session.
- **`<id>` is the call id exactly as returned by the platform.**
- **Numbers are read from the transcript, not estimated.**

## Deletion guard (§1, §2) (Contract 6: constructive)

Deletion protection is held **by construction**:
* **Mechanism:** Antigravity `PreToolUse` hook (`.agents/hooks/guard-delete.cjs` registered in `.agents/hooks.json`) intercepts every `run_command` invocation.
* **Data-driven registry:** Path evaluation uses `.forma/rules/protected-paths.json` and the cross-platform module `.forma/rules/guard-delete.cjs`, protecting `.claude/`, `.agents/`, `.codex/`, `.devtool/`, `.forma/`, `AGENTS.md`, `PROJECT.md`, `GOAL.md`.
* **Single-use unlock:** The code phrase «Отключи сенсорику» is intercepted from user prompts by the `PreInvocation` hook (`.agents/hooks/unlock-delete.cjs`), creating marker `.forma/.delete-unlock` which is consumed on the very first allowed deletion.

## Main session = `Intent` (§1) (Contract 3: held by discipline)

The main Antigravity session runs as `Intent`: before its first reply it reads `intent.md` and `intent-session-start.md`.
* **The start gate (`AGENTS.md` §3) is the first command of the main-context session:** `node .forma/i18n/cli.cjs gate`. The gate is constructive — it opens the setup card itself and asks the human for the decisions, it blocks nothing; the host has no standardized `SessionStart` hooks (the divergence is named below), and a host with its own session-start mechanism wires the gate like the ZCode config hook.
* **The local backlog (`node .forma/i18n/cli.cjs backlog`)** may join the first command of the session: the digest of un-carded observations (the board's backlog lane, follow-up labels in closed cards' Results, un-carded JOURNAL lines) — constructive, blocks nothing, silent when the backlog is empty.
* **Decisive experiment finding:** Plain stdout from lifecycle hooks does not reach the model's context window; Antigravity ignores non-JSON hook output. Content injection requires returning JSON with `{ "injectSteps": [ ... ] }` (`systemMessage` or `ephemeralMessage`) in `PreInvocation`.
* **Current status:** Because session-level instructions (`intent.md`) are project rules, they are loaded via `.agents/rules/session-start.md` and read by `Intent` at session start; full automatic context injection via `PreInvocation` is experimental and declared as **discipline** until native project-level `SessionStart` is standardized.

## Preflight Verification (Contract 9: constructive)

The installation and wiring of the Gemini adapter is verified **by construction**:
* Registered in `.forma/install-manifest.json` with profile `.agents/verify-profile.cjs` and `expect.hooks` — a boolean: the profile walks the hooks wired in `.agents/hooks.json` (`guard-delete.cjs`, `guard-core-cycle.cjs`, `guard-subagent-card.cjs`, `guard-write-boundaries.cjs`, `check-write-safety.cjs`, `stop-names.cjs`, `unlock-delete.cjs`, `names-context.cjs`, `post-invocation.cjs`).
* The installer (`bin/forma.cjs`, `installGemini`) merges `.agents/hooks.json` on install/update (`mergeGeminiHooks`), so existing projects receive `forma-names-context` and future hooks without overwriting custom project hook definitions.
* Verified by running `node .forma/verify/verify-install.cjs` and `node .agents/tests/test-gemini-adapter.cjs`.

## Contract 10 — names reminder (§1, prohibition 20) (constructive)

The `PreInvocation` hook `names-context.cjs` (registered as `forma-names-context` in `.agents/hooks.json`) inspects the human message text (`payload.prompt`, `payload.userPrompt`, or the latest `USER_EXPLICIT`/`USER_INPUT` user turns from `payload.transcriptPath`); when it mentions protocol codes (`card-`, `route-`, `over-`, `goal-`, `§N`, `prohibition-`), the hook returns `{ injectSteps: [ { systemMessage: "<names block>" } ] }` with human-readable names resolved by the core `.forma/i18n/names.cjs` resolver (cards by board headline, goals by `GOAL.md`, and routes, overlays, sections, and prohibitions by `keys.json`). Goal names are never written into `keys.json` (clean zone, prohibition 16).

The hook is a context reminder, not an output check: the host provides no blocking response-gate hook, so scanning outgoing text remains the speaker's responsibility (complemented by the `PostInvocation` warning hook `stop-names.cjs`). The hook is fail-open: on unreadable input, malformed JSON, a missing resolver, or any error, it returns `{ injectSteps: [] }` and exits with code 0.

Machine-verified: `forma-names-context` registration in `.agents/hooks.json` (merged by the installer), hook output shape on fixtures, and fail-open behavior in `test-gemini-adapter.cjs`. Live `systemMessage` delivery by the Antigravity host remains to be observed directly inside Antigravity.

## Write boundaries and write safety (§5, prohibitions 1, 8, 12, 15, 16, 20: constructive)

* **PreToolUse `guard-write-boundaries.cjs`** (`.agents/hooks/guard-write-boundaries.cjs`, registered as `forma-guard-write-boundaries` in `.agents/hooks.json` for `write_file`, `edit_file`, `replace_file_content`, `multi_replace_file_content`, `write_to_file` and `run_command`) — parity with the Claude `guard-run-boundaries.cjs` and `guard-kit-scope.cjs`: writes of `AGENTS.md`, `CLAUDE.md`, `GOAL.md` and `protected-paths.json` are denied without a sanction (the one-time unlock marker of the code phrase sanctions exactly one such write); `Run` never writes cards directly (only `new-card.cjs` / `card-move.cjs`), never moves a card into `done`, and writes card material only under `project/cards/card-NNN/`; `Kit` never edits product code under `project/` outside the bookkeeping trees; a direct external agent CLI (`opencode run`, `claude -p`, `qwen`, `codex`) in `run_command` is denied for every node — dispatch goes through `dispatch-node.cjs`, read-only probes (`--version`, `--help`, `models`, `auth`) stay allowed. Decision on stdout: `{ decision: "deny", reason }` or `{ decision: "allow" }`; unreadable input fails open.
* **PostToolUse `check-write-safety.cjs`** (registered as `forma-check-write-safety` for the write tools) — parity with the Claude `check-credentials.sh` and `check-clean-zone.sh`: the just-written file is scanned by `node .forma/board/checks/credentials-zone.cjs --file <path>` (prohibition 15; a finding stops on stderr, exit 2, and the credential value itself is never printed — only the file and the finding count) and by `node .claude/scripts/sync-engines.cjs --file <path>` (prohibition 16, clean zone; reported on stderr, never blocks). A missing scanner or file is silent: a broken guard never blocks every write.
* **PostInvocation `stop-names.cjs`** (registered as `forma-stop-names`) — the Antigravity analog of the Claude Stop reminder (prohibition 20): the final response (payload text, else the last assistant line of the transcript) is scanned for protocol codes carried without their human name on the same line, resolved by `.forma/i18n/names.cjs`; bare codes are warned about on stderr. Fail-open: no input, no transcript or no resolver — silence, exit 0.

## Credentials guard (§5, prohibition 15: held by construction)

Values of credentials (API keys, tokens, passwords, PEM private keys) live only in `.env` at the project root and `project/VARS/credentials.md`. The `PostToolUse` hook above scans every written file with `node .forma/board/checks/credentials-zone.cjs --file <path>`; a finding stops the write (fail-closed) and never prints the value. References by name — `[[name]]` for `VARS/`, `VARIABLE_NAME` for `.env` — are never values and are always allowed.
