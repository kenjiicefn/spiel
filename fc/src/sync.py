# -*- coding: utf-8 -*-
"""Phase B: Sprecher-MP3 -> Zeilen ausschneiden, Timeline + Untertitel syncen, Audio-Spur bauen, Video rendern.
Aufruf: python sync.py <tag> <A|B> [--no-render]
Braucht tag-0X/audio/align.json: {"max": [[start,ende], ...], "mama": [...]}  (Sekunden in der MP3, in Videoreihenfolge)
"""
import os, sys, json, wave, subprocess
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
import timeline, story, render

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SR = 44100
PAD_IN, PAD_OUT = 0.10, 0.22


def load_audio(path):
    ff = render.ffmpeg_exe()
    p = subprocess.run([ff, "-i", path, "-f", "s16le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True)
    return np.frombuffer(p.stdout, dtype=np.int16).astype(np.float32) / 32768


def room_fx(seg, wet=0.22, cutoff=3200.0, gain=0.82):
    """Nebenraum-Klang: dumpfer (Tiefpass), leiser, kurzer Raumhall."""
    n = 401
    t = np.arange(n) - (n - 1) / 2
    h = np.sinc(2 * cutoff / SR * t) * np.hamming(n)
    h /= h.sum()
    L = len(seg) + n
    N = 1 << int(np.ceil(np.log2(L + 1)))
    dry = np.fft.irfft(np.fft.rfft(seg, N) * np.fft.rfft(h, N), N)[n // 2:n // 2 + len(seg)]
    rng = np.random.default_rng(7)
    ir_len = int(0.38 * SR)
    ir = rng.standard_normal(ir_len) * np.exp(-np.arange(ir_len) / (0.10 * SR))
    ir[:int(0.012 * SR)] = 0
    ir /= np.abs(ir).sum() / 6
    L2 = len(dry) + ir_len
    N2 = 1 << int(np.ceil(np.log2(L2 + 1)))
    rev = np.fft.irfft(np.fft.rfft(dry, N2) * np.fft.rfft(ir, N2), N2)[:len(dry) + ir_len]
    out = np.zeros(len(rev), dtype=np.float32)
    out[:len(dry)] += dry * (1 - wet)
    out += rev * wet
    return (out * gain).astype(np.float32)


def words_for(tag, spk, path):
    cache = os.path.join(ROOT, "work", f"t{tag}_{spk}_words.json")
    if os.path.exists(cache) and os.path.getmtime(cache) > os.path.getmtime(path):
        return json.load(open(cache, encoding="utf-8"))
    import wave as _w
    ff = render.ffmpeg_exe()
    wav = os.path.join(ROOT, "work", f"t{tag}_{spk}_16k.wav")
    subprocess.run([ff, "-y", "-i", path, "-ac", "1", "-ar", "16000", wav], capture_output=True)
    w = _w.open(wav); x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768; w.close()
    try:
        from faster_whisper import WhisperModel
        m = WhisperModel("small", device="cpu", compute_type="int8")
    except Exception as ex:       # kein Whisper-Modell erreichbar -> Woerter ueber Lautstaerke/Zeichenzahl schaetzen
        print("Whisper nicht verfuegbar:", str(ex)[:80])
        return []
    segs, _ = m.transcribe(x, language="de", word_timestamps=True)
    words = [(wd.word.strip(), round(wd.start, 3), round(wd.end, 3)) for s in segs for wd in s.words]
    json.dump(words, open(cache, "w", encoding="utf-8"), ensure_ascii=False)
    return words


def _syll(w):
    """Silbenzahl-Schaetzung eines Untertitel-Wortes (Zahlen werden ausgesprochen gedacht)."""
    import re as _re
    from numwords import num_de
    x = w.lower().replace("€", " euro ").replace("%", " prozent ")
    n = 0
    for part in _re.split(r"[\s:]+", x):
        digits = _re.sub(r"[^0-9]", "", part)
        if digits:
            try:
                n += max(2, len(_re.findall(r"[aeiouäöüy]+", num_de(int(digits)).lower())))
                continue
            except Exception:
                pass
        n += len(_re.findall(r"[aeiouäöüy]+", _re.sub(r"[^a-zäöüß]", "", part))) or (1 if _re.sub(r"[^a-zäöüß]", "", part) else 0)
    return max(1, n)


def estimate_words(audio, s, e, a, cap):
    """Ohne Whisper: Wortgrenzen aus den Lautstaerke-Tiefs zwischen den Silben, passend zur Silbenzahl je Wort.
    s,e = Sprechbereich der Zeile in der MP3, a = Schnittanfang. Rueckgabe: [(wort, start, end)] relativ zu a."""
    from capalign import parse_cap
    words = [w for w, _ in parse_cap(cap)]
    k = len(words)
    hop = int(0.01 * SR)
    seg = audio[int(max(0, s - 0.05) * SR):int((e + 0.05) * SR)]
    env = np.array([np.sqrt((seg[i:i + 3 * hop] ** 2).mean()) for i in range(0, max(1, len(seg) - 3 * hop), hop)])
    if len(env) < 4 or k == 1:
        return [(words[0], max(0.0, s - a), e - a)] if k == 1 else []
    env = np.convolve(env, np.ones(3) / 3, "same")
    t0 = max(0, s - 0.05)
    ref = np.percentile(env, 90) + 1e-9
    nz = np.where(env > 0.08 * ref)[0]
    v0, v1 = (nz[0], nz[-1]) if len(nz) else (0, len(env) - 1)
    wts = np.array([_syll(w) + (0.3 if w[-1:] in ".,:!?" else 0) for w in words], dtype=float)
    cum = np.cumsum(wts)[:-1] / wts.sum()
    exp = v0 + (v1 - v0) * cum                                   # erwartete Grenzen in env-Indizes
    # Kandidaten: lokale Minima
    cand = [i for i in range(v0 + 2, v1 - 1) if env[i] <= env[i - 1] and env[i] <= env[i + 1] and env[i] <= env[i - 2] and env[i] <= env[i + 2]]
    cand = sorted(set(cand + [int(round(x)) for x in exp]))
    cand = np.array(cand)
    depth = env[cand] / ref
    INF = 1e18
    nb = k - 1
    span = max(1, v1 - v0)
    D = np.full((nb, len(cand)), INF); B = np.full((nb, len(cand)), -1)
    for j, c in enumerate(cand):
        D[0, j] = 2.0 * abs(c - exp[0]) / span * 10 + 3.0 * depth[j]
    for i in range(1, nb):
        for j, c in enumerate(cand):
            prev = np.where(cand < c - 9)[0]
            if len(prev) == 0:
                continue
            best = prev[np.argmin(D[i - 1, prev])]
            if D[i - 1, best] < INF:
                D[i, j] = D[i - 1, best] + 2.0 * abs(c - exp[i]) / span * 10 + 3.0 * depth[j]
                B[i, j] = best
    j = int(np.argmin(D[nb - 1]))
    if D[nb - 1, j] >= INF:
        cuts = [int(round(x)) for x in exp]
    else:
        cuts = [cand[j]]
        for i in range(nb - 1, 0, -1):
            j = B[i, j]; cuts.append(cand[j])
        cuts = cuts[::-1]
    bounds = [v0] + list(cuts) + [v1]
    out = []
    for i, w in enumerate(words):
        out.append((w, max(0.0, t0 + bounds[i] / 100.0 - a), max(0.0, t0 + bounds[i + 1] / 100.0 - a)))
    return out


def main(tag, variant, do_render=True):
    d = os.path.join(ROOT, f"tag-{tag:02d}", "audio")
    suf = f"-{variant}" if tag > 1 else ""
    align = json.load(open(os.path.join(d, f"align{suf}.json"), encoding="utf-8"))
    ep = timeline.build(tag, variant)
    # Zeilen pro Sprecher in Videoreihenfolge
    order = {}
    for sh in ep["shots"]:
        for ln in sh["lines"]:
            order.setdefault(story.VOICES[ln["who"]][0], []).append(ln)
    ov, clips = {}, []
    for spk, ranges in align.items():
        lines = order.get(spk, [])
        assert len(lines) == len(ranges), f"{spk}: {len(lines)} Zeilen im Skript, {len(ranges)} im align"
        path = os.path.join(d, f"{spk}.mp3")
        words = words_for(tag, spk, path)
        audio = load_audio(path)
        for k, (ln, (s, e)) in enumerate(zip(lines, ranges)):
            prev_e = ranges[k - 1][1] if k > 0 else 0.0
            next_s = ranges[k + 1][0] if k + 1 < len(ranges) else 1e9
            a = max(0.0, s - PAD_IN, (prev_e + s) / 2 if k > 0 else 0.0)
            b = min(e + PAD_OUT, (e + next_s) / 2)
            ws = [(max(0.0, ws_ - a), we_ - a) for (_, ws_, we_) in words if ws_ >= s - 0.05 and we_ <= e + 0.05]
            wt = [(wd_, max(0.0, ws_ - a), we_ - a) for (wd_, ws_, we_) in words if ws_ >= s - 0.05 and we_ <= e + 0.05]
            if not wt and spk != "mama":
                wt = estimate_words(audio, s, e, a, ln["cap"])
                ws = [(max(0.0, x1), x2) for (_, x1, x2) in wt]
            ov[ln["id"]] = {"dur": b - a, "w": ws, "wt": wt, "src": [a, b, spk]}
    json.dump(ov, open(os.path.join(d, f"timing{suf}.json"), "w"), indent=1)
    # Timeline mit echten Dauern, Audio-Spur bauen
    ep = timeline.build(tag, variant, ov)
    total = int(ep["total"] * SR) + SR
    track = np.zeros(total, dtype=np.float32)
    srcs = {spk: load_audio(os.path.join(d, f"{spk}.mp3")) for spk in align}
    for sh in ep["shots"]:
        for ln in sh["lines"]:
            if ln.get("src"):
                a, b, spk = ln["src"]
                seg = srcs[spk][int(a * SR):int(b * SR)].copy()
                if spk == "mama":
                    seg = room_fx(seg)
                n = int(0.015 * SR)
                seg[:n] *= np.linspace(0, 1, n); seg[-n:] *= np.linspace(1, 0, n)
                st = int((sh["t0"] + ln["t0"]) * SR)
                track[st:st + len(seg)] += seg
    peak = np.abs(track).max()
    track *= 0.89 / max(peak, 1e-6)
    if "--no-sfx" not in sys.argv:
        import sfx
        sfxb = sfx.render_events(ep, len(track))
        hopv = int(0.02 * SR)
        ev = np.array([np.abs(track[i:i + hopv]).max() if i < len(track) else 0 for i in range(0, len(sfxb), hopv)])
        ev = np.convolve(ev, np.ones(10) / 10, "same")
        dk = np.repeat(1 - 0.6 * np.clip(ev / 0.25, 0, 1), hopv)[:len(sfxb)]
        if len(dk) < len(sfxb):
            dk = np.pad(dk, (0, len(sfxb) - len(dk)), constant_values=1)
        sfxb = sfxb * dk                      # Effekte unter der Stimme leiser, damit nichts uebertoent
        if "--music" in sys.argv:   # Musikbett nur auf Wunsch
            mus = sfx.music_v3(len(track) / SR, track)
            mus *= 0.030 / max(np.sqrt((mus ** 2).mean()), 1e-6)
            mus = np.pad(mus, (0, max(0, len(track) - len(mus))))[:len(track)]
        else:
            mus = np.zeros_like(track)
        track = track + sfxb * 0.5 + mus
        track = np.tanh(track * 1.1) / np.tanh(1.1)
        track *= 0.93 / max(np.abs(track).max(), 1e-6)
    wavp = os.path.join(ROOT, "work", f"voice_t{tag}{variant}.wav")
    w = wave.open(wavp, "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((track * 32767).astype(np.int16).tobytes()); w.close()
    print(f"Timeline {ep['total']:.1f}s, Audio: {wavp}")
    if do_render:
        out = render.out_path(tag, variant, "")
        render.render(tag, variant, out, audio=wavp, ov_path=os.path.join(d, f"timing{suf}.json"))


if __name__ == "__main__":
    main(int(sys.argv[1]), sys.argv[2] if len(sys.argv) > 2 else "A", "--no-render" not in sys.argv)
