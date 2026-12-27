#!/usr/bin/env python3
"""
FOLEY SFX SYNTH — Procedural documentary Foley generator (whoosh, typewriter click,
pen scratch, heavy impact thud, UI pop, page flip, zipper sweep, paper crinkle)
driven by a JSON cue sheet:
  {"duration": 12.0, "bpm": 112, "underscore": true, "events": [{"t": 0.5, "type": "whoosh", "gain": 0.25}, ...]}
"""

import argparse
import json
import wave
from pathlib import Path
import numpy as np
from scipy.signal import butter, lfilter

SR = 44100


def bandpass(sig, low, high, order=2):
    b, a = butter(order, [max(20, low) / (SR / 2), min(SR / 2 - 500, high) / (SR / 2)], btype="band")
    return lfilter(b, a, sig)


def lowpass(sig, cutoff, order=2):
    b, a = butter(order, min(SR / 2 - 500, cutoff) / (SR / 2), btype="low")
    return lfilter(b, a, sig)


def add_event(buf, t_sec, sig, gain=1.0):
    i0 = int(t_sec * SR)
    i1 = min(len(buf), i0 + len(sig))
    if 0 <= i0 < len(buf) and i1 > i0:
        buf[i0:i1] += sig[: i1 - i0] * gain


def make_whoosh(dur=0.42, f0=180, f1=1500, seed=101):
    n = int(SR * dur)
    t = np.linspace(0, 1, n)
    noise = np.random.default_rng(seed).normal(0, 1, n)
    env = np.maximum(np.sin(np.pi * t), 0.0) ** 1.8
    return (bandpass(noise, f0, f0 * 2.4) * (1.0 - t) + bandpass(noise, f1 * 0.4, f1) * t) * env


def make_typewriter(seed=1):
    n = int(SR * 0.045)
    t = np.linspace(0, 0.045, n)
    burst = np.random.default_rng(seed).normal(0, 1, n) * np.exp(-t * 140.0)
    return bandpass(burst, 1200, 6500) + np.sin(2 * np.pi * 2400 * t) * np.exp(-t * 220.0) * 0.35


def make_thud(dur=0.35, f_start=140, f_end=38, seed=77):
    n = int(SR * dur)
    t = np.linspace(0, dur, n)
    freq = f_end + (f_start - f_end) * np.exp(-t * 18.0)
    body = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t * 11.0)
    slap = lowpass(np.random.default_rng(seed).normal(0, 1, n), 450) * np.exp(-t * 55.0) * 0.4
    return body + slap


def make_pop(f=500):
    n = int(SR * 0.09)
    t = np.linspace(0, 0.09, n)
    freq = f * (1.0 + 0.65 * np.exp(-t * 60.0))
    return np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t * 48.0)


def make_pen_scratch(dur=0.36, seed=303):
    n = int(SR * dur)
    t = np.linspace(0, dur, n)
    noise = np.random.default_rng(seed).normal(0, 1, n)
    return bandpass(noise, 2400, 7200) * (0.5 + 0.5 * np.sin(2 * np.pi * 16 * t)) * (np.sin(np.pi * t / dur) ** 0.7)


def make_page_flip(dur=0.18, seed=404):
    n = int(SR * dur)
    t = np.linspace(0, dur, n)
    noise = np.random.default_rng(seed).normal(0, 1, n)
    return bandpass(noise, 900, 5200) * np.exp(-((t - dur * 0.35) ** 2) / (2 * (dur * 0.18) ** 2))


def make_zipper(dur=0.45, seed=505):
    n = int(SR * dur)
    t = np.linspace(0, dur, n)
    teeth_rate = 110 + 180 * (t / dur)
    pulse = (np.sin(2 * np.pi * np.cumsum(teeth_rate) / SR) > 0.65).astype(np.float64)
    noise = bandpass(np.random.default_rng(seed).normal(0, 1, n), 2200, 8000)
    return noise * (0.35 + 0.65 * pulse) * (np.sin(np.pi * t / dur) ** 0.5)


def make_paper_crinkle(dur=0.48, seed=606):
    n = int(SR * dur)
    t = np.linspace(0, dur, n)
    rng = np.random.default_rng(seed)
    noise = bandpass(rng.normal(0, 1, n), 1400, 7800)
    mod = np.abs(lowpass(rng.normal(0, 1, n), 28))
    return noise * mod * (np.sin(np.pi * t / dur) ** 0.6) * 2.2


def make_paper_rip(dur=0.38, seed=707):
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    env = np.minimum(1.0, t / 0.025) * np.exp(-t * 4.5)
    rip_mod = 0.65 + 0.35 * np.sin(2 * np.pi * 42 * t + 3 * np.sin(2 * np.pi * 11 * t))
    raw = np.random.default_rng(seed).normal(0, 1, n) * rip_mod * env
    return bandpass(raw, 900, 5800) * 1.15 + lowpass(raw, 420) * 0.45


def make_brass_clank(dur=0.68, seed=808):
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    ring = np.zeros(n)
    for freq, amp, dec in [(612, 1.0, 7.5), (1294, 0.68, 10.5), (2185, 0.45, 14.0), (3410, 0.25, 19.0)]:
        ring += amp * np.sin(2 * np.pi * freq * t) * np.exp(-t * dec)
    impact = make_thud(min(dur, 0.24), 175, 44, seed=seed)
    out = ring * 0.55
    out[: len(impact)] += impact * 0.95
    rattle = bandpass(np.random.default_rng(seed + 1).normal(0, 1, n), 3400, 8200) * np.exp(-np.maximum(0, t - 0.05) * 10) * (t > 0.04) * 0.22
    return out + rattle


def make_stamp_slam(dur=0.26, seed=909):
    th = make_thud(dur, 185, 40, seed=seed)
    cl = make_typewriter(seed=seed + 1)
    th[: len(cl)] += cl * 0.65
    return th


def make_marker_slash(dur=0.26, seed=950):
    n = int(SR * dur)
    t = np.linspace(0, dur, n, endpoint=False)
    env = np.maximum(np.sin(np.pi * (t / dur)), 0.0) ** 1.1
    return bandpass(np.random.default_rng(seed).normal(0, 1, n), 1400, 4800) * env


BUILDERS = {
    "whoosh": lambda ev, i: make_whoosh(ev.get("dur", 0.42), ev.get("f0", 180), ev.get("f1", 1500), seed=100 + i),
    "typewriter": lambda ev, i: make_typewriter(seed=200 + i),
    "shutter": lambda ev, i: make_typewriter(seed=250 + i),
    "thud": lambda ev, i: make_thud(ev.get("dur", 0.35), seed=300 + i),
    "pop": lambda ev, i: make_pop(ev.get("freq", 500)),
    "pen": lambda ev, i: make_pen_scratch(ev.get("dur", 0.36), seed=400 + i),
    "page_flip": lambda ev, i: make_page_flip(ev.get("dur", 0.18), seed=500 + i),
    "zipper": lambda ev, i: make_zipper(ev.get("dur", 0.45), seed=600 + i),
    "crinkle": lambda ev, i: make_paper_crinkle(ev.get("dur", 0.48), seed=700 + i),
    "paper_rip": lambda ev, i: make_paper_rip(ev.get("dur", 0.38), seed=750 + i),
    "brass_clank": lambda ev, i: make_brass_clank(ev.get("dur", 0.68), seed=800 + i),
    "stamp_slam": lambda ev, i: make_stamp_slam(ev.get("dur", 0.26), seed=850 + i),
    "marker_slash": lambda ev, i: make_marker_slash(ev.get("dur", 0.26), seed=900 + i),
}


def render_cues(cues: dict, out_path: Path):
    dur = float(cues.get("duration", 12.0))
    buf = np.zeros(int(SR * dur), dtype=np.float64)

    if cues.get("underscore", True):
        bpm = float(cues.get("bpm", 112.0))
        t_all = np.arange(len(buf)) / SR
        pad = (0.04 * np.sin(2 * np.pi * 73.42 * t_all) + 0.022 * np.sin(2 * np.pi * 110.0 * t_all))
        pad *= np.clip(t_all / 0.5, 0, 1) * np.clip((dur - t_all) / 0.8, 0, 1)
        buf += pad
        notes = [293.66, 349.23, 329.63, 261.63, 293.66, 440.00, 392.00, 329.63]
        beat = 60.0 / bpm
        for b in range(int(dur / beat)):
            tt = np.linspace(0, 0.28, int(SR * 0.28))
            f = notes[b % len(notes)]
            pluck = (np.sin(2 * np.pi * f * tt) + 0.35 * np.sin(4 * np.pi * f * tt)) * np.exp(-tt * 14.0)
            add_event(buf, b * beat, pluck, gain=0.085)

    for i, ev in enumerate(cues.get("events", [])):
        fn = BUILDERS.get(ev.get("type", ""))
        if fn:
            add_event(buf, float(ev["t"]), fn(ev, i), gain=float(ev.get("gain", 0.25)))

    buf = np.nan_to_num(buf, nan=0.0, posinf=0.0, neginf=0.0)
    buf = np.tanh(buf * 1.15)
    peak = np.max(np.abs(buf)) + 1e-6
    pcm = (buf / peak * 0.85 * 32767.0).astype(np.int16)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(out_path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())
    print(f"[synth_foley] Wrote {out_path} ({dur:.2f}s @ {SR}Hz, {len(cues.get('events', []))} SFX events)")


def main():
    p = argparse.ArgumentParser(description="Render documentary Foley WAV track from a JSON cue sheet")
    p.add_argument("cues_json", help="Path to JSON cue file")
    p.add_argument("output_wav", help="Path to output WAV file")
    args = p.parse_args()
    cues = json.loads(Path(args.cues_json).read_text())
    render_cues(cues, Path(args.output_wav))


if __name__ == "__main__":
    main()
