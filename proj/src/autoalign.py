# -*- coding: utf-8 -*-
"""Zeilengrenzen in einer ElevenLabs-Aufnahme automatisch finden (eine Aufnahme pro Stimme, Zeilen durch Leerzeilen getrennt).

  python src/autoalign.py <mp3> <textdatei> [--check]
Gibt JSON [[start,ende],...] aus (Sekunden). Verfahren: Sprechbloecke aus der Lautstaerke (Pausen >= 0,12 s trennen),
dann werden die Zeilen per Dynamic Programming so auf die Bloecke verteilt, dass die Sprechzeit je Zeile zur
gesprochenen Textlaenge passt. --check transkribiert jede Zeile mit Whisper (sherpa-onnx), falls vorhanden.
"""
import json, re, subprocess, sys
import numpy as np

SR = 16000


def load(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True).stdout
    return np.frombuffer(raw, np.float32)


def lines_of(txt):
    out = []
    for blk in re.split(r"\n\s*\n", open(txt, encoding="utf-8").read()):
        blk = re.sub(r"^#.*$", "", blk, flags=re.M).strip()
        if blk:
            out.append(re.sub(r"\[[^\]]*\]", "", blk).strip())
    return out


def blocks(x, thr_db=-33.0, gap=0.12):
    hop = int(0.01 * SR)
    n = len(x) // hop
    rms = np.sqrt((x[:n * hop].reshape(n, hop) ** 2).mean(axis=1) + 1e-12)
    sp = 20 * np.log10(rms) > thr_db
    iv, i = [], 0
    while i < n:
        if sp[i]:
            j = i
            while j < n and sp[j]:
                j += 1
            iv.append([i * 0.01, j * 0.01]); i = j
        else:
            i += 1
    ch = []
    for a, b in iv:
        if ch and a - ch[-1][1] < gap:
            ch[-1][1] = b
        else:
            ch.append([a, b])
    return [c for c in ch if c[1] - c[0] > 0.05]


def align(path, txt):
    x = load(path)
    L = lines_of(txt)
    ch = blocks(x)
    D = sum(b - a for a, b in ch)
    w = np.array([max(3, len(re.sub(r"\W", "", l))) for l in L], float)
    nL, nC = len(L), len(ch)
    cw = np.concatenate([[0.0], np.cumsum(w)]) / w.sum()
    cd = np.concatenate([[0.0], np.cumsum([b - a for a, b in ch])]) / D
    INF = 1e9
    dp = np.full((nL + 1, nC + 1), INF); bk = np.zeros((nL + 1, nC + 1), int)
    dp[0][0] = 0
    for i in range(1, nL + 1):
        for j in range(i, nC + 1):
            for k in range(i - 1, j):
                if dp[i - 1][k] >= INF:
                    continue
                c = dp[i - 1][k] + ((cw[i] - cw[i - 1]) - (cd[j] - cd[k])) ** 2
                if c < dp[i][j]:
                    dp[i][j] = c; bk[i][j] = k
    cuts = [nC]; j = nC
    for i in range(nL, 0, -1):
        j = bk[i][j]; cuts.append(j)
    cuts = cuts[::-1]
    rng = [[round(ch[cuts[i]][0], 2), round(ch[cuts[i + 1] - 1][1], 2)] for i in range(nL)]
    return rng, L


if __name__ == "__main__":
    rng, L = align(sys.argv[1], sys.argv[2])
    if "--check" in sys.argv:
        import glob, os
        import sherpa_onnx
        d = glob.glob("/tmp/claude-0/*/*/scratchpad/m/sherpa-onnx-whisper-small/")[0]
        rec = sherpa_onnx.OfflineRecognizer.from_whisper(encoder=d + "small-encoder.int8.onnx", decoder=d + "small-decoder.int8.onnx",
                                                          tokens=d + "small-tokens.txt", language="de", task="transcribe", num_threads=4)
        x = load(sys.argv[1])
        for (a, b), l in zip(rng, L):
            s = rec.create_stream(); s.accept_waveform(SR, x[int(a * SR):int(b * SR)]); rec.decode_stream(s)
            print(f"{a:7.2f}-{b:7.2f} | {l[:50]:50s} | {s.result.text[:60]}")
    else:
        print(json.dumps(rng))
