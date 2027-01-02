# Changelog

All notable changes to the Forma engine are documented here.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow the installer version in `.claude-plugin/plugin.json`.

## [0.1.16] - 2027-01-02
### Added
- **3-mode through-line audit (`skills/forma/core/scripts/forma-trace.cjs`, `templates/_scaffold/{en,ru}/config/PROJECT.md`, `skills/forma/core/i18n/keys.json`):** added `audit.mode` (`user` | `audit` | `dev`) and `audit.issues_url` (default `https://github.com/FormaMindPro/formamind/issues`) in `PROJECT.md` with automatic trace activation in `audit`/`dev`, deterministic `project` vs `core` finding triage, scrubbed GitHub Issue draft/submit (`--issue-draft`, `--submit-issue`, prohibition 17), and `--mode` / `--set-mode` CLI commands.
- **Automatic node & 5-helper audit telemetry (`skills/forma/core/scripts/{helper-log,forma-hook-core}.cjs`, `skills/forma/adapters/gemini/hooks/post-invocation.cjs`, `skills/forma/core/board/card-move.cjs`):** wired deduplicated `[FORMA_TRACE]` auto-recording in `PostInvocation`/`Stop` hooks and Gemini subagent transcript reconciliation, added the `Archivist` stream (`archivist-runs.jsonl`) and automatic `helper-log` -> `forma-trace` telemetry forwarding (`json_valid`, `fallback_used`, `tool_errors`) for all 5 JSON helpers without altering their JSON schemas, and added return detection (`isReturn`, `return_reason`) on board transitions.
- **Digest, Intent & dashboard integration (`skills/forma/core/scripts/session-start-digest.cjs`, `skills/forma/core/agents-canon/intent.md`, all 7 adapters, `skills/forma/core/dashboard/data/v3-forma-project.cjs`):** surfaced active non-`user` audit mode in session-start digest, added the 3-mode switch operator phrase across `intent.md` and dashboard Operator Phrases, and exposed `auditMode` / `auditIssuesUrl` in dashboard project metadata.

## [0.1.15] - 2027-01-02
### Added
- **Describer/Executor auto-run hooks & structure audit (`skills/forma/core/scripts/{forma-hook-core,hygiene-check,resources}.cjs`, `skills/forma/core/templates/resources.rules.json`):** added automatic `Describer`/`Executor` hooks, default `resources.rules.json` template (tightening `^screenshot[-_0-9]` to preserve theme `screenshot.png`), draft-before-folder classification order in `resources.cjs`, and read-only structure audit with root `HYGIENE.json` fallback.
- **Canonical `run-site-php` role profile (`skills/forma/core/agents-canon/run/run-site-php.md`, all 7 adapters):** added project-trace-free `run-site-php` profile with Atomic PHP Write Rule (staging + `php -l` + atomic `rename()`), SSH container bridge support alongside `novamira`, confirmation-status pre-flight, and media localization safety rules.

### Changed
- **Dormant Codex adapter parity (`skills/forma/core/verify/gen-adapter-roles.cjs`, `skills/forma/adapters/codex/.codex/{roles,agents}/`, `test/lazy-adapter-sync.test.cjs`):** wired `codex` into `gen-adapter-roles.cjs` (`protocolRolesRel: '.codex/roles'`) while keeping `"dormant": true` in `engines.json`, regenerating all 57 canonical roles (pruning 16 stale files) and syncing 40 `.toml` agent declarations (`archivist`, `asset-describer`, `broker`, and all `run-*` profiles).

### Fixed
- **Isolated CLI `Run` handoff spend fallback (`skills/forma/core/board/card-move.cjs`):** auto-write a truthful `unknown`-counters `Run` attempt line before `route-executor` check when an isolated CLI `Run` (e.g. OpenCode) hands off `--to intent` without a `.ledger/calls.jsonl` call id.
- **Queued `direct-run` waking (`skills/forma/core/rules/guard-route-transition.cjs`, `skills/forma/core/board/card-move.cjs`):** allow transitioning queued Epic 7 `todo/Run` cards with filled `## Kit` and passed `Plumb` directly to `in-progress/Run` once `after-*` dependencies are accepted.

## [0.1.14] - 2027-01-01
### Changed
- **EN/RU README & v8 HUD visuals (`README.md`, `README.ru.md`, `assets/*.svg`, `assets/{hero-how-it-works,topology}{,.ru}.webp`):** aligned the English and Russian README documentation, diagrams, and v8 HUD visuals with the 10-role (`5 nodes + 5 helpers`) topology and `skills/forma/core/AGENTS.md` architecture.

## [0.1.13] - 2027-01-01
### Fixed
- **Scaffold `models.json` engine & preset parity (`templates/_scaffold/{en,ru}/config/models.json`):** set `claude` as the primary engine in `engines`, `models`, and `bindings` (retaining `zcode` as secondary for `--all` compatibility) and aligned `harness_presets` across all five active engines (`claude` with `Run: claude-haiku-5-5 (medium)`, `gemini`, `zcode`, `dsh`, and `opencode`) with their canonical `forma-adapter.cjs` `nodeModels` declarations so `check-node-defaults.cjs` passes cleanly on fresh installs.

## [0.1.12] - 2027-01-01
### Added
- **Operator Phrases subtab (`skills/forma/core/dashboard/data/v3-forma-project.cjs`, `skills/forma/core/dashboard/web/js/v3-graphs-goals-forma.js`, `skills/forma/core/dashboard/locales/{en,ru}.json`, `skills/forma/core/agents-canon/intent.md`, `skills/forma/core/agents-canon/on-demand/intent-housekeeping.md`):** added the Operator Phrases (`phrases`) subtab in the V3 Forma web dashboard with EN/RU localization, category filters, and 1-click copy, mirrored in `intent.md` and `intent-housekeeping.md`.
- **Automatic Archivist Goal Playbook handoff (`skills/forma/core/agents-canon/on-demand/intent-goal-opening.md`):** added automatic `Archivist` Goal Playbook (`PLAYBOOK.md`) handoff trigger upon `GOAL.md` confirmation.

### Changed
- **Preset-First 4-mode model resolution & reactive fallback (`skills/forma/core/scripts/broker-preset.cjs`, `skills/forma/core/scripts/dispatch-node.cjs`):** enforced strict Preset-First 4-mode model resolution (`default`, `tier2`, `tier3`, `custom` across all 5 control nodes and 5 helpers) and Layer 3 card-level priority with reactive fallback, including multimodal LLM text/code compatibility.

### Fixed
- **First-pass Run role discovery & precedence (`skills/forma/core/plumb/plumb-run.cjs`, `skills/forma/core/rules/guard-run-role.cjs`, `test/one-pass-role-and-preset.test.cjs`):** fixed first-pass discovery and precedence of newly created and extended `Run` roles (`project/extensions` and `agents-canon/run` over adapter mirrors) and added regression coverage in `test/one-pass-role-and-preset.test.cjs`.

## [0.1.11] - 2027-01-01
### Added
- **Unified through-line auditor & canary stand (`skills/forma/core/scripts/forma-trace.cjs`, `test/forma-trace.test.cjs`):** added `forma-trace.cjs` unified through-line auditor and permanent 10-role canary stand (`--on`, `--off`, `--status`, `--prompt-block`, `--record`, `--canary`, `--report`, `--self-test`), optional `[FORMA_TRACE]` / `"_trace"` prompt injection in `dispatch-prompt.cjs` and `dispatch-node.cjs`, zero-token board-transition and `guard-events.jsonl` recording in `card-move.cjs`, and standalone unit test `test/forma-trace.test.cjs`.

### Changed
- **Canonical role profiles & adapter role mirrors (`skills/forma/core/agents-canon/{archivist,intent,spec,kit,broker}.md`, `skills/forma/adapters/*/agents/`):** clarified CLI holders, dry-run semantics, and schemas across canonical role profiles and regenerated all protocol adapter role mirrors (`gen-adapter-roles.cjs --apply --adapter all --target protocol`).

### Fixed
- **OpenCode Windows CLI resolution & agent flag forwarding (`skills/forma/core/scripts/dispatch-node.cjs`):** added direct `node_modules/opencode-ai/bin/opencode.exe` binary resolution on Windows (avoiding `cmd.exe` 8191-char command-line overflow on `opencode.cmd`) and `--agent <role>` flag forwarding.
- **Clean task generation on run transition (`skills/forma/core/board/card-move.cjs`):** added automatic `project/cards/<id>/task-clean.md` generation on `card-move.cjs --to run`.
- **Preset sync manifest & adapter regeneration (`skills/forma/core/scripts/sync-node-models.cjs`):** added adapter role regeneration and `.forma/install-manifest.json` SHA-256 refresh inside `sync-node-models.cjs --apply` so `verify-install.cjs` stays green after preset changes.
- **npm@11 release workflow check (`.github/workflows/release.yml`):** fixed `npm@11` empty-stdout version-check handling so `npm publish --provenance` runs reliably.

## [0.1.10] - 2027-01-01
### Added
- **Session-start digest (`skills/forma/core/scripts/session-start-digest.cjs`, `test/session-start-digest.test.cjs`):** added cycle-cached startup digest, dashboard probe, `RULES.md` forbidden rules extraction, `"icebox"` filter, clean titles, and CLI holder hints.
- **Node-default SSOT synchronizer (`skills/forma/core/scripts/sync-node-models.cjs`, `test/sync-node-models.test.cjs`):** added node-default synchronization across `models.json`, `PROJECT.md`, adapters, `*-8.md`, and role frontmatter.
- **Archivist Goal Playbook modes (`skills/forma/core/scripts/archivist-sync.cjs`, `test/archivist-goal-playbook.test.cjs`):** added `--sync-goals`, `--check-goals`, `--goal`, and `--bg --event goal` modes for 3-section `PLAYBOOK.md` methodology and verified-reality dossiers.
- **Broker preset switcher & goal status header check (`skills/forma/core/scripts/broker-preset.cjs`, `skills/forma/core/board/checks/goal-status-header.cjs`, `test/goal-status-header.test.cjs`, `test/epic-english-keys.test.cjs`):** added `--set-preset` mode switching, `goal-status-header.cjs` board check, and unit tests for English epic keys and goal status headers.

### Changed
- **Cold-start ergonomics and judgment vectors (`skills/forma/core/AGENTS.md`, `agents-canon/intent.md`, `agents-canon/on-demand/{intent-session-start,route-choice}.md`):** added Decision compass Levels 0-3 at the top of Orientation, trigger-only loading table, homonym disambiguation, 5th `Action vector` column in `§1 Five pairs` linked to `§4 Position marker`, `Return spine`, inline 6 `card ## Kit` units, `.cjs` holders, deduplicated `Scale Ladder` in `intent.md`/`intent-session-start.md`, and return-ownership table in `route-choice.md`.
- **Canonical English epic keys (`skills/forma/core/i18n/keys.json`, `skills/forma/core/board/`, `skills/forma/core/dashboard/data/board-card.cjs`, `skills/forma/core/board/core-precollect.cjs`):** standardized `epicCodeOf`, `epicNumberOf`, and `epicLabel` with `i18n/keys.json` localized display across board/dashboard scripts and `core-precollect.cjs`.
- **4-mode Broker governance & strict `5 nodes + 5 helpers` enforcement (`skills/forma/core/agents-canon/broker.md`, `skills/forma/core/scripts/{check-model-heterogeneity,blind-arbiter}.cjs`):** updated `broker.md` for 4-mode governance and enforced `CANONICAL_HELPERS` (`5 nodes + 5 helpers`) without a 6th `Arbiter` helper role.
- **Archivist dual modes & Describer/dispatch alignment (`skills/forma/core/agents-canon/archivist.md`, `skills/forma/core/scripts/dispatch-node.cjs`):** standardized canonical 10-section order and dual modes in `archivist.md`, and added `describer -> asset-describer.md` alias plus `resolveCardMarker` in `dispatch-node.cjs`.

### Fixed
- **Adapter role mirrors & node defaults (`skills/forma/adapters/*/agents/`, `skills/forma/adapters/claude/scripts/check-node-defaults.cjs`):** regenerated all engine adapter role mirrors and aligned `check-node-defaults.cjs` with the updated canonical roles and node defaults.

## [0.1.9] - 2026-12-31
### Added
- **OpenCode upgrade & mirror cleanup regression test (`test/opencode-upgrade-cleanup.test.cjs`):** added regression coverage for `forma init` upgrade cleanup, `engine-switch rebuild`, `test-opencode-adapter.cjs`, and `verify-install.cjs`.

### Fixed
- **Stale `.opencode/agents/` cleanup on upgrade and mirror rebuild (`scripts/layout/clean-engine-files.cjs`, `bin/forma.cjs`, `scripts/installer/adapters.cjs`, `skills/forma/core/verify/engine-switch.cjs`):** added `.opencode` to `ENGINE_ROOTS`, registered the `.opencode/agents` mirror in `bin/forma.cjs`, added `rebuildOpencodeRoles` in `adapters.cjs`, and added `opencode` rebuild steps in `engine-switch.cjs` so stale `.opencode/agents/` (including `on-demand/*.md`) files are removed cleanly.
- **Broken and stale `on-demand/` documentation references (`skills/forma/adapters/zcode/rules/zcode-8.md`, `skills/forma/adapters/codex/.codex/CODEX-8.md`, `skills/forma/core/agents/on-demand/intent-housekeeping.md`, `skills/forma/core/skills/skill-authoring/SKILL.md`, `skills/forma/core/project/config/CONFIG.md`):** replaced the broken `degraded-mode.md` link in `zcode-8.md` with `AGENTS.md` §2 and cleaned stale references to deleted `on-demand/*.md` files.

## [0.1.8] - 2026-12-31
### Added
- **Autonomous production contour & Triple-Lock auto-acceptance (`skills/forma/core/board/boards.json`, `skills/forma/core/board/checks/board-steward.cjs`, `skills/forma/core/board/auto-accept.cjs`):** added the `auto_verified_human_on_alert` approval contract on Epics 5 and 7, SHA-256 pre-execution `check:` clause and referenced test-file freeze (`--lock`), and deterministic 3-barrier evaluation (`--evaluate`: physical machine check without `exception:` bypass, frozen SHA-256 lock integrity, and passing cross-family blind arbiter verdict).
- **Cross-family blind arbiter & autonomous clock engine (`skills/forma/core/scripts/blind-arbiter.cjs`, `skills/forma/core/scripts/forma-autopilot.cjs`):** enforced strict cross-family arbiter model selection (`HOMOGENEOUS_NO_CROSS_FAMILY` fail-closed), epistemic blindness via `## Result`/`## History`/`## Kit` stripping with `plumb-scrub.cjs` secret scrubbing, and `forma-autopilot.cjs` multi-wave tick planning/stepping under explicit `--max-waves` and `--max-cards` autonomy budgets with four hard human-escalation stop triggers (`IRREVERSIBLE_BOUNDARY`, `GATE_BYPASS_OR_HYGIENE`, `LOOP_OR_ARBITER_CONFLICT`, `GOAL_REACHED`).
- **Model heterogeneity & `PROJECT.md` sync gate (`skills/forma/core/scripts/check-model-heterogeneity.cjs`):** added constructive verification that `helpers.Arbiter` differs in model family from `nodes.Run` and that `k:routes.node_defaults` in `PROJECT.md` stays synchronized with `models.json` active presets.
- **Cold backlog icebox (`skills/forma/core/board/backlog-icebox.cjs`, `skills/forma/core/board/backlog.cjs`):** added reversible `"icebox"` frontmatter tagging and `project/ops/icebox/icebox-index.json` snapshotting (`--scan`, `--freeze`, `--restore`) for stale backlog cards excluded from active session summaries and tracked via `counts.icebox`.

### Changed
- **Lazy active-engine role mirror sync (`skills/forma/core/verify/gen-adapter-roles.cjs`, `skills/forma/adapters/claude/scripts/sync-engines.cjs`):** added `--active-only` support (and `resolveActiveEngine` fallback) so daily role synchronization updates only the active engine zone (`--target project` by default under `--active-only`, skipping engines without a generated role zone) instead of churning all multi-engine zones.

## [0.1.7] - 2026-12-31
### Added
- **Unified zero-token Forma Architecture Tree (`skills/forma/core/dashboard/data/forma-tree-model.cjs`, `skills/forma/core/scripts/build-forma-tree-html.cjs`, `skills/forma/core/board/checks/forma-tree-sync.cjs`):** added the canonical architecture model (25 subsystems, 87 directed edges), standalone HTML generator, constructive sync gate, and unified organic 2D pan/zoom **Tree** subtab (`Forma -> Tree`) with a live 7-adapter engine switcher (dynamic `§8`, startup line counts, zone paths, and wired hooks per engine) in the v3 web dashboard.
- **Zero-token automation (`skills/forma/core/scripts/card-preflight.cjs`, `skills/forma/core/board/solo-edit.cjs`, `core-precollect.cjs`, `slice-batch.cjs`, `new-card.cjs`):** added preflight checks, Level 1 micro-edit logging via `solo-edit.cjs`, `core-precheck-<epic>.summary.json` digests, wave cache-sorting in `slice-batch.cjs`, and `new-card.cjs --quick` on Epic 9.

### Changed
- **Architectural simplification & cold-start optimization (`-59.5%` startup weight):** introduced the Scale Ladder (Levels 0-3), 3-echelon epic grouping (prose + Kanban v3 & legacy board filter), `[Judgment]` / `[Hook-enforced]` prohibition tagging, `on-demand/` consolidation (`33 -> 16` engine-neutral files), `omitClaudeMd: true` with inline `## Core Execution Law` on `run.md` and all `run-*.md`, compact `k:run_profiles` in `PROJECT.md` (`RUN-PROFILES.md`), and rebuilt all 7 adapters (`56` canonical role files per adapter).

### Fixed
- **Dashboard v3 visuals & release gate (`skills/forma/core/dashboard/web/js/`, `scripts/check-doc-audiences.cjs`):** formatted `returnTarget`, improved dark-theme L1 contrast, fixed grid alignment and non-truncating pills, and skipped working-tree-deleted tracked Markdown files during `check-doc-audiences.cjs` scans.

## [0.1.6] - 2026-12-31
### Added
- **AGENTS.md 5+5 orientation block (`skills/forma/core/AGENTS.md`):** added a concise pre-§1 orientation map (`5 control nodes + 5 workshop helpers`, ~265-line startup footprint, solo-first Epic 9 path scaling to multi-node waves only as needed, and recommended editable defaults in `PROJECT.md`), plus 5-helper parity and mandatory `intent-session-start.md` first-action pointer in §1 and OpenCode §8.
- **Live Forma Tree subtab in web dashboard (`skills/forma/core/dashboard/`):** added the interactive `tree` subtab (`v3.forma.tab.tree`) under Forma with on-demand activation filters (`Startup`, `Solo`, `Flow`, `5 Helpers`, `On-Demand 0-token`) and a live inspector linking directly to detailed subtabs.

### Changed
- **Unified strict JSON across all 5 helpers (`agents-canon/{archivist,asset-describer}.md` & all 6 engine adapters):** aligned `Archivist` and `Describer` with `Broker`, `Plumb`, and `Executor` (`omitClaudeMd: true`, `caveman: Ultra` strict JSON output) and regenerated all 6 engine adapters (`73/73` canonical roles).
- **Purged legacy route/goal terminology (`AGENTS.md`, `agents-canon/`, `templates/_scaffold/{en,ru}/config/PROJECT.md`):** removed residual `route-0..8`, `over-1..4`, `route-N`, and `nine goals` references; aligned Epic 6 `Spec` (`core_only`) in `intent.md`, Epic 8 chain (`kit:kit/plumb`) in `spec.md`, updated `boards.json` `defaults.parallel` to `10`, and populated recommended editable defaults + 5-engine node defaults in EN/RU `PROJECT.md` scaffolds.

## [0.1.5] - 2026-12-31
### Fixed
- **Gemini adapter rule reference (`skills/forma/adapters/gemini/rules/gemini-8.md`):** replaced stale `session-start.md` reference with `intent-session-start.md` to match the installed on-demand procedure and eliminate the `verify-install.cjs` warning.

## [0.1.4] - 2026-12-31
### Added
- **Built-in marketing connectors, skills, and market document templates (`skills/forma/core/templates/`, `skills/forma/core/skills/`, `.env.example`):** expanded `connectors-catalog.json` to 30 stack-agnostic connectors (adding `postiz`, `buffer`, `smmplanner`, `vk-publishing`, `email-campaigns`, `google-search-console`, `google-analytics-4`, `yandex-metrika`, `yandex-webmaster`, `dataforseo`, `posthog`), added core skills `external-connectors` and `social-publishing` (35 core skills total), and shipped starter market templates (`templates/market/{MARKET.md,icp.md,cjm.md,offer.md}`).
- **Custom external project templates (`skills/forma/core/extensions/template-cli.cjs`, `scripts/installer/{templates,tui,args}.cjs`):** kept two built-in engine templates (`default`/`none` and `formastack`) and added external `forma-template@1` resolution (`github:<owner>/<repo>[#ref][//subdir]`, git/https URLs, local paths) for `forma init --template <spec>` and `forma template apply <spec>`.

### Changed
- **Renamed built-in WordPress/Coolify template to `FormaStack` (`templates/formastack/`):** separated stack-specific WordPress + Coolify business tooling from the stack-agnostic engine core (`template.json` v0.2.0, refreshed `treeDigest`, updated tests and manuals).
- **Unified 10-epic node boundaries and card residency (`AGENTS.md`, `boards.json`, `agents-canon/`, `adapters/`, `manual/{ru,en}/`):** restored Epic 4 `Describer` to its pure lightweight-model asset description/indexing mono-function; moved market research, analysis, and external connector workflows into Epic 9 `Intent` and Epic 7 `Run`; added `card_stays_in_epic` across all manuals and roles; documented `Kit`-led batch serial evaluations in Epic 8 `Plumb`; fixed Epic 2 `Archivist`, Epic 6 `Spec`, Epic 7 `Run`, and Epic 10 `Executor` manual desyncs; and regenerated all 6 engine adapter role mirrors.

### Fixed
- **Core templates delivery and catalog sync (`scripts/installer/core.cjs`, `skills/forma/core/scripts/catalog-sync.cjs`):** installer now copies `skills/forma/core/templates/` into `.forma/templates/` during `init`/`update`, and `catalog-sync.cjs` resolves templates cleanly both in installed projects and in the protocol source repo.

## [0.1.3] - 2026-12-28
### Added
- **External shared author repo (`scripts/forma-commit.cjs`, `skills/forma/core/manual/{en,ru}/03-protocol/PROTOCOL-DEVELOPMENT.md`):** resolve the protocol source repository in priority order: `FORMA_PROTOCOL_REPO` env var → `.forma/protocol-source.json` → legacy `.forma/protocol/.git` → disabled fail-closed stub for regular users. Verifies `origin` matches `FormaMindPro/formamind`, checks for a clean working tree before applying changes in external mode, and documents the setup in both EN and RU manuals with no machine-specific paths in the repo.
- **Gemini subagent card binding (`skills/forma/adapters/gemini/hooks/guard-subagent-card.cjs`, `tests/test-guard-subagent-card.cjs`, `skills/forma/core/i18n/messages/{en,ru}.json`):** bind subagent cards per session and prompt the `ask_question` dialog when needed.

### Fixed
- **Dashboard v3 dark theme & city HUD (`skills/forma/core/dashboard/web/css/v3-hub-theme.css`, `web/js/v3-city.js`, `web/themes/future/theme.css`):** polish dark theme styles for wave pills, path steps, and the city HUD drawer.

## [0.1.2] - 2026-12-27
### Added
- **Media, Motion & HyperFrames Skills (`skills/forma/core/skills/`, `adapters/`, `templates/skills-catalog.json`):** added MIT `ffmpeg-skill`, sleeping MIT `manim`, MIT LottieFiles `motion-design`, MIT `documentary-collage-motion`, and all 9 Apache-2.0 HyperFrames skills (`hyperframes`, `hyperframes-cli`, `hyperframes-registry`, `reverse-any-video`, `style-sampling`, `slideshow`, `media-use`, `remotion-to-hyperframes`, `figma`) to the protocol library and `run-media-producer`.

### Fixed
- **City, Economy & Processes (`web/js/v3-city.js`, `v3-economy-processes.js`, `web/css/v3-hub-theme.css`):** renamed UI `Runner` labels to `Run`, fixed SVG compass cardinal directions, connected epic pins to contextual `#waves-bar` state, repaired responsive topbar/path/presets layouts at 1440/820/420 px, labeled cache percentage denominators explicitly, removed `kDone = kCards` filter substitution, sequenced chart numbers, added `prefers-color-scheme: dark` support, restored the `Review` funnel stage in flow order, replaced `.slice(0, 60)` drawer truncation with search + pagination, and surfaced `readyCount`/`blockedCount`, `doneOutsideDirCount`, and `boards.json` contour metadata.
- **Resources, Goals & Forma (`data/graphify.cjs`, `scripts/build-kit-graphs.cjs`, `data/v3-content.cjs`, `data/v3-forma-project.cjs`, `web/js/v3-graphs-goals-forma.js`):** made `checkCorpusStale` strictly read-only on `GET` across all active corpora, refreshed stale `graph.html` on `graph.json` drift with error-reason logging, added degree-ranked hub sampling + truncated edges + log-scale chart + debounced search in Resources, added `goal-map.json` `cards` counting + `marketInterview` + `briefFreeze` badges + honest `total === 0` display + partial goal search re-render in Goals, cleaned legacy comment traces, added Wu-Xing season legend and `AGENTS.md §4` position markers in Forma.
- **Management / Kanban & Production (`data/v3-state.cjs`, `data/v3-content.cjs`, `serve.js`, `web/js/v3-kanban-production.js`):** fixed `economy.byModelSource` extraction from kit/spend models, fixed unfiltered Link Graph mode counters, added truncation banner + zoom/pan controls + clickable table column sorting + filter/pagination reset + `loadModel` caching + `doneOutsideDir` banner + dark-theme overrides, added read-only `GET /project/{cards,production}/*` image asset serving in `serve.js` with `pathUnder` guards, fixed `resolvePreviewSrc`, disambiguated `.jpg`/`.webp` asset IDs, replaced static asset ribbons with honest non-card badges, wired filters and depth-2+ recursion into Chains, preserved `return` history in `flowStageState`, fixed nested `keydown` handling, and added telemetry tooltips.
- **Docs & Project (`manual/_toc.json`, `data/v3-content.cjs`, `data/v3-forma-project.cjs`, `web/js/v3-docs-project.js`):** indexed unlisted RU/EN manual pages in `_toc.json`, exposed `archivistLastError` in Docs, fixed relative `.md` link interception inside the reader, `![alt](src)` image rendering, HTML comment stripping, H5–H6 headings, nested lists, backtick-safe table splitting, clean TOC text, search empty-state sync, `_root` collapse, `#docs/<rel>` deep-links, and 420 px wrap; wired Cockpit preset switcher to `POST /api/v3/model-preset`, fixed duplicate telemetry refresh ID (`pj-tel-refresh`), added partial `.pj-timeline` search with `v`-prefix handling, parsed dynamic `JOURNAL.md` latest cycle / `executor-runs.jsonl` tail / setup-route readiness metadata, added `role="tab"` + `aria-selected` + `#project-<subtab>` hash sync, unified `/api/status` polling, and fixed 420 px table overflow.

## [0.1.1] - 2026-12-27
### Added
- **Theme Packs (`skills/forma/core/dashboard/lib/theme-packs.cjs`, `web/themes/{ancient,future}/`, `web/themes/pack.schema.json`, `scripts/theme-pack.cjs`):** two-layer location/theme pack architecture supporting built-in (`ancient`, `future`) and custom project packs (`project/dashboard/themes/<id>/`), served via `GET /api/v3/themes` and `GET /themes/<id>/*` with `pathUnder` guards; dynamic client resolver `FORMA_THEME_PACKS` switching `data-location`, per-pack `theme.css`, and `--asset-*` CSS variables; plus `theme-pack.cjs` CLI (`--list`, `--list-slots`, `--create`, `--validate`) with Style DNA `prompts.json`.
- **Full Dark Smoked-Glass Theme & Light/Dark Toggle (`index.html`, `web/js/v3-shell.js`, `web/css/v3-hub-theme.css`):** replaced the topbar `Demo / Real` toggle with a global `Light / Dark` theme switcher (`forma.v3.theme`) delivering a cohesive translucent smoked-slate glass theme across all 10 dashboard tabs, modals, SVG charts, and dark-adapted Wu-Xing canvas.
- **AI-Robot Sprite Sheets for Roles (`web/themes/{ancient,future}/assets/citizens-sheet.webp`):** pixel-centered `6×5` (30 ancient Zhou ceramic/bronze automata) and `8×7` (56 futuristic Forma Mind mecha/ceramic AI-robots) sprite sheets wired to **Forma → Roles** cards and role modals with dynamic `cols × rows` grid metadata.
- **AI Brand & Engine Medallions (`web/assets/brand-icons-sheet.webp`, `FORMA_BRAND_ICONS`):** pixel-centered `4×3` sculpted brand emblem medallions (`54×54 px` / `56×56 px`) and per-family color accents across **Forma → Models** (cards, table, harness tiles) and **Forma → Engines** (including reserve `codex` and `qwen` entries and `muse` matching).

### Fixed
- **Project-default dashboard language (`serve.js`, `web/js/i18n.js`, `web/js/v3-shell.js`):** `GET /locales.json` now derives `default` from `PROJECT.md` (`<!-- k:language -->`) without locking fallback into `localStorage`, and aligned `#cfg-lang` on a single horizontal line in `#presets-bar`.
- **Inline Nodes + Helpers preset bar & Processes wave scroll (`v3-shell.js`, `v3-economy-processes.js`):** displayed model + effort on all 5 node chips and rendered all 5 helpers inline next to a divider (removing the collapsible dropdown); added a 12-wave internal vertical scrollbar (`.ep-chart-scroll-waves`) to Processes chart 2; removed the duplicate guard-hits panel from **Forma → Laws** (kept in **Forma → Guards**).

## [0.1.0] - 2026-12-27
### Added
- **Pure 10-epic routing contract (`boards.json`, `route-labels`, `guard-route-transition`, `card-move`):** retired legacy `route-0..9` and `over-1..4` labels in favor of the 10-epic lane architecture (2 production lanes, 2 short gateways, 6 specialized workshops) with constructive exit gates and full test-suite alignment (85/85 suites green).
- **FormaMind Web Dashboard v3 (`skills/forma/core/dashboard/`):** interactive parchment Wu-Xing City HUD with live dynamic Summer/Winter telemetry panels, Global Goals + Umbrella goals & Interviews split, redesigned Forma tab (`Overview` with custom Wu-Xing illustration & 14 architectural cards, `10 Epics` with working contour-class filters, `Roles` cleaned of ghosts/duplicates, `Laws` with per-engine §8 discovery, `3-Layer Skills`, `Models` unified 5-nodes + 5-helpers matrix, `Scripts` & `Hooks` split), Engine vs Project Docs separation, full on-demand Card Markdown modal reader, and `POST /api/v3/model-preset` interactive preset switcher with inline `custom` editor.
- **Multi-harness 4-mode model presets & constructive guard (`scripts/active-engine.cjs`, `adapters/gemini/hooks/guard-subagent-model.cjs`):** automatic active-harness detection wired across Gemini, OpenCode, ZCode, and Claude; 4 clean presets (`Mode 1 (default)`, `Mode 2`, `Mode 3`, `Custom`) × 5 separate nodes + 5 helpers across all 5 active harnesses; Priority 1 task override (`## Kit -> - Model:`) > Priority 2 `active_preset` enforcement; economy breakdown by model source (`preset` vs `override`); and Step 4b preset selection in `project-setup/SKILL.md`.
- **3-layer Skills Standard & Libraries (`templates/skills-catalog.json`, `scripts/catalog-sync.cjs`, `skills/skill-authoring/SKILL.md`):** explicit separation of `core` (`.forma/skills/`), `project` (`project/skills/`), and read-only `harness` skills with `~/` home-path masking, protected-core shadowing guard, plus Connectors Library (`connectors-catalog.json`, 19 connectors) and Video Formats (`video-formats.json`).
- **Constructive §8 compression:** compressed engine §8 rules across all adapters while preserving all mandatory markers and hooks, and exposed installed-engine §8 paragraphs directly in the dashboard Forma tab.

### Fixed
- **DeepSeek Harness `0.4.0-rc.1` compatibility (`adapters/dsh/plugins/forma-dashboard/package.json`, `cordis.patch.yml`):** widened `engines.dsh` to `>=0.3.0-rc.2 <1.0.0` and synced the `forma-mind-mcp` service definition into the canonical adapter.
- **OpenCode & ZCode adapter parity:** synced OpenCode v1/v2 `opencode.db` + `.ledger/calls.jsonl` spend tracking (`plugins/forma-hooks.mjs`, `scripts/spend.cjs`, `tests/test-opencode-adapter.cjs`), ZCode `scripts/qwen-model-snapshot.cjs`, cleaned runtime tmp paths in dashboard plugin `config.json`, and fixed `check-release.cjs` `prose` regex false positive on `.forma/templates/connectors-catalog.json`.
- **Dashboard `/data.json` & clean-zone hygiene:** restored `GET /data.json` in `serve.js`, removed all `v2.0` suffixes and model-name leaks from UI labels, removed hardcoded model pills from role cards, and replaced non-stub test card IDs with clean-zone stubs.

## [0.0.100] - 2026-12-22
### Added
- **Adapter role-mirror release gate (`scripts/check-release.cjs`):** added `adapterRolesStop()` running `skills/forma/core/verify/gen-adapter-roles.cjs --check --adapter all --target protocol` so mirror drift against `agents-canon` blocks a release.
- **Adapter role-mirror install gate (`skills/forma/core/verify/verify-install.cjs`):** added and exported `checkAdapterRoles(root)` inside `verify()` to run `gen-adapter-roles.cjs --check --adapter all --target project` whenever `agents-canon` is present, catching drift even when already recorded in `install-manifest.json`.
- **Custom vs canon collision checker (`skills/forma/core/verify/gen-adapter-roles.cjs`):** added `findCustomCanonCollisions(root, canonDir)` and CLI flag `--check-custom` (covered by `--self-test`) to report `project/extensions/custom/` files that shadow canonical `agents-canon/` paths.

### Fixed
- **Partial `TEMPLATE.json` metadata during pack (`skills/forma/core/extensions/template-cli.cjs`):** allow partial project `TEMPLATE.json` metadata and preserve hygiene error formatting during pack.

## [0.0.99] - 2026-12-22
### Added
- **Sub-epics `9.x` & labels-first board linkage (`skills/forma/core/board/checks/epics.cjs`, `skills/forma/core/board/checks/board-links.cjs`, `skills/forma/core/board/checks/index.cjs`):** accept sub-epics matching `9.<N>. ...` and numeric `goal-NN` labels inside `9/9.x`; register advisory `board-links` rules `L1–L6` (`LINKS_SINCE = null`, project date configured in `.forma/living/checks.json`) and export `linksOf()`, `roleCardIndex()`, `findCycles()`, and `scanLinks()`.
- **0-token resource chronology & goal status (`skills/forma/core/scripts/resource-timeline.cjs`, `skills/forma/core/scripts/goal-status.cjs`):** dynamically discover engine `.ledger/calls.jsonl` logs without hardcoded engine directories, deduplicate by `agent-id` / step key, preserve `unknown` counters, track `role_card` deltas, and compute goal progress, orphans, and deduplicated cost per goal.
- **Plumb telemetry `schema: 2` & wave-miss batching (`skills/forma/core/plumb/plumb-run.cjs`):** emit `driver`, `role`, `score`, `gap`, `clarity`, `noul`, `thr`, `verdict`, `miss_reason`, `task_hash`, and `catalog_digest`; add strict `>=` verdict helper `evaluatePlumbVerdict()`, order-independent `catalogDigest()`, and deduplicated `buildWaveMissesBatch()` with `miss_n >= 2` stops.
- **Numeric `goal-NN` closing gate (`skills/forma/core/board/card-move.cjs`):** block `accept`/`close` on epic `9/9.x` cards carrying a numeric `goal-NN` while open epic `7` cards share that label (code goals like `goal-channels` are never blocked); `--allow-partial "<reason>"` overrides and records `exception: goal-partial — <reason>` in `## History`.
- **Asset producer lineage (`skills/forma/core/scripts/resources.cjs`, `skills/forma/core/scripts/build-kit-graphs.cjs`):** add nested `produced_by: { role, role_card, model, engine, card }` without overwriting top-level describer `model`, preserve it across `inventory`/`apply`, bump `RES_V = 5`, and emit `produced_by` graph edges while counting dangling/empty producer roles.
- **Five non-fail-fast `Executor` export predicates (`skills/forma/core/extensions/template-cli.cjs`):** add `evaluateExport()` (`P2_structure` -> `P1_hygiene` -> `P3_privacy` -> `P4_experience` -> `P5_gate`), log checks to `.forma/living/executor-runs.jsonl`, add `check --export`, refuse `pack` without writing when red, and keep `template_export_ready: false` (`status: "draft"`) under `--allow-dirty`.
- **Tests (`test/goal-links-and-timeline.test.cjs`):** add 11 unit and integration tests covering `9.x`, `unmapped_cards[]`, `route-9`, helper epic exemption, `L1–L6`, `resource-timeline`, `goal-status`, `plumb` v2 boundaries, `P1–P5`, `tally`, `--allow-partial`, and `produced_by`.

### Changed
- **Kit completeness & helper epics (`skills/forma/core/board/checks/kit-completeness-gate.cjs`):** enforce `## Kit` on `route-9` and exempt helper epics `1, 2, 4, 10`.
- **Dispatcher unmapped visibility (`skills/forma/core/scripts/board-dispatcher.cjs`):** expose `unmapped_cards[]`, `summary.unmapped_active`, and `summary.unmapped_done` so board sums plus unmapped always equal totals.
- **Cycle-close event payload (`skills/forma/core/board/core-close-cycle.cjs`):** include derived `payload.cycle_id` (`"<goal>:<cycle>"`) alongside `payload.cycle`.

## [0.0.98] - 2026-12-22
### Added
- **Constructive helper triggers & `Kit -> Plumb -> Run` loop (`skills/forma/core/rules/guard-triggers.cjs`, `test/guard-triggers.test.cjs`):** added 0-token trigger evaluation for `Broker`, `Describer`, `Archivist`, and `Executor` (rollout default `warn`, strict fail-closed `FORMA_TRIGGERS_MODE=enforce`, reusing `guard-events.cjs`), plus `checkKitPlumbLoop()` requiring a subsequent `Plumb` re-measurement after `role created:`/`role extended:` and stopping on 2 consecutive misses (C2). Wired into `.agents/hooks/guard-subagent-card.cjs` and `card-move.cjs`.
- **Direct autonomous route `route-9` (`Intent -> Plumb -> Run`, C3):** added `route-9` support in `new-card.cjs`, `guard-route-transition.cjs`, and `card-move.cjs` (keeping `route-6` strictly unambiguous as `Spec -> Plumb -> Run`).
- **`board-queue.cjs` idempotency, TTL & archive:** added `dedupe_key` deduplication for unacked events, `ttl_s` expiry filtering in `readEvents()`, and CLI flags `--ack <id>` and `--archive-all`.
- **`core.cycle_closed` trigger event (`skills/forma/core/board/core-close-cycle.cjs`):** emits `core.cycle_closed` (with `dedupe_key` and 7-day `ttl_s`) into `.forma/living/board-queue.jsonl` on successful cycle closing to wake `Broker`, `Executor`, and (when due) `Archivist`.

### Changed
- **Board triggers (`skills/forma/core/board/boards.json`):** added `human.invoke`, `model.failure`, `core.cycle_closed` to `Broker`; replaced `wave.closed` with `core.cycle_closed` on `Executor`; scoped `Describer` strictly to `assets.unindexed`; added `cycle.volume_reached` to `Core` and `intent.packaged` to `Plumb` (kept strictly as a measurement projection, not a 6th node, C1).
- **Law (`skills/forma/core/AGENTS.md` §2):** updated the role-creation clause to reflect `Kit -> Plumb -> Run` and `route-9` (`19,917` bytes, under the 20 KB rule-size threshold).

## [0.0.97] - 2026-12-22
### Fixed
- **Active-engine scoping for `channels` isolation gate (`skills/forma/core/board/new-card.cjs`):** skip dormant engines listed in `.forma/engines.json` (`dormant: true`) and allow production card creation when at least one active engine has verified isolation (`available: true`), while staying fail-closed whenever a channel-promising active engine lacks a valid probe or no active engine provides isolation.
- **Consistent isolation `mode` in capability probes (`skills/forma/core/verify/probe-capabilities.cjs`):** require `promised && worktree` for `mode: "full"` so adapters without `sendMessage` (e.g. `opencode`) honestly report `mode: "degraded"` instead of a contradictory `available: false` + `mode: "full"`.
- **OpenCode `node_defaults` marker (`skills/forma/adapters/opencode/rules/opencode-8.md`):** add `<!-- k:opencode.node_defaults -->` so `check-node-defaults.cjs` reconciles all 6/6 engine zones cleanly.

## [0.0.96] - 2026-12-22
### Added
- **Template pack hygiene gate (`skills/forma/core/extensions/template-cli.cjs`, `test/template-cli.test.cjs`):** `pack` now runs `hygiene-check.cjs` before creating a template package and refuses dirty workspaces (`exit 1`) unless exempted in `project/config/HYGIENE.json` or explicitly overridden via `--allow-dirty "<reason>"` (logged to stderr and `hygiene_override` in JSON).
- **Board steward advisory check and opt-in assignment (`skills/forma/core/board/checks/board-steward.cjs`, `skills/forma/core/board/checks/index.cjs`, `skills/forma/core/board/new-card.cjs`):** registered the non-fatal `board-steward` check against `boards.json` and added `--steward` to `new-card.cjs` to default `assignee` to the epic's steward without breaking legacy workflows.
- **Safe 0-token dispatcher runner and batch warning (`skills/forma/core/scripts/board-dispatcher.cjs`):** added `--run-safe` (compatible with `--dry` and `--json`) executing only deterministic scripts (`hygiene-check.cjs`, `broker-sync.cjs`, `resources.cjs --dry`), plus structured `warnings[]` for `kit_batch_wave` when multiple cards await `Kit`.
- **Dynamic `HYGIENE.json` exceptions in WASM/native guard (`native/forma-core/src/guard.rs`, `native/bin/forma-core.wasm`, `skills/forma/core/scripts/hygiene-parity.test.cjs`):** added `hygiene_exception_matches()` and fail-closed `check_hygiene_write_with_root()` reading `project/config/HYGIENE.json` `exceptions`, rebuilt `forma-core.wasm`, and added an automated parity test between `templates/HYGIENE.json` and `guard.rs`.

## [0.0.95] - 2026-12-21
### Fixed
- **WASI absolute path resolution for unlock markers (`skills/forma/core/scripts/forma-core-runtime.cjs`):** preserve host-absolute POSIX paths matching `baseDir` inside `resolveGuestPath()` so `forma-core.wasm` finds and consumes one-time `.delete-unlock` markers reliably on Linux/macOS CI as well as Windows (fixes `unlock-delete` tests in `test/hooks-guard-update.test.cjs`).

## [0.0.94] - 2026-12-21
### Added
- **Cross-platform WebAssembly core (`native/bin/forma-core.wasm`, `skills/forma/core/scripts/forma-core-runtime.cjs`):** compiled `forma-core` (zero-dependency Rust) to `wasm32-wasip1` (721 KB, 34% smaller than the Windows `.exe`) and added a zero-warning, pure-JS `wasi_snapshot_preview1` in-process runtime with compiled `WebAssembly.Module` caching, safe preopen path mapping, and built-in Node.js `os` memory telemetry (`health --json` in ~0.01 ms). Eliminates Windows `Open File - Security Warning` dialogs, SmartScreen warnings, and code-signing requirements across Windows, macOS, and Linux.

### Changed
- **Hook and dashboard fast-path (`forma-hook-core.cjs`, `command-policy.cjs`, `guard-delete.cjs`, `guard-run-boundaries.cjs`, `guard-write-boundaries.cjs`, `native-guard.mjs`, `dispatch-node.cjs`, `board.cjs`):** prefer in-process `forma-core.wasm` (median ~5.4 ms for `guard PreToolUse` vs ~19.5 ms for `spawnSync` `.exe` with spikes up to 426 ms) and Node.js `os` for `health`, keeping legacy `.exe` as fallback only when `.wasm` is absent and preserving `FORMA_DISABLE_NATIVE=1`.

## [0.0.93] - 2026-12-21
### Added
- **10 specialized board stewards registry (`skills/forma/core/board/boards.json`):** canonical machine mapping of all 10 boards (5 nodes + 5 helpers), their trigger events, default service intervals (`archivist_interval`, `hygiene_interval`, `kit_batch_wave`), and 5 evolutionary pair vectors.
- **Constructive project hygiene (`skills/forma/core/templates/HYGIENE.json`, `skills/forma/core/scripts/hygiene-check.cjs`, `native/forma-core/src/guard.rs`):** added declarative hygiene rules with `exceptions` support, deterministic 0-token scanner (`--json`, `--quarantine`, `--selftest`), and a matching preventive `check_hygiene_write` barrier in Rust `forma-core guard` blocking backup/archive/temp writes inside asset folders.
- **Board event queue and plan-only dispatcher (`skills/forma/core/scripts/board-queue.cjs`, `skills/forma/core/scripts/board-dispatcher.cjs`):** added fail-safe append-only `.forma/living/board-queue.jsonl` (5 MB rotation), `--from <NNN>` (`from-card-NNN` label) and queue emission in `new-card.cjs` / `card-move.cjs`, plus a deterministic `plan-only` board dispatcher (`--status --json`, `--plan`, `--dry`, `--mark-done archivist|hygiene` checkpoints, `--selftest`).

### Changed
- **Executor hygiene mode (`skills/forma/core/agents-canon/executor.md` and regenerated adapter mirrors):** added mode 4 (`hygiene` / `template-audit`) and regenerated all 6 engine adapter role mirrors in sync.
- **Board data model (`skills/forma/core/board/DATA-MODEL.md`):** documented the 10 board stewards and `from-card-NNN` trigger label.

## [0.0.92] - 2026-12-20
### Added
- **Optional `@model` spend tag (`skills/forma/core/board/checks/attempt-parses.cjs`, `skills/forma/core/scripts/card-subagent-spend.cjs`):** added backwards-compatible `extractModelTag()`, `parseSpendLine()`, `CANONICAL_NODES`, and CLI `--model <id>` support so spend lines can record the executed model after the em-dash and engine tag without breaking legacy parsers.
- **Guard event telemetry (`skills/forma/core/rules/guard-events.cjs`, `native/forma-core/src/guard.rs`):** added fail-safe, sanitized append-only JSONL logging to `.forma/living/guard-events.jsonl` (only `{ ts, engine, guard_id, action, card, reason_code }`, no secrets or command bodies, 5 MB rotation) plus `readGuardSummary()` and unit tests.
- **Clean-close and overlay telemetry (`skills/forma/core/board/checks/route0-clean-close.cjs`, `skills/forma/core/board/checks/index.cjs`):** registered an advisory warning check for closed `route-0` cards missing `## Result` or a spend line without an explicit `exception:` line, plus `over-1..4` label validation (`extractOverlays()`).
- **Graph reference helper and engine HTML builder (`skills/forma/core/board/checks/graph-refs.cjs`, `skills/forma/core/scripts/build-engine-graph-html.cjs`, `skills/forma/core/board/checks/index.cjs`):** registered the non-fatal `graph-refs` parser for optional `graph_refs:` entries in `## Kit`/`## History`, and added a clean-zone, strict-ASCII generator for the `engine` graph HTML view.

### Changed
- **Canonical telemetry guidance (`skills/forma/core/agents-canon/on-demand/{spend-line,kit-graphs,card-and-board}.md`):** documented optional `@model` tags across all five canonical nodes, optional `graph_refs:` lines, advisory `route-0`/`over-1..4` checks, and out-of-band `guard-events.jsonl` logging.

## [0.0.91] - 2026-12-20
### Changed
- **Actionable adapter test failure output (`skills/forma/adapters/claude/scripts/sync-engines.cjs`):** updated `lastLineShort()` to extract the error line (`AssertionError`/`TypeError`/`SyntaxError`/`ReferenceError`/`Error`) plus first stack location instead of returning the trailing `Node.js vX.Y.Z` footer.
- **CI matrix and release pre-flight check (`.github/workflows/test.yml`):** run the `test` workflow on Node 22 and Node 24 (`fail-fast: false`) and execute `node scripts/check-release.cjs --no-tests` on every push and PR.

### Fixed
- **Legacy project test diagnostics (`test/legacy-projects.test.cjs`):** print full `test-zcode-adapter.cjs` stdout/stderr if `init` fails inside the bare-id regression test.

## [0.0.90] - 2026-12-20
### Fixed
- **ZCode adapter test bare-id guard (`skills/forma/adapters/zcode/tests/test-zcode-adapter.cjs`):** limited the cross-provider exact-address assertion to non-`zcode` rows (`if (row && row.engine !== 'zcode')`), preventing false `1 !== 0` failures when a project keeps a bare-id `zcode` row in `project/config/models.json`.

### Added
- **Legacy project regression tests (`test/legacy-projects.test.cjs`):** added schema checks for scaffold `models.json` files (`en`/`ru`) plus install/verify regressions for bare-id `zcode` rows in `project/config/models.json` and retired core skill files in `.forma/skills/`.
- **Default CI upgrade smoke test and Windows job (`scripts/smoke-upgrade.cjs`, `.github/workflows/test.yml`):** added upgrade smoke testing from `formamind@latest` on Ubuntu and Windows (`main` pushes and PRs).

## [0.0.89] - 2026-12-20
### Fixed
- **Stale core skill cleanup on update (`scripts/layout/clean-engine-files.cjs`, `test/clean-engine-files.test.cjs`):** added wave 4 in `cleanEngineFiles()` to remove superseded files under `.forma/skills/` (manifest-listed stale entries and retired core files dropped before core stale cleanup, including `.forma/skills/vdisk-setup/scripts/setup-ramdisk.ps1`) without touching owned, extension, template, or unlisted custom files; prevents `.dsh/tests/test-dsh-adapter.cjs` parity failures when upgrading from pre-`0.0.83` installations.

## [0.0.88] - 2026-12-20
### Added
- **Unified engine execution trace (`core/board/card-move.cjs`, `test/card-move.test.cjs`):** validated optional `--engine <tag>` on `--to` moves and `--stage` calls (appends `engine: <tag>` into `stage` lines alongside `model:`/`role:` without duplicating `<engine>:` on spend lines) and added `upsertEnginesField()` to auto-maintain a deduplicated `engines: [...]` array in card frontmatter (70 selftest probes green).
- **Direct `card` extraction in Gemini call hook (`adapters/gemini/hooks/post-invocation.cjs`, `adapters/gemini/tests/test-gemini-adapter.cjs`):** added `extractCardId()` (prefers explicit `Card: <id>`, falls back to a single unambiguous card reference, otherwise `null`) and wrote `card` on new `.agents/.ledger/calls.jsonl` entries (25/25 adapter checks green).

## [0.0.87] - 2026-12-19
### Added
- **Structured card telemetry (`card-move.cjs`, `test/card-move.test.cjs`):** enforced `YYYY-MM-DD HH:MM` timestamps in `stageLine()` and added validated optional `--model` and `--role` flags (legacy untimed records remain readable; 69 selftest probes and 18/18 tests green).
- **Cycle-scoped Core spend separation (`core-close-cycle.cjs`, `dashboard/spend-line.cjs`, `dashboard/data/{attempts,spend}.cjs`, `agents-canon/on-demand/spend-line.md`, `economy.test.cjs`):** tagged `Core` cycle-close spend with `scope: cycle` (`economy.cycleSpend`), keeping card-owned `Run` spend, routes, and speed metrics accurate without mixing shared cycle closeout totals.
- **Direct `card` ID linkage in call ledger (`adapters/claude/scripts/ledger-recorder.cjs`, `adapters/gemini/scripts/sync-ledger.cjs`, `core/board/checks/ledger-parity.cjs`):** recorded `card` (`card-NNN` or `null`) on ledger entries while preserving `cards` and backward compatibility with legacy entries.

### Changed
- **Role extensions & engine mirror parity (`run-protocol-dashboard.md`, `run-protocol-core.md`):** extended canonical and adapter role profiles and rebuilt mirrors across `gemini`, `zcode`, `dsh`, and `opencode`.

## [0.0.86] - 2026-12-19
### Fixed
- **OpenCode adapter frontmatter, neutral script paths, parity label, and test hygiene (`core/verify/gen-adapter-roles.cjs`, `adapters/opencode/agents/`, `adapters/claude/scripts/checks/support/role-parity.cjs`, `adapters/opencode/tests/test-opencode-adapter.cjs`):** rendered OpenCode agent `tools:` frontmatter as a YAML object (`name: true`, mapping `AskUserQuestion` -> `question`), applied body path transforms to frontmatter `description`, routed neutral runtime scripts (`build-kit-graphs`, `graph-query`, `resources`) to `.forma/scripts/`, registered `OpenCode Engine` in `role-parity.cjs` (`43/43` synced), and skipped `node_modules/` in the OpenCode ASCII test scan.
- **Manual `MANIFESTO.md` relative README links (`core/manual/{en,ru}/03-protocol/MANIFESTO.md`):** fixed relative depth (`../../../../../../README[.ru].md`) to pass `check-doc-audiences.cjs`.

### Changed
- **Guard matrix & DSH §8 contract status docs (`core/rules/guard-matrix.json`, `adapters/dsh/rules/dsh-8.md`):** updated OpenCode guard-matrix cell notes to reflect completed `opencode.json` registration and declared constructive vs discipline status per contract in `dsh-8.md` headings.

## [0.0.85] - 2026-12-19
### Fixed
- **Full JS + Rust delete-guard parity across all 35 `hooks-guard-update` cases (`core/rules/command-policy.cjs`, `core/rules/guard-delete.cjs`, `native/forma-core/src/guard.rs`, `test/guard-hooks.test.cjs`):** fixed inline `node -e` / `python3 -c` / `perl -e` script extraction on unquoted args, checked move destinations vs sources (`mv notes.txt .forma/board/notes.txt` allowed while protected sources stay blocked), exempted `.forma/board/tmp` scratch, and added cross-platform 35-case JS + Rust parity tests to `test/guard-hooks.test.cjs`.

## [0.0.84] - 2026-12-19
### Fixed
- **Linux CI guard-delete & command-policy parity (`adapters/claude/hooks/guard-delete.sh`, `core/rules/command-policy.cjs`, `native/forma-core/src/guard.rs`, `test/guard-hooks.test.cjs`):** replaced `dirname` in `guard-delete.sh` with pure POSIX parameter expansion (`${0%/*}`) for minimal-PATH environments; blocked `find <mask> -delete` (`.`, `./`, `*`) in both JS and Rust `forma-core` while preserving `find build -delete`; allowed `git clean -fd <safe-path>` (e.g. `build/`) while keeping bare/dot/protected `git clean` blocked.

## [0.0.83] - 2026-12-19
### Added
- **Five Vectors Manifesto (`core/manual/{ru,en}/03-protocol/MANIFESTO.md`, `README.md`, `README.ru.md`, `five-nodes.md`):** documented the five guiding vectors of FormaMind (`Intent` visualization, `Spec` economy, `Kit` tooling cohesion, `Run` project templates & experience, `Core` whole-path integrity) and the depth-over-breadth evolution principle.
- **Zero-dependency Node.js `.po` toolkit (`templates/forma-wordpress-novamira/extensions/shared/scripts/{po_shift_check,tokenator_translator,loco-pipeline}.cjs`, `test/wp-po-tools.test.cjs`):** ported all 3 Python utilities to pure ASCII Node.js `.cjs` with 11 unit tests and removed all 6 `.py` files from the protocol repository (`0.0%` Python).
- **Parallel test runner as default (`scripts/check-release.cjs`, `scripts/test-parallel.cjs`, `package.json`, `.github/workflows/test.yml`, `test/release-check.test.cjs`):** enabled `test-parallel.cjs --all-suites` by default in `check-release.cjs` (with `--serial` / `--no-all-suites` opt-outs), added `resolveCargoBin()` (`PATH` + `~/.cargo/bin`), added `"test:parallel"` script, switched GitHub CI to `npm run test:parallel` (`FORMA_TEST_TMP=/dev/shm/forma-tmp`), and added `parseParallelFlag` unit tests.

### Changed
- **Dashboard & Core precollect acceleration (`adapters/claude/forma-adapter.cjs`, `adapters/claude/scripts/dashboard-view.cjs`, `core/dashboard/data/{board,spend}.cjs`, `core/board/core-precollect.cjs`):** replaced full `sync-engines --check` (`5.3 s`) inside Claude `formaRoles()` with direct `readPlugins()` (`~30 ms`, `~190x` faster); replaced O(N^2) regex scans in `board.cjs` with single-pass inverted indices + `forma-core board --json` (`8.6x` faster); eliminated 16x repeated card reads in `spend.cjs` (`13.1x` faster); wired `forma-core board --tally --json` into `core-precollect.cjs`.
- **HTML & Shell/PowerShell stack deduplication (`adapters/{claude,codex}/`, `scripts/installer/adapters.cjs`, `scripts/setup-ramdisk.ps1`, `claude-delivery.cjs`, `test/helpers/check-cases.cjs`):** removed duplicate `forma-grill-with-ui/page.html` copies from `claude`/`codex` adapters (delivered from single canonical `core/skills/` source), deduplicated `setup-ramdisk.ps1` (`4 -> 1`), thinned 7 Claude `.sh` hooks and Codex `guard-delete.ps1` onto `Node.js` / `forma-core`, and hardened `installZCode` to skip copying `config.json`.
- **Helper model routing (`core/scripts/archivist-sync.cjs`, `core/scripts/broker-sync.cjs`):** prioritized `subq:subq-savant-1.4` as Tier 1 in `archivist-sync.cjs` when `SUBQ_API_KEY` is present, and routed `Describer` vision selection dynamically via Broker free models instead of hardcoding a local model.

## [0.0.82] - 2026-12-19
### Fixed
- **OpenCode installer manifest & guard-matrix paths (`scripts/installer/verify.cjs`, `core/rules/guard-matrix.json`):** registered `opencodeExpect()` and `.opencode/forma-adapter.cjs` in `writeManifest()` and updated `opencode` guard-matrix evidence paths to installed `.opencode/` zone paths.
- **Dashboard runtime `config.json` hygiene (`.gitignore`, `adapters/*/plugins/forma-dashboard/`):** untracked accidental runtime `config.json` files containing temporary test paths and added `plugins/forma-dashboard/config.json` to `.gitignore`.
- **Clean-engine-files test (`test/clean-engine-files.test.cjs`):** accept `forma-hook.cjs` multiplexer alongside legacy `check-ready.sh`.

## [0.0.81] - 2026-12-19
### Fixed
- **Cross-platform ZCode guard-matrix evidence (`core/rules/guard-matrix.json`):** replaced Windows-specific `.forma/bin/forma-core.exe` evidence path in `zcode x clean-zone` with cross-platform `.zcode/plugins/forma-hooks/hooks/hooks.json`, fixing Linux CI installs.
- **Autonomous DSH role catalog check (`adapters/dsh/scripts/gen-roles.cjs`):** allow `gen-roles.cjs --check` to succeed when `.dsh/agents` is intact and neither `.forma/protocol` nor `.claude/agents` is present.
- **Board perf test (`test/broker-and-board-perf.test.cjs`):** updated `SELFTEST_CHECKS` IDs to `ready-selftest` and `route-regression-gate`.

## [0.0.80] - 2026-12-19
### Fixed
- **Fresh-project role generator fallback (`core/verify/gen-adapter-roles.cjs`):** added `.claude/agents` as a fallback canon directory in `defaultCanonDir()` when `.forma/protocol/skills/forma/core/agents-canon` is absent in standalone installed projects, fixing ZCode/DSH/Gemini mirror regeneration on fresh installs.
- **Board check registry & thin shim IDs (`core/board/checks/{ready-selftest,route-regression-gate,index,check-ready,route-regression}.cjs`, `core/dashboard/checks/{docs-privacy,root-clean}.cjs`):** aligned check `id` values to filenames (`ready-selftest`, `route-regression-gate`) and stripped `id` from backward-compatible thin shims.
- **Executor parity & CI test suite (`role-parity.cjs`, `test-zcode-adapter.cjs`, `dsh-8.md`, `zcode-8.md`, `test/`):** aligned remaining `extractor.md`/`verifier.md` references to `executor.md`, updated the `route-executor` golden snapshot for `tier: heavy|pro` model checks, and updated `forma-wordpress-novamira` and `extensions.test.cjs` assertions for `forma-template@1` and the `forma-hook.cjs` multiplexer.

## [0.0.79] - 2026-12-19
### Added
- **Unified Core Helper `Executor` & Zero-Token CLI Runner (`core/scripts/executor-run.cjs`, `core/agents-canon/executor.md`, `native/forma-core/src/guard.rs`):** merged `Extractor` and `Verifier` into one 3-mode Core helper (`suite | dossier | graph`, 5 nodes + 5 helpers = 10 entities) with a zero-token deterministic suite runner (`executor-run.cjs`) and 4 scoped write zones in Rust `guard.rs` + JS fallbacks.
- **OpenCode Harness Adapter (`.opencode/`, `skills/forma/adapters/opencode/`):** added full 6th engine adapter (75 files, 68 canonical roles, hybrid ESM `plugins/forma-hooks.mjs` bridging to `forma-hook-core.cjs` and native `forma-core guard`/`scrub`, read-only SQLite `opencode.db` spend reader, and 7-point registration across `engines.json`, `guard-matrix.json`, `skill-delivery.json`, `extensions.cjs`, `gen-adapter-roles.cjs`, `installer/adapters.cjs`, and `docs-audiences.json`).
- **Adapter Scaffolder CLI (`scripts/create-adapter.cjs`, `bin/forma.cjs`):** added `npx formamind create-adapter <id>` supporting `hooks` and `plugin` modes, generating 68 roles, `forma-adapter.cjs`, `verify-profile.cjs`, adapter tests, and registration snippets.
- **Native Rust `forma-core digest` & `board --tally` (`native/forma-core/src/digest.rs`, `board.rs`):** added pure-Rust FIPS 180-4 SHA-256 tree digest (`~28 ms` on 506 files) and `board --tally` (`6.36x` faster than JS with exact parity), wired into `tally.cjs`, `template-cli.cjs`, and `command-policy.cjs` (`cargo clippy --all-targets -- -D warnings`: 0 warnings, `cargo test`: 69/69 PASS).
- **Multi-Dialect Hook Multiplexer (`core/scripts/forma-hook-core.cjs`, `scripts/installer/adapters.cjs`):** consolidated 5 engine hook dialects behind one dispatcher, reducing `.claude/settings.json` from 10 processes/Edit to 1 multiplexer call and routing 100% of `.agents/hooks.json` through `forma-hook.cjs`.
- **Canonical Role Generator & UI Dashboard Package (`core/agents-canon/`, `core/verify/gen-adapter-roles.cjs`, `core/dashboard-app/`):** unified 68 canonical roles across all 6 adapters under one parameterized generator, and deduplicated `gemini`/`zcode`/`dsh` FormaMind UI plugins into a single `core/dashboard-app/` source with deterministic `build.mjs` (`-66,434` duplicate lines removed, `84/84` tests passing).
- **Bulletproof TUI Installer & Plugin Doctor (`scripts/lib/tui-prompt.cjs`, `scripts/installer/`, `bin/forma.cjs`):** replaced fragile raw-key prompts with CSI/SS3-safe, RU-layout-aware, atomic-render TUI controls (`multiSelect`, `singleSelect`, `confirm`, `Esc` back-navigation); modularized `bin/forma.cjs` (`1,690 -> 143` lines); added `forma plugin status | doctor | sync`; added `Broker` deploy-recipe HTTP health probing (`broker-sync.cjs` `services[]`, `broker.md` anomaly trigger #5).

### Changed
- **Performance & Tooling Optimizations (`broker-preset.cjs`, `ledger-parity.cjs`, `check-board.cjs`, `sync-engines.cjs`, `check-write-safety.cjs`, `plumb-run.cjs`, `test-parallel.cjs`):** accelerated `broker-preset --check` (`168x`), `ledger-parity` (`109x`), `check-write-safety` (`8.4x`), `check-board` (`3.3x`), `sync-engines --zones-only` (`3.16x`), and `docs-privacy` (`1.85x`); added `Does not take:` quotas + scrubbed catalog hash-cache + Stage-2 retry in `plumb-run.cjs`, LPT timing cache + `--all-suites` in `test-parallel.cjs`, `--write-mirror` in `run-catalog.cjs`, and `forma-template@1` manifest migration for `forma-wordpress-novamira`.
- **Instruction Slimming & Hygiene (`core/agents-canon/`, `forma-grill-with-ui/SKILL.md`, `templates/_scaffold/{en,ru}/config/RULES.md`):** compressed `kit.md`, `run.md`, `core.md`, `claude-8.md`, `dsh-8.md`, and `forma-grill-with-ui/SKILL.md` (`-92%`), replaced `scratch/<id>/` with `project/cards/card-NNN/work/`, unified `asset-describer.md`, cleaned `archivist.md`, moved `ENGINE-8-TEMPLATE.md` to `docs/`, and added bilingual `_scaffold/*/config/RULES.md`.

### Fixed
- **CLI, Hook & Extension Edge Cases (`card-subagent-spend.cjs`, `card-move.cjs`, `new-card.cjs`, `card-materials.cjs`, `run-model-override.cjs`, `extensions.cjs`, `zcode`):** fixed `agentId` parsing with `/`/`:`, auto-creation of `work/` in `new-card.cjs`, `tier: heavy|pro` resolution via `models.json`, ZCode `${ZCODE_PLUGIN_ROOT}` + `PostToolUse` `forma-core scrub` (`7/7 platform`), and Gemini target resolution in `extensions.cjs`.

## [0.0.78] - 2026-12-19
### Added
- **Constructive board & push gates (`core/board/card-move.cjs`, `scripts/forma-commit.cjs`, `core/board/core-precollect.cjs`):** added non-empty `## Result` check / auto-fill from `--note` and `Run` spend auto-hydration via `card-subagent-spend.cjs` on `--to intent`, deterministic attempt-budget refusal on `--to kit` return (`--force-budget` override), `--verify-push [--sha]` remote CI verdict reporting in `forma-commit.cjs`, and `extractor-runs.jsonl` telemetry logging + selftest assertion in `core-precollect.cjs`.

### Changed
- **Always-loaded instruction slimming (~40% fewer start tokens across 4 active engines):**
  - Compressed `intent.md` (`23.2 KB -> 10.8 KB`, `-53%`) and `spec.md` (`17.5 KB -> 9.6 KB`, `-45%`, pointing to `slice-batch.cjs`) across `claude`, `gemini`, `zcode`, `dsh`, and `qoder`, relocating rare procedures (access levels, `forma uninstall`, `project/extensions/`, graph/RAM-disk mechanics, `--verify-push`) into `on-demand/intent-housekeeping.md` with 100% `role-parity.cjs` parity.
  - Compressed `gemini-8.md` (`20.1 KB -> 8.6 KB`, `-57%`) and `zcode-8.md` (`21.5 KB -> 10.4 KB`, `-52%`), removing duplicated prose of active hooks and clearing all `rules-size.cjs` (`>20 KB`) warnings.

## [0.0.77] - 2026-12-19
### Added
- **Cross-platform OOM & Swap Guard (`native/forma-core/src/health.rs`, `core/scripts/dispatch-node.cjs`, `core/dashboard/data/nodes.cjs`):** added `forma-core health [--json]` using Win32 `GlobalMemoryStatusEx` FFI on Windows, `/proc/meminfo` on Linux, and `sysctl`/`vm_stat` on macOS (`<10 ms`, fail-open `OK | WARNING | CRITICAL | UNKNOWN`, exit `0`), wired wave concurrency preflight caps (`CRITICAL -> 1`, `WARNING -> 2`) into `dispatch-node.cjs`, and exposed `hostHealth` in Dashboard data slices.
- **Atomic PID-verified Leases & Locks (`core/scripts/lease-lock.cjs`):** added atomic `O_CREAT|O_EXCL` TSV locks (`<actor>\t<pid>\t<start_ms>\t<epoch_ms>`) with idempotent renewal, exit code `6` contention against live PIDs, and instant reclaim of dead-PID locks; integrated into `archivist-sync.cjs`, `broker-sync.cjs`, `auto-graphs.cjs`, and `card-move.cjs` (with fail-open fallback for minimal test sandboxes).
- **Documentation Ownership Registry & Unicode `#anchor` Validator (`docs-audiences.json`, `scripts/check-doc-audiences.cjs`, `scripts/check-release.cjs`):** classified 100% of tracked protocol `.md` files (`725/725`) across 6 audiences with an `agent-runtime` word budget (`maxAlwaysLoadedWords`), added Unicode/Cyrillic `#anchor` slug link verification (`\p{L}`), wired it into `check-release.cjs`, and fixed 13 broken local links across 8 files.
- **Template Tree Integrity & Consent Gating (`core/extensions/template-cli.cjs`, `test/template-cli.test.cjs`):** added `lstatSync` symlink rejection across `pack`/`check`/`apply`, deterministic CRLF/LF-normalized SHA-256 `treeDigest`, and declarative `requiredConsents` (`hooks`, `mcp`, `scripts`, `network`) enforced via explicit `--consent` even when `--yes` is passed.
- **Unified Recursive Zero-Eval Command Lexer & `cd-guard` (`native/forma-core/src/guard.rs`, `core/rules/command-policy.cjs`, `test/guard-hooks.test.cjs`):** added dialect-aware (`posix` vs `powershell`) ANSI-C `$'...'` decoding, heredoc body isolation/interpreter recursion, bounded subshell/wrapper analysis (`$()`, backticks, `env -S`, `sh -c`, `eval`), tainted variable tracking, and persistent-shell top-level `cd`/`pushd`/`Set-Location` blocking (allowing subshell `(cd ... && ...)` and `git -C ...`); deduplicated shell lexing across Claude, Gemini, ZCode, and DSH adapter hooks.
- **Batch Wave Slicer & Isolated `git worktree` Lanes (`core/board/slice-batch.cjs`, `core/scripts/worktree-lane.cjs`):** added single-pass batch card slicing with Plumb + Broker routing (`route-6` vs `route-7`) and isolated `forma-lane/*` git worktrees with `refuse-discard` dirty/conflict safety.
- **Zero-Token Runner Supervisor (`core/scripts/runner-vitals.cjs`, `core/dashboard/data/waves.cjs`, `core/dashboard/data/sections.cjs`):** added `.forma/living/runners/<id>.busy.json` tracking with `gen`-token cleanup protection, interactive `launch-prompt` hang detection, `work/` file-write activity checks, `CRITICAL` host-memory wedge deferral, and live `runnerVitals` telemetry inside Dashboard `waves.cjs`.
- **Parallel Test Runner & Isolated Lab Polygon (`scripts/test-parallel.cjs`, `core/scripts/lab-home.cjs`, `bin/forma.cjs`, `native/forma-core/src/guard.rs`, `test/lab-home.test.cjs`):** added longest-hint-first parallel test execution (`--jobs 4`, per-worker `FORMA_TEST_TMP`, `forma-core health` concurrency cap, JSON timings) with optional `check-release.cjs --parallel`, plus `forma lab create | teardown | status` (`.forma-lab-home` marker) and fail-closed `FORMA_LAB_GATE=1` write/shell boundary enforcement in `guard.rs`.

## [0.0.76] - 2026-12-18
### Added
- **Model-free pre-`Core` collector & unified helper telemetry (`core/board/core-precollect.cjs`, `core/scripts/helper-log.cjs`):** added zero-token pre-`Core` cycle digest generation (`.forma/living/core-precheck-<epic>.json`) triggered automatically in the background from `card-move.cjs --to close` near the cycle volume threshold, plus append-only secret-scrubbed JSONL logging for all helpers (`verifier-runs.jsonl`, `extractor-runs.jsonl`, `plumb-events.jsonl`, `broker-events.jsonl`, `describer-runs.jsonl`, `node-events.jsonl`).
- **Graph sanitizer & zero-dangling-edge enforcement (`core/scripts/graph-sanitize.cjs`, `core/scripts/build-kit-graphs.cjs`, `core/scripts/build-engine-graph.cjs`, `core/scripts/resources.cjs`):** relocated asset inventory and graph builders into `.forma/scripts/` with thin adapter shims; added model-free `describer-queue.json`, Describer v2 structured JSON contract, case-insensitive role linking, external module promotion, and mandatory `sanitizeGraph()` guaranteeing `dangling_edges === 0` across all 9 graphs.
- **Deterministic model resolver & `Broker` v2 (`core/scripts/broker-preset.cjs`, `core/scripts/broker-sync.cjs`):** added zero-token `broker-preset.cjs --resolve` (`fitness` -> `subscription > free > metered > external` + `overProvisioned`/`kindMismatch` audit) and `broker-index.json` v2 (`activeEngine`, `enginesHealth`, `nodeOptimality`, `incidents`, `registrySync`), reserving the `broker` LLM helper strictly for anomalies.
- **10-section `Archivist` schema & completeness telemetry (`core/scripts/archivist-sync.cjs`):** introduced canonical ordered `SECTIONS_SCHEMA` (`01-analytics` .. `10-template`) with per-section subsections, article merge rules, factual grounding contract, chunk checkpointing, lock pending-flag handoff, and per-section `completenessPct` metrics.
- **Multi-engine Project Templates CLI (`bin/forma.cjs`, `core/extensions/template-cli.cjs`, `core/manual/{en,ru}/02-setup/TEMPLATES.md`):** added `forma template list | check | pack | apply` with `forma-template@1` manifest validation, secret-scrubbing checks, and multi-engine synchronization via `project/extensions/template/` + `extensions.sync()`.
- **Dashboard data spine for 5 nodes, 6 helpers, live waves, and 10 sections (`core/dashboard/lib/forma-roles.cjs`, `core/dashboard/data/{helpers,waves,sections,nodes,models}.cjs`, `core/dashboard/generate.js`, `adapters/{gemini,zcode,dsh}/plugins/forma-dashboard/src/server/`):** exposed unified JSON slices for all 5 nodes, all 6 helpers (including `Verifier`), live wave progress/blockers, and 1:1 10-section project health across web and MCP dashboards.
- **Constructive `Plumb` & route gates (`core/board/checks/plumb-reading.cjs`, `kit-completeness-gate.cjs`, `guard-route-transition.cjs`, `core-integrity.cjs`):** enforced non-empty `## Kit` and `Plumb` / `Plumb not called` on live `route-5`/`route-6`/`route-7` cards, wired `guard-brief-freeze` into board checks, and extended `core-integrity.cjs` `ENGINE_FREE_DIRS` to `.forma/plumb` and `.forma/scripts`.

### Changed
- **2-stage `Plumb` payload optimization & native Rust scrub fast-path (`core/plumb/plumb-run.cjs`, `core/scripts/plumb-scrub.cjs`, `native/forma-core/src/scrub.rs`):** eliminated duplicated catalog text and 46x `noul` blowup via 2-stage `topTwo` `noul` with full `Takes / Does not take`, word-boundary criterion compaction (`520` chars), `48 KB` preflight budget, single-file local fallback catalog (`.forma/living/plumb-catalog-<engine>.md`), `plumb-events.jsonl` telemetry into `core-trend.cjs`, and native `forma-core scrub --format plumb` with `VARS/*.md` parity.
- **Node & helper instruction slimming and 4-engine parity (`adapters/{claude,gemini,zcode,dsh}/agents/`):** compressed `kit.md` by ~56% (extracting `on-demand/kit-return.md` and `kit-route4.md`), aligned all 24 helper role files (`extractor`, `verifier`, `archivist`, `broker`, `plumb`, `asset-describer*`) and `role-parity.cjs`, restored missing Epic 1-9 prompts in DSH `intent-goal-opening.md`, wrote engine-native `spend-line.md` for Gemini/ZCode/DSH, and converted 17 shared `.claude/scripts/*` files to thin wrappers over `.forma/scripts/`.
- **Core installer (`bin/forma.cjs`, `core/verify/verify-install.cjs`):** `installCore` now installs `CORE/scripts` into `.forma/scripts/`, preserves `.forma/bin/forma-core.exe`, and wires `node .claude/hooks/guard-delete.cjs` and `guard-core-cycle.cjs` in Claude settings.

### Fixed
- **Native Rust `guard.rs` & 4-engine JS guard parity (`native/forma-core/src/guard.rs`, `adapters/*/hooks/`):** fixed false redirection triggers on `=>` / `->`, restricted `node -e` / `python -c` write flags to scripts containing write/delete APIs, blocked `card-move --to (done|close|accept|core-close)` for `Run` and `Verifier`, tightened `dispatch-node.cjs` script-position checks, and added `PowerShell|pwsh` + `SessionStart`/`PostToolUse` hooks in ZCode.
- **Automatic Gemini token/duration hydration & nested cache bug (`core/board/card-move.cjs`, `core/dashboard/data/dialog.cjs`, `adapters/gemini/scripts/sync-ledger.cjs`):** allowed `cache_write == null` in `card-move.cjs`, made `--duration-ms` optional with transcript/cache fallback, passed `cwd: projectRoot` in `dialog.cjs`, and resolved project root upwards in `sync-ledger.cjs`.
- **Archivist Markdown table corruption & Describer classification (`core/scripts/archivist-sync.cjs`, `core/scripts/resources.cjs`):** fixed `normalizeMdSpacing` splitting Markdown tables with blank lines, whitelisted `FORMA_RES_*` from secret scrubbing, fixed `[, 'other'][0]` (`undefined` class) in `resources.cjs`, and pruned stale `skip_dirs` entries.

## [0.0.75] - 2026-12-18
### Added
- **Native zero-dependency Rust core (`native/forma-core/`):** built a pure-`std` Rust CLI binary (`forma-core` / `forma-core.exe`, ~640 KB, 48 unit tests, 0 clippy warnings) implementing four subcommands: `guard` (`PreToolUse` write-boundary & destructive shell lexer + secret scanner), `scrub` (prohibition-17 external model payload scrubber), `board` (single-pass full-board structural scanner), and `index` (markdown indexer). Wired into all four active adapters (`Gemini/Antigravity`, `Claude Code`, `ZCode`, `DeepSeek Harness`) with automatic JS fallback (`FORMA_DISABLE_NATIVE=1`).
- **Dedicated `Verifier` helper & `run-protocol-rust` role across all active engines (`adapters/{claude,gemini,zcode,dsh}/agents/`):** split read-only verification (`verifier.md`) from `Core` execution and added `run-protocol-rust.md` for native core work; updated `core.md` and `*-8.md` rules across all 4 engines.
- **Atomic cycle closing (`core/board/core-close-cycle.cjs`):** added a single atomic command for `Core` cycle closure with built-in selftest (`21/21`), preventing partial epic closeouts.
- **Gemini/Antigravity hook multiplexer & Constructive Start-Gate (`adapters/gemini/hooks/forma-hook.cjs`, `guard-send-message.cjs`, `plugins/forma/plugin.json`, `mcp_config.json`):** consolidated `PreToolUse` hooks through `forma-hook.cjs` (native `forma-core` fast-path + JS fallback), added one-shot `PreInvocation` start-gate auto-injection, `guard-send-message.cjs`, real active-card + §4 position marker checks in `guard-subagent-card.cjs`, and `antigravityModelMap` support in `engines.cjs`.
- **ZCode & DeepSeek Harness constructive guard parity (`adapters/zcode/hooks/guard-write-boundaries.cjs`, `adapters/dsh/plugins/forma-dashboard/lib/engine/lib/native-guard.mjs`, `core/rules/guard-matrix.json`):** upgraded ZCode from 1/7 to 6/7 `platform` guards and DSH `kit-scope`/`credentials` to `platform` guards.
- **Standalone Adapter Authoring Playbook & OpenCode Harness Blueprint (`docs/ADAPTER.md`, `docs/ADAPTER.ru.md`, `core/manual/{en,ru}/03-protocol/ENGINE-CONTRACT.md`):** rewrote `ADAPTER.{md,ru.md}` into a 5-phase engineering guide with Appendix A (ready-to-use OpenCode Harness `.opencode/` blueprint and starter prompt) and synchronized `ENGINE-CONTRACT.md` to 10 contracts.
- **ZCode & DSH FormaMind UI plugins (`skills/forma/adapters/{zcode,dsh}/plugins/forma-dashboard/`, `marketplace.json`, `config.json`, `bin/forma.cjs`):** bundled ZCodeApp (`0.2.7-dev`) inside the ZCode local plugin marketplace (`forma-local`) and migrated DSH from legacy `bundle/` to `plugins/forma-dashboard/`.
- **Dashboard Layer 5 prototype widgets & Production Card Life Path across UI plugins (`0.2.7-dev` ZCode / `0.3.3-dev` Antigravity):** added the 10-panel Layer 5 summary strip on the **Dashboard** tab (with lazy-load re-render on `graphs`/`forma`/`production`), **Production** card Life Path modal (`lifePathOf` + Archivist/Describer/Broker contour tracking), and full **Kanban** parity with the web dashboard (`routeDates`, `routeLines`, `historySpend`, card links graph, facet filter chips, goal pills, lane grouping, and `byEngine` compact spend).

### Changed
- **Shared core scripts relocated (`core/scripts/`):** moved 14 shared protocol scripts out of `.claude/scripts/` into `.forma/scripts/` (`core/scripts/`), decoupling `Gemini`, `ZCode`, and `DSH` adapters from Claude-specific script paths.
- **Board performance (`core/board/check-board.cjs`, `card-move.cjs`):** added single-pass `BoardSnapshot` cache and fast `--card` mode in `card-move.cjs` (~11x faster per transition).
- **Antigravity FormaMind UI plugin updated (`skills/forma/adapters/gemini/plugins/forma-dashboard/`, `0.2.0` -> `0.3.3-dev`):** synced Kanban parity, Production Life Path modal, Dashboard Layer 5, light `production`/`forma` on-demand loading (`forma_engine`, `forma_law`, `production_card`), and unified `resolveWorkspace` priority without overwriting existing `config.json`.

### Fixed
- **Board, hook & transport fixes (`check-ready.cjs`, `guard-route-transition.cjs`, `unlock-delete.cjs`, `guard-write-boundaries.cjs`, `guard-core-cycle.cjs`, `stop-names.cjs`, `approval-parity.cjs`, `sync-ledger.cjs`, `dispatch-node.cjs`):** quote-aware `;` parser in `check-ready.cjs`; direct `route-0`/`1`/`2` transitions; step-indexed one-shot `unlock-delete.cjs` replay fix; quote-aware shell lexer in `guard-write-boundaries.cjs`; exact `Core` node matching in `guard-core-cycle.cjs`; `file://`/code-fence stripping in `stop-names.cjs`; Antigravity transcript support in `approval-parity.cjs`; token hydration in `sync-ledger.cjs`; `opencode/` CLI transport in `dispatch-node.cjs`.
- **Dashboard & Economy data accuracy (`card-parser.mjs`, `broker-data.mjs`, `project-data.mjs`, `payload.mjs`, `views-extra.js`):** added `RETURN_LOOSE_RE` and `RETURN_TO_RE` return matching (without prose false positives), hatched `unknown` ring segment and measured share labels in Economy, honest per-attempted-card duration caption, `tocPages`/`pagesTotal`/`missingPages`/`unlistedPages` documentation counts, reconciled `archivist` queue vs declared counters, per-epic cycle `seq` / `numberedByEpic` markers, and `roleUsageOf` separation of catalog addresses vs prose.

## [0.0.74] - 2026-12-13
### Added
- **FormaMind Antigravity UI plugin 4-tab modernization (`skills/forma/adapters/gemini/plugins/forma-dashboard/`):**
  - **Dashboard:** 4-layer executive panel (5 KPI cards + SVG progress ring, clickable 5-node pipeline, Action Center, `2x5` 10-epic map with Kanban filter sync, 4 project maturity bars, cycle rhythm bar chart & engine token donut).
  - **Economy:** 4-layer economy view (5 economy pulse KPIs, engine donut + node returns chart, interactive `epics | goals | cards` breakdown, Broker Arsenal with 3-tier ladder & `used | all` model filter).
  - **Interview:** YouTube-style rubric catalog (5 system categories with `X/5` coverage + custom rubrics, search, `all | anchor | draft` filters, 16:9 SVG/lazy-cover cards) and on-demand reader with clickable timeline (`read_text kind=interview`).
  - **Goals:** 10-goal portfolio (`2x5` custom layout, status filters, search, inline subgoals with `>3` accordion) and on-demand modal (`read_text kind=goals`, 4 tabs: Passport, Tasks, Cycles, Raw `GOAL.md`).
  - **Widget & tab cleanup:** moved `Project structure` exclusively to the 10th tab (renamed to `Project` / `Проект`) and `Cards`, `Journal`, `Thresholds` to `Production`.
- **Antigravity plugin downgrade & devLock protection (`bin/forma.cjs`):** `installAntigravityPlugin` now refuses to overwrite an installed `forma-dashboard` with an equal/older `formaProtocolVersion` or when `"devLock": true` is set (unless `FORMA_ALLOW_PLUGIN_DOWNGRADE=1`).

### Fixed
- **Archivist draft retirement (`skills/forma/adapters/claude/scripts/archivist-sync.cjs`):** retire promoted section drafts after consolidation so processed drafts do not linger in `.forma/living/archivist-drafts/`.

## [0.0.73] - 2026-12-13
### Added
- **Antigravity FormaMind Dashboard plugin bundled in protocol (`skills/forma/adapters/gemini/plugins/forma-dashboard/`, `bin/forma.cjs`):** shipped clean self-contained `forma-dashboard` source with 10 tabs (`Dashboard`, `Economy`, `Interview`, `Graphs`, `Goals`, `Forma`, `Kanban`, `Production`, `Documentation`, `Project template`), live Broker index panel, interactive Graph canvas, nested `_toc.json` docs + Archivist drafts book, and `Project template` (`k:template`, `ROUTE.md`, `goal-template`, `experience/`, `10-template/`) view; `init --engines gemini` automatically installs/updates the single global `~/.gemini/config/plugins/forma-dashboard/` instance (with explicit `npx formamind antigravity-plugin` shortcut) without creating per-project duplicates or name collisions.
- **Broker, Describer, and Archivist auto-contours (`skills/forma/adapters/claude/scripts/{broker-sync,archivist-sync,resource-scanner,resources,auto-graphs}.cjs`, hooks, roles):** added model-free CLI/catalog scanner (`broker-sync.cjs`) with 3-tier fallback and host-only `.env` scanning (`safeHostOnly`), model-free 10-section Archivist documentation queue (`archivist-sync.cjs`) with privacy gating and nested `_toc.json` generation, and background hook triggers across `intent-start.sh`, `post-invocation.cjs`, and `card-move.cjs`.
- **10th epic `template` support (`templates/_scaffold/{en,ru}/config/PROJECT.md`, `skills/forma/core/i18n/registers.cjs`, `skills/forma/core/board/`):** added `template` (`Project template`, `soft` speech mode) across scaffolds, register generator, and board/graph checks.

### Fixed
- **Register generation on fresh installs (`skills/forma/core/i18n/registers.cjs`):** ensured `template` has a declared default mode and removed leaked project `registers.json` state so `demo-offer` install checks stay green for all languages.

## [0.0.72] - 2026-12-12
### Added
- **Claude & Gemini constructive protection parity (`bin/forma.cjs`, `adapters/claude/hooks/`, `adapters/gemini/hooks/`, `core/rules/guard-matrix.json`):** wired `guard-kit-scope.cjs` (`PreToolUse`), `check-credentials.sh` and `check-clean-zone.sh` (`PostToolUse Write|Edit`) into `CLAUDE_HOOKS`; extended `guard-run-boundaries.cjs` to block unauthorized `Write`/`Edit` on `AGENTS.md`, `CLAUDE.md`, `GOAL.md`, and `protected-paths.json`; added Gemini parity hooks (`guard-write-boundaries.cjs`, `check-write-safety.cjs`, `stop-names.cjs`) with `test-guard-write-boundaries.cjs` and `guard-run-boundaries.test.cjs`; moved all 7 guard cells for `claude` and `gemini` to `platform` in `guard-matrix.json`; updated `guard-subagent-card.cjs` for dynamic role-catalog lookup and `post-invocation.cjs` for actual spend recording.
- **Constructive transition, helper & Broker gates (`core/board/card-move.cjs`, `adapters/claude/scripts/dispatch-node.cjs`, `adapters/claude/scripts/broker-preset.cjs`):** added `kit-completeness-gate` and `Broker` resource-trail verification on `--to run` (ordered `Plumb -> Role -> Kit/Broker`) plus `tally.cjs` summary on `--to core-close`; added `harness_presets.*.active_preset` resolution, `broker-preset.cjs` preset audit/repair, strict JSON and `--out-file` checks for `Extractor`/`Describer`, automatic `docs-privacy.cjs` post-check after `Archivist`, and updated CLI permission flags.
- **Naming & test alignment:** unified `Asset Describer` to `Describer` (`i18n`, `caveman`), updated `route-stage.cjs` and `cycle-report.cjs` for optional `HH:MM` stage timestamps, refreshed `engine-map-snapshot.json` and golden test expectations (`checks-output`, `card-move.test.cjs`).

## [0.0.71] - 2026-12-11
### Added
- **Four new core skills (`core/skills/{safe-anything,deslop-please,tool-pruning,ui-verify}/SKILL.md`, delivered byte-identical to every adapter `skillsDir`):** `safe-anything` - security and supply-chain audit for agent configurations (primary command `npx safe-anything .`, manual fallback for unpinned npx MCPs, plain-text tokens, overly permissive flags, credentials-zone/docs-privacy parity); `deslop-please` - architectural anti-slop review from *A Philosophy of Software Design* (`module-cycle`, `shallow-module`, `tangle`, `field-leak`, redundant wrappers, dead code, excessive comments, over-engineering); `tool-pruning` - context and tool-surface discipline (load only task-relevant tools/MCPs/skills, reuse project knowledge over repeated scans, break failure loops via attempt budgets); `ui-verify` - structured UI verification across light/dark themes and desktop/tablet/mobile viewports with an accessibility/contrast tree, writing a machine-readable `report.json` for the gate and verdict.
- **Adapter registration and role wiring (`adapters/claude/forma-adapter.cjs`, `adapters/{claude,gemini,dsh,qoder,zcode}/agents/`):** registered all four skills in `templateSkills`; wired `uses:`/`skills:` frontmatter - `run` gets all four, `core` gets `safe-anything` and `deslop-please`, `kit` and `spec` get `tool-pruning`, `broker` gets `safe-anything` and `tool-pruning` - and regenerated every engine mirror from the canonical Claude roles.

## [0.0.70] - 2026-12-11
### Added
- **SubQ Decisions fallback & compact Plumb payload (`core/plumb/plumb-run.cjs`, `adapters/claude/scripts/external-model-bridge.cjs`):** added `subq` (`/v1/systemone`) support and `subq/subq-snap-1.3` pricing to `callDecisions()`, removed duplicate role catalog text so Plumb stays well within TypeSafe's 32k per-question limit, added automatic `typesafe -> subq:subq-snap-1.3` fallback, and emitted `broker_alert` on bridge fallbacks.
- **Broker automatic triggers (`adapters/{claude,dsh,gemini,qoder,zcode}/agents/broker.md`):** documented the three mandatory Broker trigger points (on external bridge failure/fallback, at `Kit` model selection, and in the Economy summary).

## [0.0.69] - 2026-12-11
### Added
- **Run role guard (`core/rules/guard-run-role.cjs`, `test/guard-run-role.test.cjs`):** added a shared protocol gate verifying that `## Kit` specifies a non-placeholder `Role` whose profile exists in the role catalog (`.claude/agents/`, zone `agents/run/`, or `project/extensions/`), with exemptions limited to `route-0`, `route-4`, and `--allow-no-role`.
- **Board, dispatcher, and hook enforcement (`core/board/card-move.cjs`, `adapters/claude/scripts/dispatch-node.cjs`, `adapters/claude/hooks/guard-run-boundaries.cjs`):** blocked `--to run` transitions and `--node Run` dispatches without a valid role, auto-loaded the resolved role profile into the `Run` prompt, and blocked direct agent CLI invocations (`opencode run`, `claude -p`, `qwen`, `codex`) bypassing `dispatch-node.cjs`.

## [0.0.68] - 2026-12-10
### Added
- **Core `caveman` skill (`core/skills/caveman/SKILL.md`, `adapters/{claude,codex}/skills/caveman/`):** added a shared English-only token-saving skill with `Lite`, `Full`, and `Ultra` intensity levels while preserving code blocks, file paths, card schemas, discrepancy addresses, and `stop-names` invariants.
- **Per-node `caveman` defaults across all engine adapters (`adapters/{claude,gemini,dsh,qoder,zcode,codex}/`):** wired `caveman` into role frontmatter (`uses:` / `skills:`) and role instructions — `Full` by default for `Spec`, `Kit`, `Run`, `Core`, and `Archivist`; `Ultra` by default for templated/technical/mechanical roles (`Plumb`, `Broker`, `Extractor`, `Asset Describer`, `run-*`); and switchable `Lite`/`Full`/`Ultra` on human request for `Intent` (normal `human-register` by default).
- **Adapter `templateSkills` registration (`adapters/claude/forma-adapter.cjs`):** added `caveman` to `templateSkills` so core-vs-project skill classification recognizes it as a core template skill.

## [0.0.67] - 2026-12-09
### Added
- **Broker resource helper (`adapters/*/agents/broker.md`, `i18n/messages/{en,ru}.json`, `spec.md`, `kit.md`):** added the fifth auxiliary helper `broker` (`omitClaudeMd: true`, low-effort cheap model) in the `Spec` zone across all five engine adapters, zone rules/generators (`gemini-8.md`, `zcode-8.md`, `gen-roles.cjs`), and i18n (`gpa.delegate.broker`, `gpa.display.broker`).

### Fixed
- **Route-6 Spec-to-Run handover (`core/rules/guard-route-transition.cjs`, `core/board/card-move.cjs`, `test/route-transition-guard.test.cjs`):** allowed `Spec` to hand a `route-6` card with a filled `## Kit` straight to `Run` without passing through `Kit`.

### Changed
- **Remove `haiku` outside the Claude zone (`adapters/{gemini,dsh,qoder,zcode}/`, `i18n/`, `templates/`, `bin/forma.cjs`):** renamed `asset-describer-haiku` to `asset-describer` (and removed the duplicate in Gemini in favor of `asset-describer-gemini`), updated generators, i18n keys, scaffold/WordPress presets, and tests while keeping `haiku` exclusively in the Claude adapter.

## [0.0.66] - 2026-12-09
### Fixed
- **ZCode adapter test resilience on legacy/minimal `PROJECT.md` (`adapters/zcode/tests/test-zcode-adapter.cjs`):** added fallback `PROJECT.md` (with `k:routes.node_defaults`) and `models.json` fixtures for `probeProject()`, binding tests, and `engineSettings`, plus an early return in the live `spec.md` check when `models.json` is absent.
- **Seed missing `project/config/models.json` on `init` (`bin/forma.cjs`):** when `project/` already exists without `project/config/models.json`, `init` now copies the default `models.json` from the language scaffold without overwriting an existing registry.

## [0.0.65] - 2026-12-09
### Changed
- **Intent dialogue speech rule (`adapters/*/agents/intent.md`, `skills/human-register/SKILL.md`):** added the "No unrequested technical plumbing" rule so `Intent` reports state and outcomes in plain human language by default without naming internal scripts, CLI flags, shell commands, or service paths unless requested, blocked, or required by a card's criterion.

## [0.0.64] - 2026-12-09
### Fixed
- **ZCode adapter test resilience (`adapters/zcode/tests/test-zcode-adapter.cjs`):** upserts the temporary `run`/`zcode` binding in-memory when a project's `models.json` omits it, instead of failing with `Run must follow the substituted binding`.

### Changed
- **Retired engine folder cleanup (`scripts/layout/clean-engine-files.cjs`):** `cleanEngineFiles` now settles and removes leftover retired engine zones (`.kimi`, `.minimax`) on update, archiving any non-manifest files into `project/source/engine-archive-<stamp>/`.

## [0.0.63] - 2026-12-08
### Fixed
- **Subagent card guard (`adapters/gemini/hooks/guard-subagent-card.cjs`, `i18n/messages/{en,ru}.json`):** updated the denial prompt when `invoke_subagent` is called without a card reference to instruct opening or naming a card first.

### Changed
- **Protocol source English-only cleanup:** translated remaining Russian comments and metadata strings to English across dashboard stylesheets (`base.css`, `panels.css`), `forma-grill-with-ui/page.html` (and its `claude` / `codex` adapter mirrors, keeping `ru` UI dictionary entries intact), `.env.example` templates, `adapters/gemini/plugin.json`, and `dashboard/graphify.config.json`.

## [0.0.62] - 2026-12-08
### Added
- **Standalone DSH (`DeepSeek Harness`) agent catalog (`adapters/dsh/agents/`):** shipped 66 DSH-native role files (`intent`, `spec`, `kit`, `run`, `core`, `plumb`, `archivist`, `on-demand/`, `run/`) with `.dsh/` paths and `dsh` `nodeModels` frontmatter directly in the DSH adapter, matching `claude`, `gemini`, `qoder`, and `zcode`.

### Changed
- **Autonomous DSH role generator & installer (`gen-roles.cjs`, `bin/forma.cjs`, `engine-to-protocol.cjs`, `verify-profile.cjs`, `test-dsh-adapter.cjs`):** `gen-roles.cjs` now operates autonomously in-place on `.dsh/agents/` (`--from-claude` kept optional, `--print-paths` emits target-relative paths); `installDsh` copies `adapters/dsh/agents/` directly without requiring `.claude/agents/`; updated `engine-map-snapshot.json` (`1315` files) and installer lifecycle tests.

## [0.0.61] - 2026-12-08
### Added
- **Automated resource registry & graph pipeline (`resources.cjs auto`):** added `auto [--no-vision] [--n N]` running `sort -> inventory -> describe` (0 tokens), optional vision captioning via `service_roles["asset-describer"]` (free `opencode/subq-savant-1.4-free` CLI first, automatic fallback to `opencode-go/hy4-flash` bridge via `external-model-bridge.cjs` with `imagePaths` base64 support, or local `batch.json` hint for `flash_lite`), and `build-kit-graphs.cjs --only resources`.
- **Automatic board & graph triggers:** wired lightweight `resources.cjs auto --no-vision` into `new-card.cjs`, `card-move.cjs` (`--to intent`), and `auto-graphs.cjs`, and full `resources.cjs auto` into `card-move.cjs` (`--to accept`, `--to core-close`).
- **Kit & Run resource graph rules (`kit.md`, `run.md`):** documented across all engine adapters that `Spec` only slices, while `Kit` and `Run` query `graph-query.cjs find <key> --type asset` / `--graph central` to reuse existing assets and prompts and register new ones via `resources.cjs register`.
- **Cross-engine `archivist` parity:** added `archivist.md` (`SubQ Savant 1.4` documentation audit role) across `claude`, `qoder`, and `zcode` adapters alongside `gemini`.

## [0.0.60] - 2026-12-08
### Added
- **Manual section `10. Project template` (`10-template/README.md`, EN + RU):** documents `_scaffold`, companion template plugins, template versioning in `PROJECT.md`, and `ENGINE-8-TEMPLATE.md`.
- **10-section `project/docs/` layout & Epic 2 instructions (`intent-documentation.md`, `02-structure/README.md`, `_scaffold/{en,ru}/docs/`):** aligns `project/docs/` with the ten manual areas (`01-analytics/` through `10-template/`), each with its own `_toc.json` and `README.md`, driven by closed-cycle `## Result` zones.
- **Epic formation prompts & rules (Epics 1–9):** added structured formation prompts and rules to `intent-goal-opening.md` and all 18 `_scaffold/{en,ru}/goals/goal-*/GOAL.md` templates (multi-agent/multi-model analytics, experience-growing documentation, engine/route efficiency, source resources, project balance boundaries, interview style, production segments, competence/audience rules, and product end-image feeding section 10).
- **4-preset operating tiers & `FORMA_RES_*` resources:** added `harness_presets` (`default`, `tier2`, `tier3`, `custom`) with a 5x4 matrix in the **Models** dashboard, project-configurable scaffold presets in `_scaffold/{en,ru}/config/models.json`, safe-by-default `resource-scanner.cjs` reading `FORMA_RES_*`, and `archivist` service role on SubQ Savant 1.4.

### Changed
- **Dashboard navigation & docs tree:** moved **Roles**, **Models**, and **Engine Map** inside **Settings** sub-navigation; removed the top-level **Form** (`nodes`) tab; preserved user open/close state of Documentation TOC groups across SSE rebuilds (`docs.js`).
- **Node defaults (`gemini`):** updated `gemini` adapter/rule defaults to `gemini-4-hydrogen` (`medium` for `Intent`/`Kit`, `high` for `Spec`/`Core`, `low` for `Run`).

## [0.0.59] - 2026-12-08
### Added
- **Root hygiene & documentation privacy in board checks (`.forma/board/checks/index.cjs`):** moved `root-clean.cjs` (with `--fix` cleanup) and `docs-privacy.cjs` into the board check registry so `card-move.cjs`, card hooks, `sync-engines --check`, and `Core` cycle closing all enforce a clean root and secret-free documentation automatically.
- **Default `STRUCTURE.md` in `_scaffold/{en,ru}/config/`:** fresh `forma init` projects now receive `project/config/STRUCTURE.md` documenting deliverables, `project/cards/card-NNN/work/` runner scratch isolation, and root hygiene rules; referenced in `AGENTS.md` §6.
- **Dashboard `.env` auto-detection:** `data/models.cjs` automatically surfaces any `*_API_KEY` from `.env` in the **Models** tab alongside registered `api_providers`.

### Changed
- **Claude adapter defaults:** set `Intent`, `Spec`, `Kit`, and `Core` to `claude-sonnet-5-5` (`medium`) and `Run` to `claude-haiku-5-5` (`medium`) across `forma-adapter.cjs`, `claude-8.md`, and node agent frontmatters.

## [0.0.58] - 2026-12-08
### Added
- **Models & Roles dashboard tabs:** added `data/models.cjs`, `web/js/models.js`, `data/roles.cjs`, `web/js/roles.js` with harness onboard `nodeModels` switcher, service roles outside the 5 nodes (`plumb`, `extractor`, `asset-describer`), default model selection priority banner, API provider key status, and task profiles.
- **Technical documentation privacy gate:** added `.forma/dashboard/checks/docs-privacy.cjs` scanning `project/docs/` and `.forma/manual/` against live `.env` / `credentials.md` secrets (via `plumb-scrub.cjs`) and common API/private key patterns without printing secret values.
- **Manual section `01-analytics` (EN + RU):** added `providers-and-models.md`, `subq.md`, and `typesafe.md` documenting API provider registration, default model selection priority, TypeSafe AI (`/v1/systemone`), and SubQ AI (`SubQ Savant 1.4` 4M context + `SubQ Snap 1.3`).
- **Universal engine discovery & availability:** added `engine-presence.cjs --discover` / `--init` and `model-catalog.cjs --available`.

### Changed
- **Plumb external executor (`plumb-run.cjs`, `external-model-bridge.cjs`, `plumb-switch.cjs`):** added direct TypeSafe AI `/v1/systemone` (`TYPESAFE_API_KEY`) and SubQ support alongside OpenRouter, reading provider/model/envKey dynamically from `project/config/PROJECT.md` (`routes.plumb_model`).
- **Gemini adapter defaults:** set `gemini-4-hydrogen` across all five nodes (`Intent` and `Core` at `medium`, `Spec`, `Kit`, and `Run` at `low`); updated `plumb` to `gemini-4-hydrogen` (`low`) and `extractor` to `gemini-flash-lite` (`low`).
- **Live dashboard config sync:** `serve.js` now watches `project/config/{models.json,PROJECT.md}`, `.env`, `.forma/engines.json`, and `*/forma-adapter.cjs`; `data/models.cjs` invalidates `require.cache` before reading adapter `nodeModels`.

## [0.0.57] - 2026-12-08
### Added
- `AGENTS.md` §1 defines the **Minimal Core** (five invariants under every route), §3 formalizes the external CLI spend format (`unknown tokens` / `unknown s` or ledger-captured values), §5 unifies the threshold for small mechanical work (`route-0`, `route-4`, short mechanical exception), and §6 states that role/adapter mirrors are generated from the canonical source.
- `test-gen-gemini-roles.cjs` adds explicit `layer: project` fixture checks for `run-site-build.md` and `run-dsh-plugin.md`.

### Changed
- Reworked `README.md` and `README.ru.md` around the five-node architecture, base laws, nine operational zones (epics), project templates, and structured basic + varied install/update matrices for `0.0.56+`; aligned the `Spec` criterion row with `AGENTS.md` §1 (`completely`).
- Synchronized `run-protocol-docs.md` bodies across Claude and ZCode to host-neutral paths and synced engine updates into the protocol core/adapters.

### Fixed
- `spend-line.cjs` (`ATTEMPT_FORMAT_RE`) now accepts `unknown s` alongside numeric seconds, stopping false `attempt-format` board findings on external-runner lines.
- `card-move.cjs` adds a soft `gitHeadExists()` guard around post-write board checks so unborn-HEAD repositories do not fail on git-based scans.

## [0.0.56] - 2026-12-07
### Fixed
- `forma update` now rebuilds role mirrors for all installed engines and cleans stale role mirrors (including `.dsh` and Gemini mirrors) even on narrow updates.
- `sync-engines.cjs` adds `--zones-only` / `--rules-only` so `verify-install.cjs` and `project-checks.cjs` (`ready.parity_drift`) report project board findings separately without marking an intact installation as broken.
- `gen-gemini-roles.cjs` updates the `run-image-series.md` protected literal to the host-neutral `.forma/skills/` convention instead of restoring stale `.claude/skills/` paths.
- ZCode adapter clean-zone fixes (`deepseek-v4.1-flash.md`, `run-python-settings.md`) and compacted `zcode-8.md` (<20 KB); Gemini `Run` adapter profiles synced (`run-python-http-api.md` added, drifted profiles aligned).

### Added
- `test/install-lifecycle.test.cjs` and expanded `test/verify-install.test.cjs` covering stale mirror cleanup on update, board-finding separation, and `--zones-only` rule drift detection.

## [0.0.55] - 2026-12-07
### Added
- the README pair (`README.md`, `README.ru.md`) documents the installation and update variants: the
  interactive and non-interactive install, the pinned version, the offline tarball, the git clone and the
  Claude Code plugin; the DeepSeek Harness profile step; the update matrix (`--all`, the same-version
  refresh, the blocked downgrade, the plugin's "Update Forma"), `uninstall`, `extensions` and the
  post-install checks.

## [0.0.54] - 2026-12-07
### Fixed
- `fixTraces` no longer normalizes whitespace: it removes only card and measurement traces, so a trace-free
  file stays byte-identical - trailing spaces and code spacing included - and a whitespace-mangled tree cannot
  pass as "fixed"; the damage the earlier run left behind is recognised instead of hidden.
- the release check's corruption scan catches a word glued straight onto an engine-zone path: a swallowed space
  before `.claude`, `.forma`, `.devtool`, `.dsh`, `.agents`, `.zcode`, `.qoder` or `.codex` is reported as
  damage, while the honest clean tree still scores zero.
- the protocol template is de-identified again: the carried capability prober, the dashboard probe wrapper,
  the DSH bundle readme and the guard matrix no longer name project cards or task slices.
- the fresh install: the prober module is mapped into the template and the prober's directory is created on
  demand, and the guard matrix no longer treats a zone the project did not install as a dead evidence address.
- the Codex adapter doc and the role text speak `plumb: local | jev` and `fallback: local` - the old vendor
  suffix is gone from the shipped text.
- the board checks index registers `kit-role-delta` and `plumb-name-gate`, the ledger parity keys a call by
  `conversationId || id`, and the stale prober creates its directory first.
- the protocol's Claude deletion guard stays the proven inline script: the carried adapter rework changes the
  text/pipeline contract (echoed text, path-scoped `git clean`) and is left to a separate card, so the guard
  test contract is unchanged.
### Added
- `test/roundtrip-install.test.cjs`: a fresh `init` in `--lang ru` and `--lang en` is compared byte-for-byte
  with the template canon (law, rules, scripts, gates, roles, skills, install files); a missing or rewritten
  file is a red address, and a damaged copy proves the corruption scan - the test runs under
  `test-runner.cjs roundtrip-install`.
- `test/release-check.test.cjs` fixtures: the honest file stays byte-identical after `fixTraces`, traces are
  removed while whitespace and code survive, and the corruption scan is red on the damaged sample, zero on the
  honest one.
### Changed
- the Kit-role law work is carried into the protocol template again and without damage: the role profiles
  (`plumb.md`), the `PROJECT.md` scaffolds naming `plumb: local | jev` with `plumb.local.leader/gap` 80/40,
  and the `run-protocol-law` role join the shipped canon.

## [0.0.53] - 2026-12-06
### Fixed
- the installer writes a manifest row for a dormant engine's zone left on disk: adding the DeepSeek Harness
  engine to a project that still carries a legacy `.qoder` folder no longer stops on the install gate; the
  dormant engine itself stays asleep - not offered, not verified, not used.
## [0.0.52] - 2026-12-06
### Added
- the DeepSeek Harness engine adapter (`skills/forma/adapters/dsh/`): the protocol bundle - the dashboard
  raised on the first event of a main session, the version and RAM-disk lines before the start gates, the
  names reminder on every step, the card check right after a board write, the `project/extensions/**` sync,
  the graph rebuild, the tool-usage line for the dashboard, the `Run` boundaries and the spend ledger - the
  eighth section of the law, the role generator, the adapter and profile checks and the zone test.
- the `forma` CLI knows the DSH engine in install, switch and uninstall, and the node dispatch reaches the
  DSH profiles; the engine contract manual names the new engine and its contracts.
### Changed
- the readiness gate and its sandbox helper carry the child output through file descriptors instead of
  pipes, so a host that forbids piped child processes (the DeepSeek Harness sandbox) still judges the gate.
### Fixed
- the spend line: Claude registers SubagentStop and SessionEnd, Gemini writes the provider, model and
  duration and sums all four counters, and `spend --card` resolves DeepSeek Harness calls through the
  card's History lines.
- the install manifest: Gemini, ZCode and Qoder are first-class engines, the version is 0.0.52, the
  `.dsh/forma-mind/**` files are hashed, and `verify-install` accepts the zone on an empty profile.
- one engine registry (`skills/forma/core/engines.json`) and one model address per node; the ZCode role
  generator no longer reports a stale `run-site-build`, the Gemini Run catalog reaches 26 roles, and the
  adapter test transport is file-based.
- the deletion guard: `.qoder` and the Qoder laws are protected, the guard matrix names every engine's
  function, the ZCode hooks carry the trust record, and a `Run` write guard refuses the law and foreign
  cards by address.
- project skills are delivered to `.dsh/skills` (the native host root), with a canary in the installer
  and `verify-profile`; the capability probe records evidence for MCP, hooks and isolation.
- the fresh install: the Claude adapter carries the guard matrix and the deletion hook; the ZCode role
  mirror seeds the model snapshot and resolves the skeleton model row; the engine matrix names the
  engine-only DeepSeek Harness bundle paths; the manifest keeps the rows of zones left on disk, so a
  clean machine installs intact.
## [0.0.51] - 2026-12-04
### Changed
- `README.md` and `README.ru.md`: added the npm package badge and integrity/signature verification commands (`npm view formamind@latest dist.integrity`, `npm audit signatures`) under Version and updates.

## [0.0.50] - 2026-12-03
### Added
- the `formamind` package on the npm registry: install and update with `npx formamind@latest init`, pin for
  CI and audits with `npx formamind@0.0.50 init`. The package comes from the registry, so npm 12 with the
  default `allow-git=none` needs no flags and no `.npmrc`; the metadata gains repository, homepage, bugs,
  author and keywords, the `forma` bin and the `files` whitelist stay as they were, and there are no runtime
  dependencies.
- the release workflow publishes with npm trusted publishing: `permissions: id-token: write`,
  `npm publish --provenance --access public`, and the version carriers are compared with each other and with
  the tag before anything ships. The GitHub release carries the offline channel: `npm pack` produces
  `formamind-<version>.tgz`, `SHA256SUMS` is generated next to it, and both are attached to the release.
- the route and node guards: `guard-route-transition.cjs` (the position marker, no direct return to a card
  that left execution, the clean `Run` prompt, the Plumb reading before a `route-7` handover),
  `guard-run-boundaries.cjs` (frozen `GOAL.md`/`AGENTS.md`, no self-confirmation, card material stays in the
  card's folder), `guard-kit-scope.cjs` (Kit writes tooling, not product code), `guard-brief-freeze.cjs`
  (the brief is frozen once the first goal exists), `guard-cycle-volume.cjs` (an epic closes its cycle at the
  volume threshold) and `core-repeat-diagnosis.cjs` (a second identical diagnosis is a stop).
- `kit-completeness-gate.cjs` (a started kit carries all six units) and `kit-diff-gate.cjs` (a return changes
  at least one unit), so the kit rules of the law are machine-checked; the guard messages join the en/ru
  catalogs.
### Changed
- `card-move.cjs` applies the route gate, the cycle-volume gate and the Plumb check on the handover to
  execution; a legal transition is read from the card's status and assignee, and the board checks include the
  two kit gates.
- `new-card.cjs` refuses a card for an epic that holds the volume threshold of accepted cards and a budget
  above the attempt cap.
- `dispatch-node.cjs` gained a read-only Plumb dispatch (`--node Plumb`, never `--write`), the
  `qwen-preview` CLI flavor, and the route gate on dispatch; `dispatch-prompt.cjs` builds the handoff through
  the same gate: the first line is a position marker and the `Run` prompt carries no history of past failures.
- `core-closing.cjs` holds prohibition 5: every journal cycle must end with a filled "What was missing" field,
  found through the dictionary phrases; `route-labels.cjs` demands the five-field approval from the first start
  of a `route-0`…`route-5` card, not only from a status outside backlog.
- `check-release.cjs` gains `--fix` for the trace and measurement-chronicle patterns and scans card codes of
  four or more digits; `stop-names.cjs` scans line by line, so a code excused by its name on one line does not
  excuse a bare occurrence on another; the Codex hooks strip a UTF-8 BOM from their input.
- the node prompts of the Gemini adapter follow the compressed law by gate references; the manual's table of
  contents gains the "Law, nodes and constructive hooks" page; the engine map snapshot is refreshed.
- the installer help, both READMEs, the `forma` skill, the en/ru hook messages, the Codex update hook, the
  protocol-development manual page and every adapter's session-start instructions name the registry command.
  The git command stays only in the developers' section, with `--allow-git=all` and a tag pin.

## [0.0.49] - 2026-11-29
### Removed
- The MiniMax Code engine: the adapter folder (`adapters/minimax/`) with its plugin package,
  hooks and roles, the names-context test, and every binding — the engines registry (dormant:
  `codex`, `qoder`), the installer menu and `--engines` (an unknown id is rejected with code 2),
  the carry table and its exceptions, the eslint ignore, `engine-switch.cjs` (ENGINES/ZONE/
  REBUILD) and its SKILL with the codex mirror, the role-parity model normalizers, the dashboard
  engine map (1245 → 1135 files) and the engine tab's block description, 70 i18n keys per
  language (en/ru parity kept), the manual pages, the `resources.rules` word lists (core and
  both scaffolds), the Run/Core role prompts across the four adapters, and the tests (the
  dormant rejection becomes the unknown-engine rejection, the switch tests go to zcode).
  The engine is no longer offered at installation; past releases in this file stay as they are.

## [0.0.48] - 2026-11-29
### Added
- `dispatch-node.cjs`, the node dispatcher delivered to every engine zone (`.claude/scripts`,
  `.agents/scripts`, `.zcode/scripts`): one path from a card to a run over the three transports —
  the harness subagent, the project-named CLI, the external bridge — on the layered address (the
  zone default, then the project registry's role x engine binding, then the card's `## Kit`
  `Model` unit); a stalled or failed transport falls back to the zone default with an explicit
  notification in the result. The CLI transport builds the engine's own invocation — Qwen
  (`-m <bare id>`, `--auth-type qwen-subscription`, `--approval-mode yolo`) and OpenCode
  (`opencode run -m <model> --dangerously-skip-permissions`) — closes `stdin`
  (`stdio: ['ignore', 'pipe', 'pipe']`) so a hanging runner cannot hold the session, and reads the
  runner's stdout errors (`ProviderModelNotFoundError`, `Model not found`, `Insufficient balance`)
  as the address being unavailable — the same fallback to the zone default. The `.agents` and
  `.zcode` wrappers keep byte parity (same structure, same fallback behavior); `--self-test`
  covers the command builders, the stdout error detection and the parity.
- `resource-scanner.cjs`, the unified scanner of an engine's resources: the CLI engines found on
  the machine, the `.env` keys by name only (prohibition 15 — values never leave `.env`), the
  subscriptions and the model snapshots, written into `project/config/models.json` and mirrored
  into `MODELS.md` / `ENGINES.md`.
- `model-catalog.cjs` carries layer 2 of the registry: `tier`, `price_class` and `strengths` per
  candidate, `role_bindings` for `Spec`, `Kit`, `Core` and the default `Run`, `task_profiles` for
  `Run`; the layer 3 format is fixed as the `Model` unit of a card's `## Kit`. `--check`
  reconciles the registry with its mirrors, `--catalog` prints the bindings, `--self-test`
  (39 cases) proves the binding findings and the red paths.
- `check-node-defaults.cjs` gains the completeness axis: all five nodes must be declared in the
  zone's adapter with a non-empty `model` + `effort`; a missing or empty declaration is a per-node
  finding naming the zone, the node and the adapter line. The self-test covers the missing node,
  the empty effort and the missing role-header effort.
- engine presence: one layered resolver over the declared install map (the constant `PATH`, the
  declared and the state directories) with the `ENGINES.md` mirror and `--check-mirror`
  (`engine-presence.cjs`, its test) — a found binary is named with its path, version and layer.
- `AGENTS.md` §5 states the project rules file convention: every node reads
  `project/config/RULES.md` before starting work when the file is present and skips silently when
  absent; the installer's `cli.cjs` picks the file up for the gate and the backlog commands.
- the delivered skills `project-knowledge` and `skill-authoring` ship with the core and the
  sleeping adapters' zones; `run-python-tkinter` and the four `run-protocol-*` install, language,
  publish and release profiles join the run catalog.
- the dashboard's Engine Map tab: every engine source file grouped into the five layers from Law
  to Project Layer (`data/engine-map.cjs` builds the map, `engine-map-desc.json` names the files,
  `web/js/forma-engine.js` renders the tab); `scripts/update-engine-map.cjs` refreshes
  `data/engine-map-snapshot.json` and `check-release.cjs` runs it on every release check, so the
  shipped snapshot follows the tree.
### Changed
- the zones declare launchable node addresses: a bare model id no longer stays in the five nodes'
  headers — the host resolves the launchable address (`provider/model` with the `$effort` suffix),
  and the role mirrors and the zone's §8 table follow the declaration. `gen-roles.cjs` builds the
  header from the declaration: a node role takes the node's declared model, a role with a registry
  binding its first candidate, any other role the engine row's `default_model`; a bare id in the
  header is the last segment lowercased; an unreadable registry or declaration is a loud refusal.
- `test-zcode-adapter.cjs` expects the mirror header built from `nodeModels` (no hardcoded model
  id), the `$<effort>` suffix on a provider address, and keeps the zone cleanliness case; the
  mirror parity and the stale-role cases run unconditionally — a fresh install passes them too,
  because the shipped zcode declarations are generic (below) and the generator works on the
  skeleton registry alone;
  `test-qwen-snapshot.cjs` proves the qwen adapter's snapshot row.
- the shipped zcode zone keeps generic node defaults (`glm-5.3-flash`, the skeleton registry's
  row): the project's provider and plan addresses are project state, not template content — the
  generator confirms a full address against the zone's snapshot, so a fresh install must never
  receive one; the project↔template differences on the declaration, the §8 table and the mirrors'
  `model:` / `tier:` / `effort:` frontmatter are de-identification, not drift (the e2p masks).
- `engine-to-protocol.cjs` reads a mask path as a regex, like a skip path: one entry covers a
  whole folder — the zcode mirrors' model frontmatter, whose values are project state.
- `AGENTS.md` §5 separates transport rules from the project layer: universal CLI and bridge
  mechanics (flags, closed `stdin`, scrubbing, error detection, fallback) live in the protocol;
  concrete model/profile selection and credentials live in the project layer.
- the route choice text states the subagent selection by fitness — the model's kind, level and
  strength from the registry, the price class deciding only at equal fitness — and the
  dispatcher's channel sources: the card's `Model` unit, then the node defaults row of the engine
  named by `--engine`; neither — a refusal, never a guessed default.
- i18n: the acceptance volume stop message (`board.card-move.accept_volume_stop`), the
  project-values checker texts, and the expanded skill-delivery checker texts (per-declaration
  findings with the file, the line and the expected value; pending entries).
- `excalidraw-diagrams` is the generic Excalidraw method again: the project palette, the diagram
  links and the withdrawn-file note live in the project layer; the manual's five-nodes chapter
  links the live `assets/five-nodes.svg` instead of the removed files.
- `engine-to-protocol.cjs` skips the host cache directories (`.mimosa/`) and the per-project
  register map (`registers.json` — built at install from the project's own config, never shipped
  as a file).

## [0.0.47] - 2026-11-28
### Added
- the model registry as a protocol concept: three dictionary names — `modelRegistry` ("Model
  registry"), `roleModel` ("Role-model binding") and `modelLedger` ("Model ledger") — in the i18n
  keys and the names registry (`NAMES.md`, EN and RU), with the manual's account of what each one is;
  model addresses and values stay in `project/**`, never in the shared text.
- node defaults are owned by the engine zone. Law §2 states that each of the five nodes takes its
  default model from the zone's own declaration (`nodeModels` of the zone's `forma-adapter.cjs`), that
  `PROJECT.md`, "Node defaults", is an aggregate summary for reading and reconciliation and never the
  place a default is edited, and that switching engines means the new zone's defaults apply. Each
  zone's §8 carries the declared view of its five nodes under the marker `k:<zone>.node_defaults` —
  the Claude, Gemini, ZCode and Qoder zone tables in this release.
- `check-node-defaults.cjs`, one shared checker of a zone's declared node defaults: it discovers the
  zones by their adapters and reconciles the declaration, the §8 table under the zone's marker and
  the five node roles' frontmatter, painting every divergence red with the zone, the node, the file
  and line, the expected and the got value; a zone without a declaration is a named skip instead of a
  failure. `--self-test` runs a synthetic zone in the temp base — green baseline, red on each of the
  three axes, green again after each restore.
- ZCode declares `nodeModels` in its adapter and generates its role mirrors from the sources: a node
  role takes the node's default from the declaration, a role with a registry binding "role x engine
  zcode" its first candidate, any other role the engine row's `default_model`; the tier comes from
  the registry row of the model actually set, the effort from the node declaration, and the constants
  remain the fallback only for a role outside the five nodes. The adapter's `instructionWeight` and
  `readNodes` resolve models by the same sources, and an unreadable registry or `PROJECT.md` is a loud
  refusal naming the file — never a memorized value. The adapter tests cover a substituted binding, a
  node default without a binding, and the refusals.
- `dispatch-address.cjs --engine <id>`: the engine column of `PROJECT.md`, "Node defaults"
  (`k:routes.node_defaults`), is the source of an empty `Model` unit — the cell's first whole model
  value, its `effort X` setting the level; prose around the value is read as nothing. A bare model id
  is engine-relative: the snapshot's owner is read from the model registry (`adapter_output` of the
  `engines` rows), never guessed, and a snapshot belonging to another engine, several owners, no
  owner or a missing `--engine` is a fail-closed refusal naming the bare id, the engine, the owner
  and the expected value.
- `card-move.cjs`: the epic's volume stops `--to accept` at `k:volume` cards in `done` with
  `assignee: Core`, before any write — the cycle closes first (`--to core-close`), the next
  acceptance goes after. The close's informational line reads the same counter; the self-test covers
  the per-epic count, the closed and live exclusions, and the gate at, over and under the threshold.
- `run-protocol-audit` gains a second kind, the coverage audit: an accepted decision's points against
  the implemented files, registries and closed cards — rows of decision point, implementation address
  and a `full` / `partial` / `missing` verdict, findings with an address and an expected value, and a
  check of the open plan cards the kit names.
### Changed
- `Spec` chooses a model by fitness — the model's kind, level and strength from the registry — and
  the price class decides only at equal fitness; the law's good/fast/cheap paragraph now says so.
  The Plumb's confirmed role is written into `## Kit` together with a `Model` unit from the
  registry's role x engine candidate list (1-4), a replacement carrying its one-line reason; a
  dilemma between equal candidates is a Plumb reading over the same list, and a list where none fits
  is a missing role, not a model choice. The Plumb-confirmed path is labelled `route-6`
  (`why: plumb`) throughout the route table, `ROUTES.md` and the node roles.
- `Kit`'s tier vocabulary names the classes `strong` / `standard` / `light` without concrete models:
  the class and its level come from the registry row, and the tier matches the model actually set.
- the Plumb's external executor is de-named. Its address lives only in the project layer
  (`project/config/PROJECT.md`, `k:routes.plumb_model`), and the shared text speaks of the engine's
  local executor and the project-named executor; `plumb-run.cjs` refuses — exit code 2, the file
  named on stderr, empty stdout — instead of falling back to a memorized address, and its test
  asserts the refusal. The mechanism wording matches in the manual, the node roles, the setup skills
  and `templates/ENGINE-8-TEMPLATE.md`.
- `dispatch-address.cjs` no longer reads a prose cell as an address: a node default is a whole model
  value, backticked or the whole cell, never the first address-shaped token in prose.
- the setup skills of the Claude, Codex and MiniMax zones and the core skill describe the Plumb and
  `over-2` addresses as project values, with no baked-in model names.
- the manual (EN and RU) is de-named in `ROUTES.md`, `NAMES.md`, `PLUMB.md`, `FUNCTIONS.md`,
  `ENGINE-CONTRACT.md` and `SKILLS.md`: executors are named by kind, model addresses stay in the
  project layer, and the three registry keys join the names registry.
- the i18n anchor parser accepts upper-case letters in a key's name.
### Fixed
- a fresh install writes `.forma/i18n/registers.json` from the project's language-mode table in
  `PROJECT.md`, so the register check no longer fails on a clean installation.
- the scaffold carries the model registry and the node-defaults section of `PROJECT.md` (EN and RU),
  so a fresh ZCode install has its zone defaults and the role generator its registry; the scaffold
  stays byte-parallel.
- the MiniMax zone's `human-register` skill mirror is a byte copy of the core skill again, so the
  adapter parity test holds.

## [0.0.46] - 2026-11-24
### Added
- ZCode: the deletion guard is constructive. `PreToolUse` with the `Bash` matcher calls
  `.zcode/hooks/guard-destructive.cjs`, which asks the shared core (`.forma/rules/guard-delete.cjs`)
  instead of copying its logic; the denial is exit code 2, which the host turns into
  `permissionDecision: "deny"`.
- ZCode: `UserPromptSubmit` calls `.zcode/hooks/unlock-delete.cjs`, the listener of the human's code
  phrase. It writes the one-time marker `.zcode/.state/.delete-unlock` inside its own zone, and the
  core consumes it on the first protected action - the marker never lands in `.claude/hooks/`.
- ZCode: `.zcode/scripts/hooks-trust.cjs` is the zone's preflight. It asks the host for the trust
  state and names every hook that is not `trusted_persistent` on one red line, exiting non-zero,
  instead of leaving a silently dead hook installed.
- the ZCode zone and `zcode-8.md` are protected paths in `.forma/rules/protected-paths.json` and in
  the Claude `guard-delete.sh` list.
- the installer lays `.zcode/hooks/` and records the three new adapter files in the install verify
  profile; `engine-to-protocol.cjs` learns `.zcode/hooks` and `.forma/rules`.
### Fixed
- the core's `git clean` rule reads combined short flags (`-fd`, `-fdx`, `-dfx`) and still passes a
  dry run (`-n`); before, `git clean -fd` slipped through the shared rulebook.
### Changed
- ZCode section 8 states the observed host facts instead of the "project hooks are ignored" claim:
  the hook events, the payload and exit-code contract, and the persistent trust bound to the bundle
  digest (`~/.zcode/security/workspace-hook-trust-v1.json`) that a project hook needs and a plugin
  hook does not. The journal facts are the ones observed live in this project: `hook.run.allowed` is
  written for `PreToolUse` only, `SessionStart` leaves `hook.session_start_context.resolved`,
  `UserPromptSubmit` leaves no `hook.run` record, and `config_project_hooks.pending_trust` appears
  even when the hooks are trusted and executing.

## [0.0.45] - 2026-11-22
### Fixed
- the dashboard serve tests hold under the full parallel suite on a loaded Windows
  host: the request timeout is 90 s and the watcher reaction window is 60 s, so a
  slow page build or a late file event is waited out instead of failing the release
  gate. Assertions are unchanged.
- the external-exits gate reads a body-less `fetch()` GET as "no data": the JS side
  of the "GET without a request body" rule now matches curl, so the ZCode `go-cost`
  reading (models and usage GETs with an auth header, no request body) is covered
  without a scrub or an exclusion. The self-test gains a body-less fetch fixture and
  an `https.get` refusal fixture.
### Added
- the ZCode adapter declares a `run-protocol-dispatch` run profile: the protocol
  dispatcher role is delivered by card, like the other node roles.
- the Gemini `core` agent names its engine in the title, matching the other Gemini
  agent files.
### Security
- the dashboard's non-loopback network mode requires a project token; the static
  allowlist is closed, and a directory escape is a forbidden request (403) checked
  before the allowlist, so a path probe is refused rather than reported missing.

## [0.0.44] - 2026-11-22
### Added
- the dashboard reads an optional provider cost source: an adapter declares a cost
  hook (script, label, currency, ttl) and the core renders its report in the Economy
  tab, caching it for five minutes with a stale fallback. The ZCode adapter declares
  OpenCode Go - the official allowance, prices and a per-model estimate (`go-cost`);
  locales en/ru; the installer expects the two new files.
### Fixed
- `forma-commit.cjs --release` lifts `package-lock.json` from its own version to the
  new one, so a lock left behind by a manual cut no longer desynchronizes the release;
  the local release takes its body from the `## [X.Y.Z]` changelog section instead of a
  placeholder.
- `package-lock.json` is aligned with the 0.0.43 release, and the 0.0.37 and 0.0.41
  changelog sections are backfilled from their release commits.
- the adapter conformance check treats `cost` as an optional shape field
  (`OPTIONAL_FIELDS`), so an engine without a provider report stays conformant.
- the dashboard watcher and Codex-hook tests hold on a loaded Windows host: a wider
  reaction window, a retrying temp cleanup and a retried external PowerShell start.

## [0.0.43] - 2026-11-22
### Added
- `forma-grill-with-ui` gains voice input through VibeForma, a local Windows
  speech app. The page records a 16 kHz mono WAV, the interview server proxies
  it to `POST /transcribe` on loopback, and the token never reaches the page.
  The browser microphone stays the fallback when VibeForma is absent.
- VibeForma discovery reads `%LOCALAPPDATA%\VibeForma\location.json`: the
  actual API port and state (`on`, `off`, `error`) come from that file, the
  token from `config.json`. A busy port or a foreign service on the port is
  reported as `port-busy` / `not-vibeforma` instead of being mistaken for the
  engine. The page header shows a status chip with the live endpoint
  (`VibeForma · :port`), version and model in its tooltip.

## [0.0.42] - 2026-11-21
### Changed
- the qoder engine sleeps out of the box: `core/engines.json` ships it dormant (no subagents, degraded mode), so a fresh install neither offers nor installs it; the installer's `--engines` help names codex, minimax and qoder as dormant and drops qoder from the choices. A project that wants it wakes it in its own registry (`engine-switch wake qoder`); the adapter itself still ships and its tests run.
### Fixed
- the project template's report writers (`po_shift_check.py`, `tokenator_translator.py`) resolve the chosen output directory and reject `..` before writing the report or the spend file; the template ships 0.0.4.

## [0.0.41] - 2026-11-21
### Added
- the names layer ships in the core: `.forma/i18n/names.cjs` is the canon of human names (board, routes, overlays, goals, law sections, prohibitions, keys) and the resolver of protocol codes in free text; the board check `names.cjs` flags a code without its human name; the `human-register` skill (the tone and vocabulary of the five nodes) is delivered to every adapter from one canon, and the Intent role plus the session-start on-demand skill carry the address line.
- the names reminder reaches every engine natively: `UserPromptSubmit` (Gemini `PreInvocation`) resolves the protocol codes in the human's prompt through the core module and appends their human names as context. Claude gets `.claude/hooks/names-context.cjs` (a node hook, fail-open, silent without codes), wired by the installer and accepted by the verify profile (`.cjs` hooks run via `node`); Codex gets the `names-context` branch in `.codex/scripts/codex-hooks.cjs` with the PowerShell wrapper `.codex/hooks/names-context.ps1` and a `hooks.json` entry (`additionalContext`); MiniMax gets the branch in the package hook (`handleUserPromptSubmit` emits `additionalContext` through `.forma/i18n/names.cjs`, English fallback when the core module is absent); ZCode gets the local plugin `forma-hooks` (marketplace `forma-local`, `UserPromptSubmit`, enabled in the adapter config); Gemini gets the `PreInvocation` hook `hooks/names-context.cjs`; Qoder gets the names-context hook and the `human-register` skill. Each adapter test pins the wiring, §8 mention, the skill mirror against the core canon, the role's `uses:` line and the behavior (names printed, silence without codes, fail-open on broken input).
### Fixed
- the Codex dispatcher used `ROOT` in a module require before its `const` declaration - a load-time `ReferenceError` on every hook event; the declaration now precedes the core imports.

## [0.0.40] - 2026-11-19
### Added
- the Qoder engine joins the adapter family: `skills/forma/adapters/qoder/` ships the adapter (`spendTag: qoder`, `capabilities.subagents: false` - the route runs degraded until Forma roles are registered), §8 (nine contracts), the install verify profile (files, hook wiring in `.qoder/settings.json`, the role catalog's parity with `.claude/agents`, §8 references, the adapter test), the role catalog generator (`gen-roles --check`), the guard hooks (destructive-command guard with the one-time phrase unlock, card-form guard on Write and Edit) and the tests (adapter, roles, guard, spend, lifecycle). `forma init --engines qoder` merges the hook entries into the project's `settings.json`, preserves project entries and rebuilds the role catalog from `.claude/agents`; the manifest row carries the profile, the expected files, the mirror source and the hook wiring - `verify-install` checks them. The SessionStart passport and the role delivery stay a project extension, not shipped.
- `engine-switch` knows `qoder`: the registry line, the zone `.qoder` and the rebuild steps (role catalog, adapter test); `clean-engine-files` treats `.qoder` as an engine root and the install passes the catalog mirror so a refresh does not archive freshly generated roles; `uninstall` removes `.qoder`; `engine-to-protocol` carries only the adapter files - witnesses, checks, commands and the project's `settings.json` stay project-side.
- the Qoder adapter declares per-node model defaults: `nodeModels` names `Intent` `deepseek`/`max`, `Spec` `deepseek-flash`/`medium`, `Kit` `deepseek-flash`/`max`, `Run` `qwen-3.8-flash`/`max`, `Core` `deepseek-flash`/`max`; the Plumb executor takes the cheapest family model, `qwen-3.8-flash`/`low`. The role catalog generator carries the same table: it rewrites the node frontmatter (bodies copied as is, run crafts take Run's model) and `--check`s the catalog against it; the roles test pins every node role to `nodeModels` and the Plumb profile to the cheapest model, so the dashboard table and the catalog read one set of defaults. The project overrides the executor in `PROJECT.md` (`plumb`), the external `jev` route goes through OpenRouter.
### Fixed
- the spend line stays honest for Qoder: the host transcript carries request/response hashes and a request id but no usage record, so `parseUsage` returns null for a real step and the line says `unknown tokens (cache-read unknown)` - a zero is never invented, and no transcript or ledger reader is declared where there is nothing to read. The spend test pins the nulls, the explicit zero and the four engine tags.
- the Gemini `guard-delete` hook is fail-closed: when the rulebook module is absent or the hook input cannot be read, the hook denies and names the reason instead of allowing the call.
- the Gemini and ZCode adapters tell the truth about models and roles: Gemini's Core carries `gemini-3.8-flash` and the five nodes' model/effort parity is pinned by the adapter test; `stepOf` returns `null` instead of zeros; the ZCode generator names the family model for non-node roles, keeps the Plumb on `MY_MODEL`, shows extra roles, and the Claude `nodeModels` equals the role frontmatter - the Claude §8 now names the hooks that actually run.
- project-layer roles stay out of the template and the mirrors: a `layer: project` frontmatter in `project/extensions/.../agents` makes every role generator skip such roles and remove their mirrors; the shipped reference zones carry none of the project's run roles; the ZCode key lint admits `layer`.
- the clean zones and the code-language gate cover every engine-neutral zone, not only Claude: `clean-zone.cjs` scans the shipped `.agents`, `.zcode` and `.qoder` subtrees; `check-english-code.cjs` finds engine zones by the adapter contract (`<zone>/forma-adapter.cjs`) instead of naming engines in the core, skips the i18n dictionary at any depth and carries a fixture zone in its selftest; prohibition 19 ("executable code is English") is written into `AGENTS.md` and the core source and holds by the gate - the scripts that carried Cyrillic spellings are clean.
- the isolation gate reads a probe per zone: `writeProbes`/`readProbe`/`promisedChannels` (`core/dashboard/lib/capability-probe.cjs`) write and read `<zone>/.state/capabilities.json`; the installer and `engine-switch` write it for every adapter zone, merging with a probe that already exists. `new-card.cjs` is fail-closed: a zone that promises channels without a probe, or a false isolation, refuses a channels card; `--force` opens it and writes the line into History.
- the install lifecycle is complete for every engine: `clean-engine-files.cjs` cuts hook registrations that point at archived files from all four wiring files (`.claude/settings.json` and `.qoder/settings.json` `hooks.<event>`, `.agents/hooks.json` named groups with their bare command entries, `.zcode/config.json` `hooks.events` with the script in `args`), journals each entry and re-inserts it on `--rollback`, and leaves run-time dot-files alone; after the template step the installer rebuilds every installed role mirror (ZCode, Qoder, Gemini, Codex), not only ZCode's; `uninstall` removes `.zcode`; `engine-to-protocol` carries the install verify profiles of all four adapters, `.agents/hooks.json`, the Gemini plugin manifest and mcp stub, and `.zcode/config.json`.

## [0.0.39] - 2026-11-19
### Fixed
- the repo-update hooks hold the tool-restricted PATH contract of the test suite: the session-start entry calls the core via `${0%/*}` (pure POSIX) instead of `dirname`, the chat-phrase entry does the same, the core takes the short sha via `awk` instead of `cut` - the CI `test` workflow failed on Linux exactly there (dirname: command not found), while the whole trio of hook tests is skipped on Windows, so a local run could not see it. The release signal no longer waits for the HEAD answer: the version answer alone feeds the message and the daily stamp, the commit base waits for a run that heard the HEAD (a test stub serves one endpoint for both fetches). The plugin-cache fallback for the installed version is back - it was lost in the 0.0.38 refactor, and the suite covers it (no install manifest means the cache answers).
## [0.0.38] - 2026-11-19
### Added
- the repository-update check speaks in chat: a new core hook (`check-repo-update.sh`) reads two signals in one run - a newer published release (`.claude-plugin/plugin.json` on GitHub vs the project's install manifest) and a moved HEAD of main (the state file remembers the last observation; the first one records the base silently, the count comes from the compare API or `?`). The daily session-start entry (`check-plugin-update.sh`) is reduced to calling the core; a `UserPromptSubmit` entry fires the forced check on a spoken request - the trigger phrases live in a data registry (`update-phrases.list`, one regex per line, ru and en now: "проверь обновление формы", "check (the|for) forma update(s)"), so a new language is a registry line, not a code change. Fetcher answers are validated at the point of acceptance (a full-hex sha, an integer count, `?` otherwise) - an error body can no longer ride into a message. The hook state file (`.repo-check-state`) joins the transfer exceptions as project runtime state.
## [0.0.37] - 2026-11-19
### Added
- the project template ships its own release 0.0.3: the `build-core-html-payload` letter-class fix lands in the template with its own `plugin.json` version, `CHANGELOG` line and a fresh inventory block; `forma-commit --sync-staged` names the project's extensions line beside the protocol-source drift.
- the install manifest follows the dev cycle: `forma-commit.cjs` re-records `.forma/install-manifest.json` after carrying the engine into the protocol clone (version and line from the clone's package.json, hashes from the disk) and right after the release version bump, staging it with the project commit beside the clone pointer; until now only an installer rerun wrote the manifest, so a source project stayed frozen at its last install (version behind the clone, verify red on every engine change). `verify-install.cjs` names a manifest older than the dev clone as a finding with the remedy (`refreshManifest` export, the same release comparison as the installer's downgrade guard); a file gone from the disk keeps its entry - a refresh never blesses a deletion.
### Fixed
- the network-exit registry (`external-exits.cjs`) skips `project/reference/**`: third-party site reference material is not an outbound call of the project and no longer raises a false exit.
- `key-language` drops the Cyrillic letter spelling from engine patterns: the letter class comes from the Unicode script property, and the site glossary markers join the check's exceptions; the test pins both.

## [0.0.36] - 2026-11-19
### Added
- parallel-agent isolation: each agent executes its card in a separate git worktree on its own branch off `dev` and commits only the card's explicit paths (`forma-commit --card NNN` or `--files`); the board (`.devtool/features/`), `JOURNAL.md` and the ledgers stay unified in the primary root (`--root`); merging into `dev` is serialized. The rule lands in the engine contract (`manual/…/03-protocol/ENGINE-CONTRACT.md`) and in the claude, gemini and zcode §8 rules.
- atomic card-number reservation in `new-card.cjs`: `.claim-card-NNN` is taken first and the board is re-scanned under the claim, so two parallel closers cannot mint the same number; three board checks join the suite - `duplicate-number`, `queue-digest` (human vs Core queues with the waiting age) and `changelog-sync`.
- pre-close control in `intent-cycle-closing.md`: a cycle is presented only when every card shows a trace of execution - a `Run` attempt line or an explicit `exception:` - never on stage lines alone; a package umbrella closes after every subtask is verified this way.
### Changed
- `forma-commit.cjs` stages explicit paths instead of the whole tree: `--files` / `--card` name the card's paths, `--all` is the explicit whole-tree opt-in; the protocol clone takes tracked changes plus new files only in `skills/forma` and `templates`; the project commit always carries the `.forma/protocol` pointer. The default no longer implies `git add -A`.
- `forma-commit.cjs` resolves the real git directories and works from a linked worktree where `.git` is a file, the hooks live in the common dir and the submodule may be uninitialized; the fixture test covers 16 linked-worktree cases.
### Fixed
- `card-move.cjs`: the attempt budget counts only the executor's `attempt,` lines (Plumb readings and other nodes do not consume it); the gate hash is recorded on explicit request or approval and verified at close, with a named `gate-amendment` path; a pre-write route/stage gate rejects a move before any mutation; a board check that goes red after the write rolls the move back; `--gate-hash` is accepted only with `--to run`.
- `changelog-sync.cjs` stays silent when the protocol git dir is absent (a linked worktree without the submodule).
- card documents keep keys English in any project language: the four zone headings, the kind and the fields stay English; only values and notes follow the project language (`AGENTS.md` §6, `key-language`).

## [0.0.35] - 2026-11-18
### Fixed
- card-session-spend.cjs stream-reads the session transcript (createReadStream + readline over the JSONL lines): a session with a transcript above Node's string limit crashed the read with ERR_STRING_TOO_LONG (~512 MB and larger), which broke `card-move --to close --session-spend` on long sessions; memory now holds only the normalized rows, not the file. Behavior on short transcripts is unchanged (byte-identical output parity against the previous version, the script's self-test passes).

## [0.0.34] - 2026-11-18
### Changed
- core role compression completed, claude, gemini and zcode adapters byte-identical: the prose moved into holders - the balance rules into `on-demand/core-balance.md`, the diagnosis rules into `on-demand/core-diagnosis.md`, the trend reading into the new `scripts/core-trend.cjs`, with `moved-from-law` pointers in place of the tail's blocks; the role body shrinks from 18743 to 11236 chars (-40.0%). The codex and minimax adapters keep the pre-package role (dormant engines).

### Fixed
- the core role's trend block (the seven numbers) kept its full normative weight through the compression - the numbers are read on demand via `core-trend.cjs`, not lost in the shrink; the audit-brief precedent line that shipped truncated in the pre-package role (`whose `.`) is restored to its full text in all three adapters.

## [0.0.33] - 2026-11-17
### Changed
- run role compression completed, claude, gemini and zcode adapters byte-identical: the prose moved into holders - the handoff and result rules into `card-move.cjs --help` and `card-and-board.md` §6, the RAM-disk rules into the `vdisk-setup` skill, the entity-demo post rules into the new `on-demand/run-entity-demo.md` role, with `moved-from-law` pointers in place of the tail's blocks; the role body shrinks from 15193 to 10913 chars (-28.2%). The codex and minimax adapters keep the pre-package role (dormant engines).

## [0.0.32] - 2026-11-17
### Changed
- spec role compression completed, claude, gemini and zcode adapters byte-identical: the `On demand` list reads file - trigger per line; the Slicing intro, the Batches bullets and the No-external-model remainder tightened with every judgment core kept; the role body shrinks from 18739 to 14376 chars (-23.3%). The codex and minimax adapters keep the pre-package role (dormant engines).

## [0.0.31] - 2026-11-17
### Added
- the constructive start gate: a red gate stops being a wall and starts asking - `node .forma/i18n/cli.cjs gate` opens the setup card itself (epic 3, when none is open yet; the readiness criterion stays `thresholds-declared.cjs --project`) and names the standard parameters with an explicit request for the human's decisions; `--json` wraps the same text into a strict `hookSpecificOutput` and the exit stays 0 always; the mechanic lives in the new `core/board/setup-card.cjs` (`ensureSetupCard` + a six-probe selftest, honors `FORMA_SUPPRESS_SETUP_CARD`), `new-card` and `check-board` accept `--root`, and `startGate` checks all four human goals (structure, channels, resources, results).
- the local backlog digest: `core/board/backlog.cjs` (`scanBacklog`) reads three sources in one pass - live cards standing on the backlog lane, follow-up labels in closed cards' Result zones, and uncarded "What was missing" journal lines - and speaks only when there is something to say (`--project` digest for the human, `--line` and `--json` for hooks, `--selftest`, exit 0 always); after a successful `--to close` `card-move.cjs` scans the closed card's Result for follow-up labels and tells the human which ones await a card, never aborting the move; the `backlog` CLI command (alias `backlog-line`, the same strict `--json` wrapper) carries the scan to every session start.
### Changed
- start-gate delivery: the Claude SessionStart gains the `resume|clear|compact` group beside startup, and the installer's verify runs under `FORMA_SUPPRESS_SETUP_CARD` - `init` creates no cards, the first real session creates exactly one; the zcode install copies `adapters/zcode/config.json` (the gate `--json` process hook on `startup|resume|clear|compact`) and covers it in the manifest; gemini, codex and minimax rules carry the first-session gate command in §8; project-setup and intent session docs point at the auto-opened card.
- backlog delivery: the Claude `check-ready.sh` prints the backlog line at session start; the zcode config gains a second SessionStart group for the digest (canon template + install); gemini, codex and minimax rules carry the optional first-session command in §8; the `followup` label prefixes live in the dictionary (en, ru) with `keys.test` parity.

## [0.0.30] - 2026-11-17
### Added
- `cardMask` in `skills/forma/core/i18n/keys.json`: the chat rendering of a card's name becomes a dictionary mask, not per-role prose - `Card-{n} "{title}"` (en), `Задача-{n} «{title}»` (ru); the rule pointers travel in `intent.md` (claude, gemini, zcode adapters), `NAMES.md` (en, ru) and the codex `human-register` mirror.
### Changed
- `forma-grill-with-ui` synced to upstream: dark theme, question importance levels, answer ratings, inline markdown rendering of question bodies (new `markdown.mjs`), a `--lan` mode for answering from a second machine behind a per-serve access token, and request hardening on the interview server (Host allowlist, Origin checks, a 1 MB body limit); per-language locales (en, ru) - a new pair in the codex mirror, extended in the core copy; the sync lands in the core canon and the claude and codex adapter mirrors (gemini and zcode read the core canon natively).
### Fixed
- dashboard server hardening: the listener binds loopback by default (`FORMA_DASH_HOST` is the escape hatch for an unusual setup), every request passes a Host allowlist (DNS rebinding), the interview state routes take POST with an Origin check (CSRF - a browser sets Origin on every cross-site POST; curl and tests send none and pass), and the static path check computes `path.relative` instead of a string prefix; the guards live in `dashboard/lib/http-guards.cjs`, covered by the new `serve-routes.test.cjs`.

## [0.0.29] - 2026-11-17
### Added
- grilling: word each question so "yes" accepts its recommended answer - the body of a frontier question is phrased so that agreement with the round's recommended answer takes one word, not a restatement; the technique lands in the source (`core/skills/grilling`) and the claude and minimax mirrors, closing the gap the codex mirror carried alone since 0.0.28.
## [0.0.28] - 2026-11-16
### Changed
- `kit.md` compressed to holders (37 580 -> 26 314 body chars, -30%): the prose leaves the law - the run-role catalog is built by `run-catalog.cjs` from the role files themselves, the dup-check procedure and the startup pass move to `agents/on-demand/kit-catalog-growth.md`, the infrastructure and return mechanics to the `card-move.cjs` guard, `spend-line.md` and `extensions.cjs`; the judged canon (the six units, the A/B classification, the limits, the route rules) stays intact.
### Added
- the zcode adapter run-role catalog carried into the protocol source for the first time: run-css-audit, run-html-audit, run-html-mockup, run-image-audit, run-pillow-translate, run-site-upload, run-theme-local
- `run-catalog.cjs` and `agents/on-demand/kit-catalog-growth.md` as new files of the source (claude, gemini, zcode adapters)
- the codex adapter grilling skill record updated
### Fixed
- goldens re-recorded for the 28th on-demand holder (the count lines only)

(range note: five commits, not four as the release commit subject says - the parallel session carried the accumulation commits 0692772 and 9435394 inside the window)

## [0.0.27] - 2026-11-16
### Changed
- The `Intent` role gives up a third of its prose to the engine (29 588 -> 20 283 body chars): the project-setup recipe, the nine-epic table, the route re-telling, the uninstall walkthrough and the card-mechanics duplicates collapse into holder pointers (`project-setup`, `PROJECT.md`, `route-choice.md`, `card-and-board.md`); the adapters claude/gemini/zcode carry the shrunk role.
### Added
- Claude hooks that enforce what the prose used to ask: `check-thresholds-gate.sh` (SessionStart: one STOP START line while the thresholds and the nine goals are undeclared), `guard-cards.sh` (PreToolUse Write|Edit: a hand-made card, an off-enum status, a foreign goal or route label - refused), `ram-disk-status.sh` (SessionStart: the RAM disk in one line, one provision try, a spoken degradation to `os.tmpdir()`); the installer registers all three.
- `card-move.cjs`: the five-field approval gate - a route-0…5 card does not move to `kit` without the human approval line in `## History`; the attempt-budget guard - a return to `kit` at the used-up budget is refused, an explicit `--override` passes and records the bypass (the budget itself never changes); i18n keys in ru and en; the selftest grows to 17 probes, its fixture dates assembled dynamically.

## [0.0.26] - 2026-11-16
### Fixed
- Installer: an update without `--engines` reinstalls the engines the project's install manifest records, not claude alone (before, a plain `init --yes` refreshed only Claude Code, the engines installed beside it lagged a release behind, and their mirrors had to be rebuilt by hand); the interactive menu's Enter default on an update is the recorded set too. A recorded id dormant in this release or unknown to the installer is skipped with a note, not an error.
### Added
- Installer: `--all` — every component the project records in one run: the engines of its install manifest (a project without a manifest yet: every active engine of this release); `--engines` wins over `--all` and the conflict says so on stderr. A non-interactive update names the set it took: `Engines: … — the set recorded in .forma/install-manifest.json`.

## [0.0.25] - 2026-11-15

### Fixed

- Installer: the install-time clean no longer removes template-written files — the recorded template's paths (its own skill and `mcp.json`, sibling skills, template scripts and run roles; the same set the engines are told not to overwrite, computed from the recorded template even when the template step does not run on a plain `--yes` update) reach `clean-engine-files.cjs` as their own keep set beside owned, extension copies and protected names, without creating scan zones of their own; a file the template no longer ships is not in the set and is still removed as stale. Two tests: template files survive the clean (written this pass, kept as is, expected by the recorded template; a dropped one still stale), and a plain `--yes` update on a template project keeps the template files the clean used to remove.

## [0.0.24] - 2026-11-15

### Added

- Installer: foreign files self-resolution at install — after the engines, template and mirrors are laid, `clean-engine-files.cjs` walks the managed subfolders of the engine roots (`.claude`, `.zcode`, `.agents`, `.codex`) and classifies every file: owned by this pass, delivered from `project/extensions/`, protected (`settings.json`, `config.toml`, `project-layer.txt`, `.env`) or carried in the manifest of a previous install stays; a stale forma file (was in the previous manifest, not written now) is removed; anything else is foreign and moves whole, path preserved, into `project/source/engine-archive-<timestamp>/` with a rollback journal `.forma/living/migrations/engine-clean-<timestamp>.json` (`clean-engine-files.cjs --rollback <journal> --root .`). Dangling hook registrations in `settings.json` whose commands point at archived files are cleaned (unparseable JSON - a warning, left untouched). The gen-roles mirror zone (`.zcode/agents`) is classified by regeneration - `gen-roles --print-paths` prints the expected set of mirrors, so foreign mirrors leave with their source and forma mirrors (including the renamed `plumb-haiku` → `plumb-glmflash`) stay. Flag `--archive-foreign` / `--no-archive-foreign` (default on), line in HELP.

## [0.0.23] - 2026-11-14

### Added

- Intent roles (claude, gemini, zcode and minimax adapters): the new "Subagent work runs in background" rule inside "Starting work on a card" — subagent work (`Kit`, `Run`, `Plumb`) launches in the engine's background mode, so a human message never interrupts in-flight work (a lost agent takes its final report with it; the only exception is a sub-second mechanical lookup); a subagent is stopped only on the human's word, and after any interruption the interrupted agent's completed work — card files, experience docs, server-side changes — is collected into the card first, and the work continues from there.

## [0.0.22] - 2026-11-14

### Changed

- Names line in `intent.md` (claude, gemini, zcode and minimax adapters): the card joins the named key in the chat rule — `card-NNN` never raw to the human; in a Russian chat the engine prefix translates (Карточка-NNN) and the card's task title travels beside it.
- `human-register` (claude, codex and minimax mirrors): the **Cards** bullet in "Names in the chat language" — the address stays precise in files, the law and the board; only the chat rendering is the human's; the section's closing paragraph names the board's card headlines as the source of a card's name — taken from the board, not from the dictionary.
- `NAMES.md` registry (en, ru): "Where the name lives" gains the cards line — no registry row and no dictionary entry: a card's name is the project's, taken live from the board; the ru mirror names the Russian chat render (Карточка-NNN «Название задачи») beside the pointer.

## [0.0.21] - 2026-11-13

### Changed

- Skills delivery: the gemini and zcode adapters read the engine-neutral core canon `.forma/skills` natively - `skillsDir` declared in both adapters' `sources` (the dashboard's `${dir}/skills` convention no longer fills it for gemini) and the reading functions scan the canon. No engine depends on which other engines are installed beside it: a gemini-only or zcode-only machine receives its skills from the core step every install lays.
- Installer: `installZCode` no longer lays the `.agents/skills` mirror - the mirror is Codex's consumer path, laid by `installCodex`; the zcode manifest expectation drops it; the zcode-only install test asserts the canon in place and the mirror absent.
- zcode role generator (`gen-roles.cjs`): the `.claude/skills/` path transposition goes straight into the canon; the gemini generator picks the sink's `sources.skillsDir` as before.
- Engine rules and living dictionaries: `zcode-8.md`, `gemini-8.md` and the gemini dictionary files name the canon instead of the shared mirror; the role mirrors (gemini `kit.md`; zcode `kit.md`, `spec.md`, `core.md`, `kit-limits.md`, `intent-housekeeping.md`, `run-image-series.md`) regenerated accordingly; the kimi check's fallback points at the canon.

## [0.0.20] - 2026-11-13

### Added

- The acceptance layer - three skills sharing one vocabulary: `kinship` (Intent's thin everyday manner with the human - held stakes, micro-signals; the likeness is held, not worn), `acceptance-vector` (what the interlocutor passes before a yes - barriers, extremes, moods, feelings, guards; grilling's rounds number in the acceptance order), `acceptance-market` (the layer deployed outward - marketing research, strategy, tactics, metrics under guards stricter than the interview's, because the two sides' interests diverge). Core copies in `skills/forma/core/skills/`, mirrors in the claude, codex (`.agents/skills`) and minimax adapters.
- `grilling` (all copies): two pointers to the acceptance layer - the numbering clause in "Rounds and the frontier" (the frontier still decides the set) and the layer line after "Five axes of a whole picture".
- `human-register` carried into the minimax adapter mirror (it had lived only in the claude and codex mirrors): every engine's Intent now holds the register the acceptance layer references - the layer is available and applied for all of Forma's engines.

### Changed

- Intent roles (claude, gemini, minimax, zcode adapters): `uses`/`skills` carry the three skills; the character paragraph names them beside `human-register` (navigation, not a rule).

### Fixed

- grill skill: the core skills copy matches the adapter copy byte for byte (the two anglicization passes left different wording; the installer lays the core copy into the delivered `.claude/skills`, so the drift re-entered the engine at every install).
- locales and minimax adapter: the accepted route/overlay names carried into the dashboard locales (the values shipped stale, contradicting `keys.json` routeNames); minimax card-and-board on-demand mirror carries the engine frontmatter like every other mirror; minimax tool-usage and verify-profile declare fs/path before the i18n require that uses them (a load-order regression).
- zcode adapter: the card-and-board on-demand mirror carries the engine frontmatter like every other mirror file (its absence made the installed mirror diverge from the template copy).
- adapters: role mirrors for Gemini, ZCode and MiniMax synced with the three-step intake.

## [0.0.19] - 2026-11-11

### Added

- `NAMES.md` registry in both manual mirrors (en, ru): every code carries a human name beside it — 9 routes `route-0…8`, 4 overlays `over-1…4`, 7 law sections `§1–7`, 18 prohibitions, named key (`Plumb` — «отвес») — each with a one-sentence description compressed from the existing sections; the `ROUTES.md` "Names"/«Имена» tables carry the agreed names and point to the registry; both `03-protocol/README.md` indexes list it.
- `keys.json`: `routeNames` in the `{key, en, ru}` shape (key kept, names agreed), new sections `lawSections` (law-1…7), `prohibitionNames` (prohibition-1…18), `namedKeys` (`plumb`); `_doc` names the registry and the new-language rule.
- `keys.test.cjs`: the name-sections test — exact code sets, exactly the languages declared in `languages` (en always present, nothing empty), `key` non-empty for `routeNames`; locales-carry test on the new shape. A new language turns the gates red until translated (fail-closed).

### Changed

- `human-register` skill (claude and codex adapters): prohibitions now carry fixed names — the rule is "name + live gloss at first mention"; route and overlay names come from `keys.json` (`routeNames`) and the `NAMES.md` registry; law sections added (`law-N` with the name from `lawSections`).
- Dashboard: the UI language list comes from the server payload (`locales/*.json`, `_meta.name`), the manual language tabs from the book data (`docs.js`), no hardcoded EN/RU; `docs.cjs` enumerates manual languages from the directory listing (the same definition as the `manual-languages` check) — one definition of a language mirror across the code.
- `locale-parity` check: enumerates `locales/*.json` against the en reference instead of the hardcoded en/ru pair; `manual-languages` check: every mirror against the en original instead of the en/ru pair; findings name the language.
- Dashboard locales (`board.rn.*`): the agreed route and overlay names in en and ru.

### Fixed

- `key-language` test exceptions: eight engine files added whose Russian patterns read project-language card text (check-ready sandbox and checks, cycle-metrics); `run_profiles` removed from the anchor test's key list — grep showed zero consumers. (The project-side `PROJECT.md` anchors — plumb thresholds re-homed to per-key rows, `routes.enabled` — were fixed in the project, not in the protocol: `keys.test.cjs` asserts them for installed projects.)

## [0.0.18] - 2026-11-10

### Added

- `human-register` skill: section "Names in the chat language" — in chat every functional key travels with its human name in the chat language: routes and overlays by the route table's name (`ROUTES.md`, "Names"), law addresses by the section's name, prohibitions by a live gloss, named keys by the project's own name (`Plumb` — «отвес»). The address stays precise, the name rides beside it (prohibition 2); the test: the human understands the mention without opening the law. Copies synced: claude adapter, codex adapter.
- `intent.md` (all four adapters): one line beside the register paragraph pointing to that section.

### Fixed

- `route-0` wording in the "Intent as Conductor" block (`intent.md`, `route-choice.md`, all adapters): "micro-edits without a card" corrected to the canon of `ROUTES.md` §3 — `route-0` is `Intent` itself, the edit shorter than its card, still carded; `route-1` named as a copy of `Intent`.
- `intent.md` (all adapters): the duplicated "Intent as Conductor" block replaced by a pointer — the full rule lives once, in `on-demand/route-choice.md`.
- `intent.md`, `intent-session-start.md` (all adapters): Step 1's parameter numbers marked as the `project-setup` skill's defaults — the skill holds the truth; a divergence is corrected in the next release.
- `intent-goal-opening.md` (all adapters): the "Who forms each one" table bridged with the Epic-9 interview — the table names who sets each goal's default at installation, the interview refines all nine from the human's answers.
- `run-protocol-anglicize` role carried into the protocol source (was project-only): claude reference plus gemini, zcode and minimax adapters, each with its own engine frontmatter and the adapter's title convention.

## [0.0.17] - 2026-11-10

### Added

- `Intent`: three-step launch and intake algorithm (`intent.md`, `intent-session-start.md`):
  - Step 1: Project configuration proposal in chat (thresholds attempts=3, volume=25, auto-compact window=250k, RAM disk via `vdisk-setup`, standard routes) to clear STOP START before any production work or brief interview. Heavy filesystem audits and external interview UI server startups are prohibited during start turns.
  - Step 2: The human's request is placed in `backlog` as the primary desire / anchor for the brief interview. The interview asks strictly about Epic 9 (`results` — what the human wants), from which `Intent` derives and populates all remaining project goals (Epics 1–8).
  - Step 3: `Intent` acts as conductor and economist: global stable goal opens maximum decomposition (`route-8`/`route-7`, `Spec` waves, `Kit` roles, runner chains); uncertainty and fog open adaptive agile routes (`route-0`…`route-5`, `over-2`…`over-4`) to optimize tokens, speed, and subagent selection.
- `SETUP.md` (core and scaffolds): Step 0 `setup-0-project-setup` in Epic "3. Project protocol" declaring the setup card explicitly.
- `route-choice.md`: section "Intent as Conductor: Global Decomposition vs. Adaptive Routing".
- `intent-goal-opening.md`: section "The Focus of Questions: Epic 9 as the Single Source for All Goals".

### Fixed

- `intent.md`: clarified `new-card.cjs` CLI flag syntax (`--route <N> --why <code> --stage card` or `--quick`), removed incorrect recommendation to run `sync-engines.cjs --check` during user turns.
- `forma-commit.cjs`: added automatic synchronization of `package-lock.json` version upon `--release`.

## [0.0.16] - 2026-11-10

### Added

- Installer: a verify profile for ZCode — the role mirror's parity with the reference (`gen-roles --check`), the adapter files from the manifest, the §8 reference closure, and the adapter's fit test run at every install; the `not verified: no profile yet` note for zcode is gone, and a drift is named with the address and the fix in the zcode row (the red verdict stays the main layer's — the core owns parity)
- Installer: a verify profile for Gemini is declared the same way (a parallel land in the same version)

## [0.0.15] - 2026-11-10

### Changed

- Installer: the auto-compact window is no longer asked or set at install — the menu is four steps ([1/4]…[4/4]); the `project-setup` skill offers the window at setup next to the cycle thresholds, and `--compact <n|off>` remains the explicit path (the human's own value is still never overwritten)
- `project-setup` skill: the adapter copies catch up with the core canon — the Routes step enters the claude/codex/minimax copies (six steps), and the thresholds step offers the Claude Code auto-compact window

## [0.0.14] - 2026-11-10

### Fixed

- Installer: the ZCode role mirror is rebuilt after the template step — the run roles the template writes into `.claude/agents/run/` landed in `.zcode/agents/` only on a rerun, so a first install with ZCode and a template ended "install is broken" (the mirror had 24 roles against 31 in the reference); covered by a regression test

## [0.0.13] - 2026-11-10

### Changed

- Installer: the engine menu shows Claude Code as the default — pre-selected as 1, marked as the core that is always installed and cannot be deselected; the numbers entered only add engines on top of it (the behavioral freeze was already there, now it is visible and covered by a menu test)

## [0.0.12] - 2026-11-10

### Added

- Board: `cycle-report` — the cycle summary for the Core verdict as one file: per-card five fields, the last stage line, per-node spend totals, gate statuses; selection by goal label and/or card list, markdown to stdout and/or `--out`
- Board: `card-move --stage` — the stage history line in the same call as the move, without a status change; the closed key list of seven, fail-closed on an unknown key or empty text, composes with `--session-spend`
- Board: `new-card --node` — the history lines carry the calling node (default `Intent`); numbering without a race: exclusive file create, rescan when the number is taken
- `project-setup` skill: a Routes step asks the project's human the five route questions (enabled routes, the small-task threshold, the external cheap model with its per-cycle cap, the batch acceptance size, the dispatcher) with recommended starting values — the human fills the values, the wizard never writes them silently
- release-check: publishing requires the changelog section of the declared version — a declared version without its section fails the release gate

### Changed

- i18n: live dictionaries synced with the clone (en/ru parity in both trees); plumb threshold aliases learn the scaffold's localized wording, so a fresh template's row parses
- Plumb: the reading line's verdict text reflects the actual comparison against the declared thresholds — a below-threshold noul no longer reports "passed"; fraction and percent spellings normalize to one scale
- README: the static version badge is replaced with a shields.io badge that follows the latest release tag
- The engine's console log speaks English across the board: the dashboard, `release-check` and the last six scripts that kept a Russian canon (test-runner, forma-commit, template-push, scaffold-engine and the rest), with the test expectations aligned to the English log

### Fixed

- `new-card`: the stage line separator and its missing dictionary key — the silent fallback printed the raw key code
- Plumb driver: the noul threshold parse swallowed a trailing comma into NaN and compared a percent against a fraction, so recalibrated rows read as passed

## [0.0.11] - 2026-11-09

### Added

- CHANGELOG.md (Keep a Changelog, sections 0.0.8-0.0.10 backfilled); release notes publish the changelog section of the released version, GitHub auto notes are always on

### Changed

- Installer: check marks tint on TTY only - green ok / red fail, plain text in pipes, tests and CI
- release-check: a date in CHANGELOG.md is not a project trace - the version history is published by design (per-file exception + test)

## [0.0.10] - 2026-11-09

### Added

- Scaffold packages (en and ru) bundle in `templates/_scaffold` with installer support, a `scaffold-sync` tool and localized parity tests
- Core skills `project-setup` and `vdisk-setup` with multi-engine adapters (claude, codex, gemini, minimax, zcode)
- Board: law-gate checkers for external exits, thresholds declared as a gate, push verify rule, goal-freeze checker; quick incubator mode in `new-card`
- Law: epic "3. Project protocol" requirements defined; english-only skill authoring enforced
- English-code gate: executable code of the template clean zones carries no Cyrillic

### Changed

- All executable code anglicized — board core, skill scripts, hooks, spend accounting, dashboard modules, adapters, tests (identifiers, comments, canonical strings; i18n dictionaries keep the localized surface)
- Release versions synchronized across plugin, package and lock files
- `vdisk-setup` skill: enhanced RAM-disk detection

### Fixed

- Dashboard: zombie supervisor processes prevented, clean cross-platform process teardown
- zcode and gemini adapters: i18n resolves from the installed project root

## [0.0.9] - 2026-11-08

### Added

- Budget-change gate, stop-row trace check, thresholds declared, strict dispatch marker
- Exact-number card resolver
- Credentials scanner ships with a hook
- Goal-freeze checker ships in the core board checks

### Changed

- Law compressed to its holders

## [0.0.8] - 2026-11-07

### Added

- Push-verdict rule in engine roles: a push is finished by the remote's checks verdict, not by git's exit code
- zcode adapter: card-and-board paragraph parity (gate-and-verdict criterion)

## [0.0.7] - 2026-11-07

### Added

- adaptive test runner `scripts/test-runner.cjs` with RAM disk auto-detection and a `setup-ramdisk.ps1` helper; the surgical-testing rules land in the engine roles - intermediate passes run only the affected module's tests
- the board's readiness checks enter the template core: `check-ready.cjs` and `check-ready-sandbox.cjs` under `skills/forma/core/board/`, registered in the checks index
- ram-disk temp rule in all engine roles (intent, kit, run - claude, gemini, minimax, zcode adapters): temporary artifacts go to a per-project subdirectory of the resolved temp base; setup notes in `SETUP.md`

### Fixed

- zcode adapter test passes on a machine without the ZCode host: `transcriptsDir` answers null where no host rollout exists (CI red on ubuntu), and `mainSessions` restores the outer `ZCODE_HOME` provided by the caller

## [0.0.6] - 2026-11-07

### Changed

- the zcode install is self-sufficient on a fresh machine: `installZCode` ships the shared skills mirror (`.agents/skills`, the codex adapter zone copy) and rebuilds the role mirror from `.claude/agents` at install time; host runtime data (`.state/`) leaves the shipped adapter and is never installed
- the `engine-to-protocol` transfer map covers the zcode adapter with flat subpaths; the adapter test checks `transcriptsDir` existence only where the host runs ZCode; `engines-install` tests cover zcode - fresh install green end to end, claude auto-installed as core, dormant rejections unchanged

## [0.0.5] - 2026-11-07

### Added

- ZCode engine in the installer: the adapter suite in `skills/forma/adapters/zcode/` - role files, on-demand holders, run roles, `forma-adapter.cjs`, `gen-roles.cjs`, `lint-agent-keys.cjs`, `rules/zcode-8.md` and the adapter test
- Gemini promoted from beta; Claude ensured by default as the core engine

### Changed

- READMEs (en, ru): Gemini and ZCode promoted to ready status in badges and docs; community website URLs move to formamind.pro and formamind.tech

### Fixed

- date trace in `test-zcode-adapter`

## [0.0.4] - 2026-11-07

### Changed

- `engine-switch` rebuild skips engines whose adapter is not installed, covered by new test cases

## [0.0.3] - 2026-11-07

### Changed

- the installer, plugin update hooks and docs point at `FormaMindPro/formamind` - repository URLs across `marketplace.json`, `plugin.json`, `LICENSE`, the en/ru READMEs, `bin/forma.cjs`, the package files, adapter skills and `check-plugin-update` hooks, i18n messages and the manuals
- i18n: the live module and `keys.json` carried into the template, `.forma/i18n` covered in the transfer map; test fixtures and golden records aligned with the live checks

## [0.0.2] - 2026-11-06

### Changed

- version bump to `0.0.2` in `.claude-plugin/plugin.json` - the engine continues the FormaMind numbering

## [0.0.1] - 2026-11-06

### Added

- initial release: the Forma engine imported at `FormaMind v0.0.1` - the `.claude-plugin` manifests, the `bin/` installer, engine skills and adapters, `scripts/`, `templates/`, `docs/`, `test/` and the en/ru READMEs (869 files)
