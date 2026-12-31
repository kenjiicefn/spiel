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


def crackle(_):
    out = np.zeros(int(0.5 * SR))
    for t in (0.0, 0.18):
        place(out, hp_fast(noise(0.08, 0.001, 0.03), 1500), t, 0.8)
    return out


def siren(_):
    """Polizeisirene aus der Ferne: Wechselton 650/880 Hz, wird lauter."""
    d = 3.2
    t = T(d)
    f = np.where((t % 0.9) < 0.45, 650.0, 880.0)
    ph = 2 * np.pi * np.cumsum(f) / SR
    w = np.sin(ph) + 0.3 * np.sin(2 * ph)
    return w * np.linspace(0.15, 1.0, len(t)) * np.minimum(1, t / 0.1) * np.minimum(1, (d - t) / 0.4)


def zugriff(_):
    """Polizeizugriff: Tuer kracht auf, Stiefel-Stampfen, kurzer Befehlsruf-Impuls."""
    out = np.zeros(int(1.6 * SR))
    place(out, door(1.0), 0, 1.0)
    for k, tt in enumerate((0.25, 0.4, 0.52, 0.66, 0.78, 0.9)):
        place(out, lp_fast(noise(0.12, 0.001, 0.04), 900) * 0.8, tt, 0.7)
    place(out, A(tone(180, 0.4, 0.01, 0.2, "saw") * 0.2), 0.2, 0.6)
    return out


def festnahme(_):
    """Handschellen: zwei metallische Klicks plus dumpfer Aufprall."""
    out = np.zeros(int(1.0 * SR))
    for tt in (0.0, 0.18, 0.5):
        place(out, hp_fast(noise(0.05, 0.0005, 0.012), 2500) * 1.2, tt, 1)
        place(out, tone(2400, 0.06, 0.001, 0.02, "square") * 0.15, tt, 1)
    place(out, glide(110, 50, 0.3, "sine", 0.002, 0.1), 0.6, 0.7)
    return out


def drone(_):
    """Dunkle Drone: tiefer Brummton mit Schwebung, wird lauter (Cold Open)."""
    d = 4.0
    t = T(d)
    y = np.sin(2 * np.pi * 55 * t) + 0.8 * np.sin(2 * np.pi * 58.5 * t) + 0.25 * np.sin(2 * np.pi * 110 * t)
    y += 0.12 * lp_fast(RNG.standard_normal(len(t)), 300)
    return y * np.minimum(1, t / 1.2) * np.minimum(1, (d - t) / 0.5) * 0.5


def creak(_):
    """Knarrende Diele: Saege mit wackelnder Tonhoehe, dumpf."""
    d = 0.9
    t = T(d)
    f = 150 + 90 * np.sin(2 * np.pi * 2.2 * t) * np.exp(-t / 0.5) + 40 * t
    ph = 2 * np.pi * np.cumsum(f) / SR
    w = (2 * ((ph / (2 * np.pi)) % 1) - 1) * (0.6 + 0.4 * np.sin(2 * np.pi * 23 * t))
    return lp_fast(w, 900) * np.minimum(1, t / 0.05) * np.exp(-t / 0.6)


def torch_click(_):
    out = np.zeros(int(0.4 * SR))
    for tt, f in ((0.0, 1900), (0.07, 1300)):
        place(out, A(tone(f, 0.03, 0.0005, 0.008, "square") * 0.3, hp_fast(noise(0.02, 0.0005, 0.005), 2500) * 0.5), tt, 1)
    return out


def sneak(_):
    """Leise Schritte: weiche, dumpfe Tritte im Abstand."""
    out = np.zeros(int(2.2 * SR))
    for i, tt in enumerate(np.arange(0.0, 2.0, 0.42)):
        place(out, lp_fast(noise(0.1, 0.004, 0.035), 600) * 0.7, tt, 1)
        place(out, glide(120, 60, 0.12, "sine", 0.003, 0.05), tt, 0.5)
    return out


def run_steps(_):
    out = np.zeros(int(1.4 * SR))
    for tt in np.arange(0.0, 1.2, 0.13):
        place(out, lp_fast(noise(0.08, 0.002, 0.03), 900) * 0.9, tt, 1)
    return out


def knock(_):
    out = np.zeros(int(1.0 * SR))
    for tt in (0.0, 0.26, 0.52):
        place(out, A(glide(260, 130, 0.12, "sine", 0.001, 0.05), lp_fast(noise(0.06, 0.0005, 0.02), 1500) * 0.7), tt, 1)
    return out


def slide_door(_):
    out = np.zeros(int(1.2 * SR))
    place(out, swept_noise(0.8, 300, 1800, 0.2, 0.5) * 0.6, 0.0, 1)
    place(out, A(glide(140, 70, 0.2, "sine", 0.001, 0.08), lp_fast(noise(0.08, 0.001, 0.02), 1200) * 0.5), 0.85, 1)
    return out


def rain(_):
    n = int(9 * SR); x = hp_fast(RNG.standard_normal(n), 900); x = lp_fast(x, 5200); g = np.repeat(.8 + .2 * RNG.random(n // 2205 + 1), 2205)[:n]
    x *= g; k = int(.5 * SR); x[:k] *= np.linspace(0, 1, k); x[-k:] *= np.linspace(1, 0, k)
    return x


def thunder(_):
    out = np.zeros(int(3.2 * SR)); place(out, hp_fast(noise(.25, .001, .06), 1200), 0, .8)
    for t0, g in ((0.03, 1.0), (.35, .7), (.8, .55), (1.3, .3)):
        place(out, lp_fast(noise(1.6, .03, .5), 210) * 3, t0, g)
    return np.tanh(out * 1.6)


def riser(_):
    n = int(1.1 * SR); t = np.arange(n) / n; f = 140 * (1100 / 140) ** t; y = np.sin(2 * np.pi * np.cumsum(f) / SR) * .4 + hp_fast(RNG.standard_normal(n), 2500) * .5 * t
    return y * t ** 2


def bassdrop(_):
    out = np.zeros(int(1.6 * SR)); place(out, glide(150, 34, 1.3, "sine", .001, .5), 0, 1.0); place(out, lp_fast(noise(.2, .001, .05), 3000), 0, .8); place(out, hp_fast(noise(.6, .001, .2), 5000), 0, .22)
    return np.tanh(out * 1.8)


def beat(_):
    """Hype-Beat, 140 BPM Halftime, 8 s."""
    out = np.zeros(int(8.2 * SR)); b = 60 / 140
    for i in range(18):
        t = i * b
        if i % 4 in (0, 3) or i % 8 == 5: place(out, glide(140, 42, .35, "sine", .001, .14), t, 1.0)
        if i % 4 == 2: place(out, hp_fast(noise(.2, .001, .07), 1400), t, .6)
        for k in range(2): place(out, hp_fast(noise(.04, .0005, .012), 7000), t + k * b / 2, .22)
        f = (55, 55, 65.4, 49)[(i // 4) % 4]; place(out, lp_fast(tone(f, b * .9, .005, .3, "square"), 240), t, .5)
        if i % 2 == 0: place(out, tone((440, 523, 392, 349)[(i // 2) % 4], .25, .002, .09, "tri"), t + b / 2, .16)
    return out


def wallknock(_):
    out = np.zeros(int(1.5 * SR))
    for i, t in enumerate((0, .22, .72, .94)): place(out, A(glide(320, 190, .08, "sine", .001, .02), lp_fast(noise(.05, .0005, .012), 2400)), t, 1)
    return out


def hollow(_):
    out = np.zeros(int(1.4 * SR))
    for t in (0, .24, .48): place(out, A(glide(150, 92, .42, "sine", .001, .13), lp_fast(noise(.05, .0005, .012), 900)), t, 1)
    return out


def crash(_):
    out = np.zeros(int(1.6 * SR)); place(out, glide(110, 38, .6, "sine", .001, .2), 0, 1); place(out, lp_fast(noise(.5, .001, .12), 2600), 0, 1.3)
    for i in range(14): place(out, lp_fast(noise(.06, .001, .015), 3200), .08 + RNG.random() * .8, .5 * RNG.random() + .1)
    return out


def bars(_):
    out = np.zeros(int(1.4 * SR))
    for r, a in ((1, 1), (1.62, .7), (2.41, .5), (3.9, .3)): place(out, tone(310 * r, 1.2, .001, .3 / r) * a, 0, .4)
    place(out, lp_fast(noise(.1, .001, .03), 1800), 0, .9)
    return out


def crickets(_):
    out = np.zeros(int(.9 * SR))
    for i in range(9): place(out, tone(4300, .03, .003, .012), .05 + i * .045 + (.25 if i > 4 else 0), .6)
    return out


# Schluesselwort -> (funktion, gain)
LIB = [
    ("Regen", rain, 0.10), ("Donner", thunder, 0.8), ("Riser", riser, 0.45), ("Bass-Drop", bassdrop, 0.9), ("Beat", beat, 0.42), ("Wandklopfen", wallknock, 0.8),
    ("Hohlklopfen", hollow, 1.0), ("Wand bricht", crash, 0.9), ("Gittertür", bars, 0.5), ("Grille", crickets, 0.25), ("Münze", lambda _: v_coin(), 0.6), ("Stempel", lambda _: v_impact(), 0.8),
    ("Dunkle Drone", drone, 0.5), ("Knarren, Dielenboden", creak, 0.7), ("Taschenlampe klickt", torch_click, 0.7),
    ("Schritte schleichen", sneak, 0.6), ("Schritte rennen", run_steps, 0.6), ("Klopfen an der Tür", knock, 0.8), ("Balkontür schiebt", slide_door, 0.7),
    ("Sirenen", siren, 0.45), ("Zugriff", zugriff, 0.8), ("Festnahme", festnahme, 0.7),
    ("Funk-Knacken", crackle, 0.5),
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
            elif k in ("math", "tab"):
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
            elif k == "cast":
                ev.append((t, "whoosh", 0.8))
                for x in o["at"]:
                    ev.append((t0 + x, "pop", 0.9))
            elif k == "btc":
                ev.append((t, "whoosh", 0.9))
                snd = ["bloop", "kaching", "alert"]
                for x, nm in zip(o.get("at", []), snd):
                    ev.append((t0 + x, nm, 1.0))
            elif k == "donate":
                ev.append((t, "whoosh", 0.9))
                for x in o.get("at", [o.get("t", 0) + 0.3, o.get("t", 0) + 0.9, o.get("t", 0) + 1.5, o.get("t", 0) + 2.1]):
                    ev.append((t0 + x, "coin", 1.0))
            elif k in ("rules4", "weg"):
                ev.append((t, "whoosh", 0.9))
                for x in o.get("at", []):
                    ev.append((t0 + x, "coin" if k == "rules4" else "pop", 1.0))
            elif k == "sticker":
                ev.append((t, o.get("snd", "pop"), 1.0))
            elif k in ("watch", "course"):
                ev.append((t, "pop", 1.0))
            elif k in ("recap", "bill"):
                ev.append((t, "whoosh", 0.8))
                for x in o["at"]:
                    ev.append((t0 + x, "pop" if k == "recap" else "coin", 0.9))
            elif k == "goal":
                ev.append((t, "whoosh", 0.9)); ev.append((t + 0.35, "coin", 1.0))
            elif k == "stamp":
                ev.append((t, "impact", 0.9))
            elif k == "konto_pop":
                ev.append((t, "kaching" if o["text"].startswith("+") else "bwomp", 1.0))
        for (te, hv) in sh.get("hud_events", []):
            if "rw" in hv:
                ev.append((t0 + te, "alert", 1.0))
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
            if name in ("Beat", "Regen", "Dunkle Drone") and ep.get("look") == 2:      # Betten enden mit dem Shot
                m = min(len(x), int((e[3] - t) * SR)); x = x[:m].copy(); k = min(m, int(.12 * SR)); x[-k:] *= np.linspace(1, 0, k)
        i = int(t * SR)
        x = x[:max(0, n - i)]
        buf[i:i + len(x)] += x * gg * g
    return buf
