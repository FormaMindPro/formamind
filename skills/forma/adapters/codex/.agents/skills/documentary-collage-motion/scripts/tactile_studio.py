#!/usr/bin/env python3
"""
TACTILE STUDIO (v2.0) — Procedural editorial prop & surface generator:
  - polaroid          : Turn any real photograph into a matte aged Polaroid PNG with caption
  - broadsheet-swaps  : Generate 4 distinct alternating rotated broadsheet & ledger JPGs (zero black corners)
  - gate1-sheet       : Composite transparent PNGs & textures onto a light/dark checkerboard QA contact sheet
"""

import argparse
import os
from pathlib import Path
import numpy as np
import cv2
from PIL import Image, ImageDraw, ImageFont, ImageEnhance

SERIF_BOLD = [
    "/System/Library/Fonts/Supplemental/Georgia Bold.ttf",
    "/System/Library/Fonts/Supplemental/Times New Roman Bold.ttf",
    "/System/Library/Fonts/Times.ttc",
]
SERIF_ITALIC = [
    "/System/Library/Fonts/Supplemental/Georgia Italic.ttf",
    "/System/Library/Fonts/Supplemental/Times New Roman Italic.ttf",
]
MONO = [
    "/System/Library/Fonts/Supplemental/Courier New Bold.ttf",
    "/System/Library/Fonts/Courier.ttc",
]


def find_font(candidates, size):
    for p in candidates:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                pass
    return ImageFont.load_default()


def make_paper_base(w, h, base_rgb, grain_amp=8.5, warmth_grad=True, seed=42):
    rng = np.random.default_rng(seed)
    arr = np.zeros((h, w, 3), dtype=np.float32)
    arr[:, :] = base_rgb
    low = rng.normal(0, 1.0, (max(4, h // 24), max(4, w // 24))).astype(np.float32)
    low = cv2.resize(low, (w, h), interpolation=cv2.INTER_CUBIC)
    low = cv2.GaussianBlur(low, (0, 0), 18)
    for c in range(3):
        arr[:, :, c] += low * (grain_amp * 1.15)
    arr += rng.normal(0, grain_amp * 0.55, (h, w, 1)).astype(np.float32)
    if warmth_grad:
        yy, xx = np.mgrid[0:h, 0:w]
        dist = np.hypot((xx - w * 0.5) / (w * 0.65), (yy - h * 0.5) / (h * 0.65))
        vig = np.clip(1.0 - 0.16 * (dist ** 2), 0.78, 1.0)
        arr *= vig[:, :, None]
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))


def cmd_polaroid(args):
    PW, PH = 520, 624
    card = make_paper_base(PW, PH, (240, 234, 220), grain_amp=5.0, warmth_grad=False, seed=args.seed).convert("RGBA")
    photo = Image.open(args.input).convert("RGB")
    pw, ph = photo.size
    win_w, win_h = 460, 444
    scale = max(win_w / pw, win_h / ph)
    photo = photo.resize((int(pw * scale), int(ph * scale)), Image.LANCZOS)
    cx, cy = (photo.width - win_w) // 2, (photo.height - win_h) // 2
    photo = photo.crop((cx, cy, cx + win_w, cy + win_h))
    photo = ImageEnhance.Contrast(photo).enhance(1.18)
    photo = ImageEnhance.Color(photo).enhance(0.86)
    p_arr = np.array(photo, dtype=np.float32)
    tint = (1.02, 0.96, 0.88)
    for c in range(3):
        p_arr[:, :, c] = np.clip(p_arr[:, :, c] * tint[c], 0, 255)
    yy, xx = np.mgrid[0:win_h, 0:win_w]
    dist = np.hypot((xx - win_w * 0.5) / (win_w * 0.62), (yy - win_h * 0.5) / (win_h * 0.62))
    p_arr *= np.clip(1.0 - 0.24 * (dist ** 2.2), 0.65, 1.0)[:, :, None]
    photo_graded = Image.fromarray(p_arr.astype(np.uint8)).convert("RGBA")

    draw = ImageDraw.Draw(card)
    x_in, y_in = 30, 32
    draw.rectangle((x_in - 2, y_in - 2, x_in + win_w + 2, y_in + win_h + 2), outline=(145, 136, 122, 255), width=2)
    card.paste(photo_graded, (x_in, y_in))
    draw.line((x_in, y_in, x_in + win_w, y_in), fill=(24, 20, 16, 160), width=3)
    draw.line((x_in, y_in, x_in, y_in + win_h), fill=(24, 20, 16, 130), width=2)
    draw.rectangle((0, 0, PW - 1, PH - 1), outline=(176, 166, 148, 255), width=2)

    draw.text((34, 496), args.tag, font=find_font(MONO, 20), fill=(104, 92, 78, 255))
    draw.text((34, 526), args.caption, font=find_font(SERIF_ITALIC, 34), fill=(28, 24, 20, 255))
    Path(args.output).parent.mkdir(parents=True, exist_ok=True)
    card.save(args.output)
    print(f"[tactile_studio] Saved Polaroid -> {args.output}")


def cmd_broadsheet_swaps(args):
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    configs = [
        (1, (226, 218, 200), -5.5, args.masthead_1, "ARCHIVE EDITION", "broadsheet"),
        (2, (214, 206, 188), 4.8, args.masthead_2, "LEDGER RECORD", "ledger"),
        (3, (230, 224, 212), -3.2, args.masthead_3, "DAILY DISPATCH", "broadsheet"),
        (4, (206, 198, 182), 6.2, args.masthead_4, "OFFICIAL REGISTER", "ledger"),
    ]
    for idx, bg_rgb, angle_deg, headline, subhead, style in configs:
        W, H = 960, 1520
        img = make_paper_base(W, H, bg_rgb, grain_amp=8.5, seed=100 + idx)
        d = ImageDraw.Draw(img)
        ink, ink_mid, ink_faint, red_ink = (36, 31, 26), (72, 64, 54), (118, 108, 94), (146, 38, 32)
        f_mast = find_font(SERIF_BOLD, 46)
        f_sub = find_font(MONO, 18)
        f_body = find_font(SERIF_ITALIC if style == "ledger" else MONO, 15)

        d.line((60, 86, W - 60, 86), fill=ink, width=5)
        d.line((60, 96, W - 60, 96), fill=ink, width=2)
        d.text((W // 2, 128), headline, font=f_mast, fill=ink, anchor="mm")
        d.line((60, 164, W - 60, 164), fill=ink_mid, width=2)
        d.text((70, 180), subhead, font=f_sub, fill=ink_mid)
        d.text((W - 70, 180), f"NO. {1402 + idx * 117}", font=f_sub, fill=ink_mid, anchor="ra")
        d.line((60, 208, W - 60, 208), fill=ink, width=3)

        if style == "broadsheet":
            cols = [70, 355, 640]
            d.line((338, 224, 338, H - 80), fill=ink_faint, width=1)
            d.line((622, 224, 622, H - 80), fill=ink_faint, width=1)
            for ci, cx in enumerate(cols):
                y = 236
                d.text((cx, y), f"SECTION 0{ci + 1}", font=f_sub, fill=red_ink if ci == 1 else ink)
                y += 30
                d.line((cx, y, cx + 250, y), fill=ink_mid, width=1)
                y += 18
                for li in range(44):
                    if y > H - 100:
                        break
                    d.text((cx, y), f"RECORD {(li + 1):02d} · {args.topic.upper()[:16]}", font=f_body, fill=ink_mid if li % 3 else ink)
                    y += 24
        else:
            for rx in [60, 280, 490, 690, W - 60]:
                d.line((rx, 212, rx, H - 80), fill=red_ink if rx in (280, 690) else ink_faint, width=2)
            y, r_idx = 240, 0
            while y < H - 90:
                d.line((60, y, W - 60, y), fill=(138, 152, 166) if r_idx % 4 else red_ink, width=1)
                val = 1000 + (r_idx * 175 + idx * 90) % 8500
                d.text((78, y - 24), f"ITEM {(r_idx % 24) + 1:02d} · {args.topic.upper()[:10]}", font=f_sub, fill=ink_mid)
                d.text((470, y - 24), f"{val:,.2f}", font=f_sub, fill=ink, anchor="ra")
                d.text((670, y - 24), f"{((r_idx * 7 + idx * 3) % 99) / 10.0:.1f}%", font=f_sub, fill=red_ink, anchor="ra")
                y += 42
                r_idx += 1

        rot = img.rotate(angle_deg, resample=Image.BICUBIC, fillcolor=bg_rgb)
        left, top = (rot.width - 768) // 2, (rot.height - 1328) // 2
        out = ImageEnhance.Contrast(rot.crop((left, top, left + 768, top + 1328))).enhance(0.84)
        out.save(out_dir / f"tex_news_swap_{idx}.jpg", quality=92)
    print(f"[tactile_studio] Saved 4 alternating swap sheets -> {out_dir}")


def cmd_gate1_sheet(args):
    files = [Path(p) for p in args.inputs]
    n = len(files)
    cols = min(5, max(1, args.cols))
    rows = (n + cols - 1) // cols
    cell_w, cell_h = 340, 420
    sheet = Image.new("RGB", (cols * cell_w, rows * cell_h), (24, 24, 26))
    sdraw = ImageDraw.Draw(sheet)
    f_lbl = find_font(MONO, 15)

    yy, xx = np.mgrid[0 : cell_h - 56, 0 : cell_w - 20]
    pat = ((xx // 18) + (yy // 18)) % 2
    chk = np.zeros((cell_h - 56, cell_w - 20, 3), dtype=np.uint8)
    chk[pat == 0] = (185, 185, 185)
    chk[pat == 1] = (132, 132, 132)
    chk_pil = Image.fromarray(chk).convert("RGBA")

    for i, fp in enumerate(files):
        r, c = divmod(i, cols)
        x, y = c * cell_w, r * cell_h
        bg = chk_pil.copy()
        im = Image.open(fp).convert("RGBA")
        im.thumbnail((cell_w - 36, cell_h - 72), Image.LANCZOS)
        bg.alpha_composite(im, ((bg.width - im.width) // 2, (bg.height - im.height) // 2))
        sheet.paste(bg.convert("RGB"), (x + 10, y + 10))
        sdraw.text((x + 14, y + cell_h - 34), f"{i + 1}. {fp.name}"[:34], font=f_lbl, fill=(238, 236, 228))

    Path(args.output).parent.mkdir(parents=True, exist_ok=True)
    sheet.save(args.output)
    print(f"[tactile_studio] Saved Gate 1 checkerboard sheet ({n} items) -> {args.output}")


def main():
    p = argparse.ArgumentParser(description="Documentary Collage Tactile Studio Generator")
    sub = p.add_subparsers(dest="cmd", required=True)

    sp1 = sub.add_parser("polaroid")
    sp1.add_argument("input")
    sp1.add_argument("output")
    sp1.add_argument("--tag", default="DOC 01 · ARCHIVE")
    sp1.add_argument("--caption", default="editorial study")
    sp1.add_argument("--seed", type=int, default=42)
    sp1.set_defaults(func=cmd_polaroid)

    sp2 = sub.add_parser("broadsheet-swaps")
    sp2.add_argument("out_dir")
    sp2.add_argument("--topic", default="DOCUMENTARY")
    sp2.add_argument("--masthead-1", default="THE ARCHIVE GAZETTE")
    sp2.add_argument("--masthead-2", default="LEDGER & ACCOUNTS")
    sp2.add_argument("--masthead-3", default="DAILY CHRONICLE")
    sp2.add_argument("--masthead-4", default="NATIONAL REGISTER")
    sp2.set_defaults(func=cmd_broadsheet_swaps)

    sp3 = sub.add_parser("gate1-sheet")
    sp3.add_argument("output")
    sp3.add_argument("inputs", nargs="+")
    sp3.add_argument("--cols", type=int, default=5)
    sp3.set_defaults(func=cmd_gate1_sheet)

    args = p.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
