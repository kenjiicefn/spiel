# -*- coding: utf-8 -*-
"""Zeichen-Grundlagen: Palette (Dunkelblau/Lila/Cyan), Schriften, Figuren und Kulissen (Flat-2D, supersampled)."""
import math, os
from PIL import Image, ImageDraw, ImageFont

W, H = 1080, 1920
INK = (14, 12, 38)
NAVY = (18, 24, 66)
NAVY_L = (34, 46, 112)
VIOLET = (110, 70, 230)
VIOLET_D = (70, 44, 160)
CYAN = (70, 225, 255)
MINT = (60, 230, 160)
RED = (255, 80, 96)
GOLD = (255, 205, 70)
WHITE = (246, 247, 255)
PINK = (255, 120, 190)

_FONTS = {"blk": "/usr/share/fonts/opentype/inter/Inter-Black.otf",
          "bold": "/usr/share/fonts/opentype/inter/Inter-Bold.otf",
          "mono": "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"}
_fc = {}


def font(name, size):
    k = (name, int(size))
    if k not in _fc:
        p = _FONTS[name]
        _fc[k] = ImageFont.truetype(p, int(size)) if os.path.exists(p) else ImageFont.load_default(int(size))
    return _fc[k]


class Cv:
    """Zeichenflaeche mit 2x Supersampling."""
    def __init__(self, w, h, S=2, bg=(0, 0, 0, 0)):
        self.w, self.h, self.S = w, h, S
        self.im = Image.new("RGBA", (w * S, h * S), bg)
        self.d = ImageDraw.Draw(self.im)

    def P(self, pts):
        return [(x * self.S, y * self.S) for x, y in pts]

    def rect(self, x0, y0, x1, y1, fill=None, r=0, ow=0, oc=INK):
        S = self.S
        b = [x0 * S, y0 * S, x1 * S, y1 * S]
        if fill is not None and len(fill) == 4 and fill[3] < 255:      # halbtransparent: echt mischen
            lay = Image.new("RGBA", self.im.size, (0, 0, 0, 0))
            ImageDraw.Draw(lay).rounded_rectangle(b, max(0, r * S), fill=fill)
            self.im.alpha_composite(lay)
            return
        if r:
            self.d.rounded_rectangle(b, r * S, fill=fill, outline=oc if ow else None, width=ow * S)
        else:
            self.d.rectangle(b, fill=fill, outline=oc if ow else None, width=ow * S)

    def ell(self, cx, cy, rx, ry, fill=None, ow=0, oc=INK):
        S = self.S
        self.d.ellipse([(cx - rx) * S, (cy - ry) * S, (cx + rx) * S, (cy + ry) * S], fill=fill,
                       outline=oc if ow else None, width=ow * S)

    def poly(self, pts, fill=None, ow=0, oc=INK):
        self.d.polygon(self.P(pts), fill=fill, outline=None)
        if ow:
            self.d.line(self.P(list(pts) + [pts[0]]), fill=oc, width=ow * self.S, joint="curve")

    def line(self, pts, fill=INK, w=4):
        self.d.line(self.P(pts), fill=fill, width=int(w * self.S), joint="curve")

    def arc(self, box, a0, a1, fill=INK, w=4):
        S = self.S
        self.d.arc([v * S for v in box], a0, a1, fill=fill, width=int(w * S))

    def text(self, xy, s, size, fill=WHITE, anchor="mm", f="blk", ow=0, oc=INK):
        S = self.S
        self.d.text((xy[0] * S, xy[1] * S), s, font=font(f, size * S), fill=fill, anchor=anchor,
                    stroke_width=ow * S, stroke_fill=oc)

    def out(self):
        return self.im.resize((self.w, self.h), Image.LANCZOS)


def vgrad(c, y0, y1, ca, cb, x0=0, x1=None):
    x1 = x1 or c.w
    for y in range(int(y0), int(y1)):
        t = (y - y0) / max(1, y1 - y0)
        col = tuple(int(ca[i] + (cb[i] - ca[i]) * t) for i in range(3))
        c.rect(x0, y, x1, y + 1, col)


# ===================================================================== FIGUREN
OUTLINE = 7


def _face(c, cx, cy, face, mouth, blink, eye_col=INK, skin_d=(205, 150, 115)):
    """Gesicht: face = neutral|worry|shock|joy|smirk|angry, mouth = 0/1/2 (zu/halb/auf)."""
    ex = 40
    for sgn in (-1, 1):
        x = cx + sgn * ex
        if blink:
            c.line([(x - 15, cy), (x + 15, cy)], eye_col, 6)
        else:
            rr = 17 if face != "shock" else 21
            c.ell(x, cy, rr, rr + 3, WHITE, 5)
            dx = {"shock": 0, "worry": 0, "angry": 0}.get(face, 3)
            c.ell(x + dx, cy + 2, 7 if face != "shock" else 5, 9 if face != "shock" else 6, eye_col)
    # Brauen
    by = cy - 38
    if face == "worry":
        c.line([(cx - ex - 20, by + 8), (cx - ex + 18, by - 6)], INK, 8)
        c.line([(cx + ex + 20, by + 8), (cx + ex - 18, by - 6)], INK, 8)
    elif face == "angry":
        c.line([(cx - ex - 20, by - 8), (cx - ex + 18, by + 8)], INK, 8)
        c.line([(cx + ex + 20, by - 8), (cx + ex - 18, by + 8)], INK, 8)
    elif face == "shock":
        c.line([(cx - ex - 18, by - 12), (cx - ex + 18, by - 12)], INK, 8)
        c.line([(cx + ex + 18, by - 12), (cx + ex - 18, by - 12)], INK, 8)
    elif face == "joy":
        c.arc([cx - ex - 20, by - 14, cx - ex + 20, by + 14], 200, 340, INK, 8)
        c.arc([cx + ex - 20, by - 14, cx + ex + 20, by + 14], 200, 340, INK, 8)
    else:
        c.line([(cx - ex - 18, by), (cx - ex + 18, by - 3)], INK, 8)
        c.line([(cx + ex + 18, by), (cx + ex - 18, by - 3)], INK, 8)
    # Mund
    my = cy + 62
    if mouth == 0:
        if face in ("joy", "smirk"):
            c.arc([cx - 30, my - 30, cx + 30, my + 12], 20, 160, INK, 7)
        elif face in ("worry", "shock"):
            c.arc([cx - 24, my + 4, cx + 24, my + 34], 200, 340, INK, 7)
        else:
            c.line([(cx - 22, my), (cx + 22, my)], INK, 7)
    else:
        h = 14 if mouth == 1 else 30
        c.ell(cx, my + 4, 24 if mouth == 2 else 20, h, (120, 28, 52), 5)
        if mouth == 2:
            c.ell(cx, my + 20, 14, 8, (255, 120, 140))


def _nico(pose, face, mouth, blink):
    """Nico: 19, dunkle Wuschelhaare, Kopfhoerer um den Hals, dunkelblauer Hoodie mit Cyan-Kordeln, Handy."""
    S = 1
    c = Cv(620, 900)
    SK, SKD = (222, 170, 132), (196, 140, 106)
    HOODc, HOODd = (34, 44, 110), (22, 30, 80)
    cx = 310
    # Beine/Schuhe
    if pose != "bust":
        for sx in (-1, 1):
            c.rect(cx + sx * 70 - 52, 640, cx + sx * 70 + 52, 820, (60, 66, 92), r=24, ow=OUTLINE)
            c.rect(cx + sx * 70 - 64, 800, cx + sx * 70 + 66, 868, WHITE, r=28, ow=OUTLINE)
            c.rect(cx + sx * 70 - 64, 842, cx + sx * 70 + 66, 868, CYAN, r=14, ow=0)
    # Arme (hinter dem Koerper bei armsup)
    def arm(sx, up=False, phone=False, hands_head=False):
        if hands_head:
            c.poly([(cx + sx * 110, 470), (cx + sx * 150, 330), (cx + sx * 110, 250), (cx + sx * 70, 270), (cx + sx * 96, 340), (cx + sx * 60, 490)], HOODc, OUTLINE, INK)
            c.ell(cx + sx * 84, 250, 30, 30, SK, OUTLINE)
        elif up:
            c.poly([(cx + sx * 110, 470), (cx + sx * 190, 300), (cx + sx * 230, 150), (cx + sx * 175, 140), (cx + sx * 140, 290), (cx + sx * 60, 480)], HOODc, OUTLINE, INK)
            c.ell(cx + sx * 205, 125, 36, 36, SK, OUTLINE)
        elif phone:
            c.poly([(cx + sx * 120, 470), (cx + sx * 150, 600), (cx + sx * 70, 560), (cx + sx * 40, 470)], HOODc, OUTLINE, INK)
        else:
            c.poly([(cx + sx * 118, 470), (cx + sx * 160, 640), (cx + sx * 112, 660), (cx + sx * 64, 490)], HOODc, OUTLINE, INK)
            c.ell(cx + sx * 138, 666, 30, 30, SK, OUTLINE)
    if pose == "up":
        arm(-1, up=True); arm(1, up=True)
    # Koerper (Hoodie)
    c.rect(cx - 125, 400, cx + 125, 700, HOODc, r=60, ow=OUTLINE)
    c.rect(cx - 125, 640, cx + 125, 700, HOODd, r=30)
    c.rect(cx - 80, 600, cx + 80, 690, HOODd, r=26, ow=0)  # Kaenguru-Tasche
    # Kapuze hinten
    c.ell(cx, 400, 108, 62, HOODd, OUTLINE)
    # Kopfhoerer um den Hals
    c.arc([cx - 105, 340, cx + 105, 500], 10, 170, (20, 20, 30), 22)
    c.ell(cx - 100, 430, 28, 44, VIOLET, OUTLINE)
    c.ell(cx + 100, 430, 28, 44, VIOLET, OUTLINE)
    c.ell(cx - 100, 430, 12, 20, CYAN)
    c.ell(cx + 100, 430, 12, 20, CYAN)
    # Kordeln
    c.line([(cx - 28, 420), (cx - 34, 520)], CYAN, 7); c.line([(cx + 28, 420), (cx + 34, 500)], CYAN, 7)
    # Hals + Kopf
    c.rect(cx - 36, 340, cx + 36, 420, SKD, r=14)
    c.ell(cx, 250, 142, 150, SK, OUTLINE)
    # Ohren
    for sx in (-1, 1):
        c.ell(cx + sx * 140, 262, 24, 32, SK, OUTLINE)
    # Haare (dunkel, wuschelig)
    HAIR = (30, 26, 44)
    c.poly([(cx - 150, 230), (cx - 160, 150), (cx - 110, 90), (cx - 60, 70), (cx - 20, 40), (cx + 30, 62), (cx + 80, 50),
            (cx + 130, 100), (cx + 160, 170), (cx + 152, 240), (cx + 120, 190), (cx + 80, 160), (cx + 20, 178),
            (cx - 50, 150), (cx - 100, 190)], HAIR, OUTLINE, INK)
    c.poly([(cx - 40, 150), (cx - 10, 108), (cx + 24, 160)], HAIR)
    _face(c, cx, 262, face, mouth, blink)
    # Arme vorne
    if pose == "phone":
        c.poly([(cx - 118, 480), (cx - 120, 600), (cx - 40, 590), (cx - 40, 500)], HOODc, OUTLINE, INK)
        c.poly([(cx + 118, 480), (cx + 120, 600), (cx + 40, 590), (cx + 40, 500)], HOODc, OUTLINE, INK)
        c.rect(cx - 62, 520, cx + 62, 700, (28, 30, 50), r=18, ow=OUTLINE)
        c.rect(cx - 52, 534, cx + 52, 686, (40, 70, 160), r=10)
        pts = [(cx - 44, 660), (cx - 22, 640), (cx - 2, 652), (cx + 20, 600), (cx + 44, 556)]
        c.line(pts, MINT, 6)
        c.ell(cx - 54, 592, 26, 26, SK, OUTLINE); c.ell(cx + 54, 592, 26, 26, SK, OUTLINE)
    elif pose == "head":
        arm(-1, hands_head=True); arm(1, hands_head=True)
    elif pose == "idle":
        arm(-1); arm(1)
    elif pose == "up":
        pass
    return c.out().crop((0, 0, 620, 900))


_cache = {}


def nico(pose="idle", face="neutral", mouth=0, blink=False):
    k = ("nico", pose, face, mouth, blink)
    if k not in _cache:
        _cache[k] = _nico(pose, face, mouth, blink)
    return _cache[k]


def _kessler(pose, face, mouth, blink):
    """Frau Kessler, Vermieterin: grauer Dutt mit Lockenwicklern, Brille, gruene Strickjacke, Mahnung in der Hand."""
    c = Cv(620, 900)
    cx = 310
    SK, SKD = (240, 200, 176), (214, 166, 140)
    CARD, CARDd = (92, 150, 110), (62, 112, 82)
    # Beine
    for sx in (-1, 1):
        c.rect(cx + sx * 62 - 40, 700, cx + sx * 62 + 40, 840, (150, 130, 150), r=20, ow=OUTLINE)
        c.rect(cx + sx * 62 - 50, 820, cx + sx * 62 + 52, 872, (110, 60, 80), r=22, ow=OUTLINE)
    # Rock/Kittel
    c.poly([(cx - 150, 420), (cx + 150, 420), (cx + 190, 720), (cx - 190, 720)], (220, 120, 170), OUTLINE, INK)
    c.rect(cx - 140, 400, cx + 140, 640, CARD, r=50, ow=OUTLINE)
    for i in range(4):
        c.ell(cx, 450 + i * 44, 8, 8, (240, 230, 200))
    # Hals/Kopf
    c.rect(cx - 34, 340, cx + 34, 420, SKD, r=12)
    c.ell(cx, 250, 138, 150, SK, OUTLINE)
    for sx in (-1, 1):
        c.ell(cx + sx * 136, 268, 22, 30, SK, OUTLINE)
    # Haare: grau, Dutt, Lockenwickler
    HG = (190, 190, 205)
    c.ell(cx, 80, 62, 54, HG, OUTLINE)
    c.poly([(cx - 146, 250), (cx - 150, 150), (cx - 90, 96), (cx, 82), (cx + 90, 96), (cx + 150, 150), (cx + 146, 250),
            (cx + 110, 170), (cx, 150), (cx - 110, 170)], HG, OUTLINE, INK)
    for i, x in enumerate((-90, -30, 30, 90)):
        c.rect(cx + x - 15, 108, cx + x + 15, 160, PINK if i % 2 == 0 else CYAN, r=14, ow=5)
    _face(c, cx, 266, face, mouth, blink)
    # Brille
    for sx in (-1, 1):
        c.ell(cx + sx * 40, 266, 32, 32, None, 6, (80, 40, 90))
    c.line([(cx - 8, 266), (cx + 8, 266)], (80, 40, 90), 6)
    # Arme + Mahnung
    c.poly([(cx - 130, 450), (cx - 175, 620), (cx - 120, 640), (cx - 90, 480)], CARD, OUTLINE, INK)
    c.ell(cx - 150, 640, 28, 28, SK, OUTLINE)
    if pose == "point":
        c.poly([(cx + 130, 450), (cx + 230, 400), (cx + 250, 436), (cx + 100, 500)], CARD, OUTLINE, INK)
        c.ell(cx + 262, 410, 26, 26, SK, OUTLINE)
        c.line([(cx + 262, 410), (cx + 300, 392)], SK, 16)
    else:
        c.poly([(cx + 130, 450), (cx + 180, 560), (cx + 130, 590), (cx + 90, 490)], CARD, OUTLINE, INK)
        c.ell(cx + 160, 578, 28, 28, SK, OUTLINE)
    # Mahnung (Papier)
    c.poly([(cx + 120, 520), (cx + 250, 500), (cx + 266, 640), (cx + 130, 660)], WHITE, 5, INK)
    c.rect(cx + 150, 540, cx + 235, 556, RED, r=4); c.line([(cx + 150, 576), (cx + 240, 568)], (150, 150, 170), 5); c.line([(cx + 152, 600), (cx + 244, 592)], (150, 150, 170), 5)
    return c.out()


def kessler(pose="hold", face="angry", mouth=0, blink=False):
    k = ("kessler", pose, face, mouth, blink)
    if k not in _cache:
        _cache[k] = _kessler(pose, face, mouth, blink)
    return _cache[k]


def guru_bust(mouth=0):
    """Marco Moon: Trading-Guru im Handy-Clip (Brust-Bild), Sonnenbrille, Goldkette, enger Anzug."""
    k = ("guru", mouth)
    if k in _cache:
        return _cache[k]
    c = Cv(560, 640)
    cx = 280
    c.poly([(cx - 250, 640), (cx - 210, 440), (cx - 100, 380), (cx + 100, 380), (cx + 210, 440), (cx + 250, 640)], (24, 24, 40), OUTLINE, INK)
    c.poly([(cx - 70, 380), (cx, 520), (cx + 70, 380)], WHITE, 5, INK)
    c.poly([(cx - 24, 440), (cx, 520), (cx + 24, 440)], RED, 4, INK)
    for i in range(12):
        a = math.radians(20 + i * 12.5)
        c.ell(cx + math.cos(a) * 70 * 1.6, 410 + math.sin(a) * 60, 8, 8, GOLD)
    c.rect(cx - 36, 330, cx + 36, 400, (170, 120, 90), r=12)
    c.ell(cx, 230, 120, 140, (200, 145, 108), OUTLINE)
    c.poly([(cx - 128, 220), (cx - 120, 110), (cx - 40, 70), (cx + 60, 74), (cx + 124, 120), (cx + 130, 220), (cx + 100, 150), (cx - 90, 150)], (22, 18, 20), OUTLINE, INK)
    # Sonnenbrille
    c.rect(cx - 100, 196, cx - 8, 252, (12, 12, 20), r=20, ow=5)
    c.rect(cx + 8, 196, cx + 100, 252, (12, 12, 20), r=20, ow=5)
    c.line([(cx - 8, 214), (cx + 8, 214)], INK, 6)
    c.line([(cx - 90, 208), (cx - 60, 204)], (140, 200, 255), 4)
    # Grinsen
    h = 10 if mouth == 0 else (22 if mouth == 1 else 36)
    c.ell(cx, 304, 44, h + 4, (130, 30, 56), 5)
    c.rect(cx - 36, 292, cx + 36, 306, WHITE, r=6)
    _cache[k] = c.out()
    return _cache[k]


# ===================================================================== KULISSEN
def _stars(c, seed=3, n=40, y1=900):
    import random
    rnd = random.Random(seed)
    for _ in range(n):
        x, y = rnd.randint(0, c.w), rnd.randint(0, y1)
        c.ell(x, y, 2, 2, (200, 210, 255, 140))


def bg_room():
    """Nicos Zimmer bei Nacht: Fenster mit Skyline, Bett, Schreibtisch mit Monitor, Plakat, Mahnbriefe."""
    h = 1610
    c = Cv(W, h)
    vgrad(c, 0, h, (16, 20, 58), (26, 30, 84))
    # Rueckwand-Tapete Streifen
    for x in range(0, W, 90):
        c.rect(x, 0, x + 44, 1330, (255, 255, 255, 10))
    # Boden
    c.rect(0, 1240, W, h, (22, 18, 54))
    c.rect(0, 1236, W, 1250, (10, 8, 30))
    # Fenster
    c.rect(560, 90, 1010, 640, (8, 12, 40), r=18, ow=10)
    vgrad(c, 100, 630, (30, 20, 90), (150, 60, 150), 570, 1000)
    sky = Cv(430, 530)
    import random
    rnd = random.Random(7)
    x = 0
    while x < 430:
        bw = rnd.randint(50, 110); bh = rnd.randint(140, 400)
        sky.rect(x, 530 - bh, x + bw, 530, (14, 12, 44))
        for wy in range(530 - bh + 14, 520, 26):
            for wx in range(x + 8, x + bw - 14, 22):
                if rnd.random() < 0.45:
                    sky.rect(wx, wy, wx + 10, wy + 14, (255, 215, 120) if rnd.random() < .7 else CYAN)
        x += bw + 4
    c.im.alpha_composite(sky.out().resize((430 * 2, 530 * 2)), (570 * 2, 100 * 2))
    c.line([(785, 100), (785, 630)], (8, 12, 40), 8)
    c.line([(570, 360), (1000, 360)], (8, 12, 40), 8)
    # Schreibtisch + Monitor mit Kurs
    c.rect(480, 930, 1040, 970, (60, 44, 120), r=10, ow=OUTLINE)
    c.rect(520, 970, 560, 1236, (50, 36, 100)); c.rect(960, 970, 1000, 1236, (50, 36, 100))
    c.rect(600, 700, 940, 900, (10, 12, 30), r=16, ow=OUTLINE)
    c.rect(612, 712, 928, 888, (14, 24, 60), r=8)
    pts = [(624, 860), (680, 830), (720, 846), (770, 780), (820, 800), (870, 740), (916, 730)]
    c.line(pts, MINT, 6)
    c.rect(750, 900, 790, 930, (30, 30, 60))
    c.rect(700, 924, 840, 934, (30, 30, 60), r=4)
    # Bett
    c.rect(-40, 1000, 470, 1240, (60, 70, 160), r=30, ow=OUTLINE)
    c.rect(-40, 1000, 470, 1070, (210, 215, 240), r=30, ow=OUTLINE)
    c.rect(-40, 1060, 470, 1130, (120, 90, 220))
    # Plakat "TO THE MOON" (erfundener Trading-Spruch)
    c.rect(70, 190, 300, 480, (240, 232, 210), r=6, ow=OUTLINE)
    c.text((185, 240), "TO THE", 40, INK); c.text((185, 292), "MOON", 56, VIOLET_D)
    c.line([(110, 440), (160, 400), (190, 420), (260, 340)], RED, 8)
    c.poly([(240, 330), (270, 330), (264, 360)], RED)
    # Mahnbriefe an der Wand
    for i, (x, y, a) in enumerate([(330, 560, -4), (400, 600, 5), (470, 540, 2)]):
        c.rect(x, y, x + 70, y + 92, WHITE, r=3, ow=4)
        c.rect(x + 10, y + 12, x + 60, y + 24, RED)
    # Tuer rechts (zu)
    return c.out()


def bg_hall():
    """Treppenhaus: abgeblaettert, Flackerlampe, Tuer von Nicos Wohnung, Fussmatte."""
    h = 1610
    c = Cv(W, h)
    vgrad(c, 0, h, (36, 34, 70), (24, 20, 50))
    for y in range(0, 1300, 120):
        c.rect(0, y, W, y + 6, (255, 255, 255, 12))
    c.rect(0, 1280, W, h, (40, 34, 66))
    for x in range(0, W, 120):
        c.rect(x, 1280, x + 60, h, (50, 44, 80))
    # Tuer
    c.rect(300, 260, 800, 1300, (88, 56, 120), r=14, ow=OUTLINE)
    c.rect(340, 320, 760, 760, (70, 44, 100), r=8, ow=5)
    c.rect(340, 820, 760, 1240, (70, 44, 100), r=8, ow=5)
    c.ell(715, 800, 22, 22, GOLD, 5)
    c.ell(550, 280, 14, 14, (20, 16, 40), 4)
    c.rect(420, 150, 680, 230, (230, 230, 245), r=10, ow=OUTLINE)
    c.text((550, 190), "WOHNUNG 7", 26, INK, f="bold")
    # Fussmatte
    c.rect(380, 1290, 720, 1350, (120, 200, 190), r=10, ow=OUTLINE)
    c.text((550, 1322), "WILLKOMMEN", 28, INK)
    # Lampe
    c.line([(980, 0), (980, 180)], (20, 16, 40), 6)
    c.ell(980, 210, 46, 36, (255, 235, 150), OUTLINE)
    return c.out()


def bg_plain():
    h = 1610
    c = Cv(W, h)
    vgrad(c, 0, h, (20, 14, 66), (74, 34, 130))
    for i in range(14):
        c.rect(0, 100 + i * 110, W, 104 + i * 110, (255, 255, 255, 14))
    return c.out()


BGS = {"room": bg_room, "hall": bg_hall, "plain": bg_plain}
_bgc = {}


def get_bg(name):
    if name not in _bgc:
        _bgc[name] = BGS[name]()
    return _bgc[name]
