import cairo, math
from gfx import W, H, TAU, clamp, lerp, ease_out, glow, token, star4, hexc

_IMG = {}


def img(name):
    if name not in _IMG:
        _IMG[name] = cairo.ImageSurface.create_from_png(f'img/{name}.png')
    return _IMG[name]


def kb(ctx, name, p, cx=(0.5, 0.5), z=(1.0, 1.08), cy=(0.5, 0.5), dark=0.0, desat=0.0, overlay=None):
    """Ken-Burns paint of a 16:9 image into the 9:16 frame. p = progress 0..1.
    overlay(ctx, iw, ih) draws in image coordinates."""
    s = img(name)
    iw, ih = s.get_width(), s.get_height()
    pe = p * p * (3 - 2 * p)
    zz = lerp(z[0], z[1], pe)
    k = H / ih * zz
    ctx.save()
    ctx.translate(W / 2, H / 2)
    ctx.scale(k, k)
    ctx.translate(-lerp(cx[0], cx[1], pe) * iw, -lerp(cy[0], cy[1], pe) * ih)
    ctx.set_source_surface(s, 0, 0)
    ctx.get_source().set_filter(cairo.FILTER_GOOD)
    ctx.paint()
    if overlay:
        overlay(ctx, iw, ih)
    ctx.restore()
    if desat > 0:
        ctx.save()
        ctx.set_operator(cairo.OPERATOR_HSL_SATURATION)
        ctx.set_source_rgba(0.5, 0.5, 0.5, desat)
        ctx.paint()
        ctx.restore()
    if dark > 0:
        ctx.set_source_rgba(0.01, 0.015, 0.04, dark)
        ctx.paint()
