#!/usr/bin/env python3
"""365 BANGERS - Lyric-Video im Stil der Referenzen: Wort-fuer-Wort-Lyrics oben, Szene pro Zeile,
Handy-Karten, Kamera-Punch/Shake, Glitch bei Zeilenwechsel, Partikel. Alles per Code.

Der Liedtext kommt vom Nutzer (songs/<song>/lyrics.txt), das Wort-Timing aus timing.json
(lokales Whisper + Abgleich). Beide Dateien werden nicht versioniert.

Aufruf: python3 render3.py <audio.mp3> <songordner> <ausgabe.mp4> [--test t1,t2,...]
"""
import json, math, os, re, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import render as R
import render2 as R2
from render import W, H, FPS, hsv, lerp, font, bloom, VIG, smoke_layer
from render2 import eob, eio, txt, glow, card, sky, stars, sitting, haze_puffs, room_bg

START = 93.3
END = 3.2
ACCENT = {"bongzimmer": (120, 255, 140), "glück": (255, 215, 80), "zurück": (255, 80, 110),
          "gut": (120, 255, 140), "sinn": (110, 220, 255), "chill": (110, 220, 255),
          "tag": (255, 215, 80), "sucht": (255, 90, 200), "klar": (110, 220, 255)}
FPATH_BLACK = "/usr/share/fonts/opentype/inter/Inter-Black.otf"
CAPFONT = FPATH_BLACK if os.path.exists(FPATH_BLACK) else R.FONT
from PIL import ImageFont
_fc = {}


def cfont(sz):
    if sz not in _fc:
        _fc[sz] = ImageFont.truetype(CAPFONT, sz)
    return _fc[sz]


def norm(w):
    return re.sub(r"[^a-zäöüß]", "", w.lower())


# ------------------------------------------------------------------ Lyrics
def load_lines(folder):
    tm = json.load(open(os.path.join(folder, "timing.json")))
    lines = []
    for L in tm:
        lines.append({"words": L["words"], "t": [x - START for x in L["t"]], "end": L["end"] - START})
    return lines


def layout(words, maxw=W - 110, size=118):
    """Zeilenumbruch, feste Positionen, damit beim Einpoppen nichts springt."""
    while True:
        f = cfont(size)
        sp = f.getlength(" ")
        rows, cur, cw = [], [], 0
        for k, w in enumerate(words):
            ww = f.getlength(w.upper())
            if cur and cw + sp + ww > maxw:
                rows.append((cur, cw))
                cur, cw = [], 0
            cur.append((k, ww))
            cw += (sp if len(cur) > 1 else 0) + ww
        rows.append((cur, cw))
        if len(rows) <= 3 or size < 70:
            break
        size -= 6
    pos = {}
    lh = int(size * 1.08)
    for r, (cur, cw) in enumerate(rows):
        x = (W - cw) / 2
        for k, ww in cur:
            pos[k] = (x + ww / 2, r * lh)
            x += ww + sp
    return pos, size, len(rows) * lh


def draw_caption(img, L, t, top=150):
    words = L["words"]
    pos, size, hh = layout(words)
    d = ImageDraw.Draw(img)
    for k, w in enumerate(words):
        ts = L["t"][k]
        if t < ts - 0.02:
            continue
        a = t - ts
        pop = 1 + 0.45 * max(0, 1 - a / 0.14) ** 2
        col = ACCENT.get(norm(w), (255, 255, 255))
        if norm(w) in ACCENT:
            col = col if (a > 0.0) else (255, 255, 255)
        f = cfont(int(size * pop))
        cx, cy = pos[k]
        y = top + cy + size / 2
        d.text((cx + 6, y + 9), w.upper(), font=f, fill=(0, 0, 0, 200), anchor="mm")
        d.text((cx, y), w.upper(), font=f, fill=col + (255,), anchor="mm", stroke_width=max(4, size // 16),
               stroke_fill=(20, 0, 30, 255))


# ------------------------------------------------------------------ Partikel
PR = np.random.default_rng(5)
PARTS = [(PR.random() * W, PR.random() * H, 0.3 + PR.random(), PR.random()) for _ in range(70)]


def particles(img, t, A, i):
    d = ImageDraw.Draw(img)
    for (x, y, s, h) in PARTS:
        yy = (y - t * 90 * s) % H
        xx = x + 30 * math.sin(t * s + h * 6)
        r = 2 + 4 * s + 4 * A["pulse"][i] * s
        d.ellipse([xx - r, yy - r, xx + r, yy + r], fill=hsv(0.8 + h * 0.3, 0.5, 1.0) + (int(120 + 100 * s),))


def speedlines(img, k):
    if k <= 0:
        return
    d = ImageDraw.Draw(img)
    r = np.random.default_rng(int(k * 1000))
    for _ in range(26):
        ang = r.random() * math.tau
        r0 = 380 + r.random() * 300
        r1 = r0 + 300 + r.random() * 500
        d.line([(W / 2 + math.cos(ang) * r0, H / 2 + math.sin(ang) * r0),
                (W / 2 + math.cos(ang) * r1, H / 2 + math.sin(ang) * r1)], fill=(255, 255, 255, int(200 * k)), width=5)


def glitch(img, amt):
    if amt <= 0.01:
        return img
    a = np.asarray(img.convert("RGB")).copy()
    s = int(26 * amt)
    a[..., 0] = np.roll(a[..., 0], s, 1)
    a[..., 2] = np.roll(a[..., 2], -s, 1)
    r = np.random.default_rng(int(amt * 997))
    for _ in range(int(7 * amt)):
        y = int(r.integers(0, H - 80))
        h = int(r.integers(10, 70))
        a[y:y + h] = np.roll(a[y:y + h], int(r.integers(-90, 90)), 1)
    return Image.fromarray(a, "RGB").convert("RGBA")


# ------------------------------------------------------------------ Szenen
def house(img, t, A, i, col=(255, 190, 90), heavy=False):
    L = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ld = ImageDraw.Draw(L)
    ld.rectangle([0, 1660, W, H], fill=(10, 6, 22, 255))
    ld.rectangle([180, 1080, 900, 1680], fill=(18, 12, 38, 255))
    ld.polygon([(130, 1090), (540, 830), (950, 1090)], fill=(26, 16, 52, 255))
    for (a, b) in [(230, 1120), (700, 1120), (230, 1400), (700, 1400)]:
        ld.rectangle([a, b, a + 170, b + 170], fill=(24, 30, 66, 255))
    glow(L, 540, 1270, 360 if not heavy else 480, col, a=int(90 + 80 * A["pulse"][i]))
    ld.rectangle([430, 1200, 650, 1400], fill=lerp(col, (255, 255, 255), 0.35) + (255,), outline=(50, 25, 30, 255), width=6)
    ld.line([(540, 1200), (540, 1400)], fill=(50, 25, 30, 255), width=6)
    ld.line([(430, 1300), (650, 1300)], fill=(50, 25, 30, 255), width=6)
    ld.rectangle([460, 1500, 620, 1680], fill=(40, 22, 60, 255))
    haze_puffs(L, 560, 1190, t * (1.6 if heavy else 1.0), 12 if heavy else 6)
    img.alpha_composite(L)


def bubble(cd, x, y, w, text, me=False, size=38, show=1.0):
    if show <= 0:
        return
    h = 92
    col = (70, 110, 255) if me else (62, 66, 92)
    xx = x if not me else x
    cd.rounded_rectangle([xx, y, xx + w, y + h], 44, fill=col + (int(255 * show),))
    txt(cd, text, xx + w / 2, y + h / 2, size, (255, 255, 255, int(255 * show)))


def typing(cd, x, y, t):
    cd.rounded_rectangle([x, y, x + 180, y + 92], 44, fill=(70, 110, 255, 255))
    for k in range(3):
        yy = y + 46 - 10 * max(0, math.sin(t * 9 - k * 0.9))
        cd.ellipse([x + 42 + k * 45 - 10, yy - 10, x + 42 + k * 45 + 10, yy + 10], fill=(255, 255, 255, 255))


def sc_chat_where(lt, t, A, i, L):
    img = sky(t, (6, 8, 28), (34, 22, 78))
    stars(ImageDraw.Draw(img), t)
    d = ImageDraw.Draw(img)
    d.ellipse([820, 520, 930, 630], fill=(250, 244, 220, 255))
    house(img, t, A, i)

    def chat(cd, w, h):
        txt(cd, "Crew  (4)", w / 2, 46, 36, (255, 255, 255, 220))
        cd.line([(30, 84), (w - 30, 84)], fill=(255, 255, 255, 40), width=2)
        bubble(cd, 30, 110, 420, "wo bleibt der??", show=eio((lt - 0.2) / 0.15))
        bubble(cd, 30, 220, 560, "seit 3 tagen offline", show=eio((lt - 1.0) / 0.15))
        if 1.8 < lt < 2.5:
            typing(cd, w - 210, 330, t)
        bubble(cd, w - 520, 330, 490, "ich weiß wo der ist", me=True, show=eio((lt - 2.5) / 0.15))

    card(img, 540, 830, 920, 460, lt, chat, 0.05, A["pulse"][i])
    if lt > 3.0:
        k = eob((lt - 3.0) / 0.35)
        dd = ImageDraw.Draw(img)
        py = 1100 - 22 * math.sin(t * 6)
        for q in range(3):
            r = ((t * 1.3 + q / 3) % 1.0) * 190
            dd.ellipse([540 - r, 1300 - r, 540 + r, 1300 + r], outline=(255, 90, 160, int(220 * (1 - r / 190))), width=6)
        dd.polygon([(540, py + 80 * k), (496, py), (584, py)], fill=(255, 70, 140, 255))
        dd.ellipse([496, py - 44, 584, py + 44], fill=(255, 70, 140, 255))
        dd.ellipse([526, py - 14, 554, py + 14], fill=(255, 255, 255, 255))
    return img


def check(cd, x, y, k, col=(80, 240, 150)):
    if k <= 0:
        cd.ellipse([x - 26, y - 26, x + 26, y + 26], outline=(255, 255, 255, 80), width=4)
        return
    cd.ellipse([x - 26, y - 26, x + 26, y + 26], fill=col + (255,))
    p1, p2, p3 = (x - 13, y + 1), (x - 4, y + 11), (x + 14, y - 10)
    cd.line([p1, p2] if k < 0.5 else [p1, p2, p3], fill=(10, 30, 20, 255), width=7)


def sc_status(lt, t, A, i, L):
    img = room_bg(t)
    Ly = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    glow(Ly, 160, 780, 520, (255, 190, 90), a=70)
    hx, hy = sitting(ImageDraw.Draw(Ly), 560, 1540, t, A, i)
    haze_puffs(Ly, hx + 10, hy - 20, t, 6)
    img.alpha_composite(Ly)
    ws = L["t"]
    ts_sinn = ws[4] - ws[0] + 0.2       # "Sinn"
    ts_gut = ws[-1] - ws[0] + 0.1       # "gut"

    def status(cd, w, h):
        txt(cd, "Systemstatus", w / 2, 50, 38, (255, 255, 255, 200))
        items = [("Alles ergibt Sinn", ts_sinn), ("Puls: entspannt", (ts_sinn + ts_gut) / 2), ("Mir geht's gut", ts_gut)]
        for k, (s, tt) in enumerate(items):
            y = 140 + k * 92
            check(cd, 80, y, eio((lt - tt) / 0.15))
            txt(cd, s, 135, y, 44, (255, 255, 255, 255), "lm")

    card(img, 540, 830, 900, 370, lt, status, 0.05, A["pulse"][i])
    return img


def sc_clock(lt, t, A, i, L):
    src = R2.s3a(lt * 0.95, t, A, i)
    img = src.copy()
    img.paste(src.crop((0, 0, W, H - 150)), (0, 150))
    return img


def sc_chat_what(lt, t, A, i, L):
    img = room_bg(t)
    Ly = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    col = hsv(0.85 + 0.1 * math.sin(t), 0.8, 1.0)
    glow(Ly, 540, 1200, 700, col, a=int(40 + 60 * A["pulse"][i]))
    hx, hy = sitting(ImageDraw.Draw(Ly), 470, 1600, t, A, i, col)
    haze_puffs(Ly, hx + 10, hy - 20, t, 8)
    img.alpha_composite(Ly)
    ws = L["t"]
    t_chill = ws[4] - ws[0]          # "Ich chill'"

    def chat(cd, w, h):
        txt(cd, "Mama", w / 2, 46, 36, (255, 255, 255, 220))
        cd.line([(30, 84), (w - 30, 84)], fill=(255, 255, 255, 40), width=2)
        bubble(cd, 30, 110, 520, "was machst du grad?", show=eio((lt - 0.05) / 0.15))
        if 0.9 < lt < t_chill:
            typing(cd, w - 210, 230, t)
        bubble(cd, w - 640, 230, 610, "chill im bongzimmer", me=True, show=eio((lt - t_chill) / 0.15))

    card(img, 540, 830, 920, 360, lt, chat, 0.0, A["pulse"][i])
    return img


def sc_door(lt, t, A, i, L):
    ws = L["t"]
    t_slam = ws[5] - ws[0]           # "gibt's"
    if lt < t_slam:
        return R2.s4a(lt + 0.6, t, A, i)
    return R2.s4b(lt - t_slam + 0.0, t, A, i)


def sc_search(lt, t, A, i, L):
    img = room_bg(t)
    Ly = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    glow(Ly, 540, 1300, 700, (255, 215, 80), a=int(50 + 60 * A["pulse"][i]))
    d = ImageDraw.Draw(Ly)
    # Sterne/Glitzer
    for k in range(14):
        ph = (t * 0.7 + k / 14) % 1.0
        x = 120 + (k * 137) % 840
        y = 1700 - ph * 700
        s = 10 + 14 * math.sin(ph * math.pi)
        d.polygon([(x, y - s), (x + s * 0.3, y - s * 0.3), (x + s, y), (x + s * 0.3, y + s * 0.3), (x, y + s),
                   (x - s * 0.3, y + s * 0.3), (x - s, y), (x - s * 0.3, y - s * 0.3)], fill=(255, 225, 120, int(230 * (1 - ph))))
    img.alpha_composite(Ly)
    ws = L["t"]
    t_glueck = ws[-1] - ws[0]
    t_klar = ws[3] - ws[0]

    def search(cd, w, h):
        cd.rounded_rectangle([30, 30, w - 30, 120], 45, fill=(255, 255, 255, 30))
        q = "glück finden"
        n = int(len(q) * eio((lt - 0.2) / 1.0))
        txt(cd, q[:n] + ("|" if int(t * 4) % 2 else ""), 90, 75, 42, (255, 255, 255, 255), "lm")
        cd.ellipse([w - 105, 50, w - 65, 90], outline=(255, 255, 255, 200), width=5)
        if lt > t_glueck - 0.1:
            k = eio((lt - t_glueck + 0.1) / 0.2)
            txt(cd, "1 Treffer", 70, 175, 34, (255, 255, 255, int(170 * k)), "lm")
            cd.rounded_rectangle([50, 215, w - 50, 315], 24, fill=(255, 215, 80, int(255 * k)))
            txt(cd, "Bongzimmer  ·  0 m entfernt", w / 2, 265, 40, (40, 20, 10, int(255 * k)))

    card(img, 540, 860, 900, 350, lt, search, 0.0, A["pulse"][i])

    def batt(cd, w, h):
        v = eio((lt - t_klar + 0.3) / 1.6)
        cd.rounded_rectangle([40, 50, 330, 160], 22, outline=(255, 255, 255, 230), width=8)
        cd.rounded_rectangle([330, 85, 352, 125], 6, fill=(255, 255, 255, 230))
        cd.rounded_rectangle([56, 66, 56 + 258 * v, 144], 12, fill=lerp((255, 80, 110), (80, 240, 150), v) + (255,))
        txt(cd, f"{int(100 * v)} %", 560, 82, 70)
        txt(cd, "wieder klar", 560, 148, 38, (255, 255, 255, 180))

    card(img, 540, 1420, 760, 210, lt, batt, max(0.2, t_klar - 0.5), A["pulse"][i])
    return img


def sc_calendar(lt, t, A, i, L):
    img = room_bg(t)
    # Fenster blinkt Tag/Nacht im Zeitraffer
    d = ImageDraw.Draw(img)
    day = 0.5 + 0.5 * math.sin(lt * 9)
    d.rounded_rectangle([708, 368, 992, 752], 10, fill=lerp((14, 12, 44), (130, 200, 255), day) + (255,))
    Ly = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    hx, hy = sitting(ImageDraw.Draw(Ly), 470, 1600, t, A, i, (120, 255, 140))
    haze_puffs(Ly, hx + 10, hy - 20, t, 8)
    img.alpha_composite(Ly)

    def cal(cd, w, h):
        days = 1 + int(46 * eio(lt / 2.2))
        cd.rounded_rectangle([0, 0, w, 90], 36, fill=(255, 70, 100, 255))
        cd.rectangle([0, 50, w, 90], fill=(255, 70, 100, 255))
        txt(cd, "IM BONGZIMMER", w / 2, 46, 40, (255, 255, 255, 255))
        txt(cd, f"TAG {days}", w / 2, 200, 120 + int(8 * A["pulse"][i]), (30, 20, 40, 255))
        txt(cd, "rausgegangen: 0x", w / 2, 300, 36, (90, 80, 110, 255))

    card(img, 540, 900, 640, 360, lt, cal, 0.0, A["pulse"][i], tint=(245, 242, 250))
    return img


def sc_final(lt, t, A, i, L):
    img = sky(t, (6, 8, 28), (46, 20, 90))
    stars(ImageDraw.Draw(img), t)
    house(img, t, A, i, col=hsv(t * 0.2, 0.7, 1.0), heavy=True)

    def pill(title, sub, tag, colr):
        def f(cd, w, h):
            cd.rounded_rectangle([20, 20, 100, 100], 18, fill=colr + (255,))
            txt(cd, title, 130, 42, 32, (255, 255, 255, 210), "lm")
            txt(cd, sub, 130, 82, 38, (255, 255, 255, 255), "lm")
            txt(cd, tag, w - 30, 60, 32, (255, 210, 90, 255), "rm")
        return f

    card(img, 540, 660, 920, 120, lt, pill("Crew", "kommst du raus?", "stumm", (70, 110, 255)), 0.1, A["pulse"][i])
    card(img, 540, 800, 920, 120, lt, pill("Mama", "3 verpasste Anrufe", "später", (255, 70, 100)), 0.9, A["pulse"][i])
    card(img, 540, 940, 920, 120, lt, pill("Flugmodus", "an", "bleibt an", (255, 170, 40)), 1.7, A["pulse"][i])
    return img


SCENES = [sc_chat_where, sc_status, sc_clock, sc_chat_what, sc_door, sc_search, sc_calendar, sc_final]


def echo(img, t, t0, word="BONGZIMMER"):
    """Echo-Effekt fuer den Nachhall am Zeilenende."""
    a = t - t0
    if a < 0 or a > 1.2:
        return
    d = ImageDraw.Draw(img)
    for k in range(4):
        kk = a - k * 0.12
        if kk < 0:
            continue
        al = int(255 * max(0, 1 - kk / 1.1) * (1 - k * 0.22))
        sz = int(130 + 60 * kk + k * 18)
        y = 1680 - k * 40
        d.text((W / 2, y), word, font=cfont(sz), fill=(120, 255, 140, al) if k == 0 else (0, 0, 0, 0), anchor="mm",
               stroke_width=5, stroke_fill=(120, 255, 140, al))


# ------------------------------------------------------------------ Frame
def endcard(te, A, i):
    img = sky(te, (10, 6, 30), (60, 16, 90))
    d = ImageDraw.Draw(img)
    for k in range(6):
        r = 100 + k * 110 + (te * 90) % 110
        d.ellipse([W / 2 - r, 820 - r, W / 2 + r, 820 + r], outline=(120, 255, 140, max(0, int(130 * (1 - (r - 100) / 660)))), width=4)
    k = eob(te / 0.4)
    d.text((W / 2, 700), "365", font=cfont(int(300 * k + 1)), fill=(120, 255, 140, 255), anchor="mm", stroke_width=10, stroke_fill=(20, 0, 30, 255))
    d.text((W / 2, 930), "BANGERS", font=cfont(int(170 * k + 1)), fill=(255, 255, 255, 255), anchor="mm", stroke_width=8, stroke_fill=(20, 0, 30, 255))
    k2 = eio((te - 0.6) / 0.4)
    if k2 > 0:
        x0, y0, w0 = 170, 1180, 740
        d.rounded_rectangle([x0 - 6, y0 - 6, x0 + w0 + 6, y0 + 116], 60, fill=(255, 60, 120, int(255 * k2)))
        d.rounded_rectangle([x0, y0, x0 + w0, y0 + 110], 56, fill=(255, 255, 255, int(255 * k2)))
        d.ellipse([x0 + 40, y0 + 32, x0 + 80, y0 + 72], outline=(40, 40, 50, int(255 * k2)), width=6)
        d.line([(x0 + 76, y0 + 70), (x0 + 92, y0 + 86)], fill=(40, 40, 50, int(255 * k2)), width=6)
        s = "365 bangers"
        n = int(len(s) * eio((te - 0.9) / 0.8))
        d.text((x0 + 120, y0 + 55), s[:n], font=font(52), fill=(30, 30, 40, int(255 * k2)), anchor="lm")
        d.text((W / 2, 1400), "1 SONG. JEDEN TAG.", font=font(60), fill=(255, 255, 255, int(230 * k2)), anchor="mm")
    img = bloom(img, 0.4)
    arr = np.asarray(img.convert("RGB"), np.float32) * VIG
    return Image.fromarray(arr.astype(np.uint8), "RGB")


def make_frame(i, A, LINES, MAIN):
    t = i / FPS
    if t >= MAIN:
        return endcard(t - MAIN, A, i)
    li = 0
    for k, L in enumerate(LINES):
        if t >= L["t"][0] - 0.12:
            li = k
    L = LINES[li]
    ls = L["t"][0] - 0.12
    lt = max(0.0, t - ls)
    img = SCENES[li](lt, t, A, i, L)
    particles(img, t, A, i)
    dens = 0.15 + 0.85 * (t / MAIN)
    sm = smoke_layer(t, A["high"][i])
    sm.putalpha(sm.split()[3].point(lambda v: int(v * dens * 0.45)))
    img.alpha_composite(sm)
    # Kamera: Punch beim Zeilenwechsel, Pump auf dem Beat, Shake auf dem Kick
    p = A["pulse"][i]
    z = 1.0 + 0.035 * p + 0.12 * max(0, 1 - lt / 0.25) ** 2
    rg = np.random.default_rng(i)
    sx, sy = (rg.random(2) - 0.5) * 30 * p ** 2
    rot = 1.2 * math.sin(t * 0.8) + (rg.random() - 0.5) * 2.5 * max(0, 1 - lt / 0.2)
    cw, ch = W / z, H / z
    img = img.rotate(rot, resample=Image.BILINEAR, center=(W / 2, H / 2))
    img = img.crop(((W - cw) / 2 + sx, (H - ch) / 2 + sy, (W + cw) / 2 + sx, (H + ch) / 2 + sy)).resize((W, H), Image.BILINEAR)
    speedlines(img, max(0, 1 - lt / 0.22))
    img = bloom(img, 0.4 + 0.45 * p)
    # Lyrics oben, Header ganz oben
    shade = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shade)
    for k in range(40):
        sd.rectangle([0, k * 16, W, k * 16 + 16], fill=(8, 0, 18, int(215 * (1 - (k / 40) ** 2))))
    img.alpha_composite(shade)
    draw_caption(img, L, t)
    if li in (3, 7):
        echo(img, t, L["end"] - 0.05)
    d = ImageDraw.Draw(img)
    d.text((50, 70), "365 BANGERS", font=font(36), fill=(255, 255, 255, 220), anchor="lm")
    d.text((W - 50, 70), "#001", font=font(36), fill=(120, 255, 140, 230), anchor="rm")
    if t < 2.6 or t > MAIN - 3.5:
        a_ = min(1, t / 0.3) if t < 2.6 else min(1, (t - (MAIN - 3.5)) / 0.3)
        if 2.2 < t < 2.6:
            a_ = (2.6 - t) / 0.4
        d.rounded_rectangle([170, 1770, 910, 1870], 50, fill=(0, 0, 0, int(180 * a_)))
        d.text((W / 2, 1803), "SXTN – BONG ZIMMER", font=font(46), fill=(255, 255, 255, int(255 * a_)), anchor="mm")
        d.text((W / 2, 1845), "SONG 1 / 365", font=font(28), fill=(120, 255, 140, int(255 * a_)), anchor="mm")
    # Flash + Glitch beim Wechsel
    if lt < 0.12:
        img.alpha_composite(Image.new("RGBA", (W, H), (255, 255, 255, int(170 * (1 - lt / 0.12)))))
    img = glitch(img, max(0, 1 - lt / 0.18) if li > 0 else 0)
    if p > 0.9:
        img = glitch(img, 0.25)
    arr = np.asarray(img.convert("RGB"), np.float32) * VIG
    return Image.fromarray(arr.astype(np.uint8), "RGB")


def main():
    a = sys.argv[1:]
    audio, folder, out = a[0], a[1], a[2]
    LINES = load_lines(folder)
    MAIN = LINES[-1]["end"] + 1.25
    TOTAL = MAIN + END
    A = R.analyse(audio, START, TOTAL)
    if "--test" in a:
        times = [float(x) for x in a[a.index("--test") + 1].split(",")]
        for k, tt in enumerate(times):
            make_frame(int(tt * FPS), A, LINES, MAIN).save(f"{out}_t{k}.png")
        print("MAIN", MAIN, "TOTAL", TOTAL)
        return
    cmd = ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
           "-i", "-", "-ss", str(START), "-t", str(TOTAL), "-i", audio,
           "-af", f"afade=t=out:st={TOTAL - 0.8}:d=0.8",
           "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p",
           "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out]
    pr = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    n = int(TOTAL * FPS)
    for i in range(n):
        pr.stdin.write(make_frame(i, A, LINES, MAIN).tobytes())
        if i % 100 == 0:
            print(i, "/", n, flush=True)
    pr.stdin.close()
    pr.wait()


if __name__ == "__main__":
    main()
