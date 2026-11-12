# -*- coding: utf-8 -*-
import os, sys, math, re, subprocess, json
sys.path.insert(0, os.path.dirname(__file__))
from PIL import Image, ImageDraw, ImageChops
import timeline, story
from gfx import *
import fcart
import fcov as OV

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
FPS = 30
EP = None
CAPS = None


# ------------------------------------------------------------------ Untertitel
from capalign import parse_cap, chunk_words, token_times


def build_caps(ep):
    out = []   # (t_start, t_end, who, chunk)
    for sh in ep["shots"]:
        for ln in sh["lines"]:
            chunks = chunk_words(parse_cap(ln["cap"]))
            base = sh["t0"] + ln["t0"]
            st, en = token_times(ln)
            pos = 0
            starts, ends = [], []
            for ch in chunks:
                starts.append(st[pos]); pos += len(ch); ends.append(max(en[pos - 1], st[pos - 1]))
            for k, ch in enumerate(chunks):
                a_ = starts[k]
                b_ = starts[k + 1] if k + 1 < len(chunks) else ends[k] + 0.2
                out.append((base + a_, base + max(b_, a_ + 0.15), ln["who"], ch))
    return out


def draw_caption(img, chunk, who, y):
    d = ImageDraw.Draw(img)
    col = WHITE
    size = 78
    while True:
        f = font("blk", size)
        widths = [d.textlength(w + " ", font=f) for w, _ in chunk]
        total = sum(widths) - d.textlength(" ", font=f)
        if total <= 980 or size < 40:
            break
        size -= 4
    x = (W - total) / 2
    for (w, hl), wd in zip(chunk, widths):
        c = GOLD if hl else col
        d.text((x, y), w, font=f, fill=c, anchor="lm", stroke_width=10, stroke_fill=OUT)
        x += wd


# ------------------------------------------------------------------ HUD
def fmt_int(n):
    return f"{int(round(n)):,}".replace(",", ".")


def hud_state(sh, lt):
    cur = {"fans": sh["hud"]["fans"], "kasse": sh["hud"]["kasse"]}
    flash = {"fans": 0, "kasse": 0}
    prev = dict(cur)
    for te, v in sorted(sh["hud_events"], key=lambda x: x[0]):
        if lt < te:
            continue
        p = min(1.0, (lt - te) / 1.1)
        e = 1 - (1 - p) ** 3
        for k in ("fans", "kasse"):
            if k in v:
                a = prev[k]
                cur[k] = a + (v[k] - a) * e
                if p < 1:
                    flash[k] = 1 if v[k] > a else -1
                else:
                    prev[k] = v[k]
    return cur, flash, sh["hud"].get("liga", 0.02)


def fit_text(c, x, y, s, size, col, anchor, maxw):
    from PIL import ImageDraw as _D
    while size > 30 and _D.Draw(Image.new("RGB", (4, 4))).textlength(s, font=font("blk", size * 2)) / 2 > maxw:
        size -= 4
    c.text((x, y), s, size, col, anchor=anchor, f="blk")


def draw_hud(base, tag, cur, flash, liga, t):
    c = Cv(W, 300)
    # Fans (gold)
    c.rect(30, 30, 600, 270, GOLD + (255,), r=40, ow=10)
    c.text((64, 76), f"TAG {tag} VON 100", 28, (60, 40, 0, 255), anchor="lm", f="blk")
    c.text((566, 76), "KREISKLASSE C", 24, (60, 40, 0, 255), anchor="rm", f="blk")
    col = (30, 20, 0, 255)
    if flash["fans"] > 0:
        col = (10, 120, 50, 255)
    s = fmt_int(cur["fans"])
    fit_text(c, 64, 148, s, 88, col, "lm", 360)
    c.text((566, 160), "FANS", 38, (60, 40, 0, 255), anchor="rm", f="blk")
    c.rect(60, 218, 570, 248, (60, 40, 0, 255), r=15)
    c.rect(62, 220, 62 + max(4, 506 * liga), 246, (255, 255, 255, 255), r=13)
    c.text((315, 233), "ZIEL: CHAMPIONS LEAGUE", 20, (255, 220, 120, 255), f="blk")
    # Kasse (lila)
    ocol = (61, 220, 132) if flash["kasse"] > 0 else (RED if flash["kasse"] < 0 else OUT)
    c.rect(625, 30, 1050, 270, LILA_ + (255,), r=40, ow=10, oc=ocol)
    c.text((660, 76), "VEREINSKASSE", 28, WHITE, anchor="lm", f="blk")
    s2 = fmt_int(cur["kasse"]) + " €"
    fit_text(c, 1020, 150, s2, 88, GREEN if cur["kasse"] > 0.5 else (255, 120, 120), "rm", 360)
    c.rect(660, 218, 1020, 248, (60, 40, 140, 255), r=15)
    c.text((840, 233), "1 LIKE = 1 € · 1 FOLLOW = 5 €" if tag < 3 else "LIKE 1 € · FOLLOW 5 € · TEILEN 3 €", 19 if tag < 3 else 17, (200, 190, 255, 255), f="blk")
    base.paste(c.out(), (0, 10), c.out())


LILA_ = (108, 75, 208)


# ------------------------------------------------------------------ Frame
def find_shot(ep, t):
    for sh in ep["shots"]:
        if t < sh["t0"] + sh["dur"]:
            return sh
    return ep["shots"][-1]


def active_line(sh, lt):
    for ln in sh["lines"]:
        if ln["t0"] <= lt < ln["t0"] + ln["d"]:
            return ln
    return None


def ease(p):
    p = max(0, min(1, p))
    return 1 - (1 - p) ** 3


def in_win(wins, lt):
    for (a, b) in wins or []:
        if a <= lt < b:
            return True
    return False


def crowd_level(c, lt):
    lv = c.get("level", 0.0)
    if "to" in c:
        p = ease((lt - c["t0"]) / max(0.01, c["t1"] - c["t0"]))
        lv = lv + (c["to"] - lv) * p
    return lv


_act_sc = {}


def draw_actors(base, sh, lt, t, speaking):
    acts = sorted(sh.get("actors", []), key=lambda a: a["y"])
    pos = {}
    for a in acts:
        if a["n"] == "goal":
            g = fcart.goal_sprite(int(460 * a.get("s", 1.0)))
            base.paste(g, (int(a["x"] - g.width / 2), int(a["y"] - g.height)), g)
            continue
        if a["n"] == "bobby":
            blink = (t % 4.1) < 0.12
            sp = fcart.bobby_sprite(blink, "lazy")
            sc = a.get("s", 0.8) * (1.0 + 0.012 * math.sin(t * 2.6))
            key = ("bobby", blink, round(sc, 3))
            if key not in _act_sc:
                _act_sc[key] = sp.resize((int(sp.width * sc), int(sp.height * sc)), Image.LANCZOS)
            im = _act_sc[key]
            left, top = int(a["x"] - im.width / 2), int(a["y"] - im.height + 25)
            base.paste(im, (left, top), im)
            pos["bobby"] = (left, top, sc)
            continue
        spec = dict(fcart.CAST[a["n"]])
        up = in_win(a.get("up"), lt)
        hl = in_win(a.get("hl"), lt)
        if up:
            spec["arms"] = "up"
            spec["mood"] = "open"
        if hl:
            spec["mood"] = "open" if spec.get("mood") != "open" else "smile"
        sp = fcart.player_sprite(spec)
        sc = a.get("s", 0.55) * (1.12 if hl else 1.0)
        key = (a["n"], up, hl, round(sc, 3), spec.get("mood"))
        if key not in _act_sc:
            _act_sc[key] = sp.resize((int(sp.width * sc), int(sp.height * sc)), Image.LANCZOS)
        im = _act_sc[key]
        if up or hl:
            jump = 22 * abs(math.sin(t * 9 + a["x"]))
        else:
            jump = 3 * math.sin(t * 2.4 + a["x"] * 0.01)
        left, top = int(a["x"] - im.width / 2), int(a["y"] - im.height - jump)
        base.paste(im, (left, top), im)
        if a.get("leash"):
            pos["leash"] = (left + 252 * sc, top + 380 * sc)
    if "leash" in pos and "bobby" in pos:      # Ahmad haelt Bobby an der Leine
        hx, hy = pos["leash"]
        bl, bt, bs = pos["bobby"]
        cx, cy = bl + 215 * bs, bt + 425 * bs
        d_ = ImageDraw.Draw(base)
        pts = []
        for i in range(31):
            u = i / 30
            pts.append((hx * (1 - u) + cx * u, hy * (1 - u) + cy * u + 60 * 4 * u * (1 - u)))
        d_.line(pts, fill=(26, 16, 51), width=13, joint="curve")
        d_.line(pts, fill=(228, 60, 70), width=7, joint="curve")
        d_.ellipse([hx - 13, hy - 13, hx + 13, hy + 13], outline=(26, 16, 51), width=5)


def _ease_io(p):
    p = max(0.0, min(1.0, p))
    return p * p * (3 - 2 * p)


def cam_final(sh):
    x, y, z = sh["cam"]
    px, py, pz = sh.get("push", (0, 0, 0))
    return (x + px, y + py, z + pz)


def cam_at(ep, i, lt):
    """Kamera (cx, cy, zoom): faehrt am Shot-Anfang vom Endpunkt des vorherigen Shots zum Ziel, danach langsamer Schub."""
    sh = ep["shots"][i]
    tgt = sh["cam"]
    prev = cam_final(ep["shots"][i - 1]) if i > 0 and ep["shots"][i - 1].get("world") else sh.get("cam0", tgt)
    p = _ease_io(lt / max(0.1, sh.get("travel", 1.7)))
    x = prev[0] + (tgt[0] - prev[0]) * p
    y = prev[1] + (tgt[1] - prev[1]) * p
    z = math.exp(math.log(prev[2]) + (math.log(tgt[2]) - math.log(prev[2])) * p)
    q = lt / max(0.1, sh["dur"])
    px, py, pz = sh.get("push", (0, 0, 0))
    return (x + px * q, y + py * q, z + pz * q)


def render_frame(ep, caps, t):
    sh = find_shot(ep, t)
    lt = t - sh["t0"]
    WORLD = bool(sh.get("world"))
    ln = active_line(sh, lt)
    if WORLD:
        import stadium
        cur0, _, _ = hud_state(sh, lt)
        cam = cam_at(ep, ep["shots"].index(sh), lt)
        acts = []
        for a in ep.get("world_actors", []):
            if a["n"] in sh.get("whide", []):
                continue
            a2 = dict(a)
            ov_ = sh.get("wact", {}).get(a["n"], {})
            a2["up"] = in_win(ov_.get("up"), lt)
            a2["hl"] = in_win(ov_.get("hl"), lt)
            if ov_.get("path"):        # Bewegung: Keyframes (t, x, y), dazwischen weich
                pth = sorted(ov_["path"], key=lambda k: k[0])
                if lt <= pth[0][0]:
                    a2["x"], a2["y"] = pth[0][1], pth[0][2]
                elif lt >= pth[-1][0]:
                    a2["x"], a2["y"] = pth[-1][1], pth[-1][2]
                else:
                    for p0, p1 in zip(pth, pth[1:]):
                        if p0[0] <= lt <= p1[0]:
                            u = _ease_io((lt - p0[0]) / max(0.01, p1[0] - p0[0]))
                            a2["x"] = p0[1] + (p1[1] - p0[1]) * u
                            a2["y"] = p0[2] + (p1[2] - p0[2]) * u
                            a2["hl"] = a2["hl"] or ov_.get("run", False)
                            break
                a2["s"] = round(0.0011 * max(1.0, a2["y"] - 1000), 3) if ov_.get("scale_by_y") else a2.get("s")
            acts.append(a2)
        ch_ = sh.get("wcheer", False)
        if isinstance(ch_, (list, tuple)):
            ch_ = in_win([ch_], lt)
        gp_ = sh.get("grass", 0)
        if isinstance(gp_, (list, tuple)):
            gp_ = _ease_io((lt - gp_[0]) / max(0.01, gp_[1] - gp_[0]))
        base = stadium.render_view(cam, t, cur0["fans"], ch_, acts, {"markers": sh.get("markers"), "grass": gp_, "imbiss": sh.get("imbiss"), "lights": sh.get("lights")},
                                   speaking=bool(ln)).convert("RGBA")
        dm = sh.get("dim") or 0
        if sh.get("dimfx"):
            ta, tb, d0, d1 = sh["dimfx"]
            dm = d0 + (d1 - d0) * _ease_io((lt - ta) / max(0.01, tb - ta))
        if dm:
            base = Image.alpha_composite(base, Image.new("RGBA", base.size, (12, 8, 34, int(255 * dm))))
    else:
        base = get_bg(sh["bg"]).convert("RGBA")
    who = ln["who"] if ln else None
    ctx = {}
    ch = sh.get("char")
    cr = sh.get("crowd")
    if cr and sh["bg"] == "huegel":
        cheer = cr.get("cheer", False)
        if isinstance(cheer, (list, tuple)):
            cheer = in_win([cheer], lt)
        if "count" in cr:
            n0 = cr["count"]
            if "to" in cr:
                n0 = n0 + (cr["to"] - n0) * ease((lt - cr["t0"]) / max(0.01, cr["t1"] - cr["t0"]))
            fcart.draw_rows(base, n0, t, cheer, in_win(cr.get("wave"), lt), cr.get("seats"))
        else:
            fcart.draw_crowd(base, crowd_level(cr, lt), t, cheer, cr.get("ghost", False))
    draw_actors(base, sh, lt, t, who)
    if ch:
        scale = ch.get("scale", 1.0)
        mo = None
        if who == "max":
            mo = ["open", "small", "open", None, "small", "open"][int(t * 12) % 6]
        blink = (t % 3.3) < 0.12
        sp = sprite(ch["pose"], ch["face"], mo, blink, ch.get("prop"))
        if abs(scale - 1) > 0.01:
            key = (ch["pose"], ch["face"], mo, blink, ch.get("prop"), scale)
            if key not in render_frame.sc:
                render_frame.sc[key] = sp.resize((int(sp.width * scale), int(sp.height * scale)), Image.LANCZOS)
            sp = render_frame.sc[key]
        x = ch.get("x", 540)
        top = ch.get("y", 800)
        dy = 7 * math.sin(t * 3.1) + (1 - ease(lt / 0.25)) * 80
        dx = 5 * math.sin(t * 55) if ch["face"] in ("scream", "shock") and lt < 1.5 else 0
        if who == "max":
            dy += 5 * abs(math.sin(t * 9))
        base.paste(sp, (int(x - sp.width / 2 + dx), int(top + dy)), sp)
    for o in sh.get("ov", []):
        OV.draw_overlay(base, o, lt, sh["dur"], ctx)
    # Titel-Slam
    if sh.get("slam"):
        e = lt - 0.2
        if 0 < e < 2.6:
            p = OV.ease_back(e / 0.3)
            if e > 2.2:
                p *= max(0.0, (2.6 - e) / 0.4)
            c = Cv(1060, 380)
            c.text((530, 100), sh["slam"][0], 128, WHITE, ow=14)
            c.text((530, 250), sh["slam"][1], 88, GOLD, ow=12)
            im = c.out()
            im = im.resize((max(1, int(im.width * p)), max(1, int(im.height * p))), Image.BILINEAR)
            base.paste(im, (int(540 - im.width / 2), int(560 - im.height / 2)), im)
    # HUD
    cur, fl, liga = hud_state(sh, lt)
    draw_hud(base, ep["tag"], cur, fl, liga, t)
    # Konfetti bei Toren
    for o in sh.get("ov", []):
        if o["kind"] == "word" and o.get("col") == "g":
            el = lt - o["t"]
            if 0 <= el < 1.6:
                d_ = ImageDraw.Draw(base)
                for kk in range(44):
                    ang = kk * 2 * math.pi / 44 + 0.3 * (kk % 3)
                    sp_ = 300 + 90 * (kk % 5)
                    px = 540 + math.cos(ang) * sp_ * el * 0.9
                    py = 900 + math.sin(ang) * sp_ * el * 0.7 + 500 * el * el
                    col = [GOLD, LILA_, WHITE, GREEN][kk % 4]
                    d_.rectangle([px - 8, py - 8, px + 8, py + 8], fill=col, outline=OUT, width=3)
    # Untertitel
    if ch:
        cap_y = min(1850, int(ch.get("y", 800) + 650 * ch.get("scale", 1.0)))
    else:
        cap_y = 1850 if sh["lines"] else 1450
    for (a, b, w, chunk) in caps:
        if a <= t < b + 0.05:
            draw_caption(base, chunk, w, cap_y)
            break
    img = base.convert("RGB")
    # Cut-Blitz an Schnitten
    idx = ep["shots"].index(sh)
    if idx > 0 and lt < 0.14 and not (WORLD and ep["shots"][idx - 1].get("world")):
        img = Image.blend(img, Image.new("RGB", img.size, (255, 255, 255)), 0.30 * (1 - lt / 0.14))
    # Screenshake: Titel-Einschlag, Tor
    amp = 0.0
    if sh.get("slam") and 0.5 < lt < 0.9:
        amp = 16 * (1 - (lt - 0.5) / 0.4)
    for o in sh.get("ov", []):
        if o["kind"] == "word" and 0 < lt - o.get("t", 0) < 0.35:
            amp = max(amp, 12.0)
    if amp > 0.5:
        img = ImageChops.offset(img, int(amp * math.sin(t * 71)), int(amp * math.cos(t * 83)))
    return img


render_frame.sc = {}


# ------------------------------------------------------------------ Encoding
def ffmpeg_exe():
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


def _init(tag, variant, ov_path):
    global EP, CAPS
    ov = None
    if ov_path and os.path.exists(ov_path):
        ov = json.load(open(ov_path, encoding="utf-8"))
    EP = timeline.build(tag, variant, ov)
    CAPS = build_caps(EP)


def _frame(i):
    return render_frame(EP, CAPS, i / FPS).tobytes()


def render(tag, variant, out, audio=None, ov_path=None, frames=None):
    from multiprocessing import Pool
    _init(tag, variant, ov_path)
    n = int(math.ceil(EP["total"] * FPS)) if frames is None else frames
    cmd = [ffmpeg_exe(), "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-"]
    if audio:
        cmd += ["-i", audio, "-c:a", "aac", "-b:a", "192k", "-shortest"]
    cmd += ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-preset", "medium", "-movflags", "+faststart", out]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.DEVNULL)
    with Pool(max(1, (os.cpu_count() or 4) - 1), initializer=_init, initargs=(tag, variant, ov_path)) as pool:
        for k, fr in enumerate(pool.imap(_frame, range(n), chunksize=6)):
            p.stdin.write(fr)
            if k % 150 == 0:
                print(f"  {k}/{n}", flush=True)
    p.stdin.close()
    p.wait()
    print("fertig:", out, f"({EP['total']:.1f}s)")


def sheet(tag, variant, out):
    """Kontaktbogen: je Shot ein Frame (bei 70 % der Shot-Dauer)."""
    _init(tag, variant, None)
    ims = []
    for sh in EP["shots"]:
        t = sh["t0"] + min(sh["dur"] * 0.7, sh["dur"] - 0.1)
        ims.append(render_frame(EP, CAPS, t).resize((360, 640), Image.LANCZOS))
    cols = 6
    rows = math.ceil(len(ims) / cols)
    sh_ = Image.new("RGB", (cols * 360, rows * 640), (0, 0, 0))
    for i, im in enumerate(ims):
        sh_.paste(im, ((i % cols) * 360, (i // cols) * 640))
    sh_.save(out)


def out_path(tag, variant, suffix=""):
    d = os.path.join(ROOT, f"tag-{tag:02d}")
    os.makedirs(d, exist_ok=True)
    v = f"-{variant}" if tag >= 2 else ""
    return os.path.join(d, f"tag-{tag:02d}{v}{suffix}.mp4")


if __name__ == "__main__":
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument("tag", type=int)
    ap.add_argument("variant", nargs="?", default="A")
    ap.add_argument("--sheet", action="store_true")
    ap.add_argument("--frame", type=float)
    ap.add_argument("--frames", type=int)
    ap.add_argument("--audio")
    ap.add_argument("--timing")
    ap.add_argument("--out")
    a = ap.parse_args()
    os.makedirs(os.path.join(ROOT, "work"), exist_ok=True)
    if a.sheet:
        sheet(a.tag, a.variant, os.path.join(ROOT, "work", f"sheet_{a.tag}{a.variant}.png"))
    elif a.frame is not None:
        _init(a.tag, a.variant, a.timing)
        render_frame(EP, CAPS, a.frame).save(os.path.join(ROOT, "work", f"frame_{a.tag}{a.variant}_{a.frame}.png"))
    else:
        o = a.out or out_path(a.tag, a.variant, "_vorschau" if not a.audio else "")
        render(a.tag, a.variant, o, a.audio, a.timing, a.frames)
