import cairo, math, sys, subprocess, random
from gfx import *
from timeline import *

FONT = 'Lilita One'
FIRE = ('#fff36b', '#ff5a1f')
GOLD = ('#fff6b8', '#ffb300')
WHITE = ('#ffffff', '#d9e6ff')
RED = ('#ff6b6b', '#d10000')
GREEN = ('#c6ff7a', '#22c422')
BLUE = ('#bff0ff', '#33a6ff')


def slam(ctx, lt, text, y, size, cols=WHITE, x=W / 2, rot=-0.04, outline='#14082a', fade_at=None, glow_color=None,
         from_scale=2.2, maxw=900, font=FONT):
    if lt < 0:
        return
    a = 1.0
    if fade_at is not None and lt > fade_at:
        a = clamp(1 - (lt - fade_at) / 0.1)
    big_text(ctx, text, x, y, size, cols[0], cols[1], outline, scale=pop(lt, 0.13, from_scale), rot=rot, alpha=a,
             glow_color=glow_color, maxw=maxw, font=font)


def time_banner(ctx, y, a=1.0, lt=1.0):
    s = bounce_in(lt)
    if s <= 0:
        return
    ctx.save()
    ctx.translate(W / 2, y)
    ctx.scale(max(s, 1e-3), max(s, 1e-3))
    rrect(ctx, -430, -70, 860, 140, 30)
    ctx.set_source_rgba(0.05, 0.02, 0.15, 0.9 * a); ctx.fill_preserve()
    ctx.set_source_rgba(*hexc('#ffd23a', a)); ctx.set_line_width(8); ctx.stroke()
    big_text(ctx, f'TODAY  {START_TIME} – {END_TIME}', 0, 2, 78, '#ffffff', '#ffe27a', '#000000', rot=0,
             shadow=False, alpha=a, maxw=800)
    ctx.restore()


# ------------------------------------------------------------------ scenes
def sc_intro(ctx, t):
    lt = t
    storm_sky(ctx, t)
    rays(ctx, W / 2, H * 0.45, t, '#c03cff', 0.10)
    words = [(INTRO_AT + 0.24, 'THIS', 640, 230, WHITE), (INTRO_AT + 0.96, 'IS', 860, 230, WHITE),
             (INTRO_AT + 1.84, 'THE FINAL', 1100, 190, FIRE), (INTRO_AT + 2.40, 'BATTLE!', 1340, 300, FIRE)]
    for i, (ts, txt, y, sz, c) in enumerate(words):
        if t >= ts:
            if t - ts < 0.12:
                lightning(ctx, i * 7 + 1, 200 + i * 230, 1 - (t - ts) / 0.12)
            slam(ctx, t - ts, txt, y, sz, c, rot=-0.06 + 0.03 * (i % 2), glow_color='#ff3c00' if c is FIRE else None)
    vignette(ctx, 0.7)


def sc_listen(ctx, t):
    lt = t - m(0)
    bg_gradient(ctx, '#2f8bff', '#0d3fb8')
    clouds(ctx, t, 0.35)
    rays(ctx, W / 2, H * 0.48, t, '#ffffff', 0.08)
    if t < m(1.2):
        slam(ctx, t - m(0.10), 'LISTEN', 820, 220, WHITE)
        slam(ctx, t - m(0.46), 'TO ME.', 1060, 220, ('#ffffff', '#ffe14a'))
    else:
        slam(ctx, t - m(1.2), 'TODAY', 420, 210, GOLD, glow_color='#ffd23a')
        s = bounce_in(t - m(1.25))
        ctx.save(); ctx.translate(W / 2, 1080); ctx.scale(max(s, 1e-3), max(s, 1e-3)); ctx.rotate(0.05)
        calendar(ctx, 0, 0, 260, stamp=max(0, t - m(2.22)))
        ctx.restore()
        if t > m(2.22):
            slam(ctx, t - m(2.22), 'IS THE LAST DAY', 1560, 110, WHITE)


def sc_x10(ctx, t):
    bg_gradient(ctx, '#ff9d2e', '#a3240b')
    rays(ctx, W / 2, 1000, t, '#fff2a0', 0.16, 20, 0.5)
    glow(ctx, W / 2, 1000, 700, '#fff2a0', 0.6)
    slam(ctx, t - m(3.54), 'FOR 2 HOURS', 300, 150, WHITE)
    tk = t - m(4.80)
    if tk >= 0:
        s = bounce_in(tk, 0.35)
        spin = max(0, 1 - tk / 1.0) ** 2 * 14 + tk * 1.2
        sparkles(ctx, t, W / 2, 1000, 520, 50)
        token(ctx, W / 2, 1000, 340 * s, spin=spin, shine=(tk * 0.8) % 1.0)
        if t < m(6.30):
            slam(ctx, tk, 'PIRATE TOKEN', 1480, 150, GOLD)
            slam(ctx, t - m(5.46), 'DROP RATE', 1640, 110, WHITE)
    else:
        # anticipation shimmer
        glow(ctx, W / 2, 1000, 300, '#ffffff', 0.6)
    if t >= m(6.30):
        lt = t - m(6.30)
        speed_lines(ctx, t, W / 2, 1000, 0.25 * clamp(1 - lt / 0.8))
        slam(ctx, lt, 'x10', 1000, 520, FIRE, rot=-0.12, from_scale=3.5, glow_color='#ff3c00')
        slam(ctx, t - m(6.96), 'TIMES', 1470, 160, WHITE)
        slam(ctx, t - m(7.58), 'HIGHER!', 1650, 190, GREEN)
    time_banner(ctx, 1810 if t < m(6.3) else 120, lt=t - m(3.8))


SHOP_ITEMS = [('skin', 'Frost Raider', '2,200'), ('emote', 'Snow Dance', '800'), ('pickaxe', 'Ice Breaker', '800'),
              ('glider', 'Crystal Wings', '1,200'), ('bling', 'Pirate Pack', '200'), ('wrap', 'Frozen Wrap', '500')]


def ltext(ctx, txt, x, y, size, col=(1, 1, 1, 1), outline=None, ow=0):
    ctx.save()
    ctx.select_font_face('Lilita One')
    ctx.set_font_size(size)
    ctx.move_to(x, y)
    ctx.text_path(txt)
    if outline:
        ctx.set_source_rgba(*outline); ctx.set_line_width(ow); ctx.set_line_join(cairo.LINE_JOIN_ROUND)
        ctx.stroke_preserve()
    ctx.set_source_rgba(*col)
    ctx.fill()
    w = ctx.text_extents(txt).x_advance
    ctx.restore()
    return w


def shop_card(ctx, x, y, w, h, icon, name, price, scale, free_lt, t):
    if scale <= 0.01:
        return
    ctx.save()
    ctx.translate(x + w / 2, y + h / 2)
    ctx.scale(scale, scale)
    ctx.translate(-w / 2, -h / 2)
    rrect(ctx, 0, 0, w, h, 12)
    g = cairo.LinearGradient(0, 0, 0, h)
    g.add_color_stop_rgba(0, *hexc('#8fe6ff')); g.add_color_stop_rgba(1, *hexc('#2aa9e0'))
    ctx.set_source(g); ctx.fill()
    ctx.save(); rrect(ctx, 0, 0, w, h, 12); ctx.clip()
    glow(ctx, w / 2, h * 0.4, w * 0.6, '#ffffff', 0.45)
    draw_icon(ctx, icon, w / 2, h * 0.38, h * 0.26)
    g2 = cairo.LinearGradient(0, h * 0.55, 0, h)
    g2.add_color_stop_rgba(0, 0.0, 0.25, 0.5, 0); g2.add_color_stop_rgba(1, 0.0, 0.2, 0.45, 0.75)
    ctx.set_source(g2); ctx.rectangle(0, h * 0.55, w, h * 0.45); ctx.fill()
    if free_lt is not None and 0 <= free_lt < 0.25:
        ctx.set_source_rgba(1, 1, 1, 0.8 * (1 - free_lt / 0.25)); ctx.paint()
    ctx.restore()
    rrect(ctx, 0, 0, w, h, 12)
    ctx.set_source_rgba(1, 1, 1, 0.95); ctx.set_line_width(7); ctx.stroke()
    ltext(ctx, name, 22, h - 70, 46, outline=(0, 0.15, 0.35, 0.6), ow=4)
    # price row with generic coin
    cy = h - 30
    ctx.arc(40, cy - 13, 16, 0, TAU); ctx.set_source_rgba(1, 1, 1, 1); ctx.fill()
    ctx.arc(40, cy - 13, 10, 0, TAU); ctx.set_source_rgba(*hexc('#2a8fd8')); ctx.fill()
    pw = ltext(ctx, price, 66, cy, 40, outline=(0, 0.15, 0.35, 0.6), ow=4)
    if free_lt is not None and free_lt >= 0:
        p = clamp(free_lt / 0.12)
        ctx.set_source_rgba(*hexc('#ff2a2a')); ctx.set_line_width(9); ctx.set_line_cap(cairo.LINE_CAP_ROUND)
        ctx.move_to(18, cy - 10); ctx.line_to(18 + (pw + 64) * p, cy - 16); ctx.stroke()
        if free_lt > 0.08:
            s = pop(free_lt - 0.08, 0.12, 2.5)
            ctx.save(); ctx.translate(66 + pw + 90, cy - 14); ctx.scale(max(s, 1e-3), max(s, 1e-3))
            big_text(ctx, 'FREE', 0, 0, 58, '#c6ff7a', '#22c422', '#062a05', rot=-0.08, ow=6)
            ctx.restore()
            big_text(ctx, 'FREE', w * 0.76, h * 0.17, 84, '#c6ff7a', '#22c422', '#062a05', rot=0.18,
                     scale=pop(free_lt - 0.08, 0.12, 3.0))
    ctx.restore()


def nav_bar(ctx):
    ctx.set_source_rgba(0.02, 0.12, 0.3, 0.55); ctx.rectangle(0, 0, W, 150); ctx.fill()
    x = 40
    for tab in ('PLAY', 'SHOP', 'LOCKER', 'PASSES'):
        size = 44
        tw = text_width(ctx, tab, size)
        if tab == 'SHOP':
            rrect(ctx, x - 18, 45, tw + 36, 66, 12)
            ctx.set_source_rgba(*hexc('#b9e9ff')); ctx.fill()
            ltext(ctx, tab, x, 95, size, col=hexc('#0b2a5a'))
        else:
            ltext(ctx, tab, x, 95, size)
        x += tw + 60
    ctx.arc(W - 200, 80, 20, 0, TAU); ctx.set_source_rgba(1, 1, 1, 1); ctx.fill()
    ctx.arc(W - 200, 80, 12, 0, TAU); ctx.set_source_rgba(*hexc('#2a8fd8')); ctx.fill()
    ltext(ctx, '1,150', W - 170, 96, 44)


def sc_shop(ctx, t):
    g = cairo.RadialGradient(W * 0.55, H * 0.45, 100, W / 2, H / 2, H * 0.75)
    g.add_color_stop_rgba(0, *hexc('#2fd6f5')); g.add_color_stop_rgba(0.5, *hexc('#1288cf'))
    g.add_color_stop_rgba(1, *hexc('#0a3f86'))
    ctx.set_source(g); ctx.paint()
    ctx.save(); ctx.set_source_rgba(1, 1, 1, 0.06)
    for k in range(6):
        x0 = -400 + k * 330 + (t * 40) % 330
        ctx.move_to(x0, H); ctx.line_to(x0 + 90, H); ctx.line_to(x0 + 900, 0); ctx.line_to(x0 + 810, 0); ctx.close_path()
    ctx.fill(); ctx.restore()
    nav_bar(ctx)
    tk = t - m(8.42)
    token(ctx, 120, 250, 80 * bounce_in(tk), spin=tk * 2)
    big_text(ctx, 'ONE TOKEN =', 470, 250, 96, GOLD[0], GOLD[1], scale=pop(tk), maxw=640, rot=0, skew=-0.18)
    big_text(ctx, 'WHOLE ITEM SHOP', W / 2, 380, 118, '#ffffff', '#e6f6ff', '#0b2a5a', scale=pop(t - m(9.30)),
             maxw=980, rot=0, skew=-0.22)
    cw, ch, gap = 470, 360, 24
    x0, y0 = (W - (2 * cw + gap)) / 2, 480
    free_t = t - m(10.38)
    focus = None
    for ts, idx in [(m(11.04), 0), (m(11.86), 1), (m(12.64), 2)]:
        if t >= ts:
            focus = idx
    order = sorted(range(6), key=lambda i: i == focus)  # focused card drawn last (on top)
    for i in order:
        icon, name, price = SHOP_ITEMS[i]
        r, c = divmod(i, 2)
        s = bounce_in(t - (m(9.30) + i * 0.07))
        if focus is not None:
            s *= 1.1 if i == focus else 0.95
        fl = (free_t - i * 0.06) if free_t >= 0 else None
        shop_card(ctx, x0 + c * (cw + gap), y0 + r * (ch + gap), cw, ch, icon, name, price, s, fl, t)
    if free_t > 0 and t < m(11.04):
        slam(ctx, free_t - 0.35, 'ALL FREE!', 1730, 210, GREEN, glow_color='#7dff4a')
    cur = None
    for ts, txt in [(m(11.04), 'EVERY SKIN'), (m(11.86), 'EVERY EMOTE'), (m(12.64), 'EVERY PICKAXE')]:
        if t >= ts:
            cur = (ts, txt)
    if cur:
        slam(ctx, t - cur[0], cur[1], 1730, 170, WHITE)
    burst_particles(ctx, free_t, W / 2, 1000, seed=4, colors=('#7dff4a', '#ffffff', '#ffd23a'))


def mini_chest_wall(ctx, t, alpha=0.35):
    for r in range(14):
        for c in range(7):
            x = 80 + c * 155 + (r % 2) * 70
            y = ((r * 150 + t * 260) % (14 * 150)) - 100
            ctx.save()
            ctx.translate(x, y)
            ctx.scale(0.42, 0.42)
            ctx.push_group()
            chest(ctx, 0, 0, 120)
            ctx.pop_group_to_source()
            ctx.paint_with_alpha(alpha)
            ctx.restore()


def sc_odds(ctx, t):
    bg_gradient(ctx, '#0e2a6b', '#050c24')
    mini_chest_wall(ctx, t, 0.22)
    vignette(ctx, 0.6)
    lt = t - m(13.88)
    after = t - m(18.82)
    if after < 0:
        slam(ctx, lt, '1 IN', 560, 170, WHITE)
        prog = ease_out((t - m(14.36)) / 1.4)
        val = 137000 * prog
        if t >= m(14.36):
            big_text(ctx, number_roll(val), W / 2, 820, 250, '#ffffff', '#9fd3ff', scale=1 + 0.03 * math.sin(t * 40),
                     maxw=1000)
        slam(ctx, t - m(16.0), 'CHESTS', 1060, 190, GOLD)
        slam(ctx, t - m(16.74), "THAT'S HOW RARE", 1420, 130, RED)
        slam(ctx, t - m(17.98), 'BUT TODAY?', 1620, 140, WHITE)
    else:
        speed_lines(ctx, t, W / 2, 900, 0.3 * clamp(1 - after / 0.8), color='#7dff4a')
        slam(ctx, after, 'x10', 560, 360, FIRE, from_scale=3.2, glow_color='#ff3c00')
        slam(ctx, after - 0.1, '1 IN', 860, 150, WHITE)
        val = lerp(137000, 13700, ease_out(after / 0.5))
        big_text(ctx, number_roll(val), W / 2, 1080, 250, GREEN[0], GREEN[1], scale=pop(after - 0.1), maxw=1000)
        slam(ctx, t - m(19.14), 'THE CHANCE!', 1420, 170, GOLD)
        burst_particles(ctx, after, W / 2, 1000, seed=8, colors=('#7dff4a', '#ffffff', '#ffd23a'))


def sc_bed(ctx, t):
    up = t - m(22.30)
    if up < 0:
        bg_gradient(ctx, '#1b1f4a', '#07081c')
        glow(ctx, 860, 300, 220, '#fff2c0', 0.4)
        ctx.arc(860, 300, 90, 0, TAU); ctx.set_source_rgba(1, 0.97, 0.85, 1); ctx.fill()
        bed(ctx, W / 2, 1200, 330, t)
        alarm_clock(ctx, 230, 900, 110, t, 0)
        slam(ctx, t - m(20.36), 'WHY ARE YOU', 420, 130, WHITE)
        slam(ctx, t - m(21.04), 'STILL IN BED?!', 580, 160, RED)
    else:
        bg_gradient(ctx, '#ff3434', '#7a0000')
        rays(ctx, W / 2, 900, t, '#ffffff', 0.15, 16, 1.5)
        alarm_clock(ctx, W / 2, 1350, 230, t, ring=1.0)
        sh = math.sin(t * 80) * 10
        slam(ctx, up, 'GET', 560 + sh, 330, ('#ffffff', '#ffe0a0'), from_scale=3.2)
        slam(ctx, t - m(22.56), 'UP!', 900 - sh, 400, FIRE, from_scale=3.2, glow_color='#ffef3c')


def stamp(ctx, lt, text, y, size=170, cols=RED, rot=-0.18):
    if lt < 0:
        return
    s = pop(lt, 0.1, 3.0)
    ctx.save()
    ctx.translate(W / 2, y)
    ctx.rotate(rot)
    ctx.scale(max(s, 1e-3), max(s, 1e-3))
    w = min(text_width(ctx, text, size) + 90, 1000)
    rrect(ctx, -w / 2, -size * 0.75, w, size * 1.5, 28)
    ctx.set_source_rgba(*hexc('#ff2a2a')); ctx.set_line_width(16); ctx.stroke()
    big_text(ctx, text, 0, 0, size, cols[0], cols[1], '#ffffff', ow=size * 0.07, rot=0, maxw=w - 60)
    ctx.restore()


def sc_rapid(ctx, t):
    bg_gradient(ctx, '#2a0b4d', '#0b0216')
    rays(ctx, W / 2, 960, t, '#ff3cdc', 0.06, 14, 0.8)
    if t < m(24.90):
        slam(ctx, t - m(23.04), 'HANDS', 640, 220, WHITE)
        slam(ctx, t - m(23.50), 'TIRED?', 880, 240, BLUE)
        stamp(ctx, t - m(24.04), "DOESN'T MATTER", 1300)
    elif t < m(27.18):
        slam(ctx, t - m(24.90), 'SQUAD', 460, 200, WHITE)
        slam(ctx, t - m(25.48), 'OFFLINE?', 680, 200, BLUE)
        off = clamp((t - m(25.48)) / 0.5)
        for i, col in enumerate(['#4fd1ff', '#ff5ad1', '#7dff4a', '#ffd23a']):
            o = 1 - clamp((off * 4 - i))
            squad_icon(ctx, 210 + i * 220, 1000, 85 * bounce_in(t - m(24.9) - i * 0.05), o, col)
        stamp(ctx, t - m(26.20), "DOESN'T MATTER", 1380)
    elif t < m(29.76):
        slam(ctx, t - m(27.18), 'CHESTS OPENED', 420, 130, WHITE)
        prog = ease_out((t - m(27.36)) / 1.0)
        big_text(ctx, number_roll(1000 * clamp(prog)), W / 2, 700, 300, GOLD[0], GOLD[1],
                 scale=1 + 0.03 * math.sin(t * 50))
        for i in range(5):
            ph = t * 3 + i * 0.37
            chest(ctx, 140 + i * 200, 1150 + 30 * math.sin(ph * 4), 80, open_amt=0.8, t=t)
        if t >= m(29.08):
            stamp(ctx, t - m(29.08), 'NOTHING.', 1450, 200, ('#d0d0d0', '#7a7a7a'), rot=0.1)
    else:
        one = t - m(30.64)
        more = t - m(31.14)
        slam(ctx, t - m(29.76), 'THEN YOU OPEN', 430, 130, WHITE)
        if more >= 0:
            bg = clamp(1 - more / 0.3)
            glow(ctx, W / 2, 1100, 900, '#ffd23a', 0.6)
            rays(ctx, W / 2, 1100, t, '#fff2a0', 0.18, 20, 1.2)
        chest(ctx, W / 2, 1350, 260, glow_amt=1.0 if one >= 0 else 0.3,
              open_amt=0, t=t) if True else None
        slam(ctx, one, 'ONE.', 720, 300, GOLD, from_scale=3)
        slam(ctx, more, 'MORE.', 1000, 300, FIRE, from_scale=3, glow_color='#ff6a00')


def kid(ctx, x, y, s, col):
    ctx.set_source_rgba(*hexc(col))
    ctx.arc(x, y - s * 1.2, s * 0.45, 0, TAU); ctx.fill()
    rrect(ctx, x - s * 0.5, y - s * 0.7, s, s * 1.5, s * 0.3); ctx.fill()


def sc_kids(ctx, t):
    lt = t - m(31.6)
    bg_gradient(ctx, '#3a2414', '#0d0704')
    glow(ctx, W / 2, 1500, 900, '#ffb066', 0.25)
    z = 1 + lt * 0.03
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2)
    slam(ctx, t - m(31.84), 'ONE DAY...', 330, 170, ('#ffe8c8', '#ffb066'), from_scale=1.4)
    # silhouettes: parent + two kids
    kid(ctx, 760, 1720, 260, '#000000')
    kid(ctx, 360, 1760, 150, '#000000')
    kid(ctx, 540, 1780, 120, '#000000')
    if t >= m(33.0):
        sb = bounce_in(t - m(33.0))
        chars = int((t - m(34.92)) / 0.95 * 30) if t >= m(34.92) else 0
        speech_bubble(ctx, W / 2, 900, 940, 420, ['DID YOU PULL', 'THE PIRATE TOKEN?'], 92,
                      scale=sb, chars=chars)
        if t < m(34.92):
            big_text(ctx, '"DAD..."', W / 2, 900, 110, '#2a1a10', '#000000', '#ffffff', ow=0.01, rot=0,
                     shadow=False, scale=sb)
    ctx.restore()
    vignette(ctx, 0.8)


def sc_loser(ctx, t):
    bg_gradient(ctx, '#b00000', '#2a0000')
    rays(ctx, W / 2, 900, t, '#000000', 0.18, 12, -0.6)
    if t < m(38.08):
        slam(ctx, t - m(36.54), 'AND YOU WANNA SAY', 480, 110, WHITE)
        slam(ctx, t - m(37.38), 'NO?!', 950, 480, ('#ffffff', '#ffb0b0'), from_scale=3.5, rot=-0.1)
    else:
        slam(ctx, t - m(38.08), 'YOU WANNA BE THE', 360, 100, WHITE)
        lt = t - m(38.74)
        if lt >= 0:
            sh = math.sin(t * 90) * 12 * clamp(1 - lt / 0.6)
            ctx.save(); ctx.translate(sh, 0)
            stamp(ctx, lt, 'LOSER', 680, 300, ('#ffffff', '#ffc0c0'), rot=-0.12)
            ctx.restore()
        if t >= m(39.12):
            slam(ctx, t - m(39.12), 'WHO QUIT AT', 1060, 110, WHITE)
            chest(ctx, W / 2, 1600, 150, t=t, gold=False)
            slam(ctx, t - m(39.68), 'CHEST #999', 1300, 170, ('#dddddd', '#888888'))
            if t >= m(40.44):
                lt2 = t - m(40.44)
                ctx.save()
                ctx.set_source_rgba(1, 0.1, 0.1, 1); ctx.set_line_width(36); ctx.set_line_cap(cairo.LINE_CAP_ROUND)
                p = clamp(lt2 / 0.15)
                ctx.move_to(250, 1180); ctx.line_to(250 + 580 * p, 1180 + 580 * p); ctx.stroke()
                if lt2 > 0.08:
                    p2 = clamp((lt2 - 0.08) / 0.15)
                    ctx.move_to(830, 1180); ctx.line_to(830 - 580 * p2, 1180 + 580 * p2); ctx.stroke()
                ctx.restore()


def sc_grind(ctx, t):
    if t < m(43.0):
        bg_gradient(ctx, '#ffb347', '#ff5e3a')
        rays(ctx, W / 2, 1100, t, '#ffffff', 0.15, 18, 0.6)
        glow(ctx, W / 2, 1100, 600, '#fff2c0', 0.6)
        slam(ctx, t - m(41.9), 'NOT', 760, 300, WHITE, from_scale=3)
        slam(ctx, t - m(42.16), 'TODAY.', 1060, 320, GOLD, from_scale=3, glow_color='#ffd23a')
    elif t < m(43.86):
        bg_gradient(ctx, '#58c6ff', '#1a6be0')
        clouds(ctx, t * 6, 0.6)
        falling_lines(ctx, t, 0.5)
        lt = t - m(43.0)
        draw_icon(ctx, 'glider', W / 2, 1150 + math.sin(t * 6) * 20, 260)
        slam(ctx, lt, 'DROP IN!', 600, 260, WHITE)
    elif t < m(45.24):
        bg_gradient(ctx, '#4fb6ff', '#1149b5')
        rays(ctx, W / 2, 1150, t, '#ffffff', 0.12)
        lt = t - m(43.86)
        for i in range(3):
            o = clamp((lt - i * 0.22) / 0.15)
            x = 200 + i * 340
            chest(ctx, x, 1250, 130, open_amt=o, glow_amt=0.8, t=t)
            burst_particles(ctx, lt - i * 0.22, x, 1150, seed=20 + i, n=25, speed=900)
        slam(ctx, lt, 'LOOT', 520, 230, WHITE)
        slam(ctx, t - m(44.22), 'EVERY CHEST', 760, 170, GOLD)
    elif t < m(46.74):
        bg_gradient(ctx, '#3ccf6a', '#0d6b37')
        lt = t - m(45.24)
        r = lerp(900, 380, ease_out(lt / 1.4))
        storm_circle(ctx, W / 2, 1200, r, t)
        slam(ctx, lt, 'ROTATE.', 560, 240, WHITE)
        slam(ctx, t - m(45.90), 'REPEAT.', 820, 240, GREEN)
        # loop arrows
        ctx.save(); ctx.translate(W / 2, 1200); ctx.rotate(t * 5)
        ctx.set_source_rgba(1, 1, 1, 0.9); ctx.set_line_width(28); ctx.set_line_cap(cairo.LINE_CAP_ROUND)
        for k in range(2):
            ctx.arc(0, 0, 200, k * math.pi, k * math.pi + 2.4); ctx.stroke()
            a = k * math.pi + 2.4
            ctx.move_to(200 * math.cos(a) + 50 * math.cos(a - 1.2), 200 * math.sin(a) + 50 * math.sin(a - 1.2))
            ctx.line_to(200 * math.cos(a), 200 * math.sin(a))
            ctx.line_to(200 * math.cos(a) + 60 * math.cos(a + 0.4 - math.pi), 200 * math.sin(a) + 60 * math.sin(a + 0.4 - math.pi))
            ctx.stroke()
        ctx.restore()
    else:
        bg_gradient(ctx, '#1d1145', '#06020f')
        rays(ctx, W / 2, 1100, t, '#ff3c3c', 0.06)
        slam(ctx, t - m(46.74), "DON'T STOP", 480, 210, WHITE)
        lt = t - m(47.38)
        # digital clock
        hh, mm = END_TIME.split(':')
        end_min = int(hh) * 60 + int(mm) - 1
        show = f"{end_min // 60:02d}:{end_min % 60:02d}"
        if lt >= 0:
            s = bounce_in(lt)
            ctx.save(); ctx.translate(W / 2, 1000); ctx.scale(max(s, 1e-3), max(s, 1e-3))
            rrect(ctx, -400, -170, 800, 340, 40)
            ctx.set_source_rgba(0, 0, 0, 1); ctx.fill_preserve()
            ctx.set_source_rgba(*hexc('#ff3c3c')); ctx.set_line_width(14); ctx.stroke()
            blink = 1 if int(t * 4) % 2 == 0 else 0.25
            big_text(ctx, show, 0, 0, 230, '#ff6b6b', '#ff1f1f', '#300000', rot=0, skew=0, shadow=False,
                     alpha=blink, glow_color='#ff2a2a')
            ctx.restore()
        slam(ctx, t - m(48.18), 'LAST MINUTE!', 1400, 170, RED)


def sc_whisper(ctx, t):
    lt = t - m(48.9)
    burst = t - m(51.6)
    if burst < 0:
        bg_gradient(ctx, '#0b0718', '#000000')
        g = clamp(lt / 2.7)
        shake = g * g * 18
        sx = math.sin(t * 70) * shake
        glow(ctx, W / 2 + sx, 1150, 500 + 300 * g, '#ffd23a', 0.2 + 0.5 * g)
        sparkles(ctx, t, W / 2, 1150, 380, int(10 + 40 * g), size=0.8)
        chest(ctx, W / 2 + sx, 1250, 230, glow_amt=g, t=t)
        slam(ctx, t - m(49.42), 'THE NEXT CHEST', 420, 120, ('#ffffff', '#bbbbbb'), from_scale=1.3)
        slam(ctx, t - m(50.22), 'THAT GLOWS...', 580, 140, GOLD, from_scale=1.3)
        slam(ctx, t - m(51.24), 'COULD BE', 1640, 130, WHITE, from_scale=1.3)
    else:
        bg_gradient(ctx, '#ffcf3a', '#ff7a00')
        rays(ctx, W / 2, 1000, t, '#ffffff', 0.25, 22, 1.2)
        glow(ctx, W / 2, 1000, 900, '#ffffff', 0.7)
        chest(ctx, W / 2, 1450, 230, open_amt=clamp(burst / 0.12), glow_amt=1, t=t)
        burst_particles(ctx, burst, W / 2, 1250, seed=31, n=110, speed=2000)
        ty = lerp(1300, 900, ease_out(burst / 0.4))
        token(ctx, W / 2, ty, 300 * ease_out_back(burst / 0.35), spin=burst * 8, shine=(burst * 1.5) % 1)
        sparkles(ctx, t, W / 2, ty, 500, 60)
        slam(ctx, burst, 'YOURS.', 360, 300, ('#ffffff', '#fff2a0'), from_scale=3.2)
        slam(ctx, burst - 0.15, 'PIRATE TOKEN FOUND!', 1780, 110, ('#ffffff', '#fff2a0'))


def sc_final(ctx, t):
    bg_gradient(ctx, '#ffb03a', '#a3240b')
    rays(ctx, W / 2, 900, t, '#fff6b8', 0.2, 24, 0.7)
    glow(ctx, W / 2, 900, 800, '#fff2a0', 0.55)
    go = t - m(56.0)
    if go < 0:
        sparkles(ctx, t, W / 2, 1050, 520, 50)
        token(ctx, W / 2, 1050, 330, spin=t * 2.5, shine=(t * 0.9) % 1)
        rows = [(m(52.44), '2 HOURS', WHITE), (m(53.34), 'x10 LUCK', GREEN), (m(54.62), '0 EXCUSES', RED)]
        cur = None
        for ts, txt, c in rows:
            if t >= ts:
                cur = (ts, txt, c)
        if cur:
            slam(ctx, t - cur[0], cur[1], 380, 230, cur[2], from_scale=2.8)
        time_banner(ctx, 1700, lt=t - m(52.44))
    else:
        speed_lines(ctx, t, W / 2, 1000, 0.25)
        tk_y = 1240
        token(ctx, W / 2, tk_y, 270 * bounce_in(t - m(57.32)) if t >= m(57.32) else 0.01, spin=t * 3,
              shine=(t * 1.3) % 1)
        slam(ctx, go, 'GO.', 330, 220, WHITE, from_scale=3, x=W / 2 - 220, rot=-0.08, maxw=420)
        slam(ctx, t - m(56.56), 'GET.', 330, 220, GOLD, from_scale=3, x=W / 2 + 220, rot=-0.02, maxw=420)
        slam(ctx, t - m(57.00), 'THAT', 620, 240, WHITE, from_scale=3)
        slam(ctx, t - m(57.32), 'TOKEN!', 1560, 330, FIRE, from_scale=3.5, glow_color='#ff3c00')
        if t > m(57.32) + 0.5:
            burst_particles(ctx, t - m(57.32), W / 2, tk_y, seed=77, n=90)
        if t > m(58.1):
            time_banner(ctx, 1860 - 70, lt=t - m(58.1))


SCENES = [
    (0, sc_intro), (m(0), sc_listen), (m(3.50), sc_x10), (m(8.35), sc_shop), (m(13.80), sc_odds),
    (m(20.30), sc_bed), (m(22.95), sc_rapid), (m(31.60), sc_kids), (m(36.45), sc_loser),
    (m(41.80), sc_grind), (m(48.90), sc_whisper), (m(52.38), sc_final),
]


def scene_for(t):
    cur = SCENES[0]
    for s in SCENES:
        if t >= s[0]:
            cur = s
    return cur


def draw_frame(ctx, t):
    # camera punch + shake from hits
    shake = 0.0
    punch = 0.0
    flash = 0.0
    for ht, st, kind in HITS:
        d = t - ht
        if 0 <= d < 0.4:
            shake += st * 26 * math.exp(-d * 12)
            punch += st * 0.07 * math.exp(-d * 14)
            if kind in ('boom', 'stamp'):
                flash = max(flash, st * 0.55 * math.exp(-d * 18))
    for bt, down in BEATS:
        d = t - bt
        if 0 <= d < 0.3:
            punch += (0.035 if down else 0.018) * math.exp(-d * 12)
            if down:
                flash = max(flash, 0.13 * math.exp(-d * 14))
    # scene cut flash
    for st, _ in SCENES[1:]:
        d = t - st
        if 0 <= d < 0.1:
            flash = max(flash, 0.5 * (1 - d / 0.1))
    rnd = random.Random(int(t * FPS))
    ctx.save()
    ctx.translate(W / 2 + rnd.uniform(-1, 1) * shake, H / 2 + rnd.uniform(-1, 1) * shake)
    z = 1.0 + punch + min(0.035, 0.008 * (t - scene_for(t)[0]))  # slow push-in per scene
    ctx.scale(z, z)
    ctx.translate(-W / 2, -H / 2)
    scene_for(t)[1](ctx, t)
    ctx.restore()
    if flash > 0:
        ctx.set_source_rgba(1, 1, 1, min(flash, 0.8))
        ctx.paint()


def render_range(f0, f1, out):
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
    ctx = cairo.Context(surf)
    ctx.set_antialias(cairo.ANTIALIAS_GOOD)
    p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgra', '-s', f'{W}x{H}',
                          '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17',
                          '-pix_fmt', 'yuv420p', out], stdin=subprocess.PIPE)
    for f in range(f0, f1):
        t = f / FPS
        ctx.save()
        ctx.set_source_rgb(0, 0, 0); ctx.paint()
        draw_frame(ctx, t)
        ctx.restore()
        surf.flush()
        p.stdin.write(bytes(surf.get_data()))
    p.stdin.close()
    p.wait()


def still(t, out):
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
    ctx = cairo.Context(surf)
    draw_frame(ctx, t)
    surf.write_to_png(out)


if __name__ == '__main__':
    if sys.argv[1] == 'still':
        for i, ts in enumerate(sys.argv[2:]):
            still(float(ts), f'stills/s_{float(ts):06.2f}.png')
    else:
        f0, f1, out = int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
        render_range(f0, f1, out)
