#!/usr/bin/env python3
"""Render a 9:16 social-issue short from a JSON spec.

Usage:  python3 render.py spec.json [--out path.mp4] [--work DIR]

Spec keys: see SKILL.md. Needs Pillow, numpy, ffmpeg and a Nanum font
(apt: fonts-nanum). Music is generated locally (original, royalty-free).
"""
import argparse, json, os, subprocess, sys, wave
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

W, H = 1080, 1920
NAVY, BLUE, LIGHT, PALE, WHITE = (31, 56, 100), (46, 117, 182), (222, 234, 246), (242, 247, 252), (255, 255, 255)
BG_MAP = {"navy": NAVY, "pale": PALE, "white": WHITE}
# palettes: dark bg / light bg / accent / text colours on light scenes
PALETTES = {
    "blue": {"navy": NAVY, "pale": PALE, "white": WHITE, "accent": BLUE, "head_light": NAVY, "kick_dark": (170, 210, 245), "kick_light": BLUE},
    "sunset": {"navy": (46, 34, 44), "pale": (250, 244, 236), "white": (255, 255, 255), "accent": (214, 112, 58),
               "head_light": (70, 38, 28), "kick_dark": (250, 200, 160), "kick_light": (196, 96, 44)},
}
BOLD = "/usr/share/fonts/truetype/nanum/NanumSquareB.ttf"
SR = 44100


def cover(path, blur=5):
    im = Image.open(path).convert("RGB")
    s = max(W / im.width, H / im.height)
    big = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    x0, y0 = (big.width - W) // 2, (big.height - H) // 2
    return big.crop((x0, y0, x0 + W, y0 + H)).filter(ImageFilter.GaussianBlur(blur))


def fit_font(draw, text, size, maxw):
    while size > 60 and draw.textlength(text, font=ImageFont.truetype(BOLD, size)) > maxw:
        size -= 4
    return ImageFont.truetype(BOLD, size)


def ctext(d, y, text, f, fill, stroke=0):
    w = d.textlength(text, font=f)
    d.text(((W - w) / 2, y), text, font=f, fill=fill, stroke_width=stroke, stroke_fill=fill)
    return y + f.size


def scene_image(spec, idx, scene, photos):
    pal = PALETTES[spec.get("palette", "blue")]
    bg = pal[scene.get("bg", "pale")]
    img = photos[scene["photo"]].copy().convert("RGBA")
    veil_a = 185 if scene.get("bg") == "navy" else (225 if scene.get("bg") == "pale" else 200)
    img = Image.alpha_composite(img, Image.new("RGBA", (W, H), bg + (veil_a,))).convert("RGB")
    d = ImageDraw.Draw(img)
    dark = scene.get("bg", "pale") == "navy"
    h_col = WHITE if dark else pal["head_light"]
    b_col = WHITE if dark else (30, 30, 30)
    k_col = pal["kick_dark"] if dark else pal["kick_light"]
    d.rectangle([0, 0, W, 14], fill=pal["accent"])
    n = len(spec["scenes"])
    for i in range(n):
        x0 = 90 + i * 115
        col = WHITE if (dark and i == idx) else (pal["accent"] if i == idx else ((60, 90, 130) if dark else LIGHT))
        d.ellipse([x0, 110, x0 + 26, 136], fill=col)
    ctext(d, 560, scene["kicker"], ImageFont.truetype(BOLD, 46), k_col)
    d.rectangle([W / 2 - 70, 636, W / 2 + 70, 644], fill=pal["accent"])
    head = scene["head"]
    hf = fit_font(d, max(head, key=len), 110, 940)
    y = 700
    for line in head:
        y = ctext(d, y, line, hf, h_col, stroke=2) + 30
    bf = ImageFont.truetype(BOLD, 56)
    y += 50
    for line in scene["body"]:
        y = ctext(d, y, line, bf, b_col, stroke=1) + 20
    if idx == n - 1 and spec.get("channel"):
        ctext(d, 1640, spec["channel"], ImageFont.truetype(BOLD, 40), k_col)
    return img


def ts(s):
    h, m, sec = int(s // 3600), int(s % 3600 // 60), s % 60
    return f"{h:02d}:{m:02d}:{int(sec):02d},{int(round((sec - int(sec)) * 1000)):03d}"


def music(total, style, path):
    N = int(total * SR)
    tt = np.arange(N) / SR
    out = np.zeros(N)
    if style == "bright":
        beat = 60 / 108
        prog = [[523.25, 659.25, 783.99], [392.00, 493.88, 587.33], [440.00, 523.25, 659.25], [349.23, 440.00, 523.25]]
        for bar in range(int(total / (beat * 4)) + 1):
            ch, base = prog[bar % 4], bar * beat * 4
            for f in ch:
                out += _pad(N, f / 2, base, beat * 4, 0.035)
            for k in range(8):
                out += _pluck(N, ch[k % 3] * (2 if k >= 4 else 1), base + k * beat / 2, 0.09, 1.2, 2.2)
            out += _pluck(N, ch[0] / 2, base, 0.12, 0.6, 2.2)
        out = out / np.max(np.abs(out)) * 0.6
        out *= np.minimum(1, tt / 1.0) * np.minimum(1, (total - tt) / 1.5)
        d = int(0.22 * SR)
        wet = np.zeros(N); wet[d:] = out[:-d] * 0.3
        out = out + wet
    else:  # warm
        beat = 60 / 92
        prog = [[261.63, 329.63, 392.00], [220.00, 261.63, 329.63], [174.61, 220.00, 261.63], [196.00, 246.94, 293.66]]
        for bar in range(int(total / (beat * 4)) + 1):
            ch, base = prog[bar % 4], bar * beat * 4
            for f in ch:
                out += _pad(N, f, base, beat * 4, 0.05, soft=True)
            out += _pad(N, ch[0] / 2, base, beat * 4, 0.06, soft=True)
            for k in range(4):
                out += _pluck(N, ch[(k + bar) % 3] * 2, base + k * beat, 0.05, 1.6, 3.0)
        y, a = np.zeros(N), 0.18
        for i in range(1, N):
            y[i] = y[i - 1] + a * (out[i] - y[i - 1])
        out = y / np.max(np.abs(y)) * 0.6
        out *= np.minimum(1, tt / 1.5) * np.minimum(1, (total - tt) / 2.0)
    out = out / np.max(np.abs(out)) * 0.8
    st = np.stack([out, np.roll(out, 1800)], axis=1)
    pcm = (np.clip(st, -1, 1) * 32767).astype("<i2")
    with wave.open(path, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())


def _pad(N, freq, start, dur, amp, soft=False):
    out = np.zeros(N); s0 = int(start * SR); n = min(int(dur * SR), N - s0)
    if n <= 0: return out
    x = np.arange(n) / SR
    env = np.minimum(1, x / 0.8) * np.minimum(1, (dur - x) / 1.2) if soft else np.minimum(1, x / 0.4) * np.minimum(1, (dur - x) / 0.6)
    wv = np.sin(2 * np.pi * freq * x) + 0.25 * np.sin(4 * np.pi * freq * x) + (0.06 * np.sin(6 * np.pi * freq * x) if soft else 0.3 * 0)
    out[s0:s0 + n] = amp * env * wv
    return out


def _pluck(N, freq, start, amp, dur, decay):
    out = np.zeros(N); s0 = int(start * SR); n = min(int(dur * SR), N - s0)
    if n <= 0: return out
    x = np.arange(n) / SR
    env = (1 - np.exp(-x * 40)) * np.exp(-x * decay)
    out[s0:s0 + n] = amp * env * (np.sin(2 * np.pi * freq * x) + 0.4 * np.sin(4 * np.pi * freq * x))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("spec")
    ap.add_argument("--out")
    ap.add_argument("--work")
    a = ap.parse_args()
    spec = json.load(open(a.spec, encoding="utf-8"))
    base_dir = os.path.dirname(os.path.abspath(a.spec))
    work = a.work or os.path.join(base_dir, "_work_" + spec["id"])
    os.makedirs(os.path.join(work, "frames"), exist_ok=True)
    out = a.out or os.path.join(work, spec["id"] + ".mp4")

    photos = {k: cover(p if os.path.isabs(p) else os.path.join(base_dir, p)) for k, p in spec["photos"].items()}
    concat, srt, t = [], [], 0.0
    for i, sc in enumerate(spec["scenes"]):
        p = os.path.join(work, "frames", f"s{i+1:02d}.png")
        scene_image(spec, i, sc, photos).save(p)
        concat.append(f"file '{p}'\nduration {sc['dur']}")
        srt.append(f"{i+1}\n{ts(t)} --> {ts(t + sc['dur'])}\n{sc['caption']}\n")
        t += sc["dur"]
    concat.append(f"file '{os.path.join(work, 'frames', 's%02d.png' % len(spec['scenes']))}'")
    open(os.path.join(work, "concat.txt"), "w").write("\n".join(concat) + "\n")
    open(os.path.join(work, "captions.srt"), "w", encoding="utf-8").write("\n".join(srt))
    wav = os.path.join(work, "bgm.wav")
    music(t, spec.get("music", "warm"), wav)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", os.path.join(work, "concat.txt"),
                    "-i", wav, "-vf", "fps=30,format=yuv420p", "-c:v", "libx264", "-preset", "medium", "-crf", "20",
                    "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", out], check=True)
    meta = {k: spec.get(k, "") for k in ("title", "description", "tags", "channel")}
    json.dump(meta, open(os.path.join(work, "upload_meta.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    print(json.dumps({"video": out, "srt": os.path.join(work, "captions.srt"),
                      "meta": os.path.join(work, "upload_meta.json"), "seconds": round(t, 2)}, ensure_ascii=False))


if __name__ == "__main__":
    sys.exit(main())
