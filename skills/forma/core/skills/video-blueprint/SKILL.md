---
name: video-blueprint
description: Product-grounded video production blueprint connecting market-radar external truth (transcripts, hooks, verbatim quotes) with internal artifacts (_assets.json, docs, live captures), schema video-blueprint.json, local-cloud engine routing, FFmpeg Vision QC keyframes, and pattern-library feedback loops.
---

# video-blueprint - product-grounded video production blueprint

Builds executable, honesty-checked video blueprints before any renderer runs. Bridges external market research (**Epic 7 `Run`** / `market-radar`) with internal indexed project assets (**Epic 4 `Describer`**):

- **External truth (`market-radar`):** public video transcripts, hook/pacing structures, trends, and verbatim audience quotes from `project/resources/market/language-bank.md` and `trends.md` (via ScrapeCreators, Treg, or approved public connectors).
- **Internal truth:** verified records from `project/resources/_assets.json`, `project/docs/`, `project/experience/`, closed board cards, and fresh live UI screen captures.

**Core rule:** `1 real market quote x 1 real product artifact x 1 barrier`. Never invent UI, stock dreams, or audience pain to fill a timeline.

## 1. Reference deconstruction (structure, never plagiarism)

Study public winning videos in the target channel via ScrapeCreators or Treg transcripts. Extract only reusable structural mechanics:

- **Hook (0-3s):** opening question, visual contrast, or motion interrupt.
- **Pacing and cut rhythm:** average shot length (seconds), beat density, pattern-interrupt timestamps.
- **Proof beat:** exact moment the real thing, demo, or verifiable artifact appears.
- **CTA transition:** how the clip closes its single barrier and hands off to the next step without rushing commitment.

Drop all competitor wording, footage, brand claims, and unverified numbers. Record the source URL and capture date alongside the extracted pattern.

## 2. Internal asset grounding ("show the real thing")

Map every scene beat to concrete internal evidence before writing render instructions:

- Bind visual beats to real `asset_id` entries in `project/resources/_assets.json`, verified claims in `project/docs/` or `project/experience/`, outputs of closed board cards, or fresh live UI screen captures (`screen-capture`).
- Reject any beat that relies on imagined interfaces, mock dashboards passed off as live, or decorative stock-photo promises.
- If a required artifact does not exist yet, flag the missing capture or asset gap explicitly before routing to production.

## 3. `video-blueprint.json` schema

Write one `video-blueprint.json` per deliverable inside the card's folder, referencing a preset `format_id` from `video-formats.json`:

```json
{
  "format_id": "reel-demo-30s",
  "barrier": "simplicity",
  "source_quote": {
    "text": "Verbatim audience quote from language-bank.md",
    "source_url": "https://example.com/public-post",
    "captured_at": "YYYY-MM-DD"
  },
  "reference_pattern": {
    "source_url": "https://example.com/public-video",
    "captured_at": "YYYY-MM-DD",
    "hook_0_3s": "Open on live workspace friction in one frame",
    "avg_shot_s": 2.5,
    "cut_rhythm": "0-3s hook, 3-18s three-step demo, 18-26s proof beat, 26-30s CTA",
    "proof_beat_s": 18,
    "cta_transition": "Name exact next step and visible exit before link"
  },
  "voice": { "engine": "voice-studio", "profile": "brand-default", "target_lufs": -14 },
  "subtitles": { "engine": "whisper-stt", "format": "srt", "burn_in": true },
  "assembly": { "engine": "ffmpeg", "fps": 30, "codec": "h264" },
  "outputs": ["9:16", "16:9", "cover"],
  "scenes": [
    {
      "id": "s1",
      "start_s": 0,
      "end_s": 3,
      "voiceover": "Spoken line grounded in source_quote.",
      "on_screen_text": "Short hook headline",
      "engine": "screen-capture",
      "asset_ref": "asset-001",
      "barrier_role": "open"
    },
    {
      "id": "s2",
      "start_s": 3,
      "end_s": 18,
      "voiceover": "Exact steps with real cost visible.",
      "on_screen_text": "Step 1 -> Step 2 -> Step 3",
      "engine": "hyperframes",
      "asset_ref": "docs/workflow.md",
      "barrier_role": "answer"
    }
  ]
}
```

Valid `scenes[].engine` values: `hyperframes`, `greenlight`, `openmotion`, `magnific`, `screen-capture`, `colab`. Valid `barrier` values: `beauty`, `simplicity`, `individuality`, `honesty`, `naturalness`.

## 4. Local-cloud engine routing table

Route each scene and post-production step to the leanest tool that matches its artifact:

| Engine | Best for | Output |
|---|---|---|
| `HyperFrames` | HTML/CSS/JS/GSAP crisp code-to-video motion graphics, UI demos, charts, titles, SRT-synced overlays | Clean alpha or opaque clips synced to SRT |
| `GreenLight Dash/Forge` | 3D scenes, lookdev, VFX, hero shots, reels edits | Rendered hero shots and graded cuts |
| `OpenMotion` | Editable motion templates and reference recreation | Editable template timelines and exports |
| `Magnific` | Covers, key visuals, consistent still sets | High-res stills and thumbnail art |
| `Voice Studio` | Local voiceover TTS, brand voice, narration prep | Normalized WAV/MP3 narration track |
| `Google Colab` | Offloaded GPU tasks: batch Whisper, upscaling, background removal, B-roll generation, heavy renders | Processed frames, SRTs, or GPU clips |
| `FFmpeg` | Capture, multi-aspect assembly (`9:16`, `16:9`, `1:1`), loudness normalization, subtitle burn-in, QC keyframe extraction | Final MP4 deliverables and QC PNG frames |

Use `Whisper STT` (local or batched on `Google Colab`) to derive frame-accurate SRT timestamps from the final `Voice Studio` track before syncing `HyperFrames` overlays and `FFmpeg` burn-in.

## 5. Vision QC via FFmpeg keyframes

Before marking any render ready, extract 5 to 8 evenly spaced plus critical-moment keyframes (`0.5s`, `2s`, mid, CTA, and end) into the card's work folder and inspect every frame visually:

```sh
# Substitute T_mid, T_cta, and T_end (seconds) from the video duration and blueprint CTA start
ffmpeg -i final_9x16.mp4 -vf "select='lt(prev_pts*TB,0.5)*gte(pts*TB,0.5)+lt(prev_pts*TB,2.0)*gte(pts*TB,2.0)+lt(prev_pts*TB,T_mid)*gte(pts*TB,T_mid)+lt(prev_pts*TB,T_cta)*gte(pts*TB,T_cta)+lt(prev_pts*TB,T_end)*gte(pts*TB,T_end)'" -vsync vfr qc_%02d.png
```

Check every extracted frame for:

- **Safe zones:** titles, captions, and CTAs clear of Reels/Shorts/TikTok top bars, right-rail icons, and bottom captions.
- **Subtitle legibility:** high contrast, readable font size, no line clipping, accurate wording matched to voiceover.
- **Signal integrity:** zero black frames, frozen duplicates, corrupted alpha edges, or broken aspect crops.
- **Real-product accuracy:** visible UI, numbers, pricing, and steps match the cited `asset_ref` and current product state.

Any failed frame blocks release and sends the offending scene back to its engine (or back to blueprint revision) before re-assembly.

## 6. Feedback and pattern library loop

After publishing and collecting real audience response:

1. Save reusable winning hook, pacing, and cut-rhythm structures - alongside observed retention drop timestamps - into `project/resources/market/patterns/` (keeping external source URLs, blueprint `format_id`, and barrier tags; never inventing metrics).
2. Route audience comments, objections, and refusal reasons back through `feedback-to-goals` so `product-gap`, `message-gap`, and `channel-gap` signals feed the next cycle without mutating `GOAL.md`.
