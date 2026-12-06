"""Mix: user's song looped 2x + narrator (ducking) + SFX on HITS."""
import numpy as np, subprocess, wave
from tl3 import L, END, LINES, HITS, DROP1, DROP2, VOICE_FILE

SR = 44100
N = int(END * SR)
rng = np.random.default_rng(7)


def load(path, ch=2):
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', path, '-f', 's16le', '-ac', str(ch), '-ar', str(SR), '-'],
                         capture_output=True).stdout
    a = np.frombuffer(raw, np.int16).astype(np.float32) / 32768
    return a.reshape(-1, ch)


def add(buf, sig, at, g=1.0):
    i = int(at * SR)
    if sig.ndim == 1:
        sig = np.stack([sig, sig], 1)
    if i < 0:
        sig = sig[-i:]; i = 0
    j = min(len(buf), i + len(sig))
    if j > i:
        buf[i:j] += sig[:j - i] * g


def fft_conv(x, h):
    n = len(x) + len(h); nf = 1 << (n - 1).bit_length()
    return np.fft.irfft(np.fft.rfft(x, nf) * np.fft.rfft(h, nf), nf)[:len(x)]


def ir(sec=2.5, decay=2.5):
    t = np.arange(int(sec * SR)) / SR
    h = rng.standard_normal(len(t)) * np.exp(-t * decay)
    h = np.convolve(h, np.ones(30) / 30, mode='same'); h[0] = 1
    return h / np.abs(h).sum() * 14


def lp(x, k):
    return np.convolve(x, np.ones(k) / k, mode='same')


T = lambda d: np.arange(int(d * SR)) / SR


def boom(s=1.0):
    t = T(1.6); f = 120 * np.exp(-t * 6) + 38
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 3.0)
    x += lp(rng.standard_normal(len(t)), 8) * np.exp(-t * 25) * 0.6
    return np.tanh(x * 2.2) * 0.55 * s


def impact(s=1.0):
    t = T(0.6); f = 90 * np.exp(-t * 10) + 45
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7)
    x += rng.standard_normal(len(t)) * np.exp(-t * 45) * 0.5
    return np.tanh(x * 2) * 0.45 * s


def whoosh(s=1.0, d=0.7, rev=False):
    t = T(d); n = rng.standard_normal(len(t))
    env = np.sin(np.pi * t / d) ** 2
    # sweep a moving lowpass by mixing two smoothings
    a, b = lp(n, 40), lp(n, 6)
    k = t / d if not rev else 1 - t / d
    x = (a * (1 - k) + b * k) * env
    return x * 0.35 * s


def shatter(s=1.0):
    t = T(1.4); x = np.zeros(len(t))
    for _ in range(90):
        at = int(rng.uniform(0, 0.7) ** 2 * SR); Ln = int(0.03 * SR)
        f = rng.uniform(2500, 7000); tt = np.arange(Ln) / SR
        g = np.sin(2 * np.pi * f * tt) * np.exp(-tt * rng.uniform(60, 160)) * rng.uniform(0.1, 0.4)
        x[at:at + Ln] += g[:len(x[at:at + Ln])]
    x += (rng.standard_normal(len(t)) - lp(rng.standard_normal(len(t)), 4)) * np.exp(-t * 9) * 0.4
    x = x * 0.5 * s; im = impact(s * 0.8); x[:len(im)] += im; return x


def crumble(s=1.0):
    t = T(1.3); x = np.zeros(len(t))
    for _ in range(140):
        at = int(rng.uniform(0, 1.0) * SR); Ln = int(0.012 * SR)
        x[at:at + Ln] += (rng.standard_normal(Ln) * np.exp(-np.arange(Ln) / 80) * rng.uniform(0.05, 0.3))[:len(x[at:at + Ln])]
    return lp(x, 3) * np.exp(-t * 1.5) * s


def tick(s=1.0):
    t = T(0.25)
    return (np.sin(2 * np.pi * 1800 * t) * np.exp(-t * 60) * 0.3 + impact(0.5)[:len(t)]) * s


def heart(s=1.0):
    t = T(0.7)
    b = lambda st: np.where(t >= st, np.sin(2 * np.pi * 52 * (t - st)) * np.exp(-(t - st).clip(0) * 14), 0)
    return np.tanh((b(0) + 0.7 * b(0.25)) * 2) * 0.6 * s


def riser(d):
    t = T(d); n = rng.standard_normal(len(t))
    k = (t / d) ** 2
    x = (lp(n, 30) * (1 - k) + lp(n, 3) * k) * k
    f = 200 + 1800 * k
    x += np.sin(2 * np.pi * np.cumsum(f) / SR) * k * 0.25
    return x * 0.35


def main():
    mix = np.zeros((N, 2), np.float32)
    song = load('song.mp3')
    # loop twice with tiny crossfade at the seam
    music = np.zeros((N + SR, 2), np.float32)
    ls = len(song); xf = int(0.02 * SR)
    music[:ls] += song
    s2 = song.copy(); s2[:xf] *= np.linspace(0, 1, xf)[:, None]
    music[:ls][-xf:] *= np.linspace(1, 0, xf)[:, None]
    add(music, s2, L - 0.0)
    music = music[:N]
    # long reverb tail after the end of the second loop
    tail_ir = ir(3.5, 1.6)
    end_i = int(2 * L * SR)
    last = music[end_i - int(1.5 * SR):end_i].copy()
    for c in range(2):
        tl = fft_conv(np.concatenate([last[:, c], np.zeros(int(3.6 * SR))]), tail_ir)[int(1.5 * SR):]
        seg_len = min(len(tl), N - end_i)
        music[end_i:end_i + seg_len, c] += tl[:seg_len] * 0.6

    # voice
    v = load(VOICE_FILE, 1)[:, 0]
    voice = np.zeros(N, np.float32)
    for a, b, at in LINES:
        piece = v[int(a * SR):int(b * SR)].copy()
        f = int(0.015 * SR); piece[:f] *= np.linspace(0, 1, f); piece[-f:] *= np.linspace(1, 0, f)
        i = int(at * SR); j = min(N, i + len(piece)); voice[i:j] += piece[:j - i]
    voice *= 0.9 / (np.abs(voice).max() + 1e-6)
    vw = fft_conv(voice, ir(1.4, 4.0))
    voice = voice * 0.92 + vw * 0.15

    # duck music under voice
    win = int(0.12 * SR)
    env = np.convolve(np.abs(voice), np.ones(win) / win, mode='same')
    duck = 1 - 0.6 * np.clip(env / 0.03, 0, 1)
    duck = np.convolve(duck, np.ones(int(0.08 * SR)) / int(0.08 * SR), mode='same')
    mix += music * 0.40 * duck[:, None]
    mix += np.stack([voice, voice], 1) * 1.15

    # sfx
    sfx = np.zeros((N, 2), np.float32)
    for (ht, s, k) in HITS:
        if k == 'boom':
            add(sfx, boom(s), ht)
        elif k == 'impact':
            add(sfx, impact(s), ht)
        elif k == 'stamp':
            add(sfx, impact(s), ht); add(sfx, boom(s * 0.5), ht)
        elif k == 'whoosh':
            add(sfx, whoosh(s, 0.6), ht - 0.3)
        elif k == 'crumble':
            add(sfx, crumble(s), ht)
        elif k == 'shatter':
            add(sfx, shatter(s), ht)
        elif k == 'drop':
            add(sfx, boom(1.3), ht); add(sfx, impact(1.0), ht)
        elif k == 'pop':
            tt_ = T(0.35); add(sfx, (np.sin(2*np.pi*1320*tt_)*np.exp(-tt_*14) + 0.6*np.sin(2*np.pi*1980*tt_)*np.exp(-tt_*18)) * 0.18 * s + whoosh(s*0.5, 0.35)[:len(tt_)], ht)
        elif k == 'tick':
            add(sfx, tick(s), ht)
        elif k == 'heart':
            add(sfx, heart(s), ht); add(sfx, heart(s * 0.8), ht + 0.95)
    add(sfx, riser(2.2), DROP2 - 2.2, 0.9)
    add(sfx, riser(1.8), DROP1 - 1.8, 0.55)
    add(sfx, whoosh(1.0, 1.2, rev=True), DROP2 - 1.2)
    # rain bed in loop 1
    rn = lp(rng.standard_normal(int(L * SR)), 6) * 0.03
    renv = np.clip(np.arange(len(rn)) / SR / 1.0, 0, 1) * np.clip((L - np.arange(len(rn)) / SR) / 1.5, 0, 1)
    add(sfx, (rn * renv).astype(np.float32), 0)
    sfx_rev = np.stack([fft_conv(sfx[:, c], ir(1.8, 3.0)) for c in range(2)], 1)
    mix += sfx * 0.85 + sfx_rev * 0.2

    tt = np.arange(N) / SR
    mix *= np.clip((END - tt) / 1.6, 0, 1)[:, None]
    mix = np.tanh(mix * 1.1) / np.tanh(1.1)
    mix = mix / (np.abs(mix).max() + 1e-6) * 0.97
    with wave.open('mix3.wav', 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((mix * 32767).astype(np.int16).tobytes())
    print('ok', N / SR)


if __name__ == '__main__':
    main()
