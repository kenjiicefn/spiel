# -*- coding: utf-8 -*-
"""Profilbilder fuer @fcgraetsche (1080x1080 + runde Vorschau)."""
import os, math, random, sys
sys.path.insert(0, os.path.dirname(__file__))
from PIL import Image, ImageDraw
import fcart, gfx
from gfx import Cv, GOLD, OUT, WHITE
from fcart import LILA, LILA_D, GOLDJ

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
D = os.path.join(ROOT, "profilbild")
os.makedirs(D, exist_ok=True)


def rays(c, col_a, col_b, n=18, cx=540, cy=540):
    c.rect(0, 0, 1080, 1080, col_a + (255,))
    for i in range(n):
        if i % 2:
            continue
        a0 = 2 * math.pi * i / n
        a1 = 2 * math.pi * (i + 1) / n
        c.poly([(cx, cy), (cx + 1600 * math.cos(a0), cy + 1600 * math.sin(a0)), (cx + 1600 * math.cos(a1), cy + 1600 * math.sin(a1))], col_b + (255,))


def balls(c, seed=5, n=9, avoid=(540, 560, 360)):
    rnd = random.Random(seed)
    placed = 0
    tries = 0
    while placed < n and tries < 200:
        tries += 1
        x, y, r = rnd.randint(40, 1040), rnd.randint(40, 1040), rnd.randint(34, 58)
        if math.hypot(x - avoid[0], y - avoid[1]) < avoid[2] + r:
            continue
        b = fcart.football(r * 2)
        c.im.alpha_composite(b.resize((r * 4, r * 4), Image.LANCZOS), (int((x - r) * 2), int((y - r) * 2)))
        placed += 1


def ring(c, col=GOLDJ):
    c.ell(540, 540, 510, 510, None, ow=14, oc=col + (255,))
    c.ell(540, 540, 524, 524, None, ow=6, oc=OUT + (255,))


def make1():
    c = Cv(1080, 1080)
    rays(c, (92, 62, 190), (110, 78, 214))
    balls(c, n=10, avoid=(540, 520, 400))
    sp = gfx.sprite("idle", "joy", None, False, None)
    k = 1.08
    spr = sp.resize((int(sp.width * k), int(sp.height * k)), Image.LANCZOS)
    px, py = int(540 - 350 * k), int(560 - 400 * k)
    im = c.out().convert("RGBA")
    im.alpha_composite(spr.crop((0, 0, spr.width, min(spr.height, 1080 - py))), (px, py))
    cc = Cv(1080, 1080)
    ring(cc)
    cc.rect(150, 840, 930, 1000, LILA_D + (255,), r=60, ow=12)
    cc.text((540, 915), "FC GRÄTSCHE", 96, WHITE, ow=0)
    im.alpha_composite(cc.out())
    return im.convert("RGB")


def make2():
    c = Cv(1080, 1080)
    rays(c, (255, 200, 46), (255, 214, 90))
    balls(c, seed=9, n=10, avoid=(540, 470, 360))
    cr = fcart.crest(300)
    c.im.alpha_composite(cr.resize((1100, 1100), Image.LANCZOS), (530, 190))
    ring(c, LILA)
    c.rect(130, 800, 950, 960, LILA + (255,), r=60, ow=12)
    c.text((540, 875), "FC GRÄTSCHE", 100, WHITE, ow=0)
    c.rect(300, 975, 780, 1040, LILA_D + (255,), r=30, ow=8)
    c.text((540, 1008), "1 FOLLOW = 1 FAN", 40, GOLDJ)
    return c.out().convert("RGB")


def round_prev(im, out):
    m = Image.new("L", im.size, 0)
    ImageDraw.Draw(m).ellipse((0, 0, im.width, im.height), fill=255)
    r = Image.new("RGB", im.size, (20, 20, 30))
    r.paste(im, (0, 0), m)
    r.resize((540, 540), Image.LANCZOS).save(out)


if __name__ == "__main__":
    a = make1(); a.save(os.path.join(D, "profilbild_fcg_1_max.png")); round_prev(a, os.path.join(D, "profilbild_fcg_1_max_rund_vorschau.png"))
    b = make2(); b.save(os.path.join(D, "profilbild_fcg_2_wappen.png")); round_prev(b, os.path.join(D, "profilbild_fcg_2_wappen_rund_vorschau.png"))
    print("ok")
