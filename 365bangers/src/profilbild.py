#!/usr/bin/env python3
"""365 BANGERS - Profilbild per Code (1080x1080, wirkt auch im runden Zuschnitt).

Aufruf: python3 profilbild.py <ausgabeordner>
Erzeugt drei Varianten (A, B, C) plus eine Vorschau mit rundem Zuschnitt.
"""
import math, os, sys
import cairo
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

S = 1080
TAU = math.tau
GREEN = (0.45, 1.0, 0.6)
PINK = (1.0, 0.28, 0.68)
PURPLE = (0.75, 0.45, 1.0)
CYAN = (0.35, 0.86, 1.0)
YELLOW = (1.0, 0.83, 0.3)
WHITE = (1, 1, 1)
DARK = (0.03, 0.0, 0.06)


def rgba(c, col, a=1.0):
    c.set_source_rgba(col[0], col[1], col[2], a)


def bg(c, c1=(0.16, 0.05, 0.28), c2=(0.03, 0.01, 0.08)):
    g = cairo.RadialGradient(S / 2, S * 0.42, 0, S / 2, S / 2, S * 0.75)
    g.add_color_stop_rgb(0, *c1)
    g.add_color_stop_rgb(1, *c2)
    c.set_source(g)
    c.paint()


def radial(c, x, y, r, col, a):
    g = cairo.RadialGradient(x, y, 0, x, y, r)
    g.add_color_stop_rgba(0, col[0], col[1], col[2], a)
    g.add_color_stop_rgba(1, col[0], col[1], col[2], 0)
    c.set_source(g)
    c.arc(x, y, r, 0, TAU)
    c.fill()


def word(c, s, cx, cy, size, col, stroke=12, glow=True, font="Anton", width=None):
    c.select_font_face(font, cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_NORMAL)
    c.set_font_size(size)
    e = c.text_extents(s)
    if width and e.x_advance > width:
        size *= width / e.x_advance
        c.set_font_size(size)
        e = c.text_extents(s)
    c.move_to(cx - e.x_advance / 2, cy - (e.y_bearing + e.height / 2))
    c.text_path(s)
    if glow:
        for lw, a in ((size * 0.28, 0.08), (size * 0.16, 0.16), (size * 0.08, 0.3)):
            c.set_line_width(lw)
            rgba(c, col, a)
            c.stroke_preserve()
    if stroke:
        c.set_line_width(stroke)
        rgba(c, DARK)
        c.stroke_preserve()
    rgba(c, col)
    c.fill()
    return size


def ring(c, r, col, w=10, a=1.0, dash=None, glow=True):
    c.arc(S / 2, S / 2, r, 0, TAU)
    if dash:
        c.set_dash(dash)
    if glow:
        for lw, aa in ((w * 5, 0.07), (w * 2.6, 0.16)):
            c.set_line_width(lw)
            rgba(c, col, aa * a)
            c.stroke_preserve()
    c.set_line_width(w)
    rgba(c, col, a)
    c.stroke()
    c.set_dash([])


def eq_bars(c, cy, n=17, h=110, col=CYAN, span=640):
    """Equalizer-Saeulen, symmetrisch wie ein Beat."""
    bw = span / n
    for k in range(n):
        x = S / 2 - span / 2 + k * bw
        d = abs(k - n // 2) / (n // 2)
        hh = h * (0.25 + 0.75 * (1 - d) ** 1.3) * (0.75 + 0.25 * math.sin(k * 2.1) ** 2)
        c.rectangle(x + 5, cy - hh, bw - 10, hh * 2)
        rgba(c, col, 0.95)
        c.fill()


def variant_a(c):
    """365 gross in Gruen, BANGERS darunter, Neon-Ring."""
    bg(c)
    radial(c, S / 2, S * 0.45, 520, PURPLE, 0.25)
    ring(c, 470, PINK, 10)
    ring(c, 430, PURPLE, 4, 0.6, dash=[18, 14], glow=False)
    word(c, "365", S / 2, S * 0.43, 430, GREEN, 16)
    word(c, "BANGERS", S / 2, S * 0.69, 170, WHITE, 12, width=640)


def variant_b(c):
    """Vinyl-Platte, 365 als Label in der Mitte."""
    bg(c, (0.2, 0.04, 0.3), (0.04, 0.01, 0.08))
    # Platte
    c.arc(S / 2, S / 2, 450, 0, TAU)
    rgba(c, (0.05, 0.03, 0.08))
    c.fill()
    for r in range(180, 445, 14):
        c.arc(S / 2, S / 2, r, 0, TAU)
        c.set_line_width(2)
        rgba(c, WHITE, 0.07)
        c.stroke()
    # Glanz
    c.save()
    c.arc(S / 2, S / 2, 450, 0, TAU)
    c.clip()
    g = cairo.LinearGradient(S * 0.2, S * 0.1, S * 0.8, S * 0.9)
    g.add_color_stop_rgba(0, 1, 1, 1, 0.0)
    g.add_color_stop_rgba(0.45, 1, 1, 1, 0.12)
    g.add_color_stop_rgba(0.55, 1, 1, 1, 0.0)
    c.set_source(g)
    c.paint()
    c.restore()
    ring(c, 452, GREEN, 8)
    # Label
    c.arc(S / 2, S / 2, 250, 0, TAU)
    g = cairo.LinearGradient(0, S / 2 - 250, 0, S / 2 + 250)
    g.add_color_stop_rgb(0, 1.0, 0.36, 0.72)
    g.add_color_stop_rgb(1, 0.6, 0.2, 0.95)
    c.set_source(g)
    c.fill()
    word(c, "365", S / 2, S / 2 - 40, 230, WHITE, 10, glow=False)
    word(c, "BANGERS", S / 2, S / 2 + 115, 92, DARK, 0, glow=False, width=360)
    c.arc(S / 2, S / 2 + 190, 14, 0, TAU)
    rgba(c, DARK)
    c.fill()


def variant_c(c):
    """Kalender-Blatt mit 365 (1 Song pro Tag) und Equalizer."""
    bg(c, (0.12, 0.05, 0.24), (0.03, 0.01, 0.07))
    radial(c, S / 2, S / 2, 560, GREEN, 0.14)
    x, y, w, h = S / 2 - 300, S / 2 - 320, 600, 640
    # Schatten
    c.new_sub_path()
    c.rectangle(x + 14, y + 24, w, h)
    rgba(c, (0, 0, 0), 0.45)
    c.fill()
    def rr(x, y, w, h, r):
        c.new_sub_path()
        c.arc(x + w - r, y + r, r, -TAU / 4, 0)
        c.arc(x + w - r, y + h - r, r, 0, TAU / 4)
        c.arc(x + r, y + h - r, r, TAU / 4, TAU / 2)
        c.arc(x + r, y + r, r, TAU / 2, TAU * 3 / 4)
        c.close_path()
    rr(x, y, w, h, 48)
    rgba(c, (0.98, 0.97, 1.0))
    c.fill()
    c.save()
    rr(x, y, w, h, 48)
    c.clip()
    c.rectangle(x, y, w, 150)
    rgba(c, PINK)
    c.fill()
    c.restore()
    word(c, "BANGERS", S / 2, y + 78, 104, WHITE, 0, glow=False, width=500)
    word(c, "365", S / 2, y + 330, 300, DARK, 0, glow=False)
    eq_bars(c, y + 545, n=13, h=48, col=(0.55, 0.3, 0.95), span=460)
    for k in range(5):
        c.arc(x + 100 + k * 100, y + 6, 15, 0, TAU)
        rgba(c, (0.25, 0.22, 0.3))
        c.fill()
    ring(c, 505, GREEN, 8, 0.9)


def render(fn, path):
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, S, S)
    c = cairo.Context(s)
    fn(c)
    a = np.ndarray((S, S, 4), np.uint8, buffer=s.get_data())[..., [2, 1, 0]].copy()
    im = Image.fromarray(a, "RGB")
    # leichter Bloom
    bl = im.resize((S // 4, S // 4), Image.BILINEAR).filter(ImageFilter.GaussianBlur(6)).resize((S, S), Image.BICUBIC)
    im = Image.fromarray(np.clip(np.asarray(im, np.float32) + np.asarray(bl, np.float32) * 0.35, 0, 255).astype(np.uint8))
    im.save(path)
    return im


def main():
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    ims = []
    for name, fn in (("A", variant_a), ("B", variant_b), ("C", variant_c)):
        ims.append(render(fn, os.path.join(out, f"profilbild-{name}.png")))
    # Vorschau: rund zugeschnitten, klein und gross, wie in der App
    pv = Image.new("RGB", (3 * 420 + 80, 560), (18, 18, 22))
    d = ImageDraw.Draw(pv)
    for k, im in enumerate(ims):
        m = Image.new("L", (360, 360), 0)
        ImageDraw.Draw(m).ellipse([0, 0, 359, 359], fill=255)
        pv.paste(im.resize((360, 360), Image.LANCZOS), (60 + k * 420, 40), m)
        m2 = Image.new("L", (90, 90), 0)
        ImageDraw.Draw(m2).ellipse([0, 0, 89, 89], fill=255)
        pv.paste(im.resize((90, 90), Image.LANCZOS), (195 + k * 420, 430), m2)
        d.text((60 + k * 420, 420), "ABC"[k], fill=(220, 220, 230))
    pv.save(os.path.join(out, "profilbild-vorschau-rund.png"))


if __name__ == "__main__":
    main()
