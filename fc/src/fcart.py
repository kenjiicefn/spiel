# -*- coding: utf-8 -*-
"""FC GRÄTSCHE – Kulissen, Max im Vereinstrikot, Mitspieler, Zuschauer-Huegel.
Ueberschreibt/ergaenzt gfx.py (monkeypatch), damit die Max-Pipeline weiter funktioniert."""
import math, random
from PIL import Image
import gfx
from gfx import *

LILA = (108, 75, 208)
LILA_D = (84, 56, 176)
LILA_L = (150, 118, 235)
GOLDJ = (255, 200, 46)
GOLD_D = (226, 164, 20)
DIRT = (136, 98, 68)
DIRT_D = (112, 78, 54)
GRASS = (84, 168, 82)
GRASS_D = (64, 140, 70)
SKINS = [(246, 201, 165), (226, 172, 136), (196, 140, 100), (150, 98, 66), (110, 70, 48)]


# ----------------------------------------------------------------- Vereinswappen
def crest(size=300):
    c = Cv(300, 300)
    # Schild
    c.poly([(40, 30), (260, 30), (260, 170), (150, 282), (40, 170)], LILA, ow=12)
    c.poly([(62, 52), (238, 52), (238, 164), (150, 258), (62, 164)], GOLDJ)
    c.ell(150, 140, 60, 60, WHITE, ow=9)
    # Fussball
    c.poly([(150, 104), (178, 125), (167, 158), (133, 158), (122, 125)], OUT)
    for (x, y) in ((150, 82), (205, 132), (183, 192), (117, 192), (95, 132)):
        c.line([(150 + (x - 150) * 0.5, 140 + (y - 140) * 0.5), (x, y)], 6, OUT)
    c.text((150, 232), "FCG", 40, LILA_D, ow=0)
    im = c.out()
    return im if size == 300 else im.resize((size, size), Image.LANCZOS)


# ----------------------------------------------------------------- Hintergruende
def _trees(c, y, col, n=14, seed=3):
    rnd = random.Random(seed)
    for i in range(n):
        x = -20 + i * (W + 80) / (n - 1)
        c.ell(x, y, 80 + rnd.randint(-10, 20), 90 + rnd.randint(0, 50), col + (255,))


def _lerp_edge(y, y0=1010, y1=H, xa=240, xb=-420):
    return xa + (xb - xa) * (y - y0) / (y1 - y0)



def _plow(c, ytop, sp0, sp1, n0=-12, n1=14, ybot=H):
    """gepfluegter Acker: abwechselnd helle/dunkle Furchen-Baender in Perspektive."""
    for i in range(n0, n1):
        if i % 2:
            continue
        pts = [(540 + i * sp0, ytop), (540 + (i + 1) * sp0, ytop), (540 + (i + 1) * sp1, ybot), (540 + i * sp1, ybot)]
        c.poly(pts, DIRT_D + (255,))
    rnd = random.Random(4)
    for _ in range(46):
        y = rnd.randint(ytop + 30, ybot - 10)
        k = (y - ytop) / (ybot - ytop)
        x = rnd.randint(-100, W + 100)
        r = 5 + 16 * k
        c.ell(x, y, r * 1.4, r, (170, 124, 82, 255), ow=0)
        c.ell(x - r * 0.3, y - r * 0.3, r * 0.5, r * 0.3, (196, 152, 104, 255))


def bg_huegel():
    """Standard-Spielansicht: Zuschauerhuegel oben, Kartoffelacker unten."""
    c = Cv(W, H)
    vgrad(c, 0, 760, (38, 24, 90), (255, 150, 100))
    c.ell(220, 520, 100, 100, (255, 232, 160, 255))
    # Flutlichtmast
    c.rect(930, 300, 950, 900, (70, 60, 100, 255), ow=6)
    c.rect(880, 250, 1000, 330, (60, 52, 90, 255), r=8, ow=7)
    for i in range(4):
        c.ell(900 + i * 30, 290, 10, 10, (255, 245, 190, 255))
    _trees(c, 700, (46, 36, 100), 12, 5)
    # Huegel (3 Terrassen)
    c.poly([(-40, 960), (-40, 640), (200, 600), (880, 600), (1120, 640), (1120, 960)], (118, 84, 58, 255), ow=10)
    for k, (y0, y1, col) in enumerate(((620, 760, (128, 92, 64)), (760, 880, (112, 80, 54)), (880, 990, (128, 92, 64)))):
        c.rect(-40, y0, W + 40, y1, col + (255,))
        c.rect(-40, y1 - 6, W + 40, y1 + 6, OUT)
    # Holzzaun
    c.rect(-20, 990, W + 20, 1010, (170, 118, 70, 255), ow=8)
    for x in range(10, W, 120):
        c.rect(x, 990, x + 26, 1080, (150, 100, 60, 255), ow=7)
    c.rect(-20, 1040, W + 20, 1058, (170, 118, 70, 255), ow=8)
    # Schild
    c.rect(100, 540, 410, 600, (255, 255, 255, 255), r=8, ow=8)
    c.text((255, 572), "TRIBÜNE", 36, OUT, f="blk")
    c.rect(246, 600, 264, 640, (150, 100, 60, 255), ow=5)
    # Acker
    c.rect(0, 1075, W, H, GRASS + (255,))
    c.poly([(60, 1100), (1020, 1100), (1380, H), (-300, H)], DIRT + (255,), ow=10)
    _plow(c, 1100, 70, 230)
    # Linien
    c.line([(-100, 1500), (1180, 1500)], 8, (250, 250, 252, 255), cap=False)
    c.ell(540, 1500, 230, 70, None, ow=8, oc=(250, 250, 252, 255))
    # Pfuetzen
    c.ell(250, 1720, 120, 24, (110, 150, 200, 255), ow=0)
    c.ell(820, 1650, 90, 18, (110, 150, 200, 255), ow=0)
    return c.out().convert("RGB")


def bg_acker():
    """Weite Sicht: Kartoffelacker mit Wellblech-Vereinsheim, Tor in der Ferne."""
    c = Cv(W, H)
    vgrad(c, 0, 900, (30, 20, 80), (255, 150, 96))
    c.ell(820, 600, 120, 120, (255, 232, 160, 255))
    _trees(c, 900, (46, 36, 100), 13, 9)
    c.rect(0, 900, W, 1000, (46, 36, 100, 255))
    # Vereinsheim
    c.rect(60, 700, 400, 960, (110, 150, 140, 255), ow=9)
    for x in range(78, 400, 28):
        c.line([(x, 706), (x, 954)], 4, (92, 130, 120, 255), cap=False)
    c.poly([(40, 706), (230, 620), (420, 706)], (150, 90, 70, 255), ow=9)
    c.rect(130, 780, 230, 960, (60, 44, 100, 255), ow=7)
    c.rect(260, 770, 360, 850, (255, 226, 140, 255), ow=7)
    c.rect(120, 830, 340, 862, (255, 255, 255, 255), r=6, ow=6)
    c.text((230, 847), "VEREINSHEIM", 20, OUT, f="blk")
    # Mast
    c.rect(850, 560, 868, 980, (70, 60, 100, 255), ow=6)
    c.rect(800, 520, 920, 590, (60, 52, 90, 255), r=8, ow=7)
    c.ell(830, 556, 10, 10, (255, 245, 190, 255)); c.ell(860, 556, 10, 10, (255, 245, 190, 255)); c.ell(890, 556, 10, 10, (255, 245, 190, 255))
    c.rect(0, 960, W, H, GRASS + (255,))
    c.poly([(240, 990), (840, 990), (1400, H), (-320, H)], DIRT + (255,), ow=10)
    _plow(c, 990, 40, 240, ybot=H)
    # Linien + Tor
    ym = 1250
    xl, xr = _lerp_edge(ym), 1080 - _lerp_edge(ym)
    c.line([(xl, ym), (xr, ym)], 8, (250, 250, 252, 255), cap=False)
    c.ell(540, ym, 190, 55, None, ow=8, oc=(250, 250, 252, 255))
    c.line([(450, 1000), (450, 930), (630, 930), (630, 1000)], 8, (250, 250, 252, 255), cap=False)
    for x in range(460, 630, 18):
        c.line([(x, 932), (x, 1000)], 2, (230, 230, 240, 255), cap=False)
    # Eckfahne
    c.line([(262, 1000), (262, 930)], 6, OUT)
    c.poly([(262, 930), (300, 944), (262, 958)], GOLDJ, ow=4)
    c.ell(250, 1720, 120, 24, (110, 150, 200, 255), ow=0)
    return c.out().convert("RGB")


def bg_kasse():
    """Nahaufnahme Bierbank + Wellblech-Wand."""
    c = Cv(W, H)
    vgrad(c, 0, 1200, (50, 36, 110), (86, 64, 150))
    for x in range(0, W, 46):
        c.line([(x, 0), (x, 1250)], 5, (64, 48, 128, 255), cap=False)
    c.rect(-20, 1240, W + 20, 1330, (176, 120, 70, 255), ow=10)
    c.rect(-20, 1330, W + 20, 1360, (140, 92, 54, 255), ow=8)
    c.rect(80, 1360, 120, H, (150, 100, 62, 255), ow=9)
    c.rect(960, 1360, 1000, H, (150, 100, 62, 255), ow=9)
    c.rect(-20, 1620, W + 20, 1700, (176, 120, 70, 255), ow=10)
    # Wimpel
    c.line([(0, 140), (540, 230), (1080, 140)], 5, OUT)
    for i, x in enumerate(range(60, 1040, 90)):
        y = 140 + 90 * (1 - abs(x - 540) / 540) ** 0.0 * 0
        yy = 142 + (1 - ((x - 540) / 540) ** 2) * 0 + (88 * (1 - abs((x - 540) / 540) ** 2)) * 0
        yy = 142 + 90 * (1 - ((x - 540) / 540) ** 2)
        c.poly([(x - 28, yy), (x + 28, yy + 6), (x, yy + 70)], (GOLDJ if i % 2 else LILA), ow=5)
    return c.out().convert("RGB")


def bg_cl():
    """Champions-League-Strahl mit Sternen."""
    c = Cv(W, H)
    vgrad(c, 0, H, (10, 8, 40), (40, 28, 110))
    for i in range(-5, 6):
        x2 = 540 + i * 260
        c.poly([(540 - 30, 0), (540 + 30, 0), (x2 + 60, H), (x2 - 60, H)], (120, 130, 255, 26))
    c.ell(540, 470, 380, 110, (190, 215, 255, 110))
    rnd = random.Random(7)
    for _ in range(46):
        x, y = rnd.randint(20, 1060), rnd.randint(380, 1500)
        r = rnd.randint(4, 12)
        c.ell(x, y, r, r, (255, 255, 255, 230))
    for k in range(8):
        a = math.pi * (k / 7.0)
        sx, sy = 540 - math.cos(a) * 400, 560 - math.sin(a) * 140
        _star(c, sx, sy, 34, WHITE + (255,))
    return c.out().convert("RGB")


def _star(c, cx, cy, r, col):
    pts = []
    for i in range(10):
        rr = r if i % 2 == 0 else r * 0.42
        a = -math.pi / 2 + i * math.pi / 5
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    c.poly(pts, col, ow=0)


def bg_steinbruch():
    c = Cv(W, H)
    vgrad(c, 0, 700, (50, 40, 110), (255, 170, 120))
    c.poly([(0, 520), (260, 360), (500, 480), (760, 330), (1080, 470), (1080, 1000), (0, 1000)], (150, 140, 160, 255), ow=10)
    for y in range(560, 1000, 70):
        c.line([(0, y), (1080, y + 12)], 6, (120, 112, 140, 255), cap=False)
    c.rect(0, 1000, W, H, (200, 176, 130, 255))
    c.rect(0, 990, W, 1012, OUT)
    # Stufen = Tribuene
    for k in range(5):
        c.rect(60 + k * 30, 880 - k * 60, 1020 - k * 30, 940 - k * 60, (178, 168, 190, 255), ow=7)
    return c.out().convert("RGB")


def bg_autokino():
    c = Cv(W, H)
    vgrad(c, 0, 900, (14, 10, 50), (60, 36, 130))
    for i in range(30):
        x, y = (i * 163) % 1060 + 10, (i * 97) % 500 + 30
        c.ell(x, y, 4, 4, (255, 255, 255, 220))
    c.rect(180, 300, 900, 760, (236, 236, 246, 255), r=10, ow=10)
    c.rect(200, 320, 880, 740, (255, 206, 90, 255))
    cr = crest(300)
    c.im.alpha_composite(cr.resize((380, 380), Image.LANCZOS), (440, 650))
    c.rect(520, 760, 560, 960, (80, 70, 120, 255), ow=7)
    c.rect(0, 960, W, H, (62, 56, 92, 255))
    for k in range(8):
        y = 1060 + k * 120
        c.line([(0, y), (W, y)], 6, (110, 100, 150, 255), cap=False)
    for (x, y, col) in ((200, 1100, (230, 90, 90)), (520, 1220, (90, 160, 230)), (820, 1110, (240, 200, 70))):
        c.rect(x - 110, y, x + 110, y + 80, col + (255,), r=22, ow=8)
        c.rect(x - 70, y - 40, x + 70, y + 8, col + (255,), r=18, ow=8)
    return c.out().convert("RGB")


def bg_dark_fc():
    c = Cv(W, H, S=1, bg=(21, 15, 51, 255))
    vgrad(c, 0, H, (22, 14, 58), (48, 28, 104))
    for i in range(14):
        for j in range(24):
            x, y = 40 + i * 80 + (j % 2) * 40, 30 + j * 80
            c.ell(x, y, 14, 14, (46, 33, 98, 255))
    return c.out().convert("RGB")


gfx.BGS.update({"huegel": bg_huegel, "acker": bg_acker, "kasse": bg_kasse, "cl": bg_cl,
                "steinbruch": bg_steinbruch, "autokino": bg_autokino, "dark": bg_dark_fc})


# ----------------------------------------------------------------- Max im Vereinstrikot
def make_max(pose, face, mouth_over, blink, prop):
    from gfx import POSES, FACES, _brows, _mouth, SKIN, SKIN_D, HAIR, BEAN, BEAN_D
    c = Cv(700, 1350)
    P = POSES[pose]
    brows, mouth, gaze, sweat, eyes = FACES[face]
    if mouth_over:
        mouth = mouth_over
    # Beine: Shorts + Stutzen
    c.rect(235, 990, 335, 1275, GOLDJ, r=22, ow=10)
    c.rect(365, 990, 465, 1275, GOLDJ, r=22, ow=10)
    c.rect(225, 985, 345, 1130, LILA_D, r=22, ow=10)
    c.rect(355, 985, 475, 1130, LILA_D, r=22, ow=10)
    c.ell(268, 1300, 86, 46, WHITE, ow=10); c.ell(432, 1300, 86, 46, WHITE, ow=10)
    # Trikot-Torso
    c.poly([(215, 595), (485, 595), (548, 1015), (152, 1015)], LILA, ow=10)
    for xs in (-100, -35, 30, 95):          # Streifen
        c.poly([(350 + xs - 14, 640), (350 + xs + 14, 640), (350 + xs * 1.28 + 18, 1010), (350 + xs * 1.28 - 18, 1010)], LILA_L)
    c.poly([(215, 595), (485, 595), (548, 1015), (152, 1015)], None, ow=10)
    # Wappen auf der Brust
    cr = crest(130)
    c.im.alpha_composite(cr.resize((260, 260), Image.LANCZOS), (int(255 * 2) - 20, int(690 * 2) - 20)) if False else None
    c.ell(300, 760, 44, 44, GOLDJ, ow=7)
    c.ell(300, 760, 20, 20, WHITE, ow=5)
    c.text((410, 770), "9", 70, GOLDJ, ow=6)
    # Schal
    c.ell(350, 622, 138, 62, LILA_D, ow=9)
    c.rect(212, 604, 488, 648, GOLDJ, r=20, ow=8)
    for x in range(236, 480, 54):
        c.rect(x, 604, x + 26, 648, LILA_D)
    c.rect(300, 636, 372, 880, GOLDJ, r=12, ow=8)
    for y in range(676, 880, 60):
        c.rect(300, y, 372, y + 24, LILA_D)
    # Hals
    c.rect(305, 540, 395, 620, SKIN_D, ow=9)
    # Arme
    sh = {"L": (228, 660), "R": (472, 660)}
    for side in ("L", "R"):
        el, ha = P[side]
        c.line([sh[side], el, ha], 80, OUT)
    for side in ("L", "R"):
        el, ha = P[side]
        c.line([sh[side], el, ha], 60, LILA)
        # Manschette
        dx, dy = el[0] - ha[0], el[1] - ha[1]
        n = math.hypot(dx, dy) or 1
        p2 = (ha[0] + dx / n * 36, ha[1] + dy / n * 36)
        c.line([ha, p2], 62, GOLDJ)
    # Props
    if prop == "ball":
        c.ell(350, 790, 92, 92, WHITE, ow=10)
        c.poly([(350, 745), (386, 772), (372, 815), (328, 815), (314, 772)], OUT)
        for (x, y) in ((350, 706), (418, 760), (390, 842), (310, 842), (282, 760)):
            c.line([(350 + (x - 350) * 0.4, 790 + (y - 790) * 0.4), (x, y)], 6, OUT)
    elif prop == "dose":
        c.rect(235, 700, 465, 880, GOLDJ, r=26, ow=10)
        c.rect(225, 690, 475, 730, GOLD_D, r=18, ow=9)
        c.rect(262, 760, 438, 840, WHITE, r=10, ow=6)
        c.text((350, 800), "KASSE", 42, OUT, f="blk")
    elif prop == "whistle":
        c.ell(350, 780, 36, 28, (230, 230, 240, 255), ow=7)
    elif prop == "phone":
        c.rect(380, 650, 520, 880, (30, 30, 50, 255), r=24, ow=9)
        c.rect(392, 668, 508, 862, (230, 245, 255, 255), r=12)
        c.rect(404, 690, 496, 720, (61, 220, 132, 255), r=8); c.rect(404, 735, 470, 765, (200, 205, 220, 255), r=8)
        c.rect(430, 780, 496, 810, (61, 220, 132, 255), r=8)
    # Haende
    for side in ("L", "R"):
        el, ha = P[side]
        c.ell(ha[0], ha[1], 44, 44, SKIN, ow=9)
    # Kopf
    c.ell(142, 420, 48, 52, SKIN, ow=9); c.ell(558, 420, 48, 52, SKIN, ow=9)
    c.ell(350, 400, 218, 198, SKIN, ow=10)
    c.ell(148, 345, 26, 38, HAIR, ow=6); c.ell(552, 345, 26, 38, HAIR, ow=6)
    c.ell(200, 490, 40, 24, (244, 160, 160, 255)); c.ell(500, 490, 40, 24, (244, 160, 160, 255))
    for (x, y) in ((258, 488), (280, 500), (440, 500), (462, 488)):
        c.ell(x, y, 4, 4, (200, 130, 100, 255))
    for ex in (275, 425):
        ry = 70 if eyes == "wide" else 64
        c.ell(ex, 428, 58, ry, WHITE, ow=9)
        if blink:
            c.ell(ex, 428, 60, ry + 2, SKIN, ow=0)
            c.arc((ex - 55, 412, ex + 55, 446), 20, 160, 9)
            continue
        pr = 17 if eyes == "wide" else 21
        c.ell(ex + gaze[0], 430 + gaze[1], pr, pr, OUT)
        c.ell(ex + gaze[0] - 6, 424 + gaze[1], 6, 6, WHITE)
        if eyes == "half":
            c.rect(ex - 62, 360, ex + 62, 424, SKIN)
            c.line([(ex - 56, 424), (ex + 56, 424)], 9, OUT)
            c.rect(ex - 60, 360, ex + 60, 362, SKIN)
    _brows(c, brows)
    c.arc((330, 450, 372, 492), 40, 140, 8)
    _mouth(c, mouth)
    if sweat:
        c.poly([(610, 330), (580, 395), (596, 422), (628, 418), (640, 392)], (120, 205, 255, 255), ow=7)
        c.ell(612, 395, 10, 13, (215, 240, 255, 255))
    # Beanie (Markenzeichen) in Vereinsfarben-Gold
    c.pie((112, 70, 588, 470), 180, 360, BEAN, ow=10)
    for x in (200, 275, 350, 425, 500):
        c.line([(x, 120 if abs(x - 350) < 90 else 160), (x, 255)], 6, (236, 160, 40, 255), cap=False)
    c.rect(106, 252, 594, 338, BEAN_D, r=30, ow=10)
    for x in range(150, 580, 60):
        c.line([(x, 266), (x, 322)], 5, (206, 126, 20, 255), cap=False)
    c.ell(350, 72, 52, 52, WHITE, ow=10)
    return c.out()


gfx.make_sprite = make_max
gfx._sp.clear()


# ----------------------------------------------------------------- Mitspieler
KITS = {
    "home": dict(shirt=LILA, trim=GOLDJ, shorts=LILA_D, socks=GOLDJ),
    "away": dict(shirt=(70, 130, 220), trim=WHITE, shorts=(240, 240, 250), socks=(70, 130, 220)),
    "away2": dict(shirt=(210, 60, 70), trim=WHITE, shorts=(40, 40, 60), socks=(210, 60, 70)),
    "keeper": dict(shirt=(110, 210, 90), trim=(40, 120, 60), shorts=(40, 40, 60), socks=(40, 40, 60)),
    "ref": dict(shirt=(40, 40, 50), trim=(250, 250, 250), shorts=(30, 30, 40), socks=(30, 30, 40)),
    "coach": dict(shirt=(60, 200, 190), trim=(240, 110, 190), shorts=(60, 200, 190), socks=(240, 240, 240)),
    "ultra": dict(shirt=(30, 26, 40), trim=GOLDJ, shorts=(30, 26, 40), socks=GOLDJ),
    "potato": dict(shirt=(176, 128, 84), trim=(150, 104, 66), shorts=(150, 104, 66), socks=(176, 128, 84)),
    "steward": dict(shirt=(255, 222, 40), trim=(60, 60, 70), shorts=(60, 60, 70), socks=(60, 60, 70)),
    "civil": dict(shirt=(240, 235, 220), trim=(200, 190, 170), shorts=(70, 80, 110), socks=(70, 80, 110)),
}
_pc = {}


def make_player(spec):
    """spec: kit, num, skin(0-4), hair(bald|short|long|cap|beanie|grey|curly), hcol, extra(list), boots(gummi|normal), mood(smile|open|sad|flat), arms(down|up)."""
    kit = KITS[spec.get("kit", "home")]
    skin = SKINS[spec.get("skin", 0)]
    skin_d = tuple(max(0, v - 22) for v in skin)
    hcol = spec.get("hcol", (74, 42, 26))
    extra = spec.get("extra", [])
    mood = spec.get("mood", "smile")
    arms = spec.get("arms", "down")
    c = Cv(320, 560)
    # Beine
    boots = spec.get("boots", "normal")
    for lx in (112, 178):
        if boots == "gummi":
            c.rect(lx - 8, 430, lx + 34, 520, (70, 160, 70, 255), r=10, ow=7)
            c.rect(lx - 12, 500, lx + 44, 540, (70, 160, 70, 255), r=14, ow=7)
        else:
            c.rect(lx, 430, lx + 26, 500, skin, ow=6)
            c.rect(lx - 2, 440 if "highsocks" in extra else 470, lx + 28, 500, kit["socks"], ow=6)
            c.ell(lx + 12, 515, 28, 16, (40, 40, 60, 255), ow=6)
    c.rect(100, 395, 222, 462, kit["shorts"], r=12, ow=8)
    # Arme
    if arms == "up":
        c.line([(98, 270), (62, 190)], 34, OUT); c.line([(222, 270), (258, 190)], 34, OUT)
        c.line([(98, 270), (62, 190)], 24, kit["shirt"]); c.line([(222, 270), (258, 190)], 24, kit["shirt"])
        c.ell(60, 178, 18, 18, skin, ow=6); c.ell(260, 178, 18, 18, skin, ow=6)
    else:
        c.line([(100, 268), (70, 372)], 34, OUT); c.line([(220, 268), (250, 372)], 34, OUT)
        c.line([(100, 268), (70, 372)], 24, kit["shirt"]); c.line([(220, 268), (250, 372)], 24, kit["shirt"])
        gc = (240, 240, 80) if spec.get("kit") == "keeper" else skin
        c.ell(68, 380, 18, 18, gc, ow=6); c.ell(252, 380, 18, 18, gc, ow=6)
        if "tape" in extra:
            c.rect(238, 356, 266, 390, WHITE, r=4, ow=5)
            c.line([(240, 366), (264, 366)], 4, (190, 190, 205, 255), cap=False)
            c.line([(240, 378), (264, 378)], 4, (190, 190, 205, 255), cap=False)
    # Torso
    c.poly([(92, 250), (228, 250), (240, 410), (80, 410)], kit["shirt"], ow=8)
    if spec.get("kit") in ("home", "away"):
        for xs in (-50, 0, 50):
            c.poly([(160 + xs - 9, 258), (160 + xs + 9, 258), (160 + xs * 1.1 + 11, 404), (160 + xs * 1.1 - 11, 404)], kit["trim"] if spec["kit"] == "away" else LILA_L)
    if spec.get("kit") == "coach":
        c.line([(160, 250), (160, 410)], 7, kit["trim"]); c.line([(92, 330), (228, 330)], 7, kit["trim"])
    c.poly([(130, 250), (190, 250), (160, 286)], skin_d, ow=6)
    if spec.get("num") is not None:
        c.text((160, 340), str(spec["num"]), 56, kit["trim"] if spec.get("kit") != "ref" else WHITE, ow=0)
    if "scarf" in extra:
        c.rect(104, 250, 216, 276, GOLDJ, r=10, ow=6)
    if "tattoo" in extra:       # Tattoos an beiden Unterarmen
        for (x0, y0, x1, y1) in ((78, 318, 70, 350), (242, 318, 250, 350)):
            c.line([(x0, y0), (x1, y1)], 7, (40, 40, 90, 255))
            c.line([(x0 - 6, y0 + 8), (x1 + 6, y0 + 20)], 4, (40, 40, 90, 255))
    if "flag" in extra:         # Eckfahne in der Hand
        c.line([(262, 400), (270, 120)], 8, OUT)
        c.poly([(270, 120), (318, 138), (270, 160)], (255, 214, 60, 255), ow=4)
    if "chain" in extra:        # Goldkette
        c.arc((112, 232, 208, 330), 20, 160, 7, (255, 200, 46, 255))
        c.ell(160, 330, 10, 10, (255, 200, 46, 255), ow=3)
    if "mega" in extra:         # Megafon (Capo)
        c.poly([(248, 330), (300, 296), (308, 330), (300, 364)], (240, 240, 245, 255), ow=5)
        c.rect(236, 322, 254, 338, (200, 50, 70, 255), ow=4)
    if "bag" in extra:          # Ballsack (Zeugwart)
        c.ell(262, 420, 44, 34, (150, 100, 60, 255), ow=6)
        c.line([(240, 392), (262, 372)], 6, OUT)
    if "apron" in extra:        # Schuerze (Imbiss)
        c.poly([(110, 300), (210, 300), (216, 420), (104, 420)], (250, 250, 252, 255), ow=5)
    if "captain" in extra:      # Kapitaensbinde am linken Oberarm
        c.rect(52, 296, 98, 326, (255, 214, 60, 255), r=6, ow=6)
        c.text((75, 312), "C", 26, OUT, ow=0)
    if "drum" in extra:         # Trommel vor dem Bauch + Staebe
        c.rect(88, 330, 232, 410, (200, 50, 70, 255), r=14, ow=8)
        c.rect(88, 330, 232, 352, GOLDJ, r=10, ow=6)
        c.rect(88, 388, 232, 410, GOLDJ, r=10, ow=6)
        c.line([(60, 300), (112, 332)], 8, (240, 220, 180, 255)); c.line([(260, 300), (208, 332)], 8, (240, 220, 180, 255))
    if "mic" in extra:          # Mikrofon in der Hand
        c.line([(250, 372), (262, 300)], 9, OUT); c.ell(264, 290, 16, 16, (210, 210, 225, 255), ow=6)
    if "whistle" in extra:
        c.line([(160, 262), (160, 330)], 4, OUT); c.ell(160, 336, 12, 9, (230, 230, 240, 255), ow=4)
    # Kopf
    c.ell(54, 160, 18, 22, skin, ow=6); c.ell(266, 160, 18, 22, skin, ow=6)
    c.ell(160, 150, 100, 92, skin, ow=8)
    h = spec.get("hair", "short")
    if h in ("short", "cap", "grey", "curly", "long", "beanie"):
        c.pie((62, 52, 258, 248), 180, 360, hcol if h != "grey" else (190, 190, 200), ow=6) if h not in ("cap", "beanie") else None
    if h == "long":
        c.ell(62, 190, 24, 60, hcol, ow=6); c.ell(258, 190, 24, 60, hcol, ow=6)
    if h == "curly":
        for (x, y) in ((88, 76), (130, 56), (190, 56), (232, 76)):
            c.ell(x, y, 30, 30, hcol, ow=5)
    if h == "cap":
        c.pie((60, 40, 260, 250), 180, 360, (230, 60, 70, 255), ow=7)
        c.rect(150, 128, 296, 148, (230, 60, 70, 255), r=8, ow=6)
    if h == "beanie":
        c.pie((58, 40, 262, 250), 180, 360, GOLDJ, ow=7)
        c.rect(56, 120, 264, 150, GOLD_D, r=12, ow=7)
    if "headband" in extra:
        c.rect(62, 112, 258, 130, (255, 255, 255, 255), ow=5)
    # Gesicht
    for ex in (118, 202):
        c.ell(ex, 162, 26, 28, WHITE, ow=6)
        c.ell(ex + (3 if ex > 160 else -3), 164, 9, 9, OUT)
    if "sunglasses" in extra:
        c.rect(84, 142, 156, 182, (20, 20, 30, 255), r=10, ow=5)
        c.rect(164, 142, 236, 182, (20, 20, 30, 255), r=10, ow=5)
        c.line([(156, 156), (164, 156)], 5, OUT)
    if "glasses" in extra:
        for ex in (118, 202):
            c.ell(ex, 162, 34, 34, None, ow=5)
        c.line([(152, 162), (168, 162)], 5, OUT)
    # Brauen
    if mood in ("sad", "flat"):
        c.line([(96, 128 if mood == "sad" else 126), (140, 120 if mood == "sad" else 126)], 8, hcol if h != "grey" else (150, 150, 160))
        c.line([(180, 120 if mood == "sad" else 126), (224, 128 if mood == "sad" else 126)], 8, hcol if h != "grey" else (150, 150, 160))
    if "beard" in extra:
        c.ell(160, 246, 60, 34, hcol, ow=6)
    # Mund
    DR = (90, 20, 40)
    if mood == "smile":
        c.arc((136, 190, 184, 226), 20, 160, 7)
    elif mood == "open":
        c.ell(160, 208, 24, 20, DR, ow=6)
    elif mood == "sad":
        c.arc((136, 206, 184, 240), 200, 340, 7)
    else:
        c.line([(140, 210), (180, 210)], 7, OUT)
    if "moustache" in extra:
        c.ell(138, 192, 24, 10, hcol if h != "grey" else (150, 150, 160), ow=4); c.ell(182, 192, 24, 10, hcol if h != "grey" else (150, 150, 160), ow=4)
    if "belly" in extra:
        c.ell(160, 345, 74, 58, kit["shirt"], ow=7)
    c.ell(92, 190, 14, 9, (244, 160, 160, 255)); c.ell(228, 190, 14, 9, (244, 160, 160, 255))
    return c.out()


def player_sprite(spec):
    k = repr(sorted(spec.items(), key=lambda kv: kv[0]))
    if k not in _pc:
        _pc[k] = make_player(spec)
    return _pc[k]


# Die Stammspieler (Kader)
CAST = {
    "sabine": dict(kit="keeper", num=1, skin=0, hair="short", hcol=(170, 100, 60), extra=["glasses"], mood="flat"),
    "oemer": dict(kit="home", num=9, skin=2, hair="short", hcol=(30, 22, 20), mood="open"),
    "kalle": dict(kit="home", num=5, skin=1, hair="bald", extra=["belly", "moustache"], boots="gummi", mood="smile", hcol=(110, 70, 40)),
    "tim": dict(kit="home", num=14, skin=0, hair="curly", hcol=(220, 160, 60), mood="open"),
    "jonas": dict(kit="home", num=7, skin=3, hair="cap", mood="smile"),
    "manni": dict(kit="coach", num=None, skin=0, hair="grey", extra=["moustache", "whistle", "glasses"], mood="open", hcol=(150, 150, 160)),
    "gegner": dict(kit="away", num=10, skin=1, hair="short", mood="flat", hcol=(40, 30, 20)),
    "gegner2": dict(kit="away", num=4, skin=0, hair="long", mood="open", hcol=(200, 150, 70)),
    "kartoffel": dict(kit="potato", num=None, skin=0, hair="bald", mood="open", extra=["scarf"]),
    "marco": dict(kit="home", num=11, skin=1, hair="short", hcol=(30, 22, 20), mood="open"),
    "ahmad": dict(kit="home", num=None, skin=2, hair="short", hcol=(28, 22, 22), extra=["scarf", "beard", "moustache"], mood="smile"),
    "toni": dict(kit="ultra", num=None, skin=1, hair="short", hcol=(24, 20, 20), extra=["scarf"], mood="open"),
    "ben": dict(kit="coach", num=None, skin=0, hair="short", hcol=(110, 74, 46), extra=["whistle"], mood="smile"),
    "rob": dict(kit="home", num=10, skin=0, hair="curly", hcol=(248, 232, 160), extra=["tape", "highsocks"], mood="smile"),
    "rob_k": dict(kit="home", num=10, skin=0, hair="curly", hcol=(248, 232, 160), extra=["tape", "highsocks", "captain"], mood="smile"),
    "jonas_t": dict(kit="home", num=7, skin=3, hair="cap", extra=["drum"], mood="smile"),
    "liam": dict(kit="civil", num=None, skin=2, hair="short", hcol=(60, 40, 30), extra=["mic", "headband"], mood="open"),
    "kxrlian": dict(kit="home", num=77, skin=1, hair="short", hcol=(24, 20, 20), extra=["headband", "tattoo", "highsocks"], mood="open"),
    "sebbo": dict(kit="civil", num=None, skin=0, hair="cap", mood="smile"),
    "hans": dict(kit="home", num=99, skin=2, hair="beanie", mood="smile"),
    "ref1": dict(kit="ref", num=None, skin=1, hair="bald", extra=["whistle"], mood="flat"),
    "ref2": dict(kit="ref", num=None, skin=0, hair="short", hcol=(110, 74, 46), extra=["flag"], mood="flat"),
    "luisa": dict(kit="coach", num=None, skin=1, hair="long", hcol=(90, 54, 30), mood="smile"),
    "mika": dict(kit="steward", num=None, skin=0, hair="short", hcol=(60, 40, 30), mood="smile"),
    "vipolo": dict(kit="civil", num=None, skin=3, hair="curly", hcol=(30, 22, 20), extra=["flag"], mood="open"),
    "gkeeper": dict(kit="away2", num=1, skin=0, hair="short", hcol=(60, 40, 30), mood="flat", arms="up"),
    "gegner3": dict(kit="away", num=7, skin=2, hair="short", hcol=(30, 22, 20), mood="flat"),
    "rocco": dict(kit="home", num=17, skin=1, hair="curly", hcol=(255, 205, 60), extra=["sunglasses", "chain", "highsocks"], mood="smile"),
    "lennox": dict(kit="ultra", num=None, skin=0, hair="short", hcol=(90, 60, 40), extra=["scarf", "mega"], mood="open"),
    "jelle": dict(kit="ultra", num=None, skin=2, hair="short", hcol=(30, 22, 20), extra=["scarf"], mood="open"),
    "maxprvt": dict(kit="keeper", num=12, skin=1, hair="long", hcol=(60, 40, 30), mood="flat"),
    "niklas": dict(kit="steward", num=None, skin=0, hair="short", hcol=(110, 74, 46), extra=["bag"], mood="smile"),
    "verox": dict(kit="civil", num=None, skin=1, hair="short", hcol=(24, 20, 20), extra=["apron"], mood="smile"),
    "romeo": dict(kit="home", num=6, skin=0, hair="short", hcol=(110, 74, 46), mood="smile"),
    "domme": dict(kit="home", num=8, skin=2, hair="short", hcol=(30, 22, 20), mood="open"),
    "tim5": dict(kit="home", num=14, skin=0, hair="curly", hcol=(220, 160, 60), mood="open"),
    "jeremy": dict(kit="home", num=11, skin=3, hair="short", hcol=(24, 20, 20), extra=["headband"], mood="open"),
    "ref": dict(kit="ref", num=None, skin=1, hair="bald", extra=["whistle"], mood="flat"),
}


# ----------------------------------------------------------------- Zuschauer
def _seats():
    rnd = random.Random(21)
    seats = []
    rows = [(690, 0.82, 60), (790, 0.9, 64), (890, 1.0, 66), (985, 1.1, 70)]
    for ri, (y, sc, sp) in enumerate(rows):
        x = 30 + (ri % 2) * sp * 0.5
        while x < W - 20:
            seats.append((x + rnd.randint(-6, 6), y + rnd.randint(-6, 6), sc, rnd.randint(0, 11), rnd.random()))
            x += sp
    order = list(range(len(seats)))
    rnd.shuffle(order)
    return seats, order


SEATS, ORDER = _seats()
_fan = {}
FAN_COLS = [(LILA, GOLDJ), (GOLDJ, LILA), (LILA_D, WHITE), (GOLDJ, LILA_D), (LILA, WHITE), ((230, 230, 240), LILA)]


def fan_sprite(var, up):
    k = (var, up)
    if k not in _fan:
        rnd = random.Random(var * 7 + 3)
        body, scarf = FAN_COLS[var % len(FAN_COLS)]
        skin = SKINS[var % 5 if var % 3 else (var // 3) % 5]
        c = Cv(100, 130, S=2)
        if up:
            c.line([(26, 92), (14, 52)], 12, OUT); c.line([(74, 92), (86, 52)], 12, OUT)
            c.line([(26, 92), (14, 52)], 8, body); c.line([(74, 92), (86, 52)], 8, body)
            c.ell(13, 48, 8, 8, skin, ow=3); c.ell(87, 48, 8, 8, skin, ow=3)
        c.rect(22, 84, 78, 128, body, r=14, ow=5)
        c.rect(32, 84, 68, 98, scarf, r=6, ow=4)
        c.ell(50, 56, 28, 28, skin, ow=5)
        if var % 3 == 0:
            c.pie((22, 22, 78, 76), 180, 360, scarf, ow=5)
            c.rect(22, 44, 78, 54, scarf, r=4, ow=4)
        elif var % 3 == 1:
            c.pie((22, 24, 78, 76), 180, 360, (60 + rnd.randint(0, 80), 40, 30), ow=4)
        c.ell(40, 58, 4, 5, OUT); c.ell(60, 58, 4, 5, OUT)
        if up:
            c.ell(50, 72, 8, 7, (90, 20, 40, 255), ow=3)
        else:
            c.arc((40, 64, 60, 78), 20, 160, 3)
        _fan[k] = c.out()
    return _fan[k]


def draw_crowd(base, level, t, cheer=False, ghost=False):
    """level 0..1: Anteil der besetzten Plaetze. ghost: freie Plaetze als gestrichelte Silhouetten."""
    n = int(round(max(0.0, min(1.0, level)) * len(SEATS)))
    occ = set(ORDER[:n])
    for idx in sorted(range(len(SEATS)), key=lambda i: (SEATS[i][1], SEATS[i][0])):
        x, y, sc, var, ph = SEATS[idx]
        if idx in occ:
            up = cheer and math.sin(t * 9 + ph * 6.28) > -0.2
            sp = fan_sprite(var, up)
            jump = (12 * abs(math.sin(t * 8 + ph * 6.28))) if cheer else (3 * math.sin(t * 2 + ph * 6))
            w, h = int(sp.width * 0.62 * sc), int(sp.height * 0.62 * sc)
            key = (var, up, sc)
            if key not in draw_crowd.rs:
                draw_crowd.rs[key] = sp.resize((w, h), Image.BILINEAR)
            im = draw_crowd.rs[key]
            base.paste(im, (int(x - im.width / 2), int(y - im.height + 40 - jump)), im)
        elif ghost:
            g = draw_crowd.ghost.get(sc)
            if g is None:
                c = Cv(70, 90)
                c.ell(35, 28, 20, 20, (255, 255, 255, 40), ow=3, oc=(255, 255, 255, 130))
                c.rect(12, 50, 58, 88, (255, 255, 255, 40), r=12, ow=3, oc=(255, 255, 255, 130))
                c.text((35, 30), "?", 24, (255, 255, 255, 200), ow=0)
                g = draw_crowd.ghost[sc] = c.out().resize((int(70 * sc), int(90 * sc)), Image.BILINEAR)
            base.paste(g, (int(x - g.width / 2), int(y - g.height + 40)), g)


draw_crowd.rs = {}
draw_crowd.ghost = {}


def goal_sprite(w=460):
    h = int(w * 0.46)
    c = Cv(460, 212)
    for x in range(30, 440, 22):
        c.line([(x, 20), (x, 200)], 2, (225, 225, 240, 255), cap=False)
    for y in range(30, 200, 22):
        c.line([(20, y), (440, y)], 2, (225, 225, 240, 255), cap=False)
    c.rect(10, 10, 450, 22, (250, 250, 252, 255), ow=5)
    c.rect(10, 10, 24, 204, (250, 250, 252, 255), ow=5)
    c.rect(436, 10, 450, 204, (250, 250, 252, 255), ow=5)
    im = c.out()
    return im if w == 460 else im.resize((w, h), Image.LANCZOS)


def football(size=80):
    c = Cv(100, 100)
    c.ell(50, 50, 42, 42, WHITE, ow=6)
    c.poly([(50, 30), (66, 42), (60, 62), (40, 62), (34, 42)], OUT)
    for (x, y) in ((50, 12), (84, 40), (72, 78), (28, 78), (16, 40)):
        c.line([(50 + (x - 50) * 0.4, 50 + (y - 50) * 0.4), (x, y)], 4, OUT)
    return c.out().resize((size, size), Image.LANCZOS)


if __name__ == "__main__":
    import sys
    for n, f in (("huegel", bg_huegel), ("acker", bg_acker)):
        f().save(f"../../work/fc_bg_{n}.png")
    b = bg_huegel().convert("RGBA")
    draw_crowd(b, 0.7, 0.0, False)
    b.save("../../work/fc_crowd.png")


# ----------------------------------------------------------------- Bobby, die fette Katze (Maskottchen)
ORANGE = (240, 150, 60)
ORANGE_D = (205, 112, 34)
CREAM = (255, 226, 186)


def make_bobby(blink=False, mood="lazy"):
    c = Cv(800, 700)
    # Schwanz
    c.line([(640, 560), (725, 500), (735, 380), (690, 330)], 58, OUT)
    c.line([(640, 560), (725, 500), (735, 380), (690, 330)], 42, ORANGE)
    for (x, y) in ((728, 440), (722, 395)):
        c.line([(x - 22, y), (x + 22, y)], 10, ORANGE_D, cap=False)
    # Hinterpfoten
    c.ell(255, 640, 86, 46, ORANGE, ow=10)
    c.ell(545, 640, 86, 46, ORANGE, ow=10)
    # riesiger Koerper
    c.ell(400, 470, 318, 200, ORANGE, ow=12)
    c.ell(400, 530, 215, 128, CREAM, ow=0)
    for (x0, y0, x1, y1) in ((120, 430, 175, 440), (112, 480, 170, 492), (125, 530, 182, 540),
                             (680, 430, 625, 440), (688, 480, 630, 492), (675, 530, 618, 540)):
        c.line([(x0, y0), (x1, y1)], 14, ORANGE_D, cap=True)
    # Vorderpfoten
    c.ell(305, 612, 62, 40, CREAM, ow=9)
    c.ell(495, 612, 62, 40, CREAM, ow=9)
    for px in (285, 305, 325, 475, 495, 515):
        c.line([(px, 600), (px, 626)], 5, OUT, cap=False)
    # Kopf
    c.poly([(205, 190), (222, 52), (340, 120)], ORANGE, ow=10)
    c.poly([(595, 190), (578, 52), (460, 120)], ORANGE, ow=10)
    c.poly([(228, 160), (236, 88), (296, 126)], (244, 150, 160, 255))
    c.poly([(572, 160), (564, 88), (504, 126)], (244, 150, 160, 255))
    c.ell(400, 262, 222, 166, ORANGE, ow=12)
    c.ell(232, 318, 78, 62, ORANGE, ow=0)
    c.ell(568, 318, 78, 62, ORANGE, ow=0)
    c.ell(232, 330, 52, 38, CREAM)
    c.ell(568, 330, 52, 38, CREAM)
    # Tabby-Streifen auf der Stirn und den Wangen
    for (x0, y0, x1, y1) in ((400, 112, 400, 168), (350, 122, 358, 170), (450, 122, 442, 170)):
        c.line([(x0, y0), (x1, y1)], 14, ORANGE_D)
    for (x0, y0, x1, y1) in ((196, 262, 238, 270), (192, 298, 236, 300), (604, 262, 562, 270), (608, 298, 564, 300)):
        c.line([(x0, y0), (x1, y1)], 11, ORANGE_D)
    # Augen: grosse runde Augen mit traegen Lidern
    for ex in (318, 482):
        c.ell(ex, 262, 50, 54, WHITE, ow=9)
        if blink:
            c.rect(ex - 52, 232, ex + 52, 270, ORANGE)
            c.line([(ex - 46, 262), (ex + 46, 262)], 10, OUT)
            continue
        c.ell(ex + 4, 272, 22, 26, OUT)
        c.ell(ex - 2, 264, 7, 7, WHITE)
        if mood == "lazy":
            c.rect(ex - 54, 204, ex + 54, 252, ORANGE)
            c.line([(ex - 50, 252), (ex + 50, 252)], 10, OUT)
    # Nase, Maul, Schnurrhaare
    c.poly([(380, 308), (420, 308), (400, 332)], (244, 130, 150, 255), ow=6)
    c.line([(400, 332), (400, 350)], 6, OUT)
    c.arc((356, 336, 400, 372), 20, 170, 6)
    c.arc((400, 336, 444, 372), 10, 160, 6)
    for (x0, y0, x1, y1) in ((330, 330, 150, 300), (330, 346, 140, 346), (330, 360, 156, 392),
                             (470, 330, 650, 300), (470, 346, 660, 346), (470, 360, 644, 392)):
        c.line([(x0, y0), (x1, y1)], 5, OUT)
    # Vereinshalstuch mit Glocke
    c.ell(400, 412, 205, 46, LILA, ow=9)
    for x in range(250, 560, 62):
        c.rect(x, 380, x + 26, 440, GOLDJ)
    c.ell(400, 412, 205, 46, None, ow=9)
    c.ell(400, 470, 28, 28, GOLDJ, ow=7)
    c.line([(400, 446), (400, 492)], 5, GOLD_D, cap=False)
    return c.out()


_bobby = {}


def bobby_sprite(blink=False, mood="lazy"):
    k = (blink, mood)
    if k not in _bobby:
        _bobby[k] = make_bobby(blink, mood)
    return _bobby[k]


# ----------------------------------------------------------------- Bobby v2 (nach Foto): weisse Katze mit dunklen Tigerflecken
B_WHITE = (252, 250, 248)
B_SH = (228, 226, 232)
B_DK = (78, 70, 70)
B_DK2 = (112, 100, 96)
B_BR = (116, 98, 84)
B_EYE = (170, 160, 62)


def make_bobby_v2(blink=False, mood="lazy"):
    c = Cv(800, 700)
    # Schwanz: grau-getigert mit dunklen Ringen
    pts = [(640, 560), (725, 500), (735, 380), (690, 330)]
    c.line(pts, 58, OUT)
    c.line(pts, 42, (132, 120, 116))
    for (x, y) in ((728, 470), (730, 430), (724, 392), (706, 356)):
        c.line([(x - 22, y), (x + 22, y)], 10, B_DK, cap=False)
    # Hinterpfoten (weiss)
    c.ell(255, 640, 86, 46, B_WHITE, ow=10)
    c.ell(545, 640, 86, 46, B_WHITE, ow=10)
    # Koerper (weiss) + Schattierung
    c.ell(400, 470, 318, 200, B_WHITE, ow=0)
    c.ell(400, 565, 235, 98, B_SH)
    # dunkle Flecken (Schulter links, Flanke rechts, Huefte links unten)
    c.ell(168, 438, 74, 82, B_DK)
    c.ell(618, 548, 74, 100, B_DK)
    c.ell(206, 566, 72, 54, B_DK)
    c.ell(640, 440, 52, 42, B_DK)
    for (x0, y0, x1, y1) in ((120, 410, 176, 400), (125, 450, 190, 442), (610, 500, 664, 520), (604, 556, 668, 570), (176, 556, 234, 566)):
        c.line([(x0, y0), (x1, y1)], 8, B_DK2, cap=True)
    c.ell(400, 470, 318, 200, None, ow=12)
    # Vorderpfoten (weiss)
    c.ell(305, 612, 62, 40, B_WHITE, ow=9)
    c.ell(495, 612, 62, 40, B_WHITE, ow=9)
    for px in (285, 305, 325, 475, 495, 515):
        c.line([(px, 600), (px, 626)], 5, (150, 140, 140, 255), cap=False)
    # Ohren (braun-getigert)
    c.poly([(205, 190), (222, 52), (340, 120)], B_BR, ow=10)
    c.poly([(595, 190), (578, 52), (460, 120)], B_BR, ow=10)
    c.poly([(228, 160), (236, 88), (296, 126)], (236, 150, 160, 255))
    c.poly([(572, 160), (564, 88), (504, 126)], (236, 150, 160, 255))
    # Kopf: dunkle Maske, weisse Blesse, weisse Schnauze
    c.ell(400, 262, 222, 166, B_DK, ow=0)
    c.poly([(400, 104), (346, 196), (326, 300), (474, 300), (454, 196)], B_WHITE)
    c.ell(400, 330, 128, 86, B_WHITE)
    c.ell(560, 318, 76, 62, B_WHITE)
    c.ell(400, 262, 222, 166, None, ow=12)
    for (x0, y0, x1, y1) in ((300, 128, 316, 176), (254, 150, 284, 190), (520, 124, 502, 172), (172, 288, 214, 300), (180, 322, 222, 326)):
        c.line([(x0, y0), (x1, y1)], 12, B_DK2)
    # Augen: olivgruene Iris, grosse Pupille, traege dunkle Lider
    for ex in (318, 482):
        c.ell(ex, 262, 50, 54, WHITE, ow=9)
        if blink:
            c.rect(ex - 52, 232, ex + 52, 270, B_DK)
            c.line([(ex - 46, 262), (ex + 46, 262)], 10, OUT)
            continue
        c.ell(ex + 2, 268, 36, 38, B_EYE)
        c.ell(ex + 2, 270, 17, 28, OUT)
        c.ell(ex - 6, 260, 7, 7, WHITE)
        if mood == "lazy":
            c.rect(ex - 54, 204, ex + 54, 250, B_DK)
            c.line([(ex - 50, 250), (ex + 50, 250)], 10, OUT)
    # Nase mit braunem Fleck, Maul, Schnurrhaare
    c.poly([(380, 306), (420, 306), (400, 330)], (240, 140, 156, 255), ow=6)
    c.ell(364, 318, 15, 11, (120, 92, 70, 255))
    c.line([(400, 330), (400, 348)], 6, OUT)
    c.arc((356, 334, 400, 370), 20, 170, 6)
    c.arc((400, 334, 444, 370), 10, 160, 6)
    for (x0, y0, x1, y1) in ((330, 330, 150, 300), (330, 346, 140, 346), (330, 360, 156, 392),
                             (470, 330, 650, 300), (470, 346, 660, 346), (470, 360, 644, 392)):
        c.line([(x0, y0), (x1, y1)], 4, (60, 52, 56, 255))
    # Vereinshalstuch mit Glocke
    c.ell(400, 412, 205, 46, LILA, ow=9)
    for x in range(250, 560, 62):
        c.rect(x, 380, x + 26, 440, GOLDJ)
    c.ell(400, 412, 205, 46, None, ow=9)
    c.ell(400, 470, 28, 28, GOLDJ, ow=7)
    c.line([(400, 446), (400, 492)], 5, GOLD_D, cap=False)
    return c.out()


make_bobby = make_bobby_v2
_bobby.clear()


# ----------------------------------------------------------------- Tribuene in Reihen: genau so viele Figuren wie Fans
ROWS3 = [(752, 0.46), (872, 0.50), (984, 0.55)]      # (Standlinie, Groesse) hinten -> vorn, passend zu den 3 Stufen
_rowsc = {}
_grandma = {}


def grandma_sprite(up=False):
    k = up
    if k not in _grandma:
        c = Cv(100, 130, S=2)
        if up:
            c.line([(24, 92), (10, 48)], 12, OUT); c.line([(24, 92), (10, 48)], 8, (196, 160, 226, 255))
            c.ell(9, 44, 8, 8, SKINS[0], ow=3)
        c.rect(22, 84, 78, 128, (196, 160, 226, 255), r=14, ow=5)
        c.rect(40, 84, 60, 128, (232, 214, 246, 255), ow=0)
        c.ell(50, 56, 28, 28, SKINS[0], ow=5)
        c.ell(50, 36, 31, 22, (222, 222, 232, 255), ow=4)          # graue Hochsteckfrisur
        c.ell(50, 20, 14, 12, (222, 222, 232, 255), ow=4)
        for ex in (40, 60):
            c.ell(ex, 58, 9, 9, WHITE, ow=3)
            c.ell(ex, 58, 3, 3, OUT)
        c.line([(49, 58), (51, 58)], 3, OUT)
        c.arc((40, 64, 60, 78), 20, 160, 3)
        _grandma[k] = c.out()
    return _grandma[k]


def seat_layout(total):
    per = max(23, -(-max(total, 1) // 3))
    sp = (W - 80) / per
    rows = []
    for r, (yb, sc) in enumerate(ROWS3):
        off = (sp / 2 if r == 1 else 0) * 0.0
        rows.append([(40 + sp * (i + 0.5) + off, yb, sc, i) for i in range(per)])
    order = []
    for r in (2, 1, 0):                       # vorn zuerst, in jeder Reihe von der Mitte nach aussen
        idxs = sorted(range(per), key=lambda i: (abs(i - (per - 1) / 2), i))
        order += [(r, i) for i in idxs]
    return per, rows, order


def draw_rows(base, count, t, cheer=False, wave=False, seats=None):
    count = int(round(count))
    per, rows, order = seat_layout(seats if seats else count)
    filled = set(order[:count])
    for r in range(3):
        for (x, yb, sc, i) in rows[r]:
            if (r, i) not in filled:
                continue
            special = (r == 2 and i == per // 2)
            var = (r * 7 + i * 5) % 12
            up = (cheer and math.sin(t * 9 + i * 1.7 + r) > -0.2) or (special and wave)
            sp = grandma_sprite(up) if special else fan_sprite(var, up)
            s2 = sc * 1.15 * (1.25 if special else 1.0)
            key = (special, var, up, round(s2, 3))
            if key not in _rowsc:
                _rowsc[key] = sp.resize((int(sp.width * s2), int(sp.height * s2)), Image.BILINEAR)
            im = _rowsc[key]
            jump = (7 * abs(math.sin(t * 8 + i * 0.9 + r))) if (cheer or (special and wave)) else 0
            base.paste(im, (int(x - im.width / 2), int(yb - im.height + 8 - jump)), im)
