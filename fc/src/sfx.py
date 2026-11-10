# -*- coding: utf-8 -*-
"""Synthetisierte Soundeffekte + Musikbett (numpy). Platzhalter, bis echte ElevenLabs-SFX vorliegen."""
import numpy as np

SR = 44100
RNG = np.random.default_rng(11)


def T(d):
    return np.arange(int(d * SR)) / SR


def env(n, a=0.005, d=0.2, curve=3.0):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / max(d, 1e-4)) ** 1.0
    return e


def lp(x, fc):
    a = np.exp(-2 * np.pi * fc / SR)
    y = np.zeros_like(x); s = 0.0
    for i in range(len(x)):
        s = (1 - a) * x[i] + a * s
        y[i] = s
    return y


def lp_fast(x, fc):
    """schneller FFT-Tiefpass."""
    N = len(x)
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(N, 1 / SR)
    X *= 1 / (1 + (f / fc) ** 4)
    return np.fft.irfft(X, N)


def hp_fast(x, fc):
    return x - lp_fast(x, fc)


def tone(f, d, a=0.005, dec=0.2, kind="sine", vib=0):
    t = T(d)
    ph = 2 * np.pi * np.cumsum((f * (1 + vib * np.sin(2 * np.pi * 5.5 * t))) / SR) if vib else 2 * np.pi * f * t
    if kind == "sine":
        w = np.sin(ph)
    elif kind == "saw":
        w = 2 * ((ph / (2 * np.pi)) % 1) - 1
    elif kind == "square":
        w = np.sign(np.sin(ph))
    elif kind == "tri":
        w = 2 * np.abs(2 * ((ph / (2 * np.pi)) % 1) - 1) - 1
    return w * env(len(t), a, dec)


def noise(d, a=0.002, dec=0.1):
    n = int(d * SR)
    return RNG.standard_normal(n) * env(n, a, dec)


def A(*xs):
    n = max(len(x) for x in xs)
    out = np.zeros(n)
    for x in xs:
        out[:len(x)] += x
    return out


def place(buf, x, t, g=1.0):
    i = int(t * SR)
    if i >= len(buf):
        return
    x = x[:len(buf) - i]
    buf[i:i + len(x)] += x * g


def glide(f0, f1, d, kind="sine", a=0.005, dec=0.3):
    t = T(d)
    f = f0 * (f1 / f0) ** (t / d)
    ph = 2 * np.pi * np.cumsum(f) / SR
    w = np.sin(ph) if kind == "sine" else (2 * ((ph / (2 * np.pi)) % 1) - 1)
    return w * env(len(t), a, dec)


# ------------------------------------------------------------------ Effekte
def scratch_drop(_):
    out = np.zeros(int(2.2 * SR))
    n = noise(0.5, 0.005, 0.2)
    f = np.linspace(1, 0, len(n))
    sc = hp_fast(n, 900) * (0.6 + 0.4 * np.sin(2 * np.pi * 22 * T(0.5)[:len(n)]))
    sc += glide(1400, 300, 0.5, "saw", 0.003, 0.25) * 0.5
    place(out, sc, 0, 0.5)
    place(out, glide(150, 34, 1.3, "sine", 0.005, 0.7), 0.52, 1.0)
    place(out, glide(300, 60, 0.4, "sine", 0.002, 0.15), 0.52, 0.4)
    return out


def stinger(_):
    t = T(1.0)
    f = 330 * (2 ** (t * 1.2))
    ph = 2 * np.pi * np.cumsum(f) / SR
    w = (2 * ((ph / (2 * np.pi)) % 1) - 1) * (0.7 + 0.3 * np.sin(2 * np.pi * 13 * t))
    return lp_fast(w, 3500) * env(len(t), 0.01, 0.5) * 0.5


def slap(_):
    x = lp_fast(noise(0.25, 0.001, 0.04), 2500) * 0.8
    x2 = np.zeros(len(x)); x2 += tone(110, 0.25, 0.001, 0.06)[:len(x)] * 0.6
    return x + x2


def door(g=1.0):
    out = np.zeros(int(0.9 * SR))
    place(out, lp_fast(noise(0.5, 0.001, 0.09), 700) * 1.3, 0, 1)
    place(out, glide(90, 40, 0.5, "sine", 0.001, 0.12), 0, 1.1)
    place(out, hp_fast(noise(0.08, 0.0005, 0.02), 1500), 0, 0.3)
    return out * g


def calc(_):
    out = np.zeros(int(1.6 * SR))
    for i, tt in enumerate(np.cumsum(RNG.uniform(0.09, 0.17, 9))):
        place(out, A(tone(1500 + 120 * (i % 3), 0.05, 0.001, 0.015, "square") * 0.25, hp_fast(noise(0.02, 0.0005, 0.006), 2000) * 0.3), tt, 0.8)
    return out


def wah(_):
    out = np.zeros(int(2.4 * SR))
    for k, (f, d, t0) in enumerate(((247, 0.55, 0), (233, 0.55, 0.6), (220, 0.55, 1.2), (196, 0.9, 1.8))):
        x = tone(f, d, 0.04, d * 0.7, "saw", vib=0.02 if k == 3 else 0)
        wob = 0.55 + 0.45 * np.sin(2 * np.pi * 3.2 * T(d) + k)
        x = lp_fast(x, 1100) * wob
        place(out, x, t0, 0.6)
    return out


def tada(_):
    out = np.zeros(int(1.8 * SR))
    for i, f in enumerate((523, 659, 784)):
        place(out, tone(f, 0.25, 0.005, 0.14, "tri") * 0.4, i * 0.08, 1)
    for f in (523, 659, 784, 1047):
        place(out, A(tone(f, 1.2, 0.01, 0.5, "tri") * 0.3, tone(f * 2, 1.0, 0.01, 0.3, "sine") * 0.1), 0.3, 1)
    return out


def coins(_):
    out = np.zeros(int(1.6 * SR))
    for tt in np.sort(RNG.uniform(0, 1.0, 14)):
        f = RNG.choice([1568, 1760, 2093, 2349, 2637])
        place(out, A(tone(f, 0.35, 0.001, 0.08, "sine") * 0.25, tone(f * 2.76, 0.2, 0.001, 0.04) * 0.08), tt, 1)
    return out


def ping(f=1175):
    return A(tone(f, 0.45, 0.002, 0.12, "sine") * 0.5, tone(f * 2, 0.3, 0.002, 0.07) * 0.15)


def cash(_):
    out = np.zeros(int(1.4 * SR))
    place(out, hp_fast(noise(0.05, 0.0005, 0.012), 3000) * 0.6, 0, 1)
    for t0, f in ((0.03, 2093), (0.12, 2637)):
        place(out, A(tone(f, 0.9, 0.001, 0.28, "sine") * 0.4, tone(f * 2.4, 0.6, 0.001, 0.15) * 0.15), t0, 1)
    place(out, lp_fast(noise(0.12, 0.001, 0.03), 900) * 0.5, 0.0, 1)
    return out


def orch_hit(_):
    out = np.zeros(int(1.6 * SR))
    for f in (110, 165, 220, 277, 330):
        place(out, lp_fast(tone(f, 1.2, 0.005, 0.45, "saw"), 1800) * 0.25, 0, 1)
    place(out, lp_fast(noise(0.3, 0.002, 0.05), 3000) * 0.4, 0, 1)
    return out


def ticks(n, gap=0.5, g=0.5):
    out = np.zeros(int((n * gap + 0.6) * SR))
    for i in range(n):
        f = 1900 if i % 2 == 0 else 1500
        place(out, A(tone(f, 0.04, 0.0005, 0.01, "square") * 0.2, hp_fast(noise(0.02, 0.0005, 0.005), 2500) * 0.25), i * gap, g)
    return out


def watch_tick(_):
    out = ticks(5, 0.34, 0.8)
    place(out, tone(2093, 1.0, 0.002, 0.3) * 0.3, 1.75, 1)
    return out


def sparkle(_):
    out = np.zeros(int(1.5 * SR))
    for i, f in enumerate((1568, 1760, 2093, 2349, 2637, 3136, 3520)):
        place(out, tone(f, 0.5, 0.001, 0.12, "sine") * 0.25, i * 0.06, 1)
    place(out, tone(3136, 1.0, 0.002, 0.4) * 0.3, 0.45, 1)
    return out


def heart(_):
    out = np.zeros(int(2.2 * SR))
    for k in range(3):
        for j, off in enumerate((0, 0.18)):
            place(out, glide(70, 40, 0.18, "sine", 0.004, 0.07) * (1.0 if j == 0 else 0.7), k * 0.7 + off, 1.2)
    return out


def fanfare(_):
    out = np.zeros(int(2.0 * SR))
    seq = ((392, 0.0, 0.18), (392, 0.2, 0.18), (392, 0.4, 0.18), (523, 0.6, 0.9))
    for f, t0, d in seq:
        x = A(tone(f, d + 0.3, 0.01, d, "saw"), tone(f * 1.5, d + 0.3, 0.01, d, "saw") * 0.6)
        place(out, lp_fast(x, 2500) * 0.3, t0, 1)
    return out


def ticking(d):
    return ticks(int(d / 0.5), 0.5, 0.35)


def whoosh(_):
    n = noise(0.6, 0.12, 0.25)
    f = np.linspace(400, 4000, len(n))
    return lp_fast(hp_fast(n, 300), 3000) * 0.5


def drumroll(_):
    out = np.zeros(int(1.4 * SR))
    for tt in np.arange(0, 1.0, 0.045):
        place(out, hp_fast(noise(0.05, 0.001, 0.015), 800) * (0.2 + tt * 0.5), tt, 1)
    place(out, hp_fast(noise(0.8, 0.001, 0.25), 3000) * 0.5, 1.0, 1)
    return out


def blip(_):
    return tone(880, 0.15, 0.002, 0.05) * 0.3


def gong(_):
    return A(tone(110, 2.0, 0.005, 0.9) * 0.5, tone(220, 2.0, 0.005, 0.7) * 0.25, tone(335, 1.5, 0.005, 0.5) * 0.15)


def baduum(_):
    out = np.zeros(int(1.2 * SR))
    place(out, glide(160, 70, 0.15, "sine", 0.002, 0.06), 0.0, 0.9)
    place(out, glide(160, 70, 0.15, "sine", 0.002, 0.06), 0.25, 0.9)
    place(out, hp_fast(noise(0.4, 0.001, 0.12), 4000), 0.55, 0.5)
    return out


# Schluesselwort -> (funktion, gain)
LIB = [
    ("Schallplatten", scratch_drop, 0.9), ("Stinger", stinger, 0.5), ("Papier", slap, 0.7),
    ("Tür knallt", lambda _: door(0.5), 0.8), ("Tür fliegt auf", lambda _: door(1.0), 0.9), ("Haustür", lambda _: door(0.9), 0.8),
    ("Taschenrechner", calc, 0.6), ("Posaunen", wah, 0.55), ("Jingle, triumphal", tada, 0.6),
    ("Münzen klimpern, Jackpot", coins, 0.55), ("Münzen klimpern, kurz", coins, 0.4), ("Messenger", lambda _: ping(), 0.5),
    ("Kassen-Klingeln", cash, 0.6), ("Orchester-Hit", orch_hit, 0.7), ("Taschenuhr", watch_tick, 0.8),
    ("Werbe-Jingle", sparkle, 0.55), ("Spannungs-Puls", heart, 0.9), ("Game-Show-Fanfare", fanfare, 0.7),
    ("Whoosh", whoosh, 0.6), ("Trommelwirbel", drumroll, 0.5), ("Gong", gong, 0.7), ("Ba-dum-tss", baduum, 0.7),
]


def synth(desc, dur_to_end=2.0):
    if "Ticken einer Uhr" in desc:
        x = ticking(max(1.0, dur_to_end))
        return x / max(np.abs(x).max(), 1e-6), 0.35
    for key, fn, g in LIB:
        if key in desc:
            x = fn(None)
            return x / max(np.abs(x).max(), 1e-6), g
    return blip(None), 0.4


# ------------------------------------------------------------------ Musik
def music(total, voice=None):
    """Lo-Fi-Bett, 100 BPM, Am7-Fmaj7-C-G. Wird unter der Stimme abgesenkt (Ducking)."""
    bpm = 100; beat = 60 / bpm; bar = 4 * beat
    chords = [(220.0, (261.6, 329.6, 392.0)), (174.6, (220.0, 261.6, 329.6)), (130.8, (196.0, 261.6, 329.6)), (196.0, (246.9, 293.7, 392.0))]
    n_bars = int(total / bar) + 2
    out = np.zeros(int((n_bars * bar + 1) * SR))
    for b in range(n_bars):
        root, notes = chords[b % 4]
        t0 = b * bar
        for f in notes:   # Keys
            for k in range(2):
                place(out, (tone(f, bar / 2 + 0.3, 0.01, 0.6, "tri") + tone(f * 2, bar / 2 + 0.3, 0.01, 0.3) * 0.2) * 0.07, t0 + k * 2 * beat, 1)
        place(out, tone(root / 2, bar, 0.01, 0.7, "sine") * 0.24, t0, 1)
        place(out, tone(root / 2, bar / 2, 0.01, 0.4, "sine") * 0.18, t0 + 2 * beat, 1)
        for k in range(4):                       # Kick (1 & 3 weich)
            if k in (0, 2):
                place(out, glide(120, 45, 0.18, "sine", 0.002, 0.07) * 0.5, t0 + k * beat, 1)
        for k in range(8):                       # Hi-Hat 8tel
            place(out, hp_fast(noise(0.04, 0.0005, 0.012), 6000) * (0.12 if k % 2 else 0.07), t0 + k * beat / 2, 1)
        place(out, hp_fast(noise(0.12, 0.001, 0.04), 1500) * 0.18, t0 + beat, 1)       # Snare/Clap
        place(out, hp_fast(noise(0.12, 0.001, 0.04), 1500) * 0.18, t0 + 3 * beat, 1)
        # Pizzicato-Melodie, 2 Noten pro Takt
        mel = notes[(b * 2) % 3] * 2, notes[(b * 2 + 1) % 3] * 2
        place(out, tone(mel[0], 0.25, 0.002, 0.07, "tri") * 0.12, t0 + 1.5 * beat, 1)
        place(out, tone(mel[1], 0.25, 0.002, 0.07, "tri") * 0.12, t0 + 3.5 * beat, 1)
    out = out[:int(total * SR)]
    out = lp_fast(out, 4500)
    # Ducking
    if voice is not None:
        hopn = int(0.02 * SR)
        e = np.array([np.abs(voice[i:i + hopn]).max() if i < len(voice) else 0 for i in range(0, len(out), hopn)])
        e = np.convolve(e, np.ones(10) / 10, "same")
        duck = 1 - 0.6 * np.clip(e / 0.4, 0, 1)
        duck = np.repeat(duck, hopn)[:len(out)]
        if len(duck) < len(out):
            duck = np.pad(duck, (0, len(out) - len(duck)), constant_values=1)
        out = out * duck
    fade = int(1.5 * SR)
    out[:int(0.8 * SR)] *= np.linspace(0, 1, int(0.8 * SR))
    out[-fade:] *= np.linspace(1, 0, fade)
    return out


# =================================================================== v2: bessere Klaenge + Event-Mixer
import os, subprocess

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
LIBDIR = os.path.join(ROOT, "sfx_lib")


def _norm(x):
    return x / max(np.abs(x).max(), 1e-6)


def swept_noise(d, f0, f1, a=0.08, rel=0.4, q=1.0):
    """Rauschen mit durchlaufendem Tiefpass (Whoosh)."""
    n = int(d * SR)
    x = RNG.standard_normal(n)
    fc = f0 * (f1 / f0) ** (np.arange(n) / n)
    y = np.zeros(n); s1 = s2 = 0.0
    al = np.exp(-2 * np.pi * fc / SR)
    for i in range(n):
        s1 = (1 - al[i]) * x[i] + al[i] * s1
        s2 = (1 - al[i]) * s1 + al[i] * s2
        y[i] = s2
    y = hp_fast(y, 120)
    t = np.arange(n) / n
    e = np.minimum(1, t / a) * np.minimum(1, (1 - t) / rel) ** 1.5
    return y * e


def v_pop(f=520, d=0.16):
    t = T(d)
    ft = f * (1 + 1.3 * np.exp(-t / 0.018))
    y = np.sin(2 * np.pi * np.cumsum(ft) / SR) * np.exp(-t / 0.04)
    y = A(y, hp_fast(noise(0.01, 0.0005, 0.003), 2500) * 0.25)
    return _norm(y)


def v_bloop(_=None):
    out = np.zeros(int(0.35 * SR))
    place(out, v_pop(640, 0.12), 0.0, 0.8)
    place(out, v_pop(980, 0.16), 0.075, 1.0)
    return _norm(out)


def v_kaching(_=None):
    out = np.zeros(int(1.8 * SR))
    clunk = A(glide(190, 55, 0.14, "sine", 0.001, 0.05), lp_fast(noise(0.05, 0.0005, 0.012), 1200) * 0.7)
    place(out, clunk, 0.0, 0.9)
    place(out, hp_fast(noise(0.04, 0.0005, 0.01), 2500), 0.0, 0.3)
    for f, t0, g in ((2093, 0.10, 1.0), (2794, 0.20, 0.9)):
        for r, a_ in ((1.0, 1.0), (2.0, 0.45), (2.76, 0.4), (5.4, 0.18), (8.9, 0.08)):
            place(out, tone(f * r, 1.5, 0.0008, 0.55 / (1 + r * 0.25), "sine") * a_, t0, g * 0.35)
    place(out, hp_fast(noise(0.35, 0.002, 0.1), 6500), 0.12, 0.12)
    return _norm(out)


def v_coin(_=None):
    out = np.zeros(int(0.7 * SR))
    place(out, tone(988, 0.12, 0.001, 0.05, "square") * 0.4 + 0, 0.0, 1)
    place(out, A(tone(1319, 0.6, 0.001, 0.22, "square") * 0.35, tone(2638, 0.4, 0.001, 0.1) * 0.2), 0.08, 1)
    return _norm(lp_fast(out, 6000))


def v_whoosh(_=None):
    return _norm(swept_noise(0.5, 350, 7000, 0.3, 0.45))


def v_swish(_=None):
    return _norm(swept_noise(0.22, 600, 6500, 0.35, 0.5))


def v_impact(_=None):
    out = np.zeros(int(1.4 * SR))
    place(out, glide(120, 36, 0.9, "sine", 0.001, 0.35), 0, 1.0)
    place(out, lp_fast(noise(0.2, 0.001, 0.05), 2200), 0, 0.8)
    place(out, hp_fast(noise(0.05, 0.0005, 0.01), 3000), 0, 0.3)
    place(out, lp_fast(noise(0.8, 0.02, 0.3), 500), 0.02, 0.35)
    return _norm(out)


def v_bwomp(_=None):
    t = T(0.6)
    f = 340 * (110 / 340) ** (t / 0.6)
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = (2 * ((ph / (2 * np.pi)) % 1) - 1) * np.exp(-t / 0.35)
    y = lp_fast(y, 900) * (0.75 + 0.25 * np.sin(2 * np.pi * 9 * t))
    return _norm(y)


def v_alert(_=None):
    out = np.zeros(int(0.5 * SR))
    for t0 in (0.0, 0.17):
        place(out, lp_fast(tone(740, 0.13, 0.002, 0.07, "square"), 3000) * 0.6, t0, 1)
    return _norm(out)


V2 = {"pop": v_pop, "bloop": v_bloop, "kaching": v_kaching, "coin": v_coin, "whoosh": v_whoosh,
      "swish": v_swish, "impact": v_impact, "bwomp": v_bwomp, "alert": v_alert}


def load_lib(name):
    """Echte Effekte aus sfx_lib/<name>.mp3 (z. B. von ElevenLabs), sonst None."""
    for ext in ("mp3", "wav"):
        p = os.path.join(LIBDIR, f"{name}.{ext}")
        if os.path.exists(p):
            import imageio_ffmpeg
            r = subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-i", p, "-f", "s16le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True)
            x = np.frombuffer(r.stdout, dtype=np.int16).astype(np.float32) / 32768
            return _norm(x[:int(4 * SR)])
    return None


_cache = {}


def S(name):
    if name not in _cache:
        x = load_lib(name)
        _cache[name] = x if x is not None else V2[name]()
    return _cache[name]


GAIN = {"pop": 0.7, "bloop": 0.75, "kaching": 1.0, "coin": 0.6, "whoosh": 0.6, "swish": 0.3, "impact": 0.95, "bwomp": 0.8, "alert": 0.6}


def events(ep):
    """Alle Effekt-Ereignisse einer Folge: [(t, name_oder_beschreibung, gain, kind)]"""
    ev = []
    for i, sh in enumerate(ep["shots"]):
        t0 = sh["t0"]
        if i > 0:
            ev.append((t0, "swish", 1.0))
        if sh.get("slam"):
            ev.append((t0 + 0.2, "impact", 1.0))
        for o in sh.get("ov", []):
            k = o["kind"]; t = t0 + o.get("t", 0)
            if k in ("note", "video", "calendar", "clock", "koffer"):
                ev.append((t, "whoosh", 1.0))
            elif k == "math":
                ev.append((t, "whoosh", 0.8))
                times = [t0 + x for x in o["at"]] if "at" in o else [t + 0.04 + r * 0.75 for r in range(len(o["rows"]))]
                for tt in times:
                    ev.append((tt, "pop", 0.9))
            elif k == "chat":
                for (who, _), at in zip(o["msgs"], o["at"]):
                    ev.append((t0 + at, "bloop", 1.0 if who != "me" else 0.7))
            elif k == "poll":
                ev.append((t, "whoosh", 1.0)); ev.append((t + 1.6, "impact", 0.6))
            elif k == "choice":
                ev.append((t, "whoosh", 0.8)); ev.append((t + 0.25, "pop", 1.0)); ev.append((t + 0.65, "pop", 1.0))
                ev.append((t + 1.2, "bloop", 0.8))
            elif k == "rule":
                ev.append((t, "whoosh", 0.9))
                for x in o.get("at", [o.get("t", 0) + 0.35, o.get("t", 0) + 0.9]):
                    ev.append((t0 + x if "at" in o else t0 + x, "coin", 1.0))
            elif k == "donate":
                ev.append((t, "whoosh", 0.9))
                for x in o.get("at", [o.get("t", 0) + 0.3, o.get("t", 0) + 0.9, o.get("t", 0) + 1.5, o.get("t", 0) + 2.1]):
                    ev.append((t0 + x, "coin", 1.0))
            elif k == "sticker":
                ev.append((t, o.get("snd", "pop"), 1.0))
            elif k in ("watch", "course"):
                ev.append((t, "pop", 1.0))
            elif k == "stamp":
                ev.append((t, "impact", 0.9))
            elif k == "konto_pop":
                ev.append((t, "kaching" if o["text"].startswith("+") else "bwomp", 1.0))
            elif k in ("profile", "tag", "signing", "comment", "vs", "pass", "headline", "chips"):
                ev.append((t, "whoosh" if k in ("profile", "vs", "signing") else "pop", 0.9))
                if k == "chips":
                    for x in o.get("at", []):
                        ev.append((t0 + x, "pop", 1.0))
            elif k == "tickets":
                for x in o.get("at", []):
                    ev.append((t0 + x, "pop", 1.0))
            elif k == "banner":
                ev.append((t, "whoosh", 0.9))
            elif k == "word":
                ev.append((t, "impact", 1.0))
            elif k == "kasse":
                if o.get("v1", 0) > o.get("v0", 0):
                    ev.append((t, "kaching", 1.0))
            elif k == "choice3":
                ev.append((t, "whoosh", 0.8)); ev.append((t + 0.25, "pop", 1.0)); ev.append((t + 0.65, "pop", 1.0))
                ev.append((t + 1.05, "pop", 1.0)); ev.append((t + 1.7, "bloop", 0.8))
        for (te, hv) in sh.get("hud_events", []):
            if "fans" in hv or "kasse" in hv:
                ev.append((t0 + te, "coin", 0.8))
        for (te, desc) in sh.get("sfx", []):
            if "Messenger" in desc or "Kassen-Klingeln" in desc:
                continue
            ev.append((t0 + te, desc, 1.0, sh["t0"] + sh["dur"]))
    return ev


def render_events(ep, n):
    buf = np.zeros(n)
    last = {}
    for e in events(ep):
        t, name, g = e[0], e[1], e[2]
        if name in V2:
            if name in ("kaching", "bwomp", "impact") and t - last.get(name, -9) < 0.6:
                continue
            last[name] = t
            x, gg = S(name), GAIN[name]
        else:
            x, gg = synth(name, (e[3] - t) if len(e) > 3 else 2.0)
        i = int(t * SR)
        x = x[:max(0, n - i)]
        buf[i:i + len(x)] += x * gg * g
    return buf


# ------------------------------------------------------------------ Fussball-Klaenge (Platzhalter, bis echte ElevenLabs-SFX vorliegen)
def whistle(_=None):
    t = T(0.55)
    f = 2900 + 260 * np.sin(2 * np.pi * 26 * t)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) * np.minimum(1, t / 0.01) * np.exp(-np.maximum(0, t - 0.4) * 30)
    return x * 0.6


def cheer(_=None):
    d = 2.4
    n = noise(d, 0.3, 1.2) * np.hanning(int(d * SR)) * 1.0
    x = hp_fast(lp_fast(n, 2600), 350)
    t = T(d)
    x = x * (0.75 + 0.25 * np.sin(2 * np.pi * 7 * t))
    return x


def horn(_=None):
    x = tone(220, 0.9, 0.02, 0.5, "saw") * 0.5 + tone(277, 0.9, 0.02, 0.5, "saw") * 0.4
    return lp_fast(x, 1800)


def kick(_=None):
    out = np.zeros(int(0.4 * SR))
    place(out, glide(180, 70, 0.12, "sine", 0.001, 0.05), 0.0, 0.9)
    place(out, noise(0.05, 0.001, 0.02), 0.0, 0.4)
    return out


def mumble(_=None):
    d = 3.0
    n = noise(d, 0.5, 2.0) * np.hanning(int(d * SR))
    return lp_fast(n, 900) * 0.8


LIB[0:0] = [
    ("Pfiff", whistle, 0.55), ("Trillerpfeife", whistle, 0.55), ("Tor-Jubel", cheer, 0.5), ("Jubel", cheer, 0.4),
    ("Fan-Jubel", cheer, 0.45), ("Fans singen", cheer, 0.3), ("Siegesgesang", cheer, 0.3), ("Horn", horn, 0.3),
    ("getreten", kick, 0.9), ("Kopfball", kick, 0.9), ("Gemurmel", mumble, 0.4), ("Stille", mumble, 0.15),
    ("Hymne", fanfare, 0.7), ("Anstoß", whistle, 0.55), ("Fanfare", fanfare, 0.7),
]


def music_soft(total, voice=None):
    """Dezentes Hintergrundbett: weiche Akkorde, Zupf-Melodie, leiser Bass, KEIN Schlagzeug. C-G-Am-F, 92 BPM.
    Wird unter der Stimme automatisch abgesenkt (Ducking)."""
    bpm = 92; beat = 60 / bpm; bar = 4 * beat
    chords = [(130.8, (261.6, 329.6, 392.0)), (98.0, (246.9, 293.7, 392.0)), (110.0, (261.6, 329.6, 440.0)), (87.3, (261.6, 349.2, 440.0))]
    # Melodie: pentatonisch, 2 Noten pro Takt, ruhig
    melo = [[523.3, 659.3], [587.3, 783.99], [659.3, 523.3], [440.0, 523.3]]
    n_bars = int(total / bar) + 2
    out = np.zeros(int((n_bars * bar + 2) * SR))
    for b in range(n_bars):
        root, notes = chords[b % 4]
        t0 = b * bar
        for f in notes:     # weiche Pad-Akkorde
            place(out, (tone(f, bar + 0.4, 0.25, 1.4, "sine") * 0.10 + tone(f * 2, bar + 0.4, 0.3, 1.0, "tri") * 0.025), t0, 1)
        place(out, tone(root, bar, 0.05, 1.0, "sine") * 0.16, t0, 1)                    # Bass auf die 1
        place(out, tone(root, bar / 2, 0.05, 0.5, "sine") * 0.10, t0 + 2 * beat, 1)
        m = melo[b % 4]
        place(out, tone(m[0], 0.9, 0.004, 0.32, "tri") * 0.10, t0 + 0.5 * beat, 1)      # Zupf-Melodie
        place(out, tone(m[1], 0.9, 0.004, 0.32, "tri") * 0.09, t0 + 2.5 * beat, 1)
        if b % 2:
            place(out, tone(m[0] * 1.5, 0.7, 0.004, 0.25, "tri") * 0.05, t0 + 3.5 * beat, 1)
    out = out[:int(total * SR)]
    out = lp_fast(out, 3800)
    if voice is not None:
        hopn = int(0.02 * SR)
        e = np.array([np.abs(voice[i:i + hopn]).max() if i < len(voice) else 0 for i in range(0, len(out), hopn)])
        e = np.convolve(e, np.ones(12) / 12, "same")
        duck = 1 - 0.65 * np.clip(e / 0.3, 0, 1)
        duck = np.repeat(duck, hopn)[:len(out)]
        if len(duck) < len(out):
            duck = np.pad(duck, (0, len(out) - len(duck)), constant_values=1)
        out = out * duck
    fade = int(2.0 * SR)
    out[:int(1.0 * SR)] *= np.linspace(0, 1, int(1.0 * SR))
    out[-fade:] *= np.linspace(1, 0, fade)
    return out


# ------------------------------------------------------------------ Musik v2: Zupf-Gitarre + Kalimba, warm, ohne Schlagzeug
def _ks(f, d, decay=0.9965, bright=0.55):
    """Karplus-Strong-Zupfton (natuerlicher als Sinus), exakt auf Tonhoehe f gezogen."""
    N = max(8, int(SR / f))
    n = int(d * SR)
    y = np.zeros(n + 2 * N)
    seed = RNG.uniform(-1, 1, N)
    for _ in range(2):                       # weiche Anregung
        seed = 0.5 * (seed + np.roll(seed, 1))
    y[:N] = seed
    k = 1
    while (k + 1) * N <= len(y):
        prev = y[(k - 1) * N:k * N]
        sh = np.concatenate(([y[(k - 1) * N - 1] if k > 1 else 0.0], prev[:-1]))
        y[k * N:(k + 1) * N] = decay * (bright * prev + (1 - bright) * sh)
        k += 1
    f_act = SR / N
    alpha = f / f_act
    pos = np.arange(int(n / alpha)) * alpha
    pos = pos[pos < len(y) - 1]
    out = np.interp(pos, np.arange(len(y)), y)[:n]
    out = out / max(np.abs(out).max(), 1e-6)
    fade = int(0.03 * SR)
    out[-fade:] *= np.linspace(1, 0, fade)
    return out


def _kalimba(f, d=1.2):
    t = T(d)
    x = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.55) + 0.28 * np.sin(2 * np.pi * f * 4.0 * t) * np.exp(-t / 0.10) \
        + 0.10 * np.sin(2 * np.pi * f * 2.0 * t) * np.exp(-t / 0.30)
    x[:int(0.004 * SR)] *= np.linspace(0, 1, int(0.004 * SR))
    return x


def _reverb(x, wet=0.22, rt=0.9):
    n = int(rt * SR)
    rng = np.random.default_rng(3)
    ir = rng.standard_normal(n) * np.exp(-np.arange(n) / (0.28 * SR))
    ir[:int(0.01 * SR)] = 0
    ir /= np.abs(ir).sum() / 4
    N = 1 << int(np.ceil(np.log2(len(x) + n)))
    r = np.fft.irfft(np.fft.rfft(x, N) * np.fft.rfft(ir, N), N)[:len(x)]
    return x * (1 - wet) + r * wet


def music_v2(total, voice=None):
    """C - Am - F - G, 100 BPM. Fingerpicking-Gitarre, Kalimba-Melodie, weicher Bass/Pad, leichter Hall."""
    bpm = 100; beat = 60 / bpm; bar = 4 * beat
    C4, D4, E4, F4, G4, A4, B4 = 261.63, 293.66, 329.63, 349.23, 392.0, 440.0, 493.88
    C5, D5, E5, F5, G5, A5 = 523.25, 587.33, 659.25, 698.46, 783.99, 880.0
    chords = [(65.41, (C4, E4, G4, E4 * 2)), (55.0, (A4 / 2 * 1.0, C4, E4, C4 * 2)), (87.31 / 2 * 2, (F4 / 2 * 1.0 * 2, A4, C5, A4 * 2)), (98.0 / 2 * 2, (D4, G4, B4, G4 * 2))]
    # Akkordtoene (Fingerpicking) je Takt: tief, mittel, hoch
    picks = [(130.81, 196.0, 261.63, 329.63), (110.0, 164.81, 220.0, 329.63), (87.31, 174.61, 220.0, 349.23), (98.0, 146.83, 196.0, 246.94)]
    bass = [65.41, 55.0, 43.65 * 2, 49.0 * 2]
    pad = [(261.63, 329.63, 392.0), (220.0, 261.63, 329.63), (220.0, 261.63, 349.23), (196.0, 246.94, 293.66)]
    melo = [
        [(0, E5), (1.5, D5), (2, C5)],
        [(0, C5), (1, E5), (2.5, D5)],
        [(0, A4), (1, C5), (2, D5), (3, C5)],
        [(0, D5), (2, B4)],
        [(0, E5), (1, G5), (2, E5), (3, D5)],
        [(0, C5), (2, A4)],
        [(0, C5), (1, A4), (2.5, C5)],
        [(0, B4), (1, D5), (2, G4)],
    ]
    n_bars = int(total / bar) + 3
    out = np.zeros(int((n_bars * bar + 3) * SR))
    for b in range(n_bars):
        ci = b % 4
        t0 = b * bar
        lo, mid, hi, top = picks[ci]
        pattern = [lo, mid, hi, mid, top, hi, mid, hi]           # 8tel-Fingerpicking
        for i, f in enumerate(pattern):
            g = 0.55 if i % 2 == 0 else 0.38
            place(out, _ks(f, 1.4) * g * 0.22, t0 + i * beat / 2, 1)
        for f in pad[ci]:                                         # weiches Pad
            place(out, tone(f, bar + 0.6, 0.5, 2.2, "sine") * 0.030, t0, 1)
        place(out, tone(bass[ci] * 1.0, bar - 0.2, 0.03, 0.9, "sine") * 0.20, t0, 1)   # Bass
        place(out, tone(bass[ci] * 1.0, 0.9, 0.03, 0.4, "sine") * 0.12, t0 + 2 * beat, 1)
        # Melodie: jeder 8-Takt-Zyklus, im 2. Takt-Block pausiert sie manchmal -> abwechslungsreich
        cyc, pos = divmod(b, 8)
        if not (cyc % 3 == 2 and pos < 4):
            for (bt, f) in melo[pos]:
                place(out, _kalimba(f * (2.0 if (cyc % 4 == 3 and pos >= 4) else 1.0)) * 0.20, t0 + bt * beat, 1)
    out = out[:int(total * SR)]
    out = lp_fast(out, 5200)
    out = _reverb(out)
    if voice is not None:
        hopn = int(0.02 * SR)
        e = np.array([np.abs(voice[i:i + hopn]).max() if i < len(voice) else 0 for i in range(0, len(out), hopn)])
        e = np.convolve(e, np.ones(12) / 12, "same")
        duck = 1 - 0.6 * np.clip(e / 0.3, 0, 1)
        duck = np.repeat(duck, hopn)[:len(out)]
        if len(duck) < len(out):
            duck = np.pad(duck, (0, len(out) - len(duck)), constant_values=1)
        out = out * duck
    fade = int(2.5 * SR)
    out[:int(1.2 * SR)] *= np.linspace(0, 1, int(1.2 * SR))
    out[-fade:] *= np.linspace(1, 0, fade)
    return out


# ------------------------------------------------------------------ Musik v3: "dö dö dö dö" - kurzer, runder Staccato-Ton als Dauer-Motiv
def _doe(f, d=0.22):
    """Runder, kurzer 'doe'-Ton (Holzblock/Marimba-artig, weicher Anschlag)."""
    t = T(d)
    env = np.minimum(1.0, t / 0.007) * np.exp(-t / 0.085)
    x = np.sin(2 * np.pi * f * t) * env
    x += 0.32 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t / 0.05)
    x += 0.10 * np.sin(2 * np.pi * 3 * f * t) * np.exp(-t / 0.03)
    return x


def music_v3(total, voice=None):
    """Staccato-Motiv: jede Achtel ein 'doe' (gleiche Tonhoehe pro Takt), C - Am - F - G, 108 BPM.
    Dazu leiser Bass auf 1 und 3 und ein ganz weicher Pad. Kein Schlagzeug, keine Stimme."""
    bpm = 108; beat = 60 / bpm; bar = 4 * beat
    note = [261.63, 220.0, 174.61, 196.0]            # C4  A3  F3  G3
    lead = {3: (246.94, 293.66)}                      # im G-Takt: B3, D4 -> fuehrt zurueck nach C
    bass = [65.41, 55.0, 43.65, 49.0]
    pad = [(130.81, 164.81, 196.0), (110.0, 130.81, 164.81), (87.31, 110.0, 130.81), (98.0, 123.47, 146.83)]
    n_bars = int(total / bar) + 3
    out = np.zeros(int((n_bars * bar + 3) * SR))
    for b in range(n_bars):
        ci = b % 4
        cyc = b // 4
        t0 = b * bar
        for i in range(8):
            f = note[ci]
            if ci in lead and i >= 6:
                f = lead[ci][i - 6]
            g = 1.0 if i % 4 == 0 else (0.80 if i % 2 == 0 else 0.60)       # 1 und 3 betont
            place(out, _doe(f) * g * 0.30, t0 + i * beat / 2, 1)
        if cyc % 2 == 1:                       # jeder 2. Zyklus: zarte hohe Oktave auf der Zaehlzeit
            for i in (0, 4):
                place(out, _doe(note[ci] * 2, 0.3) * 0.12, t0 + i * beat / 2 + beat / 4, 1)
        place(out, tone(bass[ci], beat * 1.8, 0.02, 0.55, "sine") * 0.16, t0, 1)
        place(out, tone(bass[ci], beat * 1.8, 0.02, 0.55, "sine") * 0.12, t0 + 2 * beat, 1)
        for f in pad[ci]:
            place(out, tone(f * 2, bar + 0.5, 0.6, 2.0, "sine") * 0.018, t0, 1)
    out = out[:int(total * SR)]
    out = lp_fast(out, 4200)
    out = _reverb(out, wet=0.12, rt=0.6)
    if voice is not None:
        hopn = int(0.02 * SR)
        e = np.array([np.abs(voice[i:i + hopn]).max() if i < len(voice) else 0 for i in range(0, len(out), hopn)])
        e = np.convolve(e, np.ones(12) / 12, "same")
        duck = 1 - 0.6 * np.clip(e / 0.3, 0, 1)
        duck = np.repeat(duck, hopn)[:len(out)]
        if len(duck) < len(out):
            duck = np.pad(duck, (0, len(out) - len(duck)), constant_values=1)
        out = out * duck
    fade = int(2.5 * SR)
    out[:int(1.0 * SR)] *= np.linspace(0, 1, int(1.0 * SR))
    out[-fade:] *= np.linspace(1, 0, fade)
    return out
