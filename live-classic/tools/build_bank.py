# -*- coding: utf-8 -*-
"""Schneidet die Rohaufnahmen (ElevenLabs, ganze Satzbank in einem Stück) in einzelne Satz-Clips: public/clips/<voice>_<kategorie>_<nr>.mp3
und schreibt public/clips/lines.json.
Verfahren: 1) Sprechblöcke aus der Lautstärke (Pausen >= 0,18 s trennen), 2) jeden Block mit Whisper (sherpa-onnx) transkribieren,
3) die Blöcke der Reihe nach so auf die Zeilen verteilen, dass die erkannten Texte am besten zu den erwarteten Zeilen passen (Dynamic Programming).
Die Ergebnisse werden danach gegen den Text geprüft und mit Ähnlichkeit ausgegeben."""
import difflib, glob, json, os, re, subprocess, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.abspath(os.path.join(HERE, "..", "..", "proj", "src")))
import autoalign  # noqa: E402
import sherpa_onnx  # noqa: E402

RAW = os.path.join(HERE, "raw")
OUT = os.path.abspath(os.path.join(HERE, "..", "public", "clips"))
os.makedirs(OUT, exist_ok=True)
src = json.load(open(os.path.join(HERE, "lines.src.json"), encoding="utf-8"))
order = {**json.load(open(os.path.join(RAW, "order.json"))), **json.load(open(os.path.join(RAW, "order_mama.json")))}
voices = {"max1": "max", "max2": "max", "mama": "mama"}
d = glob.glob("/tmp/claude-0/*/*/scratchpad/m/sherpa-onnx-whisper-small/")[0]
rec = sherpa_onnx.OfflineRecognizer.from_whisper(encoder=d + "small-encoder.int8.onnx", decoder=d + "small-decoder.int8.onnx",
                                                  tokens=d + "small-tokens.txt", language="de", task="transcribe", num_threads=4)
SR = autoalign.SR
UNITS = {"0": "null", "1": "ein", "2": "zwei", "3": "drei", "4": "vier", "5": "fünf", "6": "sechs", "7": "sieben", "8": "acht", "9": "neun"}


def norm(t):
    t = t.lower().replace("ß", "ss")
    t = re.sub(r"\[[^\]]*\]", "", t)
    t = re.sub(r"\d", lambda m: " " + UNITS[m.group(0)] + " ", t)       # grobe Ziffern -> Zahlwort
    return re.sub(r"\s+", " ", re.sub(r"[^a-zäöü ]", "", t)).strip()


def sim(a, b):
    return difflib.SequenceMatcher(None, norm(a), norm(b)).ratio()


def transcribe(x, a, b):
    seg = x[int(max(0, a - 0.05) * SR):int((b + 0.1) * SR)]
    s = rec.create_stream(); s.accept_waveform(SR, seg); rec.decode_stream(s)
    return s.result.text


bank, report = {}, []
for raw, voice in voices.items():
    mp3 = os.path.join(RAW, raw + ".mp3")
    x = autoalign.load(mp3)
    ch = autoalign.blocks(x, thr_db=-33.0, gap=0.18)
    texts = [transcribe(x, a, b) for a, b in ch]
    lines = [re.sub(r"\[[^\]]*\]", "", src[voice][c][i]).strip() for c, i in order[raw]]
    nL, nC = len(lines), len(ch)
    K = 9
    NEG = -1e9
    dp = np.full((nL + 1, nC + 1), NEG); bk = np.zeros((nL + 1, nC + 1), int); dp[0][0] = 0
    for i in range(1, nL + 1):
        for j in range(i, nC + 1):
            for k in range(max(i - 1, j - K), j):
                if dp[i - 1][k] <= NEG / 2:
                    continue
                v = dp[i - 1][k] + sim(lines[i - 1], " ".join(texts[k:j]))
                if v > dp[i][j]:
                    dp[i][j] = v; bk[i][j] = k
    cuts = [nC]; j = nC
    for i in range(nL, 0, -1):
        j = bk[i][j]; cuts.append(j)
    cuts = cuts[::-1]
    for n_, ((cat, idx), line) in enumerate(zip(order[raw], lines)):
        a, b = ch[cuts[n_]][0], ch[cuts[n_ + 1] - 1][1]
        t0, t1 = max(0, a - 0.06), b + 0.12
        fn = f"{voice}_{cat}_{idx}.mp3"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t0:.3f}", "-to", f"{t1:.3f}", "-i", mp3, "-af",
                        "afade=t=in:d=0.02,afade=t=out:st=%.3f:d=0.08" % (t1 - t0 - 0.08), "-ac", "1", "-b:a", "96k", os.path.join(OUT, fn)], check=True)
        got = " ".join(texts[cuts[n_]:cuts[n_ + 1]])
        report.append((sim(line, got), fn, line, got))
        bank.setdefault(cat, []).append({"file": fn, "text": line, "voice": voice, "dur": round(t1 - t0, 2)})
json.dump(bank, open(os.path.join(OUT, "lines.json"), "w"), ensure_ascii=False, indent=1)
bad = [r for r in report if r[0] < 0.6]
print("Clips:", sum(len(v) for v in bank.values()), "| unsicher (<0.6):", len(bad), "| Mittel:", round(sum(r[0] for r in report) / len(report), 2))
for s_, fn, line, got in sorted(report)[:20]:
    print(f"{s_:4.2f} {fn:28s} {line[:40]:40s} | {got[:40]}")
