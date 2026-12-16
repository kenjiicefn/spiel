#!/usr/bin/env python3
"""365 BANGERS v4 - Lyric-Video, Vektorgrafik mit cairo (saubere Kanten).

Prinzip: Szene reagiert auf fast jedes Wort; die Lyrics stehen gross oben UND in der Szene
(Chat-Bubbles tippen mit, Neon-Schild schreibt, Kalender, Tuerschild). Kamera faehrt durch eine
gemeinsame Welt (Strasse -> Fenster -> Zimmer -> Kalender -> Tuer ...).
Liedtext und Wort-Timing liefert songs/<nr>/timing.json (nicht im Repo).

Aufruf: python3 render4.py <audio.mp3> <songordner> <ausgabe.mp4> [--test t1,t2,...]
"""
import json, math, os, re, subprocess, sys
import numpy as np
import cairo
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import render as R
import render3 as R3
from render import W, H, FPS, bloom, VIG, smoke_layer

START = 93.3
END = 3.2
TAU = math.tau

C_BG = (0.04, 0.025, 0.09)
PURPLE = (0.75, 0.45, 1.0)
PINK = (1.0, 0.28, 0.68)
GREEN = (0.45, 1.0, 0.6)
YELLOW = (1.0, 0.83, 0.3)
CYAN = (0.35, 0.86, 1.0)
RED = (1.0, 0.27, 0.36)
WHITE = (1, 1, 1)
DARK = (0.04, 0.03, 0.09)
ACCENT = {"bongzimmer": GREEN, "glück": YELLOW, "zurück": RED, "gut": GREEN, "sinn": CYAN,
          "chill": CYAN, "tag": YELLOW, "sucht": PINK, "klar": CYAN, "denken": PINK}


def norm(w):
    return re.sub(r"[^a-zäöüß]", "", w.lower())


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def eio(x):
    x = clamp(x)
    return x * x * (3 - 2 * x)


def eob(x):
    x = clamp(x)
    c1 = 1.70158
    return 1 + (c1 + 1) * (x - 1) ** 3 + c1 * (x - 1) ** 2


def mix(a, b, k):
    return tuple(a[i] + (b[i] - a[i]) * k for i in range(3))


def kf(lt, keys):
    """Keyframes [(zeit, (werte...), dauer)], weich verblendet."""
    v = keys[0][1]
    for (t0, val, dur) in keys:
        if lt >= t0:
            k = eio((lt - t0) / max(0.01, dur))
            v = tuple(v[j] + (val[j] - v[j]) * k for j in range(len(val)))
    return v


# ------------------------------------------------------------------ Zeichen-Helfer
def rgba(ctx, c, a=1.0):
    ctx.set_source_rgba(c[0], c[1], c[2], a)


def rrect(ctx, x, y, w, h, r):
    r = min(r, w / 2, h / 2)
    ctx.new_sub_path()
    ctx.arc(x + w - r, y + r, r, -TAU / 4, 0)
    ctx.arc(x + w - r, y + h - r, r, 0, TAU / 4)
    ctx.arc(x + r, y + h - r, r, TAU / 4, TAU / 2)
    ctx.arc(x + r, y + r, r, TAU / 2, TAU * 3 / 4)
    ctx.close_path()


def setfont(ctx, name, size, bold=True):
    ctx.select_font_face(name, cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD if bold else cairo.FONT_WEIGHT_NORMAL)
    ctx.set_font_size(size)


def tw(ctx, s, name="Inter", size=40, bold=True):
    setfont(ctx, name, size, bold)
    return ctx.text_extents(s).x_advance


def text(ctx, s, x, y, size, col=WHITE, a=1.0, name="Inter", align="c", bold=True):
    setfont(ctx, name, size, bold)
    e = ctx.text_extents(s)
    x0 = x - e.x_advance / 2 if align == "c" else (x - e.x_advance if align == "r" else x)
    ctx.move_to(x0, y + size * 0.36)
    rgba(ctx, col, a)
    ctx.show_text(s)


def glow_stroke(ctx, col, w=5, a=1.0, glow=True):
    if glow:
        for lw, aa in ((w * 6, 0.06), (w * 3.4, 0.12), (w * 1.9, 0.25)):
            ctx.set_line_width(lw)
            rgba(ctx, col, aa * a)
            ctx.stroke_preserve()
    ctx.set_line_width(w)
    rgba(ctx, col, a)
    ctx.stroke_preserve()
    ctx.new_path()


def neon_text(ctx, s, x, y, size, col, reveal=1.0, on=1.0, name="Pacifico", tube=True):
    setfont(ctx, name, size, False)
    e = ctx.text_extents(s)
    x0 = x - e.x_advance / 2
    yb = y + size * 0.36
    if tube:   # ausgeschaltete Roehren
        ctx.move_to(x0, yb)
        ctx.text_path(s)
        ctx.set_line_width(3)
        rgba(ctx, col, 0.18)
        ctx.stroke()
    if reveal <= 0 or on <= 0:
        return
    ctx.save()
    ctx.rectangle(x0 - 40, y - size * 1.5, (e.x_advance + 80) * reveal, size * 3)
    ctx.clip()
    ctx.move_to(x0, yb)
    ctx.text_path(s)
    for lw, aa in ((size * 0.42, 0.07), (size * 0.24, 0.14), (size * 0.12, 0.3)):
        ctx.set_line_width(lw)
        rgba(ctx, col, aa * on)
        ctx.stroke_preserve()
    rgba(ctx, mix(col, WHITE, 0.55), on)
    ctx.fill_preserve()
    ctx.set_line_width(2)
    rgba(ctx, col, on)
    ctx.stroke()
    ctx.restore()


def radial(ctx, x, y, r, col, a):
    g = cairo.RadialGradient(x, y, 0, x, y, r)
    g.add_color_stop_rgba(0, col[0], col[1], col[2], a)
    g.add_color_stop_rgba(1, col[0], col[1], col[2], 0)
    ctx.set_source(g)
    ctx.arc(x, y, r, 0, TAU)
    ctx.fill()


def vgrad(ctx, x, y, w, h, c1, c2):
    g = cairo.LinearGradient(0, y, 0, y + h)
    g.add_color_stop_rgb(0, *c1)
    g.add_color_stop_rgb(1, *c2)
    ctx.set_source(g)
    ctx.rectangle(x, y, w, h)
    ctx.fill()


def glass(ctx, x, y, w, h, r=40, a=0.9, light=False):
    rrect(ctx, x + 8, y + 18, w, h, r)
    rgba(ctx, (0, 0, 0), 0.35)
    ctx.fill()
    g = cairo.LinearGradient(0, y, 0, y + h)
    if light:
        g.add_color_stop_rgba(0, 0.98, 0.97, 1.0, a)
        g.add_color_stop_rgba(1, 0.9, 0.88, 0.95, a)
    else:
        g.add_color_stop_rgba(0, 0.14, 0.12, 0.22, a)
        g.add_color_stop_rgba(1, 0.08, 0.07, 0.14, a)
    rrect(ctx, x, y, w, h, r)
    ctx.set_source(g)
    ctx.fill_preserve()
    ctx.set_line_width(2)
    rgba(ctx, WHITE, 0.14)
    ctx.stroke()


def wrap(ctx, s, maxw, size, name="Inter"):
    words, rows, cur = s.split(" "), [], ""
    for w in words:
        test = (cur + " " + w).strip()
        if cur and tw(ctx, test, name, size) > maxw:
            rows.append(cur)
            cur = w
        else:
            cur = test
    rows.append(cur)
    return rows


def bubble(ctx, x, y, s, me=False, size=40, show=1.0, maxw=600, anchor="l", col=None):
    """Chat-Bubble; x ist linker (anchor l) oder rechter Rand (anchor r). Gibt Hoehe zurueck."""
    if show <= 0 or not s:
        return 0
    rows = wrap(ctx, s, maxw, size)
    w = max(tw(ctx, r_, "Inter", size) for r_ in rows) + 64
    h = len(rows) * size * 1.25 + 40
    bx = x if anchor == "l" else x - w
    k = eob(show)
    ctx.save()
    ctx.translate(bx + (0 if anchor == "l" else w), y + h)
    ctx.scale(k, k)
    ctx.translate(-(bx + (0 if anchor == "l" else w)), -(y + h))
    rrect(ctx, bx, y, w, h, min(46, h / 2))
    rgba(ctx, col or ((0.27, 0.43, 1.0) if me else (0.24, 0.25, 0.36)), 1)
    ctx.fill()
    for k_, r_ in enumerate(rows):
        text(ctx, r_, bx + 32, y + 20 + size * 0.62 + k_ * size * 1.25, size, WHITE, 1, align="l")
    ctx.restore()
    return h


def typing_dots(ctx, x, y, t, anchor="r"):
    w, h = 170, 84
    bx = x - w if anchor == "r" else x
    rrect(ctx, bx, y, w, h, 42)
    rgba(ctx, (0.27, 0.43, 1.0), 1)
    ctx.fill()
    for k in range(3):
        yy = y + h / 2 - 10 * max(0, math.sin(t * 9 - k * 0.9))
        ctx.arc(bx + 42 + k * 43, yy, 10, 0, TAU)
        rgba(ctx, WHITE, 1)
        ctx.fill()


def typed(words, wt, lt, lower=True):
    out = []
    for k, w in enumerate(words):
        if lt < wt[k]:
            break
        dur = (wt[k + 1] - wt[k]) if k + 1 < len(words) else 0.35
        fr = clamp((lt - wt[k]) / max(0.08, dur * 0.7))
        n = max(1, int(round(len(w) * fr)))
        out.append(w[:n])
    s = " ".join(out)
    return s.lower() if lower else s


# ------------------------------------------------------------------ Figuren
def person(ctx, x, y, h, col, a=1.0, arm_up=0.0, lamp=False):
    """Stehende Figur, Umriss-Neon (Fuesse bei y)."""
    r = h * 0.105
    hy = y - h + r
    ctx.new_path()
    ctx.arc(x, hy, r, 0, TAU)
    rgba(ctx, DARK, a)
    ctx.fill_preserve()
    glow_stroke(ctx, col, 4, a)
    sy = hy + r * 1.45
    ctx.move_to(x - h * 0.2, sy + h * 0.07)
    ctx.curve_to(x - h * 0.2, sy, x - h * 0.12, sy - h * 0.02, x, sy - h * 0.02)
    ctx.curve_to(x + h * 0.12, sy - h * 0.02, x + h * 0.2, sy, x + h * 0.2, sy + h * 0.07)
    ctx.line_to(x + h * 0.17, y - h * 0.4)
    ctx.line_to(x + h * 0.1, y)
    ctx.line_to(x + h * 0.02, y)
    ctx.line_to(x, y - h * 0.3)
    ctx.line_to(x - h * 0.02, y)
    ctx.line_to(x - h * 0.1, y)
    ctx.line_to(x - h * 0.17, y - h * 0.4)
    ctx.close_path()
    rgba(ctx, DARK, a)
    ctx.fill_preserve()
    glow_stroke(ctx, col, 4, a)
    if lamp:   # Taschenlampe
        hx, hy2 = x + h * 0.24, sy + h * 0.2
        ctx.move_to(x + h * 0.18, sy + h * 0.08)
        ctx.line_to(hx, hy2)
        glow_stroke(ctx, col, 4, a, False)


def beam(ctx, x, y, ang, length, col, a=0.25):
    g = cairo.RadialGradient(x, y, 0, x, y, length)
    g.add_color_stop_rgba(0, col[0], col[1], col[2], a)
    g.add_color_stop_rgba(1, col[0], col[1], col[2], 0)
    ctx.move_to(x, y)
    ctx.arc(x, y, length, ang - 0.22, ang + 0.22)
    ctx.close_path()
    ctx.set_source(g)
    ctx.fill()


def sitting(ctx, x, y, s, col, t, bob=0.0, phone=True):
    """Figur im Sitzsack (x,y = Mitte Sitzsack-Boden)."""
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(s, s)
    # Sitzsack
    ctx.save()
    ctx.scale(1, 0.42)
    ctx.arc(0, -120, 300, 0, TAU)
    ctx.restore()
    g = cairo.LinearGradient(0, -250, 0, 0)
    g.add_color_stop_rgb(0, 0.36, 0.18, 0.55)
    g.add_color_stop_rgb(1, 0.16, 0.08, 0.28)
    ctx.set_source(g)
    ctx.fill_preserve()
    glow_stroke(ctx, col, 4)
    # Beine
    ctx.move_to(-60, -80)
    ctx.curve_to(-200, -110, -300, -90, -380, -60)
    ctx.line_to(-380, -10)
    ctx.curve_to(-300, -30, -200, -40, -60, -20)
    ctx.close_path()
    rgba(ctx, DARK)
    ctx.fill_preserve()
    glow_stroke(ctx, col, 4)
    rrect(ctx, -455, -82, 92, 70, 24)
    rgba(ctx, (0.93, 0.93, 0.97))
    ctx.fill()
    # Torso
    ctx.move_to(-80, -60)
    ctx.line_to(80, -40)
    ctx.curve_to(150, -150, 170, -230, 150, -290)
    ctx.curve_to(100, -320, 40, -320, 10, -300)
    ctx.close_path()
    rgba(ctx, DARK)
    ctx.fill_preserve()
    glow_stroke(ctx, col, 4)
    # Arm + Handy
    ctx.move_to(110, -250)
    ctx.curve_to(60, -170, 0, -170, -90, -215)
    ctx.set_line_width(46)
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    rgba(ctx, DARK)
    ctx.stroke_preserve()
    glow_stroke(ctx, col, 3, 0.9, False)
    if phone:
        rrect(ctx, -132, -282, 56, 84, 10)
        rgba(ctx, CYAN)
        ctx.fill()
        radial(ctx, -104, -240, 140, CYAN, 0.25)
    # Kopf
    hy = -370 + bob
    ctx.new_path()
    ctx.arc(95, hy, 62, 0, TAU)
    rgba(ctx, DARK)
    ctx.fill_preserve()
    glow_stroke(ctx, col, 4)
    ctx.arc(95, hy, 76, TAU / 2 + 0.25, TAU - 0.25)
    glow_stroke(ctx, col, 4, 1, False)
    ctx.arc(66, hy + 4, 9, 0, TAU)
    rgba(ctx, WHITE)
    ctx.fill()
    ctx.restore()
    return x + 95 * s, y + hy * s


def puffs(ctx, x, y, t, n=7, col=(0.85, 0.8, 1.0), spread=1.0, a=0.42):
    for k in range(n):
        ph = (t * 0.45 + k / n) % 1.0
        px = x + 40 * math.sin(ph * 6 + k) * spread + ph * 70 * spread
        py = y - ph * 460 * spread
        r = (26 + ph * 100) * spread
        radial(ctx, px, py, r, col, a * (1 - ph))


# ------------------------------------------------------------------ Welten
HOUSES = [(-240, 300, 520), (110, 260, 460), (420, 300, 560), (770, 280, 470), (1100, 320, 520), (1450, 340, 600), (1840, 300, 500)]
TARGET = (1450 + 170, 1500 - 320)       # Fenster des Ziel-Hauses


def street(ctx, t, A, i, sign_on=0.0, pin=0.0, qmarks=0.0, beams=1.0, friends=1.0, window_col=YELLOW):
    vgrad(ctx, -800, -600, 3600, 2200, (0.02, 0.03, 0.1), (0.13, 0.07, 0.27))
    rs = np.random.default_rng(4)
    for _ in range(90):
        x, y = rs.random() * 3400 - 700, rs.random() * 1100 - 300
        rgba(ctx, WHITE, 0.3 + 0.5 * (0.5 + 0.5 * math.sin(t * 2 + x)))
        ctx.arc(x, y, 2.4, 0, TAU)
        ctx.fill()
    radial(ctx, 1900, 260, 260, (0.9, 0.9, 1.0), 0.18)
    ctx.arc(1900, 260, 80, 0, TAU)
    rgba(ctx, (0.98, 0.96, 0.88))
    ctx.fill()
    # Haeuser
    for (x, w, h) in HOUSES:
        y0 = 1500 - h
        tgt = x == 1450
        ctx.rectangle(x, y0, w, h)
        rgba(ctx, (0.07, 0.05, 0.14))
        ctx.fill_preserve()
        glow_stroke(ctx, PURPLE, 3, 0.55, False)
        ctx.move_to(x - 30, y0)
        ctx.line_to(x + w / 2, y0 - w * 0.45)
        ctx.line_to(x + w + 30, y0)
        ctx.close_path()
        rgba(ctx, (0.09, 0.06, 0.18))
        ctx.fill_preserve()
        glow_stroke(ctx, PURPLE, 3, 0.55, False)
        for wy in range(y0 + 60, 1500 - 120, 150):
            for wx in (x + 40, x + w - 120):
                if tgt and abs(wx + 40 - TARGET[0]) < 100 and abs(wy + 50 - TARGET[1]) < 120:
                    continue
                lit = (int(wx * 7 + wy) % 5 == 0)
                rrect(ctx, wx, wy, 80, 100, 6)
                rgba(ctx, (1.0, 0.8, 0.45) if lit else (0.12, 0.14, 0.3), 0.85 if lit else 1)
                ctx.fill()
    # Zielfenster
    tx, ty = TARGET
    p = A["pulse"][i]
    radial(ctx, tx, ty, 420, window_col, 0.28 + 0.2 * p)
    rrect(ctx, tx - 90, ty - 100, 180, 200, 8)
    rgba(ctx, mix(window_col, WHITE, 0.4))
    ctx.fill_preserve()
    ctx.set_line_width(8)
    rgba(ctx, (0.2, 0.1, 0.15))
    ctx.stroke()
    ctx.move_to(tx, ty - 100)
    ctx.line_to(tx, ty + 100)
    ctx.move_to(tx - 90, ty)
    ctx.line_to(tx + 90, ty)
    ctx.stroke()
    puffs(ctx, tx + 20, ty - 90, t, 6)
    # Neon-Schild auf dem Dach
    neon_text(ctx, "BONGZIMMER", 1450 + 170, 1500 - 600 - 190, 74, GREEN, reveal=sign_on, on=1.0 if sign_on > 0 else 0, name="Anton")
    # Boden
    vgrad(ctx, -800, 1500, 3600, 900, (0.06, 0.04, 0.12), (0.02, 0.01, 0.05))
    ctx.move_to(-800, 1500)
    ctx.line_to(2800, 1500)
    glow_stroke(ctx, PINK, 3, 0.7)
    # Laterne
    ctx.move_to(1000, 1500)
    ctx.line_to(1000, 1120)
    ctx.line_to(1060, 1120)
    glow_stroke(ctx, CYAN, 5, 0.8, False)
    radial(ctx, 1060, 1135, 230, YELLOW, 0.25)
    # Freunde mit Taschenlampen
    if friends > 0:
        for k, (fx, col) in enumerate(((240, CYAN), (420, PINK), (600, PURPLE))):
            sw = math.sin(t * 1.3 + k * 1.7) * 0.6
            if beams:
                beam(ctx, fx + 100, 1500 - 300, -0.5 + sw - k * 0.15, 900, YELLOW, 0.22 * beams)
            person(ctx, fx, 1500, 420 + k * 20, col, friends, lamp=True)
            if qmarks > 0:
                k2 = eob((qmarks - k * 0.12) / 0.4)
                if k2 > 0:
                    yy = 1500 - 520 - k * 20 - 14 * math.sin(t * 5 + k)
                    ctx.save()
                    ctx.translate(fx, yy)
                    ctx.scale(k2, k2)
                    rrect(ctx, -40, -46, 80, 92, 18)
                    rgba(ctx, YELLOW)
                    ctx.fill()
                    text(ctx, "?", 0, -2, 70, DARK, 1, "Anton")
                    ctx.restore()
    if pin > 0:
        k = eob(pin / 0.4)
        py = ty - 260 - 18 * math.sin(t * 6)
        for q in range(3):
            r = ((t * 1.2 + q / 3) % 1.0) * 260
            ctx.arc(tx, ty, r, 0, TAU)
            ctx.set_line_width(6)
            rgba(ctx, PINK, 0.85 * (1 - r / 260))
            ctx.stroke()
        ctx.save()
        ctx.translate(tx, py)
        ctx.scale(k, k)
        ctx.move_to(0, 100)
        ctx.line_to(-50, 0)
        ctx.line_to(50, 0)
        ctx.close_path()
        rgba(ctx, PINK)
        ctx.fill()
        ctx.arc(0, 0, 56, 0, TAU)
        ctx.fill()
        ctx.arc(0, 0, 20, 0, TAU)
        rgba(ctx, WHITE)
        ctx.fill()
        ctx.restore()


ROOM_SIGN = (1260, 520)
CAL = (175, 715)


def calendar(ctx, num, flip=0.0, header="DEN GANZEN TAG"):
    x, y = CAL
    w, h = 250, 310
    rrect(ctx, x - w / 2 + 6, y - h / 2 + 12, w, h, 18)
    rgba(ctx, (0, 0, 0), 0.4)
    ctx.fill()
    rrect(ctx, x - w / 2, y - h / 2, w, h, 18)
    rgba(ctx, (0.97, 0.96, 0.99))
    ctx.fill()
    ctx.save()
    rrect(ctx, x - w / 2, y - h / 2, w, h, 18)
    ctx.clip()
    ctx.rectangle(x - w / 2, y - h / 2, w, 70)
    rgba(ctx, RED)
    ctx.fill()
    ctx.restore()
    text(ctx, header, x, y - h / 2 + 35, 26, WHITE, 1, "Anton")
    text(ctx, "TAG", x, y - 40, 34, (0.45, 0.4, 0.55), 1, "Anton")
    text(ctx, str(num), x, y + 60, 120, DARK, 1, "Anton")
    text(ctx, "im Bongzimmer", x, y + 125, 22, (0.45, 0.4, 0.55), 1)
    if flip > 0:   # Blatt fliegt nach oben weg
        ctx.save()
        ctx.translate(x, y - h / 2 + 70)
        ctx.scale(1, max(0.02, 1 - flip))
        ctx.rotate(-0.25 * flip)
        rrect(ctx, -w / 2, 0, w, h - 70, 12)
        rgba(ctx, (0.92, 0.9, 0.96), 1 - flip * 0.5)
        ctx.fill()
        text(ctx, str(num - 1), 0, (h - 70) / 2 + 20, 120, DARK, 1 - flip, "Anton")
        ctx.restore()
    for k in range(5):
        ctx.arc(x - 90 + k * 45, y - h / 2 + 6, 9, 0, TAU)
        rgba(ctx, (0.3, 0.3, 0.35))
        ctx.fill()


def room(ctx, t, A, i, cal_num=47, cal_flip=0.0, sign_reveal=1.0, sign_on=1.0, neon_reveal=0.0, neon_tube=False,
         day=0.0, friend=False, figure=True, gluck=0.0, mood=None):
    p = A["pulse"][i]
    vgrad(ctx, -700, -500, 2700, 1950, (0.09, 0.04, 0.18), (0.24, 0.09, 0.32))
    # Wandleisten-Neon
    ctx.move_to(-700, 1060 - 120)
    ctx.line_to(-700, 1060 - 120)
    # Fenster
    wx, wy, ww, wh = 560, 470, 320, 420
    sky_c1 = mix((0.03, 0.04, 0.16), (0.45, 0.7, 1.0), day)
    sky_c2 = mix((0.15, 0.08, 0.3), (1.0, 0.75, 0.6), day)
    vgrad(ctx, wx, wy, ww, wh, sky_c1, sky_c2)
    if day < 0.5:
        ctx.arc(wx + 230, wy + 90, 34, 0, TAU)
        rgba(ctx, (0.98, 0.96, 0.88), 1 - day * 2)
        ctx.fill()
    else:
        radial(ctx, wx + 90, wy + 110, 120, YELLOW, (day - 0.5) * 1.6)
    rrect(ctx, wx, wy, ww, wh, 10)
    ctx.set_line_width(14)
    rgba(ctx, (0.55, 0.38, 0.8))
    ctx.stroke()
    ctx.move_to(wx + ww / 2, wy)
    ctx.line_to(wx + ww / 2, wy + wh)
    ctx.move_to(wx, wy + wh / 2)
    ctx.line_to(wx + ww, wy + wh / 2)
    ctx.set_line_width(9)
    ctx.stroke()
    # Kalender
    calendar(ctx, cal_num, cal_flip)
    # Poster
    for k, c in enumerate((PINK, CYAN)):
        px = 380 + k * 0
        if k == 1:
            break
        rrect(ctx, 330, 560, 170, 240, 8)
        rgba(ctx, c, 0.9)
        ctx.fill()
        rrect(ctx, 350, 580, 130, 110, 6)
        rgba(ctx, DARK)
        ctx.fill()
        text(ctx, "365", 415, 735, 52, DARK, 1, "Anton")
    # Tuer + Schild
    dx, dy, dw, dh = 1110, 640, 300, 810
    ctx.rectangle(dx, dy, dw, dh)
    rgba(ctx, (0.13, 0.07, 0.22))
    ctx.fill_preserve()
    glow_stroke(ctx, PURPLE, 4, 0.8, False)
    ctx.arc(dx + 40, dy + dh / 2, 14, 0, TAU)
    rgba(ctx, YELLOW)
    ctx.fill()
    flick = 1.0 if sign_on >= 1 else (1.0 if math.sin(t * 60) > 0.2 else 0.3) * sign_on
    neon_text(ctx, "BONGZIMMER", ROOM_SIGN[0], ROOM_SIGN[1], 64, GREEN, reveal=sign_reveal, on=flick, name="Anton")
    # Neon-Schrift ueber dem Sitzsack
    if neon_tube or neon_reveal > 0:
        neon_text(ctx, "alles macht Sinn", 560, 1080, 78, PINK, reveal=neon_reveal, on=1.0 if neon_reveal > 0 else 0)
    # Lampe
    radial(ctx, 960, 980, 380 + 60 * p, YELLOW, 0.22)
    ctx.move_to(960, 1460)
    ctx.line_to(960, 1010)
    glow_stroke(ctx, (0.4, 0.3, 0.5), 8, 1, False)
    ctx.move_to(900, 1010)
    ctx.line_to(1020, 1010)
    ctx.line_to(990, 930)
    ctx.line_to(930, 930)
    ctx.close_path()
    rgba(ctx, YELLOW)
    ctx.fill()
    # Boden mit Perspektive
    vgrad(ctx, -700, 1450, 2700, 900, (0.08, 0.04, 0.14), (0.03, 0.02, 0.07))
    ctx.move_to(-700, 1450)
    ctx.line_to(2000, 1450)
    glow_stroke(ctx, PURPLE, 3, 0.8)
    for k in range(-8, 14):
        ctx.move_to(540 + k * 40, 1450)
        ctx.line_to(540 + k * 260, 2300)
        ctx.set_line_width(2)
        rgba(ctx, PURPLE, 0.25)
        ctx.stroke()
    # Box
    bx, by = 1180, 1520
    rrect(ctx, bx - 110, by - 260, 220, 300, 20)
    rgba(ctx, (0.07, 0.05, 0.13))
    ctx.fill_preserve()
    glow_stroke(ctx, CYAN, 3, 0.8, False)
    rr = 55 + 20 * p
    ctx.arc(bx, by - 90, rr, 0, TAU)
    glow_stroke(ctx, CYAN, 5, 0.9)
    # Glueck aus Rauch
    if gluck > 0:
        k = eio(gluck / 0.6)
        for q in range(8):
            radial(ctx, 380 + q * 60, 1160 + 30 * math.sin(t * 2 + q), 140, (0.9, 0.85, 1.0), 0.16 * k)
        ctx.save()
        ctx.translate(560, 1170 + 20 * math.sin(t * 1.6))
        s = 0.8 + 0.2 * k
        ctx.scale(s, s)
        neon_text(ctx, "Glück", 0, 0, 150, YELLOW, reveal=k, on=1.0)
        ctx.restore()
        rs = np.random.default_rng(9)
        for q in range(22):
            ph = (t * 0.6 + q / 22) % 1.0
            sx = 260 + rs.random() * 620
            sy = 1350 - ph * 520
            sz = 10 + 12 * math.sin(ph * math.pi)
            ctx.save()
            ctx.translate(sx, sy)
            ctx.rotate(t)
            ctx.move_to(0, -sz)
            for j in range(8):
                ang = (j + 1) * TAU / 8
                rr2 = sz if j % 2 == 1 else sz * 0.32
                ctx.line_to(math.sin(ang) * rr2, -math.cos(ang) * rr2)
            ctx.close_path()
            rgba(ctx, YELLOW, 0.9 * (1 - ph) * k)
            ctx.fill()
            ctx.restore()
    # Figuren
    hx = hy = None
    if friend:
        sitting(ctx, 230, 1700, 0.75, PINK, t, 8 * p, phone=False)
    if figure:
        hx, hy = sitting(ctx, 660, 1720, 0.95, GREEN, t, 10 * p)
        puffs(ctx, hx - 20, hy - 40, t, 7)
    return hx, hy


def hallway(ctx, t, A, i, open_=0.0, friend_x=-200, friend_s=1.0, friend_a=1.0, plate=0.0, shake=0.0):
    p = A["pulse"][i]
    vgrad(ctx, -600, -400, 2300, 2000, (0.05, 0.03, 0.1), (0.13, 0.06, 0.2))
    for k in range(-4, 10):
        ctx.rectangle(k * 220 - 10, 300, 6, 1250)
        rgba(ctx, PURPLE, 0.08)
        ctx.fill()
    cx, top, dw, dh = 540, 640, 500, 900
    if open_ > 0.01:
        radial(ctx, cx, top + dh * 0.55, 700, PINK, 0.35 * open_)
        ctx.rectangle(cx - dw / 2, top, dw, dh)
        rgba(ctx, mix(PINK, WHITE, 0.3), 1)
        ctx.fill()
        for q in range(6):
            radial(ctx, cx - 150 + q * 60, top + dh - 80 - ((t * 120 + q * 90) % 600), 160, (0.95, 0.85, 1.0), 0.25 * open_)
    # Rahmen
    ctx.rectangle(cx - dw / 2 - 30, top - 30, dw + 60, dh + 30)
    glow_stroke(ctx, (0.9, 0.9, 0.95), 10, 1, False)
    # Tuerblatt (Scharnier links)
    w = dw * math.cos(open_ * 1.25)
    ctx.move_to(cx - dw / 2, top)
    ctx.line_to(cx - dw / 2 + w, top + 50 * open_)
    ctx.line_to(cx - dw / 2 + w, top + dh - 50 * open_)
    ctx.line_to(cx - dw / 2, top + dh)
    ctx.close_path()
    g = cairo.LinearGradient(cx - dw / 2, 0, cx + dw / 2, 0)
    g.add_color_stop_rgb(0, 0.22, 0.12, 0.34)
    g.add_color_stop_rgb(1, 0.3, 0.16, 0.45)
    ctx.set_source(g)
    ctx.fill_preserve()
    glow_stroke(ctx, PINK, 3, 0.9, False)
    if w > 80:
        ctx.arc(cx - dw / 2 + w - 50, top + dh / 2, 16, 0, TAU)
        rgba(ctx, YELLOW)
        ctx.fill()
    # Schild ueber der Tuer
    neon_text(ctx, "BONGZIMMER", cx, top - 110, 92, GREEN, reveal=1.0, on=1.0, name="Anton")
    # Freund geht rein
    if friend_a > 0:
        person(ctx, friend_x, top + dh, 430 * friend_s, CYAN, friend_a)
    # Kein-Zurueck-Schild
    if plate > 0:
        k = eob(plate / 0.35)
        ctx.save()
        ctx.translate(cx, top + 360)
        ctx.scale(k, k)
        rrect(ctx, -190, -120, 380, 240, 30)
        rgba(ctx, (0.12, 0.02, 0.06), 0.95)
        ctx.fill_preserve()
        glow_stroke(ctx, RED, 6, 1)
        ctx.arc(0, -40, 50, 0, TAU)
        glow_stroke(ctx, RED, 8, 1, False)
        ctx.move_to(-35, -40)
        ctx.line_to(35, -40)
        glow_stroke(ctx, RED, 12, 1, False)
        neon_text(ctx, "KEIN ZURÜCK", 0, 70, 54, RED, reveal=clamp(plate / 0.4), on=1.0, name="Anton", tube=False)
        ctx.restore()
    vgrad(ctx, -600, 1540, 2300, 800, (0.07, 0.04, 0.12), (0.02, 0.01, 0.05))
    ctx.move_to(-600, 1540)
    ctx.line_to(1700, 1540)
    glow_stroke(ctx, PURPLE, 3, 0.7)


def phone_screen(ctx, t, lt, title, msgs, bg_room=True):
    """Grosses Handy im Bild. msgs: Liste (text, me, show)."""
    vgrad(ctx, 0, 0, W, H, (0.08, 0.04, 0.16), (0.2, 0.07, 0.28))
    rs = np.random.default_rng(2)
    for q in range(24):
        x, y = rs.random() * W, rs.random() * H
        r = 30 + rs.random() * 90
        radial(ctx, x + 20 * math.sin(t + q), y, r, (PINK, CYAN, YELLOW, PURPLE)[q % 4], 0.22)
    px, py, pw, ph = 150, 640, 780, 1400
    rrect(ctx, px - 22, py - 22, pw + 44, ph + 44, 110)
    rgba(ctx, (0.02, 0.02, 0.04))
    ctx.fill_preserve()
    ctx.set_line_width(4)
    rgba(ctx, (0.5, 0.45, 0.6))
    ctx.stroke()
    rrect(ctx, px, py, pw, ph, 90)
    g = cairo.LinearGradient(0, py, 0, py + ph)
    g.add_color_stop_rgb(0, 0.08, 0.08, 0.12)
    g.add_color_stop_rgb(1, 0.05, 0.05, 0.08)
    ctx.set_source(g)
    ctx.fill()
    rrect(ctx, px + pw / 2 - 90, py + 26, 180, 46, 23)
    rgba(ctx, (0, 0, 0))
    ctx.fill()
    # Kopf des Chats
    ctx.arc(px + 110, py + 160, 44, 0, TAU)
    rgba(ctx, PINK)
    ctx.fill()
    text(ctx, title[0], px + 110, py + 160, 44, WHITE, 1, "Anton")
    text(ctx, title, px + 180, py + 150, 46, WHITE, 1, align="l")
    text(ctx, "online", px + 180, py + 195, 30, GREEN, 1, align="l", bold=False)
    ctx.move_to(px + 40, py + 240)
    ctx.line_to(px + pw - 40, py + 240)
    ctx.set_line_width(2)
    rgba(ctx, WHITE, 0.12)
    ctx.stroke()
    y = py + 290
    for (s, me, show) in msgs:
        if show <= 0:
            continue
        if s == "...":
            typing_dots(ctx, px + pw - 40, y, t)
            y += 110
            continue
        hgt = bubble(ctx, (px + pw - 40) if me else px + 40, y, s, me, 48, show, maxw=560, anchor="r" if me else "l")
        y += hgt + 26
    return px, py, pw, ph


# ------------------------------------------------------------------ Szenen pro Zeile
# Jede Szene: (ctx_welt, ctx_ui, lt, t, A, i, L) -> Kamera (cx, cy, zoom, rot)
def L1(ctx, ui, lt, t, A, i, L, wt):
    pin = lt - wt[10] if lt > wt[10] else 0
    cam = kf(lt, [(0, (560, 1020, 1.05), 0.1), (0, (520, 1040, 1.12), 3.0), (wt[7] - 0.05, (1500, 1150, 1.25), 0.55),
                  (L["dur"] - 0.45, (TARGET[0], TARGET[1], 4.5), 0.5)])
    street(ctx, t, A, i, pin=pin, qmarks=max(0, lt - wt[3]), beams=1.0)
    # Handy-Chat bis "wenn"
    if lt < wt[7] + 0.25:
        out = eio((lt - wt[7]) / 0.25) if lt > wt[7] else 0
        ui.save()
        ui.translate(0, out * 1200)
        glass(ui, 90, 470, 900, 440, 46)
        text(ui, "CREW (3)", 540, 515, 34, WHITE, 0.85)
        ui.move_to(130, 552)
        ui.line_to(950, 552)
        ui.set_line_width(2)
        rgba(ui, WHITE, 0.12)
        ui.stroke()
        bubble(ui, 130, 575, "wo bleibt der??", False, 44, clamp(lt / 0.15))
        s = typed(L["words"][:7], wt[:7], lt)
        if s:
            bubble(ui, 950, 700, s, True, 44, 1.0, maxw=640, anchor="r")
        elif lt > 0.2:
            typing_dots(ui, 950, 700, t)
        ui.restore()
    # Suche ab "wenn ihr mich sucht"
    if lt > wt[7]:
        k = eob((lt - wt[7]) / 0.35)
        ui.save()
        ui.translate(540, 1700)
        ui.scale(k, k)
        glass(ui, -400, -70, 800, 140, 70)
        ui.arc(-320, 0, 24, 0, TAU)
        ui.set_line_width(6)
        rgba(ui, WHITE)
        ui.stroke()
        q = typed(L["words"][7:], wt[7:], lt)
        text(ui, q + ("|" if int(t * 4) % 2 else ""), -270, 0, 46, WHITE, 1, align="l")
        ui.restore()
    return cam


def L2(ctx, ui, lt, t, A, i, L, wt):
    cam = kf(lt, [(0, (710, 680, 4.0), 0.1), (0.0, (560, 980, 1.0), 0.75), (wt[5], (600, 1150, 1.18), 1.2)])
    nr = clamp((lt - wt[1]) / max(0.2, wt[4] + 0.3 - wt[1]))
    room(ctx, t, A, i, neon_reveal=nr, neon_tube=True, sign_reveal=1.0)
    if lt > wt[5] - 0.1:
        k = eob((lt - wt[5] + 0.1) / 0.35)
        ui.save()
        ui.translate(540, 1690)
        ui.scale(k, k)
        glass(ui, -420, -110, 840, 220, 50)
        text(ui, "STIMMUNG", -250, -55, 30, WHITE, 0.6)
        v = eio((lt - wt[6]) / max(0.2, wt[8] - wt[6] + 0.15))
        ui.arc(-250, 40, 70, TAU / 2, TAU / 2 + TAU / 2 * v)
        ui.set_line_width(18)
        rgba(ui, mix(RED, GREEN, v))
        ui.stroke()
        ui.arc(-250, 40, 70, TAU / 2 + TAU / 2 * v, TAU)
        rgba(ui, WHITE, 0.15)
        ui.stroke()
        s = typed(L["words"][5:], wt[5:], lt)
        text(ui, s, 110, 0, 58, GREEN if lt > wt[8] else WHITE, 1)
        ui.restore()
    return cam


def L3(ctx, ui, lt, t, A, i, L, wt):
    cam = kf(lt, [(0, (560, 980, 1.0), 0.1), (wt[1], (CAL[0] + 60, CAL[1] + 120, 1.6), 0.5),
                  (wt[2] - 0.05, (CAL[0], CAL[1] + 40, 3.4), 0.45), (wt[5] - 0.05, (ROOM_SIGN[0], ROOM_SIGN[1] + 120, 2.3), 0.28)])
    flip = clamp((lt - wt[4]) / 0.3) if lt > wt[4] else 0
    num = 47 if lt > wt[4] else 46
    sr = clamp((lt - wt[6]) / 0.5)
    room(ctx, t, A, i, cal_num=num, cal_flip=flip if flip < 1 else 0, sign_reveal=sr, sign_on=1.0 if sr >= 1 else 0.6)
    return cam


def L4(ctx, ui, lt, t, A, i, L, wt):
    msgs = [("was machst du grad?", False, 1.0)]
    rep = typed(L["words"], wt, lt)
    msgs.append((rep, True, 1) if rep else ("...", True, 1))
    if lt > L["dur"] - 0.15:
        msgs.append(("(bongzimmer)", True, eio((lt - L["dur"] + 0.15) / 0.2)))
    ctx.save()
    ctx.identity_matrix()
    phone_screen(ctx, t, lt, "Mama", msgs)
    ctx.restore()
    z = 1.0 + 0.04 * lt
    return (540, 960 + 60 * eio(lt / 3), z)


def L5(ctx, ui, lt, t, A, i, L, wt):
    slam = wt[5]
    opn = eio((lt - wt[1]) / 0.6) * 0.8 if lt < slam else 0.8 * (1 - eio((lt - slam) / 0.16))
    fx = kf(lt, [(0, (-120,), 0.1), (0.0, (430,), wt[3]), (wt[3], (540,), max(0.2, slam - wt[3]))])[0]
    fs = 1.0 - 0.35 * eio((lt - wt[3]) / max(0.2, slam - wt[3]))
    fa = 1.0 if lt < slam - 0.1 else 0.0
    plate = lt - wt[6] if lt > wt[6] else 0
    cam = kf(lt, [(0, (540, 1000, 1.0), 0.1), (0, (540, 1050, 1.18), slam), (wt[6] - 0.05, (540, 1020, 1.9), 0.3)])
    hallway(ctx, t, A, i, open_=opn, friend_x=fx, friend_s=fs, friend_a=fa, plate=plate)
    return cam


def L6(ctx, ui, lt, t, A, i, L, wt):
    cam = kf(lt, [(0, (560, 1100, 1.15), 0.1), (0, (540, 1050, 1.0), 1.0), (wt[6] - 0.05, (560, 1160, 1.55), 0.45)])
    gl = lt - wt[6] + 0.1 if lt > wt[6] - 0.1 else 0
    room(ctx, t, A, i, friend=True, gluck=gl)
    if lt > wt[2]:
        k = eob((lt - wt[2]) / 0.35)
        out = eio((lt - wt[6] + 0.2) / 0.3) if lt > wt[6] - 0.2 else 0
        ui.save()
        ui.translate(540, 1700 + out * 500)
        ui.scale(k, k)
        glass(ui, -380, -100, 760, 200, 50)
        v = eio((lt - wt[2]) / max(0.3, wt[4] - wt[2] + 0.2))
        rrect(ui, -330, -50, 260, 100, 20)
        ui.set_line_width(7)
        rgba(ui, WHITE, 0.9)
        ui.stroke()
        rrect(ui, -318, -38, 236 * v, 76, 12)
        rgba(ui, mix(RED, GREEN, v))
        ui.fill()
        text(ui, f"{int(100 * v)} %", 120, -22, 64, WHITE, 1, "Anton")
        text(ui, typed(L["words"][3:5], wt[3:5], lt) or " ", 120, 42, 38, CYAN, 1)
        ui.restore()
    return cam


def L7(ctx, ui, lt, t, A, i, L, wt):
    span = max(0.4, wt[3] - 0.1)
    prog = clamp(lt / span)
    num = 47 + int(52 * eio(prog))
    fl = (lt * 14) % 1.0 if lt < span else 0
    day = 0.5 + 0.5 * math.sin(lt * 14)
    cam = kf(lt, [(0, (CAL[0], CAL[1] + 30, 3.5), 0.1), (0, (CAL[0], CAL[1] + 20, 3.9), span),
                  (wt[3], (ROOM_SIGN[0], ROOM_SIGN[1] + 110, 2.4), 0.28)])
    room(ctx, t, A, i, cal_num=num, cal_flip=fl, day=day if lt < span else 0)
    return cam


def L8(ctx, ui, lt, t, A, i, L, wt):
    cut = wt[7] + 0.55
    if lt < cut:
        msgs = [("kommst du raus?", False, 1.0), ("was machst du grad??", False, 1.0)]
        rep = typed(L["words"], wt, lt)
        msgs.append((rep, True, 1) if rep else ("...", True, 1))
        ctx.save()
        ctx.identity_matrix()
        phone_screen(ctx, t, lt, "Crew", msgs)
        ctx.restore()
        return (540, 960, 1.0 + 0.05 * lt)
    k = lt - cut
    cam = kf(k, [(0, (TARGET[0], TARGET[1], 4.0), 0.1), (0, (1450, 900, 1.0), 1.4)])
    street(ctx, t, A, i, sign_on=clamp(k / 0.5), friends=0, beams=0, window_col=GREEN)
    return cam


SCENES = [L1, L2, L3, L4, L5, L6, L7, L8]
ECHO = {3, 7}


# ------------------------------------------------------------------ Lyrics oben
def phrases(words):
    out, cur = [], []
    for k, w in enumerate(words):
        cur.append(k)
        if w.endswith((",", "?", "'?")) or len(cur) >= 4:
            out.append(cur)
            cur = []
    if cur:
        out.append(cur)
    # kurze Reste an die vorige Phrase haengen
    if len(out) > 1 and len(out[-1]) == 1:
        last = out.pop()
        out[-1] += last
    return out


def draw_caption(ui, L, t):
    words, ts = L["words"], L["t"]
    ph = None
    for P in phrases(words):
        if t >= ts[P[0]] - 0.05:
            ph = P
    if ph is None:
        return
    vis = [k for k in ph if t >= ts[k] - 0.02]
    size = 150
    up = [words[k].upper() for k in ph]
    while True:
        sp = tw(ui, " ", "Anton", size)
        rows, cur, cw = [], [], 0
        for k, w in zip(ph, up):
            ww = tw(ui, w, "Anton", size)
            if cur and cw + sp + ww > W - 120:
                rows.append((cur, cw))
                cur, cw = [], 0
            cur.append((k, w, ww))
            cw += (sp if len(cur) > 1 else 0) + ww
        rows.append((cur, cw))
        if len(rows) <= 2 or size <= 96:
            break
        size -= 8
    lh = size * 1.02
    y0 = 150
    for r, (cur, cw) in enumerate(rows):
        x = (W - cw) / 2
        for (k, w, ww) in cur:
            if k in vis:
                a = t - ts[k]
                pop = 1 + 0.5 * max(0, 1 - a / 0.13) ** 2
                col = ACCENT.get(norm(words[k]), WHITE)
                cx, cy = x + ww / 2, y0 + r * lh + size / 2
                ui.save()
                ui.translate(cx, cy)
                ui.scale(pop, pop)
                setfont(ui, "Anton", size, False)
                ui.move_to(-ww / 2, size * 0.36)
                ui.text_path(w)
                for lw, aa in ((30, 0.12), (18, 0.25)):
                    ui.set_line_width(lw)
                    rgba(ui, col if col != WHITE else PURPLE, aa)
                    ui.stroke_preserve()
                ui.set_line_width(11)
                rgba(ui, (0.03, 0.0, 0.06))
                ui.stroke_preserve()
                rgba(ui, col)
                ui.fill()
                ui.restore()
            x += ww + sp


def echo(ui, t, t0):
    a = t - t0
    if a < 0 or a > 1.3:
        return
    for k in range(4):
        kk = a - k * 0.13
        if kk < 0:
            continue
        al = max(0, 1 - kk / 1.2) * (1 - k * 0.2)
        sz = 120 + 70 * kk + k * 14
        setfont(ui, "Anton", sz, False)
        e = ui.text_extents("(BONGZIMMER)")
        ui.move_to(W / 2 - e.x_advance / 2, 470 + k * 40 + sz * 0.36)
        ui.text_path("(BONGZIMMER)")
        ui.set_line_width(4)
        rgba(ui, GREEN, al)
        if k == 0:
            ui.fill_preserve()
        ui.stroke()


# ------------------------------------------------------------------ Frame
def surf_to_rgba(s):
    a = np.ndarray((H, W, 4), np.uint8, buffer=s.get_data()).copy()
    rgb = a[..., [2, 1, 0]].astype(np.float32)
    al = a[..., 3:4].astype(np.float32)
    rgb = np.where(al > 0, rgb * 255.0 / np.maximum(al, 1), 0)
    return Image.fromarray(np.concatenate([np.clip(rgb, 0, 255), al], 2).astype(np.uint8), "RGBA")


def particles(ctx, t, A, i):
    rs = np.random.default_rng(5)
    p = A["pulse"][i]
    for q in range(60):
        x, y, s, h = rs.random() * W, rs.random() * H, 0.3 + rs.random(), rs.random()
        yy = (y - t * 80 * s) % H
        xx = x + 26 * math.sin(t * s + h * 6)
        col = (PINK, CYAN, PURPLE, YELLOW)[q % 4]
        radial(ctx, xx, yy, 6 + 10 * s + 10 * p * s, col, 0.55)


def make_frame(i, A, LINES, MAIN):
    t = i / FPS
    if t >= MAIN:
        return R3.endcard(t - MAIN, A, i)
    li = 0
    for k, L in enumerate(LINES):
        if t >= L["t"][0] - 0.12:
            li = k
    L = LINES[li]
    ls = L["t"][0] - 0.12
    lt = t - ls
    wt = [x - ls for x in L["t"]]
    L["dur"] = (LINES[li + 1]["t"][0] - 0.12 - ls) if li + 1 < len(LINES) else (MAIN - ls)

    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
    ctx = cairo.Context(s)
    ctx.set_line_join(cairo.LINE_JOIN_ROUND)
    rgba(ctx, C_BG)
    ctx.paint()
    us = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
    ui = cairo.Context(us)
    ui.set_line_join(cairo.LINE_JOIN_ROUND)

    p = A["pulse"][i]
    rg = np.random.default_rng(i)
    shx, shy = (rg.random(2) - 0.5) * 34 * p ** 2
    punch = 0.1 * max(0, 1 - lt / 0.25) ** 2
    # Kamera: Szene liefert Ziel, Shake/Punch/Pump kommen dazu
    ctx.save()
    # Szene zeichnet in Weltkoordinaten; Kamera wird erst nach Rueckgabe bekannt -> zweimal: erst Kamera holen
    probe = cairo.Context(cairo.ImageSurface(cairo.FORMAT_ARGB32, 1, 1))
    cam = SCENES[li](probe, cairo.Context(cairo.ImageSurface(cairo.FORMAT_ARGB32, 1, 1)), lt, t, A, i, L, wt)
    cx, cy, z = cam[:3]
    z *= 1 + 0.03 * p + punch
    rot = 0.012 * math.sin(t * 0.7) + (rg.random() - 0.5) * 0.05 * max(0, 1 - lt / 0.2)
    ctx.translate(W / 2 + shx, H / 2 + shy)
    ctx.rotate(rot)
    ctx.scale(z, z)
    ctx.translate(-cx, -cy)
    SCENES[li](ctx, ui, lt, t, A, i, L, wt)
    ctx.restore()
    particles(ctx, t, A, i)

    img = surf_to_rgba(s)
    dens = 0.2 + 0.8 * (t / MAIN)
    sm = smoke_layer(t, A["high"][i])
    sm.putalpha(sm.split()[3].point(lambda v: int(v * dens * 0.4)))
    img.alpha_composite(sm)
    img = bloom(img, 0.35 + 0.45 * p)

    # Lyrics + HUD
    g = cairo.LinearGradient(0, 0, 0, 560)
    g.add_color_stop_rgba(0, 0.02, 0.0, 0.05, 0.85)
    g.add_color_stop_rgba(1, 0.02, 0.0, 0.05, 0.0)
    ui.set_source(g)
    ui.rectangle(0, 0, W, 560)
    ui.fill()
    draw_caption(ui, L, t)
    if li in ECHO:
        echo(ui, t, L["end"] - 0.05)
    text(ui, "365 BANGERS", 50, 66, 34, WHITE, 0.85, align="l")
    text(ui, "#001", W - 50, 66, 34, GREEN, 0.9, align="r")
    if t < 2.4:
        a_ = min(1, t / 0.3) * (1 if t < 2.0 else (2.4 - t) / 0.4)
        rrect(ui, 190, 1790, 700, 92, 46)
        rgba(ui, (0, 0, 0), 0.6 * a_)
        ui.fill()
        text(ui, "SXTN – BONG ZIMMER", W / 2, 1822, 40, WHITE, a_)
        text(ui, "SONG 1 / 365", W / 2, 1858, 24, GREEN, a_)
    img.alpha_composite(surf_to_rgba(us))

    if lt < 0.1 and li > 0:
        img.alpha_composite(Image.new("RGBA", (W, H), (255, 255, 255, int(150 * (1 - lt / 0.1)))))
    gl = max(0, 1 - lt / 0.16) if li > 0 else 0
    if p > 0.92:
        gl = max(gl, 0.22)
    img = R3.glitch(img, gl)
    arr = np.asarray(img.convert("RGB"), np.float32) * VIG
    return Image.fromarray(arr.astype(np.uint8), "RGB")


def main():
    a = sys.argv[1:]
    audio, folder, out = a[0], a[1], a[2]
    LINES = R3.load_lines(folder)
    MAIN = LINES[-1]["end"] + 1.6
    TOTAL = MAIN + END
    A = R.analyse(audio, START, TOTAL)
    if "--test" in a:
        times = [float(x) for x in a[a.index("--test") + 1].split(",")]
        for k, tt in enumerate(times):
            make_frame(int(tt * FPS), A, LINES, MAIN).save(f"{out}_t{k}.png")
        print("MAIN", round(MAIN, 2), "TOTAL", round(TOTAL, 2))
        return
    cmd = ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
           "-i", "-", "-ss", str(START), "-t", str(TOTAL), "-i", audio,
           "-af", f"afade=t=out:st={TOTAL - 0.8}:d=0.8",
           "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-pix_fmt", "yuv420p",
           "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out]
    pr = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    n = int(TOTAL * FPS)
    for i in range(n):
        pr.stdin.write(make_frame(i, A, LINES, MAIN).tobytes())
        if i % 100 == 0:
            print(i, "/", n, flush=True)
    pr.stdin.close()
    pr.wait()


if __name__ == "__main__":
    main()
