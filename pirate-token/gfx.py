"""Drawing primitives for the Pirate Token video (pycairo, 1080x1920)."""
import cairo, math, random

W, H = 1080, 1920
TAU = math.pi * 2


def hexc(h, a=1.0):
    h = h.lstrip('#')
    return (int(h[0:2], 16) / 255, int(h[2:4], 16) / 255, int(h[4:6], 16) / 255, a)


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def ease_out_back(x, s=2.2):
    x = clamp(x) - 1
    return x * x * ((s + 1) * x + s) + 1


def ease_out(x):
    x = clamp(x)
    return 1 - (1 - x) ** 3


def ease_in(x):
    x = clamp(x)
    return x ** 3


def lerp(a, b, t):
    return a + (b - a) * t


# ---------------------------------------------------------------- backgrounds
def bg_gradient(ctx, top, bottom):
    g = cairo.LinearGradient(0, 0, 0, H)
    g.add_color_stop_rgba(0, *hexc(top))
    g.add_color_stop_rgba(1, *hexc(bottom))
    ctx.set_source(g)
    ctx.paint()


def rays(ctx, cx, cy, t, color='#ffffff', alpha=0.12, n=18, speed=0.25, r=2600):
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(t * speed)
    ctx.set_source_rgba(*hexc(color, alpha))
    step = TAU / n
    for i in range(n):
        a = i * step
        ctx.move_to(0, 0)
        ctx.line_to(r * math.cos(a), r * math.sin(a))
        ctx.line_to(r * math.cos(a + step * 0.5), r * math.sin(a + step * 0.5))
        ctx.close_path()
    ctx.fill()
    ctx.restore()


def glow(ctx, cx, cy, r, color, alpha=0.8):
    g = cairo.RadialGradient(cx, cy, 0, cx, cy, r)
    g.add_color_stop_rgba(0, *hexc(color, alpha))
    g.add_color_stop_rgba(0.35, *hexc(color, alpha * 0.45))
    g.add_color_stop_rgba(1, *hexc(color, 0))
    ctx.set_source(g)
    ctx.arc(cx, cy, r, 0, TAU)
    ctx.fill()


def vignette(ctx, strength=0.6):
    g = cairo.RadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75)
    g.add_color_stop_rgba(0, 0, 0, 0, 0)
    g.add_color_stop_rgba(1, 0, 0, 0, strength)
    ctx.set_source(g)
    ctx.paint()


def speed_lines(ctx, t, cx=W / 2, cy=H / 2, alpha=0.35, n=60, seed=3, color='#ffffff'):
    rnd = random.Random(seed + int(t * 24))
    ctx.save()
    ctx.set_source_rgba(*hexc(color, alpha))
    for _ in range(n):
        a = rnd.uniform(0, TAU)
        r0 = rnd.uniform(420, 700)
        r1 = r0 + rnd.uniform(500, 1400)
        wdt = rnd.uniform(0.004, 0.012)
        ctx.move_to(cx + r0 * math.cos(a), cy + r0 * math.sin(a))
        ctx.line_to(cx + r1 * math.cos(a - wdt), cy + r1 * math.sin(a - wdt))
        ctx.line_to(cx + r1 * math.cos(a + wdt), cy + r1 * math.sin(a + wdt))
        ctx.close_path()
    ctx.fill()
    ctx.restore()


def falling_lines(ctx, t, alpha=0.35, seed=5):
    rnd = random.Random(seed)
    ctx.save()
    for _ in range(70):
        x = rnd.uniform(0, W)
        sp = rnd.uniform(2500, 5000)
        ln = rnd.uniform(150, 500)
        y = (rnd.uniform(0, H + 600) - t * sp) % (H + 600) - 300
        ctx.set_source_rgba(1, 1, 1, alpha * rnd.uniform(0.3, 1))
        ctx.rectangle(x, y, rnd.uniform(2, 6), ln)
        ctx.fill()
    ctx.restore()


def clouds(ctx, t, alpha=0.9, seed=7, ybase=0):
    rnd = random.Random(seed)
    ctx.save()
    for i in range(7):
        x = (rnd.uniform(-300, W + 300) + t * rnd.uniform(20, 60)) % (W + 700) - 350
        y = ybase + rnd.uniform(100, H - 300)
        s = rnd.uniform(0.6, 1.4)
        ctx.set_source_rgba(1, 1, 1, alpha * rnd.uniform(0.5, 0.9))
        for dx, dy, rr in [(-90, 20, 70), (0, 0, 95), (95, 15, 75), (40, 45, 70), (-40, 45, 70)]:
            ctx.arc(x + dx * s, y + dy * s, rr * s, 0, TAU)
            ctx.fill()
    ctx.restore()


def storm_sky(ctx, t):
    bg_gradient(ctx, '#2a0a4a', '#0a0418')
    rnd = random.Random(11)
    for i in range(9):
        x = (rnd.uniform(0, W) + t * rnd.uniform(-40, 40)) % W
        y = rnd.uniform(0, H)
        glow(ctx, x, y, rnd.uniform(300, 600), rnd.choice(['#7a2cff', '#c03cff', '#3a1a9a']), 0.35)


def lightning(ctx, seed, x0, alpha=1.0):
    rnd = random.Random(seed)
    pts = [(x0, -20)]
    y = -20
    x = x0
    while y < H * 0.75:
        y += rnd.uniform(60, 140)
        x += rnd.uniform(-90, 90)
        pts.append((x, y))
    for wdt, a in [(28, 0.25), (12, 0.6), (5, 1.0)]:
        ctx.set_source_rgba(0.85, 0.8, 1, alpha * a)
        ctx.set_line_width(wdt)
        ctx.move_to(*pts[0])
        for p in pts[1:]:
            ctx.line_to(*p)
        ctx.stroke()


def sparkles(ctx, t, cx, cy, spread=420, n=40, seed=9, color='#fff6b0', size=1.0):
    rnd = random.Random(seed)
    ctx.save()
    for i in range(n):
        ph = rnd.uniform(0, 1)
        sp = rnd.uniform(0.6, 1.6)
        life = (t * sp + ph) % 1.0
        a = rnd.uniform(0, TAU)
        d = spread * (0.25 + life * rnd.uniform(0.5, 1.0))
        x = cx + d * math.cos(a)
        y = cy + d * math.sin(a)
        s = size * rnd.uniform(8, 22) * math.sin(life * math.pi)
        star4(ctx, x, y, s, color, 0.9 * math.sin(life * math.pi))
    ctx.restore()


def star4(ctx, x, y, s, color, a):
    if s <= 0.3:
        return
    ctx.set_source_rgba(*hexc(color, a))
    ctx.move_to(x, y - s * 2)
    ctx.curve_to(x, y, x, y, x + s * 2, y)
    ctx.curve_to(x, y, x, y, x, y + s * 2)
    ctx.curve_to(x, y, x, y, x - s * 2, y)
    ctx.curve_to(x, y, x, y, x, y - s * 2)
    ctx.fill()


def burst_particles(ctx, lt, cx, cy, seed=2, n=70, colors=('#ffd93b', '#fff3a6', '#ff9a1f', '#ffffff'), speed=1600):
    """explosion of confetti/gold bits, lt = time since burst"""
    if lt < 0 or lt > 2.0:
        return
    rnd = random.Random(seed)
    for i in range(n):
        a = rnd.uniform(0, TAU)
        v = rnd.uniform(0.35, 1.0) * speed
        x = cx + math.cos(a) * v * lt
        y = cy + math.sin(a) * v * lt + 900 * lt * lt
        al = clamp(1 - lt / 1.6)
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(lt * rnd.uniform(-12, 12))
        ctx.set_source_rgba(*hexc(rnd.choice(colors), al))
        s = rnd.uniform(10, 24)
        if i % 3 == 0:
            ctx.arc(0, 0, s * 0.6, 0, TAU)
        else:
            ctx.rectangle(-s / 2, -s / 4, s, s / 2)
        ctx.fill()
        ctx.restore()


# ---------------------------------------------------------------- text
def text_path_centered(ctx, text, size, font='Lilita One', tracking=0):
    ctx.select_font_face(font, cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_NORMAL)
    ctx.set_font_size(size)
    ext = ctx.text_extents(text)
    ctx.move_to(-ext.width / 2 - ext.x_bearing, -ext.height / 2 - ext.y_bearing)
    ctx.text_path(text)
    return ext


def text_width(ctx, text, size, font='Lilita One'):
    ctx.save()
    ctx.select_font_face(font, cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_NORMAL)
    ctx.set_font_size(size)
    w = ctx.text_extents(text).width
    ctx.restore()
    return w


def big_text(ctx, text, x, y, size, top='#ffffff', bottom='#ffe14a', outline='#14082a', ow=None,
             scale=1.0, rot=-0.04, skew=-0.12, alpha=1.0, font='Lilita One', shadow=True, maxw=1000,
             glow_color=None):
    """Chunky game-style text: gradient fill, fat outline, drop shadow, slight skew."""
    if alpha <= 0 or scale <= 0.001:
        return
    w = text_width(ctx, text, size, font)
    if w * 1.0 > maxw:
        size = size * maxw / w
    ow = ow if ow is not None else size * 0.16
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(rot)
    ctx.scale(scale, scale)
    m = cairo.Matrix(1, 0, skew, 1, 0, 0)
    ctx.transform(m)
    if glow_color:
        glow(ctx, 0, 0, size * 1.6, glow_color, 0.5 * alpha)
    if shadow:
        ctx.save()
        ctx.translate(size * 0.05, size * 0.09)
        text_path_centered(ctx, text, size, font)
        ctx.set_source_rgba(0, 0, 0, 0.55 * alpha)
        ctx.set_line_width(ow * 2)
        ctx.set_line_join(cairo.LINE_JOIN_ROUND)
        ctx.stroke_preserve()
        ctx.fill()
        ctx.restore()
    ext = text_path_centered(ctx, text, size, font)
    ctx.set_line_join(cairo.LINE_JOIN_ROUND)
    ctx.set_source_rgba(*hexc(outline, alpha))
    ctx.set_line_width(ow * 2)
    ctx.stroke_preserve()
    g = cairo.LinearGradient(0, -ext.height / 2, 0, ext.height / 2)
    g.add_color_stop_rgba(0, *hexc(top, alpha))
    g.add_color_stop_rgba(1, *hexc(bottom, alpha))
    ctx.set_source(g)
    ctx.fill()
    # gloss line
    ctx.restore()


def pop(lt, dur=0.16, from_scale=2.2):
    """slam-in scale: big -> 1 with tiny overshoot"""
    if lt < 0:
        return 0.0
    if lt >= dur:
        return 1.0 + 0.04 * math.exp(-(lt - dur) * 8) * math.sin((lt - dur) * 30)
    x = lt / dur
    return lerp(from_scale, 1.0, ease_out(x))


def bounce_in(lt, dur=0.28):
    if lt < 0:
        return 0.0
    return ease_out_back(lt / dur, 2.6)


# ---------------------------------------------------------------- objects
def token(ctx, cx, cy, r, spin=0.0, alpha=1.0, shine=0.0):
    """The Pirate Token: gold compass coin with skull core."""
    sx = math.cos(spin)
    side = 1 if sx >= 0 else -1
    sx = max(abs(sx), 0.06)
    ctx.save()
    ctx.translate(cx, cy)
    # thickness (edge) when spinning
    edge = r * 0.12 * (1 - sx)
    if edge > 1:
        ctx.save()
        ctx.translate(-edge * side * 0.5, 0)
        ctx.scale(sx, 1)
        ctx.arc(0, 0, r, 0, TAU)
        ctx.set_source_rgba(*hexc('#8a5200', alpha))
        ctx.fill()
        ctx.restore()
        ctx.translate(edge * side * 0.5, 0)
    ctx.scale(sx, 1)
    # outer ridged rim
    n = 56
    ctx.new_path()
    for i in range(n * 2):
        a = i * TAU / (n * 2)
        rr = r if i % 2 == 0 else r * 0.965
        ctx.line_to(rr * math.cos(a), rr * math.sin(a))
    ctx.close_path()
    g = cairo.LinearGradient(-r, -r, r, r)
    for s, c in [(0, '#fff6b8'), (0.3, '#ffcf2e'), (0.55, '#f0a400'), (0.8, '#c47600'), (1, '#ffd659')]:
        g.add_color_stop_rgba(s, *hexc(c, alpha))
    ctx.set_source(g)
    ctx.fill_preserve()
    ctx.set_source_rgba(*hexc('#5a3300', alpha))
    ctx.set_line_width(r * 0.03)
    ctx.stroke()
    # inner bevel ring
    ctx.arc(0, 0, r * 0.86, 0, TAU)
    g2 = cairo.LinearGradient(0, -r, 0, r)
    g2.add_color_stop_rgba(0, *hexc('#a86400', alpha))
    g2.add_color_stop_rgba(1, *hexc('#ffe27a', alpha))
    ctx.set_source(g2)
    ctx.fill()
    # navy face
    ctx.arc(0, 0, r * 0.78, 0, TAU)
    g3 = cairo.RadialGradient(-r * 0.2, -r * 0.3, r * 0.1, 0, 0, r * 0.8)
    g3.add_color_stop_rgba(0, *hexc('#2b4ea8', alpha))
    g3.add_color_stop_rgba(1, *hexc('#0b1638', alpha))
    ctx.set_source(g3)
    ctx.fill()
    # degree ticks
    ctx.set_source_rgba(*hexc('#ffd84a', alpha * 0.8))
    for i in range(32):
        a = i * TAU / 32
        l = 0.1 if i % 4 == 0 else 0.05
        ctx.set_line_width(r * (0.02 if i % 4 == 0 else 0.01))
        ctx.move_to(r * 0.74 * math.cos(a), r * 0.74 * math.sin(a))
        ctx.line_to(r * (0.74 - l) * math.cos(a), r * (0.74 - l) * math.sin(a))
        ctx.stroke()
    # compass rose: 4 long + 4 short points, two-tone
    for k, (L, wdt) in enumerate([(0.70, 0.13), (0.45, 0.09)]):
        for i in range(4):
            a = i * TAU / 4 + (TAU / 8 if k == 1 else 0) - TAU / 4
            ca, sa = math.cos(a), math.sin(a)
            pa, ps = math.cos(a + TAU / 4), math.sin(a + TAU / 4)
            tip = (L * r * ca, L * r * sa)
            left = (wdt * r * pa, wdt * r * ps)
            right = (-wdt * r * pa, -wdt * r * ps)
            ctx.move_to(0, 0); ctx.line_to(*tip); ctx.line_to(*left); ctx.close_path()
            ctx.set_source_rgba(*hexc('#ffe680' if k == 0 else '#e0e6ff', alpha)); ctx.fill()
            ctx.move_to(0, 0); ctx.line_to(*tip); ctx.line_to(*right); ctx.close_path()
            ctx.set_source_rgba(*hexc('#d99000' if k == 0 else '#8f9cc8', alpha)); ctx.fill()
    # north marker red
    ctx.move_to(0, -0.70 * r); ctx.line_to(0.13 * r, 0); ctx.line_to(0, 0); ctx.close_path()
    ctx.set_source_rgba(*hexc('#ff3b3b', alpha)); ctx.fill()
    # skull medallion
    ctx.arc(0, 0, r * 0.24, 0, TAU)
    ctx.set_source_rgba(*hexc('#ffcf2e', alpha)); ctx.fill_preserve()
    ctx.set_source_rgba(*hexc('#5a3300', alpha)); ctx.set_line_width(r * 0.02); ctx.stroke()
    skull(ctx, 0, r * 0.01, r * 0.16, alpha)
    # shine sweep
    if shine > 0:
        ctx.save()
        ctx.arc(0, 0, r, 0, TAU)
        ctx.clip()
        x = lerp(-r * 1.6, r * 1.6, shine)
        g4 = cairo.LinearGradient(x - r * 0.3, 0, x + r * 0.3, 0)
        g4.add_color_stop_rgba(0, 1, 1, 1, 0)
        g4.add_color_stop_rgba(0.5, 1, 1, 1, 0.65 * alpha)
        g4.add_color_stop_rgba(1, 1, 1, 1, 0)
        ctx.set_source(g4)
        ctx.rotate(0.5)
        ctx.paint()
        ctx.restore()
    # static highlight
    ctx.arc(-r * 0.15, -r * 0.2, r * 0.9, math.pi * 1.1, math.pi * 1.5)
    ctx.set_source_rgba(1, 1, 1, 0.35 * alpha)
    ctx.set_line_width(r * 0.05)
    ctx.stroke()
    ctx.restore()


def skull(ctx, x, y, s, alpha=1.0, bone='#fff7e6', dark='#1a0f05'):
    ctx.save()
    ctx.translate(x, y)
    # crossbones
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    for a in (0.7, -0.7):
        ctx.save()
        ctx.rotate(a)
        ctx.set_source_rgba(*hexc(dark, alpha)); ctx.set_line_width(s * 0.42)
        ctx.move_to(-s * 1.25, s * 0.45); ctx.line_to(s * 1.25, s * 0.45); ctx.stroke()
        ctx.set_source_rgba(*hexc(bone, alpha)); ctx.set_line_width(s * 0.26)
        ctx.move_to(-s * 1.25, s * 0.45); ctx.line_to(s * 1.25, s * 0.45); ctx.stroke()
        ctx.restore()
    # head
    ctx.arc(0, -s * 0.15, s * 0.75, 0, TAU)
    ctx.rectangle(-s * 0.42, s * 0.2, s * 0.84, s * 0.55)
    ctx.set_source_rgba(*hexc(bone, alpha)); ctx.fill()
    ctx.set_source_rgba(*hexc(dark, alpha))
    ctx.arc(-s * 0.3, -s * 0.12, s * 0.2, 0, TAU); ctx.fill()
    ctx.arc(s * 0.3, -s * 0.12, s * 0.2, 0, TAU); ctx.fill()
    ctx.move_to(0, s * 0.1); ctx.line_to(-s * 0.09, s * 0.3); ctx.line_to(s * 0.09, s * 0.3); ctx.close_path(); ctx.fill()
    ctx.set_line_width(s * 0.06)
    for i in (-1, 0, 1):
        ctx.move_to(i * s * 0.18, s * 0.45); ctx.line_to(i * s * 0.18, s * 0.75); ctx.stroke()
    ctx.restore()


def rrect(ctx, x, y, w, h, r):
    ctx.new_sub_path()
    ctx.arc(x + w - r, y + r, r, -math.pi / 2, 0)
    ctx.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    ctx.arc(x + r, y + h - r, r, math.pi / 2, math.pi)
    ctx.arc(x + r, y + r, r, math.pi, 1.5 * math.pi)
    ctx.close_path()


def chest(ctx, cx, cy, s, open_amt=0.0, glow_amt=0.0, t=0.0, gold=True):
    """Cartoon treasure chest centered at (cx, cy) bottom-center-ish; s = width/2"""
    ctx.save()
    ctx.translate(cx, cy)
    if glow_amt > 0:
        glow(ctx, 0, -s * 0.4, s * 2.4, '#ffd23a', 0.7 * glow_amt)
    w, h = s * 2, s * 1.05
    wood_t, wood_b = ('#c9712d', '#7a3a12')
    band = '#ffc41f' if gold else '#9aa3b5'
    band_d = '#b37400' if gold else '#5b6170'
    # body
    rrect(ctx, -s, -h * 0.55, w, h, s * 0.08)
    g = cairo.LinearGradient(0, -h * 0.55, 0, h * 0.45)
    g.add_color_stop_rgba(0, *hexc(wood_t)); g.add_color_stop_rgba(1, *hexc(wood_b))
    ctx.set_source(g); ctx.fill_preserve()
    ctx.set_source_rgba(*hexc('#2a1205')); ctx.set_line_width(s * 0.05); ctx.stroke()
    # planks
    ctx.set_source_rgba(0, 0, 0, 0.25); ctx.set_line_width(s * 0.02)
    for k in (0.15, 0.5):
        ctx.move_to(-s * 0.95, -h * 0.55 + h * k + h * 0.15); ctx.line_to(s * 0.95, -h * 0.55 + h * k + h * 0.15); ctx.stroke()
    # bands
    for bx in (-0.72, 0.72):
        ctx.rectangle(bx * s - s * 0.1, -h * 0.55, s * 0.2, h)
        ctx.set_source_rgba(*hexc(band)); ctx.fill_preserve()
        ctx.set_source_rgba(*hexc(band_d)); ctx.set_line_width(s * 0.025); ctx.stroke()
    # inner light when open
    if open_amt > 0:
        ctx.save()
        g = cairo.LinearGradient(0, -h * 0.55, 0, -h * 0.55 - s * 3)
        g.add_color_stop_rgba(0, 1, 0.95, 0.6, 0.9 * open_amt)
        g.add_color_stop_rgba(1, 1, 0.9, 0.4, 0)
        ctx.set_source(g)
        ctx.move_to(-s * 0.9, -h * 0.55); ctx.line_to(s * 0.9, -h * 0.55)
        ctx.line_to(s * 1.8, -h * 0.55 - s * 3); ctx.line_to(-s * 1.8, -h * 0.55 - s * 3); ctx.close_path()
        ctx.fill()
        ctx.restore()
    # lid (pivot at back top edge)
    ctx.save()
    ctx.translate(0, -h * 0.55)
    lift = open_amt
    ctx.translate(0, -lift * s * 0.55)
    ctx.scale(1, 1 - lift * 0.55)
    lh = s * 0.7
    ctx.move_to(-s, 0)
    ctx.curve_to(-s, -lh * 1.3, s, -lh * 1.3, s, 0)
    ctx.close_path()
    g = cairo.LinearGradient(0, -lh, 0, 0)
    g.add_color_stop_rgba(0, *hexc('#d98340')); g.add_color_stop_rgba(1, *hexc('#8c4517'))
    ctx.set_source(g); ctx.fill_preserve()
    ctx.set_source_rgba(*hexc('#2a1205')); ctx.set_line_width(s * 0.05); ctx.stroke()
    for bx in (-0.72, 0.72):
        ctx.save()
        ctx.move_to(-s, 0); ctx.curve_to(-s, -lh * 1.3, s, -lh * 1.3, s, 0); ctx.close_path(); ctx.clip()
        ctx.rectangle(bx * s - s * 0.1, -lh * 1.2, s * 0.2, lh * 1.2)
        ctx.set_source_rgba(*hexc(band)); ctx.fill()
        ctx.restore()
    ctx.rectangle(-s, -s * 0.08, w, s * 0.12)
    ctx.set_source_rgba(*hexc(band)); ctx.fill_preserve()
    ctx.set_source_rgba(*hexc(band_d)); ctx.set_line_width(s * 0.025); ctx.stroke()
    ctx.restore()
    # lock
    if open_amt < 0.5:
        rrect(ctx, -s * 0.16, -h * 0.62, s * 0.32, s * 0.36, s * 0.05)
        ctx.set_source_rgba(*hexc(band)); ctx.fill_preserve()
        ctx.set_source_rgba(*hexc(band_d)); ctx.set_line_width(s * 0.03); ctx.stroke()
        ctx.arc(0, -h * 0.5, s * 0.05, 0, TAU); ctx.set_source_rgba(*hexc('#2a1205')); ctx.fill()
    ctx.restore()


RARITY = {
    'legendary': ('#ffb03a', '#c2410c'),
    'epic': ('#c56bff', '#5d1aa8'),
    'rare': ('#4fb6ff', '#1149b5'),
    'mythic': ('#ffe45c', '#c98a00'),
    'uncommon': ('#7ee05a', '#2c8a1c'),
}


def item_card(ctx, x, y, w, h, rarity, icon, price='1,500', strike=0.0, free=0.0, scale=1.0, alpha=1.0, t=0):
    if scale <= 0.01:
        return
    ctx.save()
    ctx.translate(x + w / 2, y + h / 2)
    ctx.scale(scale, scale)
    ctx.translate(-w / 2, -h / 2)
    top, bot = RARITY[rarity]
    rrect(ctx, 0, 0, w, h, 22)
    g = cairo.LinearGradient(0, 0, 0, h)
    g.add_color_stop_rgba(0, *hexc(top, alpha)); g.add_color_stop_rgba(1, *hexc(bot, alpha))
    ctx.set_source(g); ctx.fill_preserve()
    ctx.set_source_rgba(1, 1, 1, 0.9 * alpha); ctx.set_line_width(6); ctx.stroke()
    # diagonal stripes
    ctx.save()
    rrect(ctx, 0, 0, w, h, 22); ctx.clip()
    ctx.set_source_rgba(1, 1, 1, 0.08 * alpha)
    for i in range(-10, 20):
        x0 = i * 60 + (t * 80) % 60
        ctx.move_to(x0, 0); ctx.line_to(x0 + 30, 0); ctx.line_to(x0 + 30 - h, h); ctx.line_to(x0 - h, h); ctx.close_path()
    ctx.fill()
    glow(ctx, w / 2, h * 0.42, w * 0.6, '#ffffff', 0.35 * alpha)
    ctx.restore()
    # icon
    draw_icon(ctx, icon, w / 2, h * 0.42, min(w, h) * 0.32, alpha)
    # price bar
    rrect(ctx, 10, h - 92, w - 20, 80, 14)
    ctx.set_source_rgba(0.04, 0.02, 0.12, 0.85 * alpha); ctx.fill()
    ctx.save()
    ctx.translate(w / 2 + 18, h - 52)
    big_text(ctx, price, 0, 0, 52, '#ffffff', '#d9e4ff', '#000000', ow=4, rot=0, skew=-0.08, shadow=False, alpha=alpha)
    # generic coin
    cw = text_width(ctx, price, 52)
    ctx.arc(-cw / 2 - 38, 0, 20, 0, TAU)
    ctx.set_source_rgba(*hexc('#5fd0ff', alpha)); ctx.fill_preserve()
    ctx.set_source_rgba(*hexc('#0a4f8a', alpha)); ctx.set_line_width(4); ctx.stroke()
    if strike > 0:
        ctx.set_source_rgba(*hexc('#ff2a2a', alpha))
        ctx.set_line_width(10)
        ctx.set_line_cap(cairo.LINE_CAP_ROUND)
        L = (cw / 2 + 70)
        ctx.move_to(-L, 14); ctx.line_to(-L + 2 * L * clamp(strike), 14 - 28 * clamp(strike)); ctx.stroke()
    ctx.restore()
    if free > 0:
        s = pop(free * 0.25, 0.14, 2.5)
        big_text(ctx, 'FREE', w / 2, h * 0.5, 120, '#b6ff6a', '#2fd12f', '#0a2a05', rot=-0.22, scale=s, alpha=alpha)
    ctx.restore()


def draw_icon(ctx, icon, cx, cy, s, alpha=1.0):
    ctx.save()
    ctx.translate(cx, cy)
    col = (0.08, 0.03, 0.18, 0.85 * alpha)
    hi = (1, 1, 1, 0.95 * alpha)
    if icon == 'skin':
        # hero silhouette
        ctx.set_source_rgba(*col)
        ctx.arc(0, -s * 0.72, s * 0.32, 0, TAU); ctx.fill()
        ctx.move_to(-s * 0.55, -s * 0.3); ctx.line_to(s * 0.55, -s * 0.3); ctx.line_to(s * 0.75, s * 0.3)
        ctx.line_to(s * 0.5, s * 0.35); ctx.line_to(s * 0.42, s * 1.1); ctx.line_to(-s * 0.42, s * 1.1)
        ctx.line_to(-s * 0.5, s * 0.35); ctx.line_to(-s * 0.75, s * 0.3); ctx.close_path(); ctx.fill()
        # pirate hat
        ctx.set_source_rgba(*hi)
        ctx.move_to(-s * 0.6, -s * 0.85); ctx.curve_to(-s * 0.3, -s * 1.35, s * 0.3, -s * 1.35, s * 0.6, -s * 0.85)
        ctx.curve_to(s * 0.2, -s * 0.98, -s * 0.2, -s * 0.98, -s * 0.6, -s * 0.85); ctx.fill()
    elif icon == 'pickaxe':
        ctx.rotate(-0.6)
        ctx.set_source_rgba(*col)
        ctx.rectangle(-s * 0.08, -s * 0.9, s * 0.16, s * 1.9); ctx.fill()
        ctx.set_source_rgba(*hi)
        ctx.move_to(-s * 0.95, -s * 0.55); ctx.curve_to(-s * 0.3, -s * 1.15, s * 0.3, -s * 1.15, s * 0.95, -s * 0.55)
        ctx.line_to(s * 0.3, -s * 0.78); ctx.line_to(-s * 0.3, -s * 0.78); ctx.close_path(); ctx.fill()
    elif icon == 'emote':
        ctx.set_source_rgba(*col)
        ctx.arc(0, -s * 0.75, s * 0.26, 0, TAU); ctx.fill()
        ctx.set_line_width(s * 0.22); ctx.set_line_cap(cairo.LINE_CAP_ROUND)
        ctx.move_to(0, -s * 0.45); ctx.line_to(0, s * 0.35); ctx.stroke()
        ctx.move_to(-s * 0.7, -s * 0.95); ctx.line_to(0, -s * 0.3); ctx.line_to(s * 0.7, -s * 0.95); ctx.stroke()
        ctx.move_to(-s * 0.5, s * 1.05); ctx.line_to(0, s * 0.35); ctx.line_to(s * 0.55, s * 0.9); ctx.stroke()
        for dx in (-1, 1):
            star4(ctx, dx * s * 0.95, -s * 0.3, s * 0.1, '#ffffff', alpha)
    elif icon == 'glider':
        ctx.set_source_rgba(*hi)
        ctx.move_to(-s, -s * 0.2); ctx.curve_to(-s * 0.5, -s * 0.9, s * 0.5, -s * 0.9, s, -s * 0.2)
        ctx.line_to(0, -s * 0.45); ctx.close_path(); ctx.fill()
        ctx.set_source_rgba(*col); ctx.set_line_width(s * 0.05)
        ctx.move_to(-s * 0.9, -s * 0.25); ctx.line_to(0, s * 0.6); ctx.line_to(s * 0.9, -s * 0.25); ctx.stroke()
        ctx.arc(0, s * 0.65, s * 0.15, 0, TAU); ctx.fill()
    elif icon == 'wrap':
        ctx.set_source_rgba(*hi)
        for i in range(3):
            ctx.save(); ctx.rotate(i * TAU / 3)
            ctx.arc(0, -s * 0.45, s * 0.42, 0, TAU); ctx.fill(); ctx.restore()
        ctx.set_source_rgba(*col); ctx.arc(0, 0, s * 0.3, 0, TAU); ctx.fill()
    elif icon == 'bling':
        ctx.set_source_rgba(*col)
        ctx.move_to(-s * 0.6, -s); ctx.line_to(s * 0.6, -s); ctx.line_to(s * 0.7, s * 0.4)
        ctx.curve_to(s * 0.5, s, -s * 0.5, s, -s * 0.7, s * 0.4); ctx.close_path(); ctx.fill()
        skull(ctx, 0, -s * 0.15, s * 0.35, alpha)
    ctx.restore()


def calendar(ctx, cx, cy, s, stamp=0.0):
    ctx.save()
    ctx.translate(cx, cy)
    w, h = s * 2, s * 2.2
    rrect(ctx, -w / 2, -h / 2, w, h, s * 0.15)
    ctx.set_source_rgba(1, 1, 1, 1); ctx.fill_preserve()
    ctx.set_source_rgba(*hexc('#14082a')); ctx.set_line_width(s * 0.06); ctx.stroke()
    ctx.save(); rrect(ctx, -w / 2, -h / 2, w, h, s * 0.15); ctx.clip()
    ctx.rectangle(-w / 2, -h / 2, w, h * 0.3); ctx.set_source_rgba(*hexc('#ff3b3b')); ctx.fill()
    ctx.restore()
    big_text(ctx, 'DEC', 0, -h / 2 + h * 0.15, s * 0.42, '#ffffff', '#ffe0e0', '#14082a', rot=0, skew=0, shadow=False)
    big_text(ctx, '5', 0, h * 0.13, s * 1.3, '#2a2a3a', '#000000', '#14082a', ow=1, rot=0, skew=0, shadow=False)
    if stamp > 0:
        big_text(ctx, 'LAST DAY', 0, h * 0.1, s * 0.62, '#ff4d4d', '#c40000', '#ffffff', rot=-0.3,
                 scale=pop(stamp, 0.12, 3.0))
    ctx.restore()


def alarm_clock(ctx, cx, cy, s, t, ring=0.0):
    ctx.save()
    ctx.translate(cx, cy)
    if ring > 0:
        ctx.rotate(math.sin(t * 70) * 0.12 * ring)
        ctx.translate(math.sin(t * 90) * 8 * ring, 0)
    for dx in (-1, 1):
        ctx.arc(dx * s * 0.62, -s * 0.85, s * 0.32, 0, TAU)
        ctx.set_source_rgba(*hexc('#ffd23a')); ctx.fill_preserve()
        ctx.set_source_rgba(*hexc('#14082a')); ctx.set_line_width(s * 0.06); ctx.stroke()
    ctx.set_line_width(s * 0.1); ctx.set_source_rgba(*hexc('#14082a'))
    for dx in (-1, 1):
        ctx.move_to(dx * s * 0.5, s * 0.75); ctx.line_to(dx * s * 0.75, s * 1.05); ctx.stroke()
    ctx.arc(0, 0, s, 0, TAU)
    ctx.set_source_rgba(*hexc('#ff3b3b')); ctx.fill_preserve()
    ctx.set_source_rgba(*hexc('#14082a')); ctx.set_line_width(s * 0.08); ctx.stroke()
    ctx.arc(0, 0, s * 0.8, 0, TAU); ctx.set_source_rgba(1, 1, 1, 1); ctx.fill()
    ctx.set_source_rgba(*hexc('#14082a'))
    for i in range(12):
        a = i * TAU / 12
        ctx.arc(s * 0.68 * math.cos(a), s * 0.68 * math.sin(a), s * 0.04, 0, TAU); ctx.fill()
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    ctx.set_line_width(s * 0.08); ctx.move_to(0, 0); ctx.line_to(0, -s * 0.5); ctx.stroke()
    ctx.set_line_width(s * 0.06); ctx.move_to(0, 0); ctx.line_to(s * 0.35, s * 0.1); ctx.stroke()
    ctx.restore()
    if ring > 0:
        ctx.save()
        ctx.set_source_rgba(1, 1, 1, ring)
        ctx.set_line_width(10); ctx.set_line_cap(cairo.LINE_CAP_ROUND)
        for dx in (-1, 1):
            for k in range(3):
                r0 = s * (1.3 + k * 0.25)
                ctx.arc(cx, cy, r0, (-0.5 if dx > 0 else math.pi - 0.3) - 0.25 + (0 if dx > 0 else 0),
                        (-0.5 if dx > 0 else math.pi - 0.3) + 0.55)
                ctx.stroke()
        ctx.restore()


def bed(ctx, cx, cy, s, t, z=1.0):
    ctx.save()
    ctx.translate(cx, cy)
    ctx.set_source_rgba(*hexc('#6b3a1a'))
    ctx.rectangle(-s * 1.2, -s * 0.8, s * 0.15, s * 1.4); ctx.fill()
    ctx.rectangle(-s * 1.2, 0, s * 2.4, s * 0.3); ctx.fill()
    ctx.rectangle(s * 1.05, -s * 0.3, s * 0.15, s * 0.9); ctx.fill()
    rrect(ctx, -s * 1.05, -s * 0.25, s * 2.1, s * 0.3, s * 0.08)
    ctx.set_source_rgba(1, 1, 1, 1); ctx.fill()
    # blanket lump
    ctx.move_to(-s * 0.5, -s * 0.05)
    ctx.curve_to(-s * 0.3, -s * 0.75 - math.sin(t * 3) * s * 0.03, s * 0.9, -s * 0.6, s * 1.05, -s * 0.05)
    ctx.close_path()
    ctx.set_source_rgba(*hexc('#3d7bff')); ctx.fill()
    ctx.arc(-s * 0.72, -s * 0.33, s * 0.2, 0, TAU); ctx.set_source_rgba(*hexc('#f2c094')); ctx.fill()
    ctx.restore()
    if z > 0:
        for i in range(3):
            ph = (t * 0.8 + i / 3) % 1
            big_text(ctx, 'Z', cx - s * 0.6 + ph * s * 0.8, cy - s * 0.6 - ph * s * 1.2, 50 + i * 20,
                     '#ffffff', '#cfe0ff', '#14082a', alpha=z * math.sin(ph * math.pi), rot=0.2)


def squad_icon(ctx, cx, cy, s, online=1.0, color='#4fd1ff'):
    c = hexc(color)
    grey = (0.45, 0.45, 0.5, 1)
    col = tuple(lerp(grey[i], c[i], online) for i in range(4))
    ctx.save()
    ctx.translate(cx, cy)
    rrect(ctx, -s, -s, 2 * s, 2 * s, s * 0.25)
    ctx.set_source_rgba(*col); ctx.fill_preserve()
    ctx.set_source_rgba(*hexc('#14082a')); ctx.set_line_width(s * 0.1); ctx.stroke()
    ctx.set_source_rgba(0.08, 0.03, 0.18, 0.9)
    ctx.arc(0, -s * 0.25, s * 0.35, 0, TAU); ctx.fill()
    ctx.arc(0, s * 0.75, s * 0.6, math.pi, TAU); ctx.fill()
    ctx.restore()


def storm_circle(ctx, cx, cy, r, t):
    ctx.save()
    ctx.rectangle(0, 0, W, H)
    ctx.arc_negative(cx, cy, r, TAU, 0)
    ctx.set_fill_rule(cairo.FILL_RULE_EVEN_ODD)
    ctx.set_source_rgba(*hexc('#8a2cff', 0.55))
    ctx.fill()
    ctx.arc(cx, cy, r, 0, TAU)
    ctx.set_source_rgba(1, 1, 1, 0.9)
    ctx.set_line_width(10)
    ctx.stroke()
    ctx.restore()


def speech_bubble(ctx, cx, cy, w, h, text_lines, size, alpha=1.0, scale=1.0, chars=None):
    if scale <= 0.01:
        return
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(scale, scale)
    rrect(ctx, -w / 2, -h / 2, w, h, 50)
    ctx.move_to(-w * 0.2, h / 2 - 5); ctx.line_to(-w * 0.32, h / 2 + 110); ctx.line_to(-w * 0.05, h / 2 - 5)
    ctx.set_source_rgba(1, 1, 1, alpha); ctx.fill_preserve()
    ctx.set_source_rgba(*hexc('#14082a', alpha)); ctx.set_line_width(12); ctx.stroke()
    ctx.restore()
    n = len(text_lines)
    left = chars
    for i, line in enumerate(text_lines):
        y = cy + (i - (n - 1) / 2) * size * 1.15
        shown = line
        if left is not None:
            shown = line[:max(0, left)]
            left -= len(line)
        if shown:
            # left-aligned look but centered positioning of full line
            full_w = text_width(ctx, line, size)
            ctx.save()
            ctx.select_font_face('Lilita One')
            ctx.set_font_size(size)
            ctx.move_to(cx - full_w / 2, y + size * 0.35)
            ctx.set_source_rgba(*hexc('#14082a', alpha))
            ctx.show_text(shown)
            ctx.restore()


def number_roll(value):
    return f"{int(value):,}"


# ---------------------------------------------------------------- image assets (user-supplied art)
import os as _os
_A = _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), 'assets')
_TOKEN = cairo.ImageSurface.create_from_png(_os.path.join(_A, 'token_cut.png'))
_CHEST = cairo.ImageSurface.create_from_png(_os.path.join(_A, 'chest.png'))
_CHEST_G = cairo.ImageSurface.create_from_png(_os.path.join(_A, 'chest_grey.png'))
_TK_C, _TK_R = (282, 280), 246.0


def token(ctx, cx, cy, r, spin=0.0, alpha=1.0, shine=0.0):
    if r <= 1:
        return
    sx = max(abs(math.cos(spin)), 0.06)
    k = r / _TK_R
    ctx.save()
    ctx.translate(cx, cy)
    # coin edge while spinning
    edge = r * 0.10 * (1 - sx)
    if edge > 1:
        ctx.save(); ctx.translate(-edge * 0.5, 0); ctx.scale(sx, 1)
        ctx.arc(0, 0, r * 0.98, 0, TAU); ctx.set_source_rgba(*hexc('#8a5200', alpha)); ctx.fill()
        ctx.restore()
        ctx.translate(edge * 0.5, 0)
    ctx.scale(sx * k, k)
    ctx.set_source_surface(_TOKEN, -_TK_C[0], -_TK_C[1])
    ctx.get_source().set_filter(cairo.FILTER_GOOD)
    ctx.paint_with_alpha(alpha)
    if shine > 0:
        ctx.save()
        ctx.arc(0, 0, _TK_R * 0.98, 0, TAU); ctx.clip()
        x = lerp(-_TK_R * 1.6, _TK_R * 1.6, shine)
        g4 = cairo.LinearGradient(x - 70, 0, x + 70, 0)
        g4.add_color_stop_rgba(0, 1, 1, 1, 0)
        g4.add_color_stop_rgba(0.5, 1, 1, 1, 0.55 * alpha)
        g4.add_color_stop_rgba(1, 1, 1, 1, 0)
        ctx.rotate(0.5)
        ctx.set_source(g4)
        ctx.paint()
        ctx.restore()
    ctx.restore()


def chest(ctx, cx, cy, s, open_amt=0.0, glow_amt=0.0, t=0.0, gold=True):
    """Chest from the user's picture. s = half width; (cx, cy) ~ chest center."""
    ctx.save()
    ctx.translate(cx, cy)
    if glow_amt > 0:
        glow(ctx, 0, -s * 0.2, s * 2.4, '#ffd23a', 0.7 * glow_amt)
    if open_amt > 0:
        g = cairo.LinearGradient(0, -s * 0.5, 0, -s * 3.6)
        g.add_color_stop_rgba(0, 1, 0.95, 0.6, 0.95 * open_amt)
        g.add_color_stop_rgba(1, 1, 0.9, 0.4, 0)
        ctx.set_source(g)
        ctx.move_to(-s * 0.85, -s * 0.5); ctx.line_to(s * 0.85, -s * 0.5)
        ctx.line_to(s * 1.9, -s * 3.6); ctx.line_to(-s * 1.9, -s * 3.6); ctx.close_path(); ctx.fill()
    k = 2 * s / 365.0
    pop_s = 1 + 0.12 * open_amt
    ctx.scale(k * pop_s, k * pop_s)
    ctx.set_source_surface(_CHEST if gold else _CHEST_G, -288, -250)
    ctx.get_source().set_filter(cairo.FILTER_GOOD)
    ctx.paint()
    if open_amt > 0:
        # golden light pouring out
        ctx.set_operator(cairo.OPERATOR_ADD)
        ctx.set_source_surface(_CHEST, -288, -250)
        ctx.paint_with_alpha(0.6 * open_amt)
        ctx.set_operator(cairo.OPERATOR_OVER)
    ctx.restore()
