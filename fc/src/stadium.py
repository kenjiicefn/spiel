# -*- coding: utf-8 -*-
"""Stadion-Welt mit Kamera: ein grosses Bild (Tribuene, Ultra-Block, Sprecherbank, Vereinsheim, Spielfeld),
durch das die Kamera schwenkt/zoomt. Figuren stehen mit festen Weltkoordinaten."""
import math, random
from PIL import Image, ImageDraw
from gfx import *
import fcart
from fcart import LILA, LILA_D, GOLDJ, GRASS, GRASS_D, DIRT, DIRT_D
import fcov

WW, WH = 3200, 3100
VW, VH = 1080, 1920
ULTRAS = 20                      # so viele der Fans stehen im Ultra-Block
_world = None
_cache = {}


# ----------------------------------------------------------------- Welt
def _gradient(d, y0, y1, ca, cb):
    for y in range(y0, y1):
        k = (y - y0) / max(1, y1 - y0 - 1)
        d.line([(0, y), (WW, y)], fill=tuple(int(ca[i] + (cb[i] - ca[i]) * k) for i in range(3)))


def _terrace(d, x0, x1, ytop, ybot, n, cols):
    h = (ybot - ytop) / n
    for i in range(n):
        y0, y1 = ytop + i * h, ytop + (i + 1) * h
        d.rectangle([x0, y0, x1, y1], fill=cols[i % 2], outline=OUT, width=6)


def _mast(d, x, ytop, ybot):
    d.rectangle([x - 12, ytop, x + 12, ybot], fill=(70, 60, 100), outline=OUT, width=6)
    d.rounded_rectangle([x - 90, ytop - 70, x + 90, ytop + 10], 10, fill=(60, 52, 90), outline=OUT, width=7)
    for i in range(5):
        d.ellipse([x - 76 + i * 34, ytop - 52, x - 52 + i * 34, ytop - 28], fill=(255, 245, 190))


def _hut():
    c = Cv(620, 460)
    c.poly([(20, 130), (310, 30), (600, 130), (600, 440), (20, 440)], (178, 186, 198, 255), ow=9)
    for x in range(50, 600, 36):
        c.line([(x, 140), (x, 436)], 5, (146, 156, 172, 255), cap=False)
    c.poly([(0, 140), (310, 20), (620, 140), (600, 160), (310, 60), (20, 160)], (200, 70, 70, 255), ow=9)
    c.rect(60, 250, 200, 440, (120, 82, 54, 255), ow=8)
    c.ell(176, 350, 8, 8, GOLDJ, ow=3)
    c.rect(280, 250, 520, 350, (150, 210, 245, 255), ow=8)
    c.line([(400, 250), (400, 350)], 6, OUT, cap=False)
    c.rect(150, 160, 470, 226, WHITE + (255,), r=10, ow=7)
    c.text((310, 194), "VEREINSHEIM", 44, OUT, f="blk")
    c.line([(570, 100), (570, 10)], 8, OUT)
    c.poly([(570, 10), (610, 24), (570, 42)], GOLDJ, ow=4)
    return c.out()


def _bench(w=560, lehne=True):
    c = Cv(w, 200)
    c.rect(20, 90, w - 20, 118, (150, 100, 60, 255), r=8, ow=7)
    c.rect(50, 118, 80, 190, (110, 70, 40, 255), r=6, ow=6)
    c.rect(w - 80, 118, w - 50, 190, (110, 70, 40, 255), r=6, ow=6)
    if lehne:
        c.rect(20, 50, w - 20, 72, (150, 100, 60, 255), r=8, ow=7)
    return c.out()


def _label(txt, w=380, col=WHITE):
    c = Cv(w, 80)
    c.rect(10, 10, w - 10, 70, col + (255,), r=22, ow=7)
    c.text((w / 2, 40), txt, 32, OUT, f="blk")
    return c.out()


def _paste(img, sp, x, y_bottom):
    img.paste(sp, (int(x - sp.width / 2), int(y_bottom - sp.height)), sp)


def build_world():
    global _world
    if _world is not None:
        return _world
    img = Image.new("RGB", (WW, WH))
    d = ImageDraw.Draw(img)
    _gradient(d, 0, 1500, (30, 20, 82), (255, 150, 100))
    d.ellipse([360, 560, 640, 840], fill=(255, 232, 160))
    rnd = random.Random(5)
    for i in range(34):
        x = -30 + i * (WW + 60) / 33
        d.ellipse([x - 120, 1130 + rnd.randint(-10, 40), x + 120, 1380], fill=(46, 36, 100))
    d.rectangle([0, 1250, WW, 1400], fill=(46, 36, 100))
    _mast(d, 1000, 560, 1900)
    _mast(d, 2330, 560, 1900)
    # Haupttribuene
    d.polygon([(960, 1400), (2300, 1400), (2380, 1950), (900, 1950)], fill=(118, 84, 58), outline=OUT)
    _terrace(d, 940, 2340, 1380, 1950, 5, [(128, 92, 64), (112, 80, 54)])
    # Ultra-Block: eigener, abgegrenzter Block mit Zaun
    d.rectangle([70, 1330, 905, 1960], fill=(40, 30, 60), outline=OUT, width=8)
    _terrace(d, 90, 885, 1350, 1950, 4, [(70, 54, 100), (52, 40, 82)])
    for x in range(90, 900, 40):
        d.rectangle([x, 1880, x + 8, 1970], fill=(190, 190, 205), outline=OUT, width=2)
    d.rectangle([70, 1878, 905, 1892], fill=(220, 220, 235), outline=OUT, width=4)
    d.rectangle([915, 1340, 935, 1960], fill=(190, 190, 205), outline=OUT, width=5)       # Trennzaun
    # Zaun vorn
    d.rectangle([0, 1960, WW, 1982], fill=(170, 118, 70), outline=OUT, width=7)
    for x in range(20, WW, 120):
        d.rectangle([x, 1960, x + 26, 2060], fill=(150, 100, 60), outline=OUT, width=7)
    d.rectangle([0, 2020, WW, 2040], fill=(170, 118, 70), outline=OUT, width=6)
    # Acker
    d.rectangle([0, 2060, WW, WH], fill=GRASS)
    d.polygon([(60, 2090), (WW - 60, 2090), (WW + 500, WH), (-500, WH)], fill=DIRT, outline=OUT)
    for i in range(-14, 22, 2):
        d.polygon([(1600 + i * 120, 2090), (1600 + (i + 1) * 120, 2090), (1600 + (i + 1) * 260, WH), (1600 + i * 260, WH)], fill=DIRT_D)
    rnd = random.Random(4)
    for _ in range(120):
        y = rnd.randint(2120, WH - 10)
        r = 8 + 26 * (y - 2090) / (WH - 2090)
        x = rnd.randint(0, WW)
        d.ellipse([x - r * 1.4, y - r, x + r * 1.4, y + r], fill=(170, 124, 82))
    # Linien
    d.line([(0, 2700), (WW, 2700)], fill=(250, 250, 252), width=12)
    d.ellipse([1600 - 420, 2700 - 130, 1600 + 420, 2700 + 130], outline=(250, 250, 252), width=12)
    d.rectangle([40, 2130, 760, 2420], outline=(250, 250, 252), width=10)
    d.ellipse([700, 2900, 960, 2960], fill=(110, 150, 200))
    d.ellipse([2400, 2840, 2600, 2890], fill=(110, 150, 200))
    img = img.convert("RGBA")
    _paste(img, _hut(), 2740, 2000)
    banner = fcov.card_banner(dict(l1="FCG", l2="ULTRAS"))
    bw = int(banner.width * 0.86)
    banner = banner.resize((bw, int(banner.height * 0.86)), Image.LANCZOS)
    img.paste(banner, (int(480 - bw / 2), 1500), banner)
    dd = ImageDraw.Draw(img)
    for fx, col in ((130, GOLDJ), (300, LILA), (660, GOLDJ), (830, LILA)):
        dd.line([(fx, 1500), (fx, 1330)], fill=OUT, width=10)
        dd.polygon([(fx, 1330), (fx + 130, 1350), (fx, 1400)], fill=col, outline=OUT)
    # Sprecherbank und Ersatzbank
    _paste(img, _bench(480), 2080, 2250)
    mic = Cv(120, 200)
    mic.line([(60, 190), (60, 80)], 8, OUT); mic.line([(30, 192), (90, 192)], 10, OUT)
    mic.rect(40, 30, 80, 82, (60, 60, 80, 255), r=18, ow=6)
    mic = mic.out()
    img.paste(mic, (2220, 2095), mic)
    lab = _label("SPRECHERBANK")
    img.paste(lab, (1890, 2290), lab)
    _paste(img, _bench(640), 1250, 2250)
    lab2 = _label("ERSATZBANK")
    img.paste(lab2, (1060, 2290), lab2)
    _paste(img, fcart.goal_sprite(420), 400, 2330)
    _paste(img, fcart.goal_sprite(420), WW - 300, 2330)
    s = _label("TRIBÜNE", 330)
    img.paste(s, (1620 - 165, 1290), s)
    s = _label("ULTRA-BLOCK", 430, GOLDJ)
    img.paste(s, (480 - 215, 1260), s)
    _world = img.convert("RGB")
    return _world


# ----------------------------------------------------------------- Sitzplaetze
def _seats():
    main, ult = [], []
    rnd = random.Random(11)
    for ri, yb in enumerate((1480, 1580, 1680, 1780, 1880)):
        x = 975 + (ri % 2) * 30
        while x < 2300:
            main.append((x + rnd.randint(-4, 4), yb + rnd.randint(-3, 3), 0.62 + ri * 0.04, rnd.randint(0, 11)))
            x += 66
    for ri, yb in enumerate((1520, 1650, 1780, 1870)):
        x = 125 + (ri % 2) * 30
        while x < 880:
            ult.append((x + rnd.randint(-4, 4), yb, 0.7 + ri * 0.03, rnd.randint(0, 11)))
            x += 62
    ro = list(range(len(main))); rnd.shuffle(ro)
    uo = list(range(len(ult))); rnd.shuffle(uo)
    return main, ro, ult, uo


MAIN, MORDER, ULT, UORDER = _seats()


def _rs(key, sp, k, resample=Image.BILINEAR):
    key = key + (round(k, 2),)
    if key not in _cache:
        _cache[key] = sp.resize((max(1, int(sp.width * k)), max(1, int(sp.height * k))), resample)
    return _cache[key]


def _actor_sprite(a, up, hl, z):
    n = a["n"]
    if n == "bobby":
        return _rs(("bobby",), fcart.bobby_sprite(False, "lazy"), a.get("s", 0.45) * z, Image.LANCZOS)
    spec = dict(fcart.CAST[n])
    if up:
        spec["arms"] = "up"; spec["mood"] = "open"
    if hl:
        spec["mood"] = "open" if spec.get("mood") != "open" else "smile"
    sp = fcart.player_sprite(spec)
    return _rs((n, up, hl, spec.get("mood")), sp, a.get("s", 0.5) * (1.1 if hl else 1.0) * z, Image.LANCZOS)


# ----------------------------------------------------------------- Kamera
def view_rect(cam):
    cx, cy, z = cam
    z = max(0.58, z)
    w, h = VW / z, VH / z
    cx = min(max(cx, w / 2), WW - w / 2)
    cy = min(max(cy, h / 2), WH - h / 2)
    return cx - w / 2, cy - h / 2, w, h


def render_view(cam, t, fans, cheer, actors, flags, speaking=False):
    """cam=(cx,cy,zoom) in Weltkoordinaten. Hintergrund wird zuerst skaliert, Figuren danach scharf in Bildgroesse gezeichnet."""
    world = build_world()
    x0, y0, w, h = view_rect(cam)
    z = VW / w
    ix0, iy0 = int(x0), int(y0)
    ix1, iy1 = min(WW, int(x0 + w) + 2), min(WH, int(y0 + h) + 2)
    crop = world.crop((ix0, iy0, ix1, iy1))
    fx, fy = x0 - ix0, y0 - iy0
    crop = crop.crop((int(fx), int(fy), int(fx + w), int(fy + h)))
    img = crop.resize((VW, VH), Image.BILINEAR).convert("RGBA")

    def P(x, y):
        return (x - x0) * z, (y - y0) * z

    def in_view(x, y, m=160):
        return x0 - m <= x <= x0 + w + m and y0 - m <= y <= y0 + h + m + 260
    fans = min(fans, 110)
    n_ult = int(round(fans * ULTRAS / 110))
    n_main = max(0, min(int(round(fans)) - n_ult, len(MAIN)))
    items = [(MAIN[i][1], "m", i) for i in MORDER[:n_main]] + [(ULT[i][1], "u", i) for i in UORDER[:min(n_ult, len(ULT))]]
    for (yb, kind, i) in sorted(items):
        x, y, sc, var = (MAIN if kind == "m" else ULT)[i]
        if not in_view(x, y):
            continue
        ph = (i * 0.37) % 6.28
        up = cheer and math.sin(t * 9 + ph * 3) > -0.2
        jump = (9 * abs(math.sin(t * 8 + ph * 3))) * z if cheer else 2 * math.sin(t * 2 + ph) * z
        if kind == "m" and i == MORDER[0]:
            sp = _rs(("gm", up), fcart.grandma_sprite(up), 1.1 * z)
        else:
            sp = _rs(("fan", var, up), fcart.fan_sprite(var, up), sc * 1.5 * z)
        bx, by = P(x, y)
        img.paste(sp, (int(bx - sp.width / 2), int(by - sp.height + 50 * z - jump)), sp)
    leash = {}
    for a in sorted(actors, key=lambda a: a["y"]):
        if not in_view(a["x"], a["y"], 300):
            continue
        bx, by = P(a["x"], a["y"])
        if a["n"] == "max":
            from gfx import sprite as _sprite
            mo = ["open", "small", "open", None, "small", "open"][int(t * 12) % 6] if speaking else None
            blink = (t % 3.3) < 0.12
            sp = _rs(("maxw", a.get("pose"), a.get("face"), mo, blink), _sprite(a.get("pose", "pointcam"), a.get("face", "smug"), mo, blink, None), a["s"] * z, Image.LANCZOS)
            img.paste(sp, (int(bx - sp.width / 2), int(by - sp.height + 20 * z - 3 * z * abs(math.sin(t * 9)))), sp)
            continue
        im = _actor_sprite(a, a.get("up", False), a.get("hl", False), z)
        jump = (20 * abs(math.sin(t * 9 + a["x"])) if (a.get("up") or a.get("hl")) else 3 * math.sin(t * 2.4 + a["x"] * 0.01)) * z
        left, top = int(bx - im.width / 2), int(by - im.height - jump)
        img.paste(im, (left, top), im)
        k = a.get("s", 0.5) * z
        if a["n"] == "ahmad":
            leash["h"] = (left + 252 * k, top + 380 * k)
        if a["n"] == "bobby":
            leash["b"] = (left + 215 * k, top + 425 * k)
    if "h" in leash and "b" in leash:
        d = ImageDraw.Draw(img)
        (hx, hy), (cx2, cy2) = leash["h"], leash["b"]
        pts = [(hx * (1 - u) + cx2 * u, hy * (1 - u) + cy2 * u + 50 * z * 4 * u * (1 - u)) for u in [i / 30 for i in range(31)]]
        d.line(pts, fill=(26, 16, 51), width=int(10 * z))
        d.line(pts, fill=(228, 60, 70), width=int(5 * z))
    if flags.get("markers"):
        _markers(img, x0, y0, z, flags["markers"], t)
    return img.convert("RGB")


def _markers(img, x0, y0, z, k, t):
    """A Pommesbude (vor dem Vereinsheim), B Rasen (Mittelfeld), C Flutlichter (Mast rechts)."""
    d = ImageDraw.Draw(img)
    pulse = 1 + 0.06 * math.sin(t * 5)
    items = (("a", 2640, 2200, (61, 220, 132)), ("b", 1600, 2560, (255, 77, 77)), ("c", 2330, 1450, (110, 200, 255)))
    for (lt, x, y, col) in items:
        if lt not in k:
            continue
        cx, cy = (x - x0) * z, (y - y0) * z
        r = int(80 * pulse * max(0.9, z))
        d.polygon([(cx - 26, cy + r - 4), (cx + 26, cy + r - 4), (cx, cy + r + 48)], fill=col, outline=OUT)
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=col, outline=OUT, width=8)
        d.text((cx, cy), lt.upper(), font=font("blk", int(r * 1.1)), fill=WHITE, anchor="mm", stroke_width=5, stroke_fill=OUT)
