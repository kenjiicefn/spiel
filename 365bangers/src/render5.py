#!/usr/bin/env python3
"""365 BANGERS #002 - Lyric-Video zum 25-s-Sound (Mark Forster). Video OHNE Ton, synchron ab Sekunde 0
(der Nutzer legt den Sound in TikTok darunter). Vektorgrafik mit cairo, Helfer aus render4.

Szenen (je Schluesselwort eine Aktion, Lyrics oben + in der Szene):
 A Kamera-Sucher, Blitz        B Polaroid entwickelt sich     C Chat "Baby"
 D Absturz-Dialoge             E Akku leer                    F Tuer, sie kommt
 G Stadt, alle Lichter an      H Schlafzimmer, Uhr, Schafe    I Traum auf dem Mond
Aufruf: python3 render5.py <songordner> <ausgabe.mp4> [--test t1,t2,...] [--mitton]
"""
import json, math, os, subprocess, sys
import numpy as np
import cairo
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import render as R
import render3 as R3
import render4 as R4
from render import W, H, FPS, bloom, VIG, smoke_layer
from render4 import (rgba, rrect, setfont, tw, text, glow_stroke, neon_text, radial, vgrad, glass, bubble,
                     typing_dots, typed, person, kf, eio, eob, clamp, mix, surf_to_rgba, phone_screen, TAU)

PINK = (1.0, 0.3, 0.62)
HOT = (1.0, 0.18, 0.4)
GOLD = (1.0, 0.82, 0.35)
CYAN = (0.4, 0.88, 1.0)
LILAC = (0.78, 0.6, 1.0)
WHITE = (1, 1, 1)
DARK = (0.04, 0.02, 0.08)
R4.ACCENT = {"flash": GOLD, "erste": PINK, "baby": PINK, "crash": HOT, "kann": HOT, "lichter": GOLD,
             "an": GOLD, "schlafen": CYAN, "traum": LILAC, "zwei": PINK, "nochmal": GOLD, "mal": PINK}

LINES = []


def wt(li, k):
    return LINES[li]["t"][k]


def flash_amt(t, times, dur=0.35):
    a = 0.0
    for x in times:
        if 0 <= t - x < dur:
            a = max(a, 1 - (t - x) / dur)
    return a


def heart(ctx, x, y, s, col, a=1.0, fill=True, w=5):
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(s / 100, s / 100)
    ctx.move_to(0, 35)
    ctx.curve_to(-70, -10, -55, -75, 0, -40)
    ctx.curve_to(55, -75, 70, -10, 0, 35)
    ctx.close_path()
    ctx.restore()
    if fill:
        rgba(ctx, col, a)
        ctx.fill()
    else:
        glow_stroke(ctx, col, w, a)


def couple(ctx, x, y, h, t, a=1.0, hand=True):
    person(ctx, x - h * 0.17, y, h, CYAN, a)
    person(ctx, x + h * 0.17, y, h * 0.93, PINK, a)
    if hand:
        ctx.move_to(x - h * 0.02, y - h * 0.42)
        ctx.line_to(x + h * 0.02, y - h * 0.42)
        glow_stroke(ctx, WHITE, 5, a, False)
    heart(ctx, x, y - h * 1.18 - 12 * math.sin(t * 3), 60 + 6 * math.sin(t * 6), HOT, a)


def night(ctx, c1=(0.03, 0.03, 0.12), c2=(0.2, 0.06, 0.25), stars=70, t=0.0):
    vgrad(ctx, -1500, -1500, 5000, 5000, c1, c2)
    rs = np.random.default_rng(3)
    for _ in range(stars):
        x, y = rs.random() * 2400 - 600, rs.random() * 1500 - 200
        rgba(ctx, WHITE, 0.3 + 0.5 * (0.5 + 0.5 * math.sin(t * 2 + x)))
        ctx.arc(x, y, 2.5, 0, TAU)
        ctx.fill()


# ------------------------------------------------------------------ A: Kamera-Sucher
def scA(ctx, ui, st, t, A, i):
    f0, f1 = wt(0, 0), wt(0, 2)
    night(ctx, t=t)
    vgrad(ctx, -800, 1450, 2700, 900, (0.08, 0.04, 0.12), (0.02, 0.01, 0.05))
    radial(ctx, 760, 900, 420, GOLD, 0.25)
    ctx.move_to(760, 1450)
    ctx.line_to(760, 880)
    ctx.line_to(700, 880)
    glow_stroke(ctx, CYAN, 6, 0.8, False)
    couple(ctx, 540, 1450, 520, t)
    # Sucher-UI
    ui.set_line_width(3)
    rgba(ui, WHITE, 0.35)
    for k in (1, 2):
        ui.move_to(W * k / 3, 560)
        ui.line_to(W * k / 3, 1660)
        ui.move_to(0, 560 + 1100 * k / 3)
        ui.line_to(W, 560 + 1100 * k / 3)
    ui.stroke()
    fs = 1.25 - 0.25 * eio(st / 0.5)
    fx, fy, fw = 540, 1080, 380 * fs
    rgba(ui, GOLD, 0.95)
    ui.set_line_width(5)
    for sx in (-1, 1):
        for sy in (-1, 1):
            ui.move_to(fx + sx * fw / 2, fy + sy * fw / 2 - sy * 40)
            ui.line_to(fx + sx * fw / 2, fy + sy * fw / 2)
            ui.line_to(fx + sx * fw / 2 - sx * 40, fy + sy * fw / 2)
    ui.stroke()
    # Blitz-Taste oben
    on = t >= f0 - 0.05
    rrect(ui, 380, 560, 320, 80, 40)
    rgba(ui, GOLD if on else (0.2, 0.2, 0.25), 0.95)
    ui.fill()
    ui.move_to(420, 575)
    ui.line_to(400, 605)
    ui.line_to(418, 605)
    ui.line_to(405, 628)
    ui.line_to(440, 595)
    ui.line_to(422, 595)
    ui.close_path()
    rgba(ui, DARK if on else WHITE)
    ui.fill()
    text(ui, "BLITZ AN" if on else "BLITZ AUS", 570, 600, 34, DARK if on else WHITE, 1, "Anton")
    # Sprachbefehl-Toast tippt mit
    s = typed(LINES[0]["words"][:3], LINES[0]["t"][:3], t)
    if s:
        rrect(ui, 140, 1690, 800, 80, 40)
        rgba(ui, (0, 0, 0), 0.6)
        ui.fill()
        text(ui, "Sprachbefehl: „" + s + "“", 540, 1730, 34, WHITE, 1)
    # Ausloeser + Modi
    for k, m in enumerate(("VIDEO", "FOTO", "PORTRÄT")):
        text(ui, m, 300 + k * 240, 1800, 30, GOLD if m == "FOTO" else WHITE, 1 if m == "FOTO" else 0.6)
    pr = flash_amt(t, [f0, f1], 0.2)
    ui.arc(540, 1860 + 40, 70 - 10 * pr, 0, TAU)
    rgba(ui, WHITE, 0.95)
    ui.fill()
    # Vorschaubild unten links
    n = (t >= f0) + (t >= f1)
    if n:
        k = eob((t - (f1 if n == 2 else f0)) / 0.3)
        ui.save()
        ui.translate(150, 1880)
        ui.scale(k, k)
        rrect(ui, -55, -55, 110, 110, 16)
        rgba(ui, PINK)
        ui.fill()
        heart(ui, 0, -2, 50, WHITE)
        text(ui, str(n), 45, -45, 30, GOLD, 1, "Anton")
        ui.restore()
    return (540, 1080, 1.0 + 0.12 * eio(st / 2.7))


# ------------------------------------------------------------------ B: Polaroid
def polaroid(ctx, dev, t, cap, stamp):
    w, h = 560, 680
    ctx.save()
    rrect(ctx, -w / 2 + 10, -h / 2 + 22, w, h, 10)
    rgba(ctx, (0, 0, 0), 0.45)
    ctx.fill()
    rrect(ctx, -w / 2, -h / 2, w, h, 10)
    rgba(ctx, (0.97, 0.96, 0.93))
    ctx.fill()
    ix, iy, iw, ih = -w / 2 + 34, -h / 2 + 34, w - 68, w - 68
    ctx.rectangle(ix, iy, iw, ih)
    ctx.save()
    ctx.clip()
    vgrad(ctx, ix, iy, iw, ih, mix((0.1, 0.1, 0.12), (0.12, 0.08, 0.35), dev), mix((0.1, 0.1, 0.12), (0.95, 0.4, 0.55), dev))
    if dev > 0.05:
        ctx.save()
        ctx.translate(0, iy + ih)
        ctx.scale(0.42, 0.42)
        couple(ctx, 0, -40, 700, t, dev, hand=True)
        ctx.restore()
    rgba(ctx, (0.08, 0.08, 0.1), 1 - dev)
    ctx.paint()
    ctx.restore()
    if cap:
        setfont(ctx, "Pacifico", 50, False)
        e = ctx.text_extents(cap)
        sz = 50 * min(1, (w - 70) / max(1, e.x_advance))
        text(ctx, cap, 0, h / 2 - 82, sz, (0.15, 0.1, 0.3), 1, "Pacifico", bold=False)
    if stamp > 0:
        k = eob(stamp / 0.25)
        ctx.save()
        ctx.translate(w / 2 - 70, -h / 2 + 60)
        ctx.rotate(0.3)
        ctx.scale(k * (1 + 0.6 * max(0, 1 - stamp / 0.12)), k * (1 + 0.6 * max(0, 1 - stamp / 0.12)))
        heart(ctx, 0, 0, 170, HOT)
        text(ctx, "#1", 0, -4, 60, WHITE, 1, "Anton")
        ctx.restore()
    ctx.restore()


def scB(ctx, ui, st, t, A, i):
    vgrad(ctx, -800, -800, 2700, 3600, (0.16, 0.06, 0.2), (0.05, 0.02, 0.09))
    # Lichterkette
    for k in range(14):
        x = -100 + k * 100
        y = 620 + 60 * math.sin(k * 0.7)
        radial(ctx, x, y, 60, (GOLD, PINK, CYAN)[k % 3], 0.5 + 0.3 * math.sin(t * 4 + k))
        ctx.arc(x, y, 11, 0, TAU)
        rgba(ctx, WHITE)
        ctx.fill()
    out = eio(st / 0.5)
    dev = eio((st - 0.3) / 1.4)
    cap = typed(LINES[0]["words"][3:], LINES[0]["t"][3:], t, lower=True)
    stamp = t - wt(0, 6) if t > wt(0, 6) else 0
    ctx.save()
    ctx.translate(540, 2100 - 1000 * out)
    ctx.rotate(-0.12 + 0.08 * out)
    polaroid(ctx, dev, t, cap, stamp)
    ctx.restore()
    z = kf(st, [(0, (540, 1100, 1.0), 0.1), (wt(0, 5) - 2.75, (560, 1300, 1.35), 0.6)])
    return z


# ------------------------------------------------------------------ C: Chat Baby
def scC(ctx, ui, st, t, A, i):
    msgs = [("baby", False, eio((t - wt(1, 0)) / 0.08)), ("baby", False, eio((t - wt(1, 1)) / 0.08))]
    ctx.save()
    ctx.identity_matrix()
    phone_screen(ctx, t, st, "Baby", msgs)
    ctx.restore()
    for k in range(6):
        ph = (t * 0.8 + k / 6) % 1.0
        heart(ctx, 200 + k * 140, 1900 - ph * 1500, 40 + 30 * ph, PINK, 0.7 * (1 - ph))
    return (540, 1000, 1.02 + 0.06 * st)


# ------------------------------------------------------------------ D: Absturz
def scD(ctx, ui, st, t, A, i):
    vgrad(ctx, -600, -600, 2300, 3200, (0.2, 0.02, 0.08), (0.04, 0.0, 0.03))
    for y in range(0, H, 8):
        ctx.rectangle(-200, y, W + 400, 2)
        rgba(ctx, WHITE, 0.03)
        ctx.fill()
    keys = [wt(1, k) for k in range(2, 8)]
    counts = ["1", "2", "5", "12", "48", "99+"]
    n = sum(1 for x in keys if t >= x - 0.02)
    # Zaehler
    if n:
        glass(ctx, 190, 1640, 700, 150, 40)
        text(ctx, "ABSTÜRZE HEUTE", 540, 1680, 34, WHITE, 0.7, "Anton")
        k = eob((t - keys[n - 1]) / 0.15)
        text(ctx, counts[n - 1], 540, 1740, 60 * (0.7 + 0.3 * k), HOT, 1, "Anton")
    cap = typed(LINES[1]["words"][2:8], LINES[1]["t"][2:8], t)
    for d in range(n):
        k = eob((t - keys[d]) / 0.18)
        ctx.save()
        ctx.translate(540 + (d - 2.5) * 34, 960 + d * 70)
        ctx.rotate((d % 2 - 0.5) * 0.06)
        ctx.scale(k, k)
        glass(ctx, -380, -200, 760, 400, 44, 0.97)
        ctx.arc(-290, -110, 42, 0, TAU)
        rgba(ctx, HOT)
        ctx.fill()
        text(ctx, "!", -290, -112, 60, WHITE, 1, "Anton")
        text(ctx, "Herz.app reagiert nicht", -225, -125, 40, WHITE, 1, align="l")
        if d == n - 1:
            text(ctx, "„" + cap + "“", 0, -10, 38, PINK, 1)
        else:
            text(ctx, "Absturz Nr. " + counts[d], 0, -10, 36, WHITE, 0.6)
        for b, (lab, col) in enumerate((("Warten", (0.3, 0.3, 0.4)), ("Nochmal", HOT))):
            rrect(ctx, -330 + b * 340, 90, 320, 80, 40)
            rgba(ctx, col)
            ctx.fill()
            text(ctx, lab, -170 + b * 340, 130, 38, WHITE)
        ctx.restore()
    return (540, 1150, 1.0 + 0.05 * n)


# ------------------------------------------------------------------ E: Akku
def scE(ctx, ui, st, t, A, i):
    vgrad(ctx, -600, -600, 2300, 3200, (0.06, 0.03, 0.12), (0.02, 0.01, 0.05))
    a0, a1 = wt(1, 8), wt(1, 13)
    v = 0.38 - 0.37 * eio((t - a0) / max(0.3, a1 - a0 + 0.2))
    col = mix(HOT, (0.4, 1.0, 0.55), clamp((v - 0.05) / 0.3))
    dim = eio((t - a1 - 0.25) / 0.3)
    bx, by, bw, bh = 190, 820, 640, 330
    rrect(ctx, bx, by, bw, bh, 56)
    glow_stroke(ctx, WHITE, 14, 1 - 0.5 * dim, False)
    rrect(ctx, bx + bw + 10, by + bh / 2 - 60, 40, 120, 14)
    rgba(ctx, WHITE, 1 - 0.5 * dim)
    ctx.fill()
    blink = 1.0 if v > 0.1 else (0.4 + 0.6 * (math.sin(t * 18) > 0))
    rrect(ctx, bx + 26, by + 26, max(30, (bw - 52) * v), bh - 52, 34)
    rgba(ctx, col, blink)
    ctx.fill()
    heart(ctx, bx + bw / 2, by + bh / 2 + 6, 150, WHITE, 0.25)
    text(ctx, f"{max(1, int(round(v * 100)))} %", 540, 1290, 120, col, 1, "Anton")
    cap = typed(LINES[1]["words"][8:], LINES[1]["t"][8:], t)
    if cap:
        text(ctx, cap, 540, 1430, 46, WHITE, 0.85)
    if t > wt(1, 11) - 0.05:
        k = eob((t - wt(1, 11) + 0.05) / 0.25)
        ctx.save()
        ctx.translate(540, 1640)
        ctx.scale(k, k)
        glass(ctx, -400, -95, 800, 190, 44)
        text(ctx, "Akku fast leer", 0, -35, 48, HOT, 1)
        text(ctx, "Herz im Energiesparmodus", 0, 32, 34, WHITE, 0.7)
        ctx.restore()
    rgba(ctx, (0, 0, 0), 0.6 * dim)
    ctx.paint()
    return (540, 1150, 1.0 + 0.06 * eio(st / 2))


# ------------------------------------------------------------------ F: Tuer
def scF(ctx, ui, st, t, A, i):
    vgrad(ctx, -800, -800, 2700, 3600, (0.05, 0.03, 0.1), (0.12, 0.05, 0.18))
    cx, top, dw, dh = 540, 760, 460, 820
    o = eio((t - wt(2, 1)) / 0.5) * 0.85
    if o > 0.01:
        radial(ctx, cx, top + dh * 0.55, 760, PINK, 0.45 * o)
        ctx.rectangle(cx - dw / 2, top, dw, dh)
        rgba(ctx, mix(PINK, WHITE, 0.55))
        ctx.fill()
    if t > wt(2, 2) - 0.1:
        k = eio((t - wt(2, 2) + 0.1) / 0.5)
        person(ctx, cx, top + dh, 600 * (0.85 + 0.15 * k), PINK, k)
    ctx.rectangle(cx - dw / 2 - 28, top - 28, dw + 56, dh + 28)
    glow_stroke(ctx, (0.92, 0.9, 0.96), 10, 1, False)
    w = dw * math.cos(o * 1.25)
    ctx.move_to(cx - dw / 2, top)
    ctx.line_to(cx - dw / 2 + w, top + 50 * o)
    ctx.line_to(cx - dw / 2 + w, top + dh - 50 * o)
    ctx.line_to(cx - dw / 2, top + dh)
    ctx.close_path()
    rgba(ctx, (0.3, 0.14, 0.4))
    ctx.fill_preserve()
    glow_stroke(ctx, PINK, 3, 0.9, False)
    words = LINES[2]["words"][1:5]
    ts = LINES[2]["t"][1:5]
    s = typed(words, ts, t)
    neon_text(ctx, "seit du da bist", cx, top - 120, 84, PINK, reveal=clamp((t - ts[0]) / (ts[-1] + 0.35 - ts[0])), on=1.0)
    vgrad(ctx, -800, top + dh, 2700, 900, (0.08, 0.04, 0.12), (0.02, 0.01, 0.05))
    return kf(st, [(0, (540, 1100, 1.0), 0.1), (0, (540, 1080, 1.15), 1.4)])


# ------------------------------------------------------------------ G: Stadt
_rs = np.random.default_rng(21)
CITY = []
x = -700
while x < 1900:
    bw = int(_rs.integers(90, 190))
    bh = int(_rs.integers(260, 900))
    CITY.append((x, bw, bh))
    x += bw + int(_rs.integers(4, 18))


def scG(ctx, ui, st, t, A, i):
    night(ctx, (0.02, 0.02, 0.1), (0.18, 0.05, 0.26), 110, t)
    l0, l1 = wt(2, 6), wt(2, 8)
    base = 1520
    for (bx, bw, bh) in CITY:
        ctx.rectangle(bx, base - bh, bw, bh)
        rgba(ctx, (0.06, 0.04, 0.13))
        ctx.fill()
        for wy in range(base - bh + 24, base - 30, 46):
            for wx in range(bx + 14, bx + bw - 30, 34):
                d = math.hypot(wx + 10 - 540, wy - 1100) / 1300
                on_t = l0 + (l1 - l0 + 0.1) * d
                lit = t >= on_t
                if lit:
                    k = clamp((t - on_t) / 0.15)
                    col = (GOLD, (1.0, 0.65, 0.45), PINK, CYAN)[(wx * 3 + wy) % 4]
                    rgba(ctx, col, 0.4 + 0.6 * k)
                else:
                    rgba(ctx, (0.14, 0.14, 0.25), 1)
                ctx.rectangle(wx, wy, 18, 24)
                ctx.fill()
    # Leuchtreklame
    neon_text(ctx, "ALLE LICHTER AN", 540, 760, 96, GOLD, reveal=clamp((t - l0) / (l1 + 0.3 - l0)), on=1.0 if t >= l0 else 0,
              name="Anton")
    # Feuerwerk-Herzen in der Pause
    for k in range(6):
        t0 = 13.55 + k * 0.32
        a = t - t0
        if 0 < a < 1.2:
            cx, cy = 180 + (k * 263) % 760, 360 + (k * 137) % 300
            for q in range(14):
                ang = q / 14 * TAU
                r = 40 + 220 * eio(a / 0.8)
                rgba(ctx, (PINK, GOLD, CYAN)[k % 3], 1 - a / 1.2)
                ctx.arc(cx + math.cos(ang) * r, cy + math.sin(ang) * r + a * 60, 7, 0, TAU)
                ctx.fill()
            heart(ctx, cx, cy + a * 40, 90 * eob(a / 0.3), (PINK, GOLD, CYAN)[k % 3], 1 - a / 1.2)
    # Dach im Vordergrund mit Paar
    vgrad(ctx, -800, base, 2700, 900, (0.05, 0.03, 0.09), (0.02, 0.01, 0.04))
    ctx.move_to(-800, base)
    ctx.line_to(2000, base)
    glow_stroke(ctx, PINK, 3, 0.7)
    couple(ctx, 760, base + 260, 360, t)
    # Smart-Home-Karte
    if t > l0 - 0.2:
        k = eob((t - l0 + 0.2) / 0.3)
        out = eio((t - 14.0) / 0.4)
        ui.save()
        ui.translate(540, 1700 + 600 * out)
        ui.scale(k, k)
        glass(ui, -400, -95, 800, 190, 44)
        text(ui, "Zuhause · Alle Lichter", -340, -30, 40, WHITE, 1, align="l")
        text(ui, "38 Lampen", -340, 30, 32, WHITE, 0.6, align="l", bold=False)
        onk = eio((t - l1) / 0.2)
        rrect(ui, 170, -45, 180, 90, 45)
        rgba(ui, mix((0.35, 0.35, 0.45), GOLD, onk))
        ui.fill()
        ui.arc(215 + 90 * onk, 0, 36, 0, TAU)
        rgba(ui, WHITE)
        ui.fill()
        ui.restore()
    return kf(st, [(0, (540, 1180, 1.25), 0.1), (0, (540, 1120, 1.0), 1.0), (13.4 - 12.0, (620, 1000, 1.08), 2.0)])


# ------------------------------------------------------------------ H: Schlafzimmer
def scH(ctx, ui, st, t, A, i):
    vgrad(ctx, -800, -800, 2700, 3600, (0.04, 0.04, 0.14), (0.1, 0.05, 0.2))
    # Fenster mit Mond
    vgrad(ctx, 600, 520, 340, 420, (0.02, 0.03, 0.12), (0.1, 0.06, 0.25))
    ctx.arc(820, 620, 46, 0, TAU)
    rgba(ctx, (0.98, 0.96, 0.88))
    ctx.fill()
    rrect(ctx, 600, 520, 340, 420, 10)
    glow_stroke(ctx, LILAC, 8, 0.8, False)
    radial(ctx, 780, 1100, 500, (0.5, 0.6, 1.0), 0.12)
    # Bett
    bx, by = 60, 1250
    rrect(ctx, bx, by, 820, 260, 30)
    rgba(ctx, (0.25, 0.14, 0.4))
    ctx.fill_preserve()
    glow_stroke(ctx, LILAC, 3, 0.8, False)
    rrect(ctx, bx + 30, by - 40, 220, 110, 40)
    rgba(ctx, (0.9, 0.88, 0.96))
    ctx.fill()
    # Kopf mit offenen Augen
    hx, hy = bx + 150, by - 40
    ctx.arc(hx, hy, 66, 0, TAU)
    rgba(ctx, DARK)
    ctx.fill_preserve()
    glow_stroke(ctx, CYAN, 4, 1)
    blink = (t * 1.3) % 1.0 < 0.06
    for ex in (-22, 18):
        if blink:
            ctx.move_to(hx + ex - 10, hy - 8)
            ctx.line_to(hx + ex + 10, hy - 8)
            glow_stroke(ctx, WHITE, 4, 1, False)
        else:
            ctx.arc(hx + ex, hy - 8, 12, 0, TAU)
            rgba(ctx, WHITE)
            ctx.fill()
            ctx.arc(hx + ex + 3, hy - 6, 5, 0, TAU)
            rgba(ctx, DARK)
            ctx.fill()
    # Decke
    ctx.move_to(bx + 200, by + 10)
    ctx.curve_to(bx + 400, by - 70, bx + 650, by - 40, bx + 820, by + 20)
    ctx.line_to(bx + 820, by + 200)
    ctx.line_to(bx + 200, by + 200)
    ctx.close_path()
    rgba(ctx, (0.45, 0.25, 0.7))
    ctx.fill_preserve()
    glow_stroke(ctx, PINK, 3, 0.7, False)
    # Nachttisch + Uhr
    rrect(ctx, 900, 1250, 170, 260, 16)
    rgba(ctx, (0.16, 0.09, 0.25))
    ctx.fill()
    ks = [wt(3, k) for k in range(8)]
    times = ["00:47", "01:12", "01:58", "02:21", "02:49", "03:13", "03:47", "04:44"]
    n = sum(1 for x in ks if t >= x - 0.02)
    clock = times[max(0, n - 1)] if n else "00:31"
    if t > 18.9:
        clock = "05:%02d" % min(59, int((t - 18.9) * 20))
    rrect(ctx, 880, 1140, 210, 110, 18)
    rgba(ctx, (0.02, 0.02, 0.04))
    ctx.fill()
    pk = eob((t - ks[n - 1]) / 0.12) if n else 1
    text(ctx, clock, 985, 1195, 64 * (0.85 + 0.15 * pk), HOT, 1, "Anton")
    radial(ctx, 985, 1195, 170, HOT, 0.18)
    # Handy auf dem Nachttisch
    rrect(ctx, 930, 1060, 110, 60, 10)
    rgba(ctx, CYAN, 0.9)
    ctx.fill()
    radial(ctx, 985, 1090, 160, CYAN, 0.22)
    # Schlaf-App
    if 15.45 + 0.1 < t < 19.0:
        k = eob((t - 15.55) / 0.3)
        ui.save()
        ui.translate(540, 1700)
        ui.scale(k, k)
        glass(ui, -440, -110, 880, 220, 46)
        text(ui, "Schlaf heute: 0 Std 0 Min", -390, -45, 42, CYAN, 1, align="l")
        s = typed(LINES[3]["words"], LINES[3]["t"], t)
        text(ui, "Grund: „" + s + "“" if s else "Grund: ...", -390, 30, 34, WHITE, 0.8, align="l")
        ui.restore()
    # Gedankenblase mit Schafen in der Pause
    if t > 18.75:
        k = eob((t - 18.75) / 0.4)
        ctx.save()
        ctx.translate(520, 860)
        ctx.scale(k, k)
        for (cx, cy, r) in ((-330, 300, 22), (-290, 240, 34)):
            ctx.arc(cx, cy, r, 0, TAU)
            rgba(ctx, (0.95, 0.94, 1.0))
            ctx.fill()
        rrect(ctx, -300, -230, 600, 420, 200)
        rgba(ctx, (0.62, 0.55, 0.92))
        ctx.fill()
        ctx.rectangle(-300, -230, 600, 420)
        ctx.clip()
        ctx.move_to(-300, 110)
        ctx.line_to(300, 110)
        ctx.set_line_width(6)
        rgba(ctx, (0.4, 0.7, 0.4))
        ctx.stroke()
        for fx in (-20, 20):
            ctx.rectangle(fx - 6, 30, 12, 80)
            rgba(ctx, (0.55, 0.35, 0.2))
            ctx.fill()
        ctx.rectangle(-40, 50, 80, 12)
        ctx.fill()
        for q in range(3):
            ph = ((t - 18.75) * 0.9 + q / 3) % 1.0
            sx = -260 + ph * 520
            sy = 70 - 150 * math.sin(ph * math.pi)
            for (ox, oy, r) in ((0, 0, 30), (-22, 6, 24), (22, 6, 24), (0, -14, 24)):
                ctx.arc(sx + ox, sy + oy, r, 0, TAU)
                rgba(ctx, WHITE)
                ctx.fill_preserve()
                ctx.set_line_width(3)
                rgba(ctx, (0.3, 0.25, 0.45))
                ctx.stroke()
            ctx.arc(sx + 34, sy - 6, 14, 0, TAU)
            rgba(ctx, (0.2, 0.2, 0.25))
            ctx.fill()
        nn = 214 + int((t - 18.75) * 2.7)
        text(ctx, f"Schaf Nr. {nn}", 0, -160, 44, WHITE, 1, "Anton")
        ctx.restore()
    return kf(st, [(0, (540, 1150, 1.0), 0.1), (wt(3, 6) - 15.45 - 0.05, (920, 1200, 1.9), 0.35),
                   (18.75 - 15.45, (540, 900, 1.12), 0.5)])


# ------------------------------------------------------------------ I: Traum
def scI(ctx, ui, st, t, A, i):
    vgrad(ctx, -800, -800, 2700, 3600, (0.1, 0.06, 0.3), (0.95, 0.55, 0.75))
    rs = np.random.default_rng(8)
    for _ in range(90):
        x, y = rs.random() * 1600 - 260, rs.random() * 1400
        rgba(ctx, WHITE, 0.4 + 0.5 * (0.5 + 0.5 * math.sin(t * 3 + x)))
        ctx.arc(x, y, 3, 0, TAU)
        ctx.fill()
    # Sternschnuppe
    a = (t * 0.6) % 1.0
    ctx.move_to(-100 + a * 1400, 200 + a * 300)
    ctx.line_to(-300 + a * 1400, 150 + a * 300)
    glow_stroke(ctx, WHITE, 4, 1 - a)
    # Mond
    ctx.save()
    ctx.translate(540, 1230)
    radial(ctx, 0, 0, 560, GOLD, 0.25)
    ctx.push_group()
    ctx.arc(0, 0, 330, 0, TAU)
    rgba(ctx, (1.0, 0.93, 0.7))
    ctx.fill()
    ctx.set_operator(cairo.OPERATOR_CLEAR)
    ctx.arc(150, -90, 300, 0, TAU)
    ctx.fill()
    ctx.set_operator(cairo.OPERATOR_OVER)
    ctx.pop_group_to_source()
    ctx.paint()
    ctx.restore()
    couple(ctx, 300, 1180, 300, t)
    # Wolken
    for k in range(6):
        cx = (k * 260 + t * 30) % 1500 - 200
        cy = 1600 + (k % 3) * 120
        for (ox, oy, r) in ((0, 0, 110), (100, 20, 90), (-100, 25, 85), (40, -50, 80)):
            radial(ctx, cx + ox, cy + oy, r * 1.6, WHITE, 0.55)
    # Neon "uns zwei" und Traum-Wort
    u0, u1 = wt(4, 2), wt(4, 3)
    neon_text(ctx, "uns zwei", 650, 620, 110, PINK, reveal=clamp((t - u0) / (u1 + 0.3 - u0)), on=1.0 if t >= u0 else 0)
    tr = wt(4, 6)
    if t > tr - 0.05:
        k = eio((t - tr + 0.05) / 0.5)
        neon_text(ctx, "Traum", 540, 860, 170 * (0.8 + 0.2 * k), LILAC, reveal=k, on=1.0, tube=False)
    s = typed(LINES[4]["words"][4:], LINES[4]["t"][4:], t)
    if s:
        rrect(ui, 240, 1700, 600, 100, 50)
        rgba(ui, WHITE, 0.85)
        ui.fill()
        text(ui, s, 540, 1750, 46, (0.35, 0.2, 0.55), 1, "Pacifico", bold=False)
    return kf(st, [(0, (540, 700, 1.15), 0.1), (0, (540, 1050, 1.0), 1.2), (tr - 20.75, (560, 950, 1.12), 0.6)])


SCENES = [(0.0, 2.72, scA), (2.72, 5.12, scB), (5.12, 5.78, scC), (5.78, 8.36, scD), (8.36, 10.62, scE),
          (10.62, 12.0, scF), (12.0, 15.45, scG), (15.45, 20.75, scH), (20.75, 23.55, scI)]
MAIN = 23.55


def make_frame(i, A):
    t = i / FPS
    if t >= MAIN:
        img = R3.endcard(t - MAIN, A, i)
        return img
    for (a, b, fn) in SCENES:
        if a <= t < b:
            break
    st = t - a
    li = 0
    for k, L in enumerate(LINES):
        if t >= L["t"][0] - 0.12:
            li = k
    L = LINES[li]

    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
    ctx = cairo.Context(s)
    ctx.set_line_join(cairo.LINE_JOIN_ROUND)
    rgba(ctx, DARK)
    ctx.paint()
    us = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
    ui = cairo.Context(us)
    ui.set_line_join(cairo.LINE_JOIN_ROUND)
    p = A["pulse"][i]
    rg = np.random.default_rng(i)
    shake = 34 * p ** 2 + (26 if fn is scD and any(0 <= t - wt(1, k) < 0.15 for k in range(2, 8)) else 0)
    shx, shy = (rg.random(2) - 0.5) * shake
    punch = 0.1 * max(0, 1 - st / 0.25) ** 2
    probe = cairo.Context(cairo.ImageSurface(cairo.FORMAT_ARGB32, 1, 1))
    cam = fn(probe, cairo.Context(cairo.ImageSurface(cairo.FORMAT_ARGB32, 1, 1)), st, t, A, i)
    cx, cy, z = cam[:3]
    z *= 1 + 0.025 * p + punch
    rot = 0.01 * math.sin(t * 0.7) + (rg.random() - 0.5) * 0.05 * max(0, 1 - st / 0.2)
    ctx.save()
    ctx.translate(W / 2 + shx, H / 2 + shy)
    ctx.rotate(rot)
    ctx.scale(z, z)
    ctx.translate(-cx, -cy)
    fn(ctx, ui, st, t, A, i)
    ctx.restore()
    R4.particles(ctx, t, A, i)
    img = surf_to_rgba(s)
    img = bloom(img, 0.35 + 0.45 * p)
    fl = flash_amt(t, [wt(0, 0), wt(0, 2)], 0.4)
    if st < 0.1 and a > 0:
        fl = max(fl, 0.6 * (1 - st / 0.1))
    if fl > 0:
        img.alpha_composite(Image.new("RGBA", (W, H), (255, 255, 255, int(235 * fl))))

    g = cairo.LinearGradient(0, 0, 0, 540)
    g.add_color_stop_rgba(0, 0.02, 0.0, 0.05, 0.85)
    g.add_color_stop_rgba(1, 0.02, 0.0, 0.05, 0.0)
    ui.set_source(g)
    ui.rectangle(0, 0, W, 540)
    ui.fill()
    R4.draw_caption(ui, L, t)
    text(ui, "365 BANGERS", 50, 66, 34, WHITE, 0.85, align="l")
    text(ui, "#002", W - 50, 66, 34, PINK, 0.95, align="r")
    img.alpha_composite(surf_to_rgba(us))

    # Blitz auf "Flash" / "nochmal", weisser Schlag bei Szenenwechsel
    gl = max(0, 1 - st / 0.15) if a > 0 else 0
    if fn is scD:
        gl = max(gl, 0.9 * max([max(0, 1 - (t - wt(1, k)) / 0.2) if t >= wt(1, k) else 0 for k in range(2, 8)]))
    if p > 0.92:
        gl = max(gl, 0.2)
    img = R3.glitch(img, gl)
    arr = np.asarray(img.convert("RGB"), np.float32) * VIG
    return Image.fromarray(arr.astype(np.uint8), "RGB")


def main():
    global LINES
    a = sys.argv[1:]
    folder, out = a[0], a[1]
    audio = os.path.join(folder, "song.mp3")
    LINES = json.load(open(os.path.join(folder, "timing.json")))
    dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", audio],
                               capture_output=True, text=True).stdout)
    A = R.analyse(audio, 0.0, dur)
    if "--test" in a:
        times = [float(x) for x in a[a.index("--test") + 1].split(",")]
        for k, tt in enumerate(times):
            make_frame(int(tt * FPS), A).save(f"{out}_t{k}.png")
        print("dauer", dur)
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
        chk = out.replace(".mp4", "-mit-ton-pruefung.mp4")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", out, "-i", audio, "-map", "0:v", "-map", "1:a", "-c:v", "copy",
                        "-c:a", "aac", "-b:a", "192k", "-shortest", chk], check=True)


if __name__ == "__main__":
    main()
