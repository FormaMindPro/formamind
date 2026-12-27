#!/usr/bin/env python3
"""
MOTION & VISUAL AUDIT TOOL — Forensic QA for documentary mixed-media edits.
Works in two modes:
  1. Self-Audit (original creations): detects cuts automatically, verifies effective FPS cadence
     & CRT scanline FFT depth/period, and builds a multi-frame motion progression sheet
     (start / mid / end of every shot) directly from the final graded MP4.
  2. Reference Comparison (--against ref.mp4): checks 10fps/12fps phase lock (idx % 3),
     generates TOP=ORIGINAL | BOTTOM=REPLICA multi-frame motion strips + keyframe pairs,
     and optionally renders a synchronized side-by-side comparison MP4 (--sbs-video).
"""

import argparse
import json
import subprocess
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw


def load_frames_meta(path: Path):
    cap = cv2.VideoCapture(str(path))
    if not cap.isOpened():
        raise FileNotFoundError(f"Could not open video: {path}")
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    cap.release()
    return {"path": str(path), "width": w, "height": h, "fps": fps, "frames": n, "duration": n / fps}


def read_rgb(cap: cv2.VideoCapture, idx0: int):
    cap.set(cv2.CAP_PROP_POS_FRAMES, max(0, idx0))
    ok, fr = cap.read()
    if not ok:
        return None
    return cv2.cvtColor(fr, cv2.COLOR_BGR2RGB)


def analyze_cadence_and_cuts(path: Path, cut_thresh: float = 28.0):
    cap = cv2.VideoCapture(str(path))
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    prev = None
    diffs = [0.0]
    mod_changes = {0: 0, 1: 0, 2: 0}
    changed = 0
    idx = 0
    while True:
        ok, fr = cap.read()
        if not ok:
            break
        small = cv2.resize(fr, (180, 320))
        if prev is not None:
            d = float(np.mean(np.abs(small.astype(np.float32) - prev.astype(np.float32))))
            diffs.append(d)
            if d > 1.2:
                changed += 1
                mod_changes[idx % 3] += 1
        prev = small
        idx += 1
    cap.release()

    # Detect shot boundaries (suppressing adjacent triggers within 6 frames)
    cuts = [0]
    for i in range(6, len(diffs)):
        if diffs[i] > cut_thresh and (i - cuts[-1]) >= 8:
            cuts.append(i)
    cuts.append(len(diffs))

    # Measure scanline FFT on brightest non-flat frame
    cap = cv2.VideoCapture(str(path))
    best_period, best_depth, best_mean = 0.0, 0.0, 0.0
    sample_idxs = np.linspace(0, max(0, len(diffs) - 1), min(24, max(1, len(diffs))), dtype=int)
    for si in sample_idxs:
        rgb = read_rgb(cap, int(si))
        if rgb is None:
            continue
        m = float(rgb.mean())
        if m > best_mean:
            best_mean = m
            H, W = rgb.shape[:2]
            prof = rgb[int(H * 0.1):int(H * 0.35), int(W * 0.25):int(W * 0.75)].mean(axis=(1, 2))
            det = prof - cv2.GaussianBlur(prof.reshape(-1, 1), (1, 31), 0).ravel()
            ptp = float(np.percentile(det, 98) - np.percentile(det, 2))
            fft = np.abs(np.fft.rfft(det))
            freqs = np.fft.rfftfreq(len(det), d=1.0)
            band = (freqs > 1 / 12.0) & (freqs < 1 / 3.0)
            best_period = float(1.0 / freqs[band][np.argmax(fft[band])]) if band.any() else 0.0
            best_depth = (ptp / max(m, 1.0)) * 100.0
    cap.release()

    eff_fps = fps * changed / max(1, len(diffs) - 1)
    return {
        "total_frames": len(diffs),
        "effective_fps": round(eff_fps, 2),
        "mod3_updates": mod_changes,
        "detected_shots": len(cuts) - 1,
        "cut_frames_1based": [c + 1 for c in cuts[:-1]],
        "bright_frame_mean": round(best_mean, 1),
        "scanline_period_px": round(best_period, 2),
        "scanline_p2p_pct": round(best_depth, 2),
    }


def build_self_motion_sheet(video_path: Path, cuts: list[int], out_path: Path, max_shots: int = 16):
    """Builds a 3-column (START | MID | END) motion progression sheet across all detected shots."""
    cap = cv2.VideoCapture(str(video_path))
    n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    bounds = cuts + [n]
    pairs = [(bounds[i], bounds[i + 1] - 1) for i in range(len(bounds) - 1) if bounds[i + 1] - bounds[i] >= 3]
    if len(pairs) > max_shots:
        idxs = np.linspace(0, len(pairs) - 1, max_shots, dtype=int)
        pairs = [pairs[i] for i in idxs]

    tw, th = 180, 320
    # 2 shots side-by-side per row (6 tiles wide: S1 start/mid/end | S2 start/mid/end)
    rows = (len(pairs) + 1) // 2
    sh = Image.new("RGB", (6 * tw + 24, rows * (th + 28)), (16, 16, 18))
    dr = ImageDraw.Draw(sh)

    for si, (f0, f1) in enumerate(pairs):
        r, side = divmod(si, 2)
        x_base = side * (3 * tw + 20)
        y_base = r * (th + 28)
        dr.text((x_base + 6, y_base + 5), f"Shot {si + 1:02d}  (F{f0 + 1:04d}-F{f1 + 1:04d})", fill=(245, 225, 120))
        fm = (f0 + f1) // 2
        for k, (tag, fi) in enumerate([("IN", f0 + 1), ("MID", fm), ("OUT", max(f0, f1 - 1))]):
            rgb = read_rgb(cap, fi)
            if rgb is None:
                continue
            im = Image.fromarray(rgb).resize((tw - 4, th - 4), Image.Resampling.LANCZOS)
            sh.paste(im, (x_base + k * tw + 2, y_base + 24))
            dr.text((x_base + k * tw + 6, y_base + 28), f"{tag} F{fi + 1}", fill=(255, 255, 255))

    cap.release()
    out_path.parent.mkdir(parents=True, exist_ok=True)
    sh.save(out_path, quality=88)


def build_compare_strips(orig_path: Path, repl_path: Path, out_dir: Path, step: int = 3, cols: int = 10):
    """Generates multi-frame TOP=ORIGINAL | BOTTOM=REPLICA motion audit sheets sampled evenly across the video."""
    cap_o = cv2.VideoCapture(str(orig_path))
    cap_r = cv2.VideoCapture(str(repl_path))
    n = min(int(cap_o.get(cv2.CAP_PROP_FRAME_COUNT)), int(cap_r.get(cv2.CAP_PROP_FRAME_COUNT)))

    # Pick 60 evenly-spaced frames aligned to the active phase (f % 3 == 0 in 1-based -> idx % 3 == 2)
    sample_1based = list(range(3, n + 1, max(step, int(round(n / 60.0 / 3.0)) * 3)))
    sample_1based = sample_1based[:60]

    tw, th = 160, 284
    saved = []
    for sidx, start_i in enumerate(range(0, len(sample_1based), cols * 3), start=1):
        chunk = sample_1based[start_i:start_i + cols * 3]
        groups = [chunk[j:j + cols] for j in range(0, len(chunk), cols)]
        sh = Image.new("RGB", (cols * tw, len(groups) * (th * 2 + 32)), (16, 16, 18))
        dr = ImageDraw.Draw(sh)
        for gi, row_fs in enumerate(groups):
            y0 = gi * (th * 2 + 32)
            dr.text((8, y0 + 5), f"F{row_fs[0]:04d}-F{row_fs[-1]:04d}  (TOP = ORIGINAL | BOTTOM = REPLICA)", fill=(245, 225, 110))
            for ci, f1 in enumerate(row_fs):
                fo = read_rgb(cap_o, f1 - 1)
                fr = read_rgb(cap_r, f1 - 1)
                if fo is None or fr is None:
                    continue
                sh.paste(Image.fromarray(fo).resize((tw - 4, th - 4), Image.Resampling.LANCZOS), (ci * tw + 2, y0 + 24))
                sh.paste(Image.fromarray(fr).resize((tw - 4, th - 4), Image.Resampling.LANCZOS), (ci * tw + 2, y0 + 24 + th))
                dr.text((ci * tw + 6, y0 + 27), f"F{f1:04d}", fill=(255, 255, 255))
        p = out_dir / f"motion_compare_{sidx}.jpg"
        sh.save(p, quality=88)
        saved.append(str(p))

    cap_o.release()
    cap_r.release()
    return saved


def build_sbs_video(orig_path: Path, repl_path: Path, out_mp4: Path):
    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        "ffmpeg", "-y", "-i", str(orig_path), "-i", str(repl_path),
        "-filter_complex", "[0:v]pad=iw+6:ih:0:0:color=0x181818[v0];[v0][1:v]hstack=inputs=2[v]",
        "-map", "[v]", "-map", "0:a?",
        "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "copy",
        str(out_mp4)
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return str(out_mp4)


def main():
    p = argparse.ArgumentParser(description="Forensic motion, phase, scanline, and visual comparison auditor")
    p.add_argument("video", help="Rendered MP4 to audit")
    p.add_argument("-o", "--out-dir", default="audit", help="Output folder for contact sheets")
    p.add_argument("--against", type=str, default=None, help="Optional reference MP4 for side-by-side motion audit")
    p.add_argument("--sbs-video", type=str, default=None, help="Optional output path for synchronized side-by-side MP4")
    p.add_argument("--shots", type=int, default=16, help="Max shots in self-audit strip")
    args = p.parse_args()

    vid = Path(args.video)
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    report = {"video": load_frames_meta(vid), "metrics": analyze_cadence_and_cuts(vid)}

    if args.against:
        ref = Path(args.against)
        report["reference"] = load_frames_meta(ref)
        report["reference_metrics"] = analyze_cadence_and_cuts(ref)
        report["compare_sheets"] = build_compare_strips(ref, vid, out_dir)
        if args.sbs_video:
            report["sbs_video"] = build_sbs_video(ref, vid, Path(args.sbs_video))
    else:
        cuts0 = [c - 1 for c in report["metrics"]["cut_frames_1based"]]
        sheet_p = out_dir / "self_motion_audit.jpg"
        build_self_motion_sheet(vid, cuts0, sheet_p, max_shots=args.shots)
        report["self_motion_sheet"] = str(sheet_p)

    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
