# -*- coding: utf-8 -*-
"""Nacht-Szenen (Tag 13): Einbrecher (Sprite + Schatten), Taschenlampenkegel, Max im Bett, Szenen-Overlays 'nacht_cold' und 'nacht_stellen'.
Alles PIL im Stil der Max-Figur (Flat-2D, dicke Kontur). Wird von overlays.draw_overlay aufgerufen."""
import math
from PIL import Image, ImageDraw
from gfx import *

CX = 200
STRIPE = (236, 236, 244)
DARKC = (34, 34, 48)
SKIN_ = (246, 201, 165)
ARM_ = {
    "down": (((-118, 400), (-108, 490)), ((118, 400), (108, 490))),
    "up":   (((-150, 215), (-128, 100)), ((150, 215), (128, 100))),
    "run":  (((-130, 380), (-176, 300)), ((136, 410), (190, 480))),
}
_c = {}


def make_intruder(pose="down", face="norm", shadow=False):
    """Einbrecher 400 x 700: schwarze Maske (Augenschlitz), gestreiftes Shirt, Beutesack. shadow=True: reine Silhouette mit leuchtenden Augen."""
    c = Cv(400, 700)
    ow = 0 if shadow else 9
    SH = (7, 6, 26, 255)
    col = lambda v: SH if shadow else v + (255,)
    # Sack hinter dem Koerper
    c.ell(CX + 118, 330, 66, 92, col((200, 160, 100)), ow=ow)
    c.poly([(CX + 96, 252), (CX + 140, 252), (CX + 128, 280), (CX + 108, 280)], col((170, 128, 74)), ow=ow)
    if not shadow:
        c.ell(CX + 118, 348, 20, 20, (170, 128, 74, 255), ow=6)
    stride = 1 if pose == "run" else 0
    for side in (-1, 1):
        sx = CX + side * 46
        off = stride * 30 * side
        c.rect(sx - 36 + off * 0.3, 480, sx + 36 + off * 0.3, 640, col(DARKC), r=18, ow=ow)
        c.ell(sx + off * 0.5 + side * 6, 655, 54, 28, col((14, 12, 20)), ow=ow)
    c.poly([(CX - 104, 262), (CX + 104, 262), (CX + 112, 500), (CX - 112, 500)], col(STRIPE), ow=ow)
    if not shadow:
        for yy in range(286, 500, 38):
            c.rect(CX - 100, yy, CX + 100, yy + 17, (28, 26, 40, 255))
        c.poly([(CX - 104, 262), (CX + 104, 262), (CX + 112, 500), (CX - 112, 500)], None, ow=9)
    aL, aR = ARM_[pose]
    shL, shR = (CX - 92, 292), (CX + 92, 292)
    for (sh, (el, ha)) in ((shL, aL), (shR, aR)):
        c.line([sh, (CX + el[0], el[1]), (CX + ha[0], ha[1])], 0 if shadow else 66, OUT) if not shadow else None
    for (sh, (el, ha)) in ((shL, aL), (shR, aR)):
        c.line([sh, (CX + el[0], el[1]), (CX + ha[0], ha[1])], 56 if shadow else 48, col((60, 60, 76)))
    for (el, ha) in (aL, aR):
        c.ell(CX + ha[0], ha[1], 32, 32, col((20, 18, 28)), ow=ow)
    c.rect(CX - 36, 232, CX + 36, 276, col(DARKC), ow=ow)
    c.ell(CX, 168, 92, 86, col((26, 24, 36)), ow=ow + 1 if not shadow else 0)           # Kopf mit Maske
    c.rect(CX - 94, 96, CX + 94, 132, col((58, 58, 84)), r=14, ow=ow)               # Muetzenrand
    c.ell(CX, 78, 28, 28, col((58, 58, 84)), ow=ow)
    if shadow:
        for ex in (-32, 32):
            c.ell(CX + ex, 170, 22, 13, (255, 252, 214, 255))
        return c.out()
    c.rect(CX - 62, 148, CX + 62, 198, SKIN_ + (255,), r=22, ow=7)                  # Augenschlitz
    wide = face == "scared"
    for ex in (-30, 30):
        c.ell(CX + ex, 172, 20, 24 if wide else 17, WHITE + (255,), ow=5)
        c.ell(CX + ex + (4 if pose == "run" else 0), 174, 8, 9, OUT + (255,))
    if wide:
        c.line([(CX - 54, 136), (CX - 12, 146)], 9, OUT); c.line([(CX + 12, 146), (CX + 54, 136)], 9, OUT)
    else:
        c.line([(CX - 54, 140), (CX - 12, 152)], 9, OUT); c.line([(CX + 12, 152), (CX + 54, 140)], 9, OUT)
    return c.out()


def intruder(pose="down", face="norm", scale=1.0, angle=0.0, shadow=False, flip=False):
    k = ("intr", pose, face, round(scale, 2), round(angle, 1), shadow, flip)
    if k not in _c:
        im = make_intruder(pose, face, shadow)
        if flip:
            im = im.transpose(Image.FLIP_LEFT_RIGHT)
        if abs(scale - 1) > 0.005:
            im = im.resize((int(im.width * scale), int(im.height * scale)), Image.LANCZOS)
        if abs(angle) > 0.05:
            im = im.rotate(angle, resample=Image.BICUBIC, expand=True, center=(im.width / 2, im.height))
        _c[k] = im
    return _c[k]


def _ease(p):
    p = max(0.0, min(1.0, p))
    return 1 - (1 - p) ** 3


def cone(base, src, dst, w=110, a=1.0):
    """Weicher Taschenlampenkegel von src nach dst (mehrere Schichten) plus heller Fleck am Ziel."""
    dx, dy = dst[0] - src[0], dst[1] - src[1]
    L = math.hypot(dx, dy) or 1
    nx, ny = -dy / L, dx / L
    c = Cv(W, H, S=1)
    for k, (ww, al) in enumerate(((1.0, 34), (0.78, 36), (0.56, 40), (0.34, 44))):
        pts = [(src[0] + nx * 8, src[1] + ny * 8), (dst[0] + nx * w * ww, dst[1] + ny * w * ww),
               (dst[0] - nx * w * ww, dst[1] - ny * w * ww), (src[0] - nx * 8, src[1] - ny * 8)]
        c.poly(pts, (255, 250, 205, int(min(255, al * a * 1.3))))
    c.ell(dst[0], dst[1], w * 0.95, w * 1.15, (255, 250, 215, int(46 * a)))
    c.ell(dst[0], dst[1], w * 0.6, w * 0.75, (255, 252, 225, int(52 * a)))
    base.alpha_composite(c.im)


def _vig():
    if "vig" not in _c:
        import numpy as np
        yy, xx = np.mgrid[0:H // 4, 0:W // 4]
        d = np.sqrt(((xx - W / 8) / (W / 8)) ** 2 + ((yy - H / 8) / (H / 8)) ** 2)
        a = np.clip((d - 0.55) / 0.75, 0, 1) ** 1.6
        im = Image.new("RGBA", (W // 4, H // 4), (8, 0, 14, 0))
        im.putalpha(Image.fromarray((a * 255).astype("uint8")))
        _c["vig"] = im.resize((W, H), Image.BILINEAR)
    return _c["vig"]


def vignette(base, amt):
    v = _vig()
    a = v.getchannel("A").point(lambda x: int(x * amt))
    v = v.copy(); v.putalpha(a)
    base.alpha_composite(v)


def beat_level(t):
    """Herzschlag: zwei Schlaege pro Periode, Periode wird kuerzer."""
    per = max(0.62, 1.0 - 0.05 * t)
    ph = (t % per)
    return max(math.exp(-((ph - 0.0) / 0.07) ** 2), 0.7 * math.exp(-((ph - 0.2) / 0.07) ** 2))


def bed_max(base, lt, face_scared):
    """Max liegt im Bett (Kopf mit Beanie ueber der Bettdecke), unten links."""
    sp = sprite("idle", "shock" if face_scared else "worry", None, (lt % 3.0) < 0.1, None)
    head = sp.crop((90, 50, 610, 640))
    sc = 0.62
    head = head.resize((int(head.width * sc), int(head.height * sc)), Image.LANCZOS)
    tr = 3.0 * math.sin(lt * 31) if face_scared else 0.0
    cx, cy = 330 + tr, 1470
    c = Cv(W, 460, S=1)
    # Matratze + Kissen
    c.rect(40, 250, 900, 440, (214, 222, 245, 255), r=40, ow=9)
    c.ell(300, 250, 190, 70, (245, 245, 252, 255), ow=8)
    bed = c.out()
    base.paste(bed, (0, 1300), bed)
    base.paste(head, (int(cx - head.width / 2), int(cy - head.height + 150)), head)
    c2 = Cv(W, 460, S=1)
    c2.rect(190, 330, 880, 446, (120, 86, 200, 255), r=40, ow=9)           # Bettdecke
    for x in range(250, 860, 90):
        c2.line([(x, 340), (x, 436)], 10, (96, 66, 170, 255), cap=False)
    c2.poly([(190, 360), (230, 320), (330, 322), (360, 360)], (140, 104, 220, 255), ow=7)
    ov = c2.out()
    base.paste(ov, (0, 1300), ov)
    if face_scared:   # Schweiss-Z / Zittern: kleine Wellen neben dem Kopf
        d = ImageDraw.Draw(base)
        for k in (-1, 1):
            x = cx + k * 215
            d.arc([x - 22, 1360, x + 22, 1420], 250, 110 if k < 0 else 290, fill=WHITE, width=6)


def draw_cold(base, o, lt):
    """Cold Open: Lichtkegel aus dem Flur schwenkt ueber die Wand, riesiger Einbrecher-Schatten, Herzklopfen-Vignette."""
    sw = o["at"][0]                              # Zeitpunkt, an dem Max den Schatten erkennt
    # Schatten auf der Wand (wird groesser, wackelt)
    k = _ease((lt - 0.6) / 4.5)
    s = 0.62 + 0.62 * k
    sh = intruder("down", "norm", scale=s, shadow=True)
    sx = 690 + 12 * math.sin(lt * 1.7)
    sy = 1085 - 4 * math.sin(lt * 3.1)
    shl = Image.new("RGBA", base.size, (0, 0, 0, 0))
    shl.paste(sh, (int(sx - sh.width / 2), int(sy - sh.height * 0.94)), sh)
    shl.putalpha(shl.getchannel("A").point(lambda v: int(v * 0.92)))
    # Kegel: erst Wand-Schwenk, dann Schwenk zum Bett
    src = (315, 1020)
    if lt < sw:
        dst = (470 + 330 * _ease(lt / max(sw, 0.5)) , 800 + 40 * math.sin(lt * 2.0))
    else:
        e = _ease((lt - sw) / 1.0)
        dst = (800 - 520 * e, 800 + 640 * e)
    fl = 1.0 if (int(lt * 17) % 13) else 0.55          # Flackern
    base.alpha_composite(shl)
    cone(base, src, dst, w=120 + 20 * math.sin(lt * 3), a=fl)
    bed_max(base, lt, lt >= sw - 0.1)
    vignette(base, 0.55 + 0.55 * beat_level(lt))


def tip_of_torch(bx, bfeet, bscale):
    """Position der Taschenlampe (Lampenkopf) von Brandt (arms='torch', nicht gespiegelt)."""
    x0 = bx - CX * bscale
    y0 = bfeet - 700 * bscale * 0.94
    return (x0 + 372 * bscale, y0 + 135 * bscale)


def draw_stellen(base, o, lt, bg):
    """Szene: Brandt leuchtet auf das Sofa, Einbrecher dahinter (Haende hoch), rennt zum Balkon und ist weg."""
    on, shout, gone_l = o["at"]
    tip = tip_of_torch(o["bx"], o["bfeet"], o["bscale"])
    flee0 = shout + 0.55
    flee1 = flee0 + 0.85
    sofa_hide = bg.crop((380, 790, 840, 1130))                       # Sofa-Vorderseite verdeckt den Koerper
    hid = lt < flee0
    px = 590
    if lt < flee0:
        pose, face = ("up", "scared") if lt >= on + 0.45 else ("down", "norm")
        rise = _ease((lt - 0.0) / 0.35) if lt >= on else 0.0
        im = intruder(pose, face, scale=0.86)
        ypos = 1110 + (1 - 1.0) * 0       # Fusspunkt hinter dem Sofa
        shake = 3 * math.sin(lt * 40) if lt >= on + 0.45 else 0
        # vor dem Licht ist er gebueckt (kleiner/tiefer)
        dy = 110 * (1 - _ease((lt - on) / 0.3)) if lt >= on else 110
        base.paste(im, (int(px - im.width / 2 + shake), int(ypos - im.height * 0.94 + dy)), im)
        base.paste(sofa_hide, (380, 790))
    elif lt < flee1:
        p = (lt - flee0) / (flee1 - flee0)
        x = px + (955 - px) * _ease(p) ** 1.3
        im = intruder("run", "scared", scale=0.86, angle=-8)
        y = 1062 - 18 * abs(math.sin(p * 9))
        alpha = 1.0 if p < 0.75 else max(0.0, 1 - (p - 0.75) / 0.25)
        t = im
        if alpha < 0.99:
            t = im.copy(); t.putalpha(im.getchannel("A").point(lambda v: int(v * alpha)))
        base.paste(t, (int(x - im.width / 2), int(y - im.height * 0.94)), t)
    # Balkontuer geoeffnet + Vorhang weht, sobald er weg ist
    if lt >= flee1 - 0.15:
        c = Cv(W, 700, S=1)
        e = _ease((lt - flee1 + 0.15) / 0.4)
        c.rect(890, 70, 890 + 120 * e, 700, (18, 22, 60, 255))
        wob = 14 * math.sin(lt * 5)
        c.poly([(1000, 30), (1050, 30), (1050 + wob, 700), (940 + wob * 2, 700)], (214, 80, 110, 235), ow=7)
        img = c.out()
        base.alpha_composite(img, (0, 400))
    # Kegel
    if lt >= on:
        e = _ease((lt - on) / 0.5)
        tgt = (px, 930) if lt < flee0 else (px + (930 - px) * min(1, (lt - flee0) / 0.5), 930)
        dst = (880 + (tgt[0] - 880) * e, 800 + (tgt[1] - 800) * e)
        fl = 1.0 if (int(lt * 19) % 11) else 0.6
        cone(base, tip, dst, w=125, a=fl)


def draw_sneak(base, o, lt):
    """Stille Spannungs-Szene: Lichtkegel des Einbrechers huscht ueber die Wand, sein Schatten lugt aus dem Flur."""
    src = (330, 1030)
    x = 640 + 260 * math.sin(lt * 1.1)
    y = 760 + 70 * math.sin(lt * 1.9 + 1.0)
    # Schatten lugt aus dem dunklen Flur (links), Augen leuchten
    k = _ease((lt - 0.9) / 0.9)
    if k > 0:
        sh = intruder("down", "norm", scale=0.8, shadow=True)
        px = 330 - 90 * (1 - k)
        base.alpha_composite(Image.new("RGBA", base.size, (0, 0, 0, 0)))
        layer = Image.new("RGBA", base.size, (0, 0, 0, 0))
        layer.paste(sh, (int(px - sh.width / 2), int(1085 - sh.height * 0.94)), sh)
        # nur im Flur-Durchgang sichtbar (x 250..410)
        m = Image.new("L", base.size, 0)
        ImageDraw.Draw(m).rectangle([252, 424, 408, 1086], fill=255)
        a = layer.getchannel("A")
        from PIL import ImageChops
        layer.putalpha(ImageChops.multiply(a, m))
        base.alpha_composite(layer)
    fl = 1.0 if (int(lt * 15) % 9) else 0.5
    cone(base, src, (x, y), w=110, a=fl)
    vignette(base, 0.4 + 0.5 * beat_level(lt + 1.0))
