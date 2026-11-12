# -*- coding: utf-8 -*-
"""STREAMER ODER OBDACHLOS? - Renderer. Aufruf:  python src/render.py 1 [--test 20]   -> tag-01/tag-01.mp4
Stimmen: tag-XX/audio/align.json + max_NN.mp3 / kowalski_NN.mp3 (Zeilen-Nr. = Reihenfolge in story.py)."""
import os, sys, json, math, subprocess, wave, time
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from PIL import Image
import story, sfx
from stills import *
from capalign import parse_cap, chunk_words
import imageio_ffmpeg

FPS = 30; SR = 44100
FF = imageio_ffmpeg.get_ffmpeg_exe()
PRE, GAP, POST = 0.22, 0.10, 0.40


def ease_back(p):
    if p >= 1: return 1.0
    c1 = 1.9; c3 = c1 + 1
    return 1 + c3 * (p - 1) ** 3 + c1 * (p - 1) ** 2


def load_audio(path):
    p = subprocess.run([FF, "-i", path, "-f", "s16le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True)
    return np.frombuffer(p.stdout, dtype=np.int16).astype(np.float32) / 32768


# ------------------------------------------------------------------ Szenen (gleiche Bilder wie die Standbilder)
def sc_spec(i):
    """Szene i (0-basiert) -> dict(bg, cards(fn(t, ctx)->state-key, draw), max, hud, stickers, slam)"""
    S = [
        dict(bg="room", max=dict(pose="hold", face="shock", prop="auszug", x=190, y=640, s=1.0), hud=(47.5, 7, None)),
        dict(bg="dark", slam=("STREAMER", "ODER OBDACHLOS?"), max=dict(pose="armsup", face="scream", x=300, y=1060, s=.62), hud=(47.5, 7, None)),
        dict(bg="room", max=dict(pose="shrug", face="deadpan", x=190, y=640, s=1.0), hud=(47.5, 7, None),
             stick=[(0.35, "EINZIMMERWOHNUNG", "18 m² · 450 €", CYAN_T, 540, 380, -3)]),
        dict(bg="desk", max=dict(pose="point", face="smug", x=330, y=1090, s=.62), hud=(47.5, 7, None),
             stick=[(0.30, "SETUP-LEVEL", "1 / 7", OR_T, 700, 420, 3)]),
        dict(bg="door", max=dict(pose="clasp", face="worry", x=-60, y=700, s=.92), hud=(47.5, 7, None)),
        dict(bg="dark", card="kaution", cardy=260, max=dict(pose="handshead", face="scream", x=300, y=1000, s=.7), hud=(47.5, 7, None)),
        dict(bg="dark", card="goal", cardy=260, max=dict(pose="point", face="smug", x=330, y=1060, s=.65), hud=(47.5, 7, None)),
        dict(bg="dark", card="rule", cardy=260, max=dict(pose="phone", face="joy", x=330, y=1060, s=.65), hud=(47.5, 7, None)),
        dict(bg="desk", max=dict(pose="hold", face="worry", x=330, y=1090, s=.62), hud=(47.5, 7, 1)),
        dict(bg="dark", card="chat", cardy=300, max=dict(pose="handshead", face="scream", x=300, y=1090, s=.66), hud=(47.5, 7, 3)),
        dict(bg="room", max=dict(pose="point", face="shock", x=190, y=640, s=1.0), hud=(47.5, 7, None), tick=(0.7, 6),
             stick=[(0.30, "ZUSCHAUER", "3", CYAN_T, 700, 380, 3)]),
        dict(bg="dark", card="poll", cardy=250, max=dict(pose="shrug", face="think", x=330, y=1290, s=.62), hud=(47.5, 6, None)),
    ]
    return S[i]


def draw_card(kind, y, state):
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    if kind == "kaution": card_kaution(im, y)
    elif kind == "goal": card_goal(im, y)
    elif kind == "rule": card_rule(im, y, n=state)
    elif kind == "chat":
        msgs = [("bot_7731", "KAUFE FOLLOWER!!! 0,99€", GREY_T), ("Oma_Inge_62", "Bist du der Junge aus Nr. 4?", CYAN_T), ("Troll_Tom", "Aufgeben. Jetzt.", RED_T)]
        card_chat(im, msgs[:state], y)
    elif kind == "poll": card_poll(im, ["12 STUNDEN", "NONSTOP STREAMEN"], ["MAMA ANRUFEN", "UM GELD BITTEN"], y)
    return im


# card_rule mit Reihenanzahl (ueberschreibt die Version aus stills.py)
def card_rule(img, y=260, n=4):
    c = Cv(W, 760)
    glass(c, 60, 10, W - 60, 740, LIME_T, r=40, ow=7)
    c.text((W / 2, 80), "SO BEZAHLT IHR MEINE MIETE", 46, LIME_T, f="blk")
    rows = [("♥", "1 LIKE", "1 €", RED_T), ("✎", "1 KOMMENTAR", "2 €", CYAN_T), ("➤", "1 TEILEN", "5 €", OR_T), ("★", "1 FOLLOWER", "10 €", LIME_T)]
    for i, (ic, lbl, val, col) in enumerate(rows[:n]):
        y0 = 140 + i * 142
        c.rect(100, y0, W - 100, y0 + 118, (14, 44, 56, 255), r=26, ow=4, oc=col)
        c.ell(170, y0 + 59, 38, 38, col, ow=0)
        if ic in "♥★": c.text((170, y0 + 62), ic, 44, OUT, f="bold")
        elif ic == "✎":
            c.rect(150, y0 + 42, 190, y0 + 68, OUT, r=8); c.poly([(160, y0 + 66), (156, y0 + 82), (174, y0 + 66)], OUT)
        else:
            c.poly([(152, y0 + 38), (192, y0 + 59), (152, y0 + 80), (160, y0 + 59)], OUT)
        c.text((240, y0 + 60), lbl, 48, WHITE_T, anchor="lm", f="blk")
        c.text((W - 140, y0 + 60), "= " + val, 56, col, anchor="rm", f="blk")
    img.alpha_composite(c.out(), (0, y))


# ------------------------------------------------------------------ Zeit/Audio
def word_times(ln, al):
    """Zeit je Untertitel-Wort relativ zum Zeilenanfang: Woerter nach Sprechlaenge auf die erkannten Phrasen verteilt."""
    toks = parse_cap(ln["cap"]); n = len(toks)
    ph = [(a, b, max(1, len(t))) for a, b, t in al["words_t"]]
    wl = [max(2, len("".join(ch for ch in w if ch.isalpha())) + (4 if any(ch.isdigit() for ch in w) else 0)) for w, _ in toks]
    tw = sum(ph_[2] for ph_ in ph); tl = sum(wl)
    # kumulative Position der Wortmitten -> Zeit ueber stueckweise lineare Abbildung der Phrasen
    cum = np.cumsum([0] + [p[2] for p in ph]) / tw
    st, en = [], []; acc = 0
    for w in wl:
        a, b = acc / tl, (acc + w) / tl; acc += w
        def tm(f):
            k = min(int(np.searchsorted(cum, f, side="right")) - 1, len(ph) - 1); k = max(k, 0)
            lo, hi = cum[k], cum[k + 1]; r = 0 if hi <= lo else (f - lo) / (hi - lo)
            return ph[k][0] + (ph[k][1] - ph[k][0]) * min(max(r, 0), 1)
        st.append(tm(a + 1e-4)); en.append(tm(b - 1e-4))
    return toks, st, en


def build_timeline(ep, al):
    T = 0.0; nline = 0; shots = []
    for sh in ep["shots"]:
        t0 = T; t = PRE; lines = []
        for ln in sh["lines"]:
            nline += 1; a = al[str(nline)]
            lines.append(dict(n=nline, t=t, dur=a["dur"], who=ln["who"], file=a["file"], speech=a["speech"], cap=ln["cap"], al=a))
            t += a["dur"] + GAP
        dur = t - GAP + POST
        shots.append(dict(t0=t0, dur=dur, lines=lines, sh=sh)); T += dur
    return shots, T


def build_audio(shots, total, adir):
    voice = np.zeros(int((total + 1) * SR), dtype=np.float32)
    kow = np.zeros_like(voice)
    for s in shots:
        for ln in s["lines"]:
            x = load_audio(os.path.join(adir, ln["file"])); i = int((s["t0"] + ln["t"]) * SR)
            tgt = kow if ln["who"] == "kowalski" else voice
            tgt[i:i + len(x)] += x[:len(tgt) - i]
    import numpy as _np
    # Kowalski: Tuer-Klang (dumpfer + kurzer Raumhall)
    kow = _np.pad(kow, (0, 0)); 
    kow_fx = room_fx(kow)[:len(kow)]
    kow_fx = np.pad(kow_fx, (0, max(0, len(kow) - len(kow_fx))))
    vo = voice + kow_fx
    return voice, kow_fx, vo


def room_fx(seg, wet=0.22, cutoff=3200.0, gain=0.9):
    n = 401; t = np.arange(n) - (n - 1) / 2
    h = np.sinc(2 * cutoff / SR * t) * np.hamming(n); h /= h.sum()
    L = len(seg) + n; N = 1 << int(np.ceil(np.log2(L + 1)))
    dry = np.fft.irfft(np.fft.rfft(seg, N) * np.fft.rfft(h, N), N)[n // 2:n // 2 + len(seg)]
    rng = np.random.default_rng(7); ir_len = int(0.38 * SR)
    ir = rng.standard_normal(ir_len) * np.exp(-np.arange(ir_len) / (0.10 * SR)); ir[:int(0.012 * SR)] = 0
    ir /= np.abs(ir).sum() / 6
    L2 = len(dry) + ir_len; N2 = 1 << int(np.ceil(np.log2(L2 + 1)))
    rev = np.fft.irfft(np.fft.rfft(dry, N2) * np.fft.rfft(ir, N2), N2)[:len(dry) + ir_len]
    out = np.zeros(len(rev), dtype=np.float32); out[:len(dry)] += dry * (1 - wet); out += rev * wet
    return (out * gain).astype(np.float32)


def sfx_events(shots):
    ev = []
    for i, s in enumerate(shots):
        t0 = s["t0"]; sp = sc_spec(i)
        if i > 0: ev.append((t0, "swish", 1.0))
        if "slam" in sp: ev += [(t0 + 0.25, "impact", 1.0)]
        if i == 0: ev.append((t0 + 0.0, "impact", 0.7))
        if sp.get("card") and sp["card"] != "rule": ev.append((t0 + 0.05, "whoosh", 0.8))
        for st in sp.get("stick", []): ev.append((t0 + st[0], "pop", 1.0))
        if sp.get("card") == "rule":
            for (k, dt) in rule_times(s): ev.append((t0 + dt, "coin" if k < 3 else "kaching", 1.0))
        if sp.get("card") == "chat":
            for dt in chat_times(s): ev.append((t0 + dt, "bloop", 1.0))
        if i == 4: ev.append((t0 + 0.05, "alert", 0.6))
        if i == 5: ev.append((t0 + 0.1, "alert", 0.9))
        if i == 8: ev.append((t0 + 0.15, "alert", 0.5))
        if i == 10: ev.append((t0 + sp["tick"][0], "bwomp", 1.0))
        if i == 11: ev.append((t0 + 0.05, "whoosh", 1.0)); ev.append((t0 + 1.6, "pop", 1.0))
    return ev


def rule_times(s):
    l1, l2 = s["lines"][1], s["lines"][2]
    return [(0, l1["t"] + 0.10), (1, l1["t"] + 1.70), (2, l1["t"] + 3.10), (3, l2["t"] + 0.12)]


def chat_times(s):
    l0, l1 = s["lines"][0], s["lines"][1]
    return [0.25, l0["t"] + 1.6, l1["t"] + 0.12]


# ------------------------------------------------------------------ Frames
_spr = {}


def max_sprite(m, mouth, blink):
    k = (m["pose"], m["face"], m.get("prop"), mouth, blink, m["s"])
    if k not in _spr:
        s = sprite(m["pose"], m["face"], mouth, blink, m.get("prop"))
        if m["s"] != 1.0: s = s.resize((int(s.width * m["s"]), int(s.height * m["s"])), Image.LANCZOS)
        _spr[k] = s
    return _spr[k]


_hud = {}


def hud_img(konto, days, tag, live):
    k = (konto, days, tag, live)
    if k not in _hud:
        im = Image.new("RGBA", (W, 260), (0, 0, 0, 0)); hud(im, konto, days, tag, live=live)
        _hud[k] = im.crop((0, 0, W, 260))
    return _hud[k]


def hud(img, konto, days, tag, live=None):
    # hud() aus stills.py zeichnet auf img (alpha_composite) -> hier auf transparente Flaeche
    from stills import hud as _h
    _h(img, konto, days, tag, live)


def pop_layer(layer, p, cx=W / 2, cy=H / 2):
    """Karte poppt ein: Skalierung 0.8->1 (ease_back) + Fade."""
    e = ease_back(p); s = 0.80 + 0.20 * e
    nw, nh = int(W * s), int(H * s)
    im = layer.resize((nw, nh), Image.BILINEAR)
    out = Image.new("RGBA", (W, H), (0, 0, 0, 0)); out.alpha_composite(im, (int(cx * (1 - s)), int(cy * (1 - s))))
    a = out.getchannel("A").point(lambda v: int(v * min(1, p * 2.5))); out.putalpha(a)
    return out


def make_caps(shots):
    caps = []   # (t0, t1, who, chunk)
    for s in shots:
        for ln in s["lines"]:
            toks, st, en = word_times(dict(cap=ln["cap"]), ln["al"])
            chunks = chunk_words(toks); pos = 0; base = s["t0"] + ln["t"]
            starts = []; ends = []
            for ch in chunks:
                starts.append(st[pos]); pos += len(ch); ends.append(en[pos - 1])
            for k, ch in enumerate(chunks):
                a = base + starts[k]; b = base + (starts[k + 1] if k + 1 < len(chunks) else ends[k] + 0.25)
                caps.append((a, max(b, a + 0.2), ln["who"], ch))
    return caps


def render(tag, test=None):
    ep = story.get(tag); adir = os.path.join(ROOT, f"tag-{tag:02d}", "audio")
    mod = T1 if tag == 1 else __import__(f"scenes_t{tag}")
    global PRE, GAP, POST
    if tag >= 2: PRE, GAP, POST = 0.12, 0.06, 0.28
    al = json.load(open(os.path.join(adir, "align.json")))
    shots, total = build_timeline(ep, al)
    print(f"Laenge {total:.1f} s, {len(shots)} Szenen")
    voice, kow, vo = build_audio(shots, total, adir)
    ev = mod.sfx(shots)
    mix = np.zeros(int((total + 1.0) * SR), dtype=np.float32)
    for (t, nm, g) in ev:
        x = sfx.S(nm); i = int(t * SR)
        if i < len(mix): mix[i:i + len(x)] += (x[:len(mix) - i] * sfx.GAIN.get(nm, 0.7) * g * 0.5)
    mus = sfx.music(total + 0.5, vo[:int((total + 0.5) * SR)])
    mix[:len(mus)] += mus * 0.55
    mix[:len(vo)] += vo[:len(mix)] * 1.0
    pk = np.abs(mix).max(); mix = mix / max(pk, 1e-6) * 0.89
    wp = os.path.join(ROOT, f"tag-{tag:02d}", "audio", "_mix.wav")
    with wave.open(wp, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype(np.int16).tobytes())
    # Stimm-Energie pro Frame (Mund)
    hop = SR // FPS
    mv = np.array([np.abs(voice[i:i + hop]).mean() if i < len(voice) else 0 for i in range(0, int((total + 1) * SR), hop)])
    mv_pk = np.percentile(mv[mv > 0.01], 90) if (mv > 0.01).any() else 0.1
    caps = make_caps(shots)
    nframes = int(total * FPS) if not test else int(test * FPS)
    out = os.path.join(ROOT, f"tag-{tag:02d}", f"tag-{tag:02d}.mp4" if not test else f"tag-{tag:02d}_test.mp4")
    pr = subprocess.Popen([FF, "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                           "-i", wp, "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k",
                           "-shortest", "-movflags", "+faststart", out], stdin=subprocess.PIPE)
    bgc = {}; cardc = {}; si = 0; t_start = time.time()
    for f in range(nframes):
        t = f / FPS
        while si + 1 < len(shots) and t >= shots[si + 1]["t0"]: si += 1
        s = shots[si]; lt = t - s["t0"]; sp = mod.spec(si)
        if si not in bgc: bgc[si] = get_bg(sp["bg"]).convert("RGBA")
        frame = bgc[si].copy()
        # Karte
        if sp.get("card"):
            kind = sp["card"]; state = mod.card_state(kind, sp, s, lt)
            key = (si, state)
            if key not in cardc: cardc[key] = mod.draw_card(sp, state)
            layer = cardc[key]
            if lt < 0.3: layer = pop_layer(layer, min(1, lt / 0.3), cx=W / 2, cy=sp["cardy"] + 380)
            frame.alpha_composite(layer)
        # Max
        m = sp["max"]; mouth = None
        spk = [ln for ln in s["lines"] if ln["who"] == "max" and ln["t"] <= lt <= ln["t"] + ln["dur"]]
        if spk:
            e = mv[min(f, len(mv) - 1)] / max(mv_pk, 1e-6)
            mouth = "open" if e > 0.75 else ("small" if e > 0.25 else None)
        blink = (lt % 3.2) > 3.08
        m = dict(m)
        for (tf, fc) in sp.get("face_ev", []):
            if lt >= mod.tref(s, tf): m["face"] = fc
        spr = max_sprite(m, mouth, blink)
        bob = math.sin(t * 4.2) * 5 + (math.sin(t * 9) * 3 if spk else 0)
        frame.alpha_composite(spr, (int(m["x"]), int(m["y"] + bob)))
        # Titel-Slam
        if "slam" in sp:
            p = min(1, max(0, (lt - 0.15) / 0.35)); e = ease_back(p)
            im = Image.new("RGBA", (W, H), (0, 0, 0, 0)); slam(im, sp["slam"][0], sp["slam"][1], y=560)
            sc = 0.5 + 0.5 * e; nw, nh = int(W * sc), int(H * sc)
            lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); lay.alpha_composite(im.resize((nw, nh), Image.BILINEAR), (int(W / 2 - nw / 2), int(H * 0.38 - nh * 0.38 + 560 * (1 - sc) * 0.1)))
            frame.alpha_composite(lay)
        # Sticker
        for (ts, lab, val, col, x, y, rot) in sp.get("stick", []):
            ts = mod.tref(s, ts)
            if lt >= ts:
                p = min(1, (lt - ts) / 0.30); e = ease_back(p)
                st = Image.new("RGBA", (W, H), (0, 0, 0, 0)); sticker(st, lab, val, col, x, y, rot)
                bb = st.getbbox()
                if bb:
                    crop = st.crop(bb); sc = max(0.05, 0.4 + 0.6 * e)
                    crop = crop.resize((max(1, int(crop.width * sc)), max(1, int(crop.height * sc))), Image.BILINEAR)
                    frame.alpha_composite(crop, (int((bb[0] + bb[2]) / 2 - crop.width / 2), int((bb[1] + bb[3]) / 2 - crop.height / 2)))
        # leichter Zoom
        z = 1 + 0.035 * min(1, lt / max(s["dur"], 1))
        dx, dy = int(W * (1 - 1 / z) / 2), int(H * (1 - 1 / z) / 2)
        frame = frame.resize((W, H), Image.BILINEAR, box=(dx, dy, W - dx, H - dy))
        # HUD
        konto, days, live = sp["hud"]; konto = mod.konto(sp, s, lt, konto)
        if "tick" in sp and lt >= sp["tick"][0]: days = sp["tick"][1]
        for (td, dv) in sp.get("days_ev", []):
            if lt >= mod.tref(s, td): days = dv
        frame.alpha_composite(hud_img(konto, days, mod.TAG, live), (0, 0))
        if "tick" in sp and sp["tick"][0] <= lt < sp["tick"][0] + 0.5 and int((lt - sp["tick"][0]) * 10) % 2 == 0:
            fl = Image.new("RGBA", (W, H), (255, 72, 60, 40)); frame.alpha_composite(fl)
        # Untertitel
        cur = [c for c in caps if c[0] <= t < c[1]]
        if cur:
            c0 = cur[-1]; fi = frame
            draw_caption(fi, c0[3], c0[2], 1600 if not sp["bg"] == "dark" or sp.get("card") is None else 1760)
        pr.stdin.write(frame.convert("RGB").tobytes())
        if f % 150 == 0: print(f"  Frame {f}/{nframes}  ({time.time() - t_start:.0f}s)", flush=True)
    pr.stdin.close(); pr.wait(); print("fertig:", out)


def draw_caption(img, chunk, who, y):
    caption(img, chunk, y=y, who=who)


class T1:
    TAG = 1
    spec = staticmethod(sc_spec)
    sfx = staticmethod(sfx_events)

    @staticmethod
    def card_state(kind, sp, s, lt):
        if kind == "rule": return sum(1 for (k, dt) in rule_times(s) if lt >= dt)
        if kind == "chat": return sum(1 for dt in chat_times(s) if lt >= dt)
        return None

    @staticmethod
    def draw_card(sp, state):
        return draw_card(sp["card"], sp["cardy"], state)

    @staticmethod
    def konto(sp, s, lt, base): return base

    @staticmethod
    def tref(s, t): return t


if __name__ == "__main__":
    tag = int(sys.argv[1]) if len(sys.argv) > 1 else 1
    test = float(sys.argv[sys.argv.index("--test") + 1]) if "--test" in sys.argv else None
    render(tag, test)
