# -*- coding: utf-8 -*-
"""Look 2 (ab Tag 14): Kunst. Cel-Shading fuer alle Figuren, Mama als Figur, gemalte Kulissen mit Licht."""
import math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops
import gfx, arrest, nacht
from gfx import Cv, W, H, OUT, WHITE, GOLD, GREEN, RED, PINK, CYAN
import os
FD = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "fonts")
_f = {}


def font(n, s):
    k = (n, int(s))
    if k not in _f:
        _f[k] = ImageFont.truetype(os.path.join(FD, {"l": "LilitaOne.ttf", "b": "Bangers.ttf"}[n]), int(s))
    return _f[k]


_cache = {}


def memo(k, fn):
    if k not in _cache:
        _cache[k] = fn()
    return _cache[k]


class Hi(Cv):
    """Cv, das ungekuerzt (2x) ausgibt und die neuen Schriften nutzt."""
    def out(self):
        return self.im

    def text(self, xy, s, size, fill=WHITE, anchor="mm", ow=0, oc=OUT, f="l"):
        S = self.S
        self.d.text((xy[0] * S, xy[1] * S), s, font=font(f if f in "lb" else "l", size * S), fill=fill, anchor=anchor,
                    stroke_width=int(ow * S), stroke_fill=oc)


def _with_hi(mod, fn, *a):
    old = mod.Cv; mod.Cv = Hi
    try:
        return fn(*a)
    finally:
        mod.Cv = old


# ---------------------------------------------------------------- Cel-Shading
def _sh(m, dx, dy):
    o = np.zeros_like(m); h, w = m.shape
    o[max(0, dy):h + min(0, dy), max(0, dx):w + min(0, dx)] = m[max(0, -dy):h - max(0, dy), max(0, -dx):w - max(0, dx)]
    return o


MOODS = {  # Multiplikator, Randlicht rechts, Randlicht links
    "day":   ((1, 1, 1), (255, 240, 200), None),
    "night": ((.84, .80, 1.0), (120, 205, 255), (255, 170, 90)),
    "warm":  ((1.0, .90, .80), (255, 196, 100), (120, 150, 255)),
    "red":   ((1.0, .74, .76), (255, 90, 90), (255, 200, 120)),
    "torch": ((.95, .86, .74), (90, 130, 255), (255, 225, 150)),
    "dark":  ((.22, .22, .42), (150, 215, 255), (150, 215, 255)),
}


def shade(im, mood="day", d=0.03, dark=.30, rim=True):
    a = np.asarray(im.convert("RGBA")).astype(np.float32)
    rgb, al = a[..., :3], a[..., 3:] / 255
    D = max(3, int(min(im.size) * d))
    fill = (al[..., 0] > .5) & (np.abs(rgb - np.array(OUT)).sum(-1) > 70)
    if rim:                                    # Figuren: je Farbflaeche (Loecher wie Augen/Mund geschlossen), sonst Geisterlinien
        q = (rgb // 6).astype(np.int32); key = q[..., 0] * 10000 + q[..., 1] * 100 + q[..., 2]; key[~fill] = -1
        ks, n = np.unique(key[::3, ::3], return_counts=True); sh = np.zeros_like(fill); hi = np.zeros_like(fill); h_, w_ = fill.shape
        for kk in ks[np.argsort(-n)][:14]:
            if kk < 0: continue
            m = key == kk
            lo = np.pad(m[::4, ::4], 80)
            R = 36; box = lambda z: np.asarray(Image.fromarray((z * 255).astype("uint8")).filter(ImageFilter.BoxBlur(R)))
            cl = (box(box(lo) > 0) >= 254)[80:-80, 80:-80]
            cl = np.asarray(Image.fromarray((cl * 255).astype("uint8")).resize((w_, h_), Image.BILINEAR)) > 127
            sh |= m & ~_sh(cl | m, -D, -D); hi |= m & ~_sh(cl | m, D // 2, D // 2)
    else:                                      # Kulissen: schmales Band
        sh = fill & ~(_sh(fill, -D, -D) & _sh(fill, -D // 2, -D // 2)); hi = fill & ~(_sh(fill, D // 2, D // 2) & _sh(fill, D // 4 + 1, D // 4 + 1))
    def soft(m, r):
        return np.asarray(Image.fromarray((m * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(r))).astype(np.float32)[..., None] / 255
    sh, hi = soft(sh, 2), soft(hi, 2)
    rgb = rgb * (1 - sh * np.array([dark * 1.05, dark * 1.2, dark * .6], np.float32))
    rgb = rgb + (255 - rgb) * hi * .22
    g = np.linspace(1.05, .78, im.height, dtype=np.float32)[:, None, None]
    mul, r1, r2 = MOODS[mood]
    rgb = rgb * g * np.array(mul, np.float32)
    if rim:
        body = al[..., 0] > .5; R = max(3, int(min(im.size) * .012))
        m = soft(body & ~_sh(body, -R, R // 2), 1.2); rgb = rgb + (np.array(r1, np.float32) - rgb) * m * .9
        if r2:
            m = soft(body & ~_sh(body, R, R // 2), 1.2); rgb = rgb + (np.array(r2, np.float32) - rgb) * m * .55
    out = np.concatenate([np.clip(rgb, 0, 255), al * 255], -1).astype("uint8")
    return Image.fromarray(out)


def lerp_pose(p, q, e):
    f = lambda a, b: (a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e)
    P, Q = gfx.POSES[p], gfx.POSES[q]
    return {s: tuple(f(a, b) for a, b in zip(P[s], Q[s])) for s in "LR"}


gfx.POSES["knock"] = dict(L=((135, 820), (150, 990)), R=((610, 560), (655, 380)))
gfx.POSES["knock2"] = dict(L=((135, 820), (150, 990)), R=((600, 590), (610, 400)))
gfx.POSES["swing0"] = dict(L=((80, 520), (130, 260)), R=((560, 480), (330, 170)))
gfx.POSES["swing1"] = dict(L=((200, 780), (420, 720)), R=((610, 700), (560, 640)))
gfx.POSES["hips"] = dict(L=((60, 760), (170, 880)), R=((640, 760), (530, 880)))
gfx.POSES["down"] = dict(L=((135, 820), (150, 990)), R=((565, 820), (550, 990)))


def max_(pose, face, mouth, blink, mood, prev=None, e=1.0):
    e = round(max(0, min(1, e)) * 5) / 5
    if not prev or prev == pose:
        e = 1.0; prev = None
    k = ("max", pose, face, mouth, blink, mood, prev if e < 1 else None, e)

    def mk():
        name = pose
        if e < 1:
            name = "_tmp"; gfx.POSES["_tmp"] = lerp_pose(prev, pose, e)
        return shade(_with_hi(gfx, gfx.make_sprite, name, face, mouth, blink, None), mood)
    return memo(k, mk)


def person(kind, arms, face, mood, mouth=False):
    def mk():
        im = _with_hi(arrest, arrest.make_person, kind, arms, face)
        if mouth:
            d = ImageDraw.Draw(im)
            d.ellipse([400 - 40, 458, 400 + 40, 506], fill=(90, 20, 40), outline=OUT, width=11)
            d.ellipse([400 - 20, 484, 400 + 20, 500], fill=(232, 100, 120))
        return shade(im, mood)
    return memo(("p", kind, arms, face, mood, mouth), mk)


def burglar(mood="night", shadow=False, pose="down"):
    return memo(("b", mood, shadow, pose), lambda: (lambda im: im if shadow else shade(im, mood))(_with_hi(nacht, nacht.make_intruder, pose, "norm", shadow)))


def mama(face, mouth, mood, arms="hips", blink=False):
    """Mama: Lockenwickler, rosa Bademantel, Hausschuhe. 700 x 1350 wie Max."""
    ROBE, RD, SK, HA = (255, 122, 168), (222, 80, 132), (244, 196, 160), (122, 62, 38)

    def mk():
        c = Hi(700, 1350)
        for x in (270, 430):
            c.rect(x - 34, 1090, x + 34, 1270, SK, r=20, ow=10)
            c.ell(x, 1296, 80, 44, (255, 214, 90), ow=10); c.ell(x, 1272, 34, 22, WHITE, ow=7)
        c.poly([(205, 600), (495, 600), (570, 1130), (130, 1130)], ROBE, ow=10)
        c.poly([(280, 600), (420, 600), (350, 800)], (255, 236, 220), ow=8)
        c.line([(280, 600), (350, 800), (330, 1125)], 9, OUT)
        c.poly([(250, 600), (300, 600), (362, 800), (330, 820)], RD, ow=7); c.poly([(450, 600), (400, 600), (338, 800), (370, 820)], RD, ow=7)
        c.rect(168, 840, 532, 892, RD, r=16, ow=9); c.poly([(330, 880), (300, 1010), (345, 1000)], RD, ow=7)
        for (x, y) in ((210, 700), (480, 720), (200, 980), (480, 1000), (420, 1080), (260, 1080)):
            c.ell(x, y, 13, 13, (255, 190, 214))
        A = {"hips": gfx.POSES["hips"], "point": dict(L=((60, 760), (170, 880)), R=((600, 640), (640, 470))), "up": gfx.POSES["armsup"]}[arms]
        for w, col in ((86, OUT), (66, ROBE)):
            for s, sh in (("L", (226, 660)), ("R", (474, 660))):
                c.line([sh, A[s][0], A[s][1]], w, col)
        for s in "LR":
            c.ell(*A[s][1], 44, 44, SK, ow=9)
        if arms == "point":
            x, y = A["R"][1]; c.line([(x, y - 10), (x + 6, y - 84)], 34, OUT); c.line([(x, y - 10), (x + 6, y - 84)], 18, SK)
        c.rect(305, 540, 395, 625, (226, 172, 136), ow=9)
        c.ell(350, 330, 246, 210, HA, ow=10)
        c.ell(350, 410, 208, 196, SK, ow=10)
        c.pie((142, 150, 558, 500), 180, 360, HA, ow=0); c.arc((142, 150, 558, 500), 180, 360, 9)
        c.poly([(150, 330), (250, 250), (350, 312), (450, 250), (550, 330), (520, 220), (350, 160), (180, 220)], HA)
        for (x, y) in ((140, 250), (215, 160), (350, 118), (485, 160), (560, 250)):       # Lockenwickler
            c.rect(x - 56, y - 34, x + 56, y + 34, (96, 214, 226), r=22, ow=9)
            for i in (-28, 0, 28):
                c.line([(x + i, y - 24), (x + i, y + 24)], 6, (46, 160, 180), cap=False)
        c.ell(196, 498, 38, 22, (255, 140, 150)); c.ell(504, 498, 38, 22, (255, 140, 150))
        big = face == "shock"
        for ex in (272, 428):
            c.ell(ex, 430, 54, 68 if big else 56, WHITE, ow=9)
            if blink:
                c.ell(ex, 430, 56, 60, SK); c.arc((ex - 50, 414, ex + 50, 448), 20, 160, 9); continue
            c.ell(ex, 434, 15 if big else 22, 15 if big else 22, OUT); c.ell(ex - 7, 427, 6, 6, WHITE)
            sg = -1 if ex < 350 else 1; c.line([(ex + sg * 52, 404), (ex + sg * 76, 386)], 9, OUT); c.line([(ex + sg * 56, 420), (ex + sg * 82, 412)], 8, OUT)
        if face == "angry":
            c.line([(208, 336), (326, 382)], 20, HA); c.line([(492, 336), (374, 382)], 20, HA)
            for (x, y) in ((560, 330),):
                for a in (45, 135, 225, 315):
                    q = math.radians(a); c.line([(x + 14 * math.cos(q), y + 14 * math.sin(q)), (x + 40 * math.cos(q), y + 40 * math.sin(q))], 13, (225, 30, 50))
        else:
            sd = 34 if face == "sad" else 0            # traurig: Brauen innen hoch
            c.line([(212, 330 + sd), (320, 316 - sd // 3)], 18, HA); c.line([(488, 330 + sd), (380, 316 - sd // 3)], 18, HA)
        c.arc((330, 458, 372, 500), 40, 140, 8)
        LIP = (214, 40, 80)
        if mouth == "open":
            c.ell(350, 552, 74, 46, LIP, ow=8); c.ell(350, 556, 54, 30, (80, 14, 34)); c.rect(312, 526, 388, 540, WHITE, r=5)
        elif mouth == "small":
            c.ell(350, 548, 44, 24, LIP, ow=8); c.ell(350, 550, 28, 11, (80, 14, 34))
        elif big:
            c.ell(350, 552, 34, 42, LIP, ow=8); c.ell(350, 555, 20, 27, (80, 14, 34))
        else:
            c.line([(300, 556), (326, 540), (374, 540), (400, 556)], 16, LIP)
        return shade(c.im, mood)
    return memo(("mama", face, mouth, mood, arms, blink), mk)


# ---------------------------------------------------------------- Licht-Helfer
def glow(size, col, power=2.0):
    """Weiches rundes Licht (RGB auf Schwarz, fuer screen/add)."""
    def mk():
        n = 256; y, x = np.mgrid[0:n, 0:n]; r = np.hypot(x - n / 2, y - n / 2) / (n / 2)
        a = np.clip(1 - r, 0, 1) ** power
        return Image.fromarray((a[..., None] * np.array(col)).astype("uint8")).resize(size, Image.BICUBIC)
    return memo(("glow", size, col, power), mk)


def add(base, light, x, y):
    """light mittig auf (x,y) additiv."""
    w, h = light.size; bx = (int(x - w / 2), int(y - h / 2), int(x - w / 2) + w, int(y - h / 2) + h)
    X0, Y0, X1, Y1 = max(0, bx[0]), max(0, bx[1]), min(base.width, bx[2]), min(base.height, bx[3])
    if X1 <= X0 or Y1 <= Y0:
        return
    reg = base.crop((X0, Y0, X1, Y1)).convert("RGB"); L = light.crop((X0 - bx[0], Y0 - bx[1], X1 - bx[0], Y1 - bx[1]))
    base.paste(ImageChops.screen(reg, L), (X0, Y0))


def mult(im, col):
    return ImageChops.multiply(im.convert("RGB"), Image.new("RGB", im.size, tuple(int(255 * c) for c in col)))


WW, WH = 1400, 2400


def wallpaper(c, x0, y0, x1, y1, a, b, step=120):
    c.rect(x0, y0, x1, y1, a)
    for i, x in enumerate(range(int(x0), int(x1), step)):
        if i % 2:
            c.rect(x, y0, min(x + step, x1), y1, b)
    for i, x in enumerate(range(int(x0) + step // 2, int(x1), step)):
        for j, y in enumerate(range(int(y0) + 60, int(y1), 170)):
            y += 85 * (i % 2); col = tuple(min(255, int(v * 1.18)) for v in a)
            if y > y1 - 40: continue
            c.poly([(x, y - 34), (x + 20, y), (x, y + 34), (x - 20, y)], col); c.ell(x, y, 7, 7, b)
            for s in (-1, 1):
                c.arc((x + s * 24 - 16, y - 16, x + s * 24 + 16, y + 16), 0, 360, 4, col)


def room():
    """Wohnzimmer nachts, 1400 x 2400: Fenster mit Stadt, Lampe, Sofa, schiefes Bild, Dielen mit Fluchtpunkt."""
    def mk():
        rnd = random.Random(5); c = Hi(WW, WH, S=1); F = 1560
        wallpaper(c, 0, 0, WW, F, (92, 78, 150), (82, 68, 138))
        c.rect(0, 0, WW, 210, (58, 46, 104)); c.rect(0, 200, WW, 240, (140, 118, 190), ow=6)
        c.rect(0, 1240, WW, F, (74, 54, 116)); c.rect(0, 1222, WW, 1256, (140, 110, 170), ow=6)
        for x in range(20, WW, 172):
            c.rect(x, 1290, x + 142, F - 50, (86, 64, 132), r=6, ow=5)
        # Fenster links
        c.rect(120, 430, 560, 1130, (44, 32, 78), ow=12); c.rect(146, 456, 534, 1104, (24, 34, 92))
        for i in range(16):
            y = 456 + i * 40; c.rect(146, y, 534, y + 41, (20 + i * 3, 30 + i * 4, 84 + i * 6))
        c.ell(430, 570, 54, 54, (255, 244, 200)); c.ell(410, 556, 11, 11, (232, 214, 160)); c.ell(446, 590, 15, 15, (232, 214, 160))
        x = 146
        while x < 530:
            w = rnd.randint(40, 80); h = rnd.randint(130, 330); w = min(w, 534 - x)
            c.rect(x, 1104 - h, x + w, 1104, (18, 18, 52))
            for yy in range(1104 - h + 14, 1090, 26):
                for xx in range(x + 8, x + w - 10, 18):
                    if rnd.random() < .4: c.rect(xx, yy, xx + 9, yy + 13, rnd.choice([(255, 214, 110), (255, 180, 90), (150, 210, 255)]))
            x += w + 4
        c.line([(340, 440), (340, 1110)], 14, (44, 32, 78), cap=False); c.line([(130, 770), (550, 770)], 14, (44, 32, 78), cap=False)
        c.rect(96, 1120, 584, 1158, (150, 120, 190), r=8, ow=9)
        for s, xs in ((1, (70, 210)), (-1, (610, 470))):
            c.poly([(xs[0], 380), (xs[1], 380), (xs[0] + s * 70, 860), (xs[0] + s * 96, 1210), (xs[0], 1210)], (190, 44, 96), ow=9)
            for k in (24, 52, 84):
                c.line([(xs[0] + s * k, 392), (xs[0] + s * k * .7, 1196)], 6, (150, 26, 76), cap=False)
        c.line([(40, 380), (640, 380)], 18, (240, 184, 70)); c.ell(40, 380, 20, 20, GOLD, ow=6); c.ell(640, 380, 20, 20, GOLD, ow=6)
        # Bild an der Wand (schief) = Versteck
        im = Hi(330, 390, S=1); im.rect(14, 14, 316, 376, (236, 170, 60), r=8, ow=9); im.rect(44, 44, 286, 346, (110, 196, 230), ow=6)
        im.poly([(48, 342), (130, 190), (190, 270), (230, 220), (283, 342)], (70, 150, 110), ow=6); im.ell(230, 110, 28, 28, GOLD, ow=5)
        r = im.im.rotate(-7, expand=True, resample=Image.BICUBIC); c.im.alpha_composite(r, (820, 560))
        # Lampe
        c.line([(1260, 760), (1260, 1530)], 18, OUT); c.line([(1260, 760), (1260, 1530)], 8, (220, 170, 90))
        c.ell(1260, 1540, 90, 22, (110, 80, 60), ow=9); c.poly([(1150, 770), (1370, 770), (1322, 580), (1198, 580)], (255, 214, 120), ow=10)
        # Boden
        c.rect(0, F, WW, WH, (134, 84, 78)); vp = (700, 900)
        for i in range(-16, 31):
            xb = i * 100; t = (F - vp[1]) / (WH - vp[1]); xt = vp[0] + (xb * 1.5 - 350 - vp[0]) * t
            col = (150, 96, 84) if i % 2 else (124, 76, 74)
            xb2 = (i + 1) * 100; xt2 = vp[0] + (xb2 * 1.5 - 350 - vp[0]) * t
            c.poly([(xt, F), (xt2, F), (xb2 * 1.5 - 350, WH), (xb * 1.5 - 350, WH)], col); c.line([(xt, F), (xb * 1.5 - 350, WH)], 5, (84, 48, 60), cap=False)
        c.rect(0, F - 26, WW, F + 6, (150, 120, 180), ow=7)
        c.ell(720, 1900, 640, 190, (60, 90, 170), ow=10); c.ell(720, 1900, 560, 152, (84, 124, 210)); c.ell(720, 1900, 470, 114, (60, 90, 170)); c.ell(720, 1900, 380, 80, (84, 124, 210))
        # Sofa
        c.rect(610, 1150, 1190, 1500, (40, 158, 150), r=60, ow=12); c.rect(560, 1330, 1230, 1560, (62, 190, 176), r=46, ow=12)
        c.line([(895, 1340), (895, 1540)], 8, OUT); c.rect(530, 1240, 640, 1585, (36, 142, 138), r=44, ow=12); c.rect(1160, 1240, 1270, 1585, (36, 142, 138), r=44, ow=12)
        c.rect(680, 1210, 830, 1350, GOLD, r=26, ow=10); c.rect(960, 1200, 1120, 1345, (255, 96, 130), r=26, ow=10)
        # Karl, die Pflanze
        for a, l in ((-60, 170), (-30, 220), (0, 240), (30, 220), (60, 170)):
            q = math.radians(a - 90); ex, ey = 90 + l * math.cos(q), 1370 + l * math.sin(q); nx, ny = -math.sin(q) * 34, math.cos(q) * 34
            mx, my = 90 + l * .55 * math.cos(q), 1370 + l * .55 * math.sin(q)
            c.poly([(90, 1370), (mx + nx, my + ny), (ex, ey), (mx - nx, my - ny)], (56, 176, 96), ow=8); c.line([(90, 1370), (ex, ey)], 5, (30, 120, 70))
        c.poly([(20, 1370), (164, 1370), (146, 1570), (38, 1570)], (226, 96, 70), ow=10); c.ell(70, 1450, 8, 8, OUT); c.ell(116, 1450, 8, 8, OUT); c.arc((76, 1462, 110, 1490), 20, 160, 6)
        lit = shade(c.im, "day", d=.012, dark=.26, rim=False).convert("RGB")
        base = mult(lit, (.40, .42, .74))
        pool = Image.new("RGB", (WW, WH)); add(pool, glow((1500, 1700), (255, 190, 110), 1.7), 1250, 900); add(pool, glow((900, 700), (180, 110, 50), 1.6), 1200, 1650)
        base = ImageChops.add(base, ImageChops.multiply(lit, pool))
        moon = Image.new("RGB", (WW, WH)); d = ImageDraw.Draw(moon)
        d.polygon([(160, 470), (540, 470), (900, 2100), (330, 2100)], fill=(30, 48, 92)); moon = moon.filter(ImageFilter.GaussianBlur(36))
        base = ImageChops.screen(base, moon); add(base, glow((620, 560), (255, 200, 120), 2.2), 1260, 690); add(base, glow((420, 420), (150, 170, 230), 2.4), 430, 570)
        return base.convert("RGBA")
    return memo("room", mk)


def safe(open_=0):
    def mk():
        c = Hi(620, 620)
        c.rect(20, 20, 600, 600, (92, 104, 134), r=30, ow=14); c.rect(62, 62, 558, 558, (132, 148, 182), r=18, ow=11); c.rect(96, 96, 524, 524, (116, 130, 164), r=12, ow=6)
        for x in (44, 576):
            for y in (44, 310, 576):
                c.ell(x, y, 11, 11, (190, 204, 230), ow=4)
        for y in (150, 420):
            c.rect(30, y, 78, y + 70, (70, 80, 106), r=8, ow=8)
        c.ell(250, 270, 104, 104, (62, 70, 96), ow=11); c.ell(250, 270, 78, 78, (226, 232, 245), ow=7)
        for i in range(24):
            q = math.radians(i * 15); r0 = 56 if i % 2 else 48
            c.line([(250 + r0 * math.cos(q), 270 + r0 * math.sin(q)), (250 + 70 * math.cos(q), 270 + 70 * math.sin(q))], 5, OUT, cap=False)
        c.ell(250, 270, 28, 28, (220, 50, 70), ow=7); c.poly([(238, 210), (262, 210), (250, 182)], (220, 50, 70))
        for a in (30, 150, 270):
            q = math.radians(a); c.line([(440, 300), (440 + 74 * math.cos(q), 300 + 74 * math.sin(q))], 30, OUT); c.line([(440, 300), (440 + 74 * math.cos(q), 300 + 74 * math.sin(q))], 15, GOLD)
        c.ell(440, 300, 32, 32, GOLD, ow=8)
        c.rect(170, 424, 450, 488, (40, 44, 64), r=10, ow=7); c.text((310, 457), "? ? ? ?", 44, (120, 255, 170))
        return shade(c.im, "day", d=.014, dark=.3, rim=False)
    return memo("safe", mk)


def _blob(cx, cy, r, n, rnd, j=.22):
    return [(cx + r * (1 + rnd.uniform(-j, j)) * math.cos(i * 2 * math.pi / n), cy + r * (1 + rnd.uniform(-j, j)) * math.sin(i * 2 * math.pi / n)) for i in range(n)]


def wall(state):
    """Wand nah: 0 heil mit Bild, 1 Risse, 2 Loch mit Tresor. Loch-Mitte (700, 960)."""
    def mk():
        rnd = random.Random(9); c = Hi(WW, WH, S=1)
        wallpaper(c, 0, 0, WW, WH, (108, 88, 168), (94, 76, 154), 200)
        c.rect(0, 1900, WW, WH, (74, 54, 116)); c.rect(0, 1870, WW, 1920, (150, 120, 190), ow=8)
        if state == 0:
            im = Hi(520, 620, S=1); im.rect(18, 18, 502, 602, (236, 170, 60), r=10, ow=14); im.rect(66, 66, 454, 554, (110, 196, 230), ow=9)
            im.poly([(70, 550), (200, 300), (300, 430), (360, 350), (450, 550)], (70, 150, 110), ow=9); im.ell(360, 180, 46, 46, GOLD, ow=8)
            c.im.alpha_composite(im.im.rotate(-7, expand=True, resample=Image.BICUBIC), (400, 600))
        if state >= 1:
            for k in range(13):
                a = k * 2 * math.pi / 13 + rnd.uniform(-.15, .15); r = 60 if state == 1 else 400; pts = [(700 + r * math.cos(a), 960 + r * math.sin(a))]
                for s in range(5):
                    r += rnd.uniform(50, 100); a += rnd.uniform(-.17, .17); pts.append((700 + r * math.cos(a), 960 + r * math.sin(a)))
                for i in range(len(pts) - 1):
                    c.line([pts[i], pts[i + 1]], max(3, 15 - i * 3), OUT)
        if state == 1:
            c.poly(_blob(700, 960, 84, 11, rnd), (20, 14, 40), ow=9)
        if state == 2:
            c.poly(_blob(700, 960, 452, 26, rnd, .08), (238, 226, 244), ow=13)
            c.poly(_blob(700, 960, 414, 26, rnd, .07), (190, 92, 74), ow=11)
            for y in range(560, 1370, 62):
                off = 60 * ((y // 62) % 2)
                for x in range(240 + off, 1160, 128):
                    if 352 < math.hypot(x + 60 - 700, y + 28 - 960) < 392:
                        c.rect(x, y, x + 120, y + 54, (214, 112, 84), r=6, ow=5)
            c.poly(_blob(700, 960, 362, 24, rnd, .05), (16, 12, 34), ow=10)
        lit = shade(c.im, "day", d=.01, dark=.24, rim=False)
        if state == 2:
            s = safe().resize((560, 560), Image.LANCZOS); lit.alpha_composite(s, (420, 680))
        lit = lit.convert("RGB")
        base = mult(lit, (.36, .38, .70)); pool = Image.new("RGB", (WW, WH)); add(pool, glow((1500, 1700), (255, 220, 170), 1.35), 700, 960)
        return ImageChops.add(base, ImageChops.multiply(lit, pool)).convert("RGBA")
    return memo(("wall", state), mk)


def door_scene():
    """Offene Wohnungstuer, kaltes Treppenhauslicht. Tueroeffnung x 400..1000, Boden y 1740."""
    def mk():
        c = Hi(WW, WH, S=1); wallpaper(c, 0, 0, WW, 1760, (92, 78, 150), (82, 68, 138), 140)
        c.rect(0, 1760, WW, WH, (112, 70, 72))
        for i in range(-10, 26):
            c.line([(700 + (i * 100 - 700) * .55, 1760), (i * 100 * 1.4 - 280, WH)], 5, (78, 46, 58), cap=False)
        c.rect(340, 420, 1060, 1770, (150, 96, 70), ow=14); c.rect(400, 480, 1000, 1762, (120, 160, 190), ow=10)
        for i in range(8):                                     # Treppe
            c.rect(560 + i * 55, 1500 - i * 92, 1000, 1592 - i * 92, (96, 132, 166) if i % 2 else (84, 118, 152), ow=6)
        c.line([(560, 1330), (1000, 600)], 18, (60, 50, 90)); c.rect(400, 1592, 1000, 1762, (74, 100, 134), ow=6)
        c.ell(610, 560, 60, 30, (255, 255, 230), ow=8)
        c.poly([(1000, 480), (1290, 380), (1290, 1900), (1000, 1762)], (176, 108, 70), ow=13)       # Tuerblatt
        c.poly([(1040, 560), (1240, 500), (1240, 1000), (1040, 980)], (150, 88, 58), ow=8); c.poly([(1040, 1080), (1240, 1110), (1240, 1740), (1040, 1660)], (150, 88, 58), ow=8)
        c.ell(1036, 1030, 24, 24, GOLD, ow=8); c.rect(80, 700, 270, 900, (255, 214, 90), r=10, ow=10); c.text((175, 775), "HOME", 58, OUT); c.text((175, 840), "SWEET", 48, OUT)
        lit = shade(c.im, "day", d=.012, dark=.25, rim=False).convert("RGB"); base = mult(lit, (.30, .32, .62))
        pool = Image.new("RGB", (WW, WH)); d = ImageDraw.Draw(pool); d.rectangle([400, 480, 1000, 1762], fill=(190, 215, 240)); d.polygon([(400, 1762), (1000, 1762), (1330, 2400), (40, 2400)], fill=(150, 180, 220))
        pool = pool.filter(ImageFilter.GaussianBlur(26)); base = ImageChops.add(base, ImageChops.multiply(lit, pool)); add(base, glow((900, 900), (120, 150, 190), 2), 620, 640)
        return base.convert("RGBA")
    return memo("door", mk)


def burst(c1, c2, dots):
    """Sonnenstrahlen mit Halbton, 2400 x 2400 zum Drehen."""
    def mk():
        n = 2400; y, x = np.mgrid[0:n, 0:n].astype(np.float32); y -= n / 2; x -= n / 2
        r = np.hypot(x, y); a = np.arctan2(y, x); m = (np.sin(a * 11) > 0)[..., None]
        im = np.where(m, np.array(c1), np.array(c2)).astype(np.float32); im *= (1.18 - .62 * np.clip(r / 1300, 0, 1))[..., None]
        g = 34; gx, gy = (x + y) * .7071 % g - g / 2, (x - y) * .7071 % g - g / 2
        rad = np.clip((r - 380) / 900, 0, 1) * g * .62; h = (np.hypot(gx, gy) < rad)[..., None]
        im = np.where(h, im * .55 + np.array(dots) * .45, im)
        return Image.fromarray(np.clip(im, 0, 255).astype("uint8")).convert("RGBA")
    return memo(("burst", c1, c2), mk)
