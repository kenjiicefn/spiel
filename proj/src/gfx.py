# -*- coding: utf-8 -*-
"""Zeichen-Grundlagen, Kulissen und Max (Flat-2D, supersampled)."""
import math
from PIL import Image, ImageDraw, ImageFont

W, H = 1080, 1920
OUT = (26, 16, 51)
WHITE = (250, 250, 252)
GOLD = (255, 200, 46)
GREEN = (61, 220, 132)
RED = (255, 77, 77)
PINK = (255, 105, 160)
MAG = (232, 53, 127)
CYAN = (110, 220, 255)
PURPLE_D = (21, 15, 51)

# Schriften: erst Windows (Arial Black / Arial Bold / Impact), sonst Linux/Mac-Ersatz, sonst eigener Ordner "fonts/"
import os as _os
_HERE = _os.path.dirname(_os.path.dirname(_os.path.abspath(__file__)))
_FALLBACK = [
    _os.path.join(_HERE, "fonts", "bold.ttf"),
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    "/Library/Fonts/Arial Bold.ttf",
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
]
FONTS = {"blk": "C:/Windows/Fonts/ariblk.ttf", "bold": "C:/Windows/Fonts/arialbd.ttf", "imp": "C:/Windows/Fonts/impact.ttf"}
_fc = {}


def _font_path(name):
    for pth in [FONTS[name]] + _FALLBACK:
        if _os.path.exists(pth):
            return pth
    return None


def font(name, size):
    k = (name, int(size))
    if k not in _fc:
        pth = _font_path(name)
        _fc[k] = ImageFont.truetype(pth, int(size)) if pth else ImageFont.load_default(int(size))
    return _fc[k]


class Cv:
    def __init__(self, w, h, S=2, bg=(0, 0, 0, 0)):
        self.w, self.h, self.S = w, h, S
        self.im = Image.new("RGBA", (w * S, h * S), bg)
        self.d = ImageDraw.Draw(self.im)

    def _p(self, pts):
        S = self.S
        return [(x * S, y * S) for x, y in pts]

    def rect(self, x0, y0, x1, y1, fill=None, r=0, ow=0, oc=OUT):
        S = self.S
        box = [x0 * S, y0 * S, x1 * S, y1 * S]
        if r:
            self.d.rounded_rectangle(box, radius=r * S, fill=fill, outline=oc if ow else None, width=ow * S)
        else:
            self.d.rectangle(box, fill=fill, outline=oc if ow else None, width=ow * S)

    def ell(self, cx, cy, rx, ry, fill=None, ow=0, oc=OUT):
        S = self.S
        self.d.ellipse([(cx - rx) * S, (cy - ry) * S, (cx + rx) * S, (cy + ry) * S], fill=fill,
                       outline=oc if ow else None, width=ow * S)

    def poly(self, pts, fill=None, ow=0, oc=OUT):
        p = self._p(pts)
        self.d.polygon(p, fill=fill)
        if ow:
            self.d.line(p + [p[0], p[1]], fill=oc, width=ow * self.S, joint="curve")

    def line(self, pts, w, fill, cap=True):
        p = self._p(pts)
        S = self.S
        self.d.line(p, fill=fill, width=int(w * S), joint="curve")
        if cap:
            for (x, y) in (p[0], p[-1]):
                self.d.ellipse([x - w * S / 2, y - w * S / 2, x + w * S / 2, y + w * S / 2], fill=fill)

    def arc(self, box, a0, a1, w, fill=OUT):
        S = self.S
        self.d.arc([box[0] * S, box[1] * S, box[2] * S, box[3] * S], a0, a1, fill=fill, width=int(w * S))

    def pie(self, box, a0, a1, fill=None, ow=0, oc=OUT):
        S = self.S
        self.d.pieslice([box[0] * S, box[1] * S, box[2] * S, box[3] * S], a0, a1, fill=fill,
                        outline=oc if ow else None, width=ow * S)

    def text(self, xy, s, size, fill=WHITE, anchor="mm", ow=0, oc=OUT, f="blk"):
        S = self.S
        self.d.text((xy[0] * S, xy[1] * S), s, font=font(f, size * S), fill=fill, anchor=anchor,
                    stroke_width=ow * S, stroke_fill=oc)

    def out(self):
        return self.im.resize((self.w, self.h), Image.LANCZOS)


def vgrad(c, y0, y1, ca, cb, x0=0, x1=None):
    x1 = x1 if x1 is not None else c.w
    n = max(1, int(y1 - y0))
    for i in range(0, n, 4):
        t = i / n
        col = tuple(int(ca[k] + (cb[k] - ca[k]) * t) for k in range(3))
        c.rect(x0, y0 + i, x1, y0 + i + 5, col + (255,))


# ----------------------------------------------------------------- Hintergruende
def bg_dark():
    c = Cv(W, H, S=1, bg=(21, 15, 51, 255))
    vgrad(c, 0, H, (22, 14, 58), (48, 28, 104))
    for i in range(14):
        for j in range(24):
            x, y = 40 + i * 80 + (j % 2) * 40, 30 + j * 80
            c.text((x, y), "€", 34, (46, 33, 98, 255), f="blk")
    return c.out().convert("RGB")


def bg_room():
    c = Cv(W, H)
    c.rect(0, 0, W, H, (43, 31, 92, 255))
    for i in range(0, W, 120):
        c.rect(i, 0, i + 60, 1500, (48, 35, 102, 255))
    c.rect(0, 1560, W, H, (122, 74, 42, 255))                       # Parkett
    for i in range(0, W, 180):
        c.rect(i, 1560, i + 3, H, (96, 56, 30, 255))
    c.rect(0, 1546, W, 1572, (28, 19, 66, 255))                      # Sockelleiste
    # Fenster
    c.rect(70, 360, 380, 800, (20, 20, 70, 255), r=18, ow=10)
    c.line([(225, 360), (225, 800)], 8, OUT)
    c.line([(70, 580), (380, 580)], 8, OUT)
    c.ell(300, 450, 36, 36, (255, 238, 170, 255), ow=0)
    for (x, y) in ((120, 430), (170, 520), (150, 700), (320, 660), (270, 740), (110, 640)):
        c.ell(x, y, 5, 5, (255, 255, 255, 255))
    # Bett
    c.rect(-40, 1380, 330, 1600, (240, 128, 60, 255), r=26, ow=10)
    c.rect(-40, 1340, 330, 1440, (250, 160, 90, 255), r=26, ow=10)
    # Schreibtisch + Monitor
    c.rect(700, 1330, 1120, 1370, (150, 98, 60, 255), r=8, ow=9)
    c.rect(760, 1370, 790, 1580, (150, 98, 60, 255), ow=9)
    c.rect(1030, 1370, 1060, 1580, (150, 98, 60, 255), ow=9)
    c.rect(730, 1070, 1080, 1290, (38, 38, 70, 255), r=16, ow=10)
    c.rect(748, 1088, 1062, 1272, (60, 220, 140, 255), r=8)
    c.text((905, 1180), "GG", 70, (20, 90, 60, 255), f="blk")
    c.rect(890, 1290, 920, 1330, (38, 38, 70, 255), ow=7)
    # Karl, die Zimmerpflanze
    c.rect(600, 1215, 690, 1330, (210, 90, 60, 255), r=10, ow=9)
    for (dx, dy, a) in ((-30, -70, 1), (0, -95, 0), (30, -70, -1)):
        c.ell(645 + dx, 1215 + dy, 26, 52, (60, 190, 90, 255), ow=7)
    c.ell(634, 1262, 5, 5, OUT)
    c.ell(656, 1262, 5, 5, OUT)
    # Poster
    c.rect(450, 380, 640, 590, (255, 214, 90, 255), r=10, ow=9)
    c.text((545, 440), "$$$", 52, OUT, f="blk")
    c.text((545, 510), "DREAM", 30, OUT, f="blk")
    c.text((545, 545), "BIG", 30, OUT, f="blk")
    # Pizza-Kartons
    c.rect(870, 1500, 1090, 1550, (230, 200, 150, 255), ow=8)
    c.rect(880, 1450, 1090, 1500, (240, 215, 170, 255), ow=8)
    return c.out().convert("RGB")


def bg_kitchen():
    c = Cv(W, H)
    c.rect(0, 0, W, H, (76, 59, 140, 255))
    for x in range(0, W, 90):
        for y in range(900, 1560, 90):
            c.rect(x, y, x + 86, y + 86, (92, 74, 160, 255))
    c.rect(0, 1520, W, H, (180, 140, 90, 255))
    c.rect(0, 1508, W, 1530, OUT)
    # Kuehlschrank
    c.rect(700, 330, 1060, 1520, (225, 230, 240, 255), r=24, ow=10)
    c.line([(700, 800), (1060, 800)], 10, OUT)
    c.rect(730, 660, 748, 760, (140, 150, 170, 255), r=6, ow=5)
    c.rect(730, 860, 748, 1000, (140, 150, 170, 255), r=6, ow=5)
    # Tisch
    c.rect(-20, 1380, 560, 1420, (150, 98, 60, 255), r=8, ow=9)
    c.rect(40, 1420, 70, 1600, (150, 98, 60, 255), ow=9)
    c.rect(440, 1420, 470, 1600, (150, 98, 60, 255), ow=9)
    c.ell(150, 1362, 60, 20, WHITE, ow=7)
    # Uhr
    c.ell(300, 420, 80, 80, WHITE, ow=10)
    c.line([(300, 420), (300, 370)], 8, OUT)
    c.line([(300, 420), (335, 435)], 8, OUT)
    # Lampe
    c.line([(540, 0), (540, 150)], 8, OUT)
    c.pie((470, 140, 610, 280), 180, 360, (255, 210, 80, 255), ow=9)
    return c.out().convert("RGB")


def bg_hall():
    c = Cv(W, H)
    c.rect(0, 0, W, H, (53, 86, 122, 255))
    for i in range(0, W, 140):
        c.rect(i, 0, i + 70, 1560, (60, 96, 134, 255))
    c.rect(0, 1560, W, H, (130, 100, 80, 255))
    c.rect(0, 1546, W, 1572, OUT)
    # Garderobe
    c.rect(60, 460, 330, 500, (150, 98, 60, 255), r=8, ow=9)
    for x in (110, 195, 280):
        c.line([(x, 500), (x, 560)], 9, OUT)
        c.ell(x, 570, 14, 14, GOLD, ow=6)
    c.rect(100, 560, 180, 840, (200, 70, 80, 255), r=14, ow=9)       # Jacke
    # Schuhe
    c.rect(60, 1450, 330, 1550, (150, 98, 60, 255), ow=9)
    c.ell(120, 1430, 50, 24, (230, 230, 240, 255), ow=7)
    c.ell(250, 1430, 50, 24, (30, 30, 50, 255), ow=7)
    return c.out().convert("RGB")


def bg_street():
    c = Cv(W, H)
    vgrad(c, 0, 1300, (255, 160, 110), (124, 77, 255))
    c.ell(820, 560, 120, 120, (255, 232, 150, 255))
    for (x, w, h, col) in ((0, 220, 760, (40, 30, 90)), (200, 180, 960, (52, 38, 112)), (370, 260, 700, (40, 30, 90)),
                           (620, 200, 880, (58, 42, 120)), (810, 270, 760, (40, 30, 90))):
        c.rect(x, 1300 - h, x + w, 1300, col + (255,))
        for yy in range(1300 - h + 40, 1260, 90):
            for xx in range(x + 30, x + w - 30, 60):
                c.rect(xx, yy, xx + 28, yy + 40, (255, 220, 130, 255) if (xx + yy) % 3 else (90, 70, 150, 255))
    c.rect(0, 1300, W, 1420, (150, 150, 170, 255))                   # Buergersteig
    c.rect(0, 1420, W, H, (70, 70, 90, 255))                         # Strasse
    c.rect(0, 1400, W, 1425, OUT)
    for x in range(0, W, 220):
        c.rect(x, 1700, x + 120, 1720, (240, 220, 120, 255))
    # Bushaltestelle
    c.rect(870, 980, 890, 1400, (90, 90, 110, 255), ow=7)
    c.ell(880, 940, 60, 60, (255, 215, 60, 255), ow=9)
    c.text((880, 940), "H", 70, OUT, f="blk")
    return c.out().convert("RGB")


def bg_pawn():
    c = Cv(W, H)
    c.rect(0, 0, W, H, (60, 42, 110, 255))
    for y in range(0, 1500, 120):
        c.rect(0, y, W, y + 6, (72, 52, 128, 255))
    c.rect(0, 1520, W, H, (110, 74, 48, 255))
    c.rect(60, 330, 1020, 450, (255, 200, 46, 255), r=18, ow=10)
    c.text((540, 390), "GOLDANKAUF  HAKAN", 66, OUT, f="blk")
    # Regal mit Zeug
    c.rect(60, 560, 400, 590, (150, 98, 60, 255), ow=8)
    c.ell(130, 520, 30, 40, (200, 70, 80, 255), ow=7)
    c.rect(200, 490, 260, 560, (80, 190, 150, 255), r=8, ow=7)
    c.rect(300, 505, 380, 560, (255, 140, 60, 255), r=8, ow=7)
    # Theke
    c.rect(-20, 1290, W + 20, 1570, (150, 98, 60, 255), ow=10)
    c.rect(20, 1250, W - 20, 1300, (180, 230, 255, 255), ow=9)
    for x in (140, 300, 460, 620, 780):
        c.ell(x, 1275, 26, 12, GOLD, ow=6)
    return c.out().convert("RGB")


def _alpha_poly(c, pts, rgba):
    layer = Image.new("RGBA", c.im.size, (0, 0, 0, 0))
    ImageDraw.Draw(layer).polygon([(x * c.S, y * c.S) for x, y in pts], fill=rgba)
    c.im = Image.alpha_composite(c.im, layer)
    c.d = ImageDraw.Draw(c.im)


def bg_verhoer():
    """Verhoerraum: kahle Wand, Spiegelglas, haengende Lampe mit Lichtkegel, Linoleumboden."""
    c = Cv(W, H)
    c.rect(0, 0, W, H, (88, 104, 110, 255))
    vgrad(c, 0, 1560, (74, 90, 98), (104, 120, 124))
    for y in range(300, 1560, 150):                                   # Fliesenfugen
        c.rect(0, y, W, y + 5, (66, 80, 86, 255))
    c.rect(0, 1560, W, H, (62, 64, 74, 255))                          # Boden
    c.rect(0, 1546, W, 1572, OUT)
    c.rect(0, 1500, W, 1546, (58, 70, 76, 255))                       # Sockelleiste
    # Spiegelglas (Einwegscheibe)
    c.rect(110, 330, 970, 900, (30, 40, 52, 255), r=16, ow=12)
    vgrad(c, 345, 885, (36, 54, 74), (64, 92, 116), 125, 955)
    for (x, y, w) in ((260, 520, 90), (770, 540, 90)):                # Beobachter hinter dem Glas
        c.ell(x, y, 44, 50, (22, 32, 46, 255))
        c.rect(x - w, y + 50, x + w, 880, (22, 32, 46, 255), r=40)
    _alpha_poly(c, [(125, 345), (330, 345), (125, 640)], (255, 255, 255, 38))
    _alpha_poly(c, [(520, 345), (700, 345), (330, 885), (150, 885)], (255, 255, 255, 22))
    c.rect(110, 330, 970, 900, None, r=16, ow=12)
    # Ueberwachungskamera oben rechts
    c.rect(850, 292, 1000, 340, (40, 44, 56, 255), r=10, ow=8)
    c.ell(990, 316, 14, 14, (255, 40, 60, 255), ow=5)
    # Lampe
    c.line([(540, 285), (540, 700)], 8, OUT, cap=False)
    _alpha_poly(c, [(500, 760), (580, 760), (1010, 1560), (70, 1560)], (255, 236, 170, 62))
    _alpha_poly(c, [(515, 760), (565, 760), (800, 1560), (280, 1560)], (255, 244, 200, 55))
    c.poly([(480, 760), (600, 760), (570, 690), (510, 690)], (150, 156, 168, 255), ow=9)
    c.ell(540, 764, 56, 14, (255, 248, 210, 255), ow=7)
    return c.out().convert("RGB")


def fg_verhoer():
    """Vordergrund: Metalltisch vor Max (deckt Beine/Bauch ab), Akte, Diktiergeraet, Wasserglas, Vignette."""
    c = Cv(W, H)
    c.poly([(0, 1640), (W, 1640), (W + 60, 1740), (-60, 1740)], (150, 158, 170, 255), ow=9)      # Tischplatte
    c.rect(-20, 1740, W + 20, H + 20, (96, 104, 118, 255), ow=9)                               # Tischfront
    c.rect(-20, 1740, W + 20, 1780, (120, 128, 142, 255))
    c.rect(-20, 1740, W + 20, 1744, OUT)
    # Akte
    c.poly([(90, 1670), (330, 1670), (350, 1720), (70, 1720)], (230, 190, 110, 255), ow=7)
    c.poly([(90, 1670), (170, 1670), (180, 1652), (110, 1652)], (230, 190, 110, 255), ow=6)
    c.text((210, 1695), "AKTE", 26, OUT, f="blk")
    # Diktiergeraet
    c.rect(800, 1664, 940, 1720, (36, 38, 48, 255), r=10, ow=7)
    c.ell(830, 1692, 9, 9, (255, 40, 60, 255))
    c.rect(850, 1684, 920, 1700, (90, 96, 110, 255), r=4)
    # Wasserglas
    c.poly([(560, 1660), (620, 1660), (612, 1722), (568, 1722)], (190, 225, 245, 150), ow=6)
    c.rect(566, 1692, 614, 1720, (150, 205, 240, 200))
    # Vignette
    _alpha_poly(c, [(0, 0), (W, 0), (W, 120), (0, 120)], (0, 0, 0, 0))
    return c.out()


def bg_auto():
    """Polizeiauto (Rueckbank-Blick): dunkler Innenraum, Seitenfenster mit Nachtstrasse, Blaulicht-Schein."""
    c = Cv(W, H)
    c.rect(0, 0, W, H, (30, 34, 46, 255))
    vgrad(c, 0, H, (26, 30, 42), (46, 50, 66))
    # Fenster mit Nachtstadt
    c.rect(90, 330, 990, 1010, (14, 20, 44, 255), r=30, ow=12)
    for (x, w, h) in ((110, 140, 380), (270, 120, 520), (400, 170, 340), (590, 130, 560), (740, 160, 420), (910, 70, 300)):
        c.rect(x, 1000 - h, x + w, 1000, (24, 30, 64, 255))
        for yy in range(1000 - h + 30, 980, 70):
            for xx in range(x + 18, x + w - 18, 40):
                if (xx * 7 + yy) % 5:
                    c.rect(xx, yy, xx + 16, yy + 26, (255, 214, 120, 255))
    _alpha_poly(c, [(90, 330), (990, 330), (990, 1010), (90, 1010)], (40, 90, 255, 55))
    _alpha_poly(c, [(90, 330), (400, 330), (90, 700)], (255, 255, 255, 30))
    c.rect(90, 330, 990, 1010, None, r=30, ow=12)
    # Gitter / Trennscheibe
    for x in range(120, 990, 90):
        c.line([(x, 1010), (x, 1180)], 7, (80, 88, 106, 255), cap=False)
    c.rect(60, 1160, 1020, 1196, (80, 88, 106, 255), ow=7)
    # Sitzbank
    c.rect(0, 1560, W, H, (46, 52, 72, 255))
    c.rect(0, 1546, W, 1572, OUT)
    return c.out().convert("RGB")


def bg_hotel():
    """Hotelzimmer bei Nacht: Bett, Nachttischlampe, Fenster mit Mond."""
    c = Cv(W, H)
    c.rect(0, 0, W, H, (60, 52, 96, 255))
    vgrad(c, 0, 1560, (52, 46, 90), (84, 70, 118))
    for x in range(0, W, 110):
        c.rect(x, 280, x + 12, 1560, (66, 58, 106, 255))
    c.rect(0, 1560, W, H, (96, 70, 62, 255))
    c.rect(0, 1546, W, 1572, OUT)
    # Fenster
    c.rect(150, 360, 520, 880, (12, 18, 44, 255), r=14, ow=12)
    c.ell(400, 520, 46, 46, (255, 240, 170, 255))
    for (x, y) in ((230, 460), (300, 640), (460, 700), (250, 780)):
        c.ell(x, y, 5, 5, (255, 255, 255, 255))
    c.line([(335, 360), (335, 880)], 8, OUT, cap=False); c.line([(150, 620), (520, 620)], 8, OUT, cap=False)
    # Vorhang
    c.poly([(120, 340), (200, 340), (190, 900), (110, 900)], (150, 60, 90, 255), ow=7)
    c.poly([(480, 340), (560, 340), (570, 900), (490, 900)], (150, 60, 90, 255), ow=7)
    # Bild
    c.rect(700, 400, 940, 560, (230, 190, 110, 255), r=8, ow=9)
    c.rect(720, 420, 920, 540, (110, 170, 200, 255))
    # Bett
    c.rect(560, 1180, 1100, 1550, (210, 214, 232, 255), r=24, ow=10)
    c.rect(560, 1180, 1100, 1260, (150, 90, 130, 255), r=24, ow=10)
    c.rect(600, 1230, 780, 1330, (255, 255, 255, 255), r=30, ow=8)
    # Nachttisch + Lampe
    c.rect(40, 1400, 300, 1560, (150, 98, 60, 255), r=8, ow=9)
    c.poly([(110, 1400), (230, 1400), (205, 1280), (135, 1280)], (255, 214, 110, 255), ow=8)
    _alpha_poly(c, [(135, 1290), (205, 1290), (330, 1560), (10, 1560)], (255, 230, 160, 40))
    return c.out().convert("RGB")


def bg_chaos():
    """Kueche nach der Hausdurchsuchung: offener Kuehlschrank, Loch in der Wand, Scherben, Absperrband."""
    base = bg_kitchen().convert("RGBA")
    c = Cv(W, H)
    # Kuehlschranktuer abgerissen / schraeg
    c.poly([(700, 330), (1060, 330), (1060, 800), (700, 800)], (40, 44, 60, 255), ow=10)
    c.poly([(690, 820), (1070, 760), (1090, 1480), (700, 1520)], (225, 230, 240, 255), ow=10)
    # Loch in der Wand mit Rissen
    c.poly([(120, 520), (300, 470), (400, 600), (330, 740), (170, 720)], (52, 38, 104, 255), ow=9)
    for (x0, y0, x1, y1) in ((300, 470, 470, 380), (400, 600, 560, 640), (170, 720, 80, 860), (120, 520, 60, 440)):
        c.line([(x0, y0), (x1, y1)], 7, OUT, cap=False)
    # umgekippter Stuhl + Scherben + Papiere am Boden
    c.rect(300, 1470, 520, 1500, (150, 98, 60, 255), r=6, ow=8)
    c.line([(320, 1500), (300, 1590)], 14, (150, 98, 60, 255)); c.line([(500, 1500), (540, 1580)], 14, (150, 98, 60, 255))
    for (x, y) in ((620, 1560), (700, 1590), (800, 1550), (900, 1600)):
        c.poly([(x, y), (x + 40, y - 14), (x + 28, y + 20)], (235, 240, 250, 255), ow=5)
    for (x, y, a) in ((120, 1560, 10), (220, 1600, -8), (860, 1480, 6)):
        c.rect(x, y, x + 120, y + 80, (245, 245, 250, 255), ow=5)
    # Absperrband
    for (y0, y1) in ((1010, 960), (1070, 1020)):
        c.poly([(-20, y0), (W + 20, y1), (W + 20, y1 + 46), (-20, y0 + 46)], (255, 214, 60, 255), ow=7)
        for xx in range(0, W + 60, 90):
            yy = y0 + (y1 - y0) * xx / W
            c.poly([(xx, yy + 4), (xx + 40, yy), (xx + 66, yy + 40), (xx + 26, yy + 44)], (30, 30, 40, 255))
    base.alpha_composite(c.out())
    return base.convert("RGB")


def bg_garage():
    """Parkhaus bei Nacht: Betondecke mit Leuchtroehren, Pfeiler, Boden mit Parkmarkierung, P-Schild."""
    c = Cv(W, H)
    c.rect(0, 0, W, H, (44, 50, 66, 255))
    vgrad(c, 0, 1010, (30, 34, 48), (66, 74, 96))
    c.rect(0, 0, W, 330, (24, 28, 40, 255))
    for x in (150, 540, 930):                                        # Leuchtroehren
        c.rect(x - 130, 338, x + 130, 358, (255, 250, 214, 255), r=8, ow=6)
    for x in (0, 380, 760):                                          # Pfeiler
        c.rect(x, 360, x + 110, 1010, (86, 94, 116, 255), ow=8)
        c.rect(x, 940, x + 110, 1010, (240, 200, 50, 255)); c.rect(x + 8, 948, x + 40, 1002, (30, 30, 40, 255))
        c.rect(x + 56, 948, x + 88, 1002, (30, 30, 40, 255))
    c.rect(0, 1010, W, H, (74, 78, 94, 255))                         # Boden
    vgrad(c, 1010, H, (82, 86, 104), (52, 56, 72))
    c.rect(0, 1004, W, 1020, OUT)
    for x in range(-60, W + 120, 270):                               # Parkmarkierungen
        c.poly([(x, 1030), (x + 22, 1030), (x - 70, 1500), (x - 100, 1500)], (240, 240, 230, 255))
    c.rect(0, 1560, W, 1580, (240, 200, 50, 255))
    c.rect(780, 380, 1000, 470, (30, 80, 170, 255), r=10, ow=7)
    c.text((890, 428), "P  3", 56, WHITE, f="blk")
    return c.out().convert("RGB")


def bg_treppenhaus():
    """Treppenhaus mit zwei Wohnungstueren (links neue Wohnung, rechts Nachbar), Gelaender, Fliesenboden."""
    c = Cv(W, H)
    c.rect(0, 0, W, H, (92, 112, 124, 255))
    vgrad(c, 0, 1100, (84, 104, 118), (118, 138, 150))
    c.rect(0, 0, W, 330, (70, 86, 100, 255))
    c.rect(0, 1040, W, 1100, (60, 74, 88, 255))                       # Sockel
    c.line([(380, 330), (380, 332)], 1, OUT)
    c.rect(300, 340, 780, 380, (255, 244, 200, 255), r=14, ow=7)      # Deckenlampe
    for (x0, num, col) in ((120, "3", (150, 98, 60)), (640, "4", (110, 82, 66))):
        c.rect(x0 - 20, 400, x0 + 320, 1100, (60, 70, 86, 255), ow=8)  # Zarge
        c.rect(x0, 420, x0 + 280, 1100, col + (255,), ow=8)
        c.rect(x0 + 30, 460, x0 + 250, 700, tuple(max(0, v - 18) for v in col) + (255,), r=10, ow=6)
        c.rect(x0 + 30, 740, x0 + 250, 1040, tuple(max(0, v - 18) for v in col) + (255,), r=10, ow=6)
        c.ell(x0 + 140, 430, 14, 14, (230, 230, 240, 255), ow=5)       # Spion
        c.ell(x0 + 238, 790, 20, 20, GOLD, ow=6)                        # Klinke
        c.rect(x0 + 90, 340, x0 + 190, 390, (240, 240, 245, 255), r=8, ow=6)
        c.text((x0 + 140, 366), num, 40, OUT, f="blk")
        c.rect(x0 + 10, 1080, x0 + 270, 1110, (140, 60, 70, 255), r=8, ow=6)   # Fussmatte
    c.rect(0, 1100, W, H, (150, 144, 138, 255))                         # Fliesen
    for x in range(0, W, 120):
        c.rect(x, 1100, x + 4, H, (120, 114, 110, 255))
    for y in range(1100, H, 120):
        c.rect(0, y, W, y + 4, (120, 114, 110, 255))
    c.rect(0, 1090, W, 1112, OUT)
    return c.out().convert("RGB")


def bg_wohnung():
    """Leeres Wohnzimmer am ersten Abend: Fenster mit Nachthimmel, kahle Gluehbirne, Umzugskartons, Matratze."""
    c = Cv(W, H)
    c.rect(0, 0, W, H, (214, 196, 168, 255))
    vgrad(c, 0, 1100, (206, 186, 156), (226, 210, 184))
    c.rect(0, 0, W, 330, (190, 170, 140, 255))
    c.rect(560, 420, 960, 900, (24, 24, 70, 255), ow=12)                # Fenster
    c.rect(570, 430, 950, 890, (36, 40, 110, 255))
    for (x, y) in ((620, 480), (700, 560), (840, 500), (900, 620), (760, 700)):
        c.ell(x, y, 5, 5, WHITE)
    c.ell(870, 540, 36, 36, (255, 240, 170, 255))
    c.line([(760, 420), (760, 900)], 12, OUT); c.line([(560, 660), (960, 660)], 12, OUT)
    c.line([(300, 330), (300, 520)], 6, OUT)
    c.ell(300, 540, 30, 34, (255, 236, 150, 255), ow=7)                 # nackte Birne
    c.rect(0, 1080, W, H, (176, 128, 84, 255))                          # Dielenboden
    for y in range(1080, H, 90):
        c.rect(0, y, W, y + 5, (140, 98, 62, 255))
    c.rect(0, 1070, W, 1092, OUT)
    # Umzugskartons
    for (x, y, w, h, lab) in ((40, 880, 300, 200, "KÜCHE"), (90, 700, 230, 180, "BÜCHER"), (360, 960, 220, 120, "MAX")):
        c.rect(x, y, x + w, y + h, (222, 176, 112, 255), ow=9)
        c.rect(x + w // 2 - 20, y, x + w // 2 + 20, y + h, (206, 158, 96, 255))
        c.text((x + w // 2 + 40, y + h // 2 + 10), lab, 34, (110, 70, 40, 255), f="blk")
    c.rect(700, 1010, 1060, 1076, (240, 236, 226, 255), r=14, ow=8)     # Matratze am Boden
    c.rect(720, 1020, 860, 1050, (200, 220, 255, 255), r=10, ow=5)
    return c.out().convert("RGB")


def bg_moebelhaus():
    """Moebelhaus: Hallenwand mit Schild, Regale mit Kartons und Preisschildern, Ausstellungssofa, Bett, Hallenboden."""
    c = Cv(W, H)
    c.rect(0, 0, W, H, (236, 226, 208, 255))
    vgrad(c, 0, 1100, (230, 218, 196), (246, 238, 222))
    c.rect(0, 0, W, 330, (60, 70, 140, 255))                           # Decke / Schildband
    c.rect(150, 345, 930, 425, (255, 200, 46, 255), r=18, ow=9)
    c.text((540, 388), "MÖBELHAUS", 62, OUT, f="blk")
    for x in (60, 1020):
        c.line([(x, 330), (x, 345)], 6, OUT)
    # Regalwand links
    c.rect(30, 470, 400, 1080, (150, 98, 60, 255), ow=9)
    for y in (610, 750, 900):
        c.rect(30, y, 400, y + 14, (110, 70, 42, 255), ow=6)
    for (x, y, w, h, col) in ((50, 520, 110, 90, (222, 176, 112)), (175, 540, 90, 70, (120, 180, 230)), (280, 510, 100, 100, (222, 176, 112)),
                              (50, 665, 130, 85, (230, 120, 110)), (200, 650, 80, 100, (222, 176, 112)), (300, 680, 85, 70, (140, 200, 140)),
                              (60, 810, 150, 90, (222, 176, 112)), (230, 800, 140, 100, (255, 214, 90)), (70, 950, 120, 130, (120, 180, 230)),
                              (220, 960, 150, 120, (222, 176, 112))):
        c.rect(x, y, x + w, y + h, col + (255,), r=6, ow=7)
    # Preisschilder
    for (x, y, txt, col) in ((210, 590, "99 €", (255, 80, 80)), (215, 735, "49 €", (255, 80, 80)), (150, 885, "79 €", (255, 80, 80))):
        c.rect(x - 60, y - 24, x + 60, y + 24, col + (255,), r=8, ow=6)
        c.text((x, y), txt, 32, WHITE, ow=4)
    # Ausstellungs-Sofa rechts (cremeweiss)
    c.rect(520, 640, 1060, 980, (244, 236, 218, 255), r=40, ow=10)           # Lehne
    c.rect(480, 860, 1080, 1030, (250, 244, 228, 255), r=30, ow=10)          # Sitz
    c.rect(450, 800, 540, 1040, (236, 226, 204, 255), r=30, ow=10)           # Armlehne links
    c.rect(1030, 800, 1100, 1040, (236, 226, 204, 255), r=30, ow=10)         # Armlehne rechts
    c.line([(780, 880), (780, 1020)], 6, (200, 188, 160))
    c.rect(560, 700, 700, 800, (230, 120, 130, 255), r=18, ow=8)              # Kissen
    c.rect(880, 700, 1010, 800, (110, 190, 220, 255), r=18, ow=8)
    c.rect(520, 1030, 560, 1075, (110, 70, 42, 255), ow=7)
    c.rect(1000, 1030, 1040, 1075, (110, 70, 42, 255), ow=7)
    # grosses Preisschild am Sofa
    c.line([(790, 440), (790, 560)], 5, OUT)
    c.rect(660, 560, 920, 660, (255, 80, 80, 255), r=14, ow=8)
    c.text((790, 598), "SOFA", 34, WHITE, ow=4)
    c.text((790, 636), "4.800 €", 40, WHITE, ow=5)
    # Hallenboden
    c.rect(0, 1100, W, H, (170, 170, 178, 255))
    for x in range(0, W, 180):
        c.rect(x, 1100, x + 4, H, (140, 140, 150, 255))
    for y in range(1100, H, 180):
        c.rect(0, y, W, y + 4, (140, 140, 150, 255))
    c.rect(0, 1090, W, 1112, OUT)
    # Leitlinie auf dem Boden
    c.rect(0, 1250, W, 1290, (255, 200, 46, 255))
    return c.out().convert("RGB")


def bg_wohnung2():
    """Eingerichtetes Wohnzimmer am Abend: Sofa, Stehlampe mit warmem Licht, Teppich, Regal, Karl, Nachthimmel im Fenster."""
    c = Cv(W, H)
    c.rect(0, 0, W, H, (222, 200, 170, 255))
    vgrad(c, 0, 1100, (214, 190, 156), (236, 216, 186))
    c.rect(0, 0, W, 330, (190, 170, 140, 255))
    # Fenster mit Vorhaengen
    c.rect(600, 420, 940, 880, (24, 24, 70, 255), ow=12)
    c.rect(610, 430, 930, 870, (36, 40, 110, 255))
    for (x, y) in ((650, 480), (720, 560), (830, 500), (890, 620), (770, 720)):
        c.ell(x, y, 5, 5, WHITE)
    c.ell(870, 530, 32, 32, (255, 240, 170, 255))
    c.line([(770, 420), (770, 880)], 10, OUT); c.line([(600, 650), (940, 650)], 10, OUT)
    c.poly([(560, 400), (650, 400), (620, 900), (560, 900)], (214, 80, 110, 255), ow=8)
    c.poly([(900, 400), (990, 400), (990, 900), (920, 900)], (214, 80, 110, 255), ow=8)
    c.line([(540, 400), (1010, 400)], 10, OUT)
    # Boden und Teppich
    c.rect(0, 1080, W, H, (176, 128, 84, 255))
    for y in range(1080, H, 90):
        c.rect(0, y, W, y + 5, (140, 98, 62, 255))
    c.rect(0, 1070, W, 1092, OUT)
    c.ell(540, 1250, 520, 120, (90, 160, 200, 255), ow=9)
    c.ell(540, 1250, 400, 80, (130, 195, 225, 255))
    # Regal links mit Buechern
    c.rect(30, 470, 330, 1080, (150, 98, 60, 255), ow=9)
    for y in (640, 820):
        c.rect(30, y, 330, y + 14, (110, 70, 42, 255), ow=6)
    for i, col in enumerate(((230, 90, 90), (90, 150, 230), (255, 214, 90), (110, 200, 140), (200, 120, 220), (255, 160, 70))):
        c.rect(50 + i * 44, 520, 50 + i * 44 + 36, 640, col + (255,), ow=6)
        c.rect(50 + i * 44, 700, 50 + i * 44 + 36, 820, tuple(reversed(col)) + (255,), ow=6)
    c.rect(60, 880, 180, 1075, (222, 176, 112, 255), ow=8)
    c.text((120, 980), "BOX", 32, (110, 70, 40, 255))
    # Sofa
    c.rect(380, 760, 1040, 1040, (92, 160, 130, 255), r=44, ow=10)           # Lehne
    c.rect(340, 900, 1070, 1070, (110, 180, 150, 255), r=34, ow=10)          # Sitz
    c.rect(310, 840, 400, 1080, (84, 150, 122, 255), r=30, ow=10)
    c.rect(1010, 840, 1100, 1080, (84, 150, 122, 255), r=30, ow=10)
    c.rect(450, 800, 580, 900, (255, 214, 90, 255), r=18, ow=8)
    c.rect(820, 800, 950, 900, (230, 120, 130, 255), r=18, ow=8)
    # Stehlampe
    c.line([(1010, 540), (1010, 1060)], 10, OUT)
    c.poly([(950, 520), (1070, 520), (1040, 440), (980, 440)], (255, 226, 130, 255), ow=8)
    # Karl, die Zimmerpflanze
    c.rect(210, 960, 290, 1070, (210, 90, 60, 255), r=10, ow=8)
    for (dx, dy) in ((-26, -64), (0, -88), (26, -64)):
        c.ell(250 + dx, 960 + dy, 22, 46, (60, 190, 90, 255), ow=6)
    c.ell(240, 1010, 5, 5, OUT); c.ell(260, 1010, 5, 5, OUT)
    # Bild an der Wand
    c.rect(360, 460, 540, 600, (255, 214, 90, 255), r=8, ow=8)
    c.text((450, 530), "HOME", 44, OUT)
    return c.out().convert("RGB")


def bg_nacht():
    """Wohnzimmer nachts nach dem Einweihungsfest: Luftschlangen, Girlande, Ballons, Becher, Pizzakarton, Kartons, Sofa, Balkontuer mit Mondlicht, Mamas Tuer, Flur."""
    import random
    rnd = random.Random(13)
    c = Cv(W, H)
    c.rect(0, 0, W, H, (214, 196, 168, 255))
    vgrad(c, 0, 1100, (200, 182, 158), (222, 204, 178))
    c.rect(0, 0, W, 330, (176, 158, 132, 255))
    # Mamas Schlafzimmertuer (links, angelehnt) und Flur-Durchgang
    c.rect(10, 420, 220, 1085, (62, 46, 40, 255), ow=9)
    c.rect(26, 436, 204, 1085, (150, 106, 70, 255), ow=8)
    c.rect(48, 470, 182, 700, (128, 88, 58, 255), r=8, ow=6)
    c.rect(48, 740, 182, 1040, (128, 88, 58, 255), r=8, ow=6)
    c.ell(178, 800, 14, 14, GOLD, ow=5)
    c.rect(250, 420, 410, 1085, (30, 28, 50, 255), ow=9)                 # dunkler Flur
    # Girlande + Luftschlangen
    c.line([(0, 372), (260, 420), (560, 380), (860, 436), (1080, 392)], 6, OUT, cap=False)
    cols = [(255, 90, 130), (255, 214, 90), (110, 190, 230), (110, 220, 140)]
    for i, x in enumerate(range(30, 1080, 74)):
        y = 384 + int(26 * math.sin(i * 0.9))
        c.poly([(x - 22, y), (x + 22, y + 6), (x, y + 62)], cols[i % 4] + (255,), ow=5)
    c.rect(270, 470, 810, 560, (255, 244, 220, 255), r=10, ow=8)           # Banner haengt schief
    c.text((540, 516), "EINWEIHUNG", 58, (200, 40, 90, 255), f="blk")
    for k in range(7):
        x0 = rnd.randint(40, 1040)
        pts = [(x0 + 30 * math.sin(j * 0.8 + k), 330 + j * 24) for j in range(rnd.randint(8, 16))]
        c.line(pts, 7, cols[k % 4] + (255,), cap=True)
    # Balkontuer rechts (Glas, Vorhang)
    c.rect(836, 410, 1068, 1090, (24, 26, 70, 255), ow=11)
    c.rect(850, 424, 1054, 1090, (58, 72, 150, 255))
    c.line([(952, 424), (952, 1090)], 9, OUT); c.line([(850, 700), (1054, 700)], 9, OUT)
    c.line([(850, 1060), (1054, 1060)], 40, (70, 60, 90, 255), cap=False)    # Gelaender draussen
    for x in range(860, 1060, 36):
        c.line([(x, 880), (x, 1060)], 6, (70, 60, 90, 255), cap=False)
    c.line([(850, 880), (1054, 880)], 10, (70, 60, 90, 255), cap=False)
    c.ell(990, 520, 28, 28, (255, 244, 190, 255))                              # Mond
    c.poly([(800, 400), (880, 400), (860, 900), (800, 900)], (214, 80, 110, 255), ow=8)
    # Boden
    c.rect(0, 1080, W, H, (168, 120, 78, 255))
    for y in range(1080, H, 90):
        c.rect(0, y, W, y + 5, (130, 90, 56, 255))
    c.rect(0, 1070, W, 1092, OUT)
    # Sofa mit Decke
    c.rect(420, 780, 800, 1040, (92, 160, 130, 255), r=44, ow=10)
    c.rect(392, 920, 830, 1086, (110, 180, 150, 255), r=34, ow=10)
    c.rect(372, 860, 450, 1086, (84, 150, 122, 255), r=26, ow=10)
    c.rect(780, 860, 858, 1086, (84, 150, 122, 255), r=26, ow=10)
    c.rect(470, 830, 580, 910, (255, 214, 90, 255), r=16, ow=8)
    c.rect(640, 840, 740, 920, (230, 120, 130, 255), r=16, ow=8)
    # Kartons und Reste vom Fest
    c.rect(30, 940, 270, 1086, (222, 176, 112, 255), ow=9)
    c.rect(130, 940, 170, 1086, (206, 158, 96, 255))
    c.rect(70, 810, 230, 940, (222, 176, 112, 255), ow=9)
    c.rect(150, 1270, 450, 1350, (240, 120, 80, 255), r=8, ow=8)               # Pizzakarton
    c.rect(170, 1286, 430, 1334, (255, 200, 120, 255), r=6)
    c.text((300, 1310), "PIZZA", 34, (200, 40, 40, 255))
    for (x, y, col) in ((630, 1160, (255, 90, 130)), (800, 1190, (110, 190, 230)), (110, 1210, (255, 214, 90)), (930, 1320, (110, 220, 140)), (520, 1400, (255, 90, 130))):
        c.ell(x, y, 48, 58, col + (255,), ow=7)
        c.ell(x - 14, y - 20, 12, 18, (255, 255, 255, 190))
        c.line([(x, y + 56), (x - 10, y + 100), (x + 6, y + 130)], 3, OUT, cap=False)
    for (x, y, rot) in ((330, 1160, 0), (560, 1260, 1), (760, 1370, 0), (200, 1460, 1)):
        if rot:
            c.rect(x - 38, y - 24, x + 38, y + 24, (230, 50, 60, 255), r=6, ow=6)
        else:
            c.poly([(x - 24, y - 40), (x + 24, y - 40), (x + 18, y + 30), (x - 18, y + 30)], (230, 50, 60, 255), ow=6)
    for k in range(70):                                                           # Konfetti
        x, y = rnd.randint(0, W), rnd.randint(1100, 1800)
        c.rect(x, y, x + 10, y + 6, cols[k % 4] + (255,))
    for k in range(18):
        x, y = rnd.randint(380, 830), rnd.randint(780, 1060)
        c.rect(x, y, x + 9, y + 6, cols[k % 4] + (255,))
    base = c.out().convert("RGB")
    # Nacht: abdunkeln, dann Lichtquellen (Mond, Flur) obendrauf
    night = Image.new("RGB", base.size, (10, 14, 44))
    base = Image.blend(base, night, 0.62)
    c2 = Cv(W, H, S=1)
    c2.poly([(850, 1086), (1054, 1086), (860, 1500), (330, 1500)], (150, 175, 255, 38))   # Mondlicht auf dem Boden
    c2.rect(850, 424, 1054, 1090, (120, 150, 235, 70))
    c2.rect(190, 1070, 214, 1086, (255, 220, 150, 90))                                       # Lichtstreifen unter Mamas Tuer
    base = base.convert("RGBA"); base.alpha_composite(c2.im)
    return base.convert("RGB")


BGS = {"nacht": bg_nacht, "moebelhaus": bg_moebelhaus, "wohnung2": bg_wohnung2, "treppenhaus": bg_treppenhaus, "wohnung": bg_wohnung, "garage": bg_garage, "chaos": bg_chaos, "auto": bg_auto, "hotel": bg_hotel, "verhoer": bg_verhoer, "dark": bg_dark, "room": bg_room, "kitchen": bg_kitchen, "hall": bg_hall, "street": bg_street, "pawn": bg_pawn}
_bgc = {}
_fgc = {}


def get_fg(name):
    if name not in _fgc:
        _fgc[name] = {"verhoer": fg_verhoer}[name]()
    return _fgc[name]


def get_bg(name):
    if name not in _bgc:
        _bgc[name] = BGS[name]()
    return _bgc[name]


# ----------------------------------------------------------------- Max
SKIN = (246, 201, 165)
SKIN_D = (226, 172, 136)
HAIR = (74, 42, 26)
BEAN = (244, 182, 58)
BEAN_D = (226, 148, 30)
HOOD = (108, 75, 208)
HOOD_D = (84, 56, 176)
JEANS = (44, 63, 122)

POSES = {
    "idle":    dict(L=((135, 820), (150, 990)), R=((565, 820), (550, 990))),
    "hold":    dict(L=((130, 800), (215, 800)), R=((570, 800), (485, 800))),
    "point":   dict(L=((135, 820), (150, 990)), R=((590, 650), (650, 500))),
    "shrug":   dict(L=((105, 770), (55, 720)), R=((595, 770), (645, 720))),
    "phone":   dict(L=((135, 820), (150, 990)), R=((565, 790), (440, 740))),
    "handshead": dict(L=((100, 560), (180, 380)), R=((600, 560), (520, 380))),
    "armsup":  dict(L=((100, 500), (115, 290)), R=((600, 500), (585, 290))),
    "carry":   dict(L=((120, 860), (260, 960)), R=((580, 860), (440, 960))),
    "clasp":   dict(L=((190, 830), (330, 770)), R=((510, 830), (370, 770))),
    "pointcam": dict(L=((135, 820), (150, 990)), R=((565, 740), (470, 560))),
}

FACES = {
    #        brows     mouth      gaze     sweat eyes
    "shock":   ("up",     "o",        (0, 0),    True,  "wide"),
    "worry":   ("worry",  "wavy",     (6, -6),   True,  "norm"),
    "deadpan": ("flat",   "flat",     (0, 4),    False, "half"),
    "scream":  ("worry",  "wide",     (0, 0),    True,  "wide"),
    "smug":    ("one",    "grin",     (8, -2),   False, "norm"),
    "think":   ("one",    "side",     (14, -14), False, "norm"),
    "joy":     ("up",     "grin_open", (0, -4),  False, "wide"),
    "sarcasm": ("one",    "smirk",    (10, 0),   False, "half"),
    "strain":  ("angry",  "grit",     (0, 6),    True,  "norm"),
    "beg":     ("worry",  "pout",     (0, -4),   False, "wide"),
}


def _brows(c, kind):
    col = HAIR
    y = 345
    if kind == "flat":
        c.line([(220, y), (320, y)], 15, col); c.line([(380, y), (480, y)], 15, col)
    elif kind == "up":
        c.line([(220, y - 22), (320, y - 32)], 15, col); c.line([(380, y - 32), (480, y - 22)], 15, col)
    elif kind == "worry":
        c.line([(220, y + 8), (320, y - 22)], 15, col); c.line([(380, y - 22), (480, y + 8)], 15, col)
    elif kind == "angry":
        c.line([(220, y - 20), (320, y + 14)], 16, col); c.line([(380, y + 14), (480, y - 20)], 16, col)
    elif kind == "one":
        c.line([(220, y), (320, y)], 15, col); c.line([(380, y - 34), (480, y - 20)], 15, col)


def _mouth(c, kind):
    x, y = 350, 530
    DR = (90, 20, 40)
    if kind == "smile":
        c.arc((300, 495, 400, 560), 20, 160, 10)
    elif kind == "flat":
        c.line([(320, y), (380, y)], 10, OUT)
    elif kind == "o":
        c.ell(x, y + 8, 30, 38, DR, ow=8)
    elif kind == "wide":
        c.ell(x, y + 10, 58, 50, DR, ow=9); c.ell(x, y + 34, 30, 16, (232, 100, 120, 255))
    elif kind == "grin":
        c.pie((285, 480, 415, 590), 0, 180, WHITE, ow=8)
    elif kind == "grin_open":
        c.ell(x, y + 14, 62, 46, DR, ow=9); c.ell(x, y + 36, 32, 16, (232, 100, 120, 255))
        c.rect(300, y - 20, 400, y - 2, WHITE)
    elif kind == "smirk":
        c.line([(318, y + 8), (372, y - 6)], 10, OUT); c.line([(372, y - 6), (386, y - 16)], 10, OUT)
    elif kind == "side":
        c.line([(330, y + 4), (385, y - 4)], 10, OUT)
    elif kind == "pout":
        c.arc((322, 520, 378, 560), 200, 340, 10)
    elif kind == "wavy":
        c.line([(305, y + 8), (328, y - 6), (350, y + 8), (372, y - 6), (395, y + 8)], 9, OUT)
    elif kind == "grit":
        c.rect(300, y - 18, 400, y + 24, WHITE, r=10, ow=8)
        c.line([(333, y - 18), (333, y + 24)], 5, OUT); c.line([(367, y - 18), (367, y + 24)], 5, OUT)
        c.line([(300, y + 3), (400, y + 3)], 5, OUT)
    elif kind == "open":
        c.ell(x, y + 10, 44, 34, DR, ow=9); c.ell(x, y + 28, 22, 10, (232, 100, 120, 255))
    elif kind == "small":
        c.ell(x, y + 6, 30, 14, DR, ow=8)


def make_sprite(pose, face, mouth_over, blink, prop):
    c = Cv(700, 1350)
    P = POSES[pose]
    brows, mouth, gaze, sweat, eyes = FACES[face]
    if mouth_over:
        mouth = mouth_over
    # Sofa hinter Max
    if prop in ("sofa", "sofa_side"):
        c.rect(50, 800, 650, 970, (240, 128, 60, 255), r=40, ow=10)
        c.rect(30, 930, 670, 1130, (250, 160, 90, 255), r=40, ow=10)
        c.rect(70, 940, 630, 1010, (240, 128, 60, 255), r=24, ow=8)
        c.line([(350, 945), (350, 1010)], 7, OUT)
    # Beine
    c.rect(235, 990, 335, 1275, JEANS, r=22, ow=10)
    c.rect(365, 990, 465, 1275, JEANS, r=22, ow=10)
    c.ell(268, 1300, 86, 46, WHITE, ow=10); c.ell(432, 1300, 86, 46, WHITE, ow=10)
    c.rect(200, 1318, 320, 1330, (61, 220, 132, 255)); c.rect(380, 1318, 500, 1330, (61, 220, 132, 255))
    # Torso
    c.poly([(215, 595), (485, 595), (548, 1015), (152, 1015)], HOOD, ow=10)
    c.rect(255, 830, 445, 945, HOOD_D, r=26, ow=8)
    c.ell(350, 610, 120, 60, HOOD_D, ow=9)
    c.line([(316, 650), (312, 760)], 8, WHITE); c.line([(384, 650), (388, 760)], 8, WHITE)
    c.ell(312, 768, 9, 9, WHITE, ow=4); c.ell(388, 768, 9, 9, WHITE, ow=4)
    # Hals
    c.rect(305, 540, 395, 620, SKIN_D, ow=9)
    # Arme: Kontur dann Fuellung
    sh = {"L": (228, 660), "R": (472, 660)}
    for side in ("L", "R"):
        el, ha = P[side]
        c.line([sh[side], el, ha], 80, OUT)
    for side in ("L", "R"):
        el, ha = P[side]
        c.line([sh[side], el, ha], 60, HOOD)
    # Props (vor den Armen)
    if prop == "auszug":
        c.rect(215, 640, 485, 930, WHITE, r=10, ow=9)
        c.rect(245, 668, 455, 700, (200, 205, 220, 255)); c.text((350, 684), "KONTOSTAND", 24, OUT, f="bold")
        for yy in (720, 748, 776):
            c.rect(245, yy, 455, yy + 10, (200, 205, 220, 255))
        c.text((350, 850), "3,47 €", 62, (200, 40, 60, 255), f="blk")
    elif prop == "watch":
        c.line([(350, 640), (350, 700)], 8, GOLD)
        c.ell(350, 790, 78, 78, GOLD, ow=10); c.ell(350, 790, 60, 60, (255, 250, 230, 255), ow=6)
        c.line([(350, 790), (350, 745)], 7, OUT); c.line([(350, 790), (382, 800)], 7, OUT)
    elif prop in ("phone", "konto_phone"):
        c.rect(380, 650, 520, 880, (30, 30, 50, 255), r=24, ow=9)
        c.rect(392, 668, 508, 862, (230, 245, 255, 255), r=12)
        if prop == "konto_phone":
            c.text((450, 740), "KONTO", 16, OUT, f="bold"); c.text((450, 790), "395,47", 28, (30, 130, 80, 255), f="blk")
            c.text((450, 825), "€", 28, (30, 130, 80, 255), f="blk")
        else:
            c.rect(404, 690, 496, 720, (61, 220, 132, 255), r=8); c.rect(404, 735, 470, 765, (200, 205, 220, 255), r=8)
            c.rect(430, 780, 496, 810, (61, 220, 132, 255), r=8)
    # Haende
    for side in ("L", "R"):
        el, ha = P[side]
        c.ell(ha[0], ha[1], 44, 44, SKIN, ow=9)
    # Kopf
    c.ell(142, 420, 48, 52, SKIN, ow=9); c.ell(558, 420, 48, 52, SKIN, ow=9)   # Ohren
    c.ell(350, 400, 218, 198, SKIN, ow=10)
    c.ell(148, 345, 26, 38, HAIR, ow=6); c.ell(552, 345, 26, 38, HAIR, ow=6)
    # Wangen + Sommersprossen
    c.ell(200, 490, 40, 24, (244, 160, 160, 255)); c.ell(500, 490, 40, 24, (244, 160, 160, 255))
    for (x, y) in ((258, 488), (280, 500), (440, 500), (462, 488)):
        c.ell(x, y, 4, 4, (200, 130, 100, 255))
    # Augen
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
    # Nase
    c.arc((330, 450, 372, 492), 40, 140, 8)
    _mouth(c, mouth)
    if sweat:
        c.poly([(610, 330), (580, 395), (596, 422), (628, 418), (640, 392)], (120, 205, 255, 255), ow=7)
        c.ell(612, 395, 10, 13, (215, 240, 255, 255))
    # Beanie
    c.pie((112, 70, 588, 470), 180, 360, BEAN, ow=10)
    for x in (200, 275, 350, 425, 500):
        c.line([(x, 120 if abs(x - 350) < 90 else 160), (x, 255)], 6, (236, 160, 40, 255), cap=False)
    c.rect(106, 252, 594, 338, BEAN_D, r=30, ow=10)
    for x in range(150, 580, 60):
        c.line([(x, 266), (x, 322)], 5, (206, 126, 20, 255), cap=False)
    c.ell(350, 72, 52, 52, WHITE, ow=10)
    return c.out()


_sp = {}


def sprite(pose, face, mouth_over, blink, prop):
    k = (pose, face, mouth_over, blink, prop)
    if k not in _sp:
        _sp[k] = make_sprite(pose, face, mouth_over, blink, prop)
    return _sp[k]


if __name__ == "__main__":
    import sys
    s = sprite("hold", "shock", None, False, "auszug")
    bg = get_bg("room").copy()
    bg.paste(s, (190, 800), s)
    bg.save(sys.argv[1] if len(sys.argv) > 1 else "test.png")
