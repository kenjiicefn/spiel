# -*- coding: utf-8 -*-
"""Zeichen-Grundlagen, Kulissen und Max (Flat-2D, supersampled)."""
import math
from PIL import Image, ImageDraw, ImageFont

W, H = 1080, 1920
OUT = (5, 18, 24)
WHITE = (250, 250, 252)
GOLD = (198, 255, 61)   # LIME (Highlight)
GREEN = (61, 235, 150)
RED = (255, 72, 60)
PINK = (255, 140, 66)   # ORANGE
MAG = (255, 106, 31)
CYAN = (25, 227, 255)
PURPLE_D = (4, 14, 20)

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
_FD = _os.path.join(_HERE, "fonts")
FONTS = {"blk": _os.path.join(_FD, "Inter-Black.otf"), "bold": _os.path.join(_FD, "Inter-ExtraBold.otf"),
         "imp": _os.path.join(_FD, "Inter-Black.otf")}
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

# ----------------------------------------------------------------- Max
SKIN = (246, 201, 165)
SKIN_D = (226, 172, 136)
HAIR = (58, 34, 22)
BEAN = (40, 44, 52)       # Headset-Schwarz
BEAN_D = (24, 27, 33)
HOOD = (255, 122, 47)
HOOD_D = (222, 92, 24)
JEANS = (36, 44, 58)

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
        c.rect(50, 800, 650, 970, (255, 122, 47, 255), r=40, ow=10)
        c.rect(30, 930, 670, 1130, (250, 160, 90, 255), r=40, ow=10)
        c.rect(70, 940, 630, 1010, (255, 122, 47, 255), r=24, ow=8)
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
        c.text((350, 850), "47,50 €", 54, (200, 40, 60, 255), f="blk")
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
    # Haare: Taper Fade + Buzzcut (kurz, sauberer Haaransatz, Seiten laufen auf Hautton aus)
    outer = [(350 + 228 * math.cos(math.radians(t)), 400 + 212 * math.sin(math.radians(t))) for t in range(196, 345, 6)]
    hairline = [(552, 336), (540, 312), (500, 298), (430, 292), (350, 290), (270, 292), (200, 298), (160, 312), (148, 336)]
    c.line(outer, 10, OUT, cap=False)
    c.poly(outer + hairline, HAIR)

    def mix(t):
        return tuple(int(HAIR[k] * t + SKIN[k] * (1 - t)) for k in range(3)) + (255,)
    for side in (-1, 1):
        for y in range(334, 450, 2):
            t = max(0.0, 1 - (y - 334) / 116) ** 1.5
            if t < 0.06: continue
            ex = 218 * math.sqrt(max(0.0, 1 - ((y - 400) / 198) ** 2))
            xe = 350 + side * ex
            w = 6 + 38 * t
            x0, x1 = (xe - 2, xe - w) if side == 1 else (xe + 2, xe + w)
            c.rect(min(x0, x1), y, max(x0, x1), y + 3, mix(0.97 * t))
    for i in range(46):   # Buzzcut-Stoppeln
        ang = math.radians(205 + (i * 37) % 130); r = 150 + (i * 53) % 70
        x = 350 + r * math.cos(ang); y = 400 + (r * 0.92) * math.sin(ang)
        if y < 294: c.ell(x, y, 3, 3, (84, 52, 34, 255))
    c.arc((104, 96, 596, 600), 188, 352, 30, OUT)
    c.arc((104, 96, 596, 600), 190, 350, 20, BEAN)
    c.rect(96, 360, 172, 500, BEAN, r=28, ow=10); c.rect(528, 360, 604, 500, BEAN, r=28, ow=10)
    c.rect(106, 380, 130, 480, BEAN_D, r=10)
    c.rect(100, 395, 170, 425, (200, 205, 215, 255), ow=5)          # Gaffer-Tape
    c.line([(112, 395), (160, 425)], 4, (120, 125, 135, 255), cap=False)
    c.line([(118, 495), (140, 560), (230, 596), (300, 580)], 11, OUT)
    c.line([(118, 495), (140, 560), (230, 596), (300, 580)], 6, BEAN)
    c.ell(306, 578, 17, 14, BEAN_D, ow=6)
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
