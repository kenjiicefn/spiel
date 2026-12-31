# -*- coding: utf-8 -*-
"""Schnitte und Wortzeiten an die echten Sprechpausen anpassen (ElevenLabs-Zeitstempel liegen bis 0,25 s daneben).
python3 src/cutfix.py <tag>   Liest elevenlabs/<sprecher>-raw.json + lines.json, schreibt align-A.json und <sprecher>-words.json neu.
lines.json darf "_drop": {"max": {"6": "Alles"}} enthalten: Zeile 6 endet vor dem Wort "Alles" (kostenlos kuerzen)."""
import json, os, re, subprocess, sys
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TH = -52.0


def silences(path, mn=0.06):
    x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "1", "-ar", "44100", "-"], capture_output=True).stdout, np.float32)
    h = 221; n = len(x) // h; q = 20 * np.log10(np.sqrt((x[:n * h].reshape(n, h) ** 2).mean(1)) + 1e-7) < TH; out, s = [], None; k = h / 44100
    for i, v in enumerate(list(q) + [False]):
        if v and s is None: s = i
        if not v and s is not None:
            if (i - s) * k >= mn: out.append((s * k, i * k))
            s = None
    return out, len(x) / 44100


def main(tag):
    d = f"{ROOT}/tag-{tag:02d}"; J = json.load(open(f"{d}/elevenlabs/lines.json", encoding="utf-8")); drop = J.pop("_drop", {}); al = {}
    for spk, lines in J.items():
        a = json.load(open(f"{d}/elevenlabs/{spk}-raw.json"))["alignment"]; s = "".join(a["characters"]); st, en = a["character_start_times_seconds"], a["character_end_times_seconds"]
        sil, dur = silences(f"{d}/audio/{spk}.mp3"); W, pos = [], 0
        for ln in lines:
            b = s.index(ln, pos); pos = b + len(ln); bl = re.sub(r"\[[^\]]*\]", lambda m: " " * len(m.group(0)), ln)
            W.append([[m.group(0), st[b + m.start()], en[b + m.end() - 1]] for m in re.finditer(r"\S+", bl)])
        # Zeilengrenzen: laengste Pause im Fenster um die gemeldete Grenze
        lo = sil[0][1] if sil and sil[0][0] < .02 else 0.0; hi = sil[-1][0] if sil and sil[-1][1] > dur - .05 else dur; cuts = []
        for i in range(len(W) - 1):
            c = (W[i][-1][2] + W[i + 1][0][1]) / 2; w = [p for p in sil if p[1] > c - .5 and p[0] < c + .25 and (not cuts or p[0] > cuts[-1][1])]
            cuts.append(max(w, key=lambda p: (p[1] - p[0]) - .25 * abs((p[0] + p[1]) / 2 - c)))
        E = [lo] + [c[1] for c in cuts]; F = [c[0] for c in cuts] + [hi]; rng, words = [], []
        for i, ws in enumerate(W):
            A, B = [ws[0][1]], [E[i]]                             # Anker: gemeldete Zeit -> echte Zeit
            inner = [p for p in sil if p[0] > E[i] + .05 and p[1] < F[i] - .05]; f = lambda t: E[i] + (t - ws[0][1]) * (F[i] - E[i]) / (ws[-1][2] - ws[0][1])
            for k in range(len(ws) - 1):
                if re.search(r"[.,:?!]$", ws[k][0]):
                    c = f((ws[k][2] + ws[k + 1][1]) / 2); z = [p for p in inner if abs((p[0] + p[1]) / 2 - c) < .32 and p[0] > B[-1]]
                    if z:
                        p = max(z, key=lambda p: (p[1] - p[0]) - .3 * abs((p[0] + p[1]) / 2 - c)); A += [ws[k][2], max(ws[k + 1][1], ws[k][2] + .001)]; B += [p[0], p[1]]
            A.append(ws[-1][2]); B.append(F[i]); g = lambda t: round(float(np.interp(t, A, B)), 3); nw = [[w, g(x), g(y)] for w, x, y in ws]; e = F[i]
            cut = drop.get(spk, {}).get(str(i))
            if cut:
                k = next(j for j, w in enumerate(nw) if w[0] == cut); nw = nw[:k]; e = nw[-1][2]
            rng.append([round(E[i], 3), round(e, 3)]); words += nw
            print(f"{spk:8s}{i:3d} {E[i]:6.2f}-{e:6.2f}  Pause danach {(E[i + 1] - F[i]) * 1000 if i + 1 < len(W) else 0:4.0f} ms  " + " ".join(f"{w}@{x - E[i]:.2f}" for w, x, _ in nw)[:150])
        al[spk] = rng; json.dump(words, open(f"{d}/audio/{spk}-words.json", "w"), ensure_ascii=False)
    json.dump(al, open(f"{d}/audio/align-A.json", "w"), indent=1)


if __name__ == "__main__":
    main(int(sys.argv[1]))
