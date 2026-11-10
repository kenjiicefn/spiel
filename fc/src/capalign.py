# -*- coding: utf-8 -*-
"""Untertitel-Woerter <-> erkannte Woerter (Whisper) und Wort-genaue Zeitanker."""
import re, difflib


def parse_cap(cap):
    words = []
    for i, seg in enumerate(cap.split("*")):
        for w in seg.split():
            words.append((w, i % 2 == 1))
    return words


def chunk_words(words):
    chunks, cur = [], []
    for (w, hl) in words:
        cur.append((w, hl))
        n = sum(len(x[0]) for x in cur)
        if len(cur) >= 3 or n > 20 or re.search(r"[.?!:]$", w):
            chunks.append(cur); cur = []
    if cur:
        if chunks and len(cur) == 1 and sum(len(x[0]) for x in chunks[-1]) < 14 and len(chunks[-1]) < 3:
            chunks[-1].extend(cur)
        else:
            chunks.append(cur)
    return chunks


def _norm(w):
    w = w.lower().replace("€", "euro").replace("ß", "ss")
    return re.sub(r"[^0-9a-zäöü]", "", w)


def align_tokens(ctoks, wtoks):
    n, m = len(ctoks), len(wtoks)
    GAP = -0.5

    def sc(c, w):
        if not c or not w:
            return -1.0
        if c == w:
            return 2.0
        r = difflib.SequenceMatcher(None, c, w).ratio()
        return 1.6 * r if r >= 0.72 else -1.0
    D = [[0.0] * (m + 1) for _ in range(n + 1)]
    P = [[0] * (m + 1) for _ in range(n + 1)]
    for i in range(1, n + 1):
        D[i][0] = D[i - 1][0] + GAP; P[i][0] = 1
    for j in range(1, m + 1):
        D[0][j] = D[0][j - 1] + GAP; P[0][j] = 2
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            opts = (D[i - 1][j - 1] + sc(ctoks[i - 1], wtoks[j - 1]), D[i - 1][j] + GAP, D[i][j - 1] + GAP)
            k = max(range(3), key=lambda x: opts[x])
            D[i][j] = opts[k]; P[i][j] = k
    res = [None] * n
    i, j = n, m
    while i > 0 or j > 0:
        k = P[i][j] if (i > 0 and j > 0) else (1 if i > 0 else 2)
        if k == 0:
            if sc(ctoks[i - 1], wtoks[j - 1]) > 0:
                res[i - 1] = j - 1
            i -= 1; j -= 1
        elif k == 1:
            i -= 1
        else:
            j -= 1
    return res


def token_times(ln):
    """(start[], end[]) je Untertitel-Wort, relativ zum Zeilenanfang."""
    if "_tt" in ln:
        return ln["_tt"]
    words = parse_cap(ln["cap"])
    n = len(words)
    if ln.get("wt"):
        wt = ln["wt"]
        idx = align_tokens([_norm(w) for w, _ in words], [_norm(x[0]) for x in wt])
        st = [wt[k][1] if k is not None else None for k in idx]
        en = [wt[k][2] if k is not None else None for k in idx]
        first, last = wt[0][1], wt[-1][2]
        known = [i for i in range(n) if st[i] is not None]
        for i in range(n):
            if st[i] is not None:
                continue
            lo = max([k for k in known if k < i], default=None)
            hi = min([k for k in known if k > i], default=None)
            t_lo = en[lo] if lo is not None else first
            t_hi = st[hi] if hi is not None else last
            a_ = lo if lo is not None else -1
            b_ = hi if hi is not None else n
            st[i] = t_lo + (t_hi - t_lo) * (i - a_) / (b_ - a_)
            en[i] = st[i]
    else:
        span = max(0.2, ln["d"] - 0.12)
        wl = [len(w) + 3 for w, _ in words]
        tot = sum(wl); acc = 0; st = []; en = []
        for w in wl:
            st.append(0.03 + span * acc / tot); acc += w; en.append(0.03 + span * acc / tot)
    ln["_tt"] = (st, en)
    return ln["_tt"]
