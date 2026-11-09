"""Teil 2, gekuerzte Fassung (<= 150 s): baut aus den Original-Stimmen (audio/T2) neue Dateien (audio/T2c),
mit gestrichenen Zeilen und Teilstuecken. Schreibt align-T2c.json."""
import json, subprocess, os
import numpy as np
SR = 44100
SRC = os.path.join(os.path.dirname(__file__), "..", "tag-04", "audio", "T2")
DST = os.path.join(os.path.dirname(__file__), "..", "tag-04", "audio", "T2c")
os.makedirs(DST, exist_ok=True)


def load(p):
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True).stdout
    return np.frombuffer(r, np.float32)


# Reihenfolge = Reihenfolge im Video. Jede Zeile: Liste von Teilstuecken (Start, Ende) in der Original-Datei.
LINES = {
    "max": [
        [(0.00, 2.87)], [(3.31, 4.30)],                                   # t5p
        [(4.68, 14.11)], [(14.53, 17.27)], [(17.69, 18.81)],              # t5v1
        [(19.14, 22.65)],                                                 # t5f
        [(25.33, 26.62)],                                                 # t5b (Meine Millionen!)
        [(26.99, 28.46)],                                                 # t5m
        [(28.86, 29.48)], [(29.81, 32.16)],                               # t5s
        [(35.99, 41.23)], [(51.15, 56.49)], [(56.80, 61.02)], [(61.36, 64.45)],   # t5a
        [(74.22, 80.45)],                                                 # t5r (nur die Regeln)
        [(80.79, 86.76)], [(87.05, 89.17)], [(92.93, 95.78)],             # t5g
        [(96.15, 100.12)], [(100.44, 101.26)], [(101.60, 102.59)],        # t5h
        [(103.03, 111.34)], [(111.61, 113.41), (118.53, 121.31)],         # t5e
    ],
    "beamter": [
        [(0.00, 1.14)], [(1.55, 3.35)], [(6.59, 8.38)],                   # t5v1
        [(8.98, 14.92)],                                                  # t5f
        [(15.23, 21.44)], [(21.84, 26.44)], [(26.86, 27.98)],             # t5b
        [(29.87, 32.18)],                                                 # t5m
        [(36.11, 39.49)], [(39.86, 40.45)], [(40.89, 44.83)],             # t5s
    ],
    "mama": [[(0.00, 1.84)], [(2.62, 3.83)], [(6.31, 9.40)], [(9.91, 10.77)], [(11.17, 12.12)]],
    "leitstelle": [[(1.37, 4.56)]],
    "harry": [[(0.0, 6.53)]],
}
align = {}
for spk, lines in LINES.items():
    x = load(os.path.join(SRC, f"{spk}.mp3"))
    out = [np.zeros(int(0.5 * SR), np.float32)]
    t = 0.5
    rngs = []
    for parts in lines:
        start = t
        for k, (a, b) in enumerate(parts):
            seg = x[int(a * SR):int(b * SR)]
            if k > 0:
                out.append(np.zeros(int(0.22 * SR), np.float32)); t += 0.22
            out.append(seg); t += len(seg) / SR
        rngs.append([round(start, 3), round(t, 3)])
        out.append(np.zeros(int(0.7 * SR), np.float32)); t += 0.7
    y = np.concatenate(out)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-c:a", "libmp3lame", "-b:a", "192k",
                    os.path.join(DST, f"{spk}.mp3")], input=y.tobytes())
    align[spk] = rngs
json.dump(align, open(os.path.join(DST, "align-T2c.json"), "w"))
print({k: len(v) for k, v in align.items()})
