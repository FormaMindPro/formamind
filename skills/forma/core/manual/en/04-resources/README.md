# 4. Project resources

Code type: `resources` · main goal: `project/goals/goal-resources/GOAL.md`

Everything needed to realize the project: references, assets, images, ideas, prompts — the resource side that is "put on" the structure. Interviews have moved from here to section 6.

| | |
|---|---|
| **Who forms the goal** | **the human**, from the brief; `Intent` doesn't sketch it for them |
| **Route** | `Intent` gathers resources together with the human; the route is named by the card's label; the brief is a fulcrum and is not rewritten without the human's word (`AGENTS.md` §1) |
| **Who confirms** | the human |

## Epic 4 `Describer` Scope (`project/resources/`)

Epic 4 `Describer` (`asset-describer`) runs as a short service contour under `Core` (`core_auto_human_on_alert`, no routine human approval; human is involved only on alerts or exceptions) on triggers `assets.unindexed`, `market.scan_requested`, `feedback.incoming`, and `channel.updated`. It observes, structures, and indexes three zones under `project/resources/` without making positioning decisions or writing marketing copy:

- **`internal/`** — internal project assets (screenshots, photos, diagrams, mockups, banners, documents, text briefs) indexed in JSON v2.
- **`channels/`** — registry of connected and available external research, production, and feedback channels (`channels-registry.json`, seeded from the canonical template with status and env var names only — never raw secrets).
- **`market/`** — external territory intelligence gathered directly or via `market-radar` workflows: competitor snapshots, verbatim audience quotes and language mining, category trends, and customer feedback or refusal logs. Every external collection is guarded by `acceptance-market`: open and public sources only, verbatim quotes with source URLs or references, no covert scraping, no auth-wall bypass, and no invented quotes.

## Connectors Library (`connectors-catalog.json`)

Alongside `channels-registry.json` and `skills-catalog.json`, Epic 4 `Describer` maintains the stack-agnostic Connectors Library (`connectors-catalog.json`, canonical template in `.forma/templates/connectors-catalog.json`, 30 connectors total; analogous to Epic 1 `Broker` for LLM providers) covering 4 categories:

- **`research-trends`** — public social listening, audience language mining, web extraction, keyword/SERP demand (`dataforseo`), and competitor ad transparency.
- **`media-production`** — 3D visualization, motion templates, image generation, upscaling, visual asset workflows, and the 5 video-stack connectors (`voice-studio`, `hyperframes`, `ffmpeg`, `google-colab`, `whisper-stt`).
- **`feedback-crm`** — owned customer tickets, public comments, and refusal interview logs without exposing PII.
- **`publishing-analytics`** — scheduled social posting (`postiz`, `buffer`, `smmplanner`, `telegram-publishing`, `vk-publishing`, `youtube-publishing`, `web-cms-publishing`, `email-campaigns`) and SEO/web/product analytics (`google-search-console`, `google-analytics-4`, `yandex-metrika`, `yandex-webmaster`, `posthog`).

Video production presets live alongside the catalog in `video-formats.json` (canonical template in `.forma/templates/video-formats.json`, 5 base video formats: `feature-demo-30s`, `build-in-public`, `problem-real-fix`, `before-after`, `myth-vs-reality`). Starter market document templates live in `.forma/templates/market/` (`MARKET.md`, `icp.md`, `cjm.md`, `offer.md`). Setup and guarded publishing guides live in the core skills `external-connectors` and `social-publishing`.

**Transport chain & secret hygiene:** each connector resolves transports in `mcp -> cli -> rest` order (harness-native MCP and CLI transports take priority over direct REST fallbacks). The catalog stores only env var names and boolean availability checks — zero raw secrets are ever stored or printed. Validate both libraries with `node .forma/scripts/catalog-sync.cjs --check`.

## Why so — where it's explained

- [PROTOCOL.md](../03-protocol/PROTOCOL.md) — “Qualification”
- [PROTOCOL.md](../03-protocol/PROTOCOL.md) — “The gap between the image and the body”
- [PROTOCOL.md](../03-protocol/PROTOCOL.md) — “How conception slides”
- [PROTOCOL.md](../03-protocol/PROTOCOL.md) — “Each Node’s View of the Brief — Before the First Card”

Material — `project/brief/`.
