# -*- coding: utf-8 -*-
"""Stadion-Welt mit Kamera: ein grosses Bild (Tribuene, Ultra-Block, Sprecherbank, Vereinsheim, Spielfeld),
durch das die Kamera schwenkt/zoomt. Figuren stehen mit festen Weltkoordinaten."""
import math, random
from PIL import Image, ImageDraw
from gfx import *
import fcart
from fcart import LILA, LILA_D, GOLDJ, GRASS, GRASS_D, DIRT, DIRT_D
import fcov

WW, WH = 2600, 3600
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


def _vterrace(d, x0, x1, ytop, ybot, n, cols, rev=False):
    w = (x1 - x0) / n
    for i in range(n):
        j = n - 1 - i if rev else i
        d.rectangle([x0 + i * w, ytop, x0 + (i + 1) * w, ybot], fill=cols[j % 2], outline=OUT, width=6)


def _board(img, x, y, txt, w=300, vertical=False):
    c = Cv(w, 60)
    c.rect(4, 4, w - 4, 56, LILA + (255,), r=8, ow=6)
    c.text((w / 2, 31), txt, 26, GOLDJ, f="blk")
    im = c.out()
    if vertical:
        im = im.rotate(90, expand=True)
    img.paste(im, (int(x - im.width / 2), int(y - im.height / 2)), im)


def build_world():
    """Hochkant: oben Ultra-Block hinter dem Tor, links/rechts Tribuenen, Spielfeld mit 2 Toren in der Mitte,
    unten Vereinsheim; Flutlichtmasten in den Ecken."""
    global _world
    if _world is not None:
        return _world
    img = Image.new("RGB", (WW, WH), (58, 120, 70))
    d = ImageDraw.Draw(img)
    rnd = random.Random(9)
    for _ in range(260):                                  # Gras-Tupfen ausserhalb
        x, y = rnd.randint(0, WW), rnd.randint(0, WH)
        d.ellipse([x - 40, y - 14, x + 40, y + 14], fill=(66, 132, 78))
    # Weg um das Stadion
    d.rounded_rectangle([60, 120, WW - 60, WH - 120], 80, fill=(150, 140, 120), outline=OUT, width=8)
    d.rounded_rectangle([110, 170, WW - 110, WH - 170], 60, fill=(92, 80, 110), outline=OUT, width=8)
    # Tribuenen
    # oben: Ultra-Block (eigener Block, Zaun, Fahnen)
    d.rectangle([560, 230, 2040, 830], fill=(40, 30, 60), outline=OUT, width=8)
    for i in range(4):
        d.rectangle([580, 250 + i * 140, 2020, 250 + (i + 1) * 140], fill=[(70, 54, 100), (52, 40, 82)][i % 2], outline=OUT, width=6)
    # rechts: Haupttribuene, links: Gegengerade, unten: kleine Tribuene
    _vterrace(d, 2040 + 60, 2480, 900, 2900, 4, [(128, 92, 64), (112, 80, 54)])
    _vterrace(d, 120, 560 - 60, 900, 2900, 4, [(128, 92, 64), (112, 80, 54)], rev=True)
    d.rectangle([660, 2990, 1940, 3280], fill=(118, 84, 58), outline=OUT, width=8)
    for i in range(3):
        d.rectangle([680, 3010 + i * 90, 1920, 3010 + (i + 1) * 90], fill=[(128, 92, 64), (112, 80, 54)][i % 2], outline=OUT, width=6)
    # Spielfeld (Acker mit Pflugstreifen)
    PX0, PX1, PY0, PY1 = 640, 1960, 900, 2900
    d.rectangle([PX0 - 30, PY0 - 30, PX1 + 30, PY1 + 30], fill=GRASS, outline=OUT, width=8)
    d.rectangle([PX0, PY0, PX1, PY1], fill=DIRT)
    for i in range(0, 12, 2):
        d.rectangle([PX0 + i * 110, PY0, PX0 + (i + 1) * 110, PY1], fill=DIRT_D)
    for _ in range(80):
        x, y = rnd.randint(PX0 + 20, PX1 - 20), rnd.randint(PY0 + 20, PY1 - 20)
        r = rnd.randint(8, 22)
        d.ellipse([x - r * 1.4, y - r, x + r * 1.4, y + r], fill=(170, 124, 82))
    L = (250, 250, 252)
    d.rectangle([PX0 + 20, PY0 + 20, PX1 - 20, PY1 - 20], outline=L, width=12)
    d.line([(PX0 + 20, 1900), (PX1 - 20, 1900)], fill=L, width=12)
    d.ellipse([1300 - 230, 1900 - 230, 1300 + 230, 1900 + 230], outline=L, width=12)
    d.ellipse([1290, 1890, 1310, 1910], fill=L)
    for (y0, y1, g0, g1) in ((PY0 + 20, PY0 + 360, PY0 + 20, PY0 + 150), (PY1 - 360, PY1 - 20, PY1 - 150, PY1 - 20)):
        d.rectangle([860, y0, 1740, y1], outline=L, width=12)
        d.rectangle([1060, g0, 1540, g1], outline=L, width=12)
    d.ellipse([700, 2500, 960, 2570], fill=(110, 150, 200))
    d.ellipse([1560, 1250, 1760, 1300], fill=(110, 150, 200))
    # Zaun und Bandenwerbung um das Spielfeld
    d.rectangle([PX0 - 50, PY0 - 50, PX1 + 50, PY1 + 50], outline=(170, 118, 70), width=14)
    d.rectangle([PX0 - 56, PY0 - 56, PX1 + 56, PY1 + 56], outline=OUT, width=4)
    img = img.convert("RGBA")
    dd = ImageDraw.Draw(img)
    # Ultra-Block: Zaun, Banner, Fahnen
    for x in range(580, 2030, 40):
        dd.rectangle([x, 800, x + 8, 880], fill=(190, 190, 205), outline=OUT, width=2)
    dd.rectangle([560, 796, 2040, 810], fill=(220, 220, 235), outline=OUT, width=4)
    banner = fcov.card_banner(dict(l1="FCG", l2="ULTRAS"))
    bw = int(banner.width * 0.9)
    banner = banner.resize((bw, int(banner.height * 0.9)), Image.LANCZOS)
    img.paste(banner, (int(1300 - bw / 2), 470), banner)
    for fx, col in ((700, GOLDJ), (880, LILA), (1720, GOLDJ), (1900, LILA)):
        dd.line([(fx, 560), (fx, 360)], fill=OUT, width=10)
        dd.polygon([(fx, 360), (fx + 140, 385), (fx, 440)], fill=col, outline=OUT)
    s = _label("ULTRA-BLOCK", 430, GOLDJ)
    img.paste(s, (1300 - 215, 190), s)
    s = _label("HAUPTTRIBÜNE", 360)
    r = s.rotate(90, expand=True)
    img.paste(r, (2490, 1700), r)
    s = _label("GEGENGERADE", 360)
    r = s.rotate(-90, expand=True)
    img.paste(r, (60, 1700), r)
    # Bandenwerbung
    _board(img, 1300, 3000 - 110, "FC GRÄTSCHE", 400)
    _board(img, 1010, 862, "KREISKLASSE C", 300)
    _board(img, 1590, 862, "100 TAGE", 300)
    # Tore
    img.alpha_composite(fcart.goal_sprite(440).rotate(180), (1300 - 220, 905))
    _paste(img, fcart.goal_sprite(440), 1300, 2895)
    # Baenke an der Seitenlinie
    _paste(img, _bench(300), 2005, 1620)          # Sprecherbank (rechts, vor der Haupttribuene)
    mic = Cv(120, 200)
    mic.line([(60, 190), (60, 80)], 8, OUT); mic.line([(30, 192), (90, 192)], 10, OUT)
    mic.rect(40, 30, 80, 82, (60, 60, 80, 255), r=18, ow=6)
    mic = mic.out()
    img.paste(mic, (2130, 1440), mic)
    lab = _label("SPRECHERBANK", 340)
    img.paste(lab, (2005 - 170, 1650), lab)
    _paste(img, _bench(380), 590, 1740)           # Ersatzbank (links)
    lab2 = _label("ERSATZBANK", 340)
    img.paste(lab2, (590 - 170, 1770), lab2)
    # Vereinsheim unten links ausserhalb
    _paste(img, _hut(), 360, 3570)
    # Flutlichtmasten in den vier Ecken
    for (mx, my) in ((250, 330), (2350, 330), (250, 3270), (2350, 3270)):
        dd.rectangle([mx - 12, my, mx + 12, my + 150], fill=(70, 60, 100), outline=OUT, width=6)
        dd.rounded_rectangle([mx - 90, my - 60, mx + 90, my + 14], 10, fill=(60, 52, 90), outline=OUT, width=7)
        for i in range(5):
            dd.ellipse([mx - 76 + i * 34, my - 44, mx - 52 + i * 34, my - 20], fill=(255, 245, 190))
    _world = img.convert("RGB")
    return _world


# ----------------------------------------------------------------- Sitzplaetze
def _seats():
    rnd = random.Random(11)
    top, right, left = [], [], []
    for ri, yb in enumerate((380, 520, 660, 790)):
        x = 640 + (ri % 2) * 30
        while x < 1980:
            top.append((x + rnd.randint(-4, 4), yb + rnd.randint(-3, 3), 0.62 + ri * 0.03, rnd.randint(0, 11)))
            x += 70
    for ci, xc in enumerate((2120, 2230, 2340, 2440)):
        y = 960 + (ci % 2) * 35
        while y < 2880:
            right.append((xc + rnd.randint(-4, 4), y + rnd.randint(-3, 3), 0.6 + ci * 0.03, rnd.randint(0, 11)))
            y += 70
    for ci, xc in enumerate((480, 370, 260, 160)):
        y = 960 + (ci % 2) * 35
        while y < 2880:
            left.append((xc + rnd.randint(-4, 4), y + rnd.randint(-3, 3), 0.6 + ci * 0.03, rnd.randint(0, 11)))
            y += 70
    groups = {}
    for name, seats in (("top", top), ("right", right), ("left", left)):
        order = list(range(len(seats))); rnd.shuffle(order)
        groups[name] = (seats, order)
    return groups


GROUPS = _seats()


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
    z = max(VH / WH, VW / WW, z)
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
    n_top = int(round(fans * 20 / 110))
    n_right = int(round(fans * 55 / 110))
    counts = {"top": n_top, "right": n_right, "left": max(0, int(round(fans)) - n_top - n_right)}
    items = []
    for gname, (seats, order) in GROUPS.items():
        for i in order[:counts[gname]]:
            items.append((seats[i][1], gname, i))
    for (yb, gname, i) in sorted(items):
        x, y, sc, var = GROUPS[gname][0][i]
        if not in_view(x, y):
            continue
        ph = (i * 0.37) % 6.28
        up = cheer and math.sin(t * 9 + ph * 3) > -0.2
        jump = (9 * abs(math.sin(t * 8 + ph * 3))) * z if cheer else 2 * math.sin(t * 2 + ph) * z
        if gname == "right" and i == GROUPS["right"][1][0]:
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
    items = (("a", 1900, 3420, (61, 220, 132)), ("b", 1300, 2420, (255, 77, 77)), ("c", 2350, 330, (110, 200, 255)))
    for (lt, x, y, col) in items:
        if lt not in k:
            continue
        cx, cy = (x - x0) * z, (y - y0) * z
        r = int(80 * pulse * max(0.9, z))
        d.polygon([(cx - 26, cy + r - 4), (cx + 26, cy + r - 4), (cx, cy + r + 48)], fill=col, outline=OUT)
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=col, outline=OUT, width=8)
        d.text((cx, cy), lt.upper(), font=font("blk", int(r * 1.1)), fill=WHITE, anchor="mm", stroke_width=5, stroke_fill=OUT)
