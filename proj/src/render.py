# -*- coding: utf-8 -*-
import os, sys, math, re, subprocess, json
sys.path.insert(0, os.path.dirname(__file__))
from PIL import Image, ImageDraw, ImageChops
import numpy as np
import timeline, story
from gfx import *
import overlays as OV

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
FPS = 30
EP = None
CAPS = None
CLEAN = False      # Clip-Rendering: ohne HUD und Untertitel


# ------------------------------------------------------------------ Untertitel
from capalign import parse_cap, chunk_words, token_times


CAP_LEAD = 0.12   # Sekunden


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
                a_ = max(0.0, starts[k] - CAP_LEAD) if k else starts[k]     # Untertitel leicht vor dem Wort einblenden (Messung: im Schnitt ca. 0,1 s zu spaet)
                b_ = max(0.0, starts[k + 1] - CAP_LEAD) if k + 1 < len(chunks) else ends[k] + 0.2
                out.append((base + a_, base + max(b_, a_ + 0.15), ln["who"], ch))
    return out


def draw_caption(img, chunk, who, y):
    d = ImageDraw.Draw(img)
    col = {"max": WHITE, "mama": PINK, "harry": RED}.get(who, CYAN)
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
def fmt_eur(v):
    neg = v < -0.004
    v = abs(v)
    if v >= 10000:
        s = f"{v:,.0f}".replace(",", ".")
    elif v >= 1000:
        s = f"{v:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
    else:
        s = f"{v:.2f}".replace(".", ",")
    return ("-" if neg else "") + s + " €"


def hud_state(sh, lt):
    k0, r0 = sh["hud"]["konto"], sh["hud"]["rw"]
    kd, rd, kf, rf = k0, r0, 0, 0
    for te, v in sorted(sh["hud_events"], key=lambda x: x[0]):
        if lt < te:
            continue
        p = min(1.0, (lt - te) / 0.8)
        e = 1 - (1 - p) ** 3
        if "konto" in v:
            kd = k0 + (v["konto"] - k0) * e
            if p < 1: kf = 1 if v["konto"] > k0 else -1
            else: k0 = v["konto"]
        if "rw" in v:
            rd = r0 + (v["rw"] - r0) * e
            if p < 1: rf = 1 if v["rw"] > r0 else -1
            else: r0 = v["rw"]
    return kd, rd, kf, rf


def draw_hud(base, tag, kd, rd, kf, rf, t):
    c = Cv(W, 300)
    # Konto
    c.rect(30, 30, 600, 270, GOLD + (255,), r=40, ow=10)
    c.text((64, 76), f"TAG {tag} VON 100", 28, (60, 40, 0, 255), anchor="lm", f="blk")
    c.text((566, 76), f"NOCH {100 - tag} TAGE", 28, (60, 40, 0, 255), anchor="rm", f="blk")
    col = (30, 20, 0, 255)
    if kf > 0: col = (10, 120, 50, 255)
    elif kf < 0 or kd < -0.004: col = (200, 20, 40, 255)
    c.text((64, 148), fmt_eur(kd), 88, col, anchor="lm", f="blk")
    c.rect(60, 218, 570, 248, (60, 40, 0, 255), r=15)
    prog = max(0.012, min(1.0, max(kd, 0) / 1_000_000))
    c.rect(62, 220, 62 + 506 * prog, 246, (255, 255, 255, 255), r=13)
    c.text((315, 233), "ZIEL 1.000.000 €", 20, (255, 220, 120, 255), f="blk")
    # Rauswurf
    sx = 5 * math.sin(t * 50) if rd >= 70 else 0
    ocol = RED if rf > 0 else OUT
    c.rect(625 + sx, 30, 1050 + sx, 270, MAG + (255,), r=40, ow=10, oc=ocol)
    c.text((660 + sx, 76), "RAUSWURF", 28, WHITE, anchor="lm", f="blk")
    c.text((1020 + sx, 148), f"{int(round(rd))} %", 88, WHITE, anchor="rm", f="blk", ow=0)
    c.rect(660 + sx, 218, 1020 + sx, 248, (110, 10, 60, 255), r=15)
    c.rect(662 + sx, 220, 662 + sx + max(4, 356 * min(1, rd / 100)), 246, WHITE if rd < 70 else (255, 235, 90, 255), r=13)
    base.paste(c.out(), (0, 10), c.out())


_clipc = {}


def clip_dir(shot_id, k):
    return os.path.join(ROOT, "work", "clips", f"{shot_id}_{k}")


_rt_ep = {}


def _rt_get(tag, variant, tpath):
    """Episode (mit echtem Timing) fuer Code-gerenderte Clips; pro Prozess gecacht, Referenz bleibt (Overlay-Cache nutzt id())."""
    k = (tag, variant)
    if k not in _rt_ep:
        ov = None
        if tpath and os.path.exists(os.path.join(ROOT, tpath)):
            ov = json.load(open(os.path.join(ROOT, tpath), encoding="utf-8"))
        ep = timeline.build(tag, variant, ov)
        _rt_ep[k] = (ep, build_caps(ep))
    return _rt_ep[k]


def _rt_frame(a):
    """Ein Clip-Frame direkt aus dem Code (ohne HUD/Untertitel), 640 px breit, als JPG."""
    global CLEAN
    (tag, variant, tpath), t, outp = a
    ep, caps = _rt_get(tag, variant, tpath)
    CLEAN = True
    try:
        im = render_frame(ep, caps, t)
    finally:
        CLEAN = False
    im.resize((640, 1138), Image.LANCZOS).save(outp, quality=88)
    return 1


def prepare_clips(ep):
    """Extrahiert die Rueckblick-Clips einmalig als JPG-Folgen (30 fps, 640 px breit): per ffmpeg aus einem MP4 (src)
    oder direkt aus dem Code gerendert (rt=(tag, variante, timing-pfad), ss = Startzeit in der Folge)."""
    from multiprocessing import Pool
    jobs = []
    for sh in ep["shots"]:
        for k, c in enumerate(sh.get("clips", [])):
            d = clip_dir(sh["id"], k)
            if os.path.isdir(d) and len(os.listdir(d)) >= int(c["dur"] * FPS) - 2:
                continue
            os.makedirs(d, exist_ok=True)
            if c.get("rt"):
                for i in range(int(c["dur"] * FPS)):
                    jobs.append((tuple(c["rt"]), c["ss"] + i / FPS, os.path.join(d, f"{i + 1:04d}.jpg")))
                continue
            subprocess.run([ffmpeg_exe(), "-y", "-v", "error", "-ss", str(c["ss"]), "-t", str(c["dur"]), "-i", os.path.join(ROOT, c["src"]),
                            "-vf", f"fps={FPS},scale=640:-2", "-q:v", "3", os.path.join(d, "%04d.jpg")], check=True)
    if jobs:
        with Pool(max(1, (os.cpu_count() or 4) - 1)) as pool:
            for n, _ in enumerate(pool.imap(_rt_frame, jobs, chunksize=4)):
                if n % 100 == 0:
                    print(f"  clip-frames {n}/{len(jobs)}", flush=True)


def _draw_clips(base, sh, lt):
    clips = sh["clips"]
    tot = sum(c["dur"] for c in clips)
    x = min(lt, tot - 0.001)
    for k, c in enumerate(clips):
        if x < c["dur"]:
            break
        x -= c["dur"]
    idx = min(int(x * FPS) + 1, int(c["dur"] * FPS))
    key = (sh["id"], k, idx)
    if key not in _clipc:
        p = os.path.join(clip_dir(sh["id"], k), f"{idx:04d}.jpg")
        try:
            im = Image.open(p).convert("RGB")
        except Exception:
            im = None
        _clipc[key] = im
    im = _clipc[key]
    if im is None:
        return
    # leichter Zoom (Ken Burns) und Rahmen
    z = 1.0 + 0.04 * (lt / max(tot, 0.1))
    w, h = im.size
    im2 = im.resize((int(w * z), int(h * z)), Image.BILINEAR).crop(((int(w * z) - w) // 2, (int(h * z) - h) // 2, (int(w * z) - w) // 2 + w, (int(h * z) - h) // 2 + h))
    card = Image.new("RGBA", (w + 24, h + 24), (255, 255, 255, 255))
    card.paste(im2, (12, 12))
    m = Image.new("L", card.size, 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, card.size[0] - 1, card.size[1] - 1], radius=36, fill=255)
    card.putalpha(m)
    cx, cy = 540, 330 + card.size[1] // 2 + 20
    base.paste(card, (cx - card.size[0] // 2, cy - card.size[1] // 2), card)
    d = ImageDraw.Draw(base)
    d.rounded_rectangle([cx - card.size[0] // 2 + 20, cy - card.size[1] // 2 + 20, cx - card.size[0] // 2 + 250, cy - card.size[1] // 2 + 84], radius=18, fill=(20, 14, 52, 235), outline=(255, 214, 60), width=4)
    d.text((cx - card.size[0] // 2 + 135, cy - card.size[1] // 2 + 52), "BISHER", font=font("blk", 36), fill=(255, 214, 60), anchor="mm")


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


def render_frame(ep, caps, t):
    if ep.get("look") == 2:
        import look2
        return look2.frame(ep, t)
    sh = find_shot(ep, t)
    lt = t - sh["t0"]
    base = get_bg(sh["bg"]).convert("RGBA")
    if sh.get("clips"):
        _draw_clips(base, sh, lt)
    if sh.get("head"):
        hc = Cv(1000, 300)
        hc.text((500, 100), sh["head"][0], 150, GOLD, ow=14)
        hc.text((500, 230), sh["head"][1], 62, WHITE, ow=9)
        hp = ease(lt / 0.25)
        him = hc.out().resize((int(1000 * (0.7 + 0.3 * hp)), int(300 * (0.7 + 0.3 * hp))), Image.BILINEAR)
        base.paste(him, (540 - him.width // 2, 20 + (300 - him.height) // 2), him)
    ln = active_line(sh, lt)
    who = ln["who"] if ln else None
    ctx = {"mama_talking": who == "mama"}
    ch = sh.get("char")
    if ch and sh.get("char_at"):
        ch = dict(ch)
        for (te, v) in sh["char_at"]:
            if lt >= te:
                ch.update(v)
    # Tuer-Mama + andere "hinter Max" Overlays zuerst
    for o in sh.get("ov", []):
        if o["kind"] in ("mama_door", "koffer"):
            OV.draw_overlay(base, o, lt, sh["dur"], ctx)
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
    if sh.get("fg"):
        fg = get_fg(sh["fg"])
        base.paste(fg, (0, 0), fg)
    for o in sh.get("ov", []):
        if o["kind"] not in ("mama_door", "koffer"):
            OV.draw_overlay(base, o, lt, sh["dur"], ctx)
    # Titel-Slam
    if sh.get("slam"):
        e = lt - 0.2
        if e > 0:
            p = OV.ease_back(e / 0.3)
            c = Cv(1060, 380)
            c.text((530, 100), sh["slam"][0], 128, WHITE, ow=14)
            c.text((530, 250), sh["slam"][1], 88, GOLD, ow=12)
            im = c.out()
            im = im.resize((int(im.width * p), int(im.height * p)), Image.BILINEAR)
            base.paste(im, (int(540 - im.width / 2), int(560 - im.height / 2)), im)
    # HUD
    if not (CLEAN or sh.get("nohud")):
        kd, rd, kf, rf = hud_state(sh, lt)
        draw_hud(base, ep["tag"], kd, rd, kf, rf, t)
    # Muenz-Explosion bei Gewinn
    for o in sh.get("ov", []):
        if o["kind"] == "konto_pop" and o["text"].startswith("+"):
            el = lt - o["t"]
            if 0 <= el < 1.0:
                d_ = ImageDraw.Draw(base)
                for kk in range(16):
                    ang = kk * 2 * math.pi / 16 + 0.3 * (kk % 3)
                    sp = 380 + 70 * (kk % 4)
                    px = 300 + math.cos(ang) * sp * el
                    py = 150 + math.sin(ang) * sp * el + 900 * el * el
                    rr = 15 * (1 - el * 0.5)
                    d_.ellipse([px - rr, py - rr, px + rr, py + rr], fill=GOLD, outline=OUT, width=4)
                    d_.text((px, py), "€", font=font("blk", 15), fill=OUT, anchor="mm")
    # Untertitel
    cap_y = 1130 if (ch and ch.get("scale", 1) < 0.7) else 1450
    cap_y = sh.get("cap_y", cap_y)
    if not ch:
        cap_y = 1800 if sh["lines"] else cap_y
    for (a, b, w, chunk) in ([] if CLEAN else caps):
        if a <= t < b + 0.05:
            draw_caption(base, chunk, w, cap_y)
            break
    img = base.convert("RGB")
    # Cut-Blitz an Schnitten
    idx = ep["shots"].index(sh)
    if idx > 0 and lt < 0.14:
        img = Image.blend(img, Image.new("RGB", img.size, (255, 255, 255)), 0.30 * (1 - lt / 0.14))
    # Screenshake: Titel-Einschlag, Mama, Stempel
    amp = 0.0
    if sh.get("slam") and 0.5 < lt < 0.9:
        amp = 16 * (1 - (lt - 0.5) / 0.4)
    if who == "mama":
        amp = max(amp, 4.0)
    for o in sh.get("ov", []):
        if o["kind"] in ("stamp", "poll") and 0 < lt - o.get("t", 0) - (1.6 if o["kind"] == "poll" else 0) < 0.3:
            amp = max(amp, 10.0)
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
    """Kontaktbogen: je Shot ein Frame (bei 60 % der Shot-Dauer)."""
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
    v = f"-{variant}" if tag != 1 else ""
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
    if a.sheet:
        sheet(a.tag, a.variant, os.path.join(ROOT, "work", f"sheet_{a.tag}{a.variant}.png"))
    elif a.frame is not None:
        _init(a.tag, a.variant, a.timing)
        render_frame(EP, CAPS, a.frame).save(os.path.join(ROOT, "work", f"frame_{a.tag}{a.variant}_{a.frame}.png"))
    else:
        o = a.out or out_path(a.tag, a.variant, "_vorschau" if not a.audio else "")
        render(a.tag, a.variant, o, a.audio, a.timing, a.frames)
