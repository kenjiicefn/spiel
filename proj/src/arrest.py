# -*- coding: utf-8 -*-
"""Festnahme-Szene (Tag 10): Polizisten, Harry Prime, Voss, Brandt, Handschellen, Streifenwagen, Streifenlicht.
Alles PIL im Stil der Max-Figur (Flat-2D, dicke Kontur). Wird vom Overlay-Typ "arrest" aufgerufen."""
import math
from PIL import Image, ImageDraw
from gfx import *

NAVY = (34, 56, 122)
NAVY_D = (22, 36, 84)
SILVER = (205, 212, 226)
SILVER_D = (140, 150, 172)
FEET_Y = 1090           # Bodenlinie der Figuren im Bild
CX = 200                # Mitte im Figuren-Sprite (400 x 700)

# Arme: (Ellbogen, Hand) relativ zu CX/oben; Schultern bei (+-92, 292)
ARMS = {
    "down":  (((-118, 400), (-108, 490)), ((118, 400), (108, 490))),
    "up":    (((-150, 215), (-128, 100)), ((150, 215), (128, 100))),
    "front": (((-110, 420), (-18, 488)), ((110, 420), (18, 488))),
    "torch": (((-118, 400), (-108, 490)), ((165, 330), (172, 225))),
    "reach": (((-118, 400), (-108, 490)), ((170, 350), (188, 330))),
    "hip":   (((-150, 380), (-96, 440)), ((150, 380), (96, 440))),
    "fold":  (((-120, 420), (40, 410)), ((120, 420), (-40, 440))),
}


def _face(c, kind, face, skin, hair=None):
    """Gesicht (Augen/Brauen/Mund) fuer Haut-Figuren, Kopf bei (CX, 170)."""
    x0, y0 = CX, 170
    for ex in (-34, 34):
        big = face == "scared"
        c.ell(x0 + ex, y0 + 4, 21 if big else 18, 25 if big else 20, WHITE, ow=6)
        c.ell(x0 + ex + (3 if face == "stern" else 0), y0 + 6, 6 if big else 8, 6 if big else 8, OUT)
    by = y0 - 34
    if face == "scared":
        c.line([(x0 - 54, by + 2), (x0 - 18, by - 12)], 9, OUT); c.line([(x0 + 18, by - 12), (x0 + 54, by + 2)], 9, OUT)
        c.ell(x0, y0 + 62, 17, 22, (90, 20, 40, 255), ow=6)
        c.poly([(x0 + 88, y0 - 40), (x0 + 72, y0 - 4), (x0 + 82, y0 + 12), (x0 + 100, y0 + 8), (x0 + 106, y0 - 6)], (120, 205, 255, 255), ow=4)
    elif face == "angry":
        c.line([(x0 - 54, by - 10), (x0 - 16, by + 10)], 10, OUT); c.line([(x0 + 16, by + 10), (x0 + 54, by - 10)], 10, OUT)
        c.rect(x0 - 28, y0 + 50, x0 + 28, y0 + 76, WHITE, r=6, ow=5)
        c.line([(x0, y0 + 50), (x0, y0 + 76)], 4, OUT)
    elif face == "smile":
        c.line([(x0 - 52, by), (x0 - 18, by - 6)], 9, OUT); c.line([(x0 + 18, by - 6), (x0 + 52, by)], 9, OUT)
        c.arc((x0 - 30, y0 + 36, x0 + 30, y0 + 80), 20, 160, 7)
    else:   # stern / calm
        c.line([(x0 - 54, by), (x0 - 18, by)], 9, OUT); c.line([(x0 + 18, by), (x0 + 54, by)], 9, OUT)
        c.line([(x0 - 24, y0 + 62), (x0 + 24, y0 + 62)], 8, OUT)


def _cap(c, gold=False):
    c.rect(CX - 92, 76, CX + 92, 118, NAVY_D, r=16, ow=8)
    c.pie((CX - 88, 20, CX + 88, 150), 180, 360, NAVY, ow=8)
    c.rect(CX - 98, 100, CX + 98, 124, NAVY_D, r=10, ow=7)
    c.ell(CX, 78, 17, 17, GOLD, ow=5)
    c.ell(CX, 138, 70, 12, (14, 18, 44, 255))
    if gold:
        c.line([(CX - 60, 104), (CX + 60, 104)], 6, GOLD, cap=False)


def make_person(kind, arms="down", face="stern", stride=0, cuffs=False, variant=0):
    c = Cv(400, 700)
    uni = {"cop": NAVY, "brandt": NAVY_D, "harry": (46, 40, 70), "voss": (98, 106, 128)}[kind]
    trou = {"cop": NAVY_D, "brandt": (16, 22, 56), "harry": (28, 24, 44), "voss": (70, 76, 96)}[kind]
    skin = [SKIN, (222, 168, 128), (190, 134, 100)][variant % 3] if kind != "harry" else (30, 24, 44)
    glove = (30, 24, 44) if kind == "harry" else skin
    # Beine
    for side in (-1, 1):
        sx = CX + side * 46
        off = stride * 22 * side
        c.rect(sx - 38 + off * 0.3, 480, sx + 38 + off * 0.3, 640, trou, r=18, ow=9)
        c.ell(sx + off * 0.5 + side * 6, 655, 54, 28, (24, 22, 36, 255), ow=8)
    # Torso
    if kind == "harry":
        c.poly([(CX - 104, 262), (CX + 104, 262), (CX + 132, 540), (CX - 132, 540)], uni, ow=9)
        c.line([(CX, 262), (CX, 540)], 6, OUT)
        c.ell(CX + 56, 392, 24, 24, (247, 147, 26, 255), ow=5); c.text((CX + 56, 394), "B", 28, WHITE)
    else:
        c.poly([(CX - 104, 262), (CX + 104, 262), (CX + 112, 500), (CX - 112, 500)], uni, ow=9)
        if kind == "voss":
            c.poly([(CX - 40, 262), (CX, 340), (CX + 40, 262)], WHITE, ow=5)
            c.poly([(CX - 10, 330), (CX + 10, 330), (CX + 16, 440), (CX, 456), (CX - 16, 440)], (200, 40, 60, 255), ow=4)
            c.line([(CX - 104, 262), (CX - 40, 262), (CX, 340)], 5, OUT, cap=False)
        else:
            c.rect(CX - 112, 440, CX + 112, 468, (20, 20, 30, 255), ow=6)           # Gurt
            c.rect(CX - 16, 442, CX + 16, 466, GOLD, r=4, ow=4)
            c.ell(CX - 54, 330, 16, 16, GOLD, ow=4)                                 # Abzeichen
            c.line([(CX - 104, 276), (CX - 104, 330)], 1, OUT)
            if kind == "brandt":
                for k in range(3):
                    c.line([(CX + 40, 292 + k * 16), (CX + 86, 292 + k * 16)], 7, GOLD, cap=False)
            else:
                c.rect(CX + 30, 318, CX + 84, 356, (255, 214, 60, 255), r=5, ow=4)      # Reflektor/Namensschild
    # Arme
    shL, shR = (CX - 92, 292), (CX + 92, 292)
    aL, aR = ARMS[arms]
    for (sh, (el, ha)) in ((shL, aL), (shR, aR)):
        pts = [sh, (CX + el[0], el[1]), (CX + ha[0], ha[1])]
        c.line(pts, 66, OUT)
    for (sh, (el, ha)) in ((shL, aL), (shR, aR)):
        pts = [sh, (CX + el[0], el[1]), (CX + ha[0], ha[1])]
        c.line(pts, 48, uni)
    for (el, ha) in (aL, aR):
        c.ell(CX + ha[0], ha[1], 32, 32, glove, ow=8)
    if arms == "torch":   # Taschenlampe in der rechten Hand
        hx, hy = CX + aR[1][0], aR[1][1]
        c.rect(hx - 17, hy - 74, hx + 17, hy + 4, (60, 64, 84, 255), r=8, ow=6)
        c.rect(hx - 28, hy - 96, hx + 28, hy - 66, (250, 230, 120, 255), r=8, ow=6)
        c.ell(hx, hy - 90, 22, 8, (255, 255, 230, 255))
    if cuffs or arms == "front" and kind in ("harry", "voss") and cuffs:
        _cuff_small(c, CX, 490)
    # Hals + Kopf
    if kind == "harry":
        c.ell(CX, 170, 112, 112, uni, ow=10)                  # Kapuze
        c.ell(CX, 180, 76, 84, (6, 4, 12, 255))
        ang = face == "angry"
        for ex in (-30, 30):
            if face == "scared":
                c.ell(CX + ex, 172, 19, 22, (255, 70, 70, 255)); c.ell(CX + ex, 172, 6, 8, (60, 0, 0, 255))
            else:
                c.ell(CX + ex, 174, 18, 12, (255, 60, 60, 255))
        if ang:
            c.line([(CX - 54, 136), (CX - 12, 158)], 11, (6, 4, 12, 255)); c.line([(CX + 12, 158), (CX + 54, 136)], 11, (6, 4, 12, 255))
        else:
            c.line([(CX - 22, 222), (CX + 22, 222)], 6, (200, 60, 60, 255))
        return c.out()
    c.rect(CX - 38, 232, CX + 38, 276, skin, ow=8)
    c.ell(CX - 82, 172, 20, 26, skin, ow=7); c.ell(CX + 82, 172, 20, 26, skin, ow=7)
    c.ell(CX, 168, 90, 84, skin, ow=10)
    _face(c, kind, face, skin)
    if kind == "voss":
        c.pie((CX - 92, 70, CX + 92, 220), 180, 360, (36, 28, 34, 255), ow=8)        # Haar
        for ex in (-34, 34):
            c.ell(CX + ex, 174, 28, 28, None, ow=5)
        c.line([(CX - 6, 172), (CX + 6, 172)], 5, OUT)
        c.rect(CX - 8, 214, CX + 8, 222, (36, 28, 34, 255))
    elif kind == "brandt":
        _cap(c, gold=True)
        c.poly([(CX - 38, 224), (CX, 214), (CX + 38, 224), (CX + 30, 238), (CX, 230), (CX - 30, 238)], (150, 150, 160, 255), ow=4)   # Schnauzer
    else:
        _cap(c)
        if variant == 1:
            c.poly([(CX - 30, 226), (CX, 218), (CX + 30, 226), (CX + 22, 238), (CX, 232), (CX - 22, 238)], (70, 40, 26, 255), ow=4)
    return c.out()


def _cuff_small(c, x, y):
    c.ell(x - 22, y, 20, 14, SILVER, ow=6); c.ell(x + 22, y, 20, 14, SILVER, ow=6)
    c.line([(x - 8, y), (x + 8, y)], 6, SILVER_D)


_pc = {}


def person(kind, arms="down", face="stern", stride=0, cuffs=False, variant=0, flip=False, scale=1.0, angle=0.0):
    k = (kind, arms, face, stride, cuffs, variant, flip, round(scale, 2), round(angle, 1))
    if k not in _pc:
        im = make_person(kind, arms, face, stride, cuffs, variant)
        if flip:
            im = im.transpose(Image.FLIP_LEFT_RIGHT)
        if abs(scale - 1) > 0.005:
            im = im.resize((int(im.width * scale), int(im.height * scale)), Image.LANCZOS)
        if abs(angle) > 0.05:
            im = im.rotate(angle, resample=Image.BICUBIC, expand=True, center=(im.width / 2, im.height))
        _pc[k] = im
    return _pc[k]


# ----------------------------------------------------------------- Streifenwagen (Seitenansicht)
def car_sprite(phase):
    k = ("car", phase)
    if k in _pc:
        return _pc[k]
    c = Cv(560, 260)
    c.ell(280, 238, 250, 16, (20, 16, 40, 140))
    c.rect(20, 110, 540, 205, WHITE, r=34, ow=9)                                       # Karosserie
    c.poly([(120, 112), (170, 40), (390, 40), (460, 112)], WHITE, ow=9)                # Kabine
    c.poly([(146, 108), (182, 56), (270, 56), (270, 108)], (110, 190, 240, 255), ow=6)
    c.poly([(290, 108), (290, 56), (380, 56), (430, 108)], (110, 190, 240, 255), ow=6)
    c.rect(20, 150, 540, 176, (40, 90, 220, 255))                                      # Streifen
    c.text((300, 163), "POLIZEI", 24, WHITE, f="blk")
    for wx in (118, 438):
        c.ell(wx, 208, 40, 40, (30, 30, 42, 255), ow=8); c.ell(wx, 208, 18, 18, SILVER_D, ow=4)
    c.ell(530, 140, 14, 12, (255, 240, 170, 255), ow=4)
    blue, red = ((70, 150, 255), (255, 70, 80)) if phase == 0 else ((30, 60, 120), (130, 30, 40))
    c.rect(235, 18, 275, 42, blue + (255,), r=6, ow=5); c.rect(285, 18, 325, 42, red + (255,), r=6, ow=5)
    _pc[k] = c.out()
    return _pc[k]


# ----------------------------------------------------------------- Streifenlicht-Glow
def _glow(col):
    k = ("glow", col)
    if k not in _pc:
        im = Image.new("RGBA", (W, H), col + (0,))
        px = im.load()
        a = Image.new("L", (W, 1))
        ap = a.load()
        for x in range(W):
            t = x / W
            ap[x, 0] = int(255 * max(0.0, 1 - t / 0.75) ** 2)
        a = a.resize((W, H))
        im.putalpha(a)
        _pc[k] = im
    return _pc[k]


def _tint(base, col, flip, amt):
    g = _glow(col)
    if flip:
        g = g.transpose(Image.FLIP_LEFT_RIGHT)
    a = g.getchannel("A").point(lambda v: int(v * amt))
    g = g.copy(); g.putalpha(a)
    base.alpha_composite(g)


def lights(base, t, amt=0.55):
    """Blau-rotes Wechsellicht links/rechts (ueber das ganze Bild)."""
    ph = int(t * 5) % 2
    _tint(base, (50, 110, 255), False, amt if ph == 0 else amt * 0.25)
    _tint(base, (255, 50, 70), True, amt if ph == 1 else amt * 0.25)


def beam(base, src, dst, w=70):
    """Taschenlampen-Kegel von src zu dst."""
    dx, dy = dst[0] - src[0], dst[1] - src[1]
    L = math.hypot(dx, dy) or 1
    nx, ny = -dy / L, dx / L
    c = Cv(W, H, S=1)
    pts = [src, (dst[0] + nx * w, dst[1] + ny * w), (dst[0] - nx * w, dst[1] - ny * w)]
    c.poly(pts, (255, 252, 210, 70))
    base.alpha_composite(c.im)


# ----------------------------------------------------------------- Handschellen-Nahaufnahme
def _ring(c, cx, cy, rx, ry, closed):
    """Handschellenring (Silber) um ein Handgelenk; offen = Luecke oben rechts."""
    box = (cx - rx, cy - ry, cx + rx, cy + ry)
    a0, a1 = (0, 360) if closed else (40, 330)
    c.arc((box[0] - 6, box[1] - 6, box[2] + 6, box[3] + 6), a0, a1, 44, OUT)
    c.arc(box, a0, a1, 32, SILVER)
    c.arc((box[0] + 8, box[1] + 6, box[2] - 8, box[3] - 6), 190, 260, 8, WHITE)
    if closed:
        c.rect(cx + rx - 26, cy - 18, cx + rx + 22, cy + 18, SILVER_D, r=8, ow=6)
        c.ell(cx + rx - 2, cy, 7, 7, OUT)


def cuffs_closeup(p, snapped):
    """Zwei Handgelenke (links Harry-Handschuh, rechts Voss), Ringe schliessen sich mit p (0..1)."""
    k = ("cu", round(p * 12), snapped)
    if k in _pc:
        return _pc[k]
    c = Cv(980, 700)
    # Hintergrund: Strahlen
    c.rect(0, 0, 980, 700, (28, 34, 80, 255), r=40)
    for i in range(16):
        a0 = i * 22.5
        c.pie((-420, -190, 1400, 890), a0, a0 + 11.25, (40, 50, 112, 255))
    sp = 130 * (1 - p)
    xl, xr = 300 - sp * 0.9, 680 + sp * 0.9
    yy = 330 + 30 * (1 - p)
    # Unterarme (von oben)
    c.line([(xl - 70, -20), (xl, yy - 60)], 120, OUT); c.line([(xl - 70, -20), (xl, yy - 60)], 98, (46, 40, 70, 255))
    c.line([(xr + 70, -20), (xr, yy - 60)], 120, OUT); c.line([(xr + 70, -20), (xr, yy - 60)], 98, (98, 106, 128, 255))
    c.line([(xl, yy - 60), (xl, yy + 90)], 100, OUT); c.line([(xl, yy - 60), (xl, yy + 90)], 82, (30, 24, 44, 255))
    c.line([(xr, yy - 60), (xr, yy + 90)], 100, OUT); c.line([(xr, yy - 60), (xr, yy + 90)], 82, SKIN)
    # Haende
    c.ell(xl, yy + 170, 74, 84, (30, 24, 44, 255), ow=9)
    c.ell(xr, yy + 170, 74, 84, SKIN, ow=9)
    for dx in (-36, -12, 12, 36):
        c.line([(xl + dx, yy + 220), (xl + dx, yy + 244)], 5, (60, 50, 80, 255), cap=False)
        c.line([(xr + dx, yy + 220), (xr + dx, yy + 244)], 5, (214, 160, 124, 255), cap=False)
    # Kette
    n = 5
    for i in range(n):
        t = (i + 1) / (n + 1)
        x = xl + 56 + (xr - 56 - xl - 56) * t
        y = yy + 20 + 22 * math.sin(math.pi * t)
        c.ell(x, y, 26, 14, None, ow=9, oc=SILVER_D) if False else c.ell(x, y, 24, 13, SILVER, ow=7)
    _ring(c, xl, yy + 40, 78, 38, p > 0.55)
    _ring(c, xr, yy + 40, 78, 38, p > 0.85)
    # Schlussstein
    if snapped:
        c.rect(0, 0, 980, 700, None, r=40)
    _pc[k] = c.out()
    return _pc[k]


def klick_text(el):
    c = Cv(700, 300)
    pts = []
    for i in range(24):
        r = 150 if i % 2 == 0 else 100
        a = i * math.pi / 12
        pts.append((350 + math.cos(a) * r * 1.35, 150 + math.sin(a) * r))
    c.poly(pts, (255, 214, 60, 255), ow=8)
    c.text((350, 150), "KLICK!", 118, RED, ow=12)
    return c.out()


# ----------------------------------------------------------------- Szene
def _ease(p):
    p = max(0.0, min(1.0, p))
    return 1 - (1 - p) ** 3


def _put(base, im, x, feet_y, alpha=1.0):
    """Figur mit Fusspunkt (x, feet_y): Sprite-Unterkante (bei Skalierung) liegt am Boden."""
    base.paste(im, (int(x - im.width / 2), int(feet_y - im.height * 0.94)), im)


def draw(base, o, lt):
    a = o["at"]                    # [b2, b3, cu, snap, b4] (Shot-Zeiten)
    b2, b3, cu, snap, b4 = a
    SC = 0.8
    t = lt
    # Beat-Wechsel-Blitz
    flash = 0.0
    for tb in (b2, b3, b4):
        if 0 <= lt - tb < 0.16:
            flash = max(flash, 0.34 * (1 - (lt - tb) / 0.16))
    lights(base, t, 0.62)
    walk = int(t * 4) % 2
    if lt < b3:                     # ---- Beat 1 + 2: Zugriff, Haende hoch
        e_in = _ease(lt / 0.55)
        up = _ease((lt - 0.9) / 0.5) if lt < b2 else 1.0
        hx, vx = 400, 690
        # Brandt (hinten, Mitte)
        _put(base, person("brandt", "hip", "stern", scale=0.8 * SC), 545, FEET_Y - 70)
        # Polizisten stuermen herein
        off = 40 * _ease((lt - b2) / 1.0) if lt >= b2 else 0
        cl_x = -220 + (150 + 220) * e_in + off
        cr_x = 1300 - (1300 - 930) * e_in - off
        st = (1 if walk else -1) if lt < 0.55 else 0
        beam(base, (cl_x + 130 * SC, FEET_Y - 470 * SC), (hx - 10, FEET_Y - 330 * SC), 90)
        beam(base, (cr_x - 130 * SC, FEET_Y - 470 * SC), (vx + 10, FEET_Y - 330 * SC), 90)
        shake = 4 * math.sin(t * 50) if lt < b2 + 0.8 else 0
        h_face = "angry" if b2 + 1.5 <= lt else "scared"
        arms_h = "up" if up > 0.5 else "down"
        _put(base, person("harry", arms_h, h_face, scale=SC), hx + shake, FEET_Y)
        _put(base, person("voss", arms_h, "scared", scale=SC), vx - shake, FEET_Y)
        _put(base, person("cop", "torch", "stern", stride=st, scale=SC, variant=1), cl_x, FEET_Y + 6)
        _put(base, person("cop", "torch", "stern", stride=-st, scale=SC, variant=2, flip=True), cr_x, FEET_Y + 6)
        # "!" ueber den Verdaechtigen
        if lt < b2 + 0.4 and lt > 0.5:
            c = Cv(120, 140); c.text((60, 70), "!", 130, RED, ow=12)
            im = c.out()
            base.paste(im, (hx - 60, 480), im); base.paste(im, (vx - 60, 480), im)
    elif lt < cu:                   # ---- Beat 3a: Polizisten greifen zu
        k = _ease((lt - b3) / 0.6)
        hx, vx = 400, 690
        _put(base, person("brandt", "hip", "stern", scale=0.8 * SC), 545, FEET_Y - 70)
        _put(base, person("harry", "up", "angry", scale=SC), hx, FEET_Y)
        _put(base, person("voss", "up", "scared", scale=SC), vx, FEET_Y)
        cl_x = 190 + (hx - 120 - 190) * k
        cr_x = 890 + (vx + 120 - 890) * k
        _put(base, person("cop", "reach", "stern", scale=SC, variant=1), cl_x, FEET_Y + 6)
        _put(base, person("cop", "reach", "stern", scale=SC, variant=2, flip=True), cr_x, FEET_Y + 6)
    elif lt < b4:                   # ---- Beat 3b: Nahaufnahme Handschellen
        pp = _ease((lt - cu) / 0.3)
        p = max(0.0, min(1.0, (lt - cu) / max(0.1, snap - cu)))
        sn = lt >= snap
        im = cuffs_closeup(p if not sn else 1.0, sn)
        card = Image.new("RGBA", (im.width + 24, im.height + 24), (255, 255, 255, 255))
        card.paste(im, (12, 12))
        m = Image.new("L", card.size, 0)
        ImageDraw.Draw(m).rounded_rectangle([0, 0, card.size[0] - 1, card.size[1] - 1], radius=40, fill=255)
        card.putalpha(m)
        sc_ = 0.82 + 0.18 * pp
        if sn:
            sc_ += 0.04 * max(0, 1 - (lt - snap) / 0.2)
        card = card.resize((int(card.width * sc_), int(card.height * sc_)), Image.BILINEAR)
        base.paste(card, (540 - card.width // 2, 720 - card.height // 2), card)
        if sn:
            el = lt - snap
            kk = klick_text(el)
            pe = ease_back_((el) / 0.25)
            kk = kk.resize((max(1, int(kk.width * pe)), max(1, int(kk.height * pe))), Image.BILINEAR).rotate(-9, expand=True, resample=Image.BICUBIC)
            base.paste(kk, (540 - kk.width // 2, 560 - kk.height // 2), kk)
        flash = max(flash, 0.5 * max(0, 1 - (lt - snap) / 0.14)) if sn else flash
    else:                           # ---- Beat 4: Abfuehren zum Streifenwagen, Brandt nickt Max zu
        el = lt - b4
        stp = 1 if int(lt * 7) % 2 else -1
        car = car_sprite(int(lt * 5) % 2)
        base.paste(car, (520, FEET_Y - 290), car)
        mv = _ease(el / 3.0)
        hx, vx = 330 + 70 * mv, 500 + 70 * mv
        # Begleit-Polizisten halb hinter den Festgenommenen
        c1 = person("cop", "reach", "stern", stride=stp, scale=SC * 0.92, variant=1, flip=True)
        c2 = person("cop", "reach", "stern", stride=stp, scale=SC * 0.92, variant=2)
        _put(base, c1, hx - 85, FEET_Y - 14)
        _put(base, c2, vx + 85, FEET_Y - 14)
        _put(base, person("harry", "front", "angry", stride=stp, cuffs=True, scale=SC), hx, FEET_Y)
        _put(base, person("voss", "front", "scared", stride=-stp, cuffs=True, scale=SC), vx, FEET_Y)
        # Brandt vorn links, nickt Max (unten links) zu
        ang = 7 * math.sin(el * 7) * max(0.0, 1 - el / 1.6)
        bimg = person("brandt", "hip", "smile", scale=SC, angle=ang)
        base.paste(bimg, (int(120 - bimg.width / 2), int(FEET_Y + 20 - bimg.height * 0.94)), bimg)
    if flash > 0.01:
        fl = Image.new("RGBA", (W, 790), (255, 255, 255, int(255 * flash)))
        base.alpha_composite(fl, (0, 330))


def ease_back_(p):
    p = max(0.0, min(1.0, p))
    c1, c3 = 1.70158, 2.70158
    return 1 + c3 * (p - 1) ** 3 + c1 * (p - 1) ** 2


if __name__ == "__main__":
    import sys
    from gfx import get_bg
    out = sys.argv[1]
    b = get_bg("garage").convert("RGBA")
    o = {"at": [3.0, 6.0, 7.0, 9.0, 10.0]}
    for i, tt in enumerate((1.2, 4.0, 6.5, 8.0, 9.3, 11.0)):
        f = b.copy(); draw(f, o, tt); f.convert("RGB").resize((540, 960)).save(out.replace(".png", f"_{i}.png"))
