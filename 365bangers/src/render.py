#!/usr/bin/env python3
"""365 BANGERS - Song-Video komplett per Code.

Liest einen Song-Ausschnitt, analysiert Bass/Beats/Spektrum und zeichnet jedes Bild selbst
(numpy + Pillow), ffmpeg setzt Bild und Ton zusammen. Kein Songtext im Bild.

Aufruf: python3 render.py <audio.mp3> <start_s> <dauer_s> <ausgabe.mp4> [--test N]
"""
import math, subprocess, sys, wave, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

W, H, FPS = 1080, 1920, 30
FONT = "/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf"
TITLE, ARTIST, CHANNEL, NUM = "BONG ZIMMER", "SXTN", "365 BANGERS", "SONG 1 / 365"
END_SEC = 3.5  # Endkarte


def font(sz):
    return ImageFont.truetype(FONT, sz)


# ---------------------------------------------------------------- Analyse
def analyse(path, start, dur):
    tmp = "/tmp/claude-0/s/711566472401/scratchpad/bong/clip.wav"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(start), "-t", str(dur), "-i", path,
                    "-vn", "-ac", "1", "-ar", "22050", tmp], check=True)
    w = wave.open(tmp)
    sr = w.getframerate()
    x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
    n = int(dur * FPS)
    hop = sr / FPS
    win = 2048
    f = np.fft.rfftfreq(win, 1 / sr)
    hann = np.hanning(win)
    edges = np.geomspace(40, 9000, 33)
    bands = np.zeros((n, 32), np.float32)
    for i in range(n):
        c = int(i * hop)
        seg = x[c:c + win]
        if len(seg) < win:
            seg = np.pad(seg, (0, win - len(seg)))
        sp = np.abs(np.fft.rfft(seg * hann))
        for b in range(32):
            m = (f >= edges[b]) & (f < edges[b + 1])
            bands[i, b] = sp[m].mean() if m.any() else 0
    bands = np.log1p(bands * 30)
    bands /= np.percentile(bands, 98) + 1e-6
    bands = np.clip(bands, 0, 1.2)
    bass = bands[:, :5].mean(1)
    high = bands[:, 20:].mean(1)
    # Onset aus Bass-Anstieg
    d = np.maximum(0, np.diff(bass, prepend=bass[0]))
    on = d / (np.percentile(d, 97) + 1e-6)
    on = np.clip(on, 0, 1)
    # Huellkurven mit schnellem Anstieg, langsamem Abfall
    pulse = np.zeros(n, np.float32)
    p = 0.0
    for i in range(n):
        p = max(p * 0.84, on[i])
        pulse[i] = p
    sm = lambda a, k: np.convolve(a, np.ones(k) / k, "same")
    return dict(bands=bands, bass=sm(bass, 3), high=sm(high, 3), pulse=pulse, n=n)


# ---------------------------------------------------------------- Bauteile
rng = np.random.default_rng(7)
# Smoke: Rauschen in kleinem Format, wird hochskaliert und verschoben
def noise_tex(w, h, octaves=4):
    t = np.zeros((h, w), np.float32)
    for o in range(octaves):
        s = 2 ** (o + 2)
        small = rng.random((h // s + 2, w // s + 2)).astype(np.float32)
        im = Image.fromarray((small * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)
        t += np.asarray(im, np.float32) / 255 / (o + 1)
    t /= t.max()
    return t


SMOKE = noise_tex(360, 640)  # wird gekachelt
SMOKE2 = noise_tex(360, 640)


def smoke_layer(t, energy):
    """Weicher Nebel, der langsam steigt. Liefert RGBA (klein) - wird hochskaliert."""
    sw, sh = 135, 240
    oy = int(t * 22) % 640
    ox = int(t * 9) % 360
    a = np.roll(np.roll(SMOKE, -oy, 0), ox, 1)[:sh, :sw]
    oy2 = int(t * 34) % 640
    ox2 = int(-t * 14) % 360
    b = np.roll(np.roll(SMOKE2, -oy2, 0), ox2, 1)[:sh, :sw]
    m = np.clip((a * 0.6 + b * 0.5 - 0.35) * 2.2, 0, 1)
    yy = np.linspace(0, 1, sh)[:, None]
    m *= (0.35 + 0.65 * yy ** 1.5)  # unten dichter
    m *= 0.55 + 0.35 * energy
    rgba = np.zeros((sh, sw, 4), np.uint8)
    rgba[..., 0] = 200
    rgba[..., 1] = 170
    rgba[..., 2] = 255
    rgba[..., 3] = (m * 120).astype(np.uint8)
    return Image.fromarray(rgba, "RGBA").resize((W, H), Image.BICUBIC)


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def hsv(h, s=1.0, v=1.0):
    import colorsys
    r, g, b = colorsys.hsv_to_rgb(h % 1.0, s, v)
    return int(r * 255), int(g * 255), int(b * 255)


def background(t, A, i):
    """Verlauf Indigo -> Magenta, pumpt mit dem Bass."""
    top = lerp((12, 6, 38), (40, 10, 80), A["bass"][i])
    bot = lerp((70, 12, 90), (170, 25, 120), min(1, A["bass"][i] + A["pulse"][i] * 0.5))
    ys = np.linspace(0, 1, H)[:, None, None]
    arr = (np.array(top, np.float32) * (1 - ys) + np.array(bot, np.float32) * ys) * np.ones((1, W, 1), np.float32)
    return Image.fromarray(arr.astype(np.uint8), "RGB").convert("RGBA")


def skyline(d, t, A, i):
    """Stadtsilhouette mit blinkenden Fenstern hinter dem Fenster des Zimmers."""
    base = 1050
    r = np.random.default_rng(3)
    x = 0
    while x < W:
        bw = int(r.integers(70, 150))
        bh = int(r.integers(160, 520))
        d.rectangle([x, base - bh, x + bw, base], fill=(14, 8, 34, 255))
        for wy in range(base - bh + 18, base - 14, 34):
            for wx in range(x + 12, x + bw - 14, 26):
                on = (hash((wx, wy)) % 7 < 2) or (math.sin(t * 2 + wx * 0.7 + wy) > 0.97)
                if on:
                    col = (255, 214, 120, 230) if (wx + wy) % 3 else (120, 230, 255, 230)
                    d.rectangle([wx, wy, wx + 10, wy + 14], fill=col)
        x += bw + int(r.integers(6, 22))


def floor(d, t, A, i):
    """Neon-Boden mit Perspektive, Linien laufen auf den Beat nach vorn."""
    hor = 1130
    glow = A["bass"][i]
    col = hsv(0.83 + 0.06 * math.sin(t * 0.7), 0.9, 1.0)
    for k in range(-14, 15):
        x2 = W / 2 + k * 190
        d.line([(W / 2 + k * 26, hor), (x2 * 1.0 + (x2 - W / 2) * 1.2, H)], fill=col + (int(90 + 110 * glow),), width=3)
    ph = (t * 0.9 + A["pulse"][i] * 0.05) % 1.0
    for j in range(14):
        z = (j + ph) / 14
        y = hor + (H - hor) * (z ** 2.2)
        d.line([(0, y), (W, y)], fill=col + (int(60 + 120 * z),), width=2 + int(z * 4))


def lava(d, t, A, i, cx=W // 2, cy=700):
    """Lavalampe aus weichen Blobs, die zum Bass wachsen."""
    d.rounded_rectangle([cx - 150, cy - 360, cx + 150, cy + 360], 60, fill=(25, 12, 55, 255), outline=(120, 70, 200, 255), width=5)
    for k in range(7):
        ph = k * 1.7
        by = cy + 280 * math.sin(t * (0.35 + k * 0.07) + ph)
        bx = cx + 60 * math.sin(t * 0.6 + ph * 2)
        rad = 55 + 22 * math.sin(t * 0.9 + ph) + 40 * A["pulse"][i]
        c = hsv(0.88 + k * 0.05 + t * 0.02, 0.75, 1.0)
        d.ellipse([bx - rad, by - rad, bx + rad, by + rad], fill=c + (235,))
    d.rounded_rectangle([cx - 150, cy + 340, cx + 150, cy + 420], 22, fill=(40, 20, 80, 255))
    d.rounded_rectangle([cx - 110, cy - 420, cx + 110, cy - 350], 22, fill=(40, 20, 80, 255))


def lights(d, t, A, i):
    """Lichterkette quer durchs Bild, jede Lampe pulsiert."""
    pts = [(x, 150 + 70 * math.sin(x / W * math.pi * 2.0) ** 2 * 0 + 110 * (1 - math.cos(x / W * math.pi * 2)) / 2) for x in range(-20, W + 40, 6)]
    d.line(pts, fill=(20, 10, 40, 255), width=4)
    for k in range(12):
        x = 40 + k * 90
        y = 150 + 110 * (1 - math.cos(x / W * math.pi * 2)) / 2
        c = hsv(k / 12 + t * 0.1, 0.8, 1.0)
        r = 11 + 8 * (A["bands"][i, (k * 2) % 32])
        d.ellipse([x - r, y + 10 - r, x + r, y + 10 + r], fill=c + (255,))


def bars(d, t, A, i):
    """Spektrum-Saeulen unten."""
    bw = W / 32
    for b in range(32):
        v = min(1.0, A["bands"][i, b])
        h = 30 + v * 380
        x = b * bw
        c = hsv(0.55 + b / 32 * 0.4 + t * 0.03, 0.8, 1.0)
        d.rounded_rectangle([x + 4, H - h, x + bw - 4, H + 10], 14, fill=c + (230,))


def bloom(img, amt):
    small = img.resize((W // 6, H // 6), Image.BILINEAR).filter(ImageFilter.GaussianBlur(5)).resize((W, H), Image.BICUBIC)
    a = np.asarray(img, np.float32)
    b = np.asarray(small, np.float32)
    return Image.fromarray(np.clip(a + b * amt, 0, 255).astype(np.uint8), "RGBA")


def vignette():
    yy, xx = np.mgrid[0:H, 0:W]
    r = np.sqrt(((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2)
    return np.clip(1 - 0.55 * np.clip(r - 0.55, 0, 1) ** 1.4, 0.35, 1)[..., None].astype(np.float32)


VIG = vignette()


def text_center(img, s, y, size, fill, punch=0.0, stroke=0, stroke_fill=(0, 0, 0, 255), shadow=True):
    f = font(int(size * (1 + punch)))
    d = ImageDraw.Draw(img)
    w = d.textlength(s, font=f)
    x = (W - w) / 2
    if shadow:
        d.text((x + 6, y + 8), s, font=f, fill=(0, 0, 0, 160), stroke_width=stroke, stroke_fill=(0, 0, 0, 160))
    d.text((x, y), s, font=f, fill=fill, stroke_width=stroke, stroke_fill=stroke_fill)


# ---------------------------------------------------------------- Frame
def frame(i, t, A, total_s):
    main_s = total_s - END_SEC
    if t >= main_s:
        return endcard(i, t - main_s, A)
    img = background(t, A, i)
    # Rotation/Schwung der Kamera auf dem Beat: Ebenen leicht verschoben
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    skyline(d, t, A, i)
    floor(d, t, A, i)
    lava(d, t, A, i)
    lights(d, t, A, i)
    # Beat-Zoom
    z = 1.0 + 0.045 * A["pulse"][i]
    if z > 1.0001:
        cw, ch = W / z, H / z
        layer = layer.crop(((W - cw) / 2, (H - ch) / 2, (W + cw) / 2, (H + ch) / 2)).resize((W, H), Image.BILINEAR)
    img.alpha_composite(layer)
    img.alpha_composite(smoke_layer(t, A["high"][i]))
    bl = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    bars(ImageDraw.Draw(bl), t, A, i)
    img.alpha_composite(bl)
    img = bloom(img, 0.55 + 0.5 * A["pulse"][i])
    # Titel
    p = A["pulse"][i]
    ta = img
    if t < 1.4:  # Einblendung
        k = min(1, t / 0.35)
        text_center(ta, TITLE, 1330 - int((1 - k) * 80), 122, (255, 255, 255, int(255 * k)), 0.0, 8, (60, 0, 90, 255))
    else:
        text_center(ta, TITLE, 1330, 122, (255, 255, 255, 255), 0.08 * p, 8, (60, 0, 90, 255))
    text_center(ta, ARTIST, 1500, 100, hsv(0.5 + 0.1 * math.sin(t), 0.5, 1.0) + (255,), 0.05 * p, 0)
    # Kopfzeile
    d = ImageDraw.Draw(ta)
    f = font(48)
    d.text((60, 70), CHANNEL, font=f, fill=(255, 255, 255, 255))
    nw = d.textlength(NUM, font=f)
    d.text((W - 60 - nw, 70), NUM, font=f, fill=(255, 255, 255, 190))
    # Flash
    if p > 0.85:
        fl = Image.new("RGBA", (W, H), (255, 255, 255, int(40 * (p - 0.85) / 0.15)))
        ta.alpha_composite(fl)
    arr = np.asarray(ta.convert("RGB"), np.float32) * VIG
    return Image.fromarray(arr.astype(np.uint8), "RGB")


def endcard(i, te, A):
    img = background(te, A, i)
    d = ImageDraw.Draw(img)
    # Kreise
    for k in range(5):
        r = 120 + k * 120 + (te * 80) % 120
        a = int(120 * (1 - ((r - 120) / 600)))
        d.ellipse([W / 2 - r, 860 - r, W / 2 + r, 860 + r], outline=(255, 90, 200, max(0, a)), width=4)
    k = min(1, te / 0.4)
    text_center(img, "365", 640 - int((1 - k) * 60), 330, (255, 90, 200, int(255 * k)), 0, 10, (40, 0, 70, 255))
    text_center(img, "BANGERS", 960 - int((1 - k) * 60), 190, (255, 255, 255, int(255 * k)), 0, 8, (40, 0, 70, 255))
    text_center(img, "1 SONG. JEDEN TAG.", 1230, 64, (255, 255, 255, int(220 * k)), 0, 0)
    text_center(img, "FOLG FUER SONG 2", 1330, 64, hsv(0.5, 0.6, 1.0) + (int(255 * k),), 0, 0)
    img = img.convert("RGB")
    arr = np.asarray(img, np.float32) * VIG
    return Image.fromarray(arr.astype(np.uint8), "RGB")


# ---------------------------------------------------------------- Main
def main():
    a = sys.argv[1:]
    audio, start, dur, out = a[0], float(a[1]), float(a[2]), a[3]
    test = int(a[a.index("--test") + 1]) if "--test" in a else None
    A = analyse(audio, start, dur)
    n = A["n"]
    if test:
        for k in range(test):
            i = int(k * (n - 1) / max(1, test - 1))
            frame(i, i / FPS, A, dur).save(f"{out}_test{k}.png")
        return
    cmd = ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
           "-i", "-", "-ss", str(start), "-t", str(dur), "-i", audio,
           "-af", f"afade=t=out:st={dur - 0.6}:d=0.6",
           "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p",
           "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out]
    pr = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for i in range(n):
        pr.stdin.write(frame(i, i / FPS, A, dur).tobytes())
        if i % 100 == 0:
            print(i, "/", n, flush=True)
    pr.stdin.close()
    pr.wait()


if __name__ == "__main__":
    main()
