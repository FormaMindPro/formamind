---
name: documentary-collage-motion
description: >-
  Creates studio-grade 9:16 documentary mixed-media collage motion graphics videos
  (HyperFrames + GSAP Speed-Graph physical entrances + Speed-Blur Seam Law + 35mm
  archive.org rotoscoping + Blender PBR studio props + Hand-Follow-Path + Pixel-Exact
  Torn-Paper Rip & 1:1 Hollow Portal transitions + Look A 10fps CRT / Look B 12fps
  Parchment grading + mandatory 3-Gate visual QA). Use whenever creating, designing,
  upgrading, or replicating an editorial documentary collage short (Vox / EarnEdits /
  Hedy Lamarr / History of Money / Zipper craft standard).
---

# Documentary Collage Motion Studio (v2.0)

Build tactile, broadcast-grade **9:16 vertical documentary mixed-media collage videos** (`720×1280` rendered at `30fps` with `data-motion-blur="on"`, then posterized & graded to **Look A 10fps Editorial Archival CRT** or **Look B 12fps Vintage Parchment Scrapbook**).

> **Core Philosophy**: *Tactile physical filmmaking, NEVER PowerPoint slides.* Every cut obeys momentum, every prop enters with weight and inertia, and every concept is expressed through a **physical action metaphor** rather than labeled UI boxes.

---

## 0. Mandatory Guardrails (Anti-Slop Law)

1. **ZERO Slide Slop**: Never use `border-left` UI callouts, rounded pill/kicker badges, multi-sentence text walls, `FONTE:` footers, flat monochrome backgrounds, or 5–7s static holds.
2. **High-Energy Editorial Cadence**: Target **10–14 distinct visual beats per ~28–35s short** (`1.6s–2.6s` per beat, accelerating to **`0.20s–0.28s` / 6–8 frames** in Match-Cut Montages). Keep hero text to **1–3 punchy words** or a single bold anchor figure (`font-variant-numeric: lining-nums tabular-nums`).
3. **Physical Entrances Only**: Ban default `opacity: 0 → 1` fade-ins. Use one of the 7 physical entrance devices in `references/09-v2-physical-craft-and-seams.md`:
   - `Rise Snap` (`y: +480 → 0, power4.out`)
   - `Heavy Drop + Rebound + 3f #cam Shake` (`y: -760 → 0, power3.in`)
   - `3D Perspective Toss` (`perspective: 1050px, rotateY: ±65°, rotateX: ±24°, power4.out`)
   - `Brush / Mask Clip-Path Reveal` (`clip-path: inset(0 100% 0 0) → inset(0 0% 0 0), expo.out`)
   - `Hand-Follow-Path` (calibrated pen nib riding `path.getPointAtLength(p * L)`)
   - `Stop-Motion Background Swap` (`steps(1)` hard-cutting 4 distinct broadsheet/ledger sheets)
   - `Instant Print-In / Stamp Pop` (`steps(1)` + `scale: 1.7 → 1.0, back.out(1.8)`)
4. **Speed-Blur Seam Law**: Every non-flash cut pairs an accelerating exit (`power3.in` + `filter: blur(0→14px)` over `0.20–0.25s`) with a matching decelerating arrival (`power4.out` + `filter: blur(14px→0)` over `0.24–0.26s`).
5. **Action Metaphors Over Labeled Props**: Show cause-and-effect physics — a studio-lit 5 KG brass weight dropping into a balance pan to violently tip the beam; a walnut rubber stamp slamming down and lifting to leave wet crimson ink; a photographic hand physically circling a legal clause; real Polaroid prints tossed onto an evidence board and tied with crimson thread.

---

## 1. End-to-End Studio Production Pipeline

### Phase 1 — Script, Beat Sheet & Broadcast Audio (`-14 LUFS`)
1. Write a tight 25–45s documentary narration script and synthesize voiceover (`edge-tts` or user voice) + ambient underscore.
2. Break the master VO timeline into **10–14 short visual beats** (`1.6s–2.6s`), assigning each beat:
   - **Tactile World / Surface** (never repeat the same background on two adjacent beats unless linked by a continuous desk camera sweep)
   - **Physical Entrance** + **Action Metaphor**
   - **Exit/Entry Seam Transition** (alternate Speed-Blur Zoom Dive, Whip-Pan, Z-Rotation Sweep, Two-Sided Pedestrian Wipe, 1:1 Hollow Portal Fly-Through, Pixel-Exact Torn-Paper Rip).
3. Author a synchronized Foley SFX cue sheet (`scripts/synth_foley.py`) hitting every physical impact (`pen`, `stamp_slam`, `brass_clank`, `paper_rip`, `shutter`, `crinkle`, `whoosh`, `thud`) and mix VO + sidechain-ducked music + Foley to `-14 LUFS`.

### Phase 2 — Authentic Real Assets, Rotoscoping & Blender PBR Props (**Gate 1**)
Never use cheap flat vector clip-art or unverified meme images. Combine:
- **Real Archival Video (`scripts/archive_fetcher.py`)**: Download public-domain 35mm B&W footage from `archive.org`, crop 9:16 around the human subject, extract 22–30 frames @ 10fps, and rotoscope sequentially via `u2net_human_seg` (`~0.35s/frame`, `providers=["CPUExecutionProvider"]`, morphological `CLOSE` + filled contour so foreground is 100% solid opaque over giant behind-subject text!).
- **Hero Photographic Cutouts (`scripts/roto_studio.py`)**: Run `birefnet-general` sequentially (NEVER run two `rembg` processes concurrently on macOS — causes ONNX CoreML deadlock!). Keep main contour, erode 1–2px to strip white halo fringes.
- **Studio-Lit Metallic/Hardwood Props (Blender 5.2+ `BLENDER_EEVEE`)**: Render `800×800` `film_transparent=True`, AgX Medium High Contrast, 3-point warm-key/cool-rim area lights for brass loupes, separated balance scales (stand + pivoting beam), brass weights, walnut rubber stamps, vintage lenses. Always parent multi-part props to a single Empty rig before tilting!
- **Tactile Paper & Polaroids (`scripts/tactile_studio.py`)**: Generate aged photographic Polaroids (`polaroid`), 4 distinct rotated broadsheet/ledger Stop-Motion Swap backgrounds (`broadsheet-swaps`), directional deckled torn banknotes, and a **Gate 1 Checkerboard Contact Sheet** (`gate1-sheet`).
- **MANDATORY GATE 1**: Invoke `collage-qa-reviewer` (`model: flash`) on `gate1_sheet.png`. Do NOT build compositions until `VERDICT: PASS`.

### Phase 3 — HyperFrames Composition Authoring (**Gate 2**)
1. Set `data-motion-blur="on"`, `data-fps="30"`, `data-width="720"`, `data-height="1280"` on root `index.html`.
2. Build each beat in `compositions/s01.html .. sNN.html` obeying:
   - Zero duplicate `<img src="...">` tags in the same composition (use CSS `background: url(...)` for secondary/mirrored instances).
   - `transform-origin` tuned to keep upper-third titles inside ≥55px safe margins during zoom-ins.
   - For **Pixel-Exact Torn-Paper Rip** (`Beat N → Beat N+1`): after Beat N is finalized, capture its exact final frame (`npx -y hyperframes snapshot ... --at <cut_time> --no-end`), save as `assets/sN_final_snap.jpg`, and map it onto `#tear-left` and `#tear-right` inside Beat N+1 so the actual scene rips cleanly in half!
3. Run `npx -y hyperframes lint <project_dir>` → require **`0 errors, 0 warnings`**.
4. Capture **24 strategic action timestamps** via `npx -y hyperframes snapshot <project_dir> --at t1,t2,... --no-end`, tile into `audit/gate2_sheet.png`, and invoke `collage-qa-reviewer` (`model: flash`). Fix every finding until `VERDICT: PASS`.

### Phase 4 — 30fps Render, Forensic CRT/Parchment Grade & Seam Audit (**Gate 3**)
1. Render 30fps smooth master with motion blur:
   ```bash
   npx -y hyperframes render <project_dir> --output <project_dir>/out_smooth30.mp4 --quality high --workers 4
   ```
2. Apply forensic Look A (10fps CRT `--phase 1`) or Look B (12fps Parchment):
   ```bash
   python scripts/style_grade.py <project_dir>/out_smooth30.mp4 <project_dir>/out_master.mp4 --look A --phase 1
   ```
3. Run forensic telemetry (`scripts/audit_motion.py <project_dir>/out_master.mp4`) verifying `effective_fps ~ 10.0` (Look A) or `~12.0` (Look B), locked `mod3_updates`, and high shot cadence.
4. Extract **BOTH** `audit/gate3_sheet.png` (24 frames) **AND** `audit/gate3_seams.png` (4 sequential frames straddling each hero transition cut) directly from `out_master.mp4`.
5. **MANDATORY GATE 3**: Invoke `collage-qa-reviewer` (`model: flash`) on BOTH sheets. Only ship/deliver after `VERDICT: PASS`.

---

## 2. Reference Library Index

Read only the specific reference needed for the current task:
- `references/01-motion-and-easing.md` — Decoded Speed-Graph curves & 9 movement types.
- `references/02-colors-and-looks.md` — Look A (10fps CRT) vs Look B (12fps Parchment) palettes & specs.
- `references/03-transitions-catalog.md` — Complete catalog of 18+ documentary transitions.
- `references/04-cutout-and-rotoscoping.md` — BiRefNet, `u2net_human_seg`, deckled edges, Selective Color Pop.
- `references/05-typography-and-modules.md` — Editorial font pairings, odometers, highlighter modules.
- `references/06-assets-and-prompts.md` — Archival sourcing, Blender PBR props, AI prompts.
- `references/07-production-playbook-and-gotchas.md` — Hard-won technical gotchas & troubleshooting.
- `references/08-creative-remix-engine.md` — 6-axis modular remix system & metaphor matrix.
- `references/09-v2-physical-craft-and-seams.md` — Copy-paste production recipes for all v2 physical entrances, `Hand-Follow-Path`, `Pixel-Exact Torn-Paper Rip`, `1:1 Hollow Portal`, `Two-Sided Silhouette Wipe`, and Blender PBR studio props.
