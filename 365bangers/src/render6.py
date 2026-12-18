#!/usr/bin/env python3
"""Animation nach Zuschauer-Idee (Song 19 s, ohne Lyrics, ohne Branding), Video OHNE Ton, synchron ab 0 s.

Ablauf: Schueler rennt mit Kopfhoerern durch den Schulflur, alle drehen sich um, er ignoriert sie
(3 Stichwort-Schlaege) -> marschiert, Boden reisst -> Boden bricht, langsamer Fall -> beim Stichwort
schneller Fall durch Keller, Erde und einen roten Sturmhimmel mit Ruinen -> taucht in dunkles Wasser
und geht unter.
Aufruf: python3 render6.py <songordner> <ausgabe.mp4> [--test t1,t2,...] [--mitton]
"""
import math, os, subprocess, sys
import numpy as np
import cairo
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import render as R
import render3 as R3
from render import W, H, FPS, bloom, VIG
from render4 import (rgba, rrect, text, glow_stroke, radial, vgrad, person, eio, eob, clamp, mix, surf_to_rgba, TAU)

CUES = [0.34, 1.32, 2.30]
MARCH, CRACK, OPEN, WAR = 3.24, 4.3, 5.68, 6.86
S1, S2, SINK, END = 9.58, 12.88, 16.22, 18.68
FLOOR = 1400
CYAN = (0.4, 0.88, 1.0)
PINK = (1.0, 0.3, 0.62)
GOLD = (1.0, 0.82, 0.35)
RED = (1.0, 0.22, 0.2)
WHITE = (1, 1, 1)
DARK = (0.04, 0.02, 0.08)


def run_x(t):
    if t < MARCH:
        return 200 + 820 * t
    if t < OPEN:
        return run_x(MARCH - 1e-6) + 330 * (t - MARCH)
    return run_x(OPEN - 1e-6)


HX = run_x(OPEN - 1e-6)


def speed(t):
    if t < OPEN:
        return 0.0
    if t < WAR:
        return 260 * eio((t - OPEN) / 0.6)
    if t < S1:
        return 260 + 2400 * eio((t - WAR) / 0.45)
    if t < S2:
        return 2660 + 700 * eio((t - S1) / 1.0)
    if t < SINK:
        return 3360 + 500 * eio((t - S2) / 1.0)
    return 3860 * math.exp(-(t - SINK) * 3.2) + 90


# Fallweg vorberechnen
_DT = 1 / 240
_TT = np.arange(0, 20, _DT)
_Y = np.cumsum([speed(x) * _DT for x in _TT]) + FLOOR


def fall_y(t):
    return float(np.interp(t, _TT, _Y))


Y_WATER = fall_y(SINK)
Y_EARTH, Y_WAR = 3000, 7000


# ------------------------------------------------------------------ Figur
def limb(ctx, pts, w, col, a=1.0):
    ctx.move_to(*pts[0])
    for p in pts[1:]:
        ctx.line_to(*p)
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    ctx.set_line_join(cairo.LINE_JOIN_ROUND)
    for lw, aa in ((w + 26, 0.1), (w + 12, 0.3)):
        ctx.set_line_width(lw)
        rgba(ctx, col, aa * a)
        ctx.stroke_preserve()
    ctx.set_line_width(w + 7)
    rgba(ctx, col, a)
    ctx.stroke_preserve()
    ctx.set_line_width(w)
    rgba(ctx, DARK, a)
    ctx.stroke()


def seg(p, ang, ln):
    return (p[0] + math.sin(ang) * ln, p[1] + math.cos(ang) * ln)


def student(ctx, x, y, h, pose, ph, col=CYAN, look=1):
    """y = Huefte. pose: run / march / fall / sink. look: 1 nach rechts."""
    s = h / 400
    hip = (x, y)
    neck = (x + (14 * s if pose == "run" else 0), y - 150 * s)
    th, sh, ua, fa = 95 * s, 95 * s, 70 * s, 70 * s
    if pose in ("run", "march"):
        amp = 0.85 if pose == "run" else 0.5
        a1, a2 = amp * math.sin(ph), -amp * math.sin(ph)
        k1, k2 = 0.9 * max(0, -math.sin(ph)) + 0.1, 0.9 * max(0, math.sin(ph)) + 0.1
        legs = [(a1, a1 - k1), (a2, a2 - k2)]
        arms = [(-a1 * 0.9 + math.pi, -a1 * 0.9 + math.pi - 1.2), (-a2 * 0.9 + math.pi, -a2 * 0.9 + math.pi - 1.2)]
        arms = [(-a1 * 0.8, -a1 * 0.8 - 1.1), (-a2 * 0.8, -a2 * 0.8 - 1.1)]
    elif pose == "fall":
        w = math.sin(ph * 2.2)
        legs = [(0.5 + 0.3 * w, 1.4 + 0.3 * w), (-0.4 - 0.3 * w, 0.6 - 0.3 * w)]
        arms = [(2.5 + 0.35 * w, 2.9 + 0.4 * w), (-2.4 + 0.35 * w, -2.8 + 0.4 * w)]
    else:  # sink: schlaff, Arme nach oben treibend
        w = math.sin(ph * 0.8)
        legs = [(0.25 + 0.1 * w, 0.45), (-0.2 - 0.1 * w, -0.1)]
        arms = [(2.7 + 0.15 * w, 2.9), (-2.7 + 0.15 * w, -2.95)]
    # Rucksack
    rrect(ctx, x - (60 * s) * look - 34 * s, y - 140 * s, 60 * s, 110 * s, 16 * s)
    rgba(ctx, (0.35, 0.18, 0.55))
    ctx.fill_preserve()
    glow_stroke(ctx, PINK, 3, 1, False)
    bw = 34 * s
    for k in (1, 0):   # hinteres Bein/Arm zuerst
        ka, kb = legs[k]
        knee = seg(hip, ka, th)
        foot = seg(knee, kb, sh)
        limb(ctx, [hip, knee, foot], bw, col, 0.75 if k else 1)
        ctx.move_to(foot[0] - 8 * s, foot[1])
        ctx.line_to(foot[0] + 30 * s * look, foot[1] + 4 * s)
        ctx.set_line_width(22 * s)
        rgba(ctx, (0.95, 0.95, 1.0))
        ctx.stroke()
    limb(ctx, [hip, neck], 64 * s, col)
    for k in (1, 0):
        aa, ab = arms[k]
        sh_ = (neck[0], neck[1] + 12 * s)
        el = seg(sh_, aa, ua)
        hd = seg(el, ab, fa)
        if k == 0:
            limb(ctx, [sh_, el, hd], 28 * s, col)
    # Kopf + Kopfhoerer
    hc = (neck[0] + 6 * s * look, neck[1] - 62 * s)
    ctx.arc(hc[0], hc[1], 52 * s, 0, TAU)
    rgba(ctx, DARK)
    ctx.fill_preserve()
    glow_stroke(ctx, col, 4, 1)
    ctx.arc(hc[0], hc[1], 62 * s, math.pi * 1.05, math.pi * 1.95)
    ctx.set_line_width(10 * s)
    rgba(ctx, GOLD)
    ctx.stroke()
    rrect(ctx, hc[0] - 70 * s, hc[1] - 18 * s, 22 * s, 42 * s, 8 * s)
    rgba(ctx, GOLD)
    ctx.fill()
    ex = hc[0] + 24 * s * look
    if pose == "sink":
        ctx.move_to(ex - 9 * s, hc[1] - 6 * s)
        ctx.line_to(ex + 9 * s, hc[1] - 6 * s)
        glow_stroke(ctx, WHITE, 3, 1, False)
    else:
        ctx.arc(ex, hc[1] - 6 * s, 9 * s if pose != "fall" else 13 * s, 0, TAU)
        rgba(ctx, WHITE)
        ctx.fill()


# ------------------------------------------------------------------ Welt
def rng(seed):
    return np.random.default_rng(seed)


def hallway(ctx, t, rx, cam_y):
    vgrad(ctx, -2000, 0, 9000, FLOOR, (0.12, 0.1, 0.22), (0.25, 0.18, 0.35))
    # Decke + Lampen
    ctx.rectangle(-2000, 280, 9000, 30)
    rgba(ctx, (0.08, 0.06, 0.14))
    ctx.fill()
    for lx in range(-1500, 7000, 520):
        radial(ctx, lx, 330, 260, (1.0, 0.95, 0.8), 0.22)
        rrect(ctx, lx - 90, 306, 180, 20, 8)
        rgba(ctx, (1.0, 0.97, 0.88))
        ctx.fill()
    # Schliessfaecher
    for k, lx in enumerate(range(-1500, 7000, 118)):
        col = ((0.18, 0.36, 0.7), (0.2, 0.4, 0.75))[k % 2]
        ctx.rectangle(lx, 720, 112, 680)
        rgba(ctx, col)
        ctx.fill()
        for vy in (760, 790, 820):
            ctx.rectangle(lx + 30, vy, 52, 8)
            rgba(ctx, (0.08, 0.14, 0.3))
            ctx.fill()
        ctx.rectangle(lx + 88, 1040, 8, 40)
        rgba(ctx, (0.75, 0.78, 0.85))
        ctx.fill()
    # Schwarzes Brett, Uhr
    for bx in range(400, 6000, 1700):
        rrect(ctx, bx, 450, 300, 200, 10)
        rgba(ctx, (0.55, 0.38, 0.22))
        ctx.fill()
        for q in range(4):
            ctx.rectangle(bx + 20 + q * 70, 480 + (q % 2) * 40, 56, 70)
            rgba(ctx, (WHITE, GOLD, PINK, CYAN)[q], 0.9)
            ctx.fill()
    # Mitschueler: Koepfe drehen sich zum Laeufer
    r_ = rng(5)
    for k, sx in enumerate(range(-200, 4400, 330)):
        if abs(sx - HX) < 300:
            sx += 340
        hh = 360 + int(r_.integers(0, 70))
        col = ((0.85, 0.5, 1.0), (1.0, 0.55, 0.45), (0.5, 1.0, 0.7), (1.0, 0.85, 0.4))[k % 4]
        person(ctx, sx, FLOOR, hh, col, 1.0)
        r = hh * 0.105
        hy = FLOOR - hh + r
        dirx = clamp((rx - sx) / 300, -1, 1)
        diry = 0.0 if t < OPEN else clamp((fall_y(t) - FLOOR) / 600, 0, 1)
        for ex in (-0.35, 0.35):
            ctx.arc(sx + ex * r + dirx * r * 0.35, hy - r * 0.1 + diry * r * 0.35, r * 0.2, 0, TAU)
            rgba(ctx, WHITE)
            ctx.fill()
        # Reaktion auf Stichwort-Schlaege: "?!" und Handy-Blitz
        for c in CUES:
            a = t - c
            if 0 <= a < 1.0 and abs(sx - run_x(c)) < 650:
                k2 = eob(a / 0.2) * (1 - eio((a - 0.7) / 0.3))
                ctx.save()
                ctx.translate(sx + 20, hy - r - 80)
                ctx.scale(k2, k2)
                rrect(ctx, -55, -45, 110, 90, 24)
                rgba(ctx, WHITE)
                ctx.fill()
                text(ctx, "?!", 0, -2, 58, DARK, 1, "Anton")
                ctx.restore()
                if k % 2 == 0:
                    rrect(ctx, sx + hh * 0.2, FLOOR - hh * 0.62, 34, 56, 6)
                    rgba(ctx, (0.1, 0.1, 0.12))
                    ctx.fill()
                    if a < 0.15:
                        radial(ctx, sx + hh * 0.2 + 17, FLOOR - hh * 0.62 + 12, 120, WHITE, 0.9)
        # nach dem Einbruch: an den Rand gehen und runterschauen
    # Boden mit Riss und Loch
    vgrad(ctx, -2000, FLOOR, 9000, 70, (0.55, 0.5, 0.6), (0.3, 0.26, 0.36))
    if t >= CRACK:
        k = clamp((t - CRACK) / (OPEN - CRACK))
        r_ = rng(int(9))
        for b in range(5):
            ctx.move_to(HX, FLOOR + 4)
            x, y = HX, FLOOR + 4
            ang = (b - 2) * 0.55
            for q in range(int(8 * k) + 1):
                x += math.cos(ang) * 55 * (1 if b % 2 else -1) + r_.normal() * 10
                y = FLOOR + 6 + abs(r_.normal()) * 40
                ctx.line_to(x, y)
            ctx.set_line_width(5)
            rgba(ctx, DARK)
            ctx.stroke()
    if t >= OPEN:
        ctx.rectangle(HX - 260, FLOOR - 2, 520, 80)
        rgba(ctx, (0.0, 0.0, 0.0))
        ctx.fill()
        ctx.rectangle(HX - 260, FLOOR - 2, 520, 6)
        rgba(ctx, RED, 0.9)
        ctx.fill()
        a = t - OPEN
        r_ = rng(17)
        for q in range(8):
            px = HX - 230 + q * 65
            py = FLOOR + 30 + 0.5 * 2600 * a * a * (0.8 + 0.4 * r_.random()) + r_.random() * 20
            ctx.save()
            ctx.translate(px, py)
            ctx.rotate(a * (r_.random() * 6 - 3))
            ctx.rectangle(-34, -20, 68, 40)
            rgba(ctx, (0.5, 0.45, 0.55))
            ctx.fill()
            ctx.restore()
        for q in range(10):
            radial(ctx, HX - 300 + q * 66, FLOOR - 10 - a * 120 * (q % 3), 120 + a * 160, (0.85, 0.82, 0.9), 0.35 * max(0, 1 - a / 1.3))


def underground(ctx, t, cam_y, view_h):
    top, bot = cam_y - view_h, cam_y + view_h
    # Keller
    if top < Y_EARTH and bot > FLOOR + 70:
        vgrad(ctx, -2000, FLOOR + 70, 9000, Y_EARTH - FLOOR - 70, (0.1, 0.09, 0.14), (0.16, 0.1, 0.12))
        for py in range(FLOOR + 300, Y_EARTH - 200, 420):
            ctx.rectangle(HX - 1500, py, 3000, 34)
            rgba(ctx, (0.35, 0.36, 0.42))
            ctx.fill()
            ctx.rectangle(HX - 1500, py + 34, 3000, 6)
            rgba(ctx, (0.15, 0.15, 0.2))
            ctx.fill()
        for cx in range(int(HX - 1400), int(HX + 1400), 340):
            ctx.move_to(cx, FLOOR + 70)
            ctx.curve_to(cx + 80, FLOOR + 600, cx - 60, FLOOR + 1100, cx + 30, Y_EARTH)
            ctx.set_line_width(8)
            rgba(ctx, (0.9, 0.3, 0.3) if cx % 3 else (0.3, 0.8, 0.5), 0.7)
            ctx.stroke()
    # Erde
    if top < Y_WAR and bot > Y_EARTH:
        vgrad(ctx, -2000, Y_EARTH, 9000, Y_WAR - Y_EARTH, (0.3, 0.17, 0.1), (0.16, 0.07, 0.06))
        r_ = rng(31)
        for _ in range(140):
            x = HX + (r_.random() - 0.5) * 2600
            y = Y_EARTH + r_.random() * (Y_WAR - Y_EARTH)
            rw = 20 + r_.random() * 70
            ctx.save()
            ctx.translate(x, y)
            ctx.scale(1, 0.65)
            ctx.arc(0, 0, rw, 0, TAU)
            ctx.restore()
            rgba(ctx, (0.45, 0.32, 0.25) if r_.random() > 0.3 else (0.22, 0.13, 0.1))
            ctx.fill()
        for q in range(16):
            x0 = HX + (q - 8) * 160
            ctx.move_to(x0, Y_EARTH)
            ctx.curve_to(x0 + 40, Y_EARTH + 200, x0 - 60, Y_EARTH + 380, x0 + 20, Y_EARTH + 600)
            ctx.set_line_width(5)
            rgba(ctx, (0.5, 0.35, 0.2))
            ctx.stroke()
    # Roter Sturmhimmel (Stueckweise, nur sichtbare Bereiche)
    if bot > Y_WAR and top < Y_WATER:
        y0, y1 = max(Y_WAR, top), min(Y_WATER, bot)
        vgrad(ctx, -2000, y0, 9000, y1 - y0, (0.35, 0.04, 0.05), (0.2, 0.02, 0.04))
        ch = 900
        for c in range(int(y0 // ch) - 1, int(y1 // ch) + 2):
            r_ = rng(1000 + c)
            for _ in range(10):   # Rauchschwaden
                x = HX + (r_.random() - 0.5) * 2200
                y = c * ch + r_.random() * ch
                radial(ctx, x, y, 180 + r_.random() * 220, (0.1, 0.04, 0.06), 0.55)
            for _ in range(22):   # Glut
                x = HX + (r_.random() - 0.5) * 1800
                y = c * ch + r_.random() * ch
                rgba(ctx, (1.0, 0.55 + r_.random() * 0.3, 0.2), 0.9)
                ctx.arc(x, y, 3 + r_.random() * 4, 0, TAU)
                ctx.fill()
        if Y_WAR > top:
            ctx.move_to(-2000, Y_WAR)
            ctx.line_to(7000, Y_WAR)
            glow_stroke(ctx, RED, 6, 0.9)
    # Wasser
    if bot > Y_WATER:
        vgrad(ctx, -2000, Y_WATER, 9000, 4000, (0.04, 0.12, 0.3), (0.0, 0.01, 0.04))
        for k in range(7):
            ctx.move_to(HX - 600 + k * 180, Y_WATER)
            ctx.line_to(HX - 900 + k * 260, Y_WATER + 2600)
            ctx.line_to(HX - 800 + k * 260, Y_WATER + 2600)
            ctx.close_path()
            rgba(ctx, (0.6, 0.8, 1.0), 0.05)
            ctx.fill()
        ctx.move_to(-2000, Y_WATER)
        for x in range(-2000, 7000, 40):
            ctx.line_to(x, Y_WATER + 10 * math.sin(x * 0.02 + t * 4))
        ctx.set_line_width(5)
        rgba(ctx, (0.6, 0.85, 1.0), 0.9)
        ctx.stroke()


def war_skyline(ctx, t, A, i, k):
    """Ruinen-Silhouetten im Bildraum (Parallaxe), Lichtblitze auf dem Beat."""
    if k <= 0:
        return
    p = A["pulse"][i]
    fl = p ** 2
    rgba(ctx, (1.0, 0.35, 0.15), 0.25 * fl * k)
    ctx.paint()
    r_ = rng(77)
    off = (t * 140) % 2400
    for layer, (base, alpha) in enumerate(((1500, 0.55), (1750, 0.85))):
        x = -200
        while x < W + 200:
            bw = 90 + r_.random() * 170
            bh = 200 + r_.random() * 420
            yy = (base - off * (0.4 + 0.3 * layer)) % 2400 - 200
            ctx.move_to(x, yy + 600)
            ctx.line_to(x, yy + 600 - bh)
            for q in range(4):
                ctx.line_to(x + bw * (q + 1) / 4, yy + 600 - bh + (r_.random() - 0.3) * 120)
            ctx.line_to(x + bw, yy + 600)
            ctx.close_path()
            rgba(ctx, (0.08, 0.01, 0.03), alpha * k)
            ctx.fill()
            x += bw + 10


def papers(ctx, t, x, y):
    """Blaetter und eine Klassenarbeit fliegen aus dem Rucksack."""
    if t < WAR:
        return
    a = t - WAR
    r_ = rng(3)
    for q in range(7):
        ox = (r_.random() - 0.5) * 700
        oy = -a * (180 + r_.random() * 260) - 80
        ctx.save()
        ctx.translate(x + ox * min(1, a * 1.5), y + oy)
        ctx.rotate(a * (r_.random() * 4 - 2))
        ctx.rectangle(-55, -72, 110, 144)
        rgba(ctx, (0.97, 0.97, 1.0))
        ctx.fill()
        for ln in range(5):
            ctx.rectangle(-40, -52 + ln * 22, 80, 4)
            rgba(ctx, (0.6, 0.65, 0.8))
            ctx.fill()
        if q == 2:
            text(ctx, "6", 22, 30, 70, RED, 1, "Anton")
        ctx.restore()


WORDS = ["kein hunger", "schwindel", "overthinking", "kraftlosigkeit", "schwarz vor augen", "\u201ealles gut\u201c"]


def word(ctx, s_, x, y, size, a=1.0, rot=0.0, sc=1.0):
    """Rotes Wort mit dunkler Kontur und Gluehen."""
    if a <= 0:
        return
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(rot)
    ctx.scale(sc, sc)
    from render4 import setfont
    setfont(ctx, "Inter", size, True)
    e = ctx.text_extents(s_)
    ctx.move_to(-e.x_advance / 2, size * 0.36)
    ctx.text_path(s_)
    for lw, aa in ((size * 0.5, 0.08), (size * 0.25, 0.18)):
        ctx.set_line_width(lw)
        rgba(ctx, RED, aa * a)
        ctx.stroke_preserve()
    ctx.set_line_width(size * 0.14)
    rgba(ctx, (1, 1, 1), 0.9 * a)
    ctx.stroke_preserve()
    rgba(ctx, (0.92, 0.12, 0.16), a)
    ctx.fill()
    ctx.restore()


def cue_words(ctx, t):
    """Auf den 3 Ignorier-Stellen: Warnwort ploppt neben ihm auf, er laeuft einfach durch, es zerbricht."""
    for k, c in enumerate(CUES):
        a = t - c
        if a < 0 or a > 1.6:
            continue
        x = run_x(c) + 260
        y = FLOOR - 560 - 40 * k
        sc = eob(clamp(a / 0.22))
        if a < 0.9:
            word(ctx, WORDS[k], x, y, 88, 1.0, -0.05 + 0.05 * k, sc)
        else:   # zerbricht in Splitter
            b = (a - 0.9) / 0.7
            r_ = rng(50 + k)
            for q in range(14):
                ang = r_.random() * TAU
                d = 40 + b * (200 + r_.random() * 260)
                ctx.save()
                ctx.translate(x + math.cos(ang) * d, y + math.sin(ang) * d + 300 * b * b)
                ctx.rotate(b * (r_.random() * 8 - 4))
                ctx.rectangle(-14, -9, 28, 18)
                rgba(ctx, (0.92, 0.12, 0.16), 1 - b)
                ctx.fill()
                ctx.restore()


def inner_storm(ctx, t, k):
    """Kriegsgebiet = Kopf: Worte fliegen beim Fallen von unten an ihm vorbei."""
    if k <= 0:
        return
    r_ = rng(99)
    for q in range(13):
        s_ = WORDS[q % len(WORDS)]
        spd = 900 + r_.random() * 900
        x = 120 + r_.random() * (W - 240)
        if abs(x - W / 2) < 170:
            x += 340 if x > W / 2 else -340
        ph = r_.random() * 3000
        y = H + 200 - ((t - WAR) * spd + ph) % (H + 500)
        size = 56 + r_.random() * 40
        rot = (r_.random() - 0.5) * 0.4 + 0.15 * math.sin(t * 2 + q)
        word(ctx, s_, x, y, size, k * (0.8 + 0.2 * r_.random()), rot)


def blackout(ctx, t, A, i):
    """Schwarz vor Augen: Rand zieht sich pulsierend zu."""
    if t < WAR:
        return
    p = A["pulse"][i]
    k = clamp((t - WAR) / (SINK - WAR))
    r0 = 900 - 450 * k - 140 * p
    g = cairo.RadialGradient(W / 2, H / 2, max(60, r0 * 0.4), W / 2, H / 2, max(200, r0 + 500))
    g.add_color_stop_rgba(0, 0, 0, 0, 0)
    g.add_color_stop_rgba(1, 0, 0, 0, 0.55 + 0.35 * k)
    ctx.set_source(g)
    ctx.paint()


def alles_gut(ctx, x, y, t):
    """Letzte Luftblase mit dem Satz, steigt auf und platzt."""
    a = t - (SINK + 0.6)
    if a < 0:
        return
    pop = END - 0.9 - SINK - 0.6
    if a < pop:
        by = y - 160 - a * 170
        r = 120 * eob(clamp(a / 0.4))
        ctx.arc(x + 20 * math.sin(a * 2), by, r, 0, TAU)
        rgba(ctx, (0.6, 0.85, 1.0), 0.15)
        ctx.fill_preserve()
        ctx.set_line_width(4)
        rgba(ctx, (0.75, 0.92, 1.0), 0.9)
        ctx.stroke()
        if r > 60:
            text(ctx, WORDS[5], x + 20 * math.sin(a * 2), by, 34 * r / 120, WHITE, 0.95)
    else:
        b = (a - pop) / 0.4
        if b < 1:
            by = y - 160 - pop * 170
            for q in range(12):
                ang = q / 12 * TAU
                ctx.arc(x + math.cos(ang) * (120 + 140 * b), by + math.sin(ang) * (120 + 140 * b), 8, 0, TAU)
                rgba(ctx, (0.75, 0.92, 1.0), 1 - b)
                ctx.fill()


# ------------------------------------------------------------------ Frame
def make_frame(i, A):
    t = i / FPS
    p = A["pulse"][i]
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
    ctx = cairo.Context(s)
    rgba(ctx, DARK)
    ctx.paint()
    rx = run_x(t)
    ry = FLOOR - 205 if t < OPEN else fall_y(t) - 205
    # Kamera
    if t < OPEN:
        cx, cy, z = rx + 160, 920, 1.0
    else:
        k = eio((t - OPEN) / 0.5)
        cx = HX
        cy = 920 + (ry - 80 - 920) * k
        z = 1.0 if t < SINK else 1.0 - 0.45 * eio((t - SINK) / 2.2)
        if t >= SINK:
            cy = min(cy, fall_y(SINK + 0.35) - 120) + 0 * k
    rg = np.random.default_rng(i)
    shake = 24 * p ** 2
    for c in CUES:
        if 0 <= t - c < 0.15:
            shake += 18
    if 0 <= t - OPEN < 0.4:
        shake += 60 * (1 - (t - OPEN) / 0.4)
    if 0 <= t - WAR < 0.5:
        shake += 70 * (1 - (t - WAR) / 0.5)
    if WAR < t < SINK:
        shake += 10
    shx, shy = (rg.random(2) - 0.5) * shake
    rot = 0.0
    for c in CUES:
        if 0 <= t - c < 0.6:
            rot += 0.035 * math.sin((t - c) * 18) * (1 - (t - c) / 0.6)
    rot += 0.0 if t < WAR else 0.03 * math.sin(t * 2.1) * (1 if t < SINK else 0.3)
    ctx.save()
    ctx.translate(W / 2 + shx, H / 2 + shy)
    ctx.rotate(rot)
    ctx.scale(z, z)
    ctx.translate(-cx, -cy)
    view_h = H / z
    if cy - view_h < FLOOR + 200:
        hallway(ctx, t, rx, cy)
        cue_words(ctx, t)
    underground(ctx, t, cy, view_h)
    # Figur
    if t < MARCH:
        student(ctx, rx, FLOOR - 190, 400, "run", t * 13)
    elif t < OPEN:
        student(ctx, rx, FLOOR - 190, 400, "march", t * 7.5)
    elif t < SINK:
        student(ctx, HX, ry + 0, 400, "fall", t * (2.5 if t < WAR else 7))
    else:
        student(ctx, HX + 30 * math.sin(t), ry, 400, "sink", t)
        alles_gut(ctx, HX + 30 * math.sin(t) + 20, ry - 260, t)
        a = t - SINK
        for q in range(16):   # Blasen
            ph = (a * 0.7 + q / 16) % 1.0
            bx = HX + 60 * math.sin(q * 1.7 + a * 2) + (q - 8) * 12
            by = ry - 120 - ph * 900
            rr = 6 + 10 * ((q * 7) % 3)
            ctx.arc(bx, by, rr, 0, TAU)
            ctx.set_line_width(3)
            rgba(ctx, (0.7, 0.9, 1.0), 0.8 * (1 - ph))
            ctx.stroke()
        if a < 0.8:   # Platscher
            for q in range(18):
                ang = math.pi + q / 17 * math.pi
                d = 80 + 420 * eio(a / 0.6)
                ctx.arc(HX + math.cos(ang) * d, Y_WATER + math.sin(ang) * d * 0.7, 12, 0, TAU)
                rgba(ctx, (0.7, 0.9, 1.0), 1 - a / 0.8)
                ctx.fill()
    ctx.restore()
    # Kriegs-Silhouetten + Speedlines im Bildraum
    wk = clamp((t - WAR) / 0.4) * (1 - clamp((t - SINK) / 0.3)) * clamp((fall_y(t) - Y_WAR + 1500) / 1500)
    war_skyline(ctx, t, A, i, wk * 0.5)
    inner_storm(ctx, t, clamp((t - WAR) / 0.3) * (1 - clamp((t - SINK) / 0.25)))
    blackout(ctx, t, A, i)
    v = speed(t)
    if v > 600:
        r_ = rng(i)
        for q in range(int(min(40, v / 90))):
            x = r_.random() * W
            y = r_.random() * H
            ln = 120 + v * 0.12
            ctx.move_to(x, y)
            ctx.line_to(x, y - ln)
            ctx.set_line_width(2 + r_.random() * 3)
            rgba(ctx, WHITE, 0.25 + 0.3 * r_.random())
            ctx.stroke()
    # Untergehen: Dunkelheit
    if t > SINK:
        g = cairo.RadialGradient(W / 2, H * 0.55, 200, W / 2, H * 0.55, 1100)
        d = eio((t - SINK - 0.5) / 2.0)
        g.add_color_stop_rgba(0, 0, 0, 0, 0.35 * d)
        g.add_color_stop_rgba(1, 0, 0, 0, 0.95 * d)
        ctx.set_source(g)
        ctx.paint()
    if t > END - 0.1:
        rgba(ctx, (0, 0, 0), eio((t - END + 0.1) / 0.4))
        ctx.paint()

    img = surf_to_rgba(s)
    img = bloom(img, 0.3 + 0.4 * p + (0.3 if WAR < t < SINK else 0))
    fl = 0.0
    for x, d in ((OPEN, 0.3), (WAR, 0.35), (SINK, 0.25)):
        if 0 <= t - x < d:
            fl = max(fl, 1 - (t - x) / d)
    if fl:
        img.alpha_composite(Image.new("RGBA", (W, H), (255, 255, 255, int(200 * fl))))
    gl = 0.0
    if 0 <= t - WAR < 0.35:
        gl = 1 - (t - WAR) / 0.35
    if WAR < t < SINK and p > 0.85:
        gl = max(gl, 0.35)
    img = R3.glitch(img, gl)
    arr = np.asarray(img.convert("RGB"), np.float32)
    if WAR < t < SINK:   # Rotstich im Kriegsgebiet
        k = clamp((t - WAR) / 0.3) * (1 - clamp((t - SINK + 0.2) / 0.3))
        arr = arr * (1 - 0.25 * k) + np.array([90, 0, 0], np.float32) * 0.25 * k
    arr = arr * VIG
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGB")


def main():
    a = sys.argv[1:]
    folder, out = a[0], a[1]
    audio = os.path.join(folder, "song.mp3")
    dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", audio],
                               capture_output=True, text=True).stdout)
    A = R.analyse(audio, 0.0, dur)
    if "--test" in a:
        times = [float(x) for x in a[a.index("--test") + 1].split(",")]
        for k, tt in enumerate(times):
            make_frame(int(tt * FPS), A).save(f"{out}_t{k}.png")
        print("dauer", dur, "Wasser bei y", int(Y_WATER))
        return
    n = A["n"]
    cmd = ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
           "-i", "-", "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out]
    pr = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for i in range(n):
        pr.stdin.write(make_frame(i, A).tobytes())
        if i % 100 == 0:
            print(i, "/", n, flush=True)
    pr.stdin.close()
    pr.wait()
    if "--mitton" in a:
        chk = out.replace(".mp4", "-PRUEFUNG-mit-ton.mp4")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", out, "-i", audio, "-map", "0:v", "-map", "1:a", "-c:v", "copy",
                        "-c:a", "aac", "-b:a", "192k", "-shortest", chk], check=True)


if __name__ == "__main__":
    main()
