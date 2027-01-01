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


def level(seg, target=-17.0, up=14.0):
    """Leise Zeilen (Fluestern) auf Sprechlautstaerke heben, Spitzen weich begrenzen."""
    h = 441; r = np.array([np.sqrt((seg[i:i + h] ** 2).mean() + 1e-12) for i in range(0, len(seg), h)])
    act = r[r > r.max() * 0.15]; db = 20 * np.log10(np.sqrt((act ** 2).mean()))
    x = seg * 10 ** (np.clip(target - db, -6, up) / 20)
    a = np.abs(x); k = 0.6
    return np.where(a > k, np.sign(x) * (k + (1 - k) * np.tanh((a - k) / (1 - k))), x).astype(np.float32)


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


def _spoken_len(tok):
    """Grobe Laenge der gesprochenen Form eines Untertitel-Worts (Zahlen -> Zahlwort)."""
    import re
    import numwords
    t = tok.strip()
    if t in ("€", "€.", "EURO", "EURO."):
        return 4
    if t in ("×", "="):
        return 3 if t == "×" else 2
    if re.search(r"\d", t):
        m = re.match(r"(\d[\d.]*)(?:,(\d+))?", t)
        try:
            n = int(m.group(1).replace(".", ""))
            return len(numwords.num_de(n)) + (8 if m.group(2) else 0) if n < 1_000_000 else 12
        except Exception:
            return len(t) + 3
    if len(re.sub(r"[^A-Za-zÄÖÜäöüß]", "", t)) == 1:     # einzelner Buchstabe (buchstabiert): Laenge des Buchstabennamens
        return {"A": 1, "B": 2, "C": 2, "D": 2, "E": 1, "F": 2, "G": 2, "H": 2, "I": 1, "J": 3, "K": 2, "L": 2, "M": 2,
                "N": 2, "O": 1, "P": 2, "Q": 2, "R": 2, "S": 2, "T": 2, "U": 1, "V": 3, "W": 2, "X": 3, "Y": 7, "Z": 4}.get(
            re.sub(r"[^A-Za-zÄÖÜäöüß]", "", t).upper(), 2)
    return max(2, len(re.sub(r"[^A-Za-zÄÖÜäöüß]", "", t)))


_ASR = None


def _asr():
    """Optionale Spracherkennung (sherpa-onnx Whisper) fuer Block-Texte. Ordner per Umgebungsvariable WHISPER_DIR."""
    global _ASR
    if _ASR is None:
        _ASR = False
        d = os.environ.get("WHISPER_DIR")
        if d:
            try:
                import sherpa_onnx
                d = d.rstrip("/") + "/"
                _ASR = sherpa_onnx.OfflineRecognizer.from_whisper(
                    encoder=d + "small-encoder.int8.onnx", decoder=d + "small-decoder.int8.onnx",
                    tokens=d + "small-tokens.txt", language="de", task="transcribe", num_threads=4)
            except Exception:
                _ASR = False
    return _ASR


def _heard_len(rec, seg):
    """Gesprochene Laenge (wie _spoken_len) des erkannten Textes eines Audio-Stuecks (44,1 kHz)."""
    n16 = int(len(seg) * 16000 / SR)
    spec = np.fft.rfft(seg)
    x = np.fft.irfft(spec[:n16 // 2 + 1], n16) * (n16 / len(seg))
    x = np.concatenate([np.zeros(3200), x, np.zeros(3200)]).astype(np.float32)
    st = rec.create_stream(); st.accept_waveform(16000, x); rec.decode_stream(st)
    txt = st.result.text.strip()
    return sum(_spoken_len(t) for t in txt.replace("\u2026", " ").split() if any(c.isalnum() for c in t)), txt


def energy_wt(audio, s, e, a, cap, skip_first=False):
    """Wortzeiten OHNE Spracherkennung: Sprechpausen aus der Lautstaerke, Woerter nach gesprochener Laenge
    auf die reine Sprechzeit verteilt, Wortgrenzen an echten Pausen eingerastet. Zeiten relativ zu a."""
    from capalign import parse_cap
    toks = [w for w, _ in parse_cap(cap)]
    hop = int(0.01 * SR)
    seg = audio[int(s * SR):int(e * SR)]
    n = len(seg) // hop
    if n < 3 or not toks:
        return []
    rms = np.sqrt((seg[:n * hop].reshape(n, hop) ** 2).mean(axis=1) + 1e-12)
    db = 20 * np.log10(rms)
    speech = db > -33.0
    # kurze Luecken (<70 ms) schliessen, kurze Peaks (<40 ms) entfernen
    i = 0
    while i < n:
        j = i
        while j < n and speech[j] == speech[i]:
            j += 1
        if (not speech[i]) and j - i < 7 and i > 0 and j < n:
            speech[i:j] = True
        i = j
    ivs = []
    i = 0
    while i < n:
        if speech[i]:
            j = i
            while j < n and speech[j]:
                j += 1
            if j - i >= 4:
                ivs.append([i * 0.01, j * 0.01])
            i = j
        else:
            i += 1
    if not ivs:
        return []
    ivs[0][0] = 0.0                                # Zeile beginnt am Zeilenanfang
    ivs[-1][1] = max(ivs[-1][1], (e - s) - 0.02)
    # Sprech-Bloecke: Luecken < 0,12 s schliessen -> echte Pausen trennen die Bloecke
    ch = [list(ivs[0])]
    for a_, b_ in ivs[1:]:
        if a_ - ch[-1][1] < 0.12:
            ch[-1][1] = b_
        else:
            ch.append([a_, b_])
    if skip_first and len(ch) >= 2 and ch[0][1] - ch[0][0] < 1.0:
        ch = ch[1:]                                    # Seufzer/Lacher am Zeilenanfang: kein Wort
    D = sum(b_ - a_ for a_, b_ in ch)
    dks = [(b_ - a_) / D for a_, b_ in ch]
    rec = _asr()
    if rec and len(ch) >= 2:
        try:
            hl = [_heard_len(rec, seg[int(max(0, a_ - 0.04) / 0.01) * hop:int((b_ + 0.04) / 0.01) * hop])[0] for a_, b_ in ch]
            if all(v > 0 for v in hl):
                dks = [v / sum(hl) for v in hl]     # Textanteil pro Block statt Zeitanteil
        except Exception:
            pass
    w = np.array([_spoken_len(t) for t in toks], dtype=float)
    W = w.sum()
    cw = np.concatenate([[0.0], np.cumsum(w)])
    nT, nC = len(toks), len(ch)
    INF = 1e9
    dp = np.full((nC + 1, nT + 1), INF); bk = np.zeros((nC + 1, nT + 1), dtype=int)
    dp[0][0] = 0.0
    for k in range(1, nC + 1):
        dk = dks[k - 1]
        for j in range(nT + 1):
            for i in range(j + 1):
                if dp[k - 1][i] >= INF:
                    continue
                share = (cw[j] - cw[i]) / W
                c = dp[k - 1][i] + (share - dk) ** 2 + (0.0004 if i == j else 0.0)
                if c < dp[k][j]:
                    dp[k][j] = c; bk[k][j] = i
    # Rueckweg
    cuts = [nT]
    j = nT
    for k in range(nC, 0, -1):
        j = bk[k][j]; cuts.append(j)
    cuts = cuts[::-1]                                   # cuts[k]..cuts[k+1] = Tokens von Block k
    starts = [0.0] * nT; ends = [0.0] * nT
    for k in range(nC):
        i0, i1 = cuts[k], cuts[k + 1]
        if i1 <= i0:
            continue
        ws = w[i0:i1]; cs = np.concatenate([[0.0], np.cumsum(ws)]) / ws.sum()
        L = ch[k][1] - ch[k][0]
        for q in range(i1 - i0):
            starts[i0 + q] = ch[k][0] + cs[q] * L
            ends[i0 + q] = ch[k][0] + cs[q + 1] * L
    off = s - a
    return [(toks[i], max(0.0, starts[i] + off), max(starts[i] + off + 0.05, ends[i] + off)) for i in range(len(toks))]


def words_for(tag, spk, path):
    exact = path[:-4] + "-words.json"          # exakte Wortzeiten von ElevenLabs (tts_ts.py)
    if os.path.exists(exact):
        return json.load(open(exact, encoding="utf-8"))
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
    global PAD_OUT
    if variant == "T2c":
        PAD_OUT = 0.11                       # Kurzfassung: knappere Zeilenenden
    d = os.path.join(ROOT, f"tag-{tag:02d}", "audio")
    if variant not in ("A", "B"):
        d = os.path.join(d, variant)            # z.B. tag-04/audio/T2/ (Teil 2)
    suf = f"-{variant}" if tag != 1 else ""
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
            if os.path.exists(path[:-4] + "-words.json"):      # exakte Pausen bekannt: nur innerhalb der Pause schneiden
                a = max(0.0, s - 0.06) if k == 0 else max(s - 0.06, (ranges[k - 1][1] + s) / 2)
                b = e + 0.16 if k + 1 == len(ranges) else min(e + 0.16, e + 0.7 * max(0.0, ranges[k + 1][0] - e))
            ws = [(max(0.0, ws_ - a), we_ - a) for (_, ws_, we_) in words if ws_ >= s - 0.05 and we_ <= e + 0.05]
            wt = [(wd_, max(0.0, ws_ - a), we_ - a) for (wd_, ws_, we_) in words if ws_ >= s - 0.05 and we_ <= e + 0.05]
            if not wt:
                import re as _re
                wt = energy_wt(audio, s, e, a, ln["cap"], bool(_re.match(r"\s*\[(sighs|laughs)\]", ln["say"])))
                ws = [(x[1], x[2]) for x in wt]
            ov[ln["id"]] = {"dur": b - a, "w": ws, "wt": wt, "src": [a, b, spk]}
    json.dump(ov, open(os.path.join(d, f"timing{suf}.json"), "w"), indent=1)
    # Timeline mit echten Dauern, Audio-Spur bauen
    ep = timeline.build(tag, variant, ov)
    render.prepare_clips(ep)
    total = int(ep["total"] * SR) + SR
    track = np.zeros(total, dtype=np.float32)
    srcs = {spk: (harry_src(os.path.join(d, f"{spk}.mp3")) if spk == "harry" else load_audio(os.path.join(d, f"{spk}.mp3"))) for spk in align}
    for sh in ep["shots"]:
        for ln in sh["lines"]:
            if ln.get("src"):
                a, b, spk = ln["src"]
                seg = srcs[spk][int(a * SR):int(b * SR)].copy()
                if tag >= 15:
                    seg = level(seg)                    # Mama steht hier mit im Bild: kein Nebenraum-Klang
                elif spk == "mama":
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
        if ep.get("look") == 2:                 # Effekte weich absenken, solange gesprochen wird
            h = 441; e = np.array([np.abs(track[i:i + h]).max() for i in range(0, len(track), h)]); on = (e > 0.03).astype(float)
            on = np.minimum(1, np.convolve(on, np.ones(16), "same")); on = np.convolve(on, np.hanning(19) / np.hanning(19).sum(), "same")
            sfxb = sfxb * (1 - 0.5 * np.interp(np.arange(len(track)), np.arange(len(on)) * h, on))
        track = track + sfxb * 0.5 + mus
        g = 1.1 if tag < 15 else 1.6
        track = np.tanh(track * g) / np.tanh(g)
        track *= (0.93 if tag < 15 else 0.76) / max(np.abs(track).max(), 1e-6)
    wavp = os.path.join(ROOT, "work", f"voice_t{tag}{variant}.wav")
    w = wave.open(wavp, "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((track * 32767).astype(np.int16).tobytes()); w.close()
    print(f"Timeline {ep['total']:.1f}s, Audio: {wavp}")
    if do_render:
        out = render.out_path(tag, variant, "")
        render.render(tag, variant, out, audio=wavp, ov_path=os.path.join(d, f"timing{suf}.json"))


if __name__ == "__main__":
    main(int(sys.argv[1]), sys.argv[2] if len(sys.argv) > 2 else "A", "--no-render" not in sys.argv)
