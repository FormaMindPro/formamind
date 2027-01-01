---
model: opencode-go/deepseek-v4.1-flash$high
effort: high
---
# Schema/Tooling Housekeeping & Emergency Protocol

Read when a card touches the project's schema/tooling (law, adapters, service directories, delete-guard unlock, push verification) or when the site is completely down.

## Routing by Domain (10-Epic Model)

- **Epic 3 `Kit` (`protocol`)** *only creates and extends `Run` roles* (`spec:plumb -> kit:kit -> run:kit -> role_quality_gate -> Epic 8 Plumb`).
- **Project hygiene, config order, template export** -> **Epic 10 `Executor`** (`template`, under `Core`, no `intent`/`human`).
- **Protocol/engine engineering** (law, engine §8 wrappers, canonical roles/skills, hooks, scripts, manuals, releases) -> **Epic 6 `Spec` -> Epic 7 `Run`** (`goal-protocol`).
- **Micro-edits (Level 1)** -> **Epic 9 `Intent`** (`results`) via `solo-edit.cjs` (below).

Authoring any role, skill, or law text follows `skill-authoring`. `Intent` never self-confirms Epic 7 protocol engineering: read the actual diff, verify parity, and report to the human. Defects go back via **Epic 8 `Plumb` -> Epic 3 `Kit`** or **Epic 6 `Spec`**, never directly to `Run`.

## Law vs. Engine Adapters & Mirrors

- **One law (`AGENTS.md` §1–7):** engine §8 wrappers hold only that engine's section 8 (paths, fallback models, invocation, spend fields, hooks/MCP). Never copy §1–7 into an engine wrapper or leak engine-specific paths into `AGENTS.md`.
- **Generated mirrors:** roles and skills live in canonical source and mirror into each engine's adapter zone (`.claude/`, `.agents/`, `.codex/`, `.opencode/`). Verify with `node .forma/scripts/sync-engines.cjs --check` (or the active engine's equivalent noted in its §8). Never hand-edit another engine's zone.
- **No manual edits only in the project copy:** protocol changes must land in the protocol source (`.forma/protocol/`) in the same pass, clean of project names/traces (prohibition 16).
- **Project extensions:** write project-specific roles/skills/scripts/hooks under `project/extensions/<engine>/`, never directly into generated engine folders. Promote into protocol only via `engine-to-protocol.cjs` on human decision.

## Clean Zones & Delete-Guard (Prohibition 16)

Files that ship to other projects (law, engine adapters, roles, skills, scripts, hooks, `.forma/manual/`, dashboard, protocol README, `docs/`, `.forma/templates/`) carry zero project traces: no card/goal codes, calendar dates, commit hashes, project domains/names, or personal data.

Deleting protected system paths is blocked by the delete-guard hook. The human's exact phrase `"Disconnect sensors"` / localized unlock password lifts the guard **once** for one named action (or one out-of-route instruction); prohibition 11 requires recording it immediately in the open card's `## History` — or, if no card is open, in a new card in **Epic 9 `Intent`** (`results`).

For the full set of operator command phrases (through-line audit, canary stand, model overrides, preset mode switches, unlock phrase), see the canonical **Operator Command Phrases** table in `intent.md` and the localized catalog in Dashboard `Forma -> Operator Phrases`.

## Micro-Edits (Level 1 Batch Card — `solo-edit.cjs`)

Unified threshold for small mechanical work (`<=3` edits in `<=3` files, literal `was -> becomes`, no interpretation required):
- Accumulate micro-edits on one open batch card in **Epic 9 `Intent`** (`results`, kind `tooling`, title `Micro-edits: <area>`) using `node .forma/board/solo-edit.cjs --task "<what>"`.
- A direct unambiguous human command counts as approval of the five fields; `Intent` executes the edit and logs `- [x] <what> — <files> — <check run>` in `## Result` (with spend line).
- Close the batch at ~10 items (or earlier on human command) via human acceptance and `Core`.
- Anything needing interpretation, changing node behavior/law, or touching production goes the full **Epic 6 `Spec` -> Epic 7 `Run`** route.

## Temp RAM Disk, Graph Queries & Push Verification

- **Temp RAM disk (`FORMA_TEST_TMP`):** test fixtures and scratch outputs use this project's subdirectory under `FORMA_TEST_TMP` (else detected RAM disk, else `os.tmpdir()`). If unmounted, state the fallback in one line — never silent.
- **Graph queries:** `node .forma/scripts/graph-query.cjs find|node|path|digest` (`find <key> --type asset` for existing assets).
- **Access level / uninstall:** adjust permissions only via the active engine's §8 tool on explicit human request; never raise permissions silently. Protocol uninstall runs dry-run first (`forma.cjs uninstall`), applying `--yes` only with the unlock phrase.
- **Push remote check (`forma-commit.cjs --verify-push`):** `git push` happens only on explicit human command. A push is delivered only when the remote checks of the pushed commit are green; if red, running, or unobservable, say so with the check name.

## Emergency Site-Down Protocol

**Entry condition:** the site is completely unreachable (every request failing, fatal core error) and `Run` is unreachable because of it. Act directly until it responds:
1. **Read first, then fix** — confirm the cause with a read-only check before editing.
2. **Credentials only via `VARS/credentials.md`** — verify existing values before issuing/reissuing keys or passwords.
3. **Structural edits only** — use the platform's own config API/tool, never raw writes over encoded state.

**Exit condition:** once the site responds again, return immediately to the normal route (`Epic 6 -> Epic 8 -> Epic 7`). Record what happened in the card's `## History` and `JOURNAL.md` ("What was missing"), with any follow-up card routed by domain.

<!-- moved-from-law: law-pointers -->
