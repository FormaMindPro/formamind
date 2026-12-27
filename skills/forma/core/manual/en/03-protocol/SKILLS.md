# Skills and plugins

A registry of everything related to the «Форма» protocol — one section per marketplace plugin of `FormaMindPro/formamind` (`.forma/protocol/.claude-plugin/marketplace.json`), plus a kanban board that is not a plugin. The core (`forma`) brings everything the protocol cannot work without, in a single call. Two separable pieces remain: the project template (a plugin, chosen by the human) and the kanban board (an external editor extension, a mandatory condition).

**Rule:** a new plugin in the marketplace means a new section here, in the same attempt the plugin is registered in. The one who created the plugin adds it.

---

## `forma` (core, mandatory)

The protocol itself — the five nodes (Intent/Spec/Kit/Run/Core), route laws, cards, thresholds — **and everything it cannot work without: both interview variants, the dashboard with the knowledge graph, and core skills.** Installed once per project as `AGENTS.md` (the law, §1–7) + `.claude/rules/claude-8.md` (§8 of Claude Code) + `.claude/agents/` + `.claude/hooks/` (+ in parallel `.agents/rules/gemini-8.md` + `.agents/plugins/forma/` for Google Antigravity):

- **interview** — the terminal skill `grilling` and the browser page `forma-grill-with-ui` (a fork of [`jasonku09/grill-with-ui`](https://github.com/jasonku09/grill-with-ui), MIT, Russian interface, reworked for our formats); `Intent` chooses between them itself — browser by default when available, otherwise the terminal (`intent-goal-opening.md`, "Epic");
- **dashboard** — a local interface for node spend/tooling (`node .forma/dashboard/serve.js` → `localhost:5050`, live SSE update when a card is edited) and the knowledge graph (`graphify`) as one tab of the same interface, not a separate window. It carries a forked copy of the third-party `graphify` skill (version `0.6.0` as of the fork) — upstream updates are pulled in manually, only after checking completeness and compatibility, not automatically. Graph rebuild is configured in `.forma/dashboard/graphify.config.json`: `trigger.mode` (`off` by default, or `history-accumulation` based on accumulated history) and `executor.channel` (`internal` by default — via a live session, or `external` — via `.claude/scripts/external-model-bridge.cjs`, requires a key in `.env` and money);
- **virtual disk (`vdisk-setup`)** — a core skill to provision and verify the adaptive RAM disk (`R:\forma-tmp` / `/dev/shm/forma-tmp`). Accelerates tests, web page builds, and heavy file I/O operations by 2x–8x (in protocol benchmarks: 7.5x on file creation through direct CPU IMC access to DDR memory). Prevents physical SSD wear and clutter from residual files. Offered on a JIT basis with interactive user choice and graceful fallback to `os.tmpdir()`;
- **onboarding wizard (`project-setup`)** — an initial setup core skill that clears the "STOP START" gate (`AGENTS.md` §3): guides step-by-step through RAM disk provisioning (`vdisk-setup`), canonical thresholds (cycle volume `volume=25`, task attempts `attempts=3`), Plumb decision model (the external executor from `project/config/PROJECT.md` or the engine zone's built-in fallback — its weakest and cheapest executor; thresholds in `project/config/PROJECT.md`, 100 calls limit), project localization (scaffold verification, translation flow for languages beyond `ru`/`en`), and Step 6 `market-interview` (or explicit `status: skipped` recorded in `project/ops/MARKET.md`);
- **marketing contour skills & `Run` roles** — built-in core skills (`market-interview`, `market-radar`, `feedback-to-goals`, `content-factory`, `video-blueprint`, `ffmpeg-skill`, `manim`, `motion-design`, plus the 9 Apache-2.0 HyperFrames suite skills: `hyperframes`, `hyperframes-cli`, `hyperframes-registry`, `reverse-any-video`, `style-sampling`, `slideshow`, `media-use`, `remotion-to-hyperframes`, `figma`, `documentary-collage-motion`) paired with five canonical `Run` roles (`run-market-scout`, `run-offer-architect`, `run-content-director`, `run-media-producer`, `run-distribution-analyst`) covering market onboarding, open-source territory radar under `acceptance-market`, turning customer feedback into backlog goals, motion direction, local FFmpeg editing/scene-strip storyboards, Manim explanatory diagrams, HyperFrames HTML-to-video compositions (with bundled SFX), and product-grounded video blueprints.

The core carries nothing domain-specific — common laws and common tooling, the same for any project on this schema.

Installation: `claude plugin install forma@forma` → the `forma` skill (`/forma`, or simply «поставь Форму» / «обнови Форму» in words).

Details — `.forma/protocol/skills/forma/SKILL.md`.

---

## `forma-wordpress-novamira`

A separable project template — WordPress development with the help of Novamira MCP (+ Elementor) with Aura/Magnific bundled. Two ready-made skills (`novamira-wp-deploy`, `novamira-wp-elementor`) + an installer for an empty `project/config/SITE.md` stub (an architectural snapshot of a specific site — its own for each project, not portable in general form; product data lives in `project/`, never in `.claude/skills/`). Separated because the template predetermines the working experience — a route the project is only learning to form and pass along; the core does not depend on this decision.

Installation: `claude plugin install forma-wordpress-novamira@forma`.

Details — `.forma/protocol/templates/forma-wordpress-novamira/README.md`.

---

## 3-layer Skill Library (`skills-catalog.json`)

Protocol and project skills are indexed in `skills-catalog.json` (canonical template in `.forma/templates/skills-catalog.json`, maintained under Epic 4 `Describer`) across three ownership layers:

- **`core`** (`.forma/skills`) — protocol-managed skills synced to engine adapters.
- **`project`** (`project/extensions/custom/skills`) — project-owned custom skills, never synced into clean protocol zones.
- **`harness`** — read-only discovery of active harness plugins and skills; external skills are never copied into `.forma/skills`.

**Resolution & guard:** skills resolve in `project -> core -> harness` precedence order under the `warn_and_protect_core` shadowing policy (protected-core shadowing guard blocks `project` or `harness` skills from overriding protected core prefixes such as `forma-`, `project-setup`, `human-register`, `acceptance-`, `market-`, `feedback-`, and `content-factory`). Sync and validate the library with `node .forma/scripts/catalog-sync.cjs --check` (or `--selftest`).

---

## Kanban board (not a plugin of this marketplace)

A mandatory external condition, not a recommendation: without the VS Code Kanban Markdown extension (`code --install-extension LachyFS.kanban-markdown`), the `.devtool/features/` cards remain just a folder of `.md` files — the dashboard, the graph, and the criterion check have no data source. Installed manually as an editor extension (VS Code or Antigravity), because otherwise there is no way — no Claude Code plugin can install an extension for a third-party editor. Details — `.forma/manual/en/03-protocol/ZONES.md`, zone 3 "Core — kanban .forma/board".
