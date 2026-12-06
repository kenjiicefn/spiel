"""It's over — 4K remake. Everything drawn in code (pycairo), synced to the looped song.
usage: python3 render3.py <start_frame> <end_frame> <out.mp4>   |  python3 render3.py still <t> <out.png>
"""
import cairo, math, sys, subprocess, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.spatial import Delaunay
from tl3 import *

S = 2                       # render scale -> 2160x3840
RW, RH = W * S, H * S
TAU = 2 * math.pi


# ---------------------------------------------------------------- utils
def clamp(x, a=0.0, b=1.0):
    return a if x < a else b if x > b else x


def seg(t, a, b):
    return clamp((t - a) / (b - a)) if b != a else float(t >= a)


def eo(x):
    x = clamp(x); return 1 - (1 - x) ** 3


def ei(x):
    x = clamp(x); return x ** 3


def eio(x):
    x = clamp(x); return x * x * (3 - 2 * x)


def back(x, k=1.9):
    x = clamp(x); x -= 1; return 1 + x * x * ((k + 1) * x + k)


def rnd(i, k=0):
    v = math.sin(i * 12.9898 + k * 78.233 + 0.123) * 43758.5453
    return v - math.floor(v)


def hexc(h, a=1.0):
    h = h.lstrip('#'); return (int(h[0:2], 16) / 255, int(h[2:4], 16) / 255, int(h[4:6], 16) / 255, a)


def mix(c1, c2, k):
    a, b = hexc(c1) if isinstance(c1, str) else c1, hexc(c2) if isinstance(c2, str) else c2
    return tuple(a[i] + (b[i] - a[i]) * k for i in range(4))


def pil_surface(im):
    a = np.asarray(im.convert('RGBA')).astype(np.float32)
    al = a[..., 3:4] / 255.0
    rgb = a[..., :3] * al
    bgra = np.dstack([rgb[..., 2], rgb[..., 1], rgb[..., 0], a[..., 3]]).astype(np.uint8)
    h, w = bgra.shape[:2]
    stride = cairo.ImageSurface.format_stride_for_width(cairo.FORMAT_ARGB32, w)
    buf = np.zeros((h, stride // 4, 4), np.uint8); buf[:, :w] = bgra
    s = cairo.ImageSurface.create_for_data(bytearray(buf.tobytes()), cairo.FORMAT_ARGB32, w, h, stride)
    return s


def load(name):
    return pil_surface(Image.open('assets/' + name))


IM = {}


def img(name):
    if name not in IM:
        IM[name] = load(name)
    return IM[name]


def paint_img(ctx, surf, cx, cy, w, alpha=1.0, rot=0.0, ax=0.5, ay=0.5):
    iw, ih = surf.get_width(), surf.get_height()
    sc = w / iw
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(sc, sc)
    ctx.set_source_surface(surf, -iw * ax, -ih * ay)
    ctx.get_source().set_filter(cairo.FILTER_GOOD)
    ctx.paint_with_alpha(alpha); ctx.restore()


def cover_img(ctx, surf, zoom=1.0, px=0.5, py=0.5, alpha=1.0):
    iw, ih = surf.get_width(), surf.get_height()
    sc = max(W / iw, H / ih) * zoom
    ctx.save()
    ctx.translate(W / 2 - (px - 0.5) * (iw * sc - W), H / 2 - (py - 0.5) * (ih * sc - H))
    ctx.scale(sc, sc)
    ctx.set_source_surface(surf, -iw / 2, -ih / 2); ctx.get_source().set_filter(cairo.FILTER_GOOD)
    ctx.paint_with_alpha(alpha); ctx.restore()


# ---------------------------------------------------------------- text
FACES = {'Anton': ('Anton', cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_NORMAL),
         'InterB': ('Inter Display', cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD),
         'InterI': ('Inter Display', cairo.FONT_SLANT_ITALIC, cairo.FONT_WEIGHT_NORMAL),
         'Lilita': ('Lilita One', cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_NORMAL)}


def setfont(ctx, face, size):
    n, sl, wt = FACES[face]; ctx.select_font_face(n, sl, wt); ctx.set_font_size(size)


def text_w(ctx, s, size, face='Anton', track=0.0):
    setfont(ctx, face, size)
    if not track:
        return ctx.text_extents(s).x_advance
    return sum(ctx.text_extents(c).x_advance for c in s) + track * size * (len(s) - 1)


def text_path(ctx, s, cx, cy, size, face='Anton', track=0.0, anchor=0.5):
    setfont(ctx, face, size)
    capH = -ctx.text_extents('H').y_bearing
    w = text_w(ctx, s, size, face, track)
    x = cx - w * anchor; y = cy + capH / 2
    if not track:
        ctx.move_to(x, y); ctx.text_path(s)
    else:
        for c in s:
            ctx.move_to(x, y); ctx.text_path(c)
            x += ctx.text_extents(c).x_advance + track * size
    return w, capH


def gold(y0, y1, a=1.0, x0=0, x1=0):
    g = cairo.LinearGradient(x0, y0, x1, y1)
    for st, c in ((0, '#fffbe6'), (0.32, '#ffe066'), (0.5, '#e39400'), (0.53, '#ffeb99'), (0.8, '#ffb52e'), (1, '#c86a00')):
        g.add_color_stop_rgba(st, *hexc(c, a))
    return g


def chrome(y0, y1, a=1.0):
    g = cairo.LinearGradient(0, y0, 0, y1)
    for st, c in ((0, '#ffffff'), (0.45, '#cfe9ff'), (0.5, '#5a6f8f'), (0.55, '#e9f6ff'), (1, '#9fb6d6')):
        g.add_color_stop_rgba(st, *hexc(c, a))
    return g


def draw_text(ctx, s, cx, cy, size, face='Anton', fill='#ffffff', alpha=1.0, stroke=None, sw=0.0, glow=None,
              glow_w=30.0, glow_a=0.6, shadow=0.0, track=0.0, grad=None, rgb=0.0, anchor=0.5):
    if alpha <= 0.003:
        return 0, 0
    ctx.save(); ctx.new_path()
    w, ch = text_path(ctx, s, cx, cy, size, face, track, anchor)
    path = ctx.copy_path(); ctx.new_path()
    ctx.set_line_join(cairo.LINE_JOIN_ROUND)
    if glow:
        for i in range(5):
            ctx.append_path(path)
            ctx.set_line_width(glow_w * (1 - i / 5.0) * 2 + 1)
            ctx.set_source_rgba(*hexc(glow, glow_a * alpha * 0.16)); ctx.stroke()
    if shadow:
        ctx.save(); ctx.translate(0, shadow); ctx.append_path(path)
        if stroke:
            ctx.set_line_width(sw); ctx.set_source_rgba(0, 0, 0, 0.55 * alpha); ctx.stroke_preserve()
        ctx.set_source_rgba(0, 0, 0, 0.55 * alpha); ctx.fill(); ctx.restore()
    if stroke:
        ctx.append_path(path); ctx.set_line_width(sw); ctx.set_source_rgba(*hexc(stroke, alpha)); ctx.stroke()
    if rgb:
        for dx, col in ((-rgb, (1, 0.1, 0.25)), (rgb, (0.1, 0.9, 1))):
            ctx.save(); ctx.translate(dx, 0); ctx.append_path(path)
            ctx.set_source_rgba(*col, 0.75 * alpha); ctx.fill(); ctx.restore()
    ctx.append_path(path)
    if grad is not None:
        ctx.push_group(); ctx.set_source(grad); ctx.fill(); ctx.pop_group_to_source(); ctx.paint_with_alpha(alpha)
    else:
        ctx.set_source_rgba(*hexc(fill, alpha)); ctx.fill()
    ctx.restore()
    return w, ch


# ---------------------------------------------------------------- fx primitives
def radial(ctx, cx, cy, r, color, a, a_mid=None):
    if a <= 0.002 or r <= 1:
        return
    g = cairo.RadialGradient(cx, cy, 0, cx, cy, r)
    g.add_color_stop_rgba(0, *hexc(color, a))
    g.add_color_stop_rgba(0.35, *hexc(color, a * (a_mid if a_mid is not None else 0.45)))
    g.add_color_stop_rgba(1, *hexc(color, 0))
    ctx.set_source(g); ctx.arc(cx, cy, r, 0, TAU); ctx.fill()


def vgrad(ctx, stops, y0=0, y1=H, x0=0, x1=0):
    g = cairo.LinearGradient(x0, y0, x1, y1)
    for st, c in stops:
        g.add_color_stop_rgba(st, *(hexc(c) if isinstance(c, str) else c))
    ctx.set_source(g); ctx.rectangle(-300, -300, W + 600, H + 600); ctx.fill()


def rays(ctx, cx, cy, n, rot, color, a, length=1500, width=0.09):
    if a <= 0.003:
        return
    g = cairo.RadialGradient(cx, cy, 0, cx, cy, length)
    g.add_color_stop_rgba(0, *hexc(color, a)); g.add_color_stop_rgba(0.5, *hexc(color, a * 0.35))
    g.add_color_stop_rgba(1, *hexc(color, 0))
    for i in range(n):
        an = rot + i * TAU / n
        ctx.move_to(cx, cy)
        ctx.line_to(cx + math.cos(an - width) * length, cy + math.sin(an - width) * length)
        ctx.line_to(cx + math.cos(an + width) * length, cy + math.sin(an + width) * length)
        ctx.close_path()
    ctx.set_source(g); ctx.fill()


def ring(ctx, cx, cy, p, rmax, color, wmax=40, a=1.0):
    if p <= 0 or p >= 1:
        return
    r = rmax * eo(p); w = wmax * (1 - p) + 1
    ctx.set_line_width(w); ctx.set_source_rgba(*hexc(color, a * (1 - p) ** 1.5))
    ctx.arc(cx, cy, r, 0, TAU); ctx.stroke()


def rain(ctx, t, n=200, a=0.22, speed=1.0, color='#9fd8ff'):
    ctx.set_line_width(1.6); ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    for layer, (k0, k1, la) in enumerate(((0, n // 2, a * 0.6), (n // 2, n, a))):
        for i in range(k0, k1):
            sp = (1900 + rnd(i, 1) * 900) * speed * (0.7 if layer == 0 else 1)
            ln = 40 + rnd(i, 2) * 70
            x = rnd(i) * 1300 - 110
            y = (rnd(i, 3) * 2400 + t * sp) % 2400 - 250
            x += y * 0.10
            ctx.move_to(x, y); ctx.line_to(x - ln * 0.10, y - ln)
        ctx.set_source_rgba(*hexc(color, la)); ctx.stroke()


def dust(ctx, t, n, color, a, seed=0, rise=40, size=3.0, area=(0, 0, W, H)):
    x0, y0, aw, ah = area
    ctx.set_source_rgba(*hexc(color, a))
    for i in range(n):
        x = x0 + (rnd(i, seed) * aw + math.sin(t * 0.7 + i) * 25) % aw
        y = y0 + (rnd(i, seed + 1) * ah - t * rise * (0.5 + rnd(i, seed + 2))) % ah
        r = size * (0.4 + rnd(i, seed + 3))
        ctx.arc(x, y, r, 0, TAU); ctx.new_sub_path()
    ctx.fill()


def embers(ctx, t, n, color, a, seed=5, speed=180, size=5):
    for i in range(n):
        ph = (rnd(i, seed) + t * speed / 2200 * (0.6 + rnd(i, seed + 1))) % 1
        x = rnd(i, seed + 2) * W + math.sin(t * 1.3 + i * 2.1) * 30
        y = H + 60 - ph * (H + 200)
        aa = a * math.sin(ph * math.pi)
        r = size * (0.5 + rnd(i, seed + 3))
        radial(ctx, x, y, r * 4, color, aa * 0.5)
        ctx.set_source_rgba(*hexc('#fff6d0', aa)); ctx.arc(x, y, r * 0.6, 0, TAU); ctx.fill()


def burst(ctx, p, cx, cy, n, colors, seed=0, dist=900, size=9, grav=600):
    if p <= 0 or p >= 1:
        return
    for i in range(n):
        an = rnd(i, seed) * TAU; sp = dist * (0.35 + rnd(i, seed + 1) * 0.9)
        d = sp * eo(p)
        x = cx + math.cos(an) * d; y = cy + math.sin(an) * d + grav * p * p
        col = colors[i % len(colors)]
        ctx.save(); ctx.translate(x, y); ctx.rotate(an + p * 8 * (rnd(i, seed + 2) - 0.5))
        s = size * (0.6 + rnd(i, seed + 3)) * (1 - p * 0.6)
        ctx.rectangle(-s, -s * 0.45, s * 2, s * 0.9)
        ctx.set_source_rgba(*hexc(col, 1 - p ** 2)); ctx.fill(); ctx.restore()


def confetti(ctx, t, t0, n=90, seed=3):
    lt = t - t0
    if lt < 0:
        return
    cols = ['#ffd23a', '#ff4fa3', '#3ad7ff', '#ffffff', '#8cff5a', '#b06bff']
    for i in range(n):
        x = rnd(i, seed) * W + math.sin(lt * 2 + i) * 40
        y = -80 - rnd(i, seed + 1) * 900 + lt * (300 + rnd(i, seed + 2) * 260)
        if y > H + 50:
            continue
        ctx.save(); ctx.translate(x, y); ctx.rotate(lt * (2 + rnd(i, seed + 3) * 4) + i)
        sx = math.cos(lt * 6 + i) * 14
        ctx.rectangle(-sx, -7, 2 * sx if sx else 1, 14)
        ctx.set_source_rgba(*hexc(cols[i % len(cols)], 0.95)); ctx.fill(); ctx.restore()


def vignette(ctx, k=0.75, color=(0, 0, 0)):
    g = cairo.RadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, H * 0.75)
    g.add_color_stop_rgba(0, *color, 0); g.add_color_stop_rgba(1, *color, k)
    ctx.set_source(g); ctx.paint()


def make_cracks(seed, n, length, spread=1.0):
    out = []
    for j in range(n):
        an = rnd(j, seed) * TAU
        pts = [(0.0, 0.0)]; x = y = 0.0
        steps = 9
        for s in range(steps):
            an += (rnd(j * 31 + s, seed + 1) - 0.5) * 0.9 * spread
            st = length / steps * (0.6 + rnd(j * 31 + s, seed + 2) * 0.8)
            x += math.cos(an) * st; y += math.sin(an) * st
            pts.append((x, y))
        out.append(pts)
    return out


def draw_cracks(ctx, cracks, cx, cy, p, color='#ffffff', a=1.0, w=4.0, scale=1.0):
    if p <= 0:
        return
    ctx.save(); ctx.translate(cx, cy); ctx.scale(scale, scale)
    ctx.set_line_join(cairo.LINE_JOIN_ROUND); ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    for pass_, (lw, aa) in enumerate(((w * 3.5, 0.18), (w, 1.0))):
        for pts in cracks:
            k = p * (len(pts) - 1)
            ctx.move_to(*pts[0])
            for i in range(1, len(pts)):
                if i <= k:
                    ctx.line_to(*pts[i])
                else:
                    f = k - (i - 1)
                    if f > 0:
                        x0, y0 = pts[i - 1]; x1, y1 = pts[i]
                        ctx.line_to(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f)
                    break
            ctx.new_sub_path()
        ctx.set_line_width(lw / scale); ctx.set_source_rgba(*hexc(color, a * aa)); ctx.stroke()
    ctx.restore()


# ---------------------------------------------------------------- objects
SEGS = {'0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc',
        '8': 'abcdefg', '9': 'abcdfg'}


def seven(ctx, s, cx, cy, h, color, a=1.0, glow=True, colon_on=True):
    w = h * 0.52; th = h * 0.11; gap = h * 0.17
    total = sum((w if c != ':' else th * 2.4) + gap for c in s) - gap
    x = cx - total / 2
    paths_on = []; paths_off = []

    def segp(x0, y0, x1, y1):
        # horizontal or vertical hex segment
        if y0 == y1:
            return [(x0 + th * 0.5, y0), (x0 + th, y0 - th / 2), (x1 - th, y0 - th / 2), (x1 - th * 0.5, y0),
                    (x1 - th, y0 + th / 2), (x0 + th, y0 + th / 2)]
        return [(x0, y0 + th * 0.5), (x0 + th / 2, y0 + th), (x0 + th / 2, y1 - th), (x0, y1 - th * 0.5),
                (x0 - th / 2, y1 - th), (x0 - th / 2, y0 + th)]

    for c in s:
        if c == ':':
            if colon_on:
                for yy in (cy - h * 0.2, cy + h * 0.2):
                    paths_on.append([(x + th * 1.2 + dx, yy + dy) for dx, dy in
                                     ((-th / 2, -th / 2), (th / 2, -th / 2), (th / 2, th / 2), (-th / 2, th / 2))])
            x += th * 2.4 + gap; continue
        t_, m_, b_ = cy - h / 2, cy, cy + h / 2
        l_, r_ = x + th / 2, x + w - th / 2
        sg = {'a': segp(l_, t_, r_, t_), 'g': segp(l_, m_, r_, m_), 'd': segp(l_, b_, r_, b_),
              'f': segp(l_, t_, l_, m_), 'b': segp(r_, t_, r_, m_), 'e': segp(l_, m_, l_, b_), 'c': segp(r_, m_, r_, b_)}
        on = SEGS.get(c, '')
        for k, p in sg.items():
            (paths_on if k in on else paths_off).append(p)
        x += w + gap

    def fillp(ps):
        for p in ps:
            ctx.move_to(*p[0])
            for q in p[1:]:
                ctx.line_to(*q)
            ctx.close_path()

    fillp(paths_off); ctx.set_source_rgba(*hexc(color, 0.07 * a)); ctx.fill()
    if glow:
        fillp(paths_on); path = ctx.copy_path(); ctx.new_path()
        for i in range(4):
            ctx.append_path(path); ctx.set_line_width(h * 0.12 * (4 - i)); ctx.set_line_join(cairo.LINE_JOIN_ROUND)
            ctx.set_source_rgba(*hexc(color, 0.10 * a)); ctx.stroke()
    fillp(paths_on); ctx.set_source_rgba(*hexc(color, a)); ctx.fill()
    fillp(paths_on); ctx.set_source_rgba(1, 1, 1, 0.35 * a); ctx.set_line_width(2); ctx.stroke()


def trophy(ctx, cx, cy, s, t, a=1.0):
    ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s)
    g = cairo.LinearGradient(-0.7, 0, 0.7, 0)
    for st, c in ((0, '#8a4b00'), (0.18, '#ffcf3a'), (0.33, '#fff3b8'), (0.45, '#ffc21f'), (0.7, '#b86b00'),
                  (0.85, '#ffd95a'), (1, '#7a3e00')):
        g.add_color_stop_rgba(st, *hexc(c, a))
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    # handles
    for sx in (-1, 1):
        ctx.save(); ctx.scale(sx, 1)
        ctx.arc_negative(-0.62, -0.55, 0.26, -math.pi / 2 - 0.3, math.pi / 2 + 0.2) if False else None
        ctx.new_path(); ctx.arc(-0.66, -0.56, 0.25, math.pi / 2, math.pi * 1.5)
        ctx.set_line_width(0.09); ctx.set_source(g); ctx.stroke(); ctx.restore()
    # cup
    ctx.move_to(-0.62, -1.0)
    ctx.curve_to(-0.62, -0.25, -0.38, 0.12, -0.10, 0.22)
    ctx.line_to(-0.08, 0.55); ctx.curve_to(-0.12, 0.62, -0.28, 0.66, -0.32, 0.74)
    ctx.line_to(0.32, 0.74); ctx.curve_to(0.28, 0.66, 0.12, 0.62, 0.08, 0.55)
    ctx.line_to(0.10, 0.22); ctx.curve_to(0.38, 0.12, 0.62, -0.25, 0.62, -1.0)
    ctx.close_path(); ctx.set_source(g); ctx.fill_preserve()
    ctx.set_source_rgba(1, 0.95, 0.7, 0.6 * a); ctx.set_line_width(0.012); ctx.stroke()
    # rim
    ctx.save(); ctx.translate(0, -1.0); ctx.scale(1, 0.13); ctx.arc(0, 0, 0.62, 0, TAU); ctx.restore()
    ctx.set_source_rgba(*hexc('#ffe9a0', a)); ctx.fill()
    ctx.save(); ctx.translate(0, -0.99); ctx.scale(1, 0.10); ctx.arc(0, 0, 0.55, 0, TAU); ctx.restore()
    ctx.set_source_rgba(*hexc('#a35a00', a)); ctx.fill()
    # base
    for (y0, hh, ww) in ((0.74, 0.1, 0.42), (0.84, 0.16, 0.52)):
        ctx.rectangle(-ww, y0, ww * 2, hh)
        bg = cairo.LinearGradient(-ww, 0, ww, 0)
        for st, c in ((0, '#2a1a40'), (0.5, '#5b3a8a'), (1, '#1d1030')):
            bg.add_color_stop_rgba(st, *hexc(c, a))
        ctx.set_source(bg); ctx.fill()
    ctx.rectangle(-0.3, 0.88, 0.6, 0.07); ctx.set_source(g); ctx.fill()
    # star
    ctx.save(); ctx.translate(0, -0.48); ctx.rotate(t * 0.4)
    for i in range(10):
        r = 0.2 if i % 2 == 0 else 0.085; an = -math.pi / 2 + i * math.pi / 5
        (ctx.move_to if i == 0 else ctx.line_to)(math.cos(an) * r, math.sin(an) * r)
    ctx.close_path(); ctx.set_source_rgba(1, 1, 1, 0.92 * a); ctx.fill(); ctx.restore()
    # moving shine
    sh = (t * 0.5) % 1.6 - 0.3
    ctx.save()
    ctx.move_to(-0.62, -1.0); ctx.curve_to(-0.62, -0.25, -0.38, 0.12, -0.10, 0.22); ctx.line_to(0.10, 0.22)
    ctx.curve_to(0.38, 0.12, 0.62, -0.25, 0.62, -1.0); ctx.close_path(); ctx.clip()
    ctx.move_to(-1 + sh * 2, -1.2); ctx.line_to(-0.8 + sh * 2, -1.2); ctx.line_to(-1.3 + sh * 2, 0.4)
    ctx.line_to(-1.5 + sh * 2, 0.4); ctx.close_path(); ctx.set_source_rgba(1, 1, 1, 0.55 * a); ctx.fill()
    ctx.restore()
    ctx.restore()


def hills_path(ctx, base, amp, f1, f2, ph, x0=40, x1=1040, taper=0.6):
    ctx.move_to(x0 - 40, base + 5)
    n = 70
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        u = (x - (x0 + x1) / 2) / ((x1 - x0) / 2)
        prof = max(0.0, 1 - u * u) ** taper
        y = base - amp * prof * (0.75 + 0.18 * math.sin(x * f1 + ph) + 0.12 * math.sin(x * f2 + ph * 2.3))
        ctx.line_to(x, y)
    ctx.line_to(x1 + 40, base + 5); ctx.close_path()


def palm(ctx, x, y, h, lean, t, color):
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    tx, ty = x + lean * h, y - h
    ctx.move_to(x, y); ctx.curve_to(x + lean * h * 0.2, y - h * 0.5, tx - lean * h * 0.1, ty + h * 0.2, tx, ty)
    ctx.set_line_width(h * 0.06); ctx.set_source_rgba(*color); ctx.stroke()
    for k in range(7):
        an = -math.pi / 2 + (k - 3) * 0.55 + math.sin(t * 1.5 + k) * 0.05
        L_ = h * (0.55 + 0.1 * (k % 2))
        ex, ey = tx + math.cos(an) * L_, ty + math.sin(an) * L_ * 0.55 + L_ * 0.35
        mx, my = tx + math.cos(an) * L_ * 0.5, ty + math.sin(an) * L_ * 0.7 - h * 0.05
        ctx.move_to(tx, ty); ctx.curve_to(mx, my - h * 0.06, mx, my + h * 0.02, ex, ey)
        ctx.set_line_width(h * 0.05); ctx.stroke()


def island_side(ctx, t, base, rise, warm=1.0, sat=1.0):
    """New island emerging behind the horizon line (base)."""
    off = (1 - eo(rise)) * 620
    ctx.save()
    ctx.rectangle(-200, -400, W + 400, base + 400); ctx.clip()
    ctx.translate(0, off)
    back_c = mix('#3b2a63', '#c0567d', 0.5 * warm)
    hills_path(ctx, base, 520, 0.006, 0.017, 1.0, 120, 1020, 0.5)
    ctx.set_source_rgba(*back_c); ctx.fill()
    # snowy peak
    ctx.move_to(560, base); ctx.line_to(700, base - 700); ctx.line_to(720, base - 690); ctx.line_to(880, base)
    ctx.close_path()
    pg = cairo.LinearGradient(620, 0, 820, 0)
    pg.add_color_stop_rgba(0, *mix('#4a3a7a', '#ff9e7a', 0.7 * warm)); pg.add_color_stop_rgba(1, *mix('#241a44', '#6a3d6a', warm))
    ctx.set_source(pg); ctx.fill()
    ctx.move_to(655, base - 560); ctx.line_to(700, base - 700); ctx.line_to(720, base - 690); ctx.line_to(770, base - 560)
    ctx.line_to(735, base - 590); ctx.line_to(712, base - 560); ctx.line_to(690, base - 595); ctx.close_path()
    ctx.set_source_rgba(1, 0.96, 0.95, 0.95); ctx.fill()
    # futuristic city / towers
    for i in range(9):
        x = 250 + i * 34 + (i % 3) * 6; hh = 120 + rnd(i, 7) * 260
        if i == 4:
            hh = 430
        ctx.rectangle(x, base - 150 - hh, 26, hh + 160)
        cg = cairo.LinearGradient(x, 0, x + 26, 0)
        cg.add_color_stop_rgba(0, *mix('#1b2550', '#ffb38a', 0.6 * warm)); cg.add_color_stop_rgba(1, *hexc('#141a38'))
        ctx.set_source(cg); ctx.fill()
        for wy in range(int(hh // 22)):
            if rnd(i * 50 + wy, 9) > 0.45:
                ctx.rectangle(x + 6, base - 150 - hh + 10 + wy * 22, 14, 7)
        ctx.set_source_rgba(*hexc('#7ff3ff', 0.75)); ctx.fill()
    radial(ctx, 386, base - 600, 90, '#7ff3ff', 0.6)
    ctx.move_to(386, base - 580); ctx.line_to(386, base - 420)
    ctx.set_line_width(4); ctx.set_source_rgba(*hexc('#c8fbff', 0.9)); ctx.stroke()
    # mid green hills
    hills_path(ctx, base, 300, 0.011, 0.031, 2.0, 30, 1060, 0.7)
    mg = cairo.LinearGradient(0, base - 300, 0, base)
    mg.add_color_stop_rgba(0, *mix('#2c8a5a', '#9bcf5a', 0.5 * warm)); mg.add_color_stop_rgba(1, *hexc('#0f3b35'))
    ctx.set_source(mg); ctx.fill()
    # waterfall
    ctx.move_to(820, base - 215); ctx.line_to(822, base - 20)
    ctx.set_line_width(10); ctx.set_source_rgba(0.85, 0.97, 1, 0.85); ctx.stroke()
    radial(ctx, 822, base - 30, 60, '#ffffff', 0.5)
    # beach
    hills_path(ctx, base, 60, 0.02, 0.05, 0.5, -20, 1100, 0.3)
    ctx.set_source_rgba(*mix('#b07a50', '#ffd9a0', 0.8 * warm)); ctx.fill()
    pc = mix('#0c1f22', '#2a1a20', 0.5)
    for (x, h_, ln) in ((150, 230, 0.25), (215, 180, -0.15), (930, 250, -0.28), (870, 170, 0.12)):
        palm(ctx, x, base - 30, h_, ln, t, pc)
    ctx.restore()


def sea(ctx, t, base, sun_x, warm=1.0):
    g = cairo.LinearGradient(0, base, 0, H)
    g.add_color_stop_rgba(0, *mix('#1b2f6a', '#ff8f6a', 0.55 * warm)); g.add_color_stop_rgba(0.3, *mix('#0f1d48', '#4a3a8a', 0.5 * warm))
    g.add_color_stop_rgba(1, *hexc('#040812'))
    ctx.set_source(g); ctx.rectangle(-200, base, W + 400, H - base + 300); ctx.fill()
    # sun glitter
    for i in range(70):
        y = base + 6 + (i ** 1.6) * 1.1
        if y > H:
            break
        wdt = (20 + i * 4.5) * (0.6 + 0.4 * math.sin(t * 3 + i * 1.7))
        x = sun_x + math.sin(i * 2.3 + t * 2) * (8 + i * 1.5)
        ctx.rectangle(x - wdt / 2, y, wdt, 2.5 + i * 0.05)
    ctx.set_source_rgba(*mix('#9fd8ff', '#ffe3a0', warm)[:3], 0.55 * min(1, warm + 0.3)); ctx.fill()


def island_top(ctx, cx, cy, R, rot, t, a=1.0):
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot)

    def blob(r0, seed, n=160):
        for i in range(n + 1):
            an = i / n * TAU
            r = r0 * (1 + 0.12 * math.sin(3 * an + seed) + 0.07 * math.sin(5 * an + seed * 2) + 0.035 * math.sin(11 * an + seed * 3))
            (ctx.move_to if i == 0 else ctx.line_to)(math.cos(an) * r, math.sin(an) * r * 0.92)
        ctx.close_path()

    blob(R * 1.16, 1.0); ctx.set_source_rgba(*hexc('#6fe3f0', 0.55 * a)); ctx.fill()
    blob(R * 1.04, 1.0); ctx.set_source_rgba(*hexc('#f3d68f', a)); ctx.fill()
    blob(R * 0.98, 1.0)
    gg = cairo.RadialGradient(-R * 0.2, -R * 0.2, R * 0.1, 0, 0, R)
    gg.add_color_stop_rgba(0, *hexc('#7fd45a', a)); gg.add_color_stop_rgba(1, *hexc('#3f9a45', a))
    ctx.set_source(gg); ctx.fill()
    # snow biome
    ctx.save(); blob(R * 0.98, 1.0); ctx.clip()
    ctx.arc(R * 0.55, -R * 0.55, R * 0.55, 0, TAU); ctx.set_source_rgba(*hexc('#eef6ff', a)); ctx.fill()
    ctx.arc(-R * 0.6, R * 0.55, R * 0.5, 0, TAU); ctx.set_source_rgba(*hexc('#e8c070', a)); ctx.fill()
    ctx.restore()
    for i in range(22):
        an = rnd(i, 4) * TAU; d = R * 0.75 * math.sqrt(rnd(i, 5))
        ctx.arc(math.cos(an) * d, math.sin(an) * d, R * (0.05 + rnd(i, 6) * 0.07), 0, TAU)
    ctx.set_source_rgba(*hexc('#2a7a3a', 0.85 * a)); ctx.fill()
    for i in range(5):
        an = rnd(i, 14) * TAU; d = R * 0.5 * rnd(i, 15)
        x, y = math.cos(an) * d, math.sin(an) * d; r = R * (0.08 + rnd(i, 16) * 0.06)
        mg = cairo.RadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r)
        mg.add_color_stop_rgba(0, *hexc('#ffffff', a)); mg.add_color_stop_rgba(0.5, *hexc('#9a9aa8', a))
        mg.add_color_stop_rgba(1, *hexc('#5a5a68', 0))
        ctx.set_source(mg); ctx.arc(x, y, r, 0, TAU); ctx.fill()
    # river + lake
    ctx.move_to(-R * 0.9, -R * 0.1)
    ctx.curve_to(-R * 0.4, -R * 0.4, -R * 0.1, R * 0.3, R * 0.25, R * 0.05)
    ctx.curve_to(R * 0.5, -R * 0.1, R * 0.7, R * 0.3, R * 1.0, R * 0.25)
    ctx.set_line_width(R * 0.03); ctx.set_source_rgba(*hexc('#3aa9e0', a)); ctx.stroke()
    ctx.save(); ctx.translate(R * 0.25, R * 0.05); ctx.scale(1, 0.7); ctx.arc(0, 0, R * 0.12, 0, TAU); ctx.restore()
    ctx.set_source_rgba(*hexc('#3aa9e0', a)); ctx.fill()
    # POIs
    pois = [(-0.45, -0.35), (0.05, -0.55), (0.5, 0.45), (-0.2, 0.5), (-0.6, 0.15), (0.35, -0.2), (0.0, 0.1)]
    ctx.set_line_width(R * 0.008); ctx.set_source_rgba(*hexc('#e9d9b0', 0.8 * a))
    for i in range(len(pois) - 1):
        ctx.move_to(pois[i][0] * R, pois[i][1] * R); ctx.line_to(pois[i + 1][0] * R, pois[i + 1][1] * R)
    ctx.stroke()
    for j, (px, py) in enumerate(pois):
        big = j == len(pois) - 1
        for k in range(9 if big else 6):
            bx = px * R + (rnd(j * 20 + k, 21) - 0.5) * R * (0.22 if big else 0.13)
            by = py * R + (rnd(j * 20 + k, 22) - 0.5) * R * (0.22 if big else 0.13)
            s = R * (0.025 + rnd(j * 20 + k, 23) * 0.025) * (1.4 if big else 1)
            ctx.rectangle(bx + s * 0.25, by + s * 0.25, s, s); ctx.set_source_rgba(0, 0, 0, 0.3 * a); ctx.fill()
            ctx.rectangle(bx, by, s, s)
            ctx.set_source_rgba(*hexc('#7ff3ff' if big and k % 2 else '#f4f1ea', a)); ctx.fill()
    ctx.restore()


def cloud_puff(ctx, x, y, r, a, col='#ffffff'):
    for k in range(4):
        radial(ctx, x + (k - 1.5) * r * 0.45, y + math.sin(k * 2.1) * r * 0.2, r * (0.75 + 0.1 * k), col, a, 0.7)


def token(ctx, cx, cy, r, grey=False, alpha=1.0, rot=0.0):
    surf = img('tokg2.png' if grey else 'tok2.png')
    # token ring r=246 around (282,280) in 564 space -> 2x
    sc = r / 492.0
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(sc, sc)
    ctx.set_source_surface(surf, -564, -560); ctx.get_source().set_filter(cairo.FILTER_GOOD)
    ctx.paint_with_alpha(alpha); ctx.restore()


def chest(ctx, cx, cy, w, grey=True, alpha=1.0, rot=0.0):
    surf = img('chestg2.png' if grey else 'chest2.png')
    # content center (263,247)*2, width 345*2
    sc = w / 690.0
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(sc, sc)
    ctx.set_source_surface(surf, -526, -494); ctx.get_source().set_filter(cairo.FILTER_GOOD)
    ctx.paint_with_alpha(alpha); ctx.restore()


# ---------------------------------------------------------------- scenes (loop 1: the night)
CR_TOKEN = make_cracks(11, 9, 330, 1.2)
CR_CEIL = make_cracks(23, 12, 900, 0.8)
CR_BROKEN = make_cracks(31, 7, 520, 1.0)


def bg_night(ctx, t, top='#03050c', bot='#0b1733'):
    vgrad(ctx, ((0, top), (1, bot)))
    radial(ctx, 200 + math.sin(t * 0.3) * 120, 500, 700, '#1f6f8a', 0.16)
    radial(ctx, 900 + math.cos(t * 0.25) * 120, 1400, 800, '#3b2a7a', 0.18)


def s_over(ctx, t):
    bg_night(ctx, t, '#020308', '#0a0f22')
    rain(ctx, t, 160, 0.18 * seg(t, 0, 0.5))
    pk = seg(t, 2.0, 2.55)
    radial(ctx, W / 2, 1130, 900, '#ff1f3d', 0.22 * (1 - pk * 0.5) * seg(t, 1.95, 2.05))
    # big words
    a1 = seg(t, 0.40, 0.46)
    if a1 > 0:
        s = 1 + 0.6 * (1 - back(seg(t, 0.40, 0.58)))
        ctx.save(); ctx.translate(W / 2, 560); ctx.scale(s, s)
        draw_text(ctx, "IT'S", 0, 0, 230, stroke='#000000', sw=14, glow='#ff2a4a', glow_w=40, glow_a=0.5, shadow=10,
                  alpha=a1, track=0.04)
        ctx.restore()
    a2 = seg(t, 0.72, 0.78)
    if a2 > 0:
        s = 1 + 0.8 * (1 - back(seg(t, 0.72, 0.92)))
        ctx.save(); ctx.translate(W / 2, 830); ctx.scale(s, s)
        draw_text(ctx, "OVER.", 0, 0, 330, stroke='#000000', sw=16, glow='#ff2a4a', glow_w=55, glow_a=0.7, shadow=12,
                  alpha=a2, rgb=6 * (1 - seg(t, 0.72, 1.1)), track=0.03)
        ctx.restore()
    # clock
    if t > 2.0:
        a = seg(t, 2.0, 2.1)
        flick = 1 if t > 2.35 or int(t * 30) % 3 else 0.4
        seven(ctx, '19:20', W / 2, 1130, 200, '#ff2340', a * flick, colon_on=int(t * 2) % 2 == 0)
        n = int(seg(t, 2.2, 2.75) * 12)
        draw_text(ctx, 'EVENT ENDED'[:n], W / 2, 1320, 46, face='InterB', fill='#ff8a9a', track=0.35, alpha=a)
    else:
        seven(ctx, '19:19', W / 2, 1130, 200, '#ff2340', 0.25 * seg(t, 0.1, 0.5) + 0.5 * seg(t, 1.0, 1.6), glow=t > 1.3)


def s_token(ctx, t):
    lt = t - 2.96
    bg_night(ctx, t, '#030309', '#140a18')
    radial(ctx, W / 2, 860, 760, '#ff2340', 0.10 + 0.06 * math.sin(t * 6))
    rain(ctx, t, 120, 0.14)
    y = 860 - 1300 * (1 - eo(seg(lt, 0, 0.32)))
    sq = 1 - 0.08 * math.exp(-max(0, lt - 0.32) * 14) * (lt > 0.32)
    ctx.save(); ctx.translate(W / 2, y); ctx.scale(1 / sq, sq)
    radial(ctx, 0, 0, 520, '#9aa3b5', 0.18)
    token(ctx, 0, 0, 330, grey=True, rot=math.sin(lt * 2) * 0.05)
    ctx.restore()
    draw_cracks(ctx, CR_TOKEN, W / 2 + 20, y - 30, eo(seg(lt, 0.33, 0.8)), '#e6f0ff', 0.9, 4.5)
    # stamp
    p = seg(lt, 0.62, 0.75)
    if p > 0:
        s = 1 + 1.3 * (1 - eo(p))
        ctx.save(); ctx.translate(W / 2, 1180); ctx.rotate(-0.16); ctx.scale(s, s)
        w_ = text_w(ctx, 'NOT OBTAINED', 112) + 80
        ctx.rectangle(-w_ / 2, -95, w_, 190); ctx.set_line_width(12)
        ctx.set_source_rgba(*hexc('#ff2340', p)); ctx.stroke()
        draw_text(ctx, 'NOT OBTAINED', 0, 0, 112, fill='#ff2340', alpha=p, glow='#ff2340', glow_w=20, glow_a=0.4)
        ctx.restore()


def s_ten(ctx, t):
    lt = t - 4.30
    crumble = seg(t, 6.95, 7.12)
    bg_night(ctx, t, '#05040a', '#1a1206')
    rays(ctx, W / 2, 820, 14, t * 0.25, '#ffcf3f', 0.20 * (1 - crumble) * seg(lt, 0, 0.3), 1400)
    radial(ctx, W / 2, 820, 700, '#ffb21a', 0.35 * (1 - crumble))
    draw_text(ctx, 'CHANCE', W / 2, 470, 70, face='InterB', fill='#ffe9a8', track=0.55,
              alpha=seg(lt, 0.15, 0.4) * (1 - crumble))
    if t < 7.12:
        bt = beat_env(t)
        s = (0.6 + 0.4 * back(seg(lt, 0, 0.3))) * (1 + 0.05 * bt)
        col_k = crumble
        ctx.save(); ctx.translate(W / 2, 820); ctx.scale(s * (1 + 0.04 * math.sin(lt * 3)), s)
        if col_k < 0.5:
            draw_text(ctx, '10X', 0, 0, 560, grad=gold(-260, 260), stroke='#3a1800', sw=18, glow='#ffc21f', glow_w=60,
                      glow_a=0.55, shadow=14, track=0.02)
        else:
            draw_text(ctx, '10X', 0, 0, 560, fill='#8a8f9a', stroke='#111111', sw=18, shadow=14, track=0.02)
        ctx.restore()
    # crumble into dust
    p = seg(t, 7.06, 8.0)
    if p > 0:
        for i in range(260):
            x0 = W / 2 + (rnd(i, 40) - 0.5) * 900; y0 = 820 + (rnd(i, 41) - 0.5) * 420
            x = x0 + (rnd(i, 42) - 0.3) * 260 * eo(p); y = y0 + 900 * p * p * (0.4 + rnd(i, 43))
            s = 6 + rnd(i, 44) * 14
            ctx.rectangle(x - s / 2, y - s / 2, s, s)
        ctx.set_source_rgba(0.55, 0.57, 0.62, 1 - p); ctx.fill()
    if t > 7.3:
        draw_text(ctx, '0 / 1', W / 2, 860, 200, fill='#6a6f7a', alpha=seg(t, 7.3, 7.6) * 0.8, track=0.1)


def s_chests(ctx, t):
    lt = t - 8.0
    zoom = 1.0 + lt * 0.015
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(zoom, zoom); ctx.translate(-W / 2, -H / 2)
    vgrad(ctx, ((0, '#02040c'), (0.55, '#0d1a3a'), (0.62, '#1a2a50')))
    # moon
    radial(ctx, 820, 330, 420, '#a9d8ff', 0.25)
    ctx.arc(820, 330, 70, 0, TAU); ctx.set_source_rgba(0.92, 0.96, 1, 0.95); ctx.fill()
    # clouds near moon
    for i in range(5):
        cloud_puff(ctx, (i * 260 + t * 15) % 1400 - 150, 300 + i * 40, 120, 0.10, '#9ab0d0')
    base = 1080
    sea(ctx, t, base, 820, warm=0.0)
    # sand
    ctx.move_to(-50, 1250); ctx.curve_to(300, 1180, 700, 1220, 1130, 1170); ctx.line_to(1130, H + 50); ctx.line_to(-50, H + 50)
    ctx.close_path()
    sg = cairo.LinearGradient(0, 1170, 0, H)
    sg.add_color_stop_rgba(0, *hexc('#3a3a52')); sg.add_color_stop_rgba(1, *hexc('#0d0d18'))
    ctx.set_source(sg); ctx.fill()
    rain(ctx, t, 180, 0.2)
    cs = [(8.46, 250, 1130, 400, -0.06), (9.90, 830, 1130, 400, 0.06), (10.94, 540, 1250, 470, 0.0)]
    for (ta, x, y, w, r) in cs:
        p = seg(t, ta - 0.05, ta + 0.18)
        if p <= 0:
            continue
        yy = y - 500 * (1 - eo(p))
        shake = math.sin((t - ta) * 70) * 8 * math.exp(-max(0, t - 10.94) * 5) * (t > 10.94)
        radial(ctx, x, yy + w * 0.3, w * 0.8, '#000000', 0.5)
        chest(ctx, x + shake, yy, w, grey=True, rot=r)
        # loot label
        la = seg(t, ta + 0.1, ta + 0.3)
        if la > 0:
            draw_text(ctx, '0 ITEMS', x, yy - w * 0.62, 44, face='InterB', fill='#c9d2e3', alpha=la, track=0.2,
                      stroke='#000000', sw=8)
            ctx.rectangle(x - 90, yy - w * 0.62 + 34, 180, 6); ctx.set_source_rgba(0.5, 0.55, 0.65, la); ctx.fill()
    # dust puff on EMPTY
    p = seg(t, 10.94, 11.8)
    if p > 0:
        for (x, y) in ((250, 1130), (830, 1130), (540, 1250)):
            for k in range(7):
                an = k / 7 * TAU
                radial(ctx, x + math.cos(an) * 160 * eo(p), y + 40 + math.sin(an) * 60 * eo(p), 120 * (0.5 + p),
                       '#8a90a0', 0.35 * (1 - p))
    ctx.restore()


def s_ceiling(ctx, t, snapshot=False):
    lt = t - 11.75
    ctx.save()
    rot = 0.03 + lt * 0.012
    z = 1.08 + lt * 0.02
    ctx.translate(W / 2, H / 2); ctx.rotate(rot); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2)
    vgrad(ctx, ((0, '#06070d'), (1, '#0b0e1a')))
    # window light projection
    quad = [(180, 380), (900, 300), (980, 1080), (120, 1180)]
    ctx.save()
    ctx.move_to(*quad[0])
    for q in quad[1:]:
        ctx.line_to(*q)
    ctx.close_path(); ctx.clip()
    lg = cairo.LinearGradient(180, 380, 900, 1100)
    lg.add_color_stop_rgba(0, *hexc('#3a6fa8', 0.55)); lg.add_color_stop_rgba(1, *hexc('#1b2f5a', 0.35))
    ctx.set_source(lg); ctx.paint()
    # rain shadows streaking
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    for i in range(90):
        x = 100 + rnd(i, 60) * 900
        y = (rnd(i, 61) * 1100 + t * (90 + rnd(i, 62) * 120)) % 1100 + 200
        ctx.move_to(x, y); ctx.line_to(x + 2, y + 18 + rnd(i, 63) * 30)
    ctx.set_line_width(5); ctx.set_source_rgba(0.02, 0.03, 0.06, 0.45); ctx.stroke()
    for i in range(30):
        x = 120 + rnd(i, 64) * 860; y = 300 + rnd(i, 65) * 900
        ctx.arc(x, y, 4 + rnd(i, 66) * 6, 0, TAU); ctx.new_sub_path()
    ctx.set_source_rgba(0.6, 0.8, 1, 0.12); ctx.fill()
    # window bars
    ctx.set_source_rgba(0.01, 0.01, 0.03, 0.85)
    ctx.move_to(540, 320); ctx.line_to(550, 1140); ctx.set_line_width(26); ctx.stroke()
    ctx.move_to(150, 760); ctx.line_to(940, 690); ctx.set_line_width(22); ctx.stroke()
    ctx.restore()
    # passing car light
    cp = seg(lt, 1.3, 2.6)
    if 0 < cp < 1:
        x = -400 + cp * 1900
        ctx.move_to(x, 200); ctx.line_to(x + 220, 200); ctx.line_to(x + 520, 1700); ctx.line_to(x + 300, 1700); ctx.close_path()
        ctx.set_source_rgba(1, 0.75, 0.45, 0.10 * math.sin(cp * math.pi)); ctx.fill()
    # cracks creeping
    if not snapshot:
        draw_cracks(ctx, CR_CEIL, 560, 820, eio(seg(t, 12.9, 13.9)), '#bfe6ff', 0.75, 3.0)
    else:
        draw_cracks(ctx, CR_CEIL, 560, 820, 1.0, '#bfe6ff', 0.75, 3.0)
    ctx.restore()
    # phone glow from below
    radial(ctx, W / 2, H + 120, 900, '#9cc8ff', 0.20 + 0.03 * math.sin(t * 2))
    vignette(ctx, 0.85)


SNAP = {}


def ceiling_snapshot():
    if 'c' not in SNAP:
        s = cairo.ImageSurface(cairo.FORMAT_ARGB32, RW, RH)
        c = cairo.Context(s); c.scale(S, S)
        s_ceiling(c, 13.90, snapshot=True)
        SNAP['c'] = s
        rng = np.random.default_rng(4)
        pts = [(x, y) for x in np.linspace(-20, W + 20, 8) for y in np.linspace(-20, H + 20, 13)]
        pts = np.array(pts) + rng.uniform(-55, 55, (len(pts), 2))
        pts = np.vstack([pts, [[560, 820]] * 1 + list(rng.uniform([200, 400], [900, 1300], (16, 2)))])
        SNAP['tri'] = [pts[s_] for s_ in Delaunay(pts).simplices]
    return SNAP['c'], SNAP['tri']


def s_falling(ctx, t):
    lt = t - 13.93
    vgrad(ctx, ((0, '#000000'), (1, '#12030a')))
    # streaks moving up (we are falling)
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    for i in range(120):
        x = rnd(i, 70) * W
        sp = 1500 + rnd(i, 71) * 2200
        y = H + 200 - ((rnd(i, 72) * 2400 + lt * sp) % 2400)
        ln = 60 + rnd(i, 73) * 240
        ctx.move_to(x, y); ctx.line_to(x, y + ln)
    ctx.set_line_width(2.2); ctx.set_source_rgba(0.6, 0.85, 1, 0.35 * seg(lt, 0.1, 0.5)); ctx.stroke()
    radial(ctx, W / 2, 800, 800, '#ff2340', 0.16)
    # shards
    snap, tris = ceiling_snapshot()
    for k, tri in enumerate(tris):
        c = tri.mean(axis=0)
        d = 0.04 + rnd(k, 80) * 0.25
        tt = max(0.0, lt - d)
        dx = (c[0] - 560) * 0.6 * tt + (rnd(k, 81) - 0.5) * 300 * tt
        dy = 1900 * tt * tt + (c[1] - 820) * 0.25 * tt
        rot = (rnd(k, 82) - 0.5) * 5 * tt
        sc = 1 + 0.5 * tt
        if c[1] + dy > H + 900:
            continue
        ctx.save()
        ctx.translate(c[0] + dx, c[1] + dy); ctx.rotate(rot); ctx.scale(sc, sc); ctx.translate(-c[0], -c[1])
        ctx.move_to(*tri[0]); ctx.line_to(*tri[1]); ctx.line_to(*tri[2]); ctx.close_path()
        path = ctx.copy_path()
        ctx.save(); ctx.clip()
        ctx.scale(1 / S, 1 / S); ctx.set_source_surface(snap, 0, 0); ctx.paint()
        ctx.restore()
        ctx.append_path(path); ctx.set_line_width(2.0); ctx.set_source_rgba(0.75, 0.92, 1, 0.28); ctx.stroke()
        ctx.restore()
    # FALLING letters
    word = 'LOSER'
    size = 330
    total = text_w(ctx, word, size, track=0.02)
    x = W / 2 - total / 2
    setfont(ctx, 'Anton', size)
    for i, ch in enumerate(word):
        cw = ctx.text_extents(ch).x_advance
        ap = seg(lt, 0.02 * i, 0.02 * i + 0.1)
        fall_t = max(0.0, lt - (1.25 + i * 0.12))
        yy = 900 + 2400 * fall_t * fall_t
        r = (rnd(i, 90) - 0.5) * 3 * fall_t
        s = 1 + 0.5 * (1 - back(seg(lt, 0.02 * i, 0.2 + 0.02 * i)))
        if ap > 0 and yy < H + 400:
            ctx.save(); ctx.translate(x + cw / 2, yy); ctx.rotate(r); ctx.scale(s, s)
            draw_text(ctx, ch, 0, 0, size, fill='#ff2340', stroke='#000000', sw=16, glow='#ff2340', glow_w=55,
                      glow_a=0.7, alpha=ap, rgb=7 if lt < 0.35 else 0, shadow=12)
            ctx.restore()
        x += cw + 0.02 * size


def s_recap(ctx, t):
    lt = t - 19.2
    vgrad(ctx, ((0, '#000000'), (1, '#000000')))
    a = seg(lt, 0.0, 0.5)
    z = 1.05 + lt * 0.05
    cover_img(ctx, img('recap.png'), zoom=z, px=0.42, alpha=a)
    # desaturate + darken
    ctx.set_operator(cairo.OPERATOR_HSL_SATURATION); ctx.set_source_rgba(0.5, 0.5, 0.5, 0.85); ctx.paint()
    ctx.set_operator(cairo.OPERATOR_OVER)
    ctx.set_source_rgba(0.02, 0.03, 0.07, 0.35 + 0.35 * seg(lt, 0.9, 1.8)); ctx.paint()
    vignette(ctx, 0.9)
    draw_text(ctx, 'TREASURE HUNTERS', W / 2, 520, 62, face='InterB', fill='#e8eef8', track=0.32,
              alpha=seg(lt, 0.15, 0.5) * (1 - seg(lt, 1.55, 1.8)))
    draw_text(ctx, 'FINAL DAY  ·  17:20 – 19:20', W / 2, 600, 36, face='InterB', fill='#9fb0c8', track=0.25,
              alpha=seg(lt, 0.35, 0.7) * (1 - seg(lt, 1.55, 1.8)))


def s_season_over(ctx, t):
    lt = t - DROP1
    full = 1 - seg(lt, 0.05, 0.35)
    z = 1.25 - 0.1 * eo(seg(lt, 0, 0.6)) + 0.02 * beat_env(t)
    cover_img(ctx, img('recap.png'), zoom=z, px=0.42)
    ctx.set_operator(cairo.OPERATOR_HSL_SATURATION); ctx.set_source_rgba(0.5, 0.5, 0.5, 1 - full); ctx.paint()
    ctx.set_operator(cairo.OPERATOR_OVER)
    ctx.set_source_rgba(0.05, 0.0, 0.02, 0.55 * (1 - full)); ctx.paint()
    radial(ctx, W / 2, 900, 1000, '#ff1f3d', 0.25 * (1 - full) * (0.7 + 0.3 * beat_env(t)))
    vignette(ctx, 0.9)
    # sinking grey token
    yy = 1300 + lt * 120
    token(ctx, W / 2, yy, 170, grey=True, alpha=0.5 * seg(lt, 0.4, 1.0), rot=lt * 0.4)
    p1 = seg(lt, 0.0, 0.08)
    s1 = 1 + 0.7 * (1 - back(seg(lt, 0, 0.25)))
    ctx.save(); ctx.translate(W / 2, 690); ctx.scale(s1, s1)
    draw_text(ctx, 'SEASON', 0, 0, 250, fill='#ffffff', stroke='#000000', sw=16, glow='#ff2340', glow_w=50,
              glow_a=0.6, shadow=12, alpha=p1, track=0.06, rgb=4 * beat_env(t))
    ctx.restore()
    p2 = seg(lt, 0.59, 0.66)
    s2 = 1 + 0.9 * (1 - back(seg(lt, 0.59, 0.85)))
    ctx.save(); ctx.translate(W / 2, 960); ctx.scale(s2, s2)
    draw_text(ctx, 'OVER', 0, 0, 360, fill='#ff2340', stroke='#000000', sw=18, glow='#ff2340', glow_w=60,
              glow_a=0.7, shadow=14, alpha=p2, track=0.04, rgb=6 * beat_env(t))
    ctx.restore()


def s_notbroken1(ctx, t):
    lt = t - 24.18
    vgrad(ctx, ((0, '#040006'), (1, '#16030a')))
    radial(ctx, W / 2, 900, 800, '#ff1f3d', 0.12 + 0.06 * beat_env(t))
    dust(ctx, t, 60, '#ff8a9a', 0.25, 3, 20)
    fade = 1 - seg(t, 28.35, 28.95)
    glitch = 8 if (int(t * 15) % 7 == 0) else 2
    words = [("I", 24.18, 520, 170), ("AM", 24.46, 690, 200), ("NOT", 25.02, 900, 270)]
    for w, ta, y, size in words:
        p = seg(t, ta, ta + 0.06)
        if p <= 0:
            continue
        s = 1 + 0.5 * (1 - back(seg(t, ta, ta + 0.2)))
        ctx.save(); ctx.translate(W / 2 + (rnd(int(t * 20), 5) - 0.5) * glitch, y); ctx.scale(s, s)
        draw_text(ctx, w, 0, 0, size, fill='#f2f2f2', stroke='#000000', sw=12, alpha=p * fade, rgb=glitch,
                  glow='#ff2340', glow_w=30, glow_a=0.4)
        ctx.restore()
    # BROKEN breaks apart
    p = seg(t, 26.4, 26.46)
    if p > 0:
        bp = eo(seg(t, 26.5, 28.6))
        size = 290; y = 1180
        for half in (0, 1):
            ctx.save()
            # diagonal clip halves
            if half == 0:
                ctx.move_to(-100, -100); ctx.line_to(W * 0.58, -100); ctx.line_to(W * 0.42, H + 100); ctx.line_to(-100, H + 100)
            else:
                ctx.move_to(W * 0.58, -100); ctx.line_to(W + 100, -100); ctx.line_to(W + 100, H + 100); ctx.line_to(W * 0.42, H + 100)
            ctx.close_path(); ctx.clip()
            dx = (-1 if half == 0 else 1) * 70 * bp; dy = (40 if half == 0 else -30) * bp
            rr = (-0.06 if half == 0 else 0.05) * bp
            ctx.translate(W / 2 + dx, y + dy); ctx.rotate(rr)
            s = 1 + 0.6 * (1 - back(seg(t, 26.4, 26.6)))
            ctx.scale(s, s)
            draw_text(ctx, 'BROKEN', 0, 0, size, fill='#ff2340', stroke='#000000', sw=16, alpha=p * fade, rgb=glitch,
                      glow='#ff2340', glow_w=50, glow_a=0.6, shadow=12)
            ctx.restore()
        draw_cracks(ctx, CR_BROKEN, W / 2, 1180, eo(seg(t, 26.4, 26.8)), '#ffffff', 0.8 * fade, 3.5)
    ctx.set_source_rgba(0, 0, 0, seg(t, 28.5, 29.0)); ctx.paint()


# ---------------------------------------------------------------- scenes (loop 2: the comeback)
def s_listen(ctx, t):
    lt = t - L
    vgrad(ctx, ((0, '#000000'), (1, '#000000')))
    p = eio(seg(lt, 0.3, 1.5))
    hb = math.exp(-((lt - 0.43) % 0.95) * 6) if lt > 0.43 else 0
    w = W * p
    radial(ctx, W / 2, 1100, 300 + 600 * p, '#ff9a5a', 0.15 * p + 0.1 * hb)
    ctx.rectangle(W / 2 - w / 2, 1098, w, 4); ctx.set_source_rgba(1, 0.85, 0.65, 0.9 * seg(lt, 0.3, 0.5)); ctx.fill()


def sky(ctx, k):
    vgrad(ctx, ((0, mix('#020512', '#2b1a6a', k)), (0.35, mix('#060c26', '#a8407a', k)),
                (0.55, mix('#0c1640', '#ff7a4a', k)), (0.575, mix('#1a2050', '#ffd27a', k))))


def s_sunrise(ctx, t):
    k = eio(seg(t, L + 3.27, L + 6.3))
    base = 1100
    sky(ctx, k)
    ctx.set_source_rgba(1, 1, 1, 0.7 * (1 - k))
    for i in range(80):
        ctx.arc(rnd(i, 100) * W, rnd(i, 101) * 900, 1 + rnd(i, 102) * 1.8, 0, TAU); ctx.new_sub_path()
    ctx.fill()
    sun_y = base + 120 - 330 * eo(seg(t, L + 3.4, L + 7.6))
    rays(ctx, W / 2, sun_y, 18, t * 0.06, '#ffd27a', 0.18 * k, 1500, 0.05)
    radial(ctx, W / 2, sun_y, 700, '#ffb35a', 0.2 + 0.4 * k)
    ctx.save(); ctx.rectangle(-100, -100, W + 200, base + 100); ctx.clip()
    ctx.arc(W / 2, sun_y, 120, 0, TAU); ctx.set_source_rgba(1, 0.95, 0.8, 0.3 + 0.7 * k); ctx.fill()
    ctx.restore()
    for i in range(6):
        cloud_puff(ctx, (i * 230 + t * 18) % 1500 - 200, 380 + i * 70, 160, 0.10 * k, '#ffc0a0')
    island_side(ctx, t, base, seg(t, L + 4.95, L + 6.2), warm=k)
    sea(ctx, t, base, W / 2, warm=k)
    # LOSERS QUIT. / YOU DON'T.
    dim = seg(t, L + 1.6, L + 1.7) * (1 - seg(t, L + 2.95, L + 3.1))
    if dim > 0:
        ctx.set_source_rgba(0, 0, 0, 0.45 * dim); ctx.paint()
    slam(ctx, 'LOSERS', t, L + 1.67, 620, 240, out=L + 2.95, fill='#aab2c4', stroke='#000000', sw=14, shadow=10,
         track=0.04)
    slam(ctx, 'QUIT.', t, L + 2.23, 880, 330, out=L + 2.95, fill='#ff2340', stroke='#000000', sw=16, shadow=12,
         glow='#ff2340', glow_w=40, glow_a=0.5, track=0.04)
    ring(ctx, W / 2, 900, seg(t, L + 3.27, L + 4.0), 1000, '#ffe9a0', 60)
    slam(ctx, 'YOU', t, L + 3.03, 640, 260, out=L + 4.25, fill='#ffffff', stroke='#000000', sw=14, shadow=10,
         glow='#ffffff', glow_w=30, glow_a=0.4)
    slam(ctx, "DON'T.", t, L + 3.27, 920, 340, out=L + 4.25, grad=gold(-150, 150), stroke='#2a0f00', sw=18,
         shadow=14, glow='#ffc21f', glow_w=60, glow_a=0.6, track=0.03)
    # time-lapse clock -> TOMORROW
    cp = seg(t, L + 4.25, L + 5.0)
    if t > L + 4.25:
        mins = int(19 * 60 + 20 + cp * (11 * 60 + 40)) % (24 * 60)
        ca = seg(t, L + 4.25, L + 4.35) * (1 - seg(t, L + 5.05, L + 5.15))
        seven(ctx, '%02d:%02d' % (mins // 60, mins % 60), W / 2, 380, 150, '#fff1dc' if cp >= 1 else '#ff9a7a', ca)
        draw_text(ctx, 'TOMORROW', W / 2, 520, 54, face='InterB', fill='#ffe9c8', track=0.45,
                  alpha=seg(t, L + 4.41, L + 4.6) * ca)
    slam(ctx, 'NEW CHAPTER', t, L + 5.15, 420, 165, fill='#ffffff', stroke='#2a0f3a', sw=14, glow='#ffb35a',
         glow_w=45, glow_a=0.6, shadow=10, track=0.04)
    embers(ctx, t, 30, '#ffd27a', 0.6 * k, 7, 120, 3)


def grid_floor(ctx, t, color, a, horizon=980):
    ctx.save(); ctx.rectangle(-100, horizon, W + 200, H); ctx.clip()
    ctx.set_line_width(2.5)
    for i in range(-14, 15):
        ctx.move_to(W / 2 + i * 30, horizon); ctx.line_to(W / 2 + i * 260, H + 100)
    for j in range(16):
        z = (j + (t * 1.6) % 1) / 16
        y = horizon + (H - horizon + 200) * z * z
        ctx.move_to(-100, y); ctx.line_to(W + 100, y)
    g = cairo.LinearGradient(0, horizon, 0, H)
    g.add_color_stop_rgba(0, *hexc(color, 0)); g.add_color_stop_rgba(1, *hexc(color, a))
    ctx.set_source(g); ctx.stroke(); ctx.restore()


def eight_path(ctx, cx, cy, h):
    r1 = h * 0.21; r2 = h * 0.26
    ctx.new_sub_path(); ctx.arc(cx, cy - h * 0.24, r1, 0, TAU)
    ctx.new_sub_path(); ctx.arc(cx, cy + h * 0.22, r2, 0, TAU)


def s_chapter_teaser(ctx, t):
    lt = t - (L + 7.60)
    vgrad(ctx, ((0, '#05020f'), (0.5, '#1a0b3a'), (1, '#0a0420')))
    radial(ctx, W / 2, 780, 900, '#7a3cff', 0.25)
    grid_floor(ctx, t, '#b06bff', 0.6)
    rays(ctx, W / 2, 780, 12, -t * 0.2, '#ffcf3f', 0.12 * seg(lt, 0, 0.5), 1500)
    out = seg(t, L + 9.45, L + 9.75)
    if out < 1:
        ctx.save(); ctx.translate(W / 2, 780); s = 1 + 2.5 * ei(out) + 0.03 * beat_env(t); ctx.scale(s, s)
        ctx.translate(-W / 2, -780)
        draw_text(ctx, 'CHAPTER', W / 2, 420, 92, face='InterB', grad=gold(380, 460), track=0.5,
                  alpha=seg(t, L + 7.75, L + 7.95) * (1 - out))
        ctx.new_path(); text_path(ctx, '8', W / 2, 800, 640)
        path = ctx.copy_path(); ctx.new_path()
        dp = eo(seg(t, L + 7.75, L + 8.35))
        ctx.append_path(path); ctx.set_dash([dp * 2600 + 1, 4000]); ctx.set_line_width(14)
        ctx.set_source_rgba(*hexc('#ffe066', 1 - out)); ctx.stroke()
        ctx.set_dash([])
        if dp > 0.95:
            ctx.append_path(path); ctx.set_source(gold(500, 1100, 0.9 * seg(t, L + 7.98, L + 8.1) * (1 - out)))
            ctx.fill()
        ring(ctx, W / 2, 800, seg(t, L + 7.98, L + 8.7), 900, '#ffe066', 50)
        ctx.restore()
        # NEW MAP: mini island under the 8
        mp = seg(t, L + 8.62, L + 8.75) * (1 - out)
        if mp > 0:
            island_top(ctx, W / 2, 1290, 150 * (0.6 + 0.4 * back(seg(t, L + 8.62, L + 8.9))), t * 0.3, t, mp)
            slam(ctx, 'NEW MAP', t, L + 8.62, 1520, 130, fill='#ffffff', stroke='#1a0b3a', sw=12, glow='#3ad7ff',
                 glow_w=35, glow_a=0.6, shadow=8)
    tp = seg(t, L + 9.6, L + 9.95)
    if tp > 0:
        y = 860 + 700 * (1 - back(tp))
        for i, sx in enumerate((-1, 1)):
            an = math.sin(t * 1.5 + i * 2) * 0.35
            ctx.save(); ctx.translate(W / 2 + sx * 420, -50); ctx.rotate(sx * -0.35 + an)
            g = cairo.LinearGradient(0, 0, 0, 1400)
            g.add_color_stop_rgba(0, 1, 0.95, 0.8, 0.35 * tp); g.add_color_stop_rgba(1, 1, 0.95, 0.8, 0)
            ctx.move_to(-20, 0); ctx.line_to(20, 0); ctx.line_to(260, 1400); ctx.line_to(-260, 1400); ctx.close_path()
            ctx.set_source(g); ctx.fill(); ctx.restore()
        radial(ctx, W / 2, y, 500, '#ffc21f', 0.45 * tp)
        trophy(ctx, W / 2, y, 330, t, tp)
        slam(ctx, 'NEW TOURNAMENTS', t, L + 9.74, 330, 100, out=L + 10.75, fill='#ffffff', glow='#b06bff', glow_w=30,
             glow_a=0.6, track=0.04, stroke='#1a0b3a', sw=10)
        slam(ctx, 'NEW CHANCES', t, L + 10.86, 330, 115, grad=gold(-50, 50), stroke='#2a0f3a', sw=10,
             glow='#ffc21f', glow_w=35, glow_a=0.5, track=0.04)
        confetti(ctx, t, L + 9.74, 70, 5)
    embers(ctx, t, 26, '#ffcf3f', 0.6, 9, 200, 3)


def s_skydive(ctx, t):
    lt = t - (L + 12.10)
    vgrad(ctx, ((0, '#3aa0e8'), (1, '#8ad8ff')))
    R = 300 * math.exp(lt * 0.17)
    island_top(ctx, W / 2 + math.sin(lt * 0.5) * 30, 980, R, lt * 0.12, t)
    for i in range(14):
        ph = (rnd(i, 120) + lt * 0.45) % 1
        an = rnd(i, 121) * TAU
        d = 60 + ph ** 2.2 * 1500
        x = W / 2 + math.cos(an) * d; y = 960 + math.sin(an) * d * 1.3
        cloud_puff(ctx, x, y, 80 + ph * 420, 0.28 * math.sin(ph * math.pi), '#ffffff')
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    for i in range(70):
        an = rnd(i, 130) * TAU
        ph = (rnd(i, 131) + lt * 1.6) % 1
        d0 = 200 + ph * 1300; d1 = d0 + 80 + ph * 300
        ctx.move_to(W / 2 + math.cos(an) * d0, 960 + math.sin(an) * d0 * 1.3)
        ctx.line_to(W / 2 + math.cos(an) * d1, 960 + math.sin(an) * d1 * 1.3)
    ctx.set_line_width(3); ctx.set_source_rgba(1, 1, 1, 0.45); ctx.stroke()
    # readability for captions
    g = cairo.LinearGradient(0, 1250, 0, H)
    g.add_color_stop_rgba(0, 0, 0, 0.1, 0); g.add_color_stop_rgba(1, 0, 0, 0.1, 0.45)
    ctx.set_source(g); ctx.paint()
    slam(ctx, 'DROP IN', t, L + 16.7, 560, 260, out=L + 18.95, fill='#ffffff', stroke='#0a3a7a', sw=16,
         glow='#3ad7ff', glow_w=50, glow_a=0.7, shadow=12, track=0.04)
    dk = seg(t, L + 18.9, DROP2)
    if dk > 0:
        ctx.set_source_rgba(0.02, 0.01, 0.08, 0.8 * dk); ctx.paint()
        for i, n in enumerate(('3', '2', '1')):
            ta = DROP2 - 1.777 + i * 0.5925
            if ta <= t < ta + 0.5925:
                q = seg(t, ta, ta + 0.5925)
                ring(ctx, W / 2, 860, q, 700, '#ffcf3f', 40)
                s = 1.6 - 0.6 * eo(q * 3) + 0.2 * q
                ctx.save(); ctx.translate(W / 2, 860); ctx.scale(s, s)
                draw_text(ctx, n, 0, 0, 620, grad=gold(-300, 300), stroke='#2a0f00', sw=20, glow='#ffc21f', glow_w=70,
                          glow_a=0.7, shadow=14)
                ctx.restore()
        ctx.set_source_rgba(1, 1, 1, 0.5 * ei(seg(t, DROP2 - 0.45, DROP2))); ctx.paint()


def golden_world(ctx, t, brightness=1.0):
    base = 1220
    sky(ctx, 1.0)
    sun_y = 700
    rays(ctx, W / 2, sun_y, 22, t * 0.12, '#ffe2a0', 0.22, 1700, 0.05)
    radial(ctx, W / 2, sun_y, 800, '#ffc25a', 0.6)
    ctx.arc(W / 2, sun_y, 130, 0, TAU); ctx.set_source_rgba(1, 0.97, 0.85, 1); ctx.fill()
    for i in range(6):
        cloud_puff(ctx, (i * 230 + t * 25) % 1500 - 200, 320 + i * 80, 170, 0.12, '#ffd0b0')
    island_side(ctx, t, base, 1.0, warm=1.0)
    sea(ctx, t, base, W / 2, warm=1.0)
    if brightness < 1:
        ctx.set_source_rgba(0.03, 0.01, 0.08, 1 - brightness); ctx.paint()


def s_reveal(ctx, t):
    lt = t - DROP2
    golden_world(ctx, t, 0.55)
    radial(ctx, W / 2, 780, 900, '#ffcf3f', 0.25 + 0.15 * beat_env(t))
    for b in BEATS:
        if DROP2 - 0.01 <= b <= t < b + 0.8:
            ring(ctx, W / 2, 800, (t - b) / 0.8, 1100, '#fff1c0', 30 if b > DROP2 + 0.1 else 70)
    burst(ctx, seg(lt, 0, 1.6), W / 2, 800, 140, ['#ffd23a', '#ffffff', '#ff9f1a', '#fff3b0'], 7, 1100, 12, 500)
    s = 1 + 0.35 * (1 - back(seg(lt, 0, 0.35))) + 0.03 * beat_env(t)
    ctx.save(); ctx.translate(W / 2, 800); ctx.scale(s, s); ctx.translate(-W / 2, -800)
    draw_text(ctx, 'CHAPTER', W / 2, 380, 120, grad=chrome(330, 430), stroke='#1a0b3a', sw=10, glow='#ffffff',
              glow_w=30, glow_a=0.5, track=0.35, shadow=8)
    draw_text(ctx, '8', W / 2, 820, 760, grad=gold(450, 1190), stroke='#3a1800', sw=24, glow='#ffc21f', glow_w=90,
              glow_a=0.7, shadow=18, rgb=10 * math.exp(-lt * 4))
    ctx.restore()
    # token shatters on "gone"
    tg = DROP2 + 0.89
    if DROP2 + 0.5 < t < tg + 1.5:
        a = seg(t, DROP2 + 0.5, DROP2 + 0.8)
        if t < tg:
            token(ctx, W / 2, 1260, 120, grey=True, alpha=a, rot=math.sin(t * 3) * 0.1)
        else:
            p = seg(t, tg, tg + 1.4)
            burst(ctx, p, W / 2, 1260, 70, ['#9aa3b5', '#c9d2e3', '#6a6f7a'], 12, 500, 9, 900)
    embers(ctx, t, 40, '#ffd27a', 0.8, 13, 260, 4)


def s_notbroken2(ctx, t):
    lt = t - (L + 24.18)
    golden_world(ctx, t, 0.45)
    radial(ctx, W / 2, 900, 900, '#ffcf3f', 0.25 + 0.2 * beat_env(t))
    embers(ctx, t, 50, '#ffd27a', 0.9, 17, 300, 4)
    words = [('I AM', L + 24.18, 560, 220), ('NOT', L + 25.02, 840, 360), ('BROKEN', L + 26.4, 1160, 270)]
    for i, (w, ta, y, size) in enumerate(words):
        p = seg(t, ta, ta + 0.05)
        if p <= 0:
            continue
        ring(ctx, W / 2, y, seg(t, ta, ta + 0.7), 900, '#fff1c0', 50)
        s = 1 + 0.9 * (1 - back(seg(t, ta, ta + 0.25))) + 0.03 * beat_env(t)
        ctx.save(); ctx.translate(W / 2, y); ctx.scale(s, s)
        draw_text(ctx, w, 0, 0, size, grad=gold(-size * 0.4, size * 0.4), stroke='#2a0f00', sw=18, glow='#ffc21f',
                  glow_w=60, glow_a=0.6, shadow=14, track=0.03, rgb=8 * math.exp(-(t - ta) * 6))
        ctx.restore()
    burst(ctx, seg(t, L + 26.4, L + 28.2), W / 2, 1160, 160, ['#ffd23a', '#ffffff', '#ff4fa3', '#3ad7ff'], 21, 1200, 12, 700)
    confetti(ctx, t, L + 26.4, 110, 8)


def s_end(ctx, t):
    lt = t - (2 * L - 0.45)
    golden_world(ctx, t, 0.5 - 0.2 * seg(lt, 0, 3))
    embers(ctx, t, 40, '#ffd27a', 0.7, 19, 160, 4)
    a = seg(lt, 0.1, 0.5)
    s = 1 + 0.2 * (1 - eo(seg(lt, 0.1, 0.8)))
    ctx.save(); ctx.translate(W / 2, 760); ctx.scale(s, s); ctx.translate(-W / 2, -760)
    draw_text(ctx, 'CHAPTER', W / 2, 520, 90, grad=chrome(480, 560), track=0.35, alpha=a, glow='#ffffff', glow_w=20,
              glow_a=0.4, stroke='#1a0b3a', sw=8)
    draw_text(ctx, '8', W / 2, 820, 520, grad=gold(560, 1080), stroke='#3a1800', sw=18, glow='#ffc21f', glow_w=60,
              glow_a=0.6, alpha=a, shadow=14)
    ctx.restore()
    draw_text(ctx, 'NEW MAP  ·  NEW TOURNAMENTS  ·  NEW CHANCES', W / 2, 1150, 27, face='InterB', fill='#fff1dc',
              track=0.12, alpha=seg(lt, 0.6, 1.0))


def rrect(ctx, x, y, w, h, r):
    ctx.new_sub_path()
    ctx.arc(x + w - r, y + r, r, -math.pi / 2, 0); ctx.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    ctx.arc(x + r, y + h - r, r, math.pi / 2, math.pi); ctx.arc(x + r, y + r, r, math.pi, 1.5 * math.pi)
    ctx.close_path()




FEED = [('@sweaty.zayn', '2.4K', 16.14, 470), ('@kxng_builds', '8.1K', 16.86, 690), ('@lil.nocap', '931', 17.46, 910)]




def post_card(ctx, x, y, name, likes, t, ta, grey, idx):
    w, h = 920, 180
    ctx.save(); ctx.translate(x, y)
    rrect(ctx, -w / 2 + 6, -h / 2 + 10, w, h, 34); ctx.set_source_rgba(0, 0, 0, 0.45); ctx.fill()
    rrect(ctx, -w / 2, -h / 2, w, h, 34)
    g = cairo.LinearGradient(0, -h / 2, 0, h / 2)
    g.add_color_stop_rgba(0, *hexc('#1d2440', 0.92)); g.add_color_stop_rgba(1, *hexc('#11152a', 0.92))
    ctx.set_source(g); ctx.fill_preserve()
    ctx.set_line_width(3); ctx.set_source_rgba(*hexc('#ffcf3f', 0.55 * (1 - grey) + 0.15)); ctx.stroke()
    # avatar
    ax = -w / 2 + 95
    ag = cairo.LinearGradient(ax - 55, -55, ax + 55, 55)
    cols = [('#ff4fa3', '#7a3cff'), ('#3ad7ff', '#2a5bff'), ('#8cff5a', '#00a36c')][idx % 3]
    ag.add_color_stop_rgba(0, *hexc(cols[0])); ag.add_color_stop_rgba(1, *hexc(cols[1]))
    ctx.arc(ax, 0, 56, 0, TAU); ctx.set_source(ag); ctx.fill()
    draw_text(ctx, name[1].upper(), ax, 0, 60, fill='#ffffff')
    draw_text(ctx, name, ax + 85, -38, 44, face='InterB', fill='#ffffff', anchor=0)
    draw_text(ctx, 'pulled the PIRATE TOKEN', ax + 85, 18, 40, face='InterB', fill='#ffcf3f', anchor=0)
    # likes
    lk = likes
    draw_text(ctx, '♥ ' + lk, ax + 85, 66, 32, face='InterB', fill='#ff4f7a', anchor=0)
    token(ctx, w / 2 - 95, 0, 72, grey=False, rot=math.sin(t * 2 + idx) * 0.15)
    ctx.restore()
    if grey > 0:
        ctx.save(); ctx.translate(x, y); rrect(ctx, -w / 2, -h / 2, w, h, 34)
        ctx.set_source_rgba(0.02, 0.02, 0.05, 0.6 * grey); ctx.fill(); ctx.restore()




def s_feed(ctx, t):
    lt = t - 16.0
    cover_img(ctx, img('recap.png'), zoom=1.3 + lt * 0.03, px=0.42)
    ctx.set_source_rgba(0.02, 0.03, 0.08, 0.78); ctx.paint()
    radial(ctx, W / 2, 700, 900, '#ffcf3f', 0.10)
    dust(ctx, t, 40, '#ffcf3f', 0.25, 9, 30)
    grey = seg(t, 18.3, 18.5)
    for i, (name, likes, ta, y) in enumerate(FEED):
        p = seg(t, ta - 0.08, ta + 0.22)
        if p <= 0:
            continue
        x = W / 2 + 1100 * (1 - back(p, 1.5))
        post_card(ctx, x, y, name, likes, t, ta, grey, i)
    # YOU card
    p = seg(t, 18.3, 18.42)
    if p > 0:
        s = 1 + 0.6 * (1 - back(seg(t, 18.3, 18.55)))
        ctx.save(); ctx.translate(W / 2, 1170); ctx.rotate(-0.04); ctx.scale(s, s)
        w, h = 920, 190
        rrect(ctx, -w / 2, -h / 2, w, h, 34); ctx.set_source_rgba(*hexc('#2a0710', 0.95 * p)); ctx.fill_preserve()
        ctx.set_line_width(5); ctx.set_source_rgba(*hexc('#ff2340', p)); ctx.stroke()
        draw_text(ctx, 'YOU', -w / 2 + 60, -30, 70, fill='#ffffff', anchor=0, alpha=p)
        draw_text(ctx, '0 / 1  ·  NOT OBTAINED', -w / 2 + 60, 45, 40, face='InterB', fill='#ff5a70', anchor=0, alpha=p)
        token(ctx, w / 2 - 95, 0, 72, grey=True, alpha=p)
        ctx.restore()




def s_hurt(ctx, t):
    lt = t - 24.18
    z = 1.0 + lt * 0.03
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2)
    vgrad(ctx, ((0, '#010207'), (0.6, '#070b18'), (1, '#0b1124')))
    radial(ctx, W / 2, 250, 900, '#6f9bd8', 0.10)
    # wet ground
    ctx.rectangle(-200, 1150, W + 400, H); g = cairo.LinearGradient(0, 1150, 0, H)
    g.add_color_stop_rgba(0, *hexc('#0d1428')); g.add_color_stop_rgba(1, *hexc('#03050c')); ctx.set_source(g); ctx.fill()
    # puddle + ripples
    ctx.save(); ctx.translate(W / 2, 1330); ctx.scale(1, 0.28)
    radial(ctx, 0, 0, 520, '#5a7ab0', 0.25)
    for k in range(8):
        ph = (lt * 0.9 + rnd(k, 140)) % 1
        x = (rnd(k, 141) - 0.5) * 700; r = 30 + ph * 260
        ctx.set_line_width(5); ctx.set_source_rgba(0.7, 0.85, 1, 0.35 * (1 - ph))
        ctx.arc(x, (rnd(k, 142) - 0.5) * 400, r, 0, TAU); ctx.stroke()
    ctx.restore()
    # grey token lying in the puddle
    ctx.save(); ctx.translate(W / 2, 1290); ctx.scale(1, 0.42)
    token(ctx, 0, 0, 260, grey=True, alpha=0.9)
    ctx.restore()
    ctx.save(); ctx.translate(W / 2, 1380); ctx.scale(1, -0.25)
    token(ctx, 0, 0, 260, grey=True, alpha=0.18)
    ctx.restore()
    rain(ctx, t, 260, 0.30, 1.1)
    ctx.restore()
    vignette(ctx, 0.85)
    ctx.set_source_rgba(0, 0, 0, seg(t, 28.4, 29.0)); ctx.paint()




def slam(ctx, txt, t, ta, y, size, out=None, **kw):
    p = seg(t, ta - 0.02, ta + 0.04)
    if p <= 0:
        return
    a = p * (1 - seg(t, out, out + 0.15) if out else 1)
    if a <= 0:
        return
    s = 1 + 0.7 * (1 - back(seg(t, ta - 0.02, ta + 0.22)))
    if out:
        s *= 1 + 0.5 * ei(seg(t, out, out + 0.15))
    ctx.save(); ctx.translate(W / 2, y); ctx.scale(s, s)
    draw_text(ctx, txt, 0, 0, size, alpha=a, **kw)
    ctx.restore()




def s_getup(ctx, t):
    golden_world(ctx, t, 0.45)
    radial(ctx, W / 2, 900, 900, '#ffcf3f', 0.25 + 0.2 * beat_env(t))
    embers(ctx, t, 50, '#ffd27a', 0.9, 17, 300, 4)
    words = [('GET UP.', L + 24.38, 560, 250), ('DROP IN.', L + 25.1, 860, 270), ('WIN.', L + 26.22, 1200, 430)]
    for i, (w, ta, y, size) in enumerate(words):
        if t < ta - 0.02:
            continue
        ring(ctx, W / 2, y, seg(t, ta, ta + 0.7), 900, '#fff1c0', 50)
        slam(ctx, w, t, ta, y, size, grad=gold(-size * 0.4, size * 0.4), stroke='#2a0f00', sw=18, glow='#ffc21f',
             glow_w=60, glow_a=0.6, shadow=14, track=0.03, rgb=8 * math.exp(-(t - ta) * 6))
    burst(ctx, seg(t, L + 26.22, L + 28.0), W / 2, 1200, 160, ['#ffd23a', '#ffffff', '#ff4fa3', '#3ad7ff'], 21, 1200, 12, 700)
    confetti(ctx, t, L + 26.22, 110, 8)


SCENES = [
    (0.0, 3.0, s_over), (3.0, 4.30, s_token), (4.30, 8.0, s_ten), (8.0, 11.75, s_chests),
    (11.75, 13.93, s_ceiling), (13.93, 16.0, s_falling), (16.0, 19.2, s_feed), (19.2, DROP1, s_recap),
    (DROP1, 24.18, s_season_over), (24.18, L, s_hurt),
    (L, L + 1.5, s_listen), (L + 1.5, L + 7.60, s_sunrise), (L + 7.60, L + 12.10, s_chapter_teaser),
    (L + 12.10, DROP2, s_skydive), (DROP2, L + 24.0, s_reveal), (L + 24.0, 2 * L - 0.45, s_getup),
    (2 * L - 0.45, END + 1, s_end),
]
CUTS = [s[0] for s in SCENES[1:]]
GLITCH_CUTS = [3.0, 4.30, 8.0, 11.75, 16.0, 19.2, 24.18, L + 7.60, L + 12.10]


# ---------------------------------------------------------------- envelopes
def beat_env(t):
    last = None
    for b in BEATS:
        if b <= t:
            last = b
        else:
            break
    return math.exp(-(t - last) * 9) if last is not None else 0.0


def hit_env(t, rate=9.0):
    e = 0.0
    for (ht, s, k) in HITS:
        if ht <= t < ht + 1.0:
            e = max(e, s * math.exp(-(t - ht) * rate))
    return e


def energy(t):
    """0 sad .. 1 hype — controls beat punch amount."""
    if t < DROP1:
        return 0.15
    if t < L:
        return 0.45
    if t < DROP2:
        return 0.3
    return 1.0


# ---------------------------------------------------------------- captions
def chunks():
    out = []  # list of (words[(text,t0,t1)], line)
    by_line = {}
    for w in VWORDS:
        by_line.setdefault(w[3], []).append(w)
    for li, ws in sorted(by_line.items()):
        cur = []
        for w in ws:
            cur.append(w)
            if w[0].endswith(('.', ',', '...')) or len(cur) == 3:
                out.append((cur, li)); cur = []
        if cur:
            out.append((cur, li))
    res = []
    for i, (ws, li) in enumerate(out):
        t0 = ws[0][1] - 0.05
        nxt = out[i + 1][0][0][1] - 0.05 if i + 1 < len(out) else 1e9
        t1 = min(ws[-1][2] + 0.45, nxt)
        res.append((ws, li, t0, t1))
    return res


CHUNKS = chunks()
HIDE_CAPTION_LINES = {0, 8, 9, 10, 13}   # lines shown as big scene text


def clean(w):
    w = w.upper().replace('...', '').rstrip('.,')
    return w


def captions(ctx, t):
    for ws, li, t0, t1 in CHUNKS:
        if not (t0 <= t < t1) or li in HIDE_CAPTION_LINES or any(w[0] == 'loser.' for w in ws):
            continue
        loop2 = ws[0][1] > L
        act = '#ffe14d' if loop2 else '#8ff4ff'
        size = 112
        y = 1500
        out = seg(t, t1 - 0.12, t1)
        words = [clean(w[0]) for w in ws]
        gap = size * 0.34
        widths = [text_w(ctx, w, size) for w in words]
        total = sum(widths) + gap * (len(words) - 1)
        sc_fit = min(1.0, 960 / total)
        x = W / 2 - total * sc_fit / 2
        tilt = (-0.035 if (CHUNKS.index((ws, li, t0, t1)) % 2) else 0.03)
        ctx.save(); ctx.translate(W / 2, y); ctx.rotate(tilt * (1 - seg(t, t0, t0 + 0.2)) * 0.6)
        ctx.scale(1 - 0.15 * out, 1 - 0.15 * out); ctx.translate(-W / 2, -y)
        for (w, tw0, tw1, _), txt, wd in zip(ws, words, widths):
            p = seg(t, tw0 - 0.06, tw0 + 0.02)
            if p > 0:
                active = tw0 - 0.06 <= t < tw1 + 0.08
                s = (0.55 + 0.45 * back(seg(t, tw0 - 0.06, tw0 + 0.12), 2.6)) * (1.07 if active else 1.0)
                cx = x + wd * sc_fit / 2
                ctx.save(); ctx.translate(cx, y - (10 if active else 0)); ctx.scale(s * sc_fit, s * sc_fit)
                draw_text(ctx, txt, 0, 0, size, fill=act if active else '#ffffff', stroke='#000000', sw=17,
                          glow=act if active else None, glow_w=28, glow_a=0.55, shadow=9, alpha=p * (1 - out))
                ctx.restore()
            x += (wd + gap) * sc_fit
        ctx.restore()


LYR_HIDE = [(15.6, 18.7), (24.1, L + 0.2), (L + 3.4, END + 1)]


def lyric_ticker(ctx, t):
    for a, b in LYR_HIDE:
        if a <= t < b:
            return
    lines = {}
    for w in LYRICS:
        lines.setdefault(w[3], []).append(w)
    for lid, ws in lines.items():
        t0 = ws[0][1] - 0.25; t1 = ws[-1][2] + 0.5
        if not (t0 <= t < t1):
            continue
        a = seg(t, t0, t0 + 0.25) * (1 - seg(t, t1 - 0.3, t1))
        size = 40
        txts = [w[0].lower() for w in ws]
        setfont(ctx, 'InterI', size)
        sp = ctx.text_extents(' ').x_advance
        widths = [ctx.text_extents(x).x_advance for x in txts]
        total = sum(widths) + sp * (len(txts) - 1)
        x = W / 2 - total / 2; y = 290
        ctx.set_source_rgba(1, 1, 1, 0.35 * a)
        ctx.rectangle(W / 2 - total / 2 - 70, y - 2, 40, 2); ctx.rectangle(W / 2 + total / 2 + 30, y - 2, 40, 2); ctx.fill()
        for (w, s0, s1, _), tx, wd in zip(ws, txts, widths):
            sung = t >= s0
            cur = s0 <= t < s1 + 0.1
            aa = a * (1.0 if cur else 0.75 if sung else 0.28)
            ctx.move_to(x, y + 14); ctx.text_path(tx)
            if cur:
                ctx.set_line_width(6); ctx.set_source_rgba(1, 1, 1, 0.18 * a); ctx.stroke_preserve()
            ctx.set_source_rgba(1, 1, 1, aa); ctx.fill()
            x += wd + sp


# ---------------------------------------------------------------- frame + post
NOISE = []


def noise_surfaces():
    if not NOISE:
        rng = np.random.default_rng(1)
        for i in range(6):
            n = rng.integers(0, 255, (H, W), dtype=np.uint8)
            a = np.full((H, W), 255, np.uint8)
            arr = np.dstack([n, n, n, a]).copy()
            s = cairo.ImageSurface.create_for_data(bytearray(arr.tobytes()), cairo.FORMAT_ARGB32, W, H, W * 4)
            NOISE.append(s)
    return NOISE


def scene_at(t):
    for a, b, f in SCENES:
        if a <= t < b:
            return f
    return SCENES[-1][2]


def draw_frame(surf, t, fi):
    ctx = cairo.Context(surf)
    ctx.scale(S, S)
    # camera
    he = hit_env(t)
    be = beat_env(t)
    en = energy(t)
    zoom = 1 + 0.035 * be * en + 0.05 * he
    sx = (rnd(fi, 200) - 0.5) * 2 * 26 * he
    sy = (rnd(fi, 201) - 0.5) * 2 * 26 * he
    rot = (rnd(fi, 202) - 0.5) * 0.02 * he
    ctx.save()
    ctx.translate(W / 2 + sx, H / 2 + sy); ctx.rotate(rot); ctx.scale(zoom, zoom); ctx.translate(-W / 2, -H / 2)
    scene_at(t)(ctx, t)
    ctx.restore()
    # overlays (light leak)
    if t > L:
        ctx.set_operator(cairo.OPERATOR_ADD)
        radial(ctx, 100 + math.sin(t * 0.7) * 200, 300, 700, '#ff6a3a', 0.10)
        radial(ctx, 1000, 1500 + math.cos(t * 0.5) * 200, 700, '#ff3aa0', 0.07)
        ctx.set_operator(cairo.OPERATOR_OVER)
    # text layers with partial shake
    ctx.save(); ctx.translate(sx * 0.4, sy * 0.4)
    captions(ctx, t)
    ctx.restore()
    # flashes
    fl = 0.0; fcol = (1, 1, 1)
    for (ht, s, k) in HITS:
        if k in ('drop', 'boom', 'shatter', 'stamp') and ht <= t < ht + 0.4:
            fl = max(fl, s * (1 - (t - ht) / 0.4) ** 2 * (0.9 if k == 'drop' else 0.45))
            if t < L and k in ('boom', 'stamp'):
                fcol = (1, 0.15, 0.25)
    if fl > 0:
        ctx.set_source_rgba(*fcol, fl); ctx.paint()
    # end fade
    ctx.set_source_rgba(0, 0, 0, seg(t, END - 1.0, END - 0.1)); ctx.paint()
    ctx.set_source_rgba(0, 0, 0, 1 - seg(t, 0.0, 0.25)); ctx.paint()
    return he, be, en


def post(surf, t, he, be, en, fi):
    # bloom
    small = cairo.ImageSurface(cairo.FORMAT_ARGB32, RW // 8, RH // 8)
    c = cairo.Context(small); c.scale(1 / 8, 1 / 8); c.set_source_surface(surf, 0, 0)
    c.get_source().set_filter(cairo.FILTER_GOOD); c.paint()
    small.flush()
    a = np.ndarray((RH // 8, RW // 8, 4), np.uint8, small.get_data()).astype(np.float32) / 255
    lum = a[..., :3].max(axis=2, keepdims=True)
    b = a[..., :3] * np.clip((lum - 0.55) / 0.45, 0, 1)
    b = gaussian_filter(b, sigma=(9, 9, 0)) + 0.5 * gaussian_filter(b, sigma=(3, 3, 0))
    strength = 0.45 + 0.35 * (t > DROP2) + 0.25 * he
    b = np.clip(b * strength * 255, 0, 255).astype(np.uint8)
    bb = np.dstack([b, np.full(b.shape[:2], 255, np.uint8)]).copy()
    bs = cairo.ImageSurface.create_for_data(bytearray(bb.tobytes()), cairo.FORMAT_ARGB32, RW // 8, RH // 8, RW // 8 * 4)
    ctx = cairo.Context(surf)
    ctx.set_operator(cairo.OPERATOR_ADD)
    ctx.scale(8, 8); ctx.set_source_surface(bs, 0, 0); ctx.get_source().set_filter(cairo.FILTER_BILINEAR); ctx.paint()
    ctx = cairo.Context(surf)
    # grain
    ctx.scale(S, S)
    ctx.set_operator(cairo.OPERATOR_OVERLAY)
    ctx.set_source_surface(noise_surfaces()[fi % 6], 0, 0); ctx.paint_with_alpha(0.07)
    ctx.set_operator(cairo.OPERATOR_OVER)
    vignette(ctx, 0.45)
    surf.flush()
    # chromatic aberration + glitch
    ca = int(round(2 + 22 * he * (1.0 if t > DROP2 or t < L else 0.7)))
    gl = any(c_ <= t < c_ + 0.13 for c_ in GLITCH_CUTS) or (DROP1 <= t < DROP1 + 0.2) or (DROP2 <= t < DROP2 + 0.15)
    if ca >= 4 or gl:
        arr = np.ndarray((RH, RW, 4), np.uint8, surf.get_data())
        if ca >= 4:
            arr[..., 2] = np.roll(arr[..., 2], ca, axis=1)
            arr[..., 0] = np.roll(arr[..., 0], -ca, axis=1)
        if gl:
            for k in range(7):
                y0 = int(rnd(fi * 7 + k, 300) * RH); hh = int(40 + rnd(fi * 7 + k, 301) * 260)
                dx = int((rnd(fi * 7 + k, 302) - 0.5) * 260)
                arr[y0:y0 + hh] = np.roll(arr[y0:y0 + hh], dx, axis=1)
        surf.mark_dirty()


def render_frame(fi):
    t = fi / FPS
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, RW, RH)
    he, be, en = draw_frame(surf, t, fi)
    post(surf, t, he, be, en, fi)
    return surf


if __name__ == '__main__':
    if sys.argv[1] == 'still':
        t = float(sys.argv[2])
        s = render_frame(int(round(t * FPS)))
        s.write_to_png(sys.argv[3])
        sys.exit()
    a, b, out = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
    p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgra', '-s', f'{RW}x{RH}',
                          '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '16',
                          '-pix_fmt', 'yuv420p', '-threads', '2', out], stdin=subprocess.PIPE)
    for fi in range(a, b):
        s = render_frame(fi)
        p.stdin.write(bytes(s.get_data()))
        if fi % 30 == 0:
            print(out, fi, flush=True)
    p.stdin.close(); p.wait()
