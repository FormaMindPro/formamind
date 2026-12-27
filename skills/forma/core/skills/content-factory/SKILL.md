---
name: content-factory
description: Barrier-driven content production pipeline from market-radar verbatim quotes through acceptance-market barrier mapping, single-barrier scripts/video-blueprints, local-cloud media production (Voice Studio, HyperFrames, GreenLight Dash/Forge, OpenMotion, Magnific, Google Colab, Whisper STT, FFmpeg + Vision QC), overdose/honesty guard checks, and publication packages.
---

# content-factory - barrier-driven content pipeline

Turns verified audience language into finished content and media packages without creative overdose or hidden terms. Every artifact answers one barrier cleanly and hands the person to the next.

## Production spine

Follow the six stages in order; never skip the guard check:

`market-radar quotes -> acceptance-market barrier map -> script/storyboard & video-blueprint (1 artifact = 1 barrier) -> media production (local-cloud video stack + Vision QC) -> overdose & honesty guard check -> publication package`

1. **Source quotes (`market-radar`)** - pull verbatim quotes and dominant barrier counts from `project/resources/market/language-bank.md`. Do not invent audience pain from memory.
2. **Barrier map (`acceptance-market`)** - assign each campaign piece to one barrier (`beauty`, `simplicity`, `individuality`, `honesty`, or `naturalness`) and one channel that can hold its mood.
3. **Script and storyboard (1 artifact = 1 barrier)** - write the script, shot list, or copy block so it answers its single barrier and opens cleanly into the next barrier. For video pieces, compile `video-blueprint.json` via `video-blueprint` referencing a `format_id` from `video-formats.json` (`1 real market quote x 1 real product artifact x 1 barrier`). Never cram two barriers into one block; a headline carries the image (`beauty`) and never tries to close doubt with claims.
4. **Media production** - execute approved scripts and `video-blueprint.json` scenes through the local-cloud stack:
   - **Voice Studio** - local voiceover TTS, brand voice, and narration prep.
   - **Whisper STT** - frame-accurate SRT transcription and timestamp alignment (local or batched on Google Colab).
   - **HyperFrames** - HTML/CSS/JS/GSAP crisp code-to-video motion graphics, UI demos, charts, titles, and SRT-synced overlays.
   - **GreenLight Dash/Forge** - 3D product visuals, lookdev, VFX, hero shots, and reels edits.
   - **OpenMotion** - editable motion templates, explainers, and reference recreation.
   - **Magnific** - covers, key visuals, consistent-style image sets, and still assets.
   - **Google Colab** - offloaded GPU jobs (batch Whisper, upscaling, background removal, B-roll generation, heavy renders).
   - **FFmpeg + Vision QC** - capture, multi-aspect assembly (`9:16`, `16:9`, `1:1`), loudness normalization, subtitle burn-in, and 5 to 8 keyframe visual inspection (safe zones, subtitle legibility, zero black/glitched frames, real-product accuracy).
   Keep every asset linked to its source script/blueprint and register final outputs in the project's asset registry when required by the role.
5. **Overdose and honesty guard check** - run the pre-release checklist below and write the guard note directly next to the artifact.
6. **Publication package** - assemble final deliverables in the card's folder: approved copy, captions, `video-blueprint.json` (with `format_id`), rendered media paths (`9:16`, `16:9`, `cover` as scoped), QC keyframe sign-off, alt text, channel target, barrier tag, and guard check sign-off. After release, feed winning patterns and audience responses back via `video-blueprint` pattern library and `feedback-to-goals`.

## Supported formats

- **Short-form video (Reels / Shorts / TikTok)** - 15 to 60s vertical script with beat-by-beat visual storyboard, hook carrying one real image (no stock dream), caption, and handoff to the next barrier.
- **Stories sequences** - 3 to 7 frame arc walking strictly in acceptance order (one barrier per frame group, never asking for commitment before proof).
- **Landing page blocks** - five-block spine (`Opening image` -> `Steps` -> `Fit` -> `Proof` -> `Exit`), each block carrying its guard line inline.
- **Social posts** - single-barrier text or carousel anchored to one verbatim audience quote or one real product demonstration.
- **Product release announcements** - what changed in plain words, who it fits (named case), real steps to try it, honest limits/price impact, and reversible opt-in.

## Mandatory pre-release checklist (anti-overdose and truth-before-commitment)

Every artifact must pass all six checks before release; write the pass/fail lines next to the artifact itself:

- [ ] **Single-barrier discipline:** Artifact answers exactly one barrier (or one ordered sequence with one barrier per block) and hands cleanly to the next.
- [ ] **No creative overdose:** Checked against the five extremes - no stock-photo dream (`beauty`), no steps hiding the costly step (`simplicity`), no faked "for you" costume (`individuality`), no arranged proof (`honesty`), no "effortless!" over real work (`naturalness`).
- [ ] **Truth before commitment:** Whenever a CTA commits money, data, or lock-in, price, full conditions, and the tested exit path stand visibly before the button.
- [ ] **Friction may fall; doubt may not:** Headlines and hooks open curiosity or show the real thing; they never pre-answer honesty with slogans.
- [ ] **No manufactured sociality:** Zero invented urgency, zero synthetic testimonials, zero rented crowd; social proof is verbatim and attributable, or omitted.
- [ ] **Symmetry:** The piece survives the buyer reading this checklist and the underlying research file.

Any failed check blocks release and returns the artifact to revision before publication.
