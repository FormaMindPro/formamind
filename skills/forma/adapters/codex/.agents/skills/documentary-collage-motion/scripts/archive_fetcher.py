#!/usr/bin/env python3
"""
ARCHIVE.ORG ASSET FETCHER — Searches, probes remote timestamps without full downloads,
downloads public-domain images/patents, and extracts clean 9:16 all-intra (-g 1) MP4 clips
ready for deterministic HyperFrames multi-worker rendering.
"""

import argparse
import json
import subprocess
from pathlib import Path
from urllib.parse import quote
import requests
from PIL import Image, ImageDraw

SEARCH_URL = "https://archive.org/advancedsearch.php"
META_URL = "https://archive.org/metadata/{identifier}"
DL_URL = "https://archive.org/download/{identifier}/{filename}"
HEADERS = {"User-Agent": "DocumentaryCollageMotionSkill/2.0 (Archival Research)"}


def search_items(query: str, mediatype: str = None, rows: int = 12):
    q = f"({query}) AND mediatype:{mediatype}" if mediatype else query
    params = {
        "q": q,
        "fl[]": ["identifier", "title", "mediatype", "date", "downloads"],
        "sort[]": "downloads desc",
        "rows": rows,
        "page": 1,
        "output": "json",
    }
    r = requests.get(SEARCH_URL, params=params, headers=HEADERS, timeout=25)
    r.raise_for_status()
    return r.json().get("response", {}).get("docs", [])


def list_files(identifier: str):
    r = requests.get(META_URL.format(identifier=identifier), headers=HEADERS, timeout=25)
    r.raise_for_status()
    return r.json().get("files", [])


def resolve_download_url(identifier: str, filename: str) -> str:
    url = DL_URL.format(identifier=identifier, filename=quote(filename))
    r = requests.head(url, headers=HEADERS, allow_redirects=True, timeout=20)
    r.raise_for_status()
    return r.url


def download_best_file(identifier: str, out_path: Path, kind: str = "image", max_mb: float = 40.0):
    files = list_files(identifier)
    candidates = []
    for f in files:
        name = f.get("name", "")
        low = name.lower()
        size = int(f.get("size", 0) or 0)
        if size == 0 or size > max_mb * 1024 * 1024:
            continue
        if kind == "image":
            if low.endswith((".jpg", ".jpeg", ".png")) and "_thumb" not in low and "__ia_thumb" not in low:
                candidates.append((size, name))
        elif kind == "video":
            if low.endswith(".mp4"):
                candidates.append((size, name))

    if not candidates and kind == "image":
        for f in files:
            name = f.get("name", "")
            if name.lower().endswith((".jpg", ".jpeg", ".png")):
                candidates.append((int(f.get("size", 0) or 1), name))

    if not candidates:
        return None

    candidates.sort(key=lambda x: x[0], reverse=(kind == "image"))
    chosen = candidates[0][1]
    url = DL_URL.format(identifier=identifier, filename=quote(chosen))
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with requests.get(url, headers=HEADERS, stream=True, timeout=60) as resp:
        resp.raise_for_status()
        with open(out_path, "wb") as fp:
            for chunk in resp.iter_content(chunk_size=65536):
                fp.write(chunk)
    return {"identifier": identifier, "filename": chosen, "url": url, "saved": str(out_path), "bytes": out_path.stat().st_size}


def probe_remote_stamps(identifier: str, filename: str, stamps: list[str], out_dir: Path):
    """Extracts 1 JPEG per timestamp directly over HTTP (no full-file download) + builds a contact sheet."""
    out_dir.mkdir(parents=True, exist_ok=True)
    resolved = resolve_download_url(identifier, filename)
    saved = []
    for st in stamps:
        tag = st.replace(":", "_")
        p = out_dir / f"{identifier}_{tag}.jpg"
        subprocess.run(
            ["ffmpeg", "-y", "-ss", st, "-i", resolved, "-frames:v", "1", "-q:v", "4", str(p)],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=25
        )
        if p.exists():
            saved.append((st, p))

    sheet_path = out_dir / f"{identifier}_probe_sheet.jpg"
    if saved:
        cols = min(5, len(saved))
        rows = (len(saved) + cols - 1) // cols
        tw, th = 320, 220
        sh = Image.new("RGB", (cols * tw, rows * (th + 22)), (18, 18, 20))
        dr = ImageDraw.Draw(sh)
        for i, (st, p) in enumerate(saved):
            r, c = divmod(i, cols)
            im = Image.open(p).convert("RGB")
            im.thumbnail((tw - 6, th - 4), Image.Resampling.LANCZOS)
            sh.paste(im, (c * tw + (tw - im.width) // 2, r * (th + 22) + 20))
            dr.text((c * tw + 6, r * (th + 22) + 3), f"{st}  ({p.name[:24]})", fill=(245, 225, 120))
        sh.save(sheet_path, quality=88)
    return {"identifier": identifier, "filename": filename, "probed": len(saved), "sheet": str(sheet_path)}


def extract_clip_9x16(identifier: str, filename: str, start: str, duration: float,
                      out_path: Path, width: int = 720, height: int = 1280,
                      crop_x: float = None, crop_scale: float = 1.0,
                      bw: bool = False, sat: float = 1.0, contrast: float = 1.06,
                      fps: int = 30, verify_strip: Path = None):
    """Extracts a clean 9:16 vertical all-intra (-g 1) MP4 clip directly from a remote archive.org stream."""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    resolved = resolve_download_url(identifier, filename)

    # Crop 9:16 window cleanly (crop_scale < 1.0 zooms slightly inside letterbox/pillarbox margins)
    h_expr = f"ih*{crop_scale:.3f}"
    w_expr = f"({h_expr})*9/16"
    x_expr = f"(iw-{w_expr})/2" if crop_x is None else f"iw*{crop_x:.3f}"
    y_expr = f"(ih-{h_expr})/2"
    vf_parts = [
        f"crop={w_expr}:{h_expr}:{x_expr}:{y_expr}",
        f"scale={width}:{height}:flags=lanczos",
    ]
    if bw:
        vf_parts.append("hue=s=0")
    else:
        vf_parts.append(f"eq=saturation={sat:.2f}:contrast={contrast:.2f}")
    if bw:
        vf_parts.append(f"eq=contrast={contrast:.2f}")
    vf_parts.append(f"fps={fps}")

    cmd = [
        "ffmpeg", "-y", "-ss", start, "-t", f"{duration:.3f}", "-i", resolved,
        "-an", "-vf", ",".join(vf_parts),
        "-c:v", "libx264", "-g", "1", "-crf", "16", "-pix_fmt", "yuv420p",
        str(out_path)
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    result = {"saved": str(out_path), "bytes": out_path.stat().st_size, "all_intra": True}
    if verify_strip:
        verify_strip.parent.mkdir(parents=True, exist_ok=True)
        sh = Image.new("RGB", (3 * 240, 426), (18, 18, 20))
        dr = ImageDraw.Draw(sh)
        stamps = [0.05, max(0.1, duration * 0.5), max(0.15, duration - 0.1)]
        for i, ts in enumerate(stamps):
            tmp = verify_strip.with_name(f"._tmp_v_{i}.jpg")
            subprocess.run(["ffmpeg", "-y", "-ss", f"{ts:.2f}", "-i", str(out_path), "-frames:v", "1", str(tmp)],
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            if tmp.exists():
                im = Image.open(tmp).resize((236, 404), Image.Resampling.LANCZOS)
                sh.paste(im, (i * 240 + 2, 20))
                dr.text((i * 240 + 6, 3), f"t={ts:.2f}s", fill=(240, 230, 140))
                tmp.unlink()
        sh.save(verify_strip, quality=88)
        result["verify_strip"] = str(verify_strip)
    return result


def main():
    p = argparse.ArgumentParser(description="Search, probe, download, and extract 9:16 all-intra clips from archive.org")
    sub = p.add_subparsers(dest="cmd", required=True)

    s = sub.add_parser("search", help="Search archive.org items")
    s.add_argument("query")
    s.add_argument("--type", choices=["image", "movies", "texts", "audio"], default=None)
    s.add_argument("--rows", type=int, default=10)

    d = sub.add_parser("download", help="Download best matching file from an item")
    d.add_argument("identifier")
    d.add_argument("output")
    d.add_argument("--kind", choices=["image", "video"], default="image")
    d.add_argument("--max-mb", type=float, default=35.0)

    l = sub.add_parser("files", help="List files inside an archive.org item")
    l.add_argument("identifier")

    pr = sub.add_parser("probe", help="Sample remote timestamps from an archive.org MP4 into a contact sheet")
    pr.add_argument("identifier")
    pr.add_argument("filename")
    pr.add_argument("--stamps", required=True, help="Comma-separated timestamps, e.g. 00:01:30,00:04:00,00:07:00")
    pr.add_argument("-o", "--out-dir", required=True)

    cl = sub.add_parser("clip", help="Extract a clean 9:16 all-intra (-g 1) MP4 clip ready for HyperFrames")
    cl.add_argument("identifier")
    cl.add_argument("filename")
    cl.add_argument("--start", required=True, help="Start timestamp, e.g. 00:06:58")
    cl.add_argument("--duration", type=float, required=True, help="Clip duration in seconds")
    cl.add_argument("-o", "--output", required=True)
    cl.add_argument("--width", type=int, default=720)
    cl.add_argument("--height", type=int, default=1280)
    cl.add_argument("--crop-x", type=float, default=None, help="Left crop ratio 0.0..1.0 (default centered)")
    cl.add_argument("--crop-scale", type=float, default=1.0, help="Height fraction (<1.0 trims letterbox)")
    cl.add_argument("--bw", action="store_true", help="Convert clip to high-contrast B&W")
    cl.add_argument("--sat", type=float, default=1.05)
    cl.add_argument("--contrast", type=float, default=1.08)
    cl.add_argument("--fps", type=int, default=30)
    cl.add_argument("--verify-strip", type=str, default=None, help="Optional path to save start/mid/end strip JPEG")

    args = p.parse_args()
    if args.cmd == "search":
        print(json.dumps(search_items(args.query, args.type, args.rows), indent=2))
    elif args.cmd == "download":
        print(json.dumps(download_best_file(args.identifier, Path(args.output), args.kind, args.max_mb), indent=2))
    elif args.cmd == "files":
        print(json.dumps([{"name": f.get("name"), "size": f.get("size")} for f in list_files(args.identifier)], indent=2))
    elif args.cmd == "probe":
        stamps = [x.strip() for x in args.stamps.split(",") if x.strip()]
        print(json.dumps(probe_remote_stamps(args.identifier, args.filename, stamps, Path(args.out_dir)), indent=2))
    elif args.cmd == "clip":
        print(json.dumps(extract_clip_9x16(
            args.identifier, args.filename, args.start, args.duration, Path(args.output),
            width=args.width, height=args.height, crop_x=args.crop_x, crop_scale=args.crop_scale,
            bw=args.bw, sat=args.sat, contrast=args.contrast, fps=args.fps,
            verify_strip=Path(args.verify_strip) if args.verify_strip else None,
        ), indent=2))


if __name__ == "__main__":
    main()
