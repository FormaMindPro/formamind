# v2.0 Physical Craft, Action Metaphors & Seamless Transitions (Code-Ready Recipes)

All patterns below were engineered, rendered at 30fps (`data-motion-blur="on"`), graded at 10fps CRT (`--phase 1`), and verified at **Gate 3 (`VERDICT: PASS`)**.

---

## 1. The 7 Physical Entrances (Zero Lazy `opacity: 0 → 1` Fades!)

### A. Rise Snap (Offscreen Weighty Entrance)
```js
tl.fromTo("#hero", { y: 480, rotation: 10, scale: 1.12 }, { y: 0, rotation: -2, scale: 1.0, duration: 0.30, ease: "power4.out" }, 0.04);
```

### B. Heavy Drop + Rebound + 3-Frame `#cam` Impact Shake
```js
// Drop from top offscreen (accelerating under gravity!)
tl.fromTo("#prop", { y: -760, rotation: -12, scale: 1.18 }, { y: 0, rotation: -1.5, scale: 1.0, duration: 0.28, ease: "power3.in" }, 0.08);
// Rebound on contact (t = 0.36s)
tl.to("#prop", { y: -22, rotation: 1.2, duration: 0.08, ease: "power2.out" }, 0.36);
tl.to("#prop", { y: 0, rotation: -1.2, duration: 0.12, ease: "bounce.out" }, 0.44);
// 3-Frame Physical Camera Impact Shake (EXACT frame of contact!)
tl.to("#cam", { y: 13, x: -5, duration: 0.035, ease: "none" }, 0.36);
tl.to("#cam", { y: -8, x: 6, duration: 0.035, ease: "none" }, 0.395);
tl.to("#cam", { y: 4, x: -2, duration: 0.035, ease: "none" }, 0.43);
tl.to("#cam", { y: 0, x: 0, duration: 0.05, ease: "power2.out" }, 0.465);
```

### C. 3D Perspective Toss (`perspective: 1050px` on parent `#cam`)
```js
tl.set("#card", { opacity: 1 }, 0.22);
tl.fromTo("#card",
  { x: -340, y: -160, rotationY: 56, rotationX: 24, rotationZ: -18, scale: 1.44 },
  { x: 0, y: 0, rotationY: 0, rotationX: 0, rotationZ: -4.2, scale: 1.0, duration: 0.36, ease: "power4.out" },
  0.22
);
```

### D. Horizontal Brush / Vertical Mask Clip-Path Reveal
```css
#title { clip-path: inset(0 100% 0 0); } /* or inset(100% 0 0 0) for Mask Rise */
```
```js
tl.to("#title", { clipPath: "inset(0 0% 0 0)", duration: 0.34, ease: "expo.out" }, 0.16);
```

### E. Hand-Follow-Path (Sub-Pixel Pen Nib Tracking Deterministic in HyperFrames)
1. Measure normalized nib coordinate `(ntip_x, ntip_y)` inside the trimmed hand+pen PNG.
2. Place both `<svg>` and `<img id="pen-hand">` inside the SAME positioned wrapper (`#clause-line`) at identical `(left, top)`, setting `margin-left: -(width * ntip_x); margin-top: -(height * ntip_y);` so `(x: 0, y: 0)` puts the exact nib at SVG `(0, 0)`.
3. Drive both `strokeDashoffset` and hand `(x, y)` from a single deterministic GSAP proxy object:
```js
const pathLen = loopPath.getTotalLength();
loopPath.style.strokeDasharray = String(pathLen);
loopPath.style.strokeDashoffset = String(pathLen);
const startPt = loopPath.getPointAtLength(0);

tl.fromTo(handEl, { x: 640, y: 520, rotation: 18 }, { x: startPt.x, y: startPt.y, rotation: -5, duration: 0.28, ease: "power4.out" }, 0.36);
const drawProxy = { p: 0 };
tl.to(drawProxy, {
  p: 1, duration: 1.06, ease: "power2.inOut",
  onUpdate: () => {
    const p = drawProxy.p;
    loopPath.style.strokeDashoffset = String(pathLen * (1 - p));
    const pt = loopPath.getPointAtLength(p * pathLen);
    gsap.set(handEl, { x: pt.x, y: pt.y, rotation: -5 + Math.sin(p * Math.PI * 2) * 5.5 });
  }
}, 0.64);
tl.to(handEl, { x: 680, y: 540, rotation: 16, duration: 0.26, ease: "power3.in" }, 1.72);
```

### F. Stop-Motion Background Swap (`steps(1)` Behind Smooth Foreground)
Generate 4 alternating broadsheet/ledger textures (`scripts/tactile_studio.py broadsheet-swaps`) and hard-cut every `0.36s–0.44s`:
```js
for (const [t, prev, next] of [[0.44, "#bg1", "#bg2"], [0.88, "#bg2", "#bg3"], [1.32, "#bg3", "#bg4"]]) {
  tl.set(prev, { opacity: 0 }, t);
  tl.set(next, { opacity: 1 }, t);
}
```

### G. Accelerating 6–8 Frame Anchor-Locked Match-Cut Montage
Lock the hero cutout (`#note-hero` / `#coin`) dead-center while cutting 6–8 unique background photos on an accelerating cadence (`0.38s → 0.32s → 0.28s → 0.24s → 0.22s`), pairing every cut with a `scale: 1.16 → 1.0` background jolt, rotating precision reticle tick, and `shutter` Foley click!

---

## 2. The 4 Hero Physical Seam Transitions (Verified 100% Seamless at Gate 3)

### 1. Speed-Blur Seam Law & Camera Z-Rotation Sweep
- **Zoom Dive**: Outgoing `scale → 2.35, filter: blur(14px), power3.in (0.22s)` → Incoming `scale: 0.78 → 1.0` (or `1.36 → 1.0`), `filter: blur(14px) → 0, power4.out (0.24s)`.
- **Whip-Pan**: Outgoing `x: 0 → -780, blur(14px), power3.in` → Incoming `x: +780 → 0, blur(14px→0), power4.out`.
- **Z-Rotation Sweep**: Outgoing `rotation: 0 → -38, scale: 1.56, blur(14px), power3.in` (with background image oversized `inset: -160px` so rotated corners NEVER expose empty black!) → Incoming `rotation: +38 → 0, scale: 1.50 → 1.0, blur(14px→0), power4.out`.

### 2. Two-Sided Silhouette Lens Wipe
- **Beat N (last `0.58s`)**: Uncropped 100%-solid motion-blurred foreground figure (`1440×1560`) sweeps `x: +1020 → 0, power1.in`, hitting 100% viewport coverage right at the cut.
- **Beat N+1 (first `0.34s`)**: Exact same silhouette starts at `x: 0` and sweeps `x: 0 → -1080, power1.out`, exiting cleanly left to unveil the incoming scene!

### 3. 1:1 Scale-Matched Hollow Portal Fly-Through
- Inside `#loupe-rig` (`scale: 1.0 → 5.8x, power3.in`), nest `#lens-portal` (`border-radius: 50%; overflow: hidden;`) containing `#portal-world` showing Beat N+1's exact background & hero prop.
- Counter-scale `#portal-world` from `0.72 → 0.25` during the `5.8x` zoom (`5.8 × 0.25 = 1.45x` effective final scale!), and start Beat N+1's `#cam` at `scale: 1.42 → 1.0, power4.out` for zero snap-back!

### 4. Pixel-Exact Torn-Paper Rip Wipe
**CRITICAL ANTI-POP RULE**: Never map a generic blank texture onto the tearing halves — it causes Beat N's hero props to vanish 1 frame before tearing!
1. Keep Beat N 100% clean right to its final frame (no premature seam lines).
2. Capture Beat N's exact final frame with `npx -y hyperframes snapshot <dir> --at <cut_time> --no-end` and save to `assets/sN_final_snap.jpg`.
3. In Beat N+1, place `#tear-left` and `#tear-right` (`z-index: 12`, both using CSS `background: url('assets/sN_final_snap.jpg') center/cover no-repeat;` + complementary jagged `clip-path: polygon(...)`) with `#edge-l` / `#edge-r` deckled white fiber borders starting at `opacity: 0`:
```js
tl.set("#edge-l", { opacity: 1 }, 0.02);
tl.set("#edge-r", { opacity: 1 }, 0.02);
tl.to("#tear-left", { x: -560, rotation: -12, duration: 0.44, ease: "power2.inOut" }, 0.02);
tl.to("#tear-right", { x: 560, rotation: 12, duration: 0.44, ease: "power2.inOut" }, 0.02);
```
4. Begin Beat N+1's first hero prop entrance at `t = 0.08s` so it peeks out right behind the tearing halves (zero empty dark gap!).

---

## 3. Fast macOS Rotoscoping & Blender PBR Studio Props

- **NEVER run 2 `rembg` processes simultaneously on macOS** (CoreML deadlock). Always pass `providers=["CPUExecutionProvider"]` in `new_session(model_name, providers=["CPUExecutionProvider"])`.
- **35mm Video Rotoscoping**: Use `u2net_human_seg` (`~0.35s/frame`, ~8s for 22 frames!), threshold raw alpha (`a > 65`), apply morphological `CLOSE`, and fill the largest contour (`cv2.drawContours(..., FILLED)`) for a 100% solid opaque foreground mask with zero checkerboard bleed-through.
- **Blender 5.2+ PBR Props**: Always set `film_transparent=True`, `view_transform='AgX'`, `look='AgX - Medium High Contrast'`, 3-point warm-key/cool-rim area lights, and **parent all sub-meshes to a single Empty rig before applying tilt rotations** so multi-part props (like turned walnut rubber stamps or balance beams) stay 100% coaxial!
