"""Code-synthesised music + SFX, mixed under the ElevenLabs voice."""
import numpy as np, subprocess, wave
from timeline import *

SR = 44100
N = int(END * SR)
rng = np.random.default_rng(1)


def load(path):
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', path, '-f', 's16le', '-ac', '1', '-ar', str(SR), '-'],
                         capture_output=True).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768


def tt(dur):
    return np.arange(int(dur * SR)) / SR


def env_exp(dur, k):
    return np.exp(-tt(dur) * k)


def lp(x, a):
    """one-pole lowpass, a in (0,1): smaller = darker"""
    y = np.empty_like(x)
    acc = 0.0
    # vectorised via lfilter-free cumulative approach is messy; chunked python is ok for short sounds
    for i in range(len(x)):
        acc += a * (x[i] - acc)
        y[i] = acc
    return y


def add(buf, sig, at, gain=1.0):
    i = int(at * SR)
    if i >= len(buf):
        return
    j = min(len(buf), i + len(sig))
    buf[i:j] += sig[:j - i] * gain


# ------------------------------------------------------------- drums
def kick():
    t = tt(0.45)
    f = 45 + 120 * np.exp(-t * 30)
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) * np.exp(-t * 7)
    s[:200] += rng.uniform(-1, 1, 200) * np.linspace(0.6, 0, 200)
    return np.tanh(s * 2.2) * 0.9


def clap():
    t = tt(0.3)
    n = rng.uniform(-1, 1, len(t))
    e = np.exp(-t * 18)
    for d in (0.0, 0.012, 0.024):
        e += np.where(t > d, np.exp(-(t - d) * 120), 0) * 0.6
    s = n * e
    s = s - lp(s, 0.15)  # highpass-ish
    return s * 0.55


def hat(open_=False):
    d = 0.18 if open_ else 0.05
    n = rng.uniform(-1, 1, int(d * SR))
    n = n - lp(n, 0.5)
    return n * env_exp(d, 25 if open_ else 90) * 0.25


def sub808(freq, dur):
    t = tt(dur)
    f = freq * (1 + 0.6 * np.exp(-t * 40))
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) + 0.25 * np.sin(2 * ph)
    return np.tanh(s * 1.6) * np.minimum(1, np.exp(-(t - dur * 0.6).clip(0) * 6)) * 0.55


def saw_chord(freqs, dur, bright=0.08):
    t = tt(dur)
    s = np.zeros_like(t)
    for f in freqs:
        for det in (-0.12, 0.0, 0.13):
            ff = f * 2 ** (det / 12)
            s += 2 * ((t * ff) % 1) - 1
    s /= len(freqs) * 3
    s = lp(s, bright)
    a = np.minimum(1, t / 0.02) * np.exp(-t * 1.2)
    return s * a


def pad(freqs, dur):
    t = tt(dur)
    s = np.zeros_like(t)
    for f in freqs:
        for det in (-0.08, 0.08):
            s += np.sin(2 * np.pi * f * 2 ** (det / 12) * t) + 0.3 * np.sin(4 * np.pi * f * t)
    s /= len(freqs) * 2
    a = np.minimum(1, t / 0.6) * np.minimum(1, (dur - t) / 0.6).clip(0)
    return s * a * 0.5


# ------------------------------------------------------------- sfx
def whoosh(strength=0.5):
    d = 0.35
    t = tt(d)
    n = rng.uniform(-1, 1, len(t))
    a = np.linspace(0.02, 0.5, len(t))
    y = np.empty_like(n); acc = 0.0
    for i in range(len(n)):
        acc += a[i] * (n[i] - acc); y[i] = acc
    e = np.sin(np.pi * np.minimum(1, t / d)) ** 2
    return y * e * 1.2 * strength


def impact(strength=0.7):
    t = tt(0.8)
    f = 38 + 90 * np.exp(-t * 18)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 4.5)
    n = rng.uniform(-1, 1, len(t))
    crack = lp(n, 0.35) * np.exp(-t * 25)
    return np.tanh((body * 1.4 + crack * 0.9) * 1.5) * strength


def boom(strength=1.0):
    t = tt(2.0)
    f = 30 + 70 * np.exp(-t * 6)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.6)
    n = rng.uniform(-1, 1, len(t))
    rumble = lp(n, 0.04) * np.exp(-t * 2.2) * 3
    crack = n * np.exp(-t * 30) * 0.5
    return np.tanh((body * 1.5 + rumble + crack) * 1.4) * strength


def stamp_sfx(strength=0.8):
    t = tt(0.5)
    n = rng.uniform(-1, 1, len(t))
    thud = np.sin(2 * np.pi * (70 + 200 * np.exp(-t * 40)) * t) * np.exp(-t * 14)
    slap = (n - lp(n, 0.2)) * np.exp(-t * 45)
    return np.tanh((thud * 1.3 + slap) * 1.6) * 0.8 * strength


def coin(strength=0.6):
    t = tt(1.4)
    s = np.zeros_like(t)
    for f0, st in ((1568, 0), (2093, 0.08)):
        tt2 = (t - st).clip(0)
        on = (t >= st)
        for h, g in ((1, 1), (2.76, 0.4), (5.4, 0.2)):
            s += on * np.sin(2 * np.pi * f0 * h * tt2) * np.exp(-tt2 * (3 + h * 2)) * g
    return s * 0.35 * strength


def pop_sfx(strength=0.4):
    t = tt(0.15)
    f = 300 + 900 * t / 0.15
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 25) * strength


def riser(dur):
    t = tt(dur)
    n = rng.uniform(-1, 1, len(t))
    a = np.linspace(0.01, 0.6, len(t)) ** 2
    y = np.empty_like(n); acc = 0.0
    for i in range(len(n)):
        acc += a[i] * (n[i] - acc); y[i] = acc
    f = 200 * 2 ** (t / dur * 3)
    tone = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.25
    return (y * 1.2 + tone) * (t / dur) ** 2


def heartbeat():
    t = tt(0.6)
    b = lambda st: np.where(t >= st, np.sin(2 * np.pi * 55 * (t - st)) * np.exp(-(t - st).clip(0) * 18), 0)
    return np.tanh((b(0) + 0.8 * b(0.22)) * 2) * 0.8


def alarm():
    t = tt(1.0)
    sq = np.sign(np.sin(2 * np.pi * 1900 * t)) * (np.sin(2 * np.pi * 18 * t) > 0)
    return sq * 0.12


def shimmer(dur=1.5):
    out = np.zeros(int(dur * SR))
    notes = [1047, 1319, 1568, 2093, 2637, 3136]
    for k in range(14):
        st = k * dur / 16
        f = notes[k % len(notes)]
        t = tt(0.4)
        s = np.sin(2 * np.pi * f * t) * np.exp(-t * 9) * 0.2
        add(out, s, st)
    return out


def tick():
    t = tt(0.04)
    return np.sin(2 * np.pi * 3000 * t) * np.exp(-t * 150) * 0.4


# ------------------------------------------------------------- music
def build_music():
    mus = np.zeros(N, np.float32)
    bpm = 150
    beat = 60 / bpm
    sx = beat / 4
    A, F, C, G, D, E = 55.0, 43.65, 65.41, 49.0, 73.42, 41.2
    prog = [(A, [220, 261.6, 329.6]), (F, [174.6, 220, 261.6]), (C, [196, 261.6, 329.6]), (G, [196, 246.9, 293.7])]
    K, CL = kick(), clap()
    H, HO = hat(), hat(True)

    def beat_section(t0, t1, intensity=1.0):
        bar = 0
        t = t0
        while t < t1:
            root, ch = prog[bar % 4]
            # kick pattern (16 steps)
            for st in (0, 3, 6, 10, 11):
                tt_ = t + st * sx
                if tt_ < t1:
                    add(mus, K, tt_, 0.9 * intensity)
            for st in (4, 12):
                if t + st * sx < t1:
                    add(mus, CL, t + st * sx, 0.7 * intensity)
            for st in range(16):
                tt_ = t + st * sx
                if tt_ >= t1:
                    break
                if bar % 2 == 1 and st >= 12:  # hat roll
                    for r in range(3):
                        add(mus, H, tt_ + r * sx / 3, 0.7)
                else:
                    add(mus, HO if st % 8 == 6 else H, tt_, 0.8)
            # 808 notes
            for st, ln in ((0, 3), (6, 2), (10, 4)):
                if t + st * sx < t1:
                    add(mus, sub808(root, ln * sx), t + st * sx, 0.8 * intensity)
            # brass-ish stabs
            for st in (0, 3, 6):
                if t + st * sx < t1:
                    add(mus, saw_chord(ch, 0.35, 0.12), t + st * sx, 0.35 * intensity)
            t += 16 * sx
            bar += 1

    mt = MUSIC
    beat_section(mt['drop1'], mt['break_start'])
    # break: pad + heartbeat
    add(mus, pad([110, 130.8, 164.8], mt['drop2'] - mt['break_start'] + 0.3), mt['break_start'], 0.6)
    hb = heartbeat()
    t = mt['break_start'] + 0.3
    while t < mt['drop2'] - 0.4:
        add(mus, hb, t, 0.9)
        t += 0.75
    add(mus, riser(1.2), mt['drop2'] - 1.2, 0.5)
    beat_section(mt['drop2'], mt['whisper_start'], 1.05)
    # whisper: only a low drone + riser + ticking
    add(mus, pad([55, 82.4], mt['drop3'] - mt['whisper_start']), mt['whisper_start'], 0.5)
    add(mus, riser(mt['drop3'] - mt['whisper_start']), mt['whisper_start'], 0.9)
    beat_section(mt['drop3'], mt['end'], 1.1)
    # end tail chord
    add(mus, saw_chord([220, 277.2, 329.6, 440], 2.0, 0.1) * 2, mt['end'], 0.5)
    return mus


def build_sfx():
    s = np.zeros(N, np.float32)
    fx = {'impact': impact, 'boom': boom, 'stamp': stamp_sfx, 'whoosh': whoosh, 'coin': coin, 'pop': pop_sfx}
    for at, st, kind in HITS:
        lead = 0.25 if kind == 'whoosh' else 0.0
        add(s, fx[kind](st), at - lead, 1.0)
        if kind in ('boom', 'impact', 'stamp'):
            add(s, whoosh(0.35 * st), at - 0.28)
    # extras
    add(s, riser(0.25 + 0.0), 0.0, 0.4)
    add(s, alarm(), m(22.30), 1.0)
    add(s, shimmer(1.2), m(4.80), 0.8)
    add(s, shimmer(1.6), m(51.6), 1.0)
    add(s, shimmer(1.0), m(10.38), 0.6)
    add(s, coin(0.8), m(57.32), 1.0)
    for i in range(3):
        add(s, coin(0.5), m(43.86) + i * 0.22, 1.0)
    # number roll ticks
    for t0, t1 in ((m(14.36), m(15.8)), (m(27.36), m(28.4))):
        t = t0
        while t < t1:
            add(s, tick(), t, 0.7)
            t += 0.045
    # clock ticks at last minute
    for k in range(6):
        add(s, tick(), m(47.38) + k * 0.25, 1.2)
    # typing bubble
    for k in range(14):
        add(s, tick() * 0.6, m(34.92) + k * 0.07, 0.8)
    return s


def main():
    voice = np.zeros(N, np.float32)
    add(voice, load('intro.mp3'), INTRO_AT, 1.0)
    add(voice, load('voice.mp3'), M, 1.0)
    voice *= 0.95 / (np.abs(voice).max() + 1e-6)
    song = load('song/song.mp3')
    mus = np.zeros(N, np.float32)
    add(mus, song, 0.0)
    add(mus, song, SONG_LEN)
    # whisper scene: music further down, smooth ramps
    wt = np.arange(N) / SR
    w0, w1 = MUSIC['whisper_start'], MUSIC['drop3']
    wenv = 1 - 0.7 * np.clip((wt - (w0 - 0.3)) / 0.3, 0, 1) * np.clip((w1 - wt) / 0.08, 0, 1)
    mus *= wenv.astype(np.float32)
    fo = int(1.5 * SR)
    mus[-fo:] *= np.linspace(1, 0, fo)
    sfx = build_sfx()
    win = int(0.05 * SR)
    envv = np.convolve(np.abs(voice), np.ones(win) / win, mode='same')
    duck = 1 - 0.72 * np.clip(envv / 0.05, 0, 1)
    k = int(0.15 * SR)
    duck = np.convolve(duck, np.ones(k) / k, mode='same')
    mus = mus / (np.abs(mus).max() + 1e-6) * 0.32 * duck
    sfx = sfx / (np.abs(sfx).max() + 1e-6) * 0.42
    mix = voice * 1.0 + mus + sfx
    mix = np.tanh(mix * 1.1) / np.tanh(1.1)
    mix = mix / (np.abs(mix).max() + 1e-6) * 0.97
    pcm = (mix * 32767).astype(np.int16)
    with wave.open('mix.wav', 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    print('ok', len(pcm) / SR)


if __name__ == '__main__':
    main()
