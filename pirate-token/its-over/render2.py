"""'It's over' - deep follow-up video. pycairo, 1080x1920."""
import cairo, math, sys, json, subprocess, random
from gfx import (W, H, TAU, hexc, clamp, lerp, ease_out, ease_out_back, glow, rrect, chest, token, star4,
                 vignette, squad_icon, draw_icon, text_width)
import gfx
from scenes_img import kb

FPS = 30
V = 1.5            # main voice offset
CUT = 58.84        # main voice cut (before its own "good night")
O = V + CUT + 1.1  # outro voice offset
END = O + 10.2 + 3.2
TOK_GREY = cairo.ImageSurface.create_from_png('assets/token_grey.png')

SANS = 'Inter Display Medium'
BLACK = 'Inter Display Black'


def v(t):
    return t + V


def o(t):
    return t + O


# ------------------------------------------------------------------ captions from word timings
def load_phrases():
    words = []
    for fn, off, cut in (('words_main.json', V, CUT), ('words_outro.json', O, 99)):
        for w in json.load(open(fn)):
            if w['text'].startswith('[') or w['start'] >= cut:
                continue
            words.append((w['start'] + off, w['end'] + off, w['text']))
    phrases, cur = [], []
    for w in words:
        cur.append(w)
        if w[2].rstrip('"').endswith(('.', '?', '!', ':', ',')) and not w[2].endswith('...') or w[2].endswith('...'):
            phrases.append(cur); cur = []
    if cur:
        phrases.append(cur)
    return phrases


PHRASES = load_phrases()


def captions(ctx, t):
    if v(55.0) <= t < v(CUT + 0.6):
        return
    cur = None
    for i, p in enumerate(PHRASES):
        nxt = PHRASES[i + 1][0][0] if i + 1 < len(PHRASES) else 1e9
        if p[0][0] - 0.05 <= t < min(nxt - 0.02, p[-1][1] + 1.6):
            cur = p
    if not cur:
        return
    size = 62
    ctx.save()
    ctx.select_font_face(SANS)
    ctx.set_font_size(size)
    toks = [(s, e, txt.lower().strip('"')) for s, e, txt in cur]
    space = ctx.text_extents(' i').x_advance - ctx.text_extents('i').x_advance
    widths = [ctx.text_extents(x[2]).x_advance for x in toks]
    # wrap into lines of max 880 px
    lines, line, lw = [], [], 0
    for tk, wd in zip(toks, widths):
        if line and lw + space + wd > 880:
            lines.append((line, lw)); line, lw = [], 0
        lw = lw + (space if line else 0) + wd
        line.append((tk, wd))
    if line:
        lines.append((line, lw))
    endfade = clamp((cur[-1][1] + 1.6 - t) / 0.4)
    y0 = 1500 - (len(lines) - 1) * size * 0.65
    for li, (ln, lw) in enumerate(lines):
        x = (W - lw) / 2
        y = y0 + li * size * 1.3
        for (s, e, txt), wd in ln:
            a = clamp((t - s + 0.05) / 0.18) * endfade
            if a > 0:
                ctx.move_to(x, y)
                ctx.text_path(txt)
                ctx.set_source_rgba(0, 0, 0, 0.75 * a)
                ctx.set_line_width(7); ctx.set_line_join(cairo.LINE_JOIN_ROUND)
                ctx.stroke_preserve()
                ctx.set_source_rgba(1, 1, 1, 0.96 * a)
                ctx.fill()
            x += wd + space
    ctx.restore()


def title(ctx, txt, y, size, a=1.0, font=BLACK, col=(1, 1, 1), spacing=0, glow_c=None):
    if a <= 0:
        return
    ctx.save()
    ctx.select_font_face(font)
    ctx.set_font_size(size)
    ext = ctx.text_extents(txt)
    if glow_c:
        glow(ctx, W / 2, y - ext.height / 2, size * 2.2, glow_c, 0.35 * a)
    ctx.move_to((W - ext.x_advance) / 2, y)
    ctx.set_source_rgba(*col, a)
    ctx.show_text(txt)
    ctx.restore()


# ------------------------------------------------------------------ atmosphere
def bg(ctx, top, bot):
    g = cairo.LinearGradient(0, 0, 0, H)
    g.add_color_stop_rgba(0, *hexc(top)); g.add_color_stop_rgba(1, *hexc(bot))
    ctx.set_source(g); ctx.paint()


def rain(ctx, t, a=0.18, n=140, seed=3, angle=0.12):
    rnd = random.Random(seed)
    ctx.save()
    ctx.set_line_width(2)
    for _ in range(n):
        x = rnd.uniform(-200, W + 200)
        sp = rnd.uniform(1800, 2600)
        ln = rnd.uniform(40, 110)
        y = (rnd.uniform(0, H + 300) + t * sp) % (H + 300) - 150
        xx = x - (y * angle)
        ctx.set_source_rgba(0.75, 0.82, 1, a * rnd.uniform(0.3, 1))
        ctx.move_to(xx, y); ctx.line_to(xx - ln * angle, y + ln)
        ctx.stroke()
    ctx.restore()


def grain(ctx, t, a=0.06):
    rnd = random.Random(int(t * FPS))
    ctx.save()
    for _ in range(500):
        x, y = rnd.uniform(0, W), rnd.uniform(0, H)
        c = rnd.random()
        ctx.set_source_rgba(c, c, c, a)
        ctx.rectangle(x, y, 2, 2)
        ctx.fill()
    ctx.restore()


def dust(ctx, t, a=0.25, n=40, seed=8):
    rnd = random.Random(seed)
    for _ in range(n):
        x = (rnd.uniform(0, W) + math.sin(t * 0.3 + rnd.random() * 6) * 40) % W
        y = (rnd.uniform(0, H) - t * rnd.uniform(8, 30)) % H
        r = rnd.uniform(1.5, 4)
        ctx.set_source_rgba(1, 1, 1, a * rnd.uniform(0.2, 1) * (0.5 + 0.5 * math.sin(t + x)))
        ctx.arc(x, y, r, 0, TAU); ctx.fill()


def token_grey(ctx, cx, cy, r, alpha=1.0):
    if r <= 1 or alpha <= 0:
        return
    k = r / 246.0
    ctx.save(); ctx.translate(cx, cy); ctx.scale(k, k)
    ctx.set_source_surface(TOK_GREY, -282, -280)
    ctx.paint_with_alpha(alpha)
    ctx.restore()


def dissolve(ctx, lt, cx, cy, r, seed=4, n=160, col=(0.85, 0.8, 0.65)):
    if lt <= 0:
        return
    rnd = random.Random(seed)
    for _ in range(n):
        a0 = rnd.uniform(0, TAU)
        d0 = r * math.sqrt(rnd.random())
        x = cx + d0 * math.cos(a0) + lt * rnd.uniform(40, 220)
        y = cy + d0 * math.sin(a0) - lt * rnd.uniform(60, 260)
        al = clamp(1 - lt / rnd.uniform(1.0, 2.2))
        if al <= 0:
            continue
        ctx.set_source_rgba(*col, al * 0.8)
        ctx.arc(x, y, rnd.uniform(1.5, 5), 0, TAU); ctx.fill()


def digital(ctx, txt, cx, cy, size, col='#ff4b4b', a=1.0):
    ctx.save()
    ctx.select_font_face(BLACK)
    ctx.set_font_size(size)
    e = ctx.text_extents(txt)
    glow(ctx, cx, cy - e.height / 2, size * 1.6, col, 0.35 * a)
    ctx.move_to(cx - e.x_advance / 2, cy)
    ctx.set_source_rgba(*hexc(col, a))
    ctx.show_text(txt)
    ctx.restore()


# ------------------------------------------------------------------ scenes
def s_over(ctx, t):
    bg(ctx, '#05070d', '#000000')
    rain(ctx, t, 0.12)
    a = clamp((t - v(0.0)) / 0.8)
    title(ctx, "IT'S OVER.", 960, 120, a * 0.9, spacing=4)


def s_clock(ctx, t):
    p = clamp((t - v(1.44)) / 6.2)
    kb(ctx, 'recap', p, cx=(0.66, 0.58), z=(1.0, 1.1), dark=0.62, desat=0.85)
    rain(ctx, t, 0.10)
    flip = t >= v(2.16)
    blink = 1 if (not flip or int(t * 2) % 2 == 0) else 0.35
    dim = 1 - 0.6 * clamp((t - v(4.6)) / 1.0)
    rrect(ctx, W / 2 - 360, 560, 720, 300, 40)
    ctx.set_source_rgba(0, 0, 0, 0.9); ctx.fill_preserve()
    ctx.set_source_rgba(1, 0.3, 0.3, 0.25 * dim); ctx.set_line_width(6); ctx.stroke()
    digital(ctx, '19:20' if flip else '19:19', W / 2, 790, 210, '#ff4b4b', blink * dim)
    lt = t - v(5.0)
    if lt > 0:
        gone = t - v(6.64)
        a = clamp(lt / 0.8) * (1 - clamp(gone / 1.2))
        token_grey(ctx, W / 2, 1150, 180, a * 0.8)
        dissolve(ctx, gone, W / 2, 1150, 170)


def s_chests(ctx, t):
    p = clamp((t - v(7.6)) / 8.6)
    kb(ctx, 'chests', p, cx=(0.28, 0.42), z=(1.05, 1.15), dark=0.25)
    rain(ctx, t, 0.10)
    cnt = int(lerp(0, 347, ease_out((t - v(9.2)) / 1.4))) if t > v(9.2) else 0
    if cnt:
        title(ctx, f'{cnt}', 470, 130, 0.75, font=BLACK, col=(0.85, 0.88, 1))
        title(ctx, 'CHESTS OPENED', 540, 40, 0.5, font=SANS, col=(0.85, 0.88, 1))
    if t > v(15.4):
        title(ctx, '0 TOKENS', 300, 70, clamp((t - v(15.4)) / 0.5) * 0.7, font=BLACK, col=(1, 0.45, 0.45))
    dust(ctx, t, 0.15)


def s_onemore(ctx, t):
    p = clamp((t - v(16.2)) / 6.6)
    kb(ctx, 'chests', p, cx=(0.74, 0.66), z=(1.2, 1.3), dark=0.55, desat=0.4)
    marks = [v(18.16), v(19.6), v(21.76)]
    for i, m in enumerate(marks):
        lt = t - m
        if lt < 0:
            continue
        s = [210, 150, 105][i]
        y = [1250, 980, 780][i]
        a = clamp(lt / 0.5) * [1.0, 0.7, 0.45][i]
        ctx.save(); ctx.push_group()
        chest(ctx, W / 2, y, s, gold=False)
        ctx.pop_group_to_source(); ctx.paint_with_alpha(a); ctx.restore()
    n = sum(1 for m in marks if t >= m)
    if n:
        title(ctx, '+1' * 1, 440, 90, 0.55, font=BLACK, col=(0.8, 0.85, 1))
    vignette(ctx, 0.8)
    rain(ctx, t, 0.08)


def s_lobby(ctx, t):
    bg(ctx, '#0e1426', '#03050b')
    if t < v(26.48):
        off = clamp((t - v(25.36)) / 0.8)
        for i, col in enumerate(['#4fd1ff', '#ff5ad1', '#7dff4a', '#ffd23a']):
            o_ = 1 - clamp(off * 4 - i)
            squad_icon(ctx, 210 + i * 220, 900, 80, o_ * 0.6, col)
        title(ctx, 'LOBBY', 640, 60, 0.5, font=BLACK, col=(0.8, 0.85, 1))
        if off > 0:
            title(ctx, 'OFFLINE', 1100, 54, off * 0.6, font=SANS, col=(0.7, 0.7, 0.75))
    else:
        lt = t - v(26.48)
        # single shop card: FREE fades, price comes back
        cw, chh = 560, 640
        x, y = (W - cw) / 2, 560
        ctx.save(); ctx.push_group()
        rrect(ctx, x, y, cw, chh, 16)
        g = cairo.LinearGradient(0, y, 0, y + chh)
        g.add_color_stop_rgba(0, *hexc('#8fe6ff')); g.add_color_stop_rgba(1, *hexc('#2aa9e0'))
        ctx.set_source(g); ctx.fill()
        draw_icon(ctx, 'skin', W / 2, y + chh * 0.4, 150)
        rrect(ctx, x, y, cw, chh, 16); ctx.set_source_rgba(1, 1, 1, 0.9); ctx.set_line_width(7); ctx.stroke()
        free_a = 1 - clamp((t - v(27.92)) / 0.5)
        price_a = clamp((t - v(28.16)) / 0.5)
        ctx.select_font_face(BLACK); ctx.set_font_size(70)
        ctx.move_to(x + 40, y + chh - 50)
        ctx.set_source_rgba(0.2, 0.9, 0.25, free_a); ctx.show_text('FREE')
        ctx.move_to(x + 40, y + chh - 50)
        ctx.set_source_rgba(1, 1, 1, price_a); ctx.show_text('2,200')
        ctx.pop_group_to_source()
        ctx.paint_with_alpha(0.75 * clamp(lt / 0.4))
        ctx.restore()
        # desaturate feel
        ctx.set_source_rgba(0.05, 0.07, 0.15, 0.35); ctx.paint()
    vignette(ctx, 0.8)
    rain(ctx, t, 0.07)


def s_screen(ctx, t):
    off = t - v(30.16)
    p = clamp((t - v(29.3)) / 6.2)

    def ov(c, iw, ih):
        # monitor glass area in image coords
        x0, y0, x1, y1 = 0.045 * iw, 0.0, 0.615 * iw, 0.655 * ih
        mx, my, mw, mh = (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0
        if off < 0:
            g = cairo.LinearGradient(0, y0, 0, y1)
            g.add_color_stop_rgba(0, *hexc('#2fd6f5')); g.add_color_stop_rgba(1, *hexc('#0a3f86'))
            c.rectangle(x0, y0, mw, mh); c.set_source(g); c.fill()
            c.select_font_face('Inter Display Black'); c.set_font_size(34)
            e = c.text_extents('MATCH ENDED')
            c.move_to(0.33 * iw - e.x_advance / 2, my + 12); c.set_source_rgba(1, 1, 1, 0.95); c.show_text('MATCH ENDED')
        else:
            p1 = clamp(off / 0.12); p2 = clamp((off - 0.12) / 0.12); p3 = clamp((off - 0.24) / 0.5)
            a = 1 - p3
            if p1 < 1:
                c.rectangle(x0, y0, mw, mh); c.set_source_rgba(0, 0, 0, 1); c.fill()
            hh = lerp(mh, 3, p1); ww = lerp(mw, 4, p2)
            if a > 0:
                c.rectangle(mx - ww / 2, my - hh / 2, ww, hh)
                c.set_source_rgba(0.9, 0.96, 1, a); c.fill()
    kb(ctx, 'desk', p, cx=(0.34, 0.30), z=(1.0, 1.12), dark=0.1, overlay=ov)
    if off >= 0:
        # light from the screen leaves the room
        ctx.set_source_rgba(0, 0, 0.02, 0.35 * (1 - clamp((t - v(33.6)) / 1.5))); ctx.paint()


def s_bed(ctx, t):
    p = clamp((t - v(35.5)) / 5.4)
    lamp = clamp((t - v(37.36)) / 0.15)
    kb(ctx, 'bed', p, cx=(0.40, 0.47), z=(1.05, 1.15), dark=0.05 + 0.3 * lamp)
    rain(ctx, t, 0.06)


def s_somewhere(ctx, t):
    p = clamp((t - v(40.85)) / 4.4)
    lt = t - v(42.84)

    def ov(c, iw, ih):
        if lt > 0:
            a = clamp(lt / 0.5) * (1 - clamp((t - v(44.32)) / 0.8) * 0.8)
            wx, wy = 0.698 * iw, 0.305 * ih
            glow(c, wx, wy, 120, '#ffc23a', 0.8 * a)
            star4(c, wx, wy, 6 * a, '#fff3b0', a)
            token(c, wx, wy - 30 - lt * 14, 16 * a, spin=lt * 2, alpha=a)
    kb(ctx, 'town', p, cx=(0.60, 0.69), z=(1.0, 1.35), cy=(0.5, 0.40), dark=0.1, overlay=ov)
    rain(ctx, t, 0.08)


def s_overbro(ctx, t):
    bg(ctx, '#020203', '#000000')
    rain(ctx, t, 0.10)
    a = clamp((t - v(45.4)) / 0.6)
    title(ctx, "IT'S OVER, BRO.", 960, 96, a * 0.92)


def s_trying(ctx, t):
    warm = clamp((t - v(46.8)) / 10)
    top = tuple(lerp(a, b, warm) for a, b in zip(hexc('#0a0f22')[:3], hexc('#2a2350')[:3]))
    bot = tuple(lerp(a, b, warm) for a, b in zip(hexc('#000000')[:3], hexc('#5a3040')[:3]))
    g = cairo.LinearGradient(0, 0, 0, H)
    g.add_color_stop_rgb(0, *top); g.add_color_stop_rgb(1, *bot)
    ctx.set_source(g); ctx.paint()
    dust(ctx, t, 0.25)
    if t < v(51.4):
        digital(ctx, '19:19', W / 2, 820, 170, '#ffb3b3', 0.55)
        title(ctx, 'THE VERY LAST MINUTE', 960, 44, clamp((t - v(49.9)) / 0.5) * 0.7, font=SANS, col=(1, 0.9, 0.9))
    elif t < v(55.0):
        # parent + two kids silhouettes
        a = clamp((t - v(51.4)) / 0.6)
        for (x, s) in ((420, 230), (650, 130), (800, 105)):
            ctx.set_source_rgba(0, 0, 0, 0.85 * a)
            ctx.arc(x, 1240 - s * 1.25, s * 0.42, 0, TAU); ctx.fill()
            rrect(ctx, x - s * 0.5, 1240 - s * 0.75, s, s * 1.6, s * 0.3); ctx.fill()
        glow(ctx, W / 2, 1100, 600, '#ffb070', 0.18 * a)
    else:
        a = clamp((t - v(55.0)) / 0.5)
        ctx.save()
        rrect(ctx, 110, 640, 860, 420, 30)
        ctx.set_source_rgba(1, 1, 1, 0.08 * a); ctx.fill_preserve()
        ctx.set_source_rgba(1, 1, 1, 0.3 * a); ctx.set_line_width(3); ctx.stroke()
        ctx.select_font_face(SANS); ctx.set_font_size(54)
        lines = [('"No. I didn\'t pull it.', v(55.04)), ('But I never', v(56.88)), ('stopped trying."', v(57.6))]
        for i, (ln, ts) in enumerate(lines):
            la = clamp((t - ts) / 0.3) * a
            e = ctx.text_extents(ln)
            ctx.move_to((W - e.x_advance) / 2, 770 + i * 100)
            ctx.set_source_rgba(1, 1, 1, la * 0.95)
            ctx.show_text(ln)
        ctx.restore()


def s_chapter8(ctx, t):
    lt = t - o(0)
    p = clamp(lt / 12.5)
    kb(ctx, 'island', p, cx=(0.52, 0.44), z=(1.0, 1.1), dark=0.25 * (1 - clamp(lt / 2.0)))
    g = cairo.LinearGradient(0, 0, 0, 900)
    g.add_color_stop_rgba(0, 0, 0, 0.05, 0.55); g.add_color_stop_rgba(1, 0, 0, 0.05, 0)
    ctx.set_source(g); ctx.paint()
    a = clamp((t - o(1.52)) / 0.8)
    title(ctx, 'CHAPTER 8', 520 - 20 * a, 150, a, glow_c='#ffd08a')
    sub = [(o(3.12), 'NEW MAP'), (o(4.16), 'NEW TOURNAMENTS')]
    for i, (ts, txt) in enumerate(sub):
        title(ctx, txt, 640 + i * 80, 56, clamp((t - ts) / 0.4) * 0.9, font=SANS)
    tk = t - o(5.76)
    if tk > 0:
        a2 = clamp(tk / 0.4) * (1 - clamp((tk - 1.2) / 1.0))
        token_grey(ctx, W / 2, 980 + tk * 40, 110, a2 * 0.85)
        dissolve(ctx, tk - 1.2, W / 2, 1020, 100, col=(0.9, 0.85, 0.75))
    end = clamp((t - o(9.6)) / 2.6)
    if end > 0:
        ctx.set_source_rgba(0, 0, 0, end); ctx.paint()
        title(ctx, 'good night.', 980, 64, clamp((t - o(9.4)) / 0.8) * (1 - clamp((t - (END - 0.8)) / 0.8)),
              font=SANS)


SCENES = [(0, s_over), (v(1.44), s_clock), (v(7.6), s_chests), (v(16.2), s_onemore), (v(22.8), s_lobby),
          (v(29.3), s_screen), (v(35.5), s_bed), (v(40.85), s_somewhere), (v(45.2), s_overbro),
          (v(46.7), s_trying), (o(-0.3), s_chapter8)]


def draw(ctx, t):
    idx = 0
    for i, (st, _) in enumerate(SCENES):
        if t >= st:
            idx = i
    st, fn = SCENES[idx]
    z = 1.0 + 0.012 * (t - st)
    ctx.save()
    ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2)
    fn(ctx, t)
    ctx.restore()
    # crossfade from black at each cut
    d = t - st
    if idx > 0 and d < 0.35:
        ctx.set_source_rgba(0, 0, 0, 1 - d / 0.35); ctx.paint()
    if t < 0.8:
        ctx.set_source_rgba(0, 0, 0, 1 - t / 0.8); ctx.paint()
    vignette(ctx, 0.55)
    grain(ctx, t, 0.05)
    captions(ctx, t)


def render_range(f0, f1, out):
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
    ctx = cairo.Context(surf)
    p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgra', '-s', f'{W}x{H}',
                          '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18',
                          '-pix_fmt', 'yuv420p', out], stdin=subprocess.PIPE)
    for f in range(f0, f1):
        ctx.save(); ctx.set_source_rgb(0, 0, 0); ctx.paint()
        draw(ctx, f / FPS)
        ctx.restore()
        surf.flush()
        p.stdin.write(bytes(surf.get_data()))
    p.stdin.close(); p.wait()


if __name__ == '__main__':
    if sys.argv[1] == 'still':
        for ts in sys.argv[2:]:
            surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
            ctx = cairo.Context(surf); ctx.set_source_rgb(0, 0, 0); ctx.paint()
            draw(ctx, float(ts)); surf.write_to_png(f'stills/s_{float(ts):06.2f}.png')
    elif sys.argv[1] == 'frames':
        print(int(END * FPS))
    else:
        render_range(int(sys.argv[2]), int(sys.argv[3]), sys.argv[4])
