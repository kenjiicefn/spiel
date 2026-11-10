# -*- coding: utf-8 -*-
"""Ordnet die Woerter der ElevenLabs-MP3 (Whisper) den Skript-Zeilen zu und schreibt tag-0X/audio/align[-V].json.
Aufruf: python make_align.py <tag> [variante]"""
import os, sys, json, re
sys.path.insert(0, os.path.dirname(__file__))
import timeline, story, sync
from capalign import align_tokens, _norm

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))



def refine_ranges(ranges, mp3):
    """Whisper-Zeitstempel enden oft zu frueh. Hier werden Zeilengrenzen anhand der echten Lautstaerke gesetzt:
    Ende = Beginn der Stille nach der Zeile, Start = Ende der Stille vor der naechsten Zeile.
    Gibt es keine Stille (Zeilen gehen ineinander ueber), wird am leisesten Punkt geschnitten."""
    import numpy as np
    x = sync.load_audio(mp3)
    SR = sync.SR
    hop = int(0.01 * SR)
    env = np.array([np.sqrt((x[i:i + 3 * hop] ** 2).mean()) for i in range(0, len(x) - 3 * hop, hop)])
    ref = np.percentile(env, 90)
    thr = 0.05 * ref
    low = env < thr
    n = len(env)

    def runs(a, b):
        a, b = max(0, int(a * 100)), min(n, int(b * 100))
        out, i = [], a
        while i < b:
            if low[i]:
                j = i
                while j < b and low[j]:
                    j += 1
                if j - i >= 12:
                    out.append((i / 100, j / 100))
                i = j
            else:
                i += 1
        return out

    r = [list(v) for v in ranges]
    for i in range(len(r) - 1):
        e, s = r[i][1], r[i + 1][0]
        lo = max(r[i][0] + 0.25, e - 0.35)
        hi = min(r[i + 1][1] - 0.25, s + 0.35)
        rs = runs(lo, hi)
        if rs:
            a, b = max(rs, key=lambda t: t[1] - t[0])
            r[i][1] = round(a + 0.03, 3)
            r[i + 1][0] = round(max(r[i][1], b - 0.05), 3)
        else:
            seg = env[int(lo * 100):int(hi * 100) + 1]
            cut = (int(lo * 100) + int(np.argmin(seg))) / 100
            r[i][1] = r[i + 1][0] = round(cut, 3)
    # letzte Zeile: bis zur Stille laufen lassen
    t = int(r[-1][1] * 100)
    while t < n - 1 and not low[t] and t < int(r[-1][1] * 100) + 100:
        t += 1
    r[-1][1] = round(t / 100 + 0.03, 3)
    # erste Zeile: Anfang auf den Sprachbeginn ziehen
    t = int(r[0][0] * 100)
    while t > 0 and not low[t] and t > int(r[0][0] * 100) - 30:
        t -= 1
    r[0][0] = round(max(0.0, t / 100), 3)
    return r


def main(tag, variant="A"):
    d = os.path.join(ROOT, f"tag-{tag:02d}", "audio")
    suf = f"-{variant}" if tag > 1 else ""
    mp3 = os.path.join(d, "max.mp3")
    words = sync.words_for(tag, "max", mp3)
    ep = timeline.build(tag, variant)
    lines = [l for sh in ep["shots"] for l in sh["lines"]]
    if not words:
        return align_by_gaps(tag, variant, lines, mp3, d, suf)
    # Skript-Tokens (Untertitel-Wortlaut ist zahlenfreundlich, Whisper schreibt oft Ziffern)
    stoks, owner = [], []
    for li, l in enumerate(lines):
        plain = re.sub(r"\[[^\]]*\]", "", l["say"])
        for w in plain.split():
            stoks.append(_norm(w)); owner.append(li)
    wtoks = [_norm(w[0]) for w in words]
    idx = align_tokens(stoks, wtoks)
    ranges = []
    firstj, lastj = [], []
    for li in range(len(lines)):
        js = [idx[i] for i in range(len(stoks)) if owner[i] == li and idx[i] is not None]
        if not js:
            raise SystemExit(f"Zeile {li}: keine Woerter zugeordnet: {lines[li]['say']}")
        firstj.append(min(js)); lastj.append(max(js))
    # Nicht zugeordnete Woerter (z. B. Whisper schreibt "1 -1" statt "eins zu eins") der richtigen Zeile zuschlagen:
    # Zwischen zwei Zeilen wird an der groessten Pause geteilt.
    for li in range(len(lines) - 1):
        a, b = lastj[li], firstj[li + 1]
        run = list(range(a + 1, b))
        if not run:
            continue
        pts = [words[a][2]] + [x for k in run for x in (words[k][1], words[k][2])] + [words[b][1]]
        gaps = [pts[2 * m + 1 - 1 + 0] for m in range(0)]   # (nicht benutzt)
        seq_end = [words[a][2]] + [words[k][2] for k in run]
        seq_start = [words[k][1] for k in run] + [words[b][1]]
        gp = [seq_start[m] - seq_end[m] for m in range(len(seq_end))]
        g = max(range(len(gp)), key=lambda m: gp[m])
        # Woerter run[:g] gehoeren zur Zeile li, run[g:] zur Zeile li+1
        if g > 0:
            lastj[li] = run[g - 1]
        if g < len(run):
            firstj[li + 1] = run[g]
    if lastj[-1] < len(words) - 1:
        lastj[-1] = len(words) - 1
    for li in range(len(lines)):
        ranges.append([round(words[firstj[li]][1], 3), round(words[lastj[li]][2], 3)])
    ranges = refine_ranges(ranges, mp3)
    out = os.path.join(d, f"align{suf}.json")
    json.dump({"max": ranges}, open(out, "w"), indent=1)
    for l, (a, b) in zip(lines, ranges):
        print(f"{a:6.2f}-{b:6.2f}  {l['say'][:70]}")
    print("->", out, f"({len(lines)} Zeilen, {len(words)} Woerter)")


def align_by_gaps(tag, variant, lines, mp3, d, suf):
    """Ohne Whisper: Zeilengrenzen = Sprechpausen, per DP so gewaehlt, dass die Zeilendauern zur Zeichenzahl passen."""
    import numpy as np
    x = sync.load_audio(mp3)
    SR = sync.SR
    hop = int(0.01 * SR)
    env = np.array([np.sqrt((x[i:i + 3 * hop] ** 2).mean()) for i in range(0, len(x) - 3 * hop, hop)])
    low = env < 0.05 * np.percentile(env, 90)
    gaps, i = [], 0
    while i < len(low):
        if low[i]:
            j = i
            while j < len(low) and low[j]:
                j += 1
            if j - i >= 10 and i > 30 and j < len(low) - 5:
                gaps.append((i / 100, j / 100))
            i = j
        else:
            i += 1
    nz = np.where(~low)[0]
    t_start, t_end = nz[0] / 100, nz[-1] / 100 + 0.1
    chars = [max(4, len(re.sub(r"\[[^\]]*\]", "", l["say"]).strip())) for l in lines]
    N, G = len(lines), len(gaps)
    r = (t_end - t_start) / sum(chars)
    INF = 1e18
    # D[i][j]: Zeilen 0..i fertig, Zeile i endet an Pause j
    D = [[INF] * G for _ in range(N)]
    B = [[-1] * G for _ in range(N)]

    def cost(a, b, n):
        dur = b - a
        e = r * n
        return (dur - e) ** 2 / (e + 0.5)
    for j in range(G):
        D[0][j] = cost(t_start, gaps[j][0], chars[0])
    for i in range(1, N - 1):
        for j in range(G):
            for k in range(j):
                if D[i - 1][k] < INF:
                    c = D[i - 1][k] + cost(gaps[k][1], gaps[j][0], chars[i])
                    if c < D[i][j]:
                        D[i][j], B[i][j] = c, k
    best, bj = INF, -1
    for k in range(G):
        if N == 1:
            break
        if D[N - 2][k] < INF:
            c = D[N - 2][k] + cost(gaps[k][1], t_end, chars[N - 1])
            if c < best:
                best, bj = c, k
    cuts = [bj]
    for i in range(N - 2, 0, -1):
        cuts.append(B[i][cuts[-1]])
    cuts = cuts[::-1]
    ranges, s_ = [], t_start
    for i in range(N):
        if i < N - 1:
            e_ = round(gaps[cuts[i]][0] + 0.03, 3)
            ranges.append([round(s_, 3), e_])
            s_ = round(gaps[cuts[i]][1] - 0.05, 3)
        else:
            ranges.append([round(s_, 3), round(t_end, 3)])
    out = os.path.join(d, f"align{suf}.json")
    json.dump({"max": ranges}, open(out, "w"), indent=1)
    for l, (a, b) in zip(lines, ranges):
        print(f"{a:6.2f}-{b:6.2f} ({b - a:4.1f}s)  {l['say'][:70]}")
    print("->", out, f"({N} Zeilen, ohne Whisper)")


if __name__ == "__main__":
    main(int(sys.argv[1]), sys.argv[2] if len(sys.argv) > 2 else "A")
