# -*- coding: utf-8 -*-
"""Tag 16, Szenen im Look 2 (Shot-IDs pa..pl): Mama erzaehlt, Rueckblende, Brandt ist der Vater, Erpresserzettel."""
import math, random
from PIL import Image, ImageDraw, ImageFilter, ImageChops
import art2 as A
from art2 import Hi, memo, W, H, OUT, WHITE, GOLD, GREEN, RED, PINK, CYAN, add, glow
from look2 import (Stage, put, cue, mouth, Max, vign, bloom, speed, word, fxword, confetti, rays, rain, flash, shake, burst_bg, pcard, icon,
                   clamp, eo, eio, back, lerp, P1)
import look15 as L15
from look15 import young_mama, baby, pot, family


# ---------------------------------------------------------------- Kunst
def tint(im, rgb): return ImageChops.multiply(im, Image.new("RGB", im.size, rgb))


def roomblur(lt, mul=(215, 195, 205)):
    b = memo("rb16", lambda: A.room().convert("RGB").resize((280, 480), Image.BILINEAR).filter(ImageFilter.GaussianBlur(5)).resize((1400, 2400), Image.BICUBIC)); x = int(160 + 24 * math.sin(lt * .8)); return tint(b.crop((x, 240, x + W, 240 + H)), mul)


def sunset():
    def mk():
        c = Hi(W, H, S=1)
        for i in range(96): c.rect(0, i * 20, W, i * 20 + 21, (255, 214 - i, 130 + i))
        c.ell(760, 560, 170, 170, (255, 248, 200)); c.poly([(0, 1180), (260, 1040), (560, 1160), (860, 1020), (W, 1120), (W, H), (0, H)], (150, 120, 170), ow=8); c.poly([(0, 1420), (380, 1330), (760, 1400), (W, 1320), (W, H), (0, H)], (104, 176, 110), ow=9)
        im = c.im.convert("RGB"); add(im, glow((1300, 1300), (150, 110, 50), 1.5), 760, 560); return im
    return memo("sunset", mk)


def heart(s=120):
    def mk():
        c = Hi(200, 190); c.ell(62, 66, 50, 50, (255, 70, 110), ow=10); c.ell(138, 66, 50, 50, (255, 70, 110), ow=10); c.poly([(20, 92), (180, 92), (100, 178)], (255, 70, 110), ow=10); c.rect(58, 56, 142, 100, (255, 70, 110)); c.ell(54, 54, 14, 12, (255, 190, 205)); return c.im
    return memo("heart16", mk)


def doorfoot():
    """Wohnungstuer von innen, unterer Teil, mit Lichtspalt. 1080 x 1920."""
    def mk():
        c = Hi(W, H, S=1); c.rect(0, 0, W, 1180, (78, 66, 130)); c.rect(90, -40, 990, 1180, (74, 44, 48), ow=16); c.rect(150, -40, 930, 1160, (132, 76, 60), ow=12)
        c.rect(230, -40, 850, 380, (112, 62, 52), ow=10); c.rect(230, 480, 850, 1030, (112, 62, 52), ow=10); c.ell(840, 430, 44, 44, GOLD, ow=11); c.rect(150, 1146, 930, 1184, (255, 226, 130), ow=7)
        for i in range(8): c.rect(0, 1184 + i * 96, W, 1184 + (i + 1) * 96, ((96, 62, 78), (86, 54, 72))[i % 2], ow=6)
        im = c.im.convert("RGB"); add(im, glow((1500, 620), (170, 130, 50), 1.4), 540, 1210); return im
    return memo("doorfoot", mk)


def ransom():
    """Erpresserzettel aus ausgeschnittenen Buchstaben, 860 x 900."""
    def mk():
        c = Hi(860, 900); c.poly([(30, 30), (826, 14), (840, 874), (16, 888)], (246, 238, 216), ow=12); rr = random.Random(4); cols = [(255, 226, 90), (255, 120, 140), (130, 210, 255), WHITE, (150, 230, 160), (30, 26, 50)]
        def line(t, y, sz, x0=430):
            w = sz * .78; x = x0 - w * (len(t) - 1) / 2
            for ch in t:
                if ch != " ":
                    col = rr.choice(cols); dy = rr.uniform(-9, 9); q = rr.uniform(-7, 7); a, b = w * .47, sz * .56; c.poly([(x - a + q, y - b + dy), (x + a, y - b + dy - q), (x + a - q, y + b + dy), (x - a, y + b + dy + q)], col, ow=7); c.text((x, y + dy), ch, int(sz * .84), WHITE if sum(col) < 200 else OUT, f="b")
                x += w * (1 if ch != " " else .7)
        line("100.000 €", 170, 104); line("BIS MORGEN", 350, 106); line("ODER ALLE", 530, 100); line("ERFAHREN ES", 700, 92); return c.im
    return memo("ransom", mk)


def crook(k, mood="red"): return A.burglar(mood, pose="down")


# ---------------------------------------------------------------- Szenen
def s_a(sh, lt):
    b = cue(sh, "l1"); v = cue(sh, "l0#4")
    if lt < b - .04:
        im = roomblur(lt); z = lerp(.92, 1.06, eio(lt / b))
        put(im, Max(sh, lt, "hold", "worry", "warm"), 490, 1590, z * .88, -2, shadow=.5); im = vign(bloom(im, .4), .8); fxword(im, "VATER?!", 540, 380, 250, GOLD, lt - v, -6); return shake(flash(im, lt - v, .6, .18, WHITE), lt - v, 30)
    e = lt - b; im = roomblur(lt, (150, 130, 190)); put(im, A.mama("sad", mouth(sh, "mama", lt), "warm", "hips", lt % 1.5 < .13), 500, 1440, lerp(1.0, 1.1, eio(e / 2)), -2, shadow=.5); rain(im, lt, (0, 0, W, H), 26); return flash(vign(bloom(im, .4), .9), e, .5, .25)


def s_b(sh, lt):
    b = cue(sh, "l0#5"); m = cue(sh, "l0#6"); im = burst_bg("gold" if lt >= b else "blue", lt * 4); speed(im, lt, 540, 1000, a=70, r0=760); hop = abs(math.sin(lt * 7)) * 34
    if lt < b:
        put(im, Max(sh, lt, "pointcam", "smug", "day", "hold", lt / .2), 500, 1680 - hop, .80 * back(lt / .3), 3 * math.sin(lt * 7), shadow=.4); fxword(im, "TAG 16", 540, 490, 350, WHITE, lt, -5, b - .05); return shake(im, lt, 30)
    e = lt - b
    if lt < m + .5:
        k = eo((lt - m) / .4) if lt > m else 0; put(im, Max(sh, lt, "armsup", "joy", "day", "pointcam", e / .2), 500, 1800 - hop + 900 * k, .74, 3 * math.sin(lt * 7), shadow=.4)
    if lt >= m: put(im, A.mama("shock", "open" if int(lt * 9) % 2 else "small", "day", "up", lt % 1.7 < .1), 500, 1630 + 900 * (1 - eo((lt - m) / .35)), .80, 2 * math.sin(lt * 6), shadow=.5)
    put(im, word("A", 420, WHITE), 540, 450, back(e / .2, 2.6) * (1 + .05 * math.sin(lt * 8)), -8, shadow=.5); confetti(im, lt, e, 70); return shake(flash(im, e, .7, .2, WHITE), e, 34)


ROWS = (("like", "34", "+34 €", (232, 48, 92)), ("share", "12", "+24 €", (20, 158, 100)), ("view", "513", "+1.026 €", (124, 70, 226)))


def rowcard(i):
    k, n, v, col = ROWS[i]
    def mk():
        c = pcard(900, 220, col); c.im.alpha_composite(icon(k).resize((310, 310), Image.LANCZOS), (60, 74)); c.text((270, 122), n, 124, WHITE, anchor="lm", ow=8); c.rect(510, 44, 876, 200, GOLD, r=34, ow=10); c.text((693, 124), v, 78, OUT); return c.im
    return memo(("row16", i), mk)


def s_c(sh, lt):
    cs = [cue(sh, f"l0#{i}") for i in (0, 2, 4)]; t = cue(sh, "l1#1"); e2 = lt - t; im = burst_bg("gold" if e2 > 0 else "blue", lt * 2.4); up = eo(e2 / .25) if e2 > 0 else 0
    if up < 1:
        for i, a in enumerate(cs):
            e = lt - a
            if e > 0: put(im, rowcard(i), 510 + (1 if i % 2 else -1) * 1000 * (1 - back(e / .26, 1.6)), 410 + i * 240 - 1400 * up, .5, (-1.5, 1.5)[i % 2] + 2 * math.sin(e * 28) * max(0, 1 - e * 3), shadow=.5)
        put(im, Max(sh, lt, "pointcam", "smug", "day"), 480, 2170 + 400 * up, .57, 2 * math.sin(lt * 6), shadow=.4)
    if e2 > 0:
        speed(im, lt, 540, 800, a=80, r0=760); d = ImageDraw.Draw(im); rr = random.Random(6)
        for i in range(44):
            v = rr.uniform(700, 1300); x = rr.uniform(0, W) + 30 * math.sin(lt * 3 + i); y = rr.uniform(-1900, 0) + v * e2; w = abs(math.cos(lt * 5 + i)) * 32 + 5; d.ellipse([x - w, y - 34, x + w, y + 34], fill=GOLD, outline=OUT, width=6); d.ellipse([x - w * .6, y - 21, x + w * .6, y + 21], fill=(255, 228, 130))
        put(im, Max(sh, lt, "armsup", "joy", "day"), 490, 1790 - abs(math.sin(lt * 7)) * 36, .78, 3 * math.sin(lt * 7), shadow=.4); fxword(im, "+1.084 €", 540, 500, 270, WHITE, e2, -5); im = shake(flash(im, e2, .7, .2, WHITE), e2, 34)
    return im


def s_d(sh, lt):
    im = burst_bg("vio", lt * 2); b = cue(sh, "l0#7"); e = lt; put(im, P1(), 540 + 1000 * (1 - eo(e / .22)) - 1300 * eio((lt - b + .1) / .2), 560, .86 * (1 + .03 * eo(e / 3)), -3 + 1.2 * math.sin(e * 24) * max(0, 1 - e * 4), shadow=.6)
    put(im, Max(sh, lt, "pointcam", "smug", "day", "hold", lt / .2), 490, 1590, .66, 2 * math.sin(lt * 5), shadow=.4)
    if lt > b: fxword(im, "IHR ENTSCHEIDET!", 540, 540, 168, GOLD, lt - b, -5); im = shake(im, lt - b, 26)
    return im


def s_e(sh, lt):
    v, p = cue(sh, "l0#5"), cue(sh, "l0#10"); z = lerp(1.0, 1.14, eio(lt / 4.5)); im = sunset().copy(); hug = eo((lt - v + .2) / .5)
    for i in range(12):
        q = lt - v - i * .12
        if q > 0: q %= 2.2; put(im, heart(), 540 + math.sin(i * 2.4) * 330 + 30 * math.sin(lt * 3 + i), 1050 - 560 * q, (.24 + .10 * (i % 3)) * min(1, q * 5), 14 * math.sin(lt * 3 + i), clamp((2.2 - q) * 2))
    put(im, A.person("brandt", "down", "smile", "day"), 800 - 40 * hug, 1390, 1.16 * z, 2 * math.sin(lt * 2) - 3 * hug, shadow=.45); put(im, young_mama(), 240 + 50 * hug, 1560, .50 * z, -2 * math.sin(lt * 2) + 4 * hug, shadow=.45)
    im = tint(im, (255, 236, 204)); im = vign(bloom(im, .4), .75); fxword(im, "VOR 19 JAHREN", 540, 370, 180, WHITE, lt - .15, -4, v - .2); fxword(im, "VERLIEBT", 540, 370, 220, (255, 110, 150), lt - v, -5, p - v - .1); fxword(im, "POLIZIST!", 540, 370, 210, CYAN, lt - p, -5); return flash(im, lt, .9, .4, (255, 246, 220))


def s_f(sh, lt):
    w, b = cue(sh, "l0#10"), cue(sh, "l1"); n = cue(sh, "l0#5")
    if lt >= b - .04:
        im = roomblur(lt); put(im, Max(sh, lt, "shrug", "worry", "warm", "hold", (lt - b) / .2), 490, 1600, .92, 2, shadow=.5); return vign(bloom(im, .4), .8)
    if lt < n:                                             # Verfolgungsjagd im Regen
        im = Image.new("RGB", (W, H), (20, 22, 58)); add(im, glow((1700, 1500), (60, 80, 160), 1.3), 540, 800); d = ImageDraw.Draw(im); rr = random.Random(3)
        for i in range(16):
            x = (i * 210 - lt * 900) % 3360 - 400; h = rr.uniform(500, 1000); d.rectangle([x, 1480 - h, x + 180, 1480], fill=(16, 14, 40)); [d.rectangle([x + 30 + 60 * (j % 2), 1540 - h + 90 * j, x + 62 + 60 * (j % 2), 1584 - h + 90 * j], fill=(255, 206, 90)) for j in range(int(h // 90) - 1) if (i * 7 + j * 3) % 4 == 0]
        d.rectangle([0, 1480, W, H], fill=(34, 30, 66)); run = abs(math.sin(lt * 13))
        for i, x in enumerate((760, 960)): put(im, A.burglar("night"), x + 20 * math.sin(lt * 5 + i), 1170 - 50 * abs(math.sin(lt * 13 + i)), .50, 10 + 4 * math.sin(lt * 13 + i), shadow=.4)
        put(im, A.person("brandt", "down", "angry", "night"), lerp(120, 300, lt / n), 1130 - 50 * run, .72, 9 + 4 * math.sin(lt * 13), shadow=.4); rain(im, lt, (0, 0, W, H), 90); speed(im, lt, 900, 1000, a=60, r0=700); fxword(im, "STEHEN BLEIBEN!", 540, 370, 160, WHITE, lt - .1, -5); return vign(im, .8)
    e = lt - n; st = Stage(700, 1160, lerp(1.1, 1.3, eio(e / 2)), 0, lt); st.layer(A.door_scene()); im = st.im; gone = eo((lt - w + .15) / .5)
    if gone < 1: put(im, A.person("brandt", "down", "stern", "night"), 540 + 40 * gone, 1160 - 60 * gone, .72 * (1 - .25 * gone), 0, 1 - gone)
    put(im, young_mama(True), 300, 1600, .66, 3, shadow=.5); rain(im, lt, (0, 0, W, H), 50); im = vign(tint(im, (190, 190, 240)), .95); fxword(im, "WEG.", 540, 380, 320, WHITE, lt - w, -4); return shake(flash(im, lt - w, .9, .3), lt - w, 26)


def s_g(sh, lt):
    a, b = cue(sh, "l0"), cue(sh, "l1")
    if lt < b - .04:
        st = L15.door(sh, lt, 1.25, 1.75, 2.4, 1080); im = vign(st.im, .9); im = flash(im, lt - .25, .9, .3); im = flash(im, lt - cue(sh, "l0#3"), .6, .2); fxword(im, "ER HAT ZUGEHÖRT!", 540, 360, 150, GOLD, lt - .35, -5); return shake(im, lt - .25, 24)
    e = lt - b; im = burst_bg("red", lt * 3); speed(im, lt, 540, 900, a=110, r0=740); put(im, A.max_("handshead", "scream", mouth(sh, "max", lt), False, "day"), 500, 1610, .92 * back(e / .2, 1.5), 3 * math.sin(lt * 34) * max(.15, 1 - e), shadow=.5); fxword(im, "BRANDT?!", 540, 370, 240, GOLD, e - .03, -6); return shake(flash(im, e, .8, .2, WHITE), e, 46)


def s_h(sh, lt):
    b = cue(sh, "l1"); g = cue(sh, "l1#4"); k = cue(sh, "l0#3")
    if lt < b - .04:
        im = burst_bg("red", lt * 3); speed(im, lt, 300, 900, a=90, r0=760); sw = math.sin(lt * 9); put(im, A.person("brandt", "down", "scared", "day"), 850, 1420, .98, 6 + 2 * math.sin(lt * 30), shadow=.5)
        put(im, A.mama("angry", mouth(sh, "mama", lt), "day", "hips", lt % 1.9 < .1), 290 + 14 * sw, 1560, .66 * back(lt / .2, 1.4), 4 + 2 * sw, shadow=.5); put(im, pot(), 600, 830 + 40 * sw, .56, -30 + 22 * sw, shadow=.5); fxword(im, "19 JAHRE!", 540, 370, 240, WHITE, lt - .05, -6, k - .1); fxword(im, "KLINGELN?!", 540, 370, 210, GOLD, lt - k, -5); return shake(im, lt, 40)
    e = lt - b; im = roomblur(lt); put(im, A.person("brandt", "fold", "scared", "warm", mouth(sh, "beamter", lt) == "open"), 540, 1370, lerp(1.25, 1.42, eio(e / 2)), 2 * math.sin(lt * 2), shadow=.5); im = vign(bloom(im, .4), .75); d = ImageDraw.Draw(im)
    for i in range(3):
        q = (lt * .8 + i * .33) % 1; x = 290 + i * 250; y = 620 + 260 * q; s = 16; d.polygon([(x, y - 2.2 * s), (x + s, y), (x - s, y)], fill=CYAN); d.ellipse([x - s, y - s, x + s, y + s], fill=CYAN)
    fxword(im, "3 METER WEITER", 540, 360, 170, GOLD, lt - g, -5); return im


def s_i(sh, lt):
    b = cue(sh, "l1"); v = cue(sh, "l0#4"); t = cue(sh, "l1#6"); j = cue(sh, "l1#4")
    if lt < b - .04:
        im = Image.new("RGB", (W, H), (60, 30, 50)); add(im, glow((1700, 2000), (190, 120, 60), 1.3), 540, 860); put(im, A.person("brandt", "down", "smile" if lt > v else "scared", "warm", mouth(sh, "beamter", lt) == "open"), 540, lerp(1480, 1560, eio(lt / b)), lerp(1.7, 2.1, eio(lt / b)), 0, shadow=0); im = vign(bloom(im, .5), .85); fxword(im, "DEIN VATER", 540, 1230, 210, GOLD, lt - v, -5); return shake(flash(im, lt - v, .6, .25, (255, 236, 190)), lt - v, 22)
    e = lt - b; on = lt >= j; im = burst_bg("gold" if on else "teal", lt * 3); f = "joy" if on else "deadpan"
    put(im, Max(sh, lt, "armsup" if on else "idle", f, "day", "idle", (lt - j) / .2), 490, 1640, .84, 3 * math.sin(lt * 6) if on else 0, shadow=.5); fxword(im, "KRASS.", 540, 400, 260, WHITE, e, -4, j - b - .05)
    if on:
        d = ImageDraw.Draw(im); rr = random.Random(9)
        for i in range(26):
            vv = rr.uniform(600, 1100); x = rr.uniform(0, W); y = rr.uniform(-1100, 100) + vv * (lt - j); w = abs(math.cos(lt * 5 + i)) * 30 + 5; d.ellipse([x - w, y - 32, x + w, y + 32], fill=GOLD, outline=OUT, width=6)
        fxword(im, "228 MONATE!", 540, 400, 200, WHITE, lt - t, -5)
    return im


def s_j(sh, lt):
    b = cue(sh, "l1"); z = cue(sh, "l0#5")
    if lt < b - .04:
        k = eio(lt / b); q = eo((lt - .3) / 1.5); im = doorfoot().copy(); st = math.sin(lt * 40) * 3 if q < 1 else 0
        n = ransom(); y = 1184 + 300 * q; hh = int(300 * q * 1.0)                      # Blatt kommt flach unter der Tuer durch
        if hh > 6:
            p = memo("flat16", lambda: n.resize((620, 300), Image.LANCZOS)); im.paste(p.crop((0, 300 - hh, 620, 300)), (int(230 + st), 1184), p.crop((0, 300 - hh, 620, 300)))
        d = ImageDraw.Draw(im, "RGBA")
        for x in (380, 640): d.rectangle([x, 1146, x + 90, 1184], fill=(10, 6, 24, 255 if lt < 1.9 else 0))      # Fuesse im Lichtspalt
        zz = 1 + .22 * k; w, h = W / zz, H / zz; im = im.crop((int(540 - w / 2), int(1180 - h * .6), int(540 + w / 2), int(1180 + h * .4))).resize((W, H), Image.BILINEAR); im = vign(im, .9); fxword(im, "SSSSST", 300, 760, 130, CYAN, lt - .35, -10, 1.0); return im
    e = lt - b; g = cue(sh, "l1#3"); s = cue(sh, "l1#8"); im = roomblur(lt, (130, 90, 130)); k = .52 * back(e / .22, 1.6) * lerp(1, 1.1, eio(e / 3.5)); put(im, ransom(), 520, 800, k, -4 + 1.2 * math.sin(lt * 2), shadow=.6)
    put(im, Max(sh, lt, "handshead", "shock", "warm"), 480, 2190, .60, 1.5 * math.sin(lt * 20), shadow=.5); im = vign(im, .9); return shake(shake(flash(im, e, .7, .2, WHITE), e, 34), lt - s, 20)


def s_k(sh, lt):
    a, g = cue(sh, "l0#1"), cue(sh, "l0#5"); p = eio(lt / 2.6); im = Image.new("RGB", (W, H), (30, 6, 22)); add(im, glow((1700, 2000), (190, 30, 50), 1.3), 540, 800)
    for i, x in enumerate((160, 920, 340, 740)):
        q = eo((lt - a - i * .1) / .35)
        if q > 0: put(im, A.burglar("red"), x, 900 + 500 * (1 - q) - 60 * (i > 1), .62 * (1 + .1 * p), 0, .95)
    put(im, A.person("brandt", "down", "angry", "red", mouth(sh, "beamter", lt) == "open"), 540, lerp(1480, 1560, p), lerp(1.35, 1.65, p), -1, shadow=.6); rain(im, lt, (0, 0, W, H), 60); im = vign(im, .95); fxword(im, "GEFUNDEN!", 540, 370, 220, GOLD, lt - g, -6); return shake(flash(im, lt - g, .8, .2), lt - g, 34)


def s_l(sh, lt):
    a, b = cue(sh, "l0#2"), cue(sh, "l0#7"); im = burst_bg("gold", lt * 2); r = burst_bg("blue", lt * 2); ea, eb = lt - a, lt - b; y = 1000; mk = Image.new("L", (W, H)); ImageDraw.Draw(mk).polygon([(0, y + 90), (W, y - 90), (W, H), (0, H)], fill=255)
    if ea > 0: put(im, Max(sh, lt, "hold", "beg", "day"), 790 + 700 * (1 - eo(ea / .25)), 860, .58, 3, shadow=.5)
    im.paste(r, (0, 0), mk)
    if eb > 0:
        put(im, A.burglar("day"), 790 + 700 * (1 - eo(eb / .25)), 1490 + 6 * math.sin(lt * 20), .62, 3, shadow=.5); d = ImageDraw.Draw(im); x0 = 790 + 700 * (1 - eo(eb / .25)); q = back(clamp((eb - .3) / .25), 1.5)
        if eb > .3:
            yb = 1180 - 900 * (1 - q)
            for i in range(7): d.line([(x0 - 210 + i * 70, yb), (x0 - 210 + i * 70, yb + 560)], fill=OUT, width=26); d.line([(x0 - 210 + i * 70, yb), (x0 - 210 + i * 70, yb + 560)], fill=(190, 200, 225), width=13)
            for yy in (yb, yb + 560): d.line([(x0 - 235, yy), (x0 + 235, yy)], fill=OUT, width=40); d.line([(x0 - 228, yy), (x0 + 228, yy)], fill=(190, 200, 225), width=24)
    d = ImageDraw.Draw(im); L = [(-20, y + 92), (W + 20, y - 92)]
    for w, c in ((170, OUT), (146, WHITE), (126, (34, 24, 78))): d.line(L, fill=c, width=w)
    act = lambda q: 1 + .05 * math.sin(lt * 7 + q); left = lambda t_, sz, yy, e: (lambda g: put(im, g, 40 + g.width / 2 - 900 * (1 - eo(e / .2)), yy, 1, -4, shadow=.35))(word(t_, sz, WHITE, f="l", ow=11))
    fxword(im, "FOLGE 17", 540, 560, 260, WHITE, lt, -5, max(.3, a - .05))
    if ea > 0: put(im, word("A", 330, WHITE), 190, 440, back(ea / .2) * act(0), -8, shadow=.4); left("WIR ZAHLEN", 104, 690, ea); left("100.000 €", 104, 806, ea)
    if eb > 0: put(im, word("B", 330, (255, 80, 110)), 190, 1230, back(eb / .2) * act(2), -8, shadow=.4); left("WIR STELLEN", 100, 1430, eb); left("EINE FALLE", 100, 1546, eb)
    im = shake(flash(im, ea, .5, .15, WHITE), ea, 26); return shake(flash(im, eb, .5, .15, WHITE), eb, 26)


SC = dict(pa=s_a, pb=s_b, pc=s_c, pd=s_d, pe=s_e, pf=s_f, pg=s_g, ph=s_h, pi=s_i, pj=s_j, pk=s_k, pl=s_l)
CAPY = dict(pa=1500, pb=1540, pc=1300, pd=1560, pe=1540, pf=1540, pg=1480, ph=1540, pi=1500, pj=1010, pk=1540, pl=1000)
CAPY2 = dict(pg=("l1", 1570), pc=("l1", 1560), pj=("l1", 1360), pi=("l1", 1540))
WIPE = {"pc", "pd", "pf", "ph", "pj", "pl"}
