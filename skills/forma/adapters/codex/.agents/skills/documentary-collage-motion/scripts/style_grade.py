#!/usr/bin/env python3
"""
STYLE GRADE (Forensically Calibrated) — Applies the exact decoded finishing looks:
  - Look A (Editorial Archival CRT — Videos 1 & 2):
      * Posterize Time = 10 fps (in 30fps container)
      * Sinusoidal CRT 240p horizontal scanlines (exact FFT period = H / 238.0, ~5.38px @ 1280h)
      * Sub-pixel Radial/Horizontal RGB Chromatic Aberration (R shifted left, B shifted right)
      * Highlight Halation / Soft Bloom (>185/255, sigma=7px)
      * Fine 35mm film grain (sigma=3.4) & minimal vignette (ratio ~0.94)
  - Look B (Vintage Parchment Scrapbook — Video 3):
      * Posterize Time = 12 fps (in 30fps container)
      * ZERO scanlines, ZERO chromatic aberration
      * Warm Sepia-Amber Lift-Gamma-Gain grading (R*1.07, G*0.97, B*0.83)
      * Heavy radial corner vignette (measured corner/center ratio ~0.35)
      * Optional subtle paper texture Multiply overlay + gentle organic grain
"""

import argparse
import math
import subprocess
from pathlib import Path
import numpy as np
import cv2


def build_look_assets(H: int, W: int):
    # 1. Look A: Exact FFT-measured CRT 240p sinusoidal scanline mask (period = H / 238.0, 13.8% p2p depth)
    period = H / 238.0
    y = np.arange(H, dtype=np.float32)[:, None]
    scan_1d = 1.0 - 0.132 * 0.5 * (1.0 + np.sin(2.0 * math.pi * y / period))
    scan_mask = np.repeat(scan_1d[:, :, None], W, axis=1).astype(np.float32)

    # 2. Look A: Sub-pixel radial-horizontal RGB chromatic aberration maps
    #    R shifts left (-0.5px center -> -1.7px edges), B shifts right (+0.5px -> +1.7px)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    nx = (xx - W / 2.0) / (W / 2.0)
    ny = (yy - H / 2.0) / (H / 2.0)
    r = np.sqrt(nx * nx + ny * ny)
    r2 = nx * nx + ny * ny
    scale_w = W / 720.0
    shift_mag = (0.55 + 1.15 * np.clip(r, 0.0, 1.25)) * scale_w
    map_r_x = np.clip(xx + shift_mag, 0, W - 1).astype(np.float32)  # sampling right shifts R left
    map_b_x = np.clip(xx - shift_mag, 0, W - 1).astype(np.float32)  # sampling left shifts B right

    # 3. Vignette masks (Look A nearly flat ~0.94; Look B heavy ~0.34-0.38 at corners)
    vig_a = np.clip(1.0 - 0.06 * r2, 0.88, 1.0)[:, :, None].astype(np.float32)
    vig_b = np.clip(1.0 - 0.46 * (r2 ** 1.12), 0.32, 1.0)[:, :, None].astype(np.float32)

    return scan_mask, (map_r_x, map_b_x, yy), vig_a, vig_b


def apply_look_a(frame_bgr: np.ndarray, rng: np.random.Generator,
                 scan_mask: np.ndarray, rgb_maps, vig_a: np.ndarray) -> np.ndarray:
    """Look A: Editorial Archival CRT (10fps)."""
    map_r_x, map_b_x, yy = rgb_maps
    f = frame_bgr.astype(np.float32)

    # 1. Subtle analog optical CRT micro-softening before RGB split & scanlines (melts harsh digital vector edges)
    f = cv2.GaussianBlur(f, (0, 0), sigmaX=0.38, sigmaY=0.38)

    # 2. Sub-pixel Chromatic Aberration (R left, G center, B right)
    b = cv2.remap(f[:, :, 0], map_b_x, yy, interpolation=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    g = f[:, :, 1]
    r = cv2.remap(f[:, :, 2], map_r_x, yy, interpolation=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    f = np.stack([b, g, r], axis=2)

    # 2. Soft Highlight Halation / Bloom
    lum = 0.114 * f[:, :, 0] + 0.587 * f[:, :, 1] + 0.299 * f[:, :, 2]
    hi = np.clip((lum - 185.0) / 70.0, 0.0, 1.0)[:, :, None] * f
    bloom = cv2.GaussianBlur(hi, (0, 0), sigmaX=7.0, sigmaY=7.0)
    f = f + bloom * 0.20

    # 3. Sinusoidal 240p CRT Scanlines
    f = f * scan_mask

    # 4. Very gentle edge falloff
    f = f * vig_a

    # 5. Fine 35mm film grain (forensically calibrated sigma ~3.4)
    grain = rng.normal(0, 3.4, f.shape[:2]).astype(np.float32)[:, :, None]
    f = np.clip(f + grain, 0, 255)
    return f.astype(np.uint8)


def apply_look_b(frame_bgr: np.ndarray, rng: np.random.Generator,
                 vig_b: np.ndarray, paper_tex: np.ndarray = None) -> np.ndarray:
    """Look B: Vintage Parchment Scrapbook (12fps, zero scanlines, zero RGB split)."""
    f = frame_bgr.astype(np.float32) / 255.0

    # 1. Warm Sepia-Amber Documentary Grade (lift dark warm brown, preserve stamp red & brass)
    gray = (0.114 * f[:, :, 0] + 0.587 * f[:, :, 1] + 0.299 * f[:, :, 2])[:, :, None]
    f = f * 0.78 + gray * 0.22
    gain = np.array([0.83, 0.97, 1.07], dtype=np.float32)[None, None, :]  # BGR
    lift = np.array([0.015, 0.030, 0.040], dtype=np.float32)[None, None, :]
    f = np.clip(f * gain + lift, 0.0, 1.0)
    f = np.clip((f - 0.5) * 1.12 + 0.5, 0.0, 1.0)

    # 2. Optional subtle archival parchment Multiply blend (15%)
    if paper_tex is not None:
        f = f * (0.85 + 0.15 * paper_tex)

    # 3. Heavy corner radial vignette (corners ~35% of center)
    f = f * vig_b

    # 4. Gentle organic texture grain
    grain = rng.normal(0, 0.012, f.shape[:2]).astype(np.float32)[:, :, None]
    f = np.clip((f + grain) * 255.0, 0, 255)
    return f.astype(np.uint8)


def grade_video(inp: Path, out: Path, look: str = "A", posterize: bool = True,
                split_at: float = None, paper_path: Path = None, phase: int = 0):
    cap = cv2.VideoCapture(str(inp))
    if not cap.isOpened():
        raise FileNotFoundError(f"Could not open video: {inp}")
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    W = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    H = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))

    scan_mask, rgb_maps, vig_a, vig_b = build_look_assets(H, W)
    paper_tex = None
    if paper_path and paper_path.exists():
        pt = cv2.imread(str(paper_path))
        pt = cv2.resize(pt, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255.0
        paper_tex = pt

    out.parent.mkdir(parents=True, exist_ok=True)
    tmp_vid = out.with_suffix(".tmp_novideo.mp4")
    cmd = [
        "ffmpeg", "-y", "-v", "error",
        "-f", "rawvideo", "-vcodec", "rawvideo",
        "-s", f"{W}x{H}", "-pix_fmt", "bgr24", "-r", f"{fps:.6f}",
        "-i", "-",
        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "17", "-preset", "medium",
        str(tmp_vid)
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)

    rng = np.random.default_rng(1337)
    last_held = None
    last_bucket = -1
    prev_look = None
    idx = 0

    other_look = "B" if look == "A" else "A"
    while True:
        ret, frame = cap.read()
        if not ret:
            break
        t = idx / fps
        cur_look = (look if t < split_at - 1e-4 else other_look) if split_at is not None else look
        target_fps = 10.0 if cur_look == "A" else 12.0
        bucket = int(math.floor(((idx + phase) / fps) * target_fps + 1e-6))

        if (not posterize) or (bucket != last_bucket) or (cur_look != prev_look) or (last_held is None):
            if cur_look == "A":
                processed = apply_look_a(frame, rng, scan_mask, rgb_maps, vig_a)
            else:
                processed = apply_look_b(frame, rng, vig_b, paper_tex)
            last_held = processed
            last_bucket = bucket
            prev_look = cur_look

        proc.stdin.write(last_held.tobytes())
        idx += 1

    cap.release()
    proc.stdin.close()
    proc.wait()

    probe_a = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=codec_type", "-of", "csv=p=0", str(inp)],
        capture_output=True, text=True
    )
    if "audio" in probe_a.stdout:
        subprocess.run([
            "ffmpeg", "-y", "-v", "error",
            "-i", str(tmp_vid), "-i", str(inp),
            "-map", "0:v:0", "-map", "1:a:0",
            "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-shortest",
            str(out)
        ], check=True)
        tmp_vid.unlink(missing_ok=True)
    else:
        tmp_vid.rename(out)

    print(f"[style_grade] Graded {idx} frames (look={look}, split={split_at}, posterize={posterize}, phase={phase}) → {out}")


def main():
    p = argparse.ArgumentParser(description="Apply forensically calibrated Look A (10fps CRT) or Look B (12fps Parchment)")
    p.add_argument("input")
    p.add_argument("output")
    p.add_argument("--look", choices=["A", "B"], default="A")
    p.add_argument("--split-at", type=float, default=None, help="Switch from Look A to Look B at timestamp (seconds)")
    p.add_argument("--no-posterize", action="store_true")
    p.add_argument("--phase", type=int, default=0, help="Frame phase offset for Posterize Time (use 1 to align updates on idx%%3==2)")
    p.add_argument("--paper", type=str, default=None, help="Optional parchment texture image for Look B Multiply overlay")
    args = p.parse_args()
    grade_video(
        Path(args.input),
        Path(args.output),
        look=args.look,
        posterize=not args.no_posterize,
        split_at=args.split_at,
        paper_path=Path(args.paper) if args.paper else None,
        phase=args.phase,
    )


if __name__ == "__main__":
    main()
