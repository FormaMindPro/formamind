---
name: market-radar
description: External territory intelligence for Epic 7 Run (run-market-scout) and Epic 9 Intent - scans public channels from channels-registry.json (ScrapeCreators, Treg, Apify, Firecrawl, TGStat, YouTube Data API, public ad libraries) under acceptance-market research guards and writes structured outputs into project/resources/market/.
---

# market-radar - external territory intelligence

Structured listening across public channels before positioning, offer design, or content production. Every output feeds `acceptance-market`: barrier distributions, verbatim audience language, and competitor moves backed by dated public sources.

## Sources - channels-registry.json

Read `channels-registry.json` first to see which public intelligence connectors are active and configured for the project:

- **ScrapeCreators** - primary multi-platform public social API (30+ networks including TikTok, Instagram, YouTube, Telegram, Reddit, X, LinkedIn, plus Meta/Google/TikTok/LinkedIn ad libraries), comments, and video transcripts.
- **Treg** - unified pay-per-call agent API proxy and MCP gateway (`X-Treg-Token`) for cross-platform trend search, viral hooks, and social discussions with BYOK support.
- **Apify** - public social profiles, external reviews (Google Maps, Trustpilot, G2, app stores), comment threads, and catalog listings via approved public actors.
- **Firecrawl** - public landing pages, pricing pages, changelogs, and documentation snapshots.
- **TGStat** - public Telegram channel metrics, post archives, and audience reaction trends.
- **YouTube Data API** - public video metadata, transcripts, and viewer comment threads.
- **Public ad libraries** - Meta Ad Library, Google Ads Transparency Center, TikTok Commercial Content Library, and equivalent open registries.

If a connector is unconfigured, rate-limited, or missing credentials, record it in `scan-summary.json` under `skipped_sources` with the exact reason; never work around missing access or invent proxy data.

## Research guards (from `acceptance-market`)

- **Public and open sources only.** Zero covert scraping, zero private groups, zero login-walled personal spaces, zero hidden recording, and zero fabricated research prompts. If reading the collection log aloud to the researched would embarrass the researcher, do not run it.
- **Verbatim language mining.** Keep audience wording exact, unedited, and attributed with source URL and capture date. Never paraphrase a quote and label it verbatim.
- **Feeling is data about its bearer, never evidence.** Audience emotion names the stake a message must meet; it never proves a factual claim.
- **Particulars over generalizations.** Every claim about a segment or competitor carries a verbatim quote or dated public source; an unsupported inference is marked explicitly as `guess`.
- **Symmetry.** Every file under `project/resources/market/` must survive being read by the audience or competitors it describes.

## Language mining by the five barriers

Tag every captured quote with the single dominant barrier it expresses:

| Barrier | Word cloud signals | What the speaker is asking |
|---|---|---|
| `beauty` | vision, look, result, outcome, dream, before/after | What does the real thing look like? |
| `simplicity` | steps, how long, setup, workflow, effort, time | What do I actually have to do? |
| `individuality` | for my case, my team, my niche, unlike others, fits | Does this work for someone like me? |
| `honesty` | price, hidden fee, catch, proof, review, guarantee, refund | What does it cost and where is the proof? |
| `naturalness` | cancel, lock-in, export, free trial, leave, risk-free | How easy is it to start and walk away? |

Count quotes per barrier to expose the dominant stake of the territory.

## Output layout (`project/resources/market/`)

Write all scan artifacts into `project/resources/market/` (never into clean-zone protocol paths):

1. **`competitors.md`** - one section per competitor: public URL, date checked, opening barrier (which barrier they lead with), offer structure, visible price/conditions, visible exit path, proof format, creative overdose patterns observed, and verified gaps with source URLs.
2. **`language-bank.md`** - verbatim quotes grouped under the five barrier headings (`## Beauty`, `## Simplicity`, `## Individuality`, `## Honesty`, `## Naturalness`). Each entry carries: exact quote, channel, source URL, date (`YYYY-MM-DD`), and speaker stake.
3. **`trends.md`** - recurring territory shifts, active ad angles, channel mood changes, and rising buyer objections, each anchored to dated public links and quote references from `language-bank.md`.
4. **`scan-summary.json`** - machine-readable run summary:

```json
{
  "scanned_at": "YYYY-MM-DDTHH:MM:SSZ",
  "registry_path": "channels-registry.json",
  "sources_used": [],
  "skipped_sources": [],
  "competitors_count": 0,
  "quotes_by_barrier": {
    "beauty": 0,
    "simplicity": 0,
    "individuality": 0,
    "honesty": 0,
    "naturalness": 0
  },
  "artifacts": [
    "project/resources/market/competitors.md",
    "project/resources/market/language-bank.md",
    "project/resources/market/trends.md",
    "project/resources/market/scan-summary.json"
  ]
}
```

## Workflow

1. Read `channels-registry.json` and the card's scan scope (target segment, competitors, queries, date window).
2. Query only enabled public sources; log skipped or failed connectors factually.
3. Extract competitor observations and verbatim quotes; strip personal identifiers that are not public business handles.
4. Classify each quote into one of the five barriers and compute barrier counts.
5. Write `competitors.md`, `language-bank.md`, `trends.md`, and `scan-summary.json`.
6. Verify every claim has a URL/date or is marked `guess`, and confirm zero covert or private-space data entered the output.
