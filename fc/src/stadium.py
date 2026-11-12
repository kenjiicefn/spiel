# -*- coding: utf-8 -*-
"""Stadion-Welt mit Kamera: ein grosses Bild (Tribuene, Ultra-Block, Sprecherbank, Vereinsheim, Spielfeld),
durch das die Kamera schwenkt/zoomt. Figuren stehen mit festen Weltkoordinaten."""
import math, random
from PIL import Image, ImageDraw
from gfx import *
import fcart
from fcart import LILA, LILA_D, GOLDJ, GRASS, GRASS_D, DIRT, DIRT_D
import fcov

WW, WH = 5600, 2400
VW, VH = 1080, 1920
ULTRAS = 20                      # so viele der Fans stehen im Ultra-Block
_worlds = {}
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


def _board(img, x, y, txt, w=300):
    c = Cv(w, 60)
    c.rect(4, 4, w - 4, 56, LILA + (255,), r=8, ow=6)
    c.text((w / 2, 31), txt, 26, GOLDJ, f="blk")
    im = c.out()
    img.paste(im, (int(x - im.width / 2), int(y - im.height / 2)), im)


HOR = 1000          # Horizont (Augenhoehe auf dem Spielfeld)
XN, XE, XS, XW = 2200, 3950, 5000, 700       # Blickrichtungen: Norden = Ultra-Block hinter dem Tor, Osten = Haupttribuene


def _mast(d, x, ytop):
    d.rectangle([x - 14, ytop, x + 14, HOR + 30], fill=(70, 60, 100), outline=OUT, width=6)
    d.rounded_rectangle([x - 110, ytop - 80, x + 110, ytop + 10], 10, fill=(60, 52, 90), outline=OUT, width=7)
    for i in range(5):
        d.ellipse([x - 90 + i * 40, ytop - 60, x - 62 + i * 40, ytop - 32], fill=(255, 245, 190))


def _imbiss():
    c = Cv(420, 400)
    c.rect(30, 150, 390, 390, (250, 244, 230, 255), r=10, ow=8)
    for i in range(7):                                        # Markise rot-weiss
        c.poly([(20 + i * 54, 70), (74 + i * 54, 70), (82 + i * 54, 150), (12 + i * 54, 150)], (220, 60, 70, 255) if i % 2 == 0 else (250, 250, 252, 255), ow=4)
    c.poly([(10, 70), (210, 10), (410, 70)], (200, 60, 70, 255), ow=7)
    c.rect(70, 200, 350, 290, (150, 210, 245, 255), ow=7)
    c.rect(60, 290, 360, 316, (150, 100, 60, 255), ow=6)
    c.rect(120, 160, 300, 204, (255, 214, 60, 255), r=10, ow=6)
    c.text((210, 183), "IMBISS", 36, OUT, f="blk")
    for fx in (150, 210, 270):                                 # Pommes-Tueten
        c.poly([(fx - 22, 330), (fx + 22, 330), (fx + 14, 388), (fx - 14, 388)], (255, 214, 60, 255), ow=4)
    return c.out()


def build_world(grass=False, imbiss=False):
    """Panorama (Rundumsicht) vom Spielfeld aus: Norden Ultra-Block hinter dem Tor, Osten Haupttribuene,
    Sueden Vereinsheim, Westen Ersatzbank. Alles andere ist noch nicht gebaut."""
    key = (bool(grass), bool(imbiss))
    if key in _worlds:
        return _worlds[key]
    img = Image.new("RGB", (WW, WH))
    d = ImageDraw.Draw(img)
    _gradient(d, 0, HOR + 40, (30, 20, 82), (255, 150, 100))
    d.ellipse([5150, 560, 5430, 840], fill=(255, 232, 160))
    rnd = random.Random(5)
    for i in range(70):                               # Huegel/Baeume rundum
        x = i * WW / 69
        d.ellipse([x - 130, HOR - 200 + rnd.randint(-20, 50), x + 130, HOR + 60], fill=(46, 36, 100))
    d.rectangle([0, HOR - 60, WW, HOR + 40], fill=(46, 36, 100))
    # Acker in Perspektive (Baender werden nach vorn breiter)
    d.rectangle([0, HOR + 30, WW, WH], fill=(84, 168, 82) if grass else DIRT)
    N = 16
    for i in range(0, N, 2):
        y0 = HOR + 30 + (WH - HOR - 30) * (i / N) ** 1.8
        y1 = HOR + 30 + (WH - HOR - 30) * ((i + 1) / N) ** 1.8
        d.rectangle([0, y0, WW, y1], fill=(64, 140, 70) if grass else DIRT_D)
    for _ in range(0 if grass else 220):
        k = rnd.random() ** 1.5
        y = HOR + 60 + k * (WH - HOR - 80)
        r = 6 + 34 * k
        x = rnd.randint(0, WW)
        d.ellipse([x - r * 1.4, y - r * 0.5, x + r * 1.4, y + r * 0.5], fill=(170, 124, 82))
    L = (250, 250, 252)
    # Norden: Tor-Raum mit Strafraum und Fuenfmeterraum (Linien laufen auf den Horizont zu)
    d.line([(XN - 900, HOR + 130), (XN + 900, HOR + 130)], fill=L, width=10)                       # Torlinie
    d.line([(XN - 560, HOR + 130), (XN - 760, HOR + 470)], fill=L, width=12)
    d.line([(XN + 560, HOR + 130), (XN + 760, HOR + 470)], fill=L, width=12)
    d.line([(XN - 760, HOR + 470), (XN + 760, HOR + 470)], fill=L, width=14)                        # Strafraumlinie
    d.line([(XN - 260, HOR + 130), (XN - 320, HOR + 250)], fill=L, width=10)
    d.line([(XN + 260, HOR + 130), (XN + 320, HOR + 250)], fill=L, width=10)
    d.line([(XN - 320, HOR + 250), (XN + 320, HOR + 250)], fill=L, width=10)
    # Mittelkreis direkt vor der Kamera
    d.arc([XN - 1000, WH - 520, XN + 1000, WH + 40], 180, 360, fill=L, width=18)
    d.line([(0, WH - 120), (WW, WH - 120)], fill=L, width=16)                                         # Mittellinie
    # Flutlichtmasten
    for mx in (1250, 3150, 4650, 5450, 250):
        _mast(d, mx, 330)
    img = img.convert("RGBA")
    dd = ImageDraw.Draw(img)
    # Norden: Ultra-Block (eigener Block mit Zaun, Fahnen, Banner)
    dd.rectangle([1500, 380, 2900, HOR + 30], fill=(40, 30, 60), outline=OUT, width=8)
    for i, yb in enumerate((380, 500, 620, 740, 860)):
        dd.rectangle([1520, yb, 2880, min(HOR + 30, yb + 120)], fill=[(70, 54, 100), (52, 40, 82)][i % 2], outline=OUT, width=6)
    for x in range(1500, 2900, 40):
        dd.rectangle([x, HOR - 20, x + 8, HOR + 60], fill=(190, 190, 205), outline=OUT, width=2)
    dd.rectangle([1500, HOR - 24, 2900, HOR - 10], fill=(220, 220, 235), outline=OUT, width=4)
    banner = fcov.card_banner(dict(l1="FCG", l2="ULTRAS"))
    bw = int(banner.width * 1.05)
    banner = banner.resize((bw, int(banner.height * 1.05)), Image.LANCZOS)
    img.paste(banner, (int(XN - bw / 2), 640), banner)
    for fx, col in ((1620, GOLDJ), (1800, LILA), (2600, GOLDJ), (2780, LILA)):
        dd.line([(fx, 430), (fx, 260)], fill=OUT, width=10)
        dd.polygon([(fx, 260), (fx + 150, 285), (fx, 340)], fill=col, outline=OUT)
    s = _label("ULTRA-BLOCK", 460, GOLDJ)
    img.paste(s, (XN - 230, 270), s)
    # Tor
    _paste(img, fcart.goal_sprite(520), XN, HOR + 150)
    # Osten: Haupttribuene mit Dach
    dd.rectangle([3200, 360, 4700, HOR + 30], fill=(118, 84, 58), outline=OUT, width=8)
    for i, yb in enumerate((470, 580, 690, 800, 910)):
        dd.rectangle([3220, yb, 4680, min(HOR + 30, yb + 110)], fill=[(128, 92, 64), (112, 80, 54)][i % 2], outline=OUT, width=6)
    dd.polygon([(3140, 460), (3950, 300), (4760, 460), (4700, 480), (3950, 350), (3240, 480)], fill=(200, 70, 70), outline=OUT)
    for px in (3220, 4680):
        dd.rectangle([px - 10, 440, px + 10, HOR + 30], fill=(190, 190, 205), outline=OUT, width=4)
    for x in range(3200, 4700, 40):
        dd.rectangle([x, HOR - 20, x + 8, HOR + 50], fill=(190, 190, 205), outline=OUT, width=2)
    dd.rectangle([3200, HOR - 24, 4700, HOR - 10], fill=(220, 220, 235), outline=OUT, width=4)
    s = _label("HAUPTTRIBÜNE", 420)
    img.paste(s, (XE - 210, 360), s)
    _board(img, XE - 400, HOR + 62, "FC GRÄTSCHE", 380)
    _board(img, XE + 400, HOR + 62, "KREISKLASSE C", 380)
    # Sprecherbank (vor der Haupttribuene)
    _paste(img, _bench(420), XE, HOR + 215)
    mic = Cv(120, 200)
    mic.line([(60, 190), (60, 80)], 8, OUT); mic.line([(30, 192), (90, 192)], 10, OUT)
    mic.rect(40, 30, 80, 82, (60, 60, 80, 255), r=18, ow=6)
    mic = mic.out()
    img.paste(mic, (XE + 150, HOR + 60), mic)
    lab = _label("SPRECHERBANK", 360)
    img.paste(lab, (XE - 180, HOR + 235), lab)
    # Sueden: Vereinsheim
    _paste(img, _hut(), XS, HOR + 150)
    # Westen: Ersatzbank
    _paste(img, _bench(520), XW, HOR + 215)
    lab2 = _label("ERSATZBANK", 360)
    img.paste(lab2, (XW - 180, HOR + 235), lab2)
    if imbiss:
        _paste(img, _imbiss(), 5420, HOR + 160)
        img = img.convert("RGBA")
    _worlds[key] = img.convert("RGB")
    return _worlds[key]


# ----------------------------------------------------------------- Sitzplaetze
def _seats():
    rnd = random.Random(11)
    top, right = [], []
    for ri, yb in enumerate((560, 680, 800, 920, 1010)):
        x = 1560 + (ri % 2) * 34
        while x < 2860:
            top.append((x + rnd.randint(-4, 4), yb + rnd.randint(-3, 3), 0.62 + ri * 0.04, rnd.randint(0, 11)))
            x += 72
    for ri, yb in enumerate((640, 750, 860, 970, 1010)):
        x = 3260 + (ri % 2) * 34
        while x < 4640:
            right.append((x + rnd.randint(-4, 4), yb + rnd.randint(-3, 3), 0.62 + ri * 0.04, rnd.randint(0, 11)))
            x += 66
    groups = {}
    for name, seats in (("top", top), ("right", right)):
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
    z = max(VH / WH, z)
    w, h = VW / z, VH / z
    cy = min(max(cy, h / 2), WH - h / 2)
    return cx - w / 2, cy - h / 2, w, h


def render_view(cam, t, fans, cheer, actors, flags, speaking=False):
    """Rundumsicht: cam=(cx, cy, zoom); cx laeuft im Kreis (0..WW). Figuren werden scharf in Bildgroesse gezeichnet."""
    gp = float(flags.get("grass", 0) or 0)
    IMB = bool(flags.get("imbiss"))
    world = build_world(gp >= 1.0, IMB)
    x0, y0, w, h = view_rect(cam)
    z = VW / w
    x0 %= WW
    ix0, iy0 = int(x0), int(y0)
    ext = world.crop((0, iy0, min(WW, ix0 + int(w) + 2), iy0 + int(h) + 2)) if ix0 + w + 2 <= WW else None
    if ext is None:
        left = world.crop((ix0, iy0, WW, iy0 + int(h) + 2))
        right = world.crop((0, iy0, int(w) + 2 - (WW - ix0), iy0 + int(h) + 2))
        strip = Image.new("RGB", (left.width + right.width, left.height))
        strip.paste(left, (0, 0)); strip.paste(right, (left.width, 0))
        crop = strip.crop((0, 0, int(w), int(h)))
    else:
        crop = world.crop((ix0, iy0, ix0 + int(w), iy0 + int(h)))
    if 0 < gp < 1:          # Rasen wird von vorn nach hinten verlegt (Wipe)
        gw = build_world(True, IMB)
        if ix0 + w + 2 <= WW:
            gcrop = gw.crop((ix0, iy0, ix0 + int(w), iy0 + int(h)))
        else:
            gl = gw.crop((ix0, iy0, WW, iy0 + int(h) + 2)); gr = gw.crop((0, iy0, int(w) + 2 - (WW - ix0), iy0 + int(h) + 2))
            gs = Image.new("RGB", (gl.width + gr.width, gl.height)); gs.paste(gl, (0, 0)); gs.paste(gr, (gl.width, 0))
            gcrop = gs.crop((0, 0, int(w), int(h)))
        cut = WH - gp * (WH - HOR - 30)
        cy_c = int((cut - y0))
        if cy_c < crop.height:
            cy_c = max(0, cy_c)
            crop = crop.copy()
            crop.paste(gcrop.crop((0, cy_c, gcrop.width, gcrop.height)), (0, cy_c))
    img = crop.resize((VW, VH), Image.BILINEAR).convert("RGBA")

    def P(x, y):
        rel = (x - x0) % WW
        if rel > WW - 400:
            rel -= WW
        return rel * z, (y - y0) * z

    def in_view(x, y, m=200):
        sx, sy = P(x, y)
        return -m * z <= sx <= VW + m * z and -m * z <= sy <= VH + 400 * z
    fans = min(fans, 140)
    n_top = min(20, int(round(fans * 20 / 110)))
    counts = {"top": n_top, "right": min(int(round(fans)) - n_top, len(GROUPS["right"][0]))}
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
        if a["n"] == "ball":
            bs = max(14, int((20 + 0.09 * max(0, a["y"] - HOR)) * z))
            key = ("ball", bs // 3)
            if key not in _cache:
                _cache[key] = fcart.football((bs // 3) * 3)
            bsp = _cache[key]
            img.paste(bsp, (int(bx - bsp.width / 2), int(by - bsp.height / 2)), bsp)
            continue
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
    if flags.get("lights"):
        d2 = ImageDraw.Draw(img, "RGBA")
        for mx in (250, 1250, 3150, 4650, 5450):
            lx, ly = P(mx, 330)
            if -400 < lx < VW + 400:
                for rr, al in ((int(130 * z), 22), (int(80 * z), 40), (int(45 * z), 80)):
                    d2.ellipse([lx - rr, ly - rr, lx + rr, ly + rr], fill=(255, 245, 190, al))
    if flags.get("markers"):
        _markers(img, P, z, flags["markers"], t)
    return img.convert("RGB")


def _markers(img, P, z, k, t):
    """A Pommesbude (neben dem Vereinsheim), B Rasen (Spielfeld vor der Kamera), C Flutlichter (Mast an der Haupttribuene)."""
    d = ImageDraw.Draw(img)
    pulse = 1 + 0.06 * math.sin(t * 5)
    items = (("a", 5420, 1050, (61, 220, 132)), ("b", XN, 1750, (255, 77, 77)), ("c", 3150, 520, (110, 200, 255)))
    for (lt, x, y, col) in items:
        if lt not in k:
            continue
        cx, cy = P(x, y)
        r = int(70 * pulse * max(0.9, z))
        d.polygon([(cx - 24, cy + r - 4), (cx + 24, cy + r - 4), (cx, cy + r + 44)], fill=col, outline=OUT)
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=col, outline=OUT, width=8)
        d.text((cx, cy), lt.upper(), font=font("blk", int(r * 1.1)), fill=WHITE, anchor="mm", stroke_width=5, stroke_fill=OUT)
