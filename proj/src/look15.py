# -*- coding: utf-8 -*-
"""Tag 15, Szenen im Look 2 (Shot-IDs oa..om): Brandt an der Tuer, Abrechnung, Tresor knacken, Foto mit Baby."""
import math, random
from PIL import Image, ImageDraw, ImageFilter, ImageChops
import art2 as A
import look2 as B
from art2 import Hi, memo, W, H, OUT, WHITE, GOLD, GREEN, RED, PINK, CYAN, add, glow
from look2 import (Stage, put, cue, mouth, Max, vign, bloom, dust, speed, word, fxword, confetti, rays, rain, flash, shake, burst_bg, pcard, icon, panel,
                   body, clamp, eo, eio, back, lerp, P1)

PAPER = (250, 240, 214)


# ---------------------------------------------------------------- Kunst
def young_mama(sad=False):
    """Mama vor 19 Jahren: offene Haare, gruenes Kleid. 700 x 1350."""
    def mk():
        SK, HA, DR = (244, 196, 160), (140, 74, 44), (60, 190, 150); c = Hi(700, 1350)
        c.ell(350, 440, 268, 300, HA, ow=10); c.rect(110, 440, 590, 800, HA, r=90, ow=10)
        c.poly([(215, 610), (485, 610), (570, 1180), (130, 1180)], DR, ow=10)
        for w, col in ((80, OUT), (60, SK)):
            c.line([(230, 670), (130, 830), (250, 930)], w, col); c.line([(470, 670), (570, 830), (450, 930)], w, col)
        c.rect(305, 540, 395, 640, (226, 172, 136), ow=9); c.ell(350, 410, 208, 196, SK, ow=10)
        c.pie((142, 170, 558, 520), 180, 360, HA, ow=0); c.arc((142, 170, 558, 520), 180, 360, 9); c.poly([(146, 350), (300, 250), (340, 330), (420, 250), (554, 350), (520, 220), (350, 170), (180, 220)], HA)
        c.ell(480, 250, 34, 34, (255, 120, 160), ow=8); c.ell(480, 250, 12, 12, GOLD)
        for ex in (272, 428):
            c.ell(ex, 430, 54, 58, WHITE, ow=9); c.ell(ex, 436, 23, 23, OUT); c.ell(ex - 8, 428, 8, 8, WHITE); sg = -1 if ex < 350 else 1
            c.line([(ex + sg * 52, 404), (ex + sg * 76, 386)], 9, OUT); c.line([(ex + sg * 56, 420), (ex + sg * 82, 412)], 8, OUT); c.line([(ex - 40, 348), (ex + 40, 348)], 15, HA)
        c.ell(200, 500, 36, 22, (255, 140, 150)); c.ell(500, 500, 36, 22, (255, 140, 150)); (c.arc((300, 530, 400, 590), 200, 340, 11) if sad else c.pie((290, 480, 410, 570), 0, 180, (150, 26, 50), ow=10))
        return A.shade(c.im, "day")
    return memo(("ymama", sad), mk)


def baby():
    """Baby-Max im Strampler, gelbe Bommelmuetze. 560 x 620."""
    def mk():
        SK, Y = (246, 200, 166), (255, 178, 44); c = Hi(560, 620)
        c.poly([(150, 360), (410, 360), (460, 600), (100, 600)], (124, 74, 226), ow=10); c.ell(110, 440, 36, 36, SK, ow=9); c.ell(450, 440, 36, 36, SK, ow=9)
        c.ell(280, 250, 190, 168, SK, ow=10); c.pie((92, 60, 468, 420), 180, 360, Y, ow=10); c.rect(84, 196, 476, 262, (236, 142, 24), r=28, ow=10); c.ell(280, 56, 42, 42, WHITE, ow=9)
        for ex in (212, 348): c.ell(ex, 300, 42, 46, WHITE, ow=8); c.ell(ex, 304, 20, 20, OUT); c.ell(ex - 7, 296, 7, 7, WHITE)
        c.ell(148, 346, 28, 18, (255, 140, 150)); c.ell(412, 346, 28, 18, (255, 140, 150)); c.ell(280, 372, 42, 32, (110, 190, 255), ow=8); c.ell(280, 372, 16, 16, WHITE, ow=7)
        return A.shade(c.im, "day")
    return memo("baby", mk)


def family(mode):
    """Foto 900 x 760. mode 0: rechte Haelfte umgeknickt (nur Mama), 1: ganz."""
    def mk():
        c = Hi(900, 760); c.rect(10, 10, 890, 750, (248, 242, 226), r=8, ow=11); sc = Hi(820, 590)
        for i in range(30): sc.rect(0, i * 20, 820, i * 20 + 21, (255 - i, 206 - i * 2, 140 + i))
        sc.ell(660, 110, 64, 64, (255, 246, 190)); sc.poly([(0, 420), (200, 330), (430, 410), (640, 320), (820, 400), (820, 590), (0, 590)], (120, 196, 120), ow=7)
        m = young_mama().resize((520, 1003), Image.LANCZOS); b = A.person("brandt", "down", "stern", "day"); b = b.resize((int(b.width * 1.12), int(b.height * 1.12)), Image.LANCZOS)
        sc.im.alpha_composite(b, (1120 - b.width // 2, 120), (0, 0, b.width, min(b.height, 1060))); sc.im.alpha_composite(m, (70, 190), (0, 0, 520, 990))
        by = baby().resize((470, 520), Image.LANCZOS); sc.im.alpha_composite(by, (720, 650))
        c.im.paste(sc.im.convert("RGB"), (80, 80)); c.rect(40, 40, 860, 630, None, ow=9); c.text((450, 690), "VOR 19 JAHREN", 62, (80, 60, 90), f="b")
        im = Image.blend(c.im.convert("RGB"), ImageChops.multiply(c.im.convert("RGB"), Image.new("RGB", c.im.size, (255, 232, 186))), .8).convert("RGBA"); im.putalpha(c.im.getchannel("A"))
        d = ImageDraw.Draw(im); d.line([(900, 30), (900, 1490)], fill=(150, 120, 90, 255), width=5)
        if mode == 0:
            im.paste((0, 0, 0, 0), (900, 0, 1800, 1520)); d.polygon([(900, 20), (640, 60), (640, 1460), (900, 1500)], fill=(226, 212, 178, 255), outline=OUT, width=16)
        if mode == 2:                                    # rechte Haelfte noch im Schatten
            a = im.getchannel("A"); r = im.crop((720, 0, 1800, 1520)).convert("RGB"); im.paste(ImageChops.multiply(r, Image.new("RGB", r.size, (26, 22, 52))), (720, 0)); im.putalpha(a)
        return im
    return memo(("fam", mode), mk)


def photo_back():
    def mk():
        c = Hi(900, 760); c.rect(10, 10, 890, 750, (238, 224, 190), r=8, ow=11)
        for x, y, r in ((130, 120, 46), (760, 600, 70), (700, 130, 30)): c.ell(x, y, r, r * .8, (226, 206, 164))
        c.text((450, 290), "FÜR MEINEN", 130, (40, 50, 130), f="b"); c.text((450, 450), "SOHN.", 170, (40, 50, 130), f="b"); return c.im
    return memo("pback", mk)


def pot():
    def mk():
        c = Hi(420, 320); c.rect(14, 120, 90, 158, (70, 76, 100), r=14, ow=9); c.rect(330, 120, 406, 158, (70, 76, 100), r=14, ow=9); c.rect(70, 70, 350, 300, (214, 62, 70), r=40, ow=12); c.rect(54, 50, 366, 96, (238, 100, 104), r=20, ow=11); c.ell(150, 190, 20, 20, WHITE); c.ell(260, 220, 20, 20, WHITE); c.ell(205, 160, 15, 15, WHITE)
        return A.shade(c.im, "torch")
    return memo("pot", mk)


def envelope():
    def mk():
        c = Hi(520, 340); c.rect(10, 10, 510, 330, PAPER, r=12, ow=12); c.line([(20, 20), (260, 190), (500, 20)], 11, OUT); c.ell(260, 190, 48, 48, (206, 36, 60), ow=10); c.text((260, 192), "B", 62, (255, 200, 200), f="b"); return A.shade(c.im, "day", d=.012, rim=False)
    return memo("env", mk)


def inside():
    """Leerer Tresor von innen, 620 x 620, Licht von oben."""
    def mk():
        c = Hi(620, 620); c.rect(20, 20, 600, 600, (92, 104, 134), r=30, ow=14); c.rect(62, 62, 558, 558, (30, 26, 52), r=14, ow=11)
        c.poly([(62, 62), (130, 130), (130, 490), (62, 558)], (44, 38, 74), ow=6); c.poly([(558, 62), (490, 130), (490, 490), (558, 558)], (44, 38, 74), ow=6); c.poly([(62, 558), (130, 490), (490, 490), (558, 558)], (70, 60, 104), ow=6)
        im = c.im.convert("RGB"); add(im, glow((1100, 1100), (190, 150, 70), 1.5), 620, 560); o = im.convert("RGBA"); o.putalpha(c.im.getchannel("A")); return o
    return memo("inside", mk)


def dial(q):
    """Zahlenscheibe nah, drehbar."""
    def mk():
        c = Hi(900, 900); c.ell(450, 450, 430, 430, (62, 70, 96), ow=14); c.ell(450, 450, 360, 360, (230, 236, 248), ow=11)
        for i in range(60):
            a = math.radians(i * 6); r0 = 290 if i % 5 == 0 else 322; c.line([(450 + r0 * math.cos(a), 450 + r0 * math.sin(a)), (450 + 350 * math.cos(a), 450 + 350 * math.sin(a))], 10 if i % 5 == 0 else 5, OUT, cap=False)
        for i in range(12):
            a = math.radians(i * 30 - 90); c.text((450 + 236 * math.cos(a), 450 + 236 * math.sin(a)), str(i * 5), 62, OUT)
        c.ell(450, 450, 130, 130, (220, 50, 70), ow=13); c.ell(420, 410, 40, 28, (255, 150, 160)); c.rect(436, 334, 464, 420, WHITE, r=8, ow=7); return c.im
    return memo("dialbig", mk).rotate(-q, resample=Image.BICUBIC)


def rubble(im, x, y, k=1.0):
    r = memo("rub", lambda: (lambda c, rr: ([c.poly([(x0, y0), (x0 + 90, y0 - 14), (x0 + 100, y0 + 40), (x0 + 8, y0 + 52)], col, ow=9) for x0, y0, col in ((20, 180, (214, 112, 84)), (120, 190, (190, 92, 74)), (230, 176, (214, 112, 84)), (340, 190, (190, 92, 74)), (80, 130, (238, 226, 244)), (190, 124, (214, 112, 84)), (290, 130, (190, 92, 74)), (170, 74, (214, 112, 84)))], A.shade(c.im, "night"))[1])(Hi(460, 260), 0)); put(im, r, x, y, k, 0, shadow=.4)


def crumbs(im, el, x, y, n=18, seed=2):
    d = ImageDraw.Draw(im); rr = random.Random(seed)
    for i in range(n):
        q = rr.uniform(0, 6.28); v = rr.uniform(300, 1200); a = x + math.cos(q) * v * el; b = y + math.sin(q) * v * el + 1500 * el * el; z = rr.uniform(8, 28)
        d.polygon([(a + z * math.cos(k * 1.5 + i + el * 8), b + z * math.sin(k * 1.5 + i + el * 8)) for k in range(4)], fill=rr.choice([GOLD, WHITE, (255, 226, 130)]), outline=OUT, width=4)


# ---------------------------------------------------------------- Szenen
def door(sh, lt, z0, z1, d, cy=1160):
    st = Stage(700, lerp(cy + 30, cy, eo(lt / d)), lerp(z0, z1, eio(lt / d)), 0, lt); st.layer(A.door_scene()); mo = mouth(sh, "beamter", lt) == "open"
    x, y = st.pt(700, 1790); ImageDraw.Draw(st.im, "RGBA").ellipse([x - 230 * st.z, y - 30, x + 230 * st.z, y + 40], fill=(6, 4, 20, 130)); st.spr(A.person("brandt", "fold" if lt > .2 else "down", "stern", "night", mo), 700, 1830, 1060 * (1.006 if mo else 1), shadow=0); return st


def s_a(sh, lt):
    w = cue(sh, "l0#4"); st = door(sh, lt, 1.25, 1.55, 3.0, 1110); im = st.im; x, y = st.pt(505, 1745); rubble(im, x, y, .5 * st.z * .7)
    im = vign(bloom(im, .4), .85); fxword(im, "3 UHR NACHTS", 540, 350, 150, GOLD, lt - .1, -5, w - .15); fxword(im, "SCHUTT?!", 540, 360, 230, WHITE, lt - w, -6); return shake(im, lt - w, 22)


def s_b(sh, lt):
    a, b = cue(sh, "l1"), cue(sh, "l2")
    if a - .04 <= lt < b - .04:
        e = lt - a; im = door(sh, lt, 1.9, 2.0, 2, 1010).im; im = vign(im, .8); fxword(im, "???", 540, 380, 260, CYAN, e - .5, -6); return im
    second = lt >= b; e = lt - b if second else lt; st = Stage(700, 1010, 1.06, 0, lt); st.layer(A.wall(2)); im = st.im
    fr = memo("frame", lambda: (lambda c: (c.rect(14, 14, 506, 606, (236, 170, 60), r=10, ow=14), c.rect(66, 66, 454, 554, (110, 196, 230), ow=9), c.poly([(70, 550), (200, 300), (300, 430), (360, 350), (450, 550)], (70, 150, 110), ow=9), c.ell(360, 180, 46, 46, GOLD, ow=8), A.shade(c.im, "warm"))[4])(Hi(520, 620)))
    wob = (16 if second else 7) * math.sin(lt * (9 if second else 4)); put(im, fr, 540 + wob * 2, 690, .78, wob * .6, shadow=.6)
    m = Max(sh, lt, "armsup" if not second else "handshead", "beg" if not second else "strain", "warm"); put(im, m, 540 + wob, 1650, .84 if not second else .84 + .1 * eo(e / 1.5), wob * .35, shadow=.5); im = vign(bloom(im), .7)
    d = ImageDraw.Draw(im)
    for i in range(4):
        q = (lt * .9 + i * .25) % 1; x = 350 + i * 125; y = 840 + 260 * q; s = 15 * (1 - q * .5); d.polygon([(x, y - 2.2 * s), (x + s, y), (x - s, y)], fill=CYAN); d.ellipse([x - s, y - s, x + s, y + s], fill=CYAN)
    if second: fxword(im, "SEHR SCHWER", 540, 350, 190, GOLD, lt - cue(sh, "l2#1"), -5)
    return im


def s_c(sh, lt):
    w = cue(sh, "l0#3"); p = eio((lt - w + .2) / .9); im = Image.new("RGB", (W, H), (8, 8, 30)); add(im, glow((1500, 1800), (40, 70, 140), 1.4), 540, 900); mo = mouth(sh, "beamter", lt) == "open"
    put(im, A.person("brandt", "down", "stern", "night", mo), 540, 1330 + 260 * p, 2.1 + 1.0 * p, -2 * p, shadow=0); im = ImageChops.multiply(im, Image.new("RGB", im.size, tuple(int(255 * (1 - k * p)) for k in (.05, .35, .25)))); rain(im, lt, (0, 0, W, H), 60); im = vign(im, .95)
    return flash(im, lt - w, .6, .3)


def s_d(sh, lt):
    b = cue(sh, "l0#5"); im = burst_bg("gold" if lt >= b else "vio", lt * 4); speed(im, lt, 540, 1000, a=70, r0=760); hop = abs(math.sin(lt * 7)) * 40
    m = Max(sh, lt, "armsup" if lt >= b else "pointcam", "joy" if lt >= b else "smug", "day", "pointcam" if lt >= b else "hold", (lt - b if lt >= b else lt) / .2); put(im, m, 500, 1660 - hop, .80 * back(lt / .3), 3 * math.sin(lt * 7), shadow=.4)
    if lt < b: fxword(im, "TAG 15", 540, 500, 370, WHITE, lt, -5, b - .05); return shake(im, lt, 30)
    e = lt - b; y0 = 400
    for i, (ch, pc, col) in enumerate((("A", 31, (58, 110, 255)), ("B", 69, (255, 60, 104)))):
        y = y0 + i * 220; p = eo(e / .7); d = ImageDraw.Draw(im); d.rounded_rectangle([70, y - 80, 1010, y + 92], 50, fill=OUT); d.rounded_rectangle([82, y - 80, 998, y + 74], 44, fill=(34, 24, 78)); d.rounded_rectangle([82, y - 80, 82 + 150 + (766 * pc / 100) * p, y + 74], 44, fill=col)
        put(im, word(ch, 130, WHITE, f="l"), 165, y, 1, 0, shadow=0); put(im, word(f"{int(pc * p)} %", 124, GOLD if i else WHITE, f="l"), 850, y, 1 + (.12 * abs(math.sin(lt * 6)) if i and p >= 1 else 0), 0, shadow=.3)
    confetti(im, lt, e, 70); return shake(flash(im, e, .7, .2, WHITE), e, 30)


ROWS = (("like", "94", "+94 €", (232, 48, 92)), ("follow", "4", "+20 €", (30, 120, 236)), ("share", "21", "+42 €", (20, 158, 100)), ("view", "988", "+1.976 €", (124, 70, 226)))


def rowcard(i):
    k, n, v, col = ROWS[i]
    def mk():
        c = pcard(900, 190, col); c.im.alpha_composite(icon(k).resize((280, 280), Image.LANCZOS), (60, 64)); c.text((250, 106), n, 108, WHITE, anchor="lm", ow=8); c.rect(520, 36, 880, 176, GOLD, r=34, ow=10); c.text((700, 108), v, 76, OUT); return c.im
    return memo(("row15", i), mk)


def s_e(sh, lt):
    im = burst_bg("blue", lt * 2); cs = [cue(sh, f"l0#{i}") for i in (0, 2, 5, 7)]; t = cue(sh, "l1#1"); e2 = lt - t
    if e2 > 0: im = burst_bg("gold", lt * 3); speed(im, lt, 540, 800, a=80, r0=760)
    up = eo(e2 / .25) if e2 > 0 else 0
    if up < 1:
        for i, a in enumerate(cs):
            e = lt - a
            if e > 0: put(im, rowcard(i), 510 + (1 if i % 2 else -1) * 1000 * (1 - back(e / .26, 1.6)), 390 + i * 196 - 1400 * up, .5, (-1.5, 1.5)[i % 2] + 2 * math.sin(e * 28) * max(0, 1 - e * 3), shadow=.5)
        if lt < cs[3] + 9: put(im, Max(sh, lt, "pointcam", "smug", "day"), 480, 2210 + 400 * up, .55, 2 * math.sin(lt * 6), shadow=.4)
    if e2 > 0:
        d = ImageDraw.Draw(im); rr = random.Random(5)
        for i in range(44):
            v = rr.uniform(700, 1300); x = rr.uniform(0, W) + 30 * math.sin(lt * 3 + i); y = (rr.uniform(-1900, 0) + v * e2); w = abs(math.cos(lt * 5 + i)) * 32 + 5; d.ellipse([x - w, y - 34, x + w, y + 34], fill=GOLD, outline=OUT, width=6); d.ellipse([x - w * .6, y - 21, x + w * .6, y + 21], fill=(255, 228, 130))
        put(im, Max(sh, lt, "armsup", "joy", "day"), 490, 1800 - abs(math.sin(lt * 7)) * 36, .78, 3 * math.sin(lt * 7), shadow=.4); fxword(im, "+2.132 €", 540, 500, 270, WHITE, e2, -5); im = shake(flash(im, e2, .7, .2, WHITE), e2, 34)
    return im


def s_f(sh, lt):
    im = burst_bg("vio", lt * 2); b = cue(sh, "l0#10"); p = P1(); e = lt
    put(im, p, 540 + 1000 * (1 - eo(e / .22)) - 1300 * eio((lt - b + .1) / .2), 560, .86 * (1 + .03 * eo(e / 3)), -3 + 1.2 * math.sin(e * 24) * max(0, 1 - e * 4), shadow=.6); put(im, Max(sh, lt, "pointcam", "smug", "day", "hold", lt / .2), 490, 1590, .66, 2 * math.sin(lt * 5), shadow=.4)
    if lt > b: fxword(im, "IHR ENTSCHEIDET!", 540, 540, 168, GOLD, lt - b, -5); im = shake(im, lt - b, 26)
    return im


def s_g(sh, lt):
    a, b = cue(sh, "l1"), cue(sh, "l2"); close = lt >= b
    if close:
        e = lt - b; im = burst_bg("teal", lt * 2); im = ImageChops.multiply(im, Image.new("RGB", im.size, (190, 190, 230))); w = cue(sh, "l2#5"); speed(im, lt, 540, 900, a=60, r0=760)
        put(im, A.mama("angry" if lt < w else "shock", mouth(sh, "mama", lt), "day", "hips", lt % 1.9 < .1), 510, 1480, 1.02 * back(e / .25), 2 * math.sin(lt * 5), shadow=.5); put(im, pot(), 200, 640, .82, -18 + 3 * math.sin(lt * 7), shadow=.5); fxword(im, "ALLES.", 540, 360, 260, GOLD, lt - w, -6); return shake(flash(im, e, .5, .16, WHITE), e, 22)
    st = Stage(700, 1060, lerp(1.0, 1.12, eio(lt / b)), 0, lt); st.layer(A.wall(2)); im = st.im; rays(im, *st.pt(700, 960), lt, (40, 34, 18)); tm = lt < a
    put(im, pot(), *st.pt(770, 940), .56, 78, shadow=.5); put(im, A.mama("shock", mouth(sh, "mama", lt), "warm", "hips", lt % 2.3 < .1), 770, 1510 + 5 * math.sin(lt * 3), .84 if tm else .78, -13, shadow=.5)
    m = Max(sh, lt, "hold" if tm else "shrug", "think" if tm else "worry", "warm", "hold", (lt - a) / .2); put(im, m, 235, 1620, .74 if tm else .82, 4, shadow=.5); im = vign(bloom(im), .8); fxword(im, "PSST!", 300, 400, 210, WHITE, lt - .05, -9, 1.0); return im


def s_h(sh, lt):
    c = [cue(sh, f"l0#{i}") for i in range(4)]; op = c[3] + .45; im = Image.new("RGB", (W, H), (22, 20, 44)); d = ImageDraw.Draw(im)
    for r in range(0, 2000, 90): d.line([(0, r + 20), (W, r - 60)], fill=(28, 26, 56), width=40)
    add(im, glow((1700, 1800), (110, 96, 60), 1.3), 540, 900); q = 0
    for i, x in enumerate(c[:3]): q += (70, 64, 88)[i] * eo((lt - x) / .7)
    z = lerp(1.0, 1.22, eio(lt / op)); jig = 3 * math.sin(lt * 50) if c[2] < lt < c[3] else 0; put(im, dial(q), 540 + jig, 860, .52 * z, 0, shadow=.7); k = 860 - 430 * .52 * 2 * z * .5 * 1.0
    d = ImageDraw.Draw(im); y = 860 - 445 * z * 1.0 - 10; d.polygon([(500, y - 70), (580, y - 70), (540, y + 20)], fill=GOLD, outline=OUT, width=10); put(im, pot(), 800, 1290, .62, 30, shadow=.6)
    im = vign(im, .95); 
    for i in range(3): fxword(im, "KLICK", (260, 800, 300)[i], (380, 400, 1230)[i], 130, (WHITE, CYAN, WHITE)[i], lt - c[i] - .45, (-9, 8, -6)[i], .5)
    fxword(im, "STOPP!", 540, 420, 260, RED, lt - c[3], -6, op - c[3]); fxword(im, "KLACK!", 540, 420, 290, GOLD, lt - op, 5); im = shake(im, lt - c[3], 20); return shake(flash(im, lt - op, .8, .2, (255, 236, 170)), lt - op, 40)


def s_i(sh, lt):
    b = cue(sh, "l1"); o = eio(lt / .55); z = lerp(1.35, 1.1, eo(lt / .6)) if lt < b else lerp(1.1, 2.0, eio((lt - b) / .7)); st = Stage(700, lerp(1020, 1000, eo(lt)), z, 0, lt); st.layer(A.wall(2)); im = st.im; cx, cy = st.pt(700, 960); k = 560 / 1240 * st.z
    put(im, inside(), cx, cy, k * 2 / 2 * 1.0, 0, shadow=0); put(im, envelope(), *st.pt(700, 1085), .30 * st.z * 1.0, -6 + 2 * math.sin(lt * 3), shadow=.6)
    s = A.safe().resize((1240, 1240), Image.BILINEAR); w = math.cos(o * 1.9); wd = max(.05, abs(w)); left = st.pt(420, 960)[0]
    if w > -.99: put(im, s, left + (560 * st.z / 2) * w, cy, k, 0, shadow=0, sx=wd, sy=1 + .10 * math.sin(o * 1.9)) if lt < .6 or True else None
    if lt < b: rays(im, cx, cy, lt, (150, 120, 50)); st.im = im
    if lt < b - .05:
        put(im, Max(sh, lt, "armsup", "joy", "warm", "hold", (lt - .4) / .25), 540, 1900 - 30 * abs(math.sin(lt * 8)), .66, 2 * math.sin(lt * 8), shadow=.5); crumbs(im, max(0, lt - .5), 540, 860)
    else:
        m = Max(sh, lt, "shrug", "deadpan" if lt > cue(sh, "l1#1") else "worry", "warm", "armsup", (lt - b) / .2); put(im, m, 490, 2000, .70, -3, shadow=.5)
    im = vign(bloom(im), .7); fxword(im, "OFFEN!", 540, 370, 290, GOLD, lt - cue(sh, "l0#2"), -5, b - cue(sh, "l0#2") - .05); fxword(im, "KEIN GELD?!", 540, 360, 210, WHITE, lt - b - .1, -5); return shake(flash(im, lt - .5, .7, .25, (255, 236, 170)), lt - .5, 30)


def blurwall(lt, mul=(190, 180, 220)):
    b = memo("bw15", lambda: A.wall(2).convert("RGB").resize((90, 154), Image.BILINEAR).filter(ImageFilter.GaussianBlur(4)).resize((1400, 2400), Image.BICUBIC)); x = int(160 + 20 * math.sin(lt)); return ImageChops.multiply(b.crop((x, 240, x + W, 240 + H)), Image.new("RGB", (W, H), mul))


def s_j(sh, lt):
    b = cue(sh, "l1"); w = cue(sh, "l1#6"); im = blurwall(lt); add(im, glow((1500, 1500), (120, 100, 50), 1.5), 540, 800); un = eo((lt - b - .1) / .5)
    if un <= 0: put(im, family(0), 540 + 225 * .98, 760 + 1100 * (1 - eo(lt / .3)), .5 * lerp(.98, 1.08, lt / b), -4 + 1.5 * math.sin(lt * 1.5), shadow=0)
    elif lt < w: put(im, family(2), 540, 760, .5 * lerp(.98, 1.04, un), -3, shadow=.6, sx=lerp(.6, 1, un))
    else: put(im, family(1), lerp(540, 430, eo((lt - w) / .3)), lerp(760, 830, eo((lt - w) / .3)), .5 * lerp(1.04, 1.32, eo((lt - w) / .25)), -3, shadow=.6)
    f = "think" if lt < cue(sh, "l0#4") else "shock"; put(im, Max(sh, lt, "hold" if lt < w else "handshead", f, "warm"), 480, 2230, .62, 1.5 * math.sin(lt * 4), shadow=.5); im = vign(bloom(im, .3), .75)
    fxword(im, "MAMA?!", 540, 350, 220, PINK, lt - cue(sh, "l0#3"), -5, b - cue(sh, "l0#3") - .05); fxword(im, "BRANDT!", 540, 350, 270, GOLD, lt - w, -6); return shake(flash(im, lt - w, .9, .2, WHITE), lt - w, 44)


def s_k(sh, lt):
    b = cue(sh, "l1"); w = cue(sh, "l1#2")
    if lt < b - .04:
        p = eio(lt / 1.1); im = blurwall(lt); k = lerp(.5, 1.12, p); im0 = family(1); put(im, im0, lerp(540, 500 - (1035 - 900) * k, p), lerp(760, 800 - (990 - 760) * k, p), k, -3 * (1 - p), shadow=.6); im = vign(im, .8); fxword(im, "???", 540, 360, 280, WHITE, lt - cue(sh, "l0#4"), 5); return im
    e = lt - b; im = Image.new("RGB", (W, H), (20, 12, 46)); add(im, glow((1600, 1900), (110, 56, 96), 1.4), 540, 900); rain(im, lt, (0, 0, W, H), 40); z = lerp(1.0, 1.2, eio(e / 2)); m = A.mama("shock", mouth(sh, "mama", lt), "warm", "hips", lt % 1.3 < .12); put(im, m, 510, 1500, z, -4, shadow=.4)
    d = ImageDraw.Draw(im)
    if lt > w:
        for s_, x0 in ((0, 510 - 92 * z), (.45, 510 + 88 * z)):
            q = ((lt - w) * .7 + s_) % 1; x, y = x0, 1500 - 490 * z + 300 * q; r = 20; d.polygon([(x, y - 44), (x + r, y), (x - r, y)], fill=CYAN); d.ellipse([x - r, y - r, x + r, y + r], fill=CYAN, outline=(40, 120, 190), width=4)
    im = vign(bloom(im), .9); return flash(im, e, .8, .35)


def s_l(sh, lt):
    a = cue(sh, "l0#3"); s = cue(sh, "l0#6"); b = cue(sh, "l1")
    if lt < b - .04:
        im = blurwall(lt, (120, 110, 170)); f = clamp(lt / .5); sx = abs(math.cos(f * math.pi)); pic = family(1) if f < .5 else photo_back(); k = .5 * lerp(.92, 1.02, eio(lt / b)); put(im, pic, 540, 800, k, -3, shadow=.6, sx=max(.04, sx))
        x = lerp(-300, 1400, eio((lt - .4) / 2)); add(im, glow((900, 1100), (80, 66, 36), 1.8), x, 800); im = vign(im, .9)
        if lt > s: put(im, word("– B.", 250, (220, 40, 70)), 700, 1060, .8 * back((lt - s) / .16, 3), -6, shadow=.3); im = shake(im, lt - s, 24)
        return im
    e = lt - b; v = cue(sh, "l1#3"); im = burst_bg("red", lt * 3); speed(im, lt, 540, 900, a=120, r0=760); z = lerp(1.15, 1.32, eo(e / 1.4)); ghost = A.person("brandt", "down", "stern", "red"); put(im, ghost, 540, 900, 1.75, 0, alpha=.95, shadow=.4)
    put(im, A.max_("handshead", "scream", mouth(sh, "max", lt), False, "red"), 500, 2010, .74 * z, 4 * math.sin(lt * 38) * max(.15, 1 - e), shadow=.5); fxword(im, "MEIN VATER?!", 540, 900, 200, GOLD, lt - v, -6); im = shake(im, lt - v, 50); return shake(flash(im, e, .95, .2, WHITE), e, 50)


def s_m(sh, lt):
    a, b = cue(sh, "l0#2"), cue(sh, "l0#7"); im = burst_bg("vio", lt * 2); r = burst_bg("blue", lt * 2); ea, eb = lt - a, lt - b; y = 1000; mk = Image.new("L", (W, H)); ImageDraw.Draw(mk).polygon([(0, y + 90), (W, y - 90), (W, H), (0, H)], fill=255)
    if ea > 0: put(im, A.mama("shock", None, "day", "hips", lt % 2.1 < .1), 770 + 700 * (1 - eo(ea / .25)), 860, .62, 3, shadow=.5)
    im.paste(r, (0, 0), mk)
    if eb > 0: put(im, A.person("brandt", "fold", "stern", "day"), 740 + 700 * (1 - eo(eb / .25)), 1470, .74, 3, shadow=.5)
    d = ImageDraw.Draw(im); L = [(-20, y + 92), (W + 20, y - 92)]
    for w, c in ((170, OUT), (146, WHITE), (126, (34, 24, 78))): d.line(L, fill=c, width=w)
    act = lambda q: 1 + .05 * math.sin(lt * 7 + q); left = lambda t_, sz, yy, e: (lambda g: put(im, g, 40 + g.width / 2 - 900 * (1 - eo(e / .2)), yy, 1, -4, shadow=.35))(word(t_, sz, WHITE, f="l", ow=11))
    fxword(im, "FOLGE 16", 540, 560, 260, WHITE, lt, -5, max(.3, a - .05))
    if ea > 0: put(im, word("A", 330, GOLD), 190, 440, back(ea / .2) * act(0), -8, shadow=.4); left("MAMA MUSS", 104, 690, ea); left("ALLES ERZÄHLEN", 96, 806, ea)
    if eb > 0: put(im, word("B", 330, (255, 80, 110)), 190, 1230, back(eb / .2) * act(2), -8, shadow=.4); left("SOFORT RÜBER", 100, 1430, eb); left("ZU BRANDT", 100, 1546, eb)
    im = shake(flash(im, ea, .5, .15, WHITE), ea, 26); return shake(flash(im, eb, .5, .15, WHITE), eb, 26)


SC = dict(oa=s_a, ob=s_b, oc=s_c, od=s_d, oe=s_e, of=s_f, og=s_g, oh=s_h, oi=s_i, oj=s_j, ok=s_k, ol=s_l, om=s_m)
CAPY = dict(oa=1500, ob=1560, oc=1480, od=1540, oe=1300, of=1560, og=1500, oh=1500, oi=1260, oj=1360, ok=1480, ol=1420, om=1000)
CAPY2 = dict(oe=("l1", 1560), ol=("l1", 1130))      # ab diesem Einsatz andere Hoehe
WIPE = {"oa", "oe", "of", "og", "oh", "oj", "ol", "om"}
