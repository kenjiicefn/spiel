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


def radio_fx(seg):
    """Funk-Klang: Bandpass 450-3200 Hz, leichte Uebersteuerung, Rauschen, Knack am Anfang/Ende."""
    n = len(seg) + int(0.4 * SR)
    x = np.zeros(n, dtype=np.float32); x[int(0.12 * SR):int(0.12 * SR) + len(seg)] = seg
    F = np.fft.rfft(x); fr = np.fft.rfftfreq(n, 1 / SR)
    F[(fr < 450) | (fr > 3200)] = 0
    y = np.fft.irfft(F, n)
    y = np.tanh(y * 2.4) * 0.6
    rng = np.random.default_rng(3)
    hiss = rng.standard_normal(n) * 0.012
    y = y + hiss
    for t0 in (0.05, 0.12 + len(seg) / SR + 0.03):
        i = int(t0 * SR); m = min(int(0.035 * SR), n - i)
        if m > 0:
            y[i:i + m] += rng.standard_normal(m) * 0.25 * np.linspace(1, 0, m)
    return y.astype(np.float32)


def harry_src(path):
    """Harry Prime: tiefer (Pitch -16 %, gleiche Dauer), dumpf, leichtes Echo."""
    ff = render.ffmpeg_exe()
    out = os.path.join(ROOT, "work", "harry_fx.wav")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    subprocess.run([ff, "-y", "-i", path, "-af",
                    "aresample=44100,asetrate=37044,aresample=44100,atempo=1.1905,lowpass=f=4200,aecho=0.8:0.6:45|90:0.3|0.2",
                    "-ac", "1", out], capture_output=True)
    return load_audio(out)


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
    except ImportError:
        return []   # ohne Spracherkennung: Wortzeiten werden aus der Zeilendauer geschaetzt
    try:
        m = WhisperModel("small", device="cpu", compute_type="int8")
        segs, _ = m.transcribe(x, language="de", word_timestamps=True)
        segs = list(segs)
    except Exception:
        return []
    words = [(wd.word.strip(), round(wd.start, 3), round(wd.end, 3)) for s in segs for wd in s.words]
    json.dump(words, open(cache, "w", encoding="utf-8"), ensure_ascii=False)
    return words


def main(tag, variant, do_render=True):
    d = os.path.join(ROOT, f"tag-{tag:02d}", "audio")
    if variant not in ("A", "B"):
        d = os.path.join(d, variant)            # z.B. tag-04/audio/T2/ (Teil 2)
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
            a, b = max(0.0, s - PAD_IN), e + PAD_OUT
            if k > 0:                       # nie in die Nachbarzeile hineinragen (kurze Pausen)
                a = min(max(a, ranges[k - 1][1] + 0.005), s)
            if k + 1 < len(ranges):
                b = max(min(b, ranges[k + 1][0] - 0.005), e)
            ws = [(max(0.0, ws_ - a), we_ - a) for (_, ws_, we_) in words if ws_ >= s - 0.05 and we_ <= e + 0.05]
            wt = [(wd_, max(0.0, ws_ - a), we_ - a) for (wd_, ws_, we_) in words if ws_ >= s - 0.05 and we_ <= e + 0.05]
            ov[ln["id"]] = {"dur": b - a, "w": ws, "wt": wt, "src": [a, b, spk]}
    json.dump(ov, open(os.path.join(d, f"timing{suf}.json"), "w"), indent=1)
    # Timeline mit echten Dauern, Audio-Spur bauen
    ep = timeline.build(tag, variant, ov)
    total = int(ep["total"] * SR) + SR
    track = np.zeros(total, dtype=np.float32)
    srcs = {spk: (harry_src(os.path.join(d, f"{spk}.mp3")) if spk == "harry" else load_audio(os.path.join(d, f"{spk}.mp3"))) for spk in align}
    for sh in ep["shots"]:
        for ln in sh["lines"]:
            if ln.get("src"):
                a, b, spk = ln["src"]
                seg = srcs[spk][int(a * SR):int(b * SR)].copy()
                if spk == "mama":
                    seg = room_fx(seg)
                elif spk == "leitstelle" or ln.get("fx") == "radio":
                    seg = radio_fx(seg)
                n = int(0.015 * SR)
                seg[:n] *= np.linspace(0, 1, n); seg[-n:] *= np.linspace(1, 0, n)
                st = int((sh["t0"] + ln["t0"]) * SR)
                track[st:st + len(seg)] += seg
    peak = np.abs(track).max()
    track *= 0.89 / max(peak, 1e-6)
    if "--no-sfx" not in sys.argv:
        import sfx
        sfxb = sfx.render_events(ep, len(track))
        if "--music" in sys.argv:   # Musikbett nur auf Wunsch
            mus = sfx.music(len(track) / SR, track)
            mus *= 0.045 / max(np.sqrt((mus ** 2).mean()), 1e-6)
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
