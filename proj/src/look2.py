# -*- coding: utf-8 -*-
"""Look 2 (ab Tag 14): Regie. Kamera mit Parallaxe, Licht, Uebergaenge, HUD, Wort-fuer-Wort-Untertitel, Szenen je Shot-ID."""
import math, random, re
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops
import art2 as A
from art2 import Hi, font, memo, W, H, OUT, WHITE, GOLD, GREEN, RED, PINK, CYAN, add, glow
from capalign import parse_cap, chunk_words, token_times

NIGHT = (14, 12, 40)
clamp = lambda x, a=0.0, b=1.0: max(a, min(b, x))
def eo(p): p = clamp(p); return 1 - (1 - p) ** 3
def eio(p): p = clamp(p); return p * p * (3 - 2 * p)
def back(p, s=2.2):
    p = clamp(p) - 1; return 1 + (s + 1) * p ** 3 + s * p * p
def lerp(a, b, p): return a + (b - a) * p


# ---------------------------------------------------------------- Buehne
class Stage:
    def __init__(s, cx=700, cy=1200, z=1.0, rot=0.0, t=0.0, hand=1.0):
        s.cx = cx + hand * (5 * math.sin(t * 1.1) + 3 * math.sin(t * 2.3)); s.cy = cy + hand * (5 * math.sin(t * .9 + 1) + 3 * math.sin(t * 1.9)); s.z = z
        s.rot = rot + hand * .25 * math.sin(t * .8); s.im = Image.new("RGB", (W, H), NIGHT)

    def layer(s, im, par=1.0, rgba=False):
        z = 1 + (s.z - 1) * par; q = math.radians(s.rot); c, n = math.cos(q) / z, math.sin(q) / z
        cx = im.width / 2 + (s.cx - 700) * par; cy = im.height / 2 + (s.cy - 1200) * par
        o = im.transform((W, H), Image.AFFINE, (c, n, cx - c * 540 - n * 960, -n, c, cy + n * 540 - c * 960), Image.BILINEAR)
        if rgba: s.im.paste(o, (0, 0), o)
        else: s.im = o.convert("RGB")

    def pt(s, x, y):
        q = math.radians(s.rot); dx, dy = (x - s.cx) * s.z, (y - s.cy) * s.z
        return 540 + dx * math.cos(q) - dy * math.sin(q), 960 + dx * math.sin(q) + dy * math.cos(q)

    def spr(s, im, x, foot, h, rot=0, sx=1.0, sy=1.0, alpha=1.0, shadow=.45, flip=False):
        """im mit Welt-Hoehe h, Fusspunkt (x, foot)."""
        k = h / im.height * s.z; px, py = s.pt(x, foot)
        put(s.im, im, px, py - im.height * k * sy / 2, k, rot - s.rot * 0, alpha, shadow, sx, sy, flip)


def put(base, im, cx, cy, k=1.0, rot=0, alpha=1.0, shadow=0, sx=1.0, sy=1.0, flip=False):
    w, h = max(2, int(im.width * k * sx)), max(2, int(im.height * k * sy))
    if alpha <= .01 or w > 9000: return
    if flip: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    if h > 2600:                                                      # Grossaufnahme: nur sichtbaren Teil skalieren
        x0, y0 = cx - w / 2, cy - h / 2; bx = [clamp((-110 - x0) / w), clamp((-110 - y0) / h), clamp((W + 110 - x0) / w), clamp((H + 110 - y0) / h)]
        if bx[2] <= bx[0] or bx[3] <= bx[1]: return
        cw, ch = int((bx[2] - bx[0]) * w), int((bx[3] - bx[1]) * h)
        im = im.resize((max(2, cw), max(2, ch)), Image.BILINEAR, box=(bx[0] * im.width, bx[1] * im.height, bx[2] * im.width, bx[3] * im.height))
        cx, cy = x0 + bx[0] * w + cw / 2, y0 + bx[1] * h + ch / 2
    else:
        im = im.resize((w, h), Image.BILINEAR, reducing_gap=2.0)
    if abs(rot) > .15: im = im.rotate(-rot, resample=Image.BICUBIC, expand=True)
    a = im.getchannel("A")
    if alpha < .99: a = a.point(lambda v: int(v * alpha))
    x, y = int(cx - im.width / 2), int(cy - im.height / 2)
    if shadow:
        r = 14; s8 = a.resize((max(1, a.width // 8), max(1, a.height // 8)), Image.BILINEAR); p = Image.new("L", (s8.width + 8, s8.height + 8)); p.paste(s8, (4, 4))
        p = p.filter(ImageFilter.GaussianBlur(2.2)).resize((a.width + 64, a.height + 64), Image.BILINEAR).point(lambda v: int(v * shadow))
        base.paste((8, 5, 26), (x - 32 + r * 2, y - 32 + r * 2), p)
    base.paste(im.convert("RGB"), (x, y), a)


# ---------------------------------------------------------------- Zeit
def cue(sh, s):
    m = re.match(r"l(\d+)(?:#(\d+))?(?:([+-][\d.]+))?$", s); ln = sh["lines"][int(m.group(1))]; t = ln["t0"]
    if m.group(2): st, _ = token_times(ln); t += st[min(int(m.group(2)), len(st) - 1)]
    return t + float(m.group(3) or 0)


def mouth(sh, who, lt):
    for ln in sh["lines"]:
        if ln["who"] == who and ln["t0"] <= lt < ln["t0"] + ln["d"]:
            st, en = token_times(ln); x = lt - ln["t0"]
            for a, b in zip(st, en):
                if a - .02 <= x < b: return ["open", "small", "open", "small"][int((x - a) * 13) % 4]
            return "small" if st[0] <= x <= en[-1] and int(x * 10) % 3 else None
    return None


def Max(sh, lt, pose, face, mood="night", prev=None, e=1.0):
    m = mouth(sh, "max", lt); return A.max_(pose, face, m, (lt + 1.1) % 2.9 < .11, mood, prev, eo(e))


# ---------------------------------------------------------------- Effekte
def vign(im, amt=.6):
    def mk():
        y, x = np.mgrid[0:120, 0:68]; d = np.hypot((x - 34) / 34, (y - 60) / 60); return np.clip((d - .62) / .8, 0, 1) ** 1.5
    a = memo("vg", mk); m = memo(("vig", round(amt, 1)), lambda: Image.fromarray(np.stack([255 - a * 255 * amt * f for f in (1, 1, .8)], -1).clip(0, 255).astype("uint8")).resize((W, H), Image.BICUBIC))
    return ImageChops.multiply(im, m)


def bloom(im, k=.5):
    s = im.resize((W // 8, H // 8), Image.BILINEAR).point(lambda v: int(max(0, v - 150) * 2.0 * k)).filter(ImageFilter.GaussianBlur(5)); return ImageChops.screen(im, s.resize((W, H), Image.BILINEAR))


def dust(im, t, n=34, col=(255, 230, 170)):
    d = ImageDraw.Draw(im, "RGBA"); r = random.Random(4)
    for i in range(n):
        x, y, v, s = r.random() * W, r.random() * H, r.uniform(8, 30), r.uniform(2, 6); y = (y - v * t) % H; x += 30 * math.sin(t * .6 + i)
        d.ellipse([x - s, y - s, x + s, y + s], fill=col + (int(70 + 60 * math.sin(t * 2 + i)),))


def speed(im, t, cx=540, cy=860, col=(255, 255, 255), a=120, r0=560):
    d = ImageDraw.Draw(im, "RGBA"); r = random.Random(int(t * 15))
    for i in range(46):
        q = r.random() * 6.283; r1 = r0 * r.uniform(.95, 1.5); w = r.uniform(.006, .022)
        d.polygon([(cx + r1 * math.cos(q), cy + r1 * math.sin(q)), (cx + 1700 * math.cos(q - w), cy + 1700 * math.sin(q - w)), (cx + 1700 * math.cos(q + w), cy + 1700 * math.sin(q + w))], fill=col + (a,))


def word(txt, size, fill, stroke=OUT, f="b", ow=14, fill2=None):
    """Knalliges Wort: Verlauf, dicker Rand, weisser Aussenrand, Tiefe."""
    def mk():
        F = font(f, size); b = F.getbbox(txt, stroke_width=ow); w, h = b[2] - b[0] + 60, b[3] - b[1] + 70; o = (30 - b[0], 24 - b[1])
        im = Image.new("RGBA", (w, h)); d = ImageDraw.Draw(im)
        for k in range(18, 0, -2): d.text((o[0] + k * .5, o[1] + k), txt, font=F, fill=stroke, stroke_width=ow, stroke_fill=stroke)
        d.text(o, txt, font=F, fill=stroke, stroke_width=ow, stroke_fill=stroke)
        m = Image.new("L", (w, h)); ImageDraw.Draw(m).text(o, txt, font=F, fill=255)
        c1, c2 = np.array(fill), np.array(fill2 or tuple(int(v * .72) for v in fill)); g = np.linspace(0, 1, h)[:, None, None]; g = np.clip((g - .25) / .5, 0, 1)
        gr = np.repeat(c1 + (c2 - c1) * g, w, 1); im.paste(Image.fromarray(gr.astype("uint8")), (0, 0), m)
        hi = Image.new("L", (w, h)); ImageDraw.Draw(hi).text((o[0], o[1] + size * .05), txt, font=F, fill=255); hi = ImageChops.subtract(m, hi).point(lambda v: int(v * .75)); im.paste((255, 255, 255), (0, 0), hi)
        return im
    return memo(("w", txt, size, fill, stroke, f, ow), mk)


def fxword(im, txt, x, y, size, col, el, rot=-8, dur=9):
    if el < 0 or el > dur: return
    k = back(el / .16, 3.2) * (1 + .5 * max(0, 1 - el / .1)); fade = clamp((dur - el) / .15)
    put(im, word(txt, size, col, ow=max(8, size // 14)), x, y, k, rot + 2 * math.sin(el * 30) * max(0, 1 - el * 3), fade)


def confetti(im, t, el, n=90, cx=540, cy=900):
    d = ImageDraw.Draw(im); r = random.Random(3); cols = [(255, 90, 130), GOLD, CYAN, GREEN, WHITE]
    for i in range(n):
        q = r.uniform(-2.9, -.25); v = r.uniform(500, 1900); x = cx + math.cos(q) * v * el * .8; y = cy + math.sin(q) * v * el + 1100 * el * el; s = r.uniform(9, 20); a = el * r.uniform(3, 12) + i
        ux, uy = math.cos(a) * s, math.sin(a) * s; w = .5 * abs(math.cos(el * 9 + i)) + .1; d.polygon([(x - ux - uy * w, y - uy + ux * w), (x + ux - uy * w, y + uy + ux * w), (x + ux + uy * w, y + uy - ux * w), (x - ux + uy * w, y - uy - ux * w)], fill=cols[i % 5])


def rays(im, cx, cy, t, col=(90, 80, 30), R=1500, n=9):
    s = Image.new("RGB", (W // 4, H // 4)); d = ImageDraw.Draw(s)
    for i in range(n):
        q = i * 2 * math.pi / n + t * .25; w = .11 + .04 * math.sin(t * 2 + i); d.polygon([(cx / 4, cy / 4)] + [((cx + R * math.cos(q + k)) / 4, (cy + R * math.sin(q + k)) / 4) for k in (-w, w)], fill=col)
    add(s, glow((200, 200), tuple(min(255, c * 2) for c in col), 1.6), cx / 4, cy / 4)
    im.paste(ImageChops.screen(im, s.filter(ImageFilter.GaussianBlur(5)).resize((W, H), Image.BILINEAR)))


def rain(im, t, box, n=40):
    d = ImageDraw.Draw(im, "RGBA"); r = random.Random(8); x0, y0, x1, y1 = box; L = (y1 - y0) * .09
    for i in range(n):
        x = x0 + r.random() * (x1 - x0); y = y0 + ((r.random() + t * r.uniform(1.6, 2.4)) % 1) * (y1 - y0 - L); d.line([(x, y), (x - L * .12, y + L)], fill=(190, 215, 255, 120), width=3)


def flash(im, el, k=.8, d=.35, col=(225, 235, 255)):
    if 0 <= el < d:
        a = k * (1 - el / d) * (1 if int(el * 24) % 3 != 1 else .35); return Image.blend(im, Image.new("RGB", im.size, col), clamp(a))
    return im


def shake(im, el, amp=26, d=.45):
    if not 0 <= el < d: return im
    q = amp * (1 - el / d); return im.transform(im.size, Image.AFFINE, (.96, 0, W * .02 + q * math.sin(el * 85), 0, .96, H * .02 + q * math.cos(el * 97)), Image.BILINEAR)


def burst_bg(key, t):
    c = {"gold": ((255, 196, 40), (255, 120, 24), (255, 70, 50)), "red": ((236, 40, 64), (150, 14, 50), (70, 4, 40)), "blue": ((58, 110, 255), (34, 52, 190), (20, 20, 110)), "vio": ((132, 74, 240), (78, 38, 176), (40, 16, 110)), "teal": ((30, 190, 190), (14, 120, 150), (10, 60, 110))}[key]
    b = A.burst(*c); q = t * .16; k = 1.0; cs, sn = math.cos(q) / k, math.sin(q) / k
    return b.transform((W, H), Image.AFFINE, (cs, sn, 1200 - cs * 540 - sn * 900, -sn, cs, 1200 + sn * 540 - cs * 900), Image.BILINEAR).convert("RGB")


def pcard(w, h, col, ow=12, r=44, glossy=True):
    def mk():
        c = Hi(w + 30, h + 44); c.rect(8, 24, w + 8, h + 32, tuple(int(v * .45) for v in col), r=r, ow=ow); c.rect(8, 8, w + 8, h + 8, col, r=r, ow=ow)
        if glossy: c.rect(26, 24, w - 10, h * .42, tuple(min(255, int(v * 1.0 + 34)) for v in col), r=int(r * .6))
        return c
    return mk()


# ---------------------------------------------------------------- Requisiten
def note_paper():
    def mk():
        c = Hi(760, 620); c.poly([(30, 40), (720, 16), (738, 590), (18, 604)], (250, 242, 214), ow=11)
        for y in range(130, 580, 74): c.line([(50, y), (706, y - 8)], 4, (170, 196, 230), cap=False)
        c.poly([(720, 16), (640, 20), (726, 110)], (214, 200, 160), ow=8)
        for i, s in enumerate(("ICH WEISS,", "WAS IN DER", "WOHNUNG IST.")): c.text((378, 150 + i * 140), s, 104, (200, 24, 50), f="b")
        return c.im
    return memo("note", mk)


def photo(lit):
    """Foto: Haustuer, Mann davor. lit=False: Schatten, True: Brandt."""
    def mk():
        c = Hi(620, 760); c.rect(10, 10, 610, 750, (246, 242, 232), r=8, ow=11); sc = Hi(540, 560)
        sc.rect(0, 0, 540, 560, (188, 120, 96) if lit else (52, 42, 74))
        for y in range(0, 560, 40):
            for x in range(-40 + (y // 40 % 2) * 40, 560, 80): sc.rect(x, y, x + 76, y + 36, (204, 134, 106) if lit else (62, 50, 86), r=3)
        sc.rect(150, 60, 390, 560, (60, 40, 50), ow=9); sc.rect(172, 82, 368, 560, (120, 72, 54) if lit else (40, 30, 54), ow=7); sc.rect(222, 20, 318, 58, WHITE if lit else (120, 110, 150), r=6, ow=5); sc.text((270, 40), "NR. 7", 28, OUT)
        p = A.person("brandt", "down", "stern", "day" if lit else "dark"); 
        if not lit:
            al = p.getchannel("A"); p = Image.new("RGBA", p.size, (10, 6, 24, 255)); p.putalpha(al)
        p = p.resize((int(p.width * 1.15), int(p.height * 1.15)), Image.LANCZOS); sc.im.alpha_composite(p, (540 - p.width // 2, 230), (0, 0, p.width, min(p.height, 890)))
        c.im.paste(sc.im.convert("RGB"), (80, 80)); c.rect(40, 40, 580, 600, None, ow=9); c.text((310, 672), "HEUTE NACHT" if False else "DAMALS, NR. 7", 56, (60, 50, 90), f="b")
        c.rect(230, -14, 390, 44, (255, 226, 130, 230), ow=5)
        return c.im
    return memo(("photo", lit), mk)


def icon(k):
    def mk():
        c = Hi(200, 200); I = OUT
        if k == "like":
            for w, col in ((9, None),): c.poly([(100, 178), (22, 96), (22, 58), (50, 30), (82, 34), (100, 58), (118, 34), (150, 30), (178, 58), (178, 96)], RED, ow=12)
            c.ell(56, 66, 15, 11, (255, 200, 205))
        elif k == "follow":
            c.ell(86, 62, 40, 40, CYAN, ow=12); c.pie((14, 104, 158, 260), 180, 360, CYAN, ow=12); c.line([(14, 182), (158, 182)], 12, I)
            for w, col in ((34, I), (16, WHITE)): c.line([(156, 32), (156, 92)], w, col); c.line([(126, 62), (186, 62)], w, col)
        elif k == "share": c.poly([(106, 26), (186, 92), (106, 158), (106, 120), (58, 124), (18, 172), (26, 104), (62, 72), (106, 66)], GREEN, ow=12)
        else:
            c.poly([(10, 100), (54, 48), (100, 34), (146, 48), (190, 100), (146, 152), (100, 166), (54, 152)], WHITE, ow=12); c.ell(100, 100, 44, 44, (120, 90, 255), ow=10); c.ell(100, 100, 18, 18, I); c.ell(86, 84, 10, 10, WHITE)
        return A.shade(c.im, "day", rim=False, d=.03)
    return memo(("ic", k), mk)


def rule(i):
    k, name, val, col = (("like", "1  LIKE", "1 €", (232, 48, 92)), ("follow", "1  FOLLOWER", "5 €", (30, 120, 236)), ("share", "1  SHARE", "2 €", (20, 158, 100)), ("view", "1  AUFRUF", "2 €", (124, 70, 226)))[i]
    def mk():
        c = pcard(900, 200, col); c.im.alpha_composite(icon(k).resize((300, 300), Image.LANCZOS), (60, 68)); c.text((222, 112), name, 78, WHITE, anchor="lm", ow=7)
        c.rect(676, 38, 878, 184, GOLD, r=34, ow=10); c.text((777, 113), val, 92, OUT); return c.im
    return memo(("rule", i), mk)


def panel(w, h, content):
    """Comic-Panel mit weissem Rand (Inhalt: RGB w x h)."""
    c = Image.new("RGBA", (w + 60, h + 60)); d = ImageDraw.Draw(c); d.rectangle([0, 0, w + 59, h + 59], fill=OUT); d.rectangle([8, 8, w + 51, h + 51], fill=(255, 252, 244)); d.rectangle([22, 22, w + 37, h + 37], fill=OUT); c.paste(content, (30, 30)); return c


def P1():
    def mk():
        im = burst_bg("gold", 1).crop((90, 600, 990, 1100)); put(im, word("3,47 €", 150, WHITE), 215, 150, 1, -6, shadow=.4); put(im, word("1.000.000 €", 118, GOLD), 330, 400, 1, -4, shadow=.4)
        d = ImageDraw.Draw(im)
        for w, c in ((36, OUT), (16, WHITE)): d.line([(420, 150), (480, 235)], fill=c, width=w)
        d.polygon([(508, 292), (440, 256), (508, 212)], fill=WHITE, outline=OUT, width=8); put(im, A.max_("armsup", "joy", "open", False, "day"), 770, 330, .30, 6); return panel(900, 500, im)
    return memo("P1", mk)


def P2():
    def mk():
        im = Image.new("RGB", (900, 500), (52, 58, 92)); d = ImageDraw.Draw(im)
        for y in range(0, 500, 62):
            for x in range(-60 + (y // 62 % 2) * 60, 900, 120): d.rectangle([x, y, x + 112, y + 54], fill=(66, 74, 112))
        add(im, glow((900, 900), (90, 110, 170), 1.6), 220, 60); put(im, A.person("harry", "down", "angry", "red"), 225, 480, .62, shadow=.5)
        for x in range(20, 470, 82): d.rounded_rectangle([x, -10, x + 30, 510], 10, fill=(150, 162, 190), outline=OUT, width=8); d.line([(x + 10, 0), (x + 10, 500)], fill=(214, 224, 244), width=5)
        d.rectangle([-5, 40, 470, 72], fill=(150, 162, 190), outline=OUT, width=8)
        r = A.room().convert("RGB").resize((700, 1200)).crop((80, 330, 520, 830)); im.paste(r, (470, 0)); d.rectangle([462, 0, 478, 500], fill=(255, 252, 244), outline=OUT, width=4)
        put(im, A.max_("armsup", "joy", None, False, "warm"), 610, 400, .26, -4, shadow=.4); put(im, A.mama("shock", "small", "warm"), 780, 410, .27, 3, shadow=.4); put(im, word("KNAST!", 92, RED), 220, 420, 1, -8); return panel(900, 500, im)
    return memo("P2", mk)


def P3():
    def mk():
        im = A.room().convert("RGB").resize((980, 1680)).crop((40, 560, 940, 1060)); im = ImageChops.multiply(im, Image.new("RGB", im.size, (120, 130, 210))); add(im, glow((1100, 900), (120, 130, 190), 1.5), 600, 200)
        put(im, A.burglar("night"), 700, 300, .47, 0, shadow=.6); put(im, word("WER IST DAS?!", 104, RED), 310, 110, 1, -6); return panel(900, 500, im)
    return memo("P3", mk)


def phone_card():
    def mk():
        c = Hi(420, 760); c.rect(10, 10, 410, 750, (30, 28, 48), r=56, ow=12); c.rect(34, 40, 386, 720, (36, 30, 74), r=36)
        c.text((210, 120), "ABSTIMMUNG", 50, GOLD); c.rect(60, 180, 360, 330, (30, 170, 220), r=30, ow=8); c.text((210, 256), "A ?", 100, WHITE, ow=6); c.rect(60, 360, 360, 510, (236, 60, 90), r=30, ow=8); c.text((210, 436), "B ?", 100, WHITE, ow=6)
        c.text((210, 580), "99+", 76, WHITE); c.text((210, 646), "VERPASST", 46, (255, 120, 140)); return A.shade(c.im, "day", d=.012, dark=.2, rim=False)
    return memo("phone", mk)


def hammer():
    def mk():
        c = Hi(300, 640); c.rect(126, 150, 176, 620, (190, 120, 66), r=18, ow=11); c.rect(40, 50, 262, 180, (120, 132, 160), r=20, ow=12); c.rect(20, 40, 80, 190, (150, 164, 194), r=14, ow=12); return A.shade(c.im, "torch", d=.05)
    return memo("hammer", mk)


# ---------------------------------------------------------------- Szenen
def body(st, im, x, foot, h, lt, talk, rot=0, **k):
    """Figur mit Atmen, Reden-Wippen und Auftritt-Feder."""
    b = 1 + .008 * math.sin(lt * 4) + (.012 * abs(math.sin(lt * 11)) if talk else 0); st.spr(im, x, foot, h, rot + (1.2 * math.sin(lt * 6) if talk else 0), sx=2 - b, sy=b, **k)


def sc_a(sh, lt):
    c1 = cue(sh, "l1"); wx = cue(sh, "l1#6")
    if lt < c1 - .08:
        p = lt / c1; im = Image.new("RGB", (W, H), (6, 5, 20)); add(im, glow((1700, 1900), (96, 62, 30), 1.4), 540, 1250); m = Max(sh, lt, "hold", "worry", "torch")
        put(im, m, 540, 1500 - 30 * p, lerp(1.26, 1.42, eo(p)), -3 + 2 * math.sin(lt * 1.3)); add(im, glow((900, 900), (150, 110, 50), 2), 300, 1500); dust(im, lt)
        k = 1 if int(lt * 19) % 11 else .6; im = ImageChops.multiply(im, Image.new("RGB", im.size, (int(255 * k),) * 3)); im = vign(im, .9)
        put(im, word("6 WOCHEN SPÄTER...", 104, WHITE), 540, 330, eo(lt / .2), -3, clamp(lt / .1)); return im
    e = lt - c1; st = Stage(lerp(660, 760, eo(e / 2)), 1150, lerp(1.12, 1.3, eo(e / 2.4)), 0, lt); st.layer(A.room()); rain(st.im, lt, (*st.pt(150, 460), *st.pt(530, 1100)))
    fl = max(0, 1 - abs(lt - wx) * 2.2); shd = A.burglar(shadow=True); st.spr(shd, 880, 1660, lerp(900, 1260, eo(e / 2)), 0, alpha=.86, shadow=0)
    if lt > wx - .1: st.spr(A.burglar("night"), 880, 1660, 1260, shadow=.5, alpha=clamp((lt - wx + .1) / .15))
    m = Max(sh, lt, "hold", "shock", "night"); body(st, m, 430, 2330, 1180, lt, True, -3)
    im = vign(bloom(st.im), .9); im = flash(im, e, .85); im = flash(im, lt - wx, .7, .3); fxword(im, "KRACH!", 780, 420, 190, (255, 230, 90), e, 10, .75); return shake(im, e, 24)


def sc_b(sh, lt):
    im = burst_bg("gold", lt * 4); w = cue(sh, "l0#3"); speed(im, lt, 540, 1000, a=70, r0=760); b = abs(math.sin(lt * 7)) * 46
    m = Max(sh, lt, "armsup", "joy", "day", "hold", lt / .2); put(im, m, 540, 1500 - b, back(lt / .3) * .86, 4 * math.sin(lt * 7), shadow=.4, sx=1 + b / 1400, sy=1 - b / 1400)
    if lt < w: fxword(im, "WIR SIND", 540, 430, 200, WHITE, lt - .05, -5); fxword(im, "ZURÜCK!", 540, 680, 290, (255, 80, 110), lt - .3, -5)
    else: fxword(im, "TAG 14", 540, 540, 370, WHITE, lt - w, -5); im = flash(im, lt - w, .7, .2, (255, 255, 255))
    confetti(im, lt, lt); im = shake(im, lt, 30); return shake(im, lt - w, 30)


def sc_c(sh, lt):
    im = burst_bg("vio", lt * 2); t = [0, cue(sh, "l1"), cue(sh, "l2")]
    put(im, Max(sh, lt, "pointcam", "worry" if lt > t[2] else "smug", "day", "hold", lt / .2), 540, 2130, .5, 1.5 * math.sin(lt * 5), shadow=.4)
    ps = ((P1(), -3, -1), (P2(), 2.5, 1), (P3(), -2, -1)); n = sum(lt >= x for x in t)
    for i in range(n):
        p, r, fx = ps[i]; e = lt - t[i]; g = sum(eo((lt - t[j]) / .3) for j in range(i + 1, n))
        put(im, p, 540 + fx * 1000 * (1 - eo(e / .22)) + 26 * g * fx, 800 - 270 * g, lerp(1.1, .82, min(1, g)) * (1 + .4 * max(0, 1 - e / .16)) * (1 + .03 * eo(e / 3)), r + 1.2 * math.sin(e * 24) * max(0, 1 - e * 4), shadow=.6)
        im = shake(im, e - .14, 18, .25)
    return im


def sc_d(sh, lt):
    im = burst_bg("blue", lt * 2); c = [cue(sh, f"l0#{i}") for i in (4, 8, 11, 13)]; fxword(im, "SO SPIELST DU MIT", 540, 390, 142, GOLD, lt, -3)
    if lt < c[0] + .2: put(im, Max(sh, lt, "pointcam", "smug", "day", "hold", lt / .2), 540, 1560 + 1500 * eio((lt - c[0]) / .2), .86 * back(lt / .25), 2, shadow=.45)
    for i, a in enumerate(c):
        e = lt - a
        if e < 0: continue
        act = i == 3 or lt < c[i + 1]; put(im, rule(i), 540 + (1 if i % 2 else -1) * 1000 * (1 - back(e / .28, 1.6)), 590 + i * 222, .53 if act else .50, (-1.5 if i % 2 else 1.5) + 2 * math.sin(e * 28) * max(0, 1 - e * 3), shadow=.5)
        if e < .7:
            d = ImageDraw.Draw(im)
            for k in range(12):
                q = k * .5236 + i; r = 700 * e; x, y = 860 + math.cos(q) * r, 590 + i * 222 + math.sin(q) * r + 700 * e * e; s = 22 * (1 - e); d.ellipse([x - s, y - s, x + s, y + s], fill=GOLD, outline=OUT, width=5)
    return im


def sc_e(sh, lt):
    c = cue(sh, "l1")
    if lt < c - .05:
        st = Stage(700, 1240, lerp(1.0, 1.16, eio(lt / c)), 0, lt); st.layer(A.room()); im = st.im; im = ImageChops.multiply(im, Image.new("RGB", im.size, (150, 150, 210)))
        put(im, phone_card(), 830, 800, .62 * back(lt / .3), 8 + 5 * math.sin(lt * 34) * (lt % 1.1 < .4), shadow=.6)
        m = A.max_("idle", "worry" if mouth(sh, "max", lt) else "deadpan", mouth(sh, "max", lt), not lt > c * .55, "night")
        bed = memo("bed", lambda: (lambda c: (c.ell(330, 210, 330, 150, (236, 238, 255), ow=13), A.shade(c.im, "night"))[1])(Hi(660, 380))); put(im, bed, 400, 1250, .62, -4, shadow=.5)
        put(im, m.crop((0, 0, 1400, 1260)), 400, 1200 + 6 * math.sin(lt * 2), .62, -8)
        bl = memo("blanket", lambda: (lambda c: (c.poly([(0, 150), (140, 60), (420, 30), (760, 70), (1100, 20), (1200, 60), (1200, 700), (0, 700)], (214, 56, 110), ow=14), [c.ell(x, y, 26, 26, (255, 140, 180)) for x in range(80, 1200, 150) for y in range(170 + (x // 150 % 2) * 70, 700, 140)], A.shade(c.im, "night", d=.02))[2])(Hi(1200, 700))); put(im, bl, 540, 1880 + 8 * math.sin(lt * 2), .52, 0, shadow=.4)
        for i in range(3):
            q = (lt * .5 + i / 3) % 1; put(im, word("Z", 120, CYAN), 560 + 150 * q, 1060 - 480 * q, .5 + .8 * q, 14 * math.sin(q * 9), math.sin(q * math.pi) * (lt < c * .6))
        im = vign(bloom(im), .8); fxword(im, "VERSCHLAFEN!", 540, 370, 170, (255, 80, 110), lt - cue(sh, "l0#8"), -6); return im
    e = lt - c; im = burst_bg("teal", lt * 3); speed(im, lt, 540, 1000, a=70, r0=700); m = Max(sh, lt, "swing0", "smug", "day", "hips", e / .25); put(im, m, 540, 1500, .95 * back(e / .3), -4, shadow=.45); put(im, hammer(), 600, 700, .8 * back(e / .3), 28 + 6 * math.sin(e * 5), shadow=.4); return shake(flash(im, e, .6, .16, WHITE), e, 26)


def sc_f(sh, lt):
    c = cue(sh, "l1"); kn = c + 2.6
    if lt < c - .05:
        st = Stage(780, 1200, 1.15, 0, lt); st.layer(A.room()); im = st.im.resize((W // 6, H // 6), Image.BILINEAR).filter(ImageFilter.GaussianBlur(2.5)).resize((W, H), Image.BICUBIC); m = Max(sh, lt, "hold", "worry", "night"); put(im, m, 540, 1560, .92, 0, shadow=.4)
        put(im, note_paper(), 540, 620 + 10 * math.sin(lt * 2) + 1100 * (1 - eo(lt / .3)), lerp(.62, .72, eo(lt / c)), -5 + 2 * math.sin(lt * 1.6), shadow=.65); return vign(bloom(im), .75)
    e = lt - c; go = eio(e / 2.2); st = Stage(lerp(560, 860, go), 1190, lerp(1.05, 1.22, go), 0, lt); st.layer(A.room()); rain(st.im, lt, (*st.pt(150, 460), *st.pt(530, 1100))); x = lerp(330, 800, go); walk = go < .98
    hit = [kn + q for q in (0, .22, .72, .94)]; k = any(0 <= lt - h < .11 for h in hit); pose = "hold" if walk else ("knock" if k else "knock2")
    m = Max(sh, lt, pose, "think" if not walk else "worry", "night"); st.spr(m, x, 2090 - (abs(math.sin(e * 9)) * 22 if walk else 0), 1050, 3 * math.sin(e * 9) if walk else 0)
    im = vign(bloom(st.im), .8)
    for i, h in enumerate(hit): px, py = st.pt(1010 + 60 * (i % 2), 1010 - i * 110); fxword(im, "KLOPF", px, py, 116, (WHITE, CYAN)[i % 2], lt - h, (-12, 9, -5, 12)[i], .8)
    return im


def sc_g(sh, lt):
    im0 = Stage(700, 1010, 1.0, 0, lt); im0.layer(A.wall(0)); im = im0.im; hits = (0, .24, .48)
    for h in hits:
        e = lt - h
        if 0 < e < .9:
            d = ImageDraw.Draw(im, "RGBA")
            for r in range(3): R = 700 * e + r * 90; d.ellipse([800 - R, 760 - R, 800 + R, 760 + R], outline=(255, 230, 130, int(200 * (1 - e / .9))), width=16)
    e2 = lt - cue(sh, "l0"); m = Max(sh, lt, "knock2" if lt < .8 else "hold", "shock" if lt > cue(sh, "l0#1") else "think", "warm", "knock", lt / .1); k = lerp(.95, 1.34, eio(e2 / 1.4)); put(im, m, lerp(400, 540, eio(e2 / 1.4)), lerp(1560, 1640, eio(e2 / 1.4)) + 5 * math.sin(lt * 5), k * (1 + .035 * lt), -3 + 1.5 * math.sin(lt * 3), shadow=.5)
    im = vign(im, .8); 
    for i, h in enumerate(hits): fxword(im, "BOMM", (780, 860, 700)[i], (560, 800, 990)[i], 150, GOLD, lt - h, (8, -8, 5)[i], .55)
    fxword(im, "HOHL?!", 540, 460, 260, GOLD, lt - cue(sh, "l0#3"), -6); return im


def sc_h(sh, lt):
    hs = (0, .55, 1.1); n = sum(lt >= h for h in hs); last = lt - hs[n - 1] if n else 0; r = lt - 1.1; st = Stage(700, 1170 if r > 0 else 980, lerp(1.5, 1.08, eo(r / 1.4)) if r > 0 else 1.05 + .05 * n, 0, lt); st.layer(A.wall(2 if r >= 0 else 1 if n else 0)); im = st.im
    if r >= 0: rays(im, *st.pt(700, 960), lt, (120, 96, 40)); st.im = im
    s = clamp(last / .14); pose = ("swing1" if last < .2 else "swing0")
    if r < .25: m = A.max_(pose, "strain", None, False, "torch", "swing0" if pose == "swing1" else "swing1", eo(last / .1 if pose == "swing1" else (last - .2) / .2)); put(im, m, 330, 1560, .95, 6, shadow=.5); a = lerp(-40, 62, eo(last / .1)) if last < .2 else lerp(62, -40, eo((last - .2) / .25)); put(im, hammer(), 500 + 2.2 * a, 860 - 1.2 * (62 - a), .72, a, shadow=.4)
    else: m = Max(sh, lt, "armsup", "shock", "warm", "swing1", (r - .25) / .2); put(im, m, 540, 1880, .66 * back((r - .2) / .3), 2 * math.sin(lt * 9), shadow=.5)
    d = ImageDraw.Draw(im); rr = random.Random(n)
    for i in range(16 * n):
        q = rr.uniform(0, 6.28); v = rr.uniform(300, 1300); x = 540 + math.cos(q) * v * last; y = 900 + math.sin(q) * v * last + 1500 * last * last; z = rr.uniform(8, 34); d.polygon([(x + z * math.cos(k * 1.4 + i + last * 8), y + z * math.sin(k * 1.4 + i + last * 8)) for k in range(4)], fill=rr.choice([(214, 112, 84), (238, 226, 244), (132, 108, 190)]), outline=OUT, width=4)
    im = vign(bloom(im), .7); fxword(im, ("BAMM!", "KRACH!", "TRESOR!")[n - 1], (700, 420, 540)[n - 1], (440, 420, 360)[n - 1], (230, 230, 270)[n - 1], (WHITE, (255, 150, 60), GOLD)[n - 1], last if n < 3 else lt - cue(sh, "l0#3") if lt >= cue(sh, "l0#3") else -1, (9, -9, -5)[n - 1], .5 if n < 3 else 9)
    return shake(flash(im, last, .75, .16, WHITE), last, 44)


def sc_i(sh, lt):
    a, b = cue(sh, "l1"), cue(sh, "l2")
    if lt < a - .05 or lt >= b - .05:
        e = lt if lt < a else lt - b + .05; second = lt >= a; w = cue(sh, "l0#3"); im = burst_bg("red" if not second else "gold", lt * 3); zoom = not second and lt > w + 1.0; k = back(e / .25) * (1.02 if not zoom else 1.36); mo = mouth(sh, "mama", lt)
        put(im, A.mama("angry", mo, "red" if not second else "day", "point" if not second else "up"), 540 + 6 * math.sin(lt * 60) * bool(mo), 1420 if not zoom else 1640, k, 3 * math.sin(lt * 8), shadow=.5); speed(im, lt, 540, 960, a=120, r0=800)
        if not second: fxword(im, "MAX!!!", 540, 400, 320, WHITE, lt - .05, -8, w - .1); fxword(im, "3 UHR NACHTS!", 540, 400, 190, GOLD, lt - w, -5)
        else: fxword(im, "AUF!!!", 540, 400, 300, WHITE, lt - cue(sh, "l2#3"), -6)
        return shake(flash(im, e, .8, .16, WHITE), e, 40)
    e = lt - a; st = Stage(700, 1050, lerp(1.0, 1.1, eo(e / 2)), 0, lt); st.layer(A.wall(2)); im = st.im; rays(im, *st.pt(700, 960), lt, (60, 50, 24)); g = b - a - .6
    put(im, A.mama("shock" if e > 1.4 else "angry", None, "warm", "hips", e % 1.3 < .1), 810, 1480, .76, 2, shadow=.5); m = Max(sh, lt, "shrug", "beg", "warm", "handshead", e / .25); put(im, m, 245, 1560, .74, -3, shadow=.5); im = vign(bloom(im), .7)
    if e > g: fxword(im, ". . .", 540, 460, 200, WHITE, e - g, 0)
    return im


def sc_j(sh, lt):
    c = cue(sh, "l1")
    if lt < c - .03: st = Stage(lerp(640, 700, eo(lt / c)), lerp(1120, 1080, eo(lt / c)), lerp(1.0, 1.3, eio(lt / c)), 0, lt); st.layer(A.wall(2)); im = st.im; x, y = st.pt(845, 1130); add(im, glow((900, 900), (130, 115, 50), 1.6), x, y); put(im, photo(False), x, y, .27 * st.z * (1 + .06 * math.sin(lt * 9)), 9, shadow=.6); m = Max(sh, lt, "point", "think", "warm", "hold", lt / .2); put(im, m, 235, 1540, .66, -3, shadow=.5); return vign(bloom(im), .8)
    e = lt - c; st = Stage(700, 1000, 1.6, 0, lt); st.layer(A.wall(2)); im = st.im.resize((W // 8, H // 8), Image.BILINEAR).filter(ImageFilter.GaussianBlur(3)).resize((W, H), Image.BICUBIC); p = eo(e / 3); put(im, photo(False), 540, 840 + 200 * (1 - eo(e / .25)), lerp(.62, .84, p), -4 + 3 * p, shadow=.7)
    x = lerp(-300, 1500, eio(e / 2.6)); add(im, glow((1000, 1300), (70, 60, 34), 1.8), x, 800); return vign(im, .95)


def sc_k(sh, lt):
    im = Image.new("RGB", (W, H), (30, 10, 40)); im.paste(burst_bg("vio", lt)); im = ImageChops.multiply(im, Image.new("RGB", im.size, (110, 90, 170))); m = Max(sh, lt, "handshead", "shock", "night", "hold", (lt - .1) / .12); put(im, m, 540, 1640, lerp(1.2, 1.4, eo(lt / .5)), 3 * math.sin(lt * 20) * max(0, 1 - lt), shadow=.4)
    im = vign(im, .8)
    for i, h in enumerate((.1, .34, .58)): fxword(im, "KLOPF!", (250, 810, 540)[i], (400, 430, 620)[i], 165, (WHITE, GOLD, RED)[i], lt - h, (-10, 9, -4)[i])
    return shake(im, lt - .1, 30)


def sc_l(sh, lt):
    st = Stage(700, lerp(1180, 1130, eo(lt / 3)), lerp(1.0, 1.24, eio(lt / 3.4)), 0, lt); st.layer(A.door_scene()); lit = clamp((lt - .55) / .3) if lt > .35 else 0
    d = ImageDraw.Draw(st.im, "RGBA"); mo = bool(mouth(sh, "beamter", lt)) and mouth(sh, "beamter", lt) == "open"; p = A.person("brandt", "down", "stern", "dark"); sil = memo("bsil", lambda: (lambda q: (q.putalpha(p.getchannel("A")), q)[1])(Image.new("RGBA", p.size, (8, 6, 22, 255))))
    x, y = st.pt(700, 1790); d.ellipse([x - 230 * st.z, y - 30, x + 230 * st.z, y + 40], fill=(6, 4, 20, 130)); st.spr(sil, 700, 1830, 1060, shadow=0)
    if lit: st.spr(A.person("brandt", "down", "stern", "night", mo), 700, 1830, 1060 * (1.006 if mo else 1), alpha=lit, shadow=0)
    m = A.max_("hold", "shock", None, False, "dark"); st.spr(m, 330, 2760, 1250, shadow=0); im = vign(bloom(st.im, .4), .85); fxword(im, "KNARZ...", 300, 420, 130, (190, 215, 255), lt, -9, 1.2); return flash(im, lt - .35, .9, .4)


def sc_m(sh, lt):
    w = cue(sh, "l0#6")
    if lt < w - .04: im = Image.new("RGB", (W, H), (8, 6, 26)); add(im, glow((1500, 1700), (50, 60, 120), 1.4), 540, 1000); m = Max(sh, lt, "hold", "worry", "torch"); put(im, m, 540, 1540, lerp(1.2, 1.5, eio(lt / w)), -3); dust(im, lt); return vign(im, .95)
    e = lt - w; im = burst_bg("red", lt * 2); speed(im, lt, 540, 800, a=110, r0=760); put(im, photo(True), 540, 790, .86 * (1 + .6 * max(0, 1 - e / .14)) + .02 * e, -4, shadow=.7); m = A.max_("handshead", "scream", mouth(sh, "max", lt), False, "red"); put(im, m, 540, 2070, .70, 3 * math.sin(lt * 40) * max(0, 1 - e), shadow=.5)
    fxword(im, "BRANDT?!", 540, 380, 270, GOLD, e, -6); return shake(flash(im, e, .95, .2, WHITE), e, 50)


def sc_n(sh, lt):
    a, b = cue(sh, "l0#2"), cue(sh, "l0#7"); im = burst_bg("blue", lt * 2); d = ImageDraw.Draw(im); r = burst_bg("gold", lt * 2); ea, eb = lt - a, lt - b; y = 1000; mk = Image.new("L", (W, H)); ImageDraw.Draw(mk).polygon([(0, y + 90), (W, y - 90), (W, H), (0, H)], fill=255); im.paste(r, (0, 0), mk)
    if ea > 0: put(im, A.person("brandt", "fold", "stern", "day"), 800 + 700 * (1 - eo(ea / .25)), 930, .80, 3, shadow=.5)
    im.paste(r, (0, 0), mk)
    if eb > 0: put(im, A.safe(), 805 + 700 * (1 - eo(eb / .25)), 1310, .37, 5 + 2 * math.sin(lt * 5), shadow=.6)
    d = ImageDraw.Draw(im); d.line([(-20, y + 92), (W + 20, y - 92)], fill=OUT, width=170); d.line([(-20, y + 92), (W + 20, y - 92)], fill=WHITE, width=146); d.line([(-20, y + 92), (W + 20, y - 92)], fill=(34, 24, 78), width=126)
    act = lambda q: 1 + .05 * math.sin(lt * 7 + q); left = lambda t_, sz, yy, e: (lambda g: put(im, g, 40 + g.width / 2 - 900 * (1 - eo(e / .2)), yy, 1, -4, shadow=.35))(word(t_, sz, WHITE, f="l", ow=11))
    fxword(im, "FOLGE 15", 540, 560, 260, WHITE, lt, -5, max(.3, a - .05))
    if ea > 0: put(im, word("A", 330, GOLD), 190, 440, back(ea / .2) * act(0), -8, shadow=.4); left("BRANDT ZUR", 104, 690, ea); left("REDE STELLEN", 104, 806, ea)
    if eb > 0: put(im, word("B", 330, (255, 80, 110)), 190, 1230, back(eb / .2) * act(2), -8, shadow=.4); left("TRESOR", 104, 1430, eb); left("HEIMLICH ÖFFNEN", 104, 1546, eb)
    im = shake(flash(im, ea, .5, .15, WHITE), ea, 26); return shake(flash(im, eb, .5, .15, WHITE), eb, 26)


SC = dict(a=sc_a, b=sc_b, c=sc_c, d=sc_d, e=sc_e, f=sc_f, g=sc_g, h=sc_h, i=sc_i, j=sc_j, k=sc_k, l=sc_l, m=sc_m, n=sc_n)
CAPY = dict(a=1390, b=1500, c=1330, d=1500, e=1560, f=1500, g=1480, h=1090, i=1480, j=1480, k=1480, l=1500, m=1480, n=1000)


# ---------------------------------------------------------------- Oberflaeche
def hud(im, tag, konto):
    def mk():
        c = Hi(1000, 150); c.rect(14, 22, 986, 134, (12, 8, 34), r=56); c.rect(10, 10, 990, 126, (34, 24, 78), r=58, ow=8); c.rect(30, 20, 970, 58, (52, 38, 108), r=20)
        c.rect(10, 10, 270, 126, GOLD, r=58, ow=8); c.rect(34, 20, 246, 56, (255, 224, 120), r=18); c.text((140, 70), f"TAG {tag}", 60, OUT)
        c.ell(326, 68, 36, 36, GOLD, ow=7); c.ell(326, 68, 25, 25, (255, 226, 120)); c.text((326, 70), "€", 40, (150, 90, 0)); c.text((378, 52), f"{konto:,.0f} €".replace(",", "."), 56, WHITE, anchor="lm")
        c.rect(378, 88, 950, 110, (14, 10, 40), r=11, ow=4); p = konto / 1e6; c.rect(380, 90, 380 + 568 * p, 108, GREEN, r=9); c.text((950, 54), "ZIEL 1 MIO. €", 36, (255, 214, 110), anchor="rm"); return c.im
    q = memo(("hud", tag, int(konto)), mk); put(im, q, 540, 168, .5, 0, shadow=.4)


_caps = {}


def caps_of(ep):
    if id(ep) not in _caps:
        out = []
        for sh in ep["shots"]:
            for ln in sh["lines"]:
                st, en = token_times(ln); p = 0; b0 = sh["t0"] + ln["t0"]; ch = chunk_words(parse_cap(ln["cap"])); rows = []
                for c in ch: rows.append([b0 + st[p] - (.08 if p else 0), 0, sh["id"], ln["who"], c, [b0 + x for x in st[p:p + len(c)]]]); p += len(c); rows[-1][1] = b0 + en[p - 1] + .22
                for i in range(len(rows) - 1): rows[i][1] = min(rows[i][1] + .25, rows[i + 1][0])
                out += rows
        _caps[id(ep)] = out
    return _caps[id(ep)]


def caption(im, t, ep):
    for a, b, sid, who, ch, st in caps_of(ep):
        if not a <= t < b: continue
        X = _extra(sid); y = cap15(X, ep, sid, t) if X else CAPY[sid] if not (sid == 'm' and t > next(s['t0'] + cue(s, 'l0#6') for s in ep['shots'] if s['id'] == 'm') - .1) else 1130; size = 104; cx, mw = (475, 830) if ep['tag'] >= 15 and y > 880 and sid not in ('om', 'pl') else (540, 960); cx, mw = (480, 850) if sid in ('om', 'pl') else (cx, mw); col = {"mama": (255, 150, 190), "beamter": (130, 215, 255)}.get(who, WHITE)
        while True:
            F = font("l", size); ws = [F.getlength(w) * 1.05 for w, _ in ch]; gap = size * .46
            if sum(ws) + gap * (len(ch) - 1) <= mw or size < 50: break
            size -= 4
        act = sum(t >= x - .04 for x in st) - 1; x = cx - (sum(ws) + gap * (len(ch) - 1)) / 2; pop = 1 + .12 * max(0, 1 - (t - a) / .1)
        for i, ((w, hl), wd) in enumerate(zip(ch, ws)):
            on = i == act; c = GOLD if hl else col; g = word(w, size, c if (on or hl) else col, f="l", ow=max(9, size // 8), stroke=OUT); e = t - st[i]
            put(im, g, x + wd / 2, y - (10 if on else 0), (pop + (.05 + .12 * max(0, 1 - e / .12) if on else 0)), -2 if on else 0, shadow=.35 if on else 0); x += wd + gap
        return


def _extra(sid):
    """Szenen ab Tag 15 liegen in eigenen Modulen (look15.py: IDs 'o..', look16.py: 'p..')."""
    if len(sid) < 2: return None
    import importlib
    return importlib.import_module({"o": "look15", "p": "look16"}[sid[0]])


def cap15(X, ep, sid, t):
    if sid in X.CAPY2:
        s = next(s for s in ep["shots"] if s["id"] == sid); c, y = X.CAPY2[sid]
        if t >= s["t0"] + cue(s, c) - .1: return y
    return X.CAPY[sid]


def konto_at(sh, lt):
    k = sh["hud"]["konto"]
    if sh.get("konto_to"):
        z, c = sh["konto_to"]; k += (z - k) * eo((lt - cue(sh, c)) / .9)
    return k


def frame(ep, t):
    shots = ep["shots"]; i = next((k for k, s in enumerate(shots) if t < s["t0"] + s["dur"]), len(shots) - 1); sh = shots[i]; lt = t - sh["t0"]; X = _extra(sh["id"]); im = (X.SC if X else SC)[sh["id"]](sh, lt)
    # Uebergang: Reiss-Wisch in den ersten 0,13 s (nicht bei harten Schlaegen)
    if i and lt < .13 and (sh["id"] in X.WIPE if X else sh["id"] in "cdefgjln"):
        p = lt / .13; b = im.resize((W // 14, H)).resize((W, H), Image.BILINEAR); im = Image.blend(b, im, p)
        k = 1 / (1.18 - .18 * eo(p)); im = im.transform((W, H), Image.AFFINE, (k, 0, 540 * (1 - k), 0, k, 960 * (1 - k)), Image.BILINEAR)
    if not (sh["id"] == "a"): hud(im, ep["tag"], konto_at(sh, lt))
    caption(im, t, ep); return im
