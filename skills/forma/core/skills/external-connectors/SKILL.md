---
name: external-connectors
description: Unified setup, discovery, and health-check guide for external marketing, research, analytics, publishing, and media connectors defined in connectors-catalog.json (used by Epic 7 Run and Epic 9 Intent) under mcp -> cli -> rest resolution and Prohibition 15 secret hygiene.
---

# external-connectors - connecting external research, analytics, publishing, and media services

Guides projects through enabling and verifying external services registered in `.forma/templates/connectors-catalog.json` and `project/resources/channels/channels-registry.json`. Used by **Epic 7 `Run`** (e.g., `run-market-scout`, `run-offer-architect`, `run-content-director`, `run-distribution-analyst`) and **Epic 9 `Intent`** (analogous to **Epic 1 `Broker`** for LLM providers; Epic 4 `Describer` only indexes local assets/files).

## Core contract

1. **Multi-transport resolution (`mcp -> cli -> rest`):** harness-native MCP servers and local CLIs take priority over direct REST fallbacks.
2. **Secret hygiene (Prohibition 15):** store real keys ONLY in `.env` (never committed) or `project/VARS/credentials.md` (site/account credentials). Catalogs, cards, and logs record only variable names (`AUTH_ENV`) and boolean presence (`present` | `absent`).
3. **Zero-token verification:** run `node .forma/scripts/catalog-sync.cjs --check` to verify skill layers, connector schemas, and `.env` key presence without spending LLM tokens.
4. **Stack separation:** core `connectors-catalog.json` contains universal, stack-agnostic services only; stack-specific connectors (such as CMS or self-hosted infra plugins) live in the project template layer (`project/extensions/template/`).

## Connector categories and setup recipes

### 1. Research and Trends (`research-trends`)
- **ScrapeCreators** (`SCRAPECREATORS_API_KEY`): REST API for 30+ public social networks, comments, video transcripts, and ad libraries.
- **Treg** (`TREG_API_TOKEN`): unified MCP/CLI/REST gateway for cross-platform social search, reviews, leads, and AI media. If installed in the active harness (`~/.agents/skills/treg`), `catalog-sync.cjs` discovers it automatically without copying.
- **Apify** (`APIFY_API_TOKEN`): MCP/CLI/REST public actors for reviews, catalogs, and comments.
- **Firecrawl** (`FIRECRAWL_API_KEY`): MCP/REST markdown extraction for public competitor pages, pricing, and docs.
- **TGStat** (`TGSTAT_API_TOKEN`): REST API for public Telegram channel metrics and brand mentions.
- **YouTube Data API** (`YOUTUBE_API_KEY`): REST API for public video metadata and comment threads.
- **Public Ad Libraries** (no key required): Meta Ad Library, Google Ads Transparency Center, TikTok Creative Center.

### 2. Publishing and Analytics (`publishing-analytics`)
- **Scheduled social posting:**
  - **Postiz** (`POSTIZ_API_KEY`): open-source/cloud MCP or REST scheduler for X, LinkedIn, Instagram, TikTok, YouTube, Reddit, Telegram, Threads, Bluesky.
  - **Telegram Publishing** (`TELEGRAM_BOT_TOKEN`): MCP or Bot API for scheduled posts and public channel metrics.
  - **Buffer** (`BUFFER_ACCESS_TOKEN`) / **SMMplanner** (`SMMPLANNER_API_TOKEN`) / **VK Publishing** (`VK_ACCESS_TOKEN`): regional and global social schedulers.
  - **YouTube Publishing** (`YOUTUBE_OAUTH_TOKEN`) / **Web CMS Publishing** (`WEB_CMS_API_TOKEN`) / **Email Campaigns** (`EMAIL_PROVIDER_API_KEY`): owned distribution channels.
- **SEO and web/product analytics:**
  - **Google Search Console** (`GSC_API_TOKEN`) and **Google Analytics 4** (`GA4_API_TOKEN`): search queries, indexing, traffic, and conversions.
  - **Yandex Metrika** (`YANDEX_METRIKA_TOKEN`) and **Yandex Webmaster** (`YANDEX_WEBMASTER_TOKEN`): web analytics and search indexing.
  - **DataForSEO** (`DATAFORSEO_API_KEY`): keyword demand, SERP, and backlink intelligence.
  - **PostHog** (`POSTHOG_API_KEY`): product analytics, funnels, and retention tracking.

### 3. Feedback and CRM (`feedback-crm`)
- **Support and Refusals Log** (no key required): local anonymized tickets, public comments, and refusal interviews feeding `feedback-to-goals`.

### 4. Media Production (`media-production`)
- **Voice Studio**, **Whisper STT**, **HyperFrames**, **GreenLight Dash/Forge**, **OpenMotion**, **Magnific** (`MAGNIFIC_API_KEY`), **Google Colab**, **FFmpeg**.

## Verification workflow

1. Add only the required variable names and values to the local `.env` (using `.env.example` as reference).
2. Register active project channels in `project/resources/channels/channels-registry.json` (copied from `.forma/templates/channels-registry.json`).
3. Run `node .forma/scripts/catalog-sync.cjs --check` and confirm zero errors and expected connector statuses.
4. Never print or paste secret values into chat, cards, or committed files.
