#!/usr/bin/env python3
"""365 BANGERS - Song 1: Bong Zimmer. Szenen passend zum Thema des Songs (per Code).

Thema: jemand verkriecht sich den ganzen Tag in seinem verqualmten Chill-Zimmer; man weiss,
wo man ihn findet; drinnen ist alles gut; schwer, wieder rauszukommen.
Szenen wechseln auf die Zeilengrenzen. Kein Songtext im Bild: nur Handy-Karten und
Ueberschriften in eigenen Worten.

Aufruf: python3 render2.py <audio.mp3> <ausgabe.mp4> [--test N]
"""
import math, os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import render as R
from render import W, H, FPS, hsv, lerp, font, bloom, VIG, smoke_layer

START = 93.3            # Sekunde im Song
MAIN = 29.7             # Laenge der Szenen
END = 2.8               # Endkarte
TOTAL = MAIN + END
# Szenen: (Beginn, Ende, Name, Ueberschrift) - Grenzen = Zeilenwechsel im Song (relativ zu START)
SCENES = [
    (0.0, 4.6, "s1", "GESUCHT"),
    (4.6, 8.0, "s2", "ZUHAUSE"),
    (8.0, 11.3, "s3a", "RUND UM DIE UHR"),
    (11.3, 15.6, "s3b", "CHILL-MODUS"),
    (15.6, 19.6, "s4a", "NICHT STOEREN"),
    (19.6, 23.3, "s4b", "EINBAHNSTRASSE"),
    (23.3, MAIN, "s5", "ER BLEIBT"),
]
CAPTION = {"GESUCHT": "GESUCHT", "ZUHAUSE": "ZUHAUSE", "RUND UM DIE UHR": "RUND UM DIE UHR",
           "CHILL-MODUS": "CHILL-MODUS", "NICHT STOEREN": "NICHT STÖREN", "EINBAHNSTRASSE": "EINBAHNSTRASSE",
           "ER BLEIBT": "ER BLEIBT"}


# ------------------------------------------------------------------ Helfer
def eob(x):
    x = max(0.0, min(1.0, x))
    c1 = 1.70158
    c3 = c1 + 1
    return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2


def eio(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3 - 2 * x)


def txt(d, s, cx, cy, size, fill=(255, 255, 255, 255), anchor="mm"):
    d.text((cx, cy), s, font=font(size), fill=fill, anchor=anchor)


def glow(layer, cx, cy, r, col, a=70, steps=14):
    d = ImageDraw.Draw(layer)
    for k in range(steps):
        rr = r * (1 - k / steps)
        d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=col + (int(a * (k + 1) / steps / 2.2),))


def card(img, cx, cy, w, h, lt, fn, t0=0.0, pulse=0.0, tint=(22, 24, 40)):
    """Handy-Karte, springt mit Ueberschwingen ein, pulsiert leicht auf dem Beat."""
    k = eob((lt - t0) / 0.45)
    if lt < t0 or k <= 0.01:
        return
    c = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    cd = ImageDraw.Draw(c)
    cd.rounded_rectangle([0, 0, w - 1, h - 1], 36, fill=tint + (238,), outline=(255, 255, 255, 60), width=3)
    fn(cd, w, h)
    s = k * (1 + 0.025 * pulse)
    c = c.resize((max(2, int(w * s)), max(2, int(h * s))), Image.BICUBIC)
    sh = Image.new("RGBA", c.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle([0, 0, c.size[0] - 1, c.size[1] - 1], 36, fill=(0, 0, 0, 120))
    sh = sh.filter(ImageFilter.GaussianBlur(14))
    img.alpha_composite(sh, (int(cx - c.size[0] / 2 + 8), int(cy - c.size[1] / 2 + 16)))
    img.alpha_composite(c, (int(cx - c.size[0] / 2), int(cy - c.size[1] / 2)))


def sky(t, top, bot):
    ys = np.linspace(0, 1, H)[:, None, None]
    arr = (np.array(top, np.float32) * (1 - ys) + np.array(bot, np.float32) * ys) * np.ones((1, W, 1), np.float32)
    return Image.fromarray(arr.astype(np.uint8), "RGB").convert("RGBA")


def stars(d, t):
    r = np.random.default_rng(11)
    for _ in range(70):
        x, y = r.integers(0, W), r.integers(40, 900)
        tw = 0.5 + 0.5 * math.sin(t * 2 + x)
        d.ellipse([x - 2, y - 2, x + 2, y + 2], fill=(255, 255, 255, int(80 + 150 * tw)))


# ------------------------------------------------------------------ Figur
def sitting(d, x, y, t, A, i, col=(255, 120, 220)):
    """Figur auf dem Sitzsack, lehnt zurueck. Kopf nickt auf den Bass."""
    bob = 10 * A["pulse"][i]
    d.ellipse([x - 300, y - 60, x + 300, y + 130], fill=(70, 30, 110, 255), outline=col + (255,), width=5)
    dark = (12, 8, 26, 255)
    # Beine
    d.polygon([(x - 80, y - 20), (x - 360, y - 40), (x - 380, y + 20), (x - 90, y + 40)], fill=dark, outline=col + (255,))
    d.rounded_rectangle([x - 440, y - 60, x - 350, y + 30], 20, fill=(235, 235, 245, 255))  # Schuh
    # Torso
    d.polygon([(x - 90, y - 30), (x + 70, y - 10), (x + 150, y - 250), (x + 20, y - 285)], fill=dark, outline=col + (255,))
    # Arm mit Handy
    d.line([(x + 70, y - 225), (x - 20, y - 150), (x - 120, y - 190)], fill=dark, width=44)
    d.line([(x + 70, y - 225), (x - 20, y - 150), (x - 120, y - 190)], fill=col + (255,), width=4)
    d.rounded_rectangle([x - 150, y - 250, x - 90, y - 170], 8, fill=(120, 230, 255, 255))
    # Kopf + Kapuze
    hx, hy = x + 105, y - 340 + bob
    d.ellipse([hx - 60, hy - 60, hx + 60, hy + 60], fill=dark, outline=col + (255,), width=5)
    d.pieslice([hx - 72, hy - 72, hx + 72, hy + 72], 180, 360, fill=dark, outline=col + (255,), width=5)
    d.ellipse([hx - 38, hy - 8, hx - 18, hy + 12], fill=(255, 255, 255, 255))  # Auge
    return hx, hy


def haze_puffs(layer, x, y, t, n=7, col=(210, 190, 255)):
    d = ImageDraw.Draw(layer)
    for k in range(n):
        ph = (t * 0.5 + k / n) % 1.0
        px = x + 40 * math.sin(ph * 6 + k) + ph * 60
        py = y - ph * 420
        r = 28 + ph * 90
        d.ellipse([px - r, py - r, px + r, py + r], fill=col + (int(110 * (1 - ph)),))


# ------------------------------------------------------------------ Szenen
def room_bg(t, warm=0.0):
    img = sky(t, (26, 12, 52), (70, 28, 96))
    d = ImageDraw.Draw(img)
    d.rectangle([0, 1300, W, H], fill=(24, 10, 40, 255))
    d.line([(0, 1300), (W, 1300)], fill=(160, 90, 220, 255), width=4)
    # Fenster mit Nachthimmel
    d.rounded_rectangle([700, 360, 1000, 760], 14, fill=(14, 12, 44, 255), outline=(170, 120, 230, 255), width=8)
    d.line([(850, 360), (850, 760)], fill=(170, 120, 230, 255), width=6)
    d.line([(700, 560), (1000, 560)], fill=(170, 120, 230, 255), width=6)
    d.ellipse([890, 420, 960, 490], fill=(250, 245, 220, 255))
    # Poster
    for k, c in enumerate([(255, 90, 200), (90, 220, 255), (255, 210, 90)]):
        d.rectangle([90 + k * 190, 420, 90 + k * 190 + 150, 640], fill=c + (255,))
        d.rectangle([90 + k * 190 + 20, 450, 90 + k * 190 + 130, 520], fill=(20, 10, 40, 255))
    # Stehlampe
    d.line([(160, 1300), (160, 820)], fill=(30, 20, 50, 255), width=10)
    d.polygon([(90, 830), (230, 830), (200, 740), (120, 740)], fill=(255, 200, 110, 255))
    return img


def s1(lt, t, A, i):
    img = sky(t, (6, 8, 28), (34, 22, 78))
    d = ImageDraw.Draw(img)
    stars(d, t)
    d.ellipse([780, 250, 900, 370], fill=(250, 244, 220, 255))
    L = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ld = ImageDraw.Draw(L)
    ld.rectangle([0, 1640, W, H], fill=(10, 6, 22, 255))
    ld.rectangle([180, 1060, 900, 1660], fill=(18, 12, 38, 255))
    ld.polygon([(130, 1070), (540, 800), (950, 1070)], fill=(26, 16, 52, 255))
    for (a, b) in [(230, 1100), (700, 1100), (230, 1380), (700, 1380)]:
        ld.rectangle([a, b, a + 170, b + 170], fill=(24, 30, 66, 255))
    # leuchtendes Fenster = sein Zimmer
    gl = 0.75 + 0.25 * math.sin(t * 3) + 0.4 * A["pulse"][i]
    glow(L, 540, 1250, 330, (255, 190, 90), a=int(90 * gl))
    ld.rectangle([430, 1180, 650, 1380], fill=(255, 205, 120, 255), outline=(60, 30, 20, 255), width=6)
    ld.line([(540, 1180), (540, 1380)], fill=(60, 30, 20, 255), width=6)
    ld.line([(430, 1280), (650, 1280)], fill=(60, 30, 20, 255), width=6)
    ld.rectangle([460, 1480, 620, 1660], fill=(40, 22, 60, 255))
    haze_puffs(L, 560, 1170, t, 6)
    img.alpha_composite(L)

    def chat(cd, w, h):
        txt(cd, "Crew-Chat", w / 2, 50, 40, (255, 255, 255, 255))
        cd.line([(30, 90), (w - 30, 90)], fill=(255, 255, 255, 40), width=2)
        if lt > 0.5:
            cd.rounded_rectangle([30, 120, 400, 210], 40, fill=(60, 64, 90, 255))
            txt(cd, "wo steckt er?", 215, 165, 38)
        if lt > 1.3:
            cd.rounded_rectangle([w - 260, 240, w - 30, 330], 40, fill=(70, 110, 255, 255))
            for k in range(3):
                yy = 285 - 10 * max(0, math.sin(t * 9 - k * 0.9))
                cd.ellipse([w - 205 + k * 52, yy - 9, w - 187 + k * 52, yy + 9], fill=(255, 255, 255, 255))
        if lt > 2.2:
            cd.rounded_rectangle([30, 350, w - 140, 430], 40, fill=(60, 64, 90, 255))
            txt(cd, "...ach klar. kennen wir", (w - 110) / 2 + 15, 390, 34)

    card(img, 540, 470, 900, 470, lt, chat, 0.15, A["pulse"][i])
    # Standort-Pin auf dem Fenster
    if lt > 2.6:
        k = eob((lt - 2.6) / 0.4)
        py = 1060 - 22 * math.sin(t * 6)
        ld2 = ImageDraw.Draw(img)
        for q in range(3):
            r = ((t * 1.3 + q / 3) % 1.0) * 170
            ld2.ellipse([540 - r, 1250 - r, 540 + r, 1250 + r], outline=(255, 90, 160, int(200 * (1 - r / 170))), width=5)
        ld2.polygon([(540, py + 70 * k), (500, py), (580, py)], fill=(255, 70, 140, 255))
        ld2.ellipse([500, py - 40, 580, py + 40], fill=(255, 70, 140, 255))
        ld2.ellipse([528, py - 12, 552, py + 12], fill=(255, 255, 255, 255))
        ld2.rounded_rectangle([330, 920, 750, 985], 30, fill=(255, 255, 255, 240))
        txt(ld2, "Standort: Zimmer", 540, 953, 34, (30, 10, 50, 255))
    return img


def s2(lt, t, A, i):
    img = room_bg(t)
    L = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    glow(L, 160, 780, 520, (255, 190, 90), a=70)
    d = ImageDraw.Draw(L)
    hx, hy = sitting(d, 560, 1480, t, A, i)
    haze_puffs(L, hx + 10, hy - 20, t, 6)
    img.alpha_composite(L)

    def mood(cd, w, h):
        txt(cd, "Stimmung", w / 2, 52, 40, (255, 255, 255, 190))
        v = eio(lt / 1.6)
        cx, cy, r = 190, 230, 105
        cd.arc([cx - r, cy - r, cx + r, cy + r], -90, -90 + 360 * v, fill=(80, 240, 150, 255), width=22)
        cd.arc([cx - r, cy - r, cx + r, cy + r], -90 + 360 * v, 270, fill=(255, 255, 255, 40), width=22)
        txt(cd, f"{int(10 * v)}/10", cx, cy, 58)
        txt(cd, "alles gut", 560, 200, 62, (80, 240, 150, 255))
        txt(cd, "hier drin", 560, 265, 42, (255, 255, 255, 170))

    card(img, 540, 560, 900, 380, lt, mood, 0.1, A["pulse"][i])
    return img


def s3a(lt, t, A, i):
    p = eio(lt / 3.0)
    day = 0.5 + 0.5 * math.cos(p * math.pi * 4)         # zweimal Tag -> Nacht
    img = sky(t, lerp((10, 8, 34), (80, 170, 255), day), lerp((40, 16, 80), (255, 190, 150), day))
    L = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(L)
    cx, cy, r = 540, 760, 330
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(20, 14, 40, 245), outline=(255, 255, 255, 230), width=10)
    for k in range(12):
        a = k * math.pi / 6
        d.line([(cx + math.sin(a) * (r - 40), cy - math.cos(a) * (r - 40)), (cx + math.sin(a) * (r - 8), cy - math.cos(a) * (r - 8))],
               fill=(255, 255, 255, 255), width=8)
    a = p * 4 * math.pi
    d.line([(cx, cy), (cx + math.sin(a) * (r - 70), cy - math.cos(a) * (r - 70))], fill=(255, 90, 160, 255), width=16)
    a2 = a / 12
    d.line([(cx, cy), (cx + math.sin(a2) * (r - 160), cy - math.cos(a2) * (r - 160))], fill=(255, 255, 255, 255), width=20)
    d.ellipse([cx - 20, cy - 20, cx + 20, cy + 20], fill=(255, 255, 255, 255))
    # Sonne/Mond am Rand
    sx, sy = cx + math.sin(a) * (r + 80), cy - math.cos(a) * (r + 80)
    col = (255, 220, 110) if day > 0.5 else (240, 240, 255)
    d.ellipse([sx - 38, sy - 38, sx + 38, sy + 38], fill=col + (255,))
    img.alpha_composite(L)

    def screen(cd, w, h):
        txt(cd, "Bildschirmzeit", w / 2, 50, 40, (255, 255, 255, 190))
        mins = int(872 * eio(lt / 3.0))
        txt(cd, f"{mins // 60} Std {mins % 60:02d} Min", w / 2, 150, 86, (255, 210, 90, 255))
        cd.rounded_rectangle([50, 235, w - 50, 265], 15, fill=(255, 255, 255, 40))
        cd.rounded_rectangle([50, 235, 50 + (w - 100) * eio(lt / 3.0), 265], 15, fill=(255, 210, 90, 255))
        txt(cd, "davon im Zimmer: fast alles", w / 2, 315, 34, (255, 255, 255, 170))

    card(img, 540, 1360, 900, 370, lt, screen, 0.15, A["pulse"][i])
    return img


def s3b(lt, t, A, i):
    img = room_bg(t)
    L = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    col = hsv(0.85 + 0.1 * math.sin(t), 0.8, 1.0)
    glow(L, 540, 1100, 700, col, a=int(40 + 50 * A["pulse"][i]))
    d = ImageDraw.Draw(L)
    hx, hy = sitting(d, 470, 1500, t, A, i, col)
    # Box rechts, Membran pumpt mit dem Bass
    d.rounded_rectangle([780, 1180, 1030, 1580], 24, fill=(18, 10, 34, 255), outline=col + (255,), width=5)
    rr = 60 + 22 * A["pulse"][i]
    d.ellipse([905 - rr, 1400 - rr, 905 + rr, 1400 + rr], fill=(40, 22, 70, 255), outline=col + (255,), width=6)
    d.ellipse([890, 1285, 920, 1315], fill=(60, 30, 100, 255))
    # Schallringe
    for q in range(3):
        r = ((t * 1.1 + q / 3) % 1.0) * 220
        d.arc([905 - r - 120, 1400 - r - 120, 905 + r + 120, 1400 + r + 120], 160, 200, fill=col + (int(220 * (1 - r / 220)),), width=6)
    haze_puffs(L, hx + 10, hy - 20, t, 8)
    img.alpha_composite(L)

    def act(cd, w, h):
        txt(cd, "Aktivität", w / 2, 50, 40, (255, 255, 255, 190))
        txt(cd, "Chillen", 250, 170, 80, (120, 230, 255, 255))
        for b in range(10):
            hh = 20 + 80 * max(0, A["bands"][i, b * 3]) * (0.6 + 0.4 * math.sin(t * 6 + b))
            x = 520 + b * 36
            cd.rounded_rectangle([x, 230 - hh, x + 22, 230], 8, fill=(120, 230, 255, 255))

    card(img, 540, 540, 900, 300, lt, act, 0.05, A["pulse"][i])
    return img


def s4a(lt, t, A, i):
    img = sky(t, (14, 8, 30), (36, 20, 60))
    L = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(L)
    cx, top, dw, dh = 540, 640, 480, 900
    opn = eio((lt - 1.2) / 1.2) * 0.75           # Tuer geht auf
    # Lichtkegel hinter der Tuer
    if opn > 0.01:
        glow(L, cx, top + dh / 2 + 100, 520, (255, 170, 230), a=int(110 * opn))
        d.rectangle([cx - dw / 2, top, cx + dw / 2, top + dh], fill=(210, 110, 230, 255))
        haze_puffs(L, cx, top + dh - 60, t * 1.4, 9)
    d.rectangle([cx - dw / 2 - 26, top - 26, cx + dw / 2 + 26, top + dh + 40], outline=(230, 230, 240, 255), width=14)
    w = dw * math.cos(opn * 1.2)
    d.polygon([(cx - dw / 2, top), (cx - dw / 2 + w, top + 40 * opn), (cx - dw / 2 + w, top + dh - 40 * opn), (cx - dw / 2, top + dh)],
              fill=(70, 40, 100, 255), outline=(255, 130, 210, 255))
    kx = cx - dw / 2 + w - 40
    d.ellipse([kx - 18, top + dh / 2 - 18, kx + 18, top + dh / 2 + 18], fill=(255, 210, 90, 255))
    img.alpha_composite(L)

    def focus(cd, w, h):
        txt(cd, "Fokus", 170, 55, 38, (255, 255, 255, 190))
        txt(cd, "Nicht stören", 330, 160, 70)
        on = eio((lt - 0.8) / 0.4)
        cd.rounded_rectangle([w - 260, 110, w - 60, 210], 50, fill=lerp((90, 90, 110), (110, 90, 255), on) + (255,))
        kx2 = w - 210 + 100 * on
        cd.ellipse([kx2 - 38, 123, kx2 + 38, 199], fill=(255, 255, 255, 255))

    card(img, 540, 1500, 900, 250, lt, focus, 0.1, A["pulse"][i])
    return img


def s4b(lt, t, A, i):
    img = sky(t, (14, 8, 30), (36, 20, 60))
    L = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(L)
    cx, top, dw, dh = 540, 640, 480, 900
    shut = eio(lt / 0.35)
    opn = 0.75 * (1 - shut)
    if opn > 0.01:
        glow(L, cx, top + dh / 2 + 100, 520, (255, 170, 230), a=int(110 * opn))
        d.rectangle([cx - dw / 2, top, cx + dw / 2, top + dh], fill=(210, 110, 230, 255))
    d.rectangle([cx - dw / 2 - 26, top - 26, cx + dw / 2 + 26, top + dh + 40], outline=(230, 230, 240, 255), width=14)
    w = dw * math.cos(opn * 1.2)
    d.polygon([(cx - dw / 2, top), (cx - dw / 2 + w, top + 40 * opn), (cx - dw / 2 + w, top + dh - 40 * opn), (cx - dw / 2, top + dh)],
              fill=(70, 40, 100, 255), outline=(255, 130, 210, 255))
    d.ellipse([cx + dw / 2 - 58, top + dh / 2 - 18, cx + dw / 2 - 22, top + dh / 2 + 18], fill=(255, 210, 90, 255))
    if lt > 0.3:   # Riegel schiebt zu
        k = eio((lt - 0.3) / 0.3)
        d.rounded_rectangle([cx - 120, top + dh / 2 - 90, cx - 120 + 240 * k, top + dh / 2 - 60], 14, fill=(255, 80, 110, 255))
    img.alpha_composite(L)

    def lock(cd, w, h):
        cd.rounded_rectangle([60, 70, 150, 150], 14, fill=(255, 210, 90, 255))
        cd.arc([70, 20, 140, 100], 180, 360, fill=(255, 210, 90, 255), width=14)
        txt(cd, "Tür verriegelt", 520, 100, 58)
        cd.ellipse([w - 150, 190, w - 80, 260], fill=(255, 70, 100, 255))
        txt(cd, "x", w - 115, 222, 54, (255, 255, 255, 255))
        txt(cd, "Ausgang nicht gefunden", 380, 225, 40, (255, 255, 255, 190))

    card(img, 540, 1560, 920, 300, lt, lock, 0.5, A["pulse"][i])
    if lt < 0.45 and lt > 0.3:   # Schlag
        img.alpha_composite(Image.new("RGBA", (W, H), (255, 255, 255, 90)))
    return img


def s5(lt, t, A, i):
    img = sky(t, (6, 8, 28), (46, 20, 90))
    d = ImageDraw.Draw(img)
    stars(d, t)
    L = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ld = ImageDraw.Draw(L)
    ld.rectangle([0, 1640, W, H], fill=(10, 6, 22, 255))
    ld.rectangle([180, 1060, 900, 1660], fill=(18, 12, 38, 255))
    ld.polygon([(130, 1070), (540, 800), (950, 1070)], fill=(26, 16, 52, 255))
    col = hsv(t * 0.15, 0.7, 1.0)
    glow(L, 540, 1250, 460, col, a=int(90 + 90 * A["pulse"][i]))
    ld.rectangle([430, 1180, 650, 1380], fill=lerp(col, (255, 255, 255), 0.4) + (255,), outline=(40, 20, 50, 255), width=6)
    ld.line([(540, 1180), (540, 1380)], fill=(40, 20, 50, 255), width=6)
    ld.line([(430, 1280), (650, 1280)], fill=(40, 20, 50, 255), width=6)
    ld.rectangle([460, 1480, 620, 1660], fill=(40, 22, 60, 255))
    haze_puffs(L, 540, 1190, t * 1.6, 12, (220, 200, 255))
    # Musiknoten steigen aus dem Fenster
    for k in range(6):
        ph = (t * 0.4 + k / 6) % 1.0
        nx = 540 + 150 * math.sin(ph * 5 + k * 2)
        ny = 1180 - ph * 700
        a = int(255 * (1 - ph))
        ld.ellipse([nx - 20, ny - 14, nx + 20, ny + 14], fill=col + (a,))
        ld.line([(nx + 18, ny), (nx + 18, ny - 70)], fill=col + (a,), width=6)
    img.alpha_composite(L)
    # Benachrichtigungen werden ignoriert
    def pill1(cd, w, h):
        cd.rounded_rectangle([20, 20, 100, 100], 18, fill=(70, 110, 255, 255))
        txt(cd, "Crew-Chat", 330, 40, 34, (255, 255, 255, 220), "lm")
        txt(cd, "wo bist du??", 330, 80, 40, (255, 255, 255, 255), "lm")
        txt(cd, "stumm", w - 110, 60, 34, (255, 210, 90, 255))

    def pill2(cd, w, h):
        cd.rounded_rectangle([20, 20, 100, 100], 18, fill=(255, 70, 100, 255))
        txt(cd, "Verpasster Anruf", 330, 40, 34, (255, 255, 255, 220), "lm")
        txt(cd, "5 Anrufe", 330, 80, 40, (255, 255, 255, 255), "lm")
        txt(cd, "abgelehnt", w - 120, 60, 34, (255, 210, 90, 255))

    card(img, 540, 380, 920, 120, lt, pill1, 0.3, A["pulse"][i])
    card(img, 540, 530, 920, 120, lt, pill2, 1.4, A["pulse"][i])
    return img


SCENE_FN = {"s1": s1, "s2": s2, "s3a": s3a, "s3b": s3b, "s4a": s4a, "s4b": s4b, "s5": s5}


# ------------------------------------------------------------------ Frame
def frame(i, A):
    t = i / FPS
    if t >= MAIN:
        return R.endcard(i, t - MAIN, A)
    for (a, b, name, cap) in SCENES:
        if a <= t < b:
            break
    lt = t - a
    img = SCENE_FN[name](lt, t, A, i)
    # Nebel nimmt ueber das Video zu
    dens = 0.15 + 0.85 * (t / MAIN)
    sm = smoke_layer(t, A["high"][i])
    al = sm.split()[3].point(lambda v: int(v * dens * 0.5))
    sm.putalpha(al)
    img.alpha_composite(sm)
    # Beat-Zoom + Szenenwechsel-Schwung
    z = 1.0 + 0.03 * A["pulse"][i] + 0.07 * max(0, 1 - lt / 0.3) ** 2
    if z > 1.001:
        cw, ch = W / z, H / z
        img = img.crop(((W - cw) / 2, (H - ch) / 2, (W + cw) / 2, (H + ch) / 2)).resize((W, H), Image.BILINEAR)
    img = bloom(img, 0.45 + 0.4 * A["pulse"][i])
    d = ImageDraw.Draw(img)
    # Ueberschrift (eigene Worte), springt zur Szene ein
    k = eob(lt / 0.3)
    big = font(int(104 * (0.6 + 0.4 * k)))
    capt = CAPTION[cap]
    sz = 104
    while d.textlength(capt, font=font(sz)) > W - 100:
        sz -= 4
    f = font(int(sz * (0.6 + 0.4 * k)))
    d.text((W / 2 + 5, 195 + 7), capt, font=f, fill=(0, 0, 0, 170), anchor="mm")
    d.text((W / 2, 195), capt, font=f, fill=(255, 255, 255, 255), anchor="mm", stroke_width=7, stroke_fill=(40, 0, 70, 255))
    # Kopfzeile + Song-Titel
    d.text((50, 60), R.CHANNEL, font=font(40), fill=(255, 255, 255, 230), anchor="lm")
    d.text((W - 50, 60), R.NUM, font=font(40), fill=(255, 255, 255, 170), anchor="rm")
    if lt >= 0 and (t < 3.2 or t > MAIN - 4.0):
        a_ = min(1.0, t / 0.4) if t < 3.2 else min(1.0, (t - (MAIN - 4.0)) / 0.4)
        if t > 2.7 and t < 3.2:
            a_ = (3.2 - t) / 0.5
        d.rounded_rectangle([140, 1735, 940, 1850], 56, fill=(0, 0, 0, int(170 * a_)))
        d.text((W / 2, 1770), "BONG ZIMMER", font=font(60), fill=(255, 255, 255, int(255 * a_)), anchor="mm")
        d.text((W / 2, 1823), "SXTN", font=font(38), fill=hsv(0.5, 0.5, 1.0) + (int(255 * a_),), anchor="mm")
    arr = np.asarray(img.convert("RGB"), np.float32) * VIG
    return Image.fromarray(arr.astype(np.uint8), "RGB")


def main():
    a = sys.argv[1:]
    audio, out = a[0], a[1]
    A = R.analyse(audio, START, TOTAL)
    n = A["n"]
    if "--test" in a:
        times = [float(x) for x in a[a.index("--test") + 1].split(",")]
        for k, tt in enumerate(times):
            frame(int(tt * FPS), A).save(f"{out}_t{k}.png")
        return
    cmd = ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
           "-i", "-", "-ss", str(START), "-t", str(TOTAL), "-i", audio,
           "-af", f"afade=t=out:st={TOTAL - 0.7}:d=0.7",
           "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p",
           "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out]
    pr = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for i in range(n):
        pr.stdin.write(frame(i, A).tobytes())
        if i % 100 == 0:
            print(i, "/", n, flush=True)
    pr.stdin.close()
    pr.wait()


if __name__ == "__main__":
    main()
