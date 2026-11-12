# -*- coding: utf-8 -*-
"""Genauere Zeilengrenzen: Sprechbloecke (Lautstaerke) werden mit Whisper (sherpa-onnx) erkannt und per Dynamic Programming
den Zeilen zugeordnet (Aehnlichkeit Text <-> erkannter Text). Aufruf: python src/autoalign_tx.py <mp3> <textdatei> -> JSON [[start,ende],...]
Whisper-Modell: Umgebungsvariable WHISPER_DIR (Ordner mit small-encoder.int8.onnx ...)."""
import difflib, json, os, re, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import autoalign

UNITS = {"0": "null", "1": "ein", "2": "zwei", "3": "drei", "4": "vier", "5": "fünf", "6": "sechs", "7": "sieben", "8": "acht", "9": "neun"}


def norm(t):
    t = t.lower().replace("ß", "ss"); t = re.sub(r"\[[^\]]*\]", "", t)
    t = re.sub(r"\d", lambda m: " " + UNITS[m.group(0)] + " ", t)
    t = re.sub(r"[^a-zäöü ]", "", t)
    return re.sub(r"\s+", " ", t).strip()


def sim(a, b):
    a, b = norm(a), norm(b)
    return difflib.SequenceMatcher(None, a, b).ratio() if (a or b) else 0.0


def align_tx(mp3, txt, gap=0.18):
    import sherpa_onnx
    d = os.environ["WHISPER_DIR"].rstrip("/") + "/"
    rec = sherpa_onnx.OfflineRecognizer.from_whisper(encoder=d + "small-encoder.int8.onnx", decoder=d + "small-decoder.int8.onnx",
                                                      tokens=d + "small-tokens.txt", language="de", task="transcribe", num_threads=4)
    x = autoalign.load(mp3); SR = autoalign.SR
    ch = autoalign.blocks(x, thr_db=-33.0, gap=gap)
    texts = []
    for a, b in ch:
        s = rec.create_stream(); s.accept_waveform(SR, x[int(max(0, a - 0.05) * SR):int((b + 0.1) * SR)]); rec.decode_stream(s)
        texts.append(s.result.text)
    L = autoalign.lines_of(txt)
    nL, nC, K, NEG = len(L), len(ch), 9, -1e9
    dp = np.full((nL + 1, nC + 1), NEG); bk = np.zeros((nL + 1, nC + 1), int); dp[0][0] = 0
    for i in range(1, nL + 1):
        for j in range(i, nC + 1):
            for k in range(max(i - 1, j - K), j):
                if dp[i - 1][k] <= NEG / 2: continue
                v = dp[i - 1][k] + sim(L[i - 1], " ".join(texts[k:j]))
                if v > dp[i][j]: dp[i][j] = v; bk[i][j] = k
    cuts = [nC]; j = nC
    for i in range(nL, 0, -1): j = bk[i][j]; cuts.append(j)
    cuts = cuts[::-1]
    rng = [[round(ch[cuts[i]][0], 2), round(ch[cuts[i + 1] - 1][1], 2)] for i in range(nL)]
    got = [" ".join(texts[cuts[i]:cuts[i + 1]]) for i in range(nL)]
    return rng, L, got


if __name__ == "__main__":
    rng, L, got = align_tx(sys.argv[1], sys.argv[2])
    for (a, b), l, g in zip(rng, L, got):
        print(f"{a:7.2f}-{b:7.2f} {sim(l, g):4.2f} | {l[:46]:46s} | {g[:50]}", file=sys.stderr)
    print(json.dumps(rng))
