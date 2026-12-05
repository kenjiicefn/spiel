"""Sad piano + rain + soft sfx, voice on top."""
import numpy as np, subprocess, wave
from render2 import V, CUT, O, END

SR = 44100
N = int(END * SR)
rng = np.random.default_rng(5)


def load(path):
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', path, '-f', 's16le', '-ac', '1', '-ar', str(SR), '-'],
                         capture_output=True).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768


def add(buf, sig, at, g=1.0):
    i = int(at * SR)
    if i >= len(buf) or i < 0:
        return
    j = min(len(buf), i + len(sig))
    buf[i:j] += sig[:j - i] * g


def fft_conv(x, h):
    n = len(x) + len(h)
    nf = 1 << (n - 1).bit_length()
    return np.fft.irfft(np.fft.rfft(x, nf) * np.fft.rfft(h, nf), nf)[:len(x)]


def reverb_ir(sec=3.2, decay=2.2):
    t = np.arange(int(sec * SR)) / SR
    ir = rng.standard_normal(len(t)) * np.exp(-t * decay)
    # darken the tail
    k = 40
    ir = np.convolve(ir, np.ones(k) / k, mode='same')
    ir[0] = 1.0
    return ir / np.abs(ir).sum() * 18


def piano(freq, dur=3.5, vel=0.6):
    t = np.arange(int(dur * SR)) / SR
    s = np.zeros_like(t)
    for h, g in ((1, 1.0), (2, 0.45), (3, 0.22), (4, 0.12), (5, 0.06)):
        inh = 1 + 0.0004 * h * h
        s += g * np.sin(2 * np.pi * freq * h * inh * t) * np.exp(-t * (1.2 + h * 0.9))
    att = np.minimum(1, t / 0.004)
    hammer = rng.standard_normal(len(t)) * np.exp(-t * 200) * 0.05
    return (s * att + hammer) * vel * 0.25


NOTE = lambda n: 440.0 * 2 ** ((n - 69) / 12)


def build_piano():
    out = np.zeros(N, np.float32)
    bpm = 66
    beat = 60 / bpm
    # sad: Am  F  C  G  /  Am  F  C  E
    sad = [(57, [69, 72, 76]), (53, [69, 72, 77]), (48, [67, 72, 76]), (55, [67, 71, 74]),
           (57, [69, 72, 76]), (53, [69, 72, 77]), (48, [67, 72, 76]), (52, [68, 71, 76])]
    hope = [(48, [67, 72, 76]), (55, [67, 71, 74]), (57, [69, 72, 76]), (53, [69, 72, 77])]
    t = 1.0
    bar = 0
    # sad part until the outro
    while t < O - 0.5:
        bass, ch = sad[bar % len(sad)]
        add(out, piano(NOTE(bass - 12), 5, 0.7), t)
        add(out, piano(NOTE(bass), 4, 0.35), t)
        pattern = [ch[0], ch[1], ch[2], ch[1], ch[2] + 12 if bar % 4 == 3 else ch[2], ch[1], ch[0], ch[1]]
        for k, n in enumerate(pattern):
            add(out, piano(NOTE(n), 3, 0.28 + 0.06 * (k == 0)), t + k * beat / 2)
        t += 4 * beat
        bar += 1
    # hopeful outro: brighter, higher
    t = O - 0.3
    bar = 0
    while t < END - 2.5:
        bass, ch = hope[bar % len(hope)]
        add(out, piano(NOTE(bass - 12), 5, 0.6), t)
        for k, n in enumerate([ch[0] + 12, ch[1] + 12, ch[2] + 12, ch[1] + 12]):
            add(out, piano(NOTE(n), 3, 0.25), t + k * beat / 2)
        t += 4 * beat * 0.5 + 2 * beat
        bar += 1
    add(out, piano(NOTE(45), 6, 0.6), END - 3.0)
    add(out, piano(NOTE(57), 6, 0.3), END - 3.0)
    add(out, piano(NOTE(64), 6, 0.3), END - 3.0)
    wet = fft_conv(out, reverb_ir())
    return out * 0.55 + wet * 0.45


def build_rain():
    n = rng.standard_normal(N).astype(np.float32)
    # pinkish via cumulative smoothing
    k = 6
    soft = np.convolve(n, np.ones(k) / k, mode='same')
    rain = soft * 0.05
    # droplets
    for _ in range(int(END * 25)):
        at = rng.uniform(0, END)
        L = int(0.01 * SR)
        d = rng.standard_normal(L) * np.exp(-np.arange(L) / (0.002 * SR)) * rng.uniform(0.02, 0.08)
        add(rain, d.astype(np.float32), at)
    # slow swell
    tt = np.arange(N) / SR
    rain *= (0.8 + 0.2 * np.sin(tt * 0.4)).astype(np.float32)
    return rain


def crackle():
    c = np.zeros(N, np.float32)
    for _ in range(int(END * 18)):
        at = rng.uniform(0, END)
        L = 40
        add(c, (rng.standard_normal(L) * np.exp(-np.arange(L) / 6) * rng.uniform(0.02, 0.12)).astype(np.float32), at)
    return c


def sfx():
    s = np.zeros(N, np.float32)
    # clock ticks at start
    for k in range(6):
        t = np.arange(int(0.03 * SR)) / SR
        add(s, np.sin(2 * np.pi * 2600 * t) * np.exp(-t * 180) * 0.25, V + 1.6 + k * 0.5)
    # clock flip beep at 19:20
    t = np.arange(int(0.5 * SR)) / SR
    add(s, np.sin(2 * np.pi * 880 * t) * np.exp(-t * 6) * 0.15, V + 2.16)
    # CRT power-off: high whine drop + thump
    t = np.arange(int(0.6 * SR)) / SR
    f = 9000 * np.exp(-t * 9) + 60
    crt = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7) * 0.08
    crt += np.sin(2 * np.pi * 50 * t) * np.exp(-t * 14) * 0.5
    add(s, crt, V + 30.16)
    # lamp switch click
    t = np.arange(int(0.05 * SR)) / SR
    add(s, rng.standard_normal(len(t)) * np.exp(-t * 300) * 0.3, V + 37.36)
    # distant thunder at "someone pulled it"
    t = np.arange(int(3.5 * SR)) / SR
    n = np.convolve(rng.standard_normal(len(t)), np.ones(200) / 200, mode='same')
    add(s, n * np.exp(-t * 1.2) * np.minimum(1, t / 0.3) * 3.0, V + 42.6)
    # slow heartbeat under "it's over, bro"
    def hb():
        t = np.arange(int(0.6 * SR)) / SR
        b = lambda st: np.where(t >= st, np.sin(2 * np.pi * 50 * (t - st)) * np.exp(-(t - st).clip(0) * 16), 0)
        return np.tanh((b(0) + 0.7 * b(0.24)) * 2) * 0.5
    for k in range(4):
        add(s, hb(), V + 44.9 + k * 0.95)
    return s


def main():
    voice = np.zeros(N, np.float32)
    mv = load('main_full.mp3')
    cut = int(CUT * SR)
    mv = mv[:cut].copy()
    mv[-int(0.03 * SR):] *= np.linspace(1, 0, int(0.03 * SR))
    add(voice, mv, V)
    add(voice, load('outro.mp3'), O)
    voice *= 0.95 / (np.abs(voice).max() + 1e-6)
    # a touch of room on the voice
    vw = fft_conv(voice, reverb_ir(1.6, 4.5))
    voice = voice * 0.9 + vw * 0.12
    pn = build_piano()
    pn = pn / (np.abs(pn).max() + 1e-6)
    win = int(0.08 * SR)
    env = np.convolve(np.abs(voice), np.ones(win) / win, mode='same')
    duck = 1 - 0.35 * np.clip(env / 0.05, 0, 1)
    mix = voice + pn * 0.26 * duck + build_rain() * 0.9 + crackle() * 0.5 + sfx()
    tt = np.arange(N) / SR
    mix *= np.clip(tt / 1.0, 0, 1) * np.clip((END - tt) / 2.0, 0, 1)
    mix = np.tanh(mix * 1.05)
    mix = mix / (np.abs(mix).max() + 1e-6) * 0.95
    with wave.open('mix2.wav', 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((mix * 32767).astype(np.int16).tobytes())
    print('ok', N / SR)


if __name__ == '__main__':
    main()
