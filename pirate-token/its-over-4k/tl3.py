"""Timing for 'It's over' 4K: song looped twice, narrator lines placed in the song."""
import json

L = 29.1265          # song length
END = 2 * L + 2.6    # tail for end card
FPS = 30
W, H = 1080, 1920    # logical canvas (rendered at 2x = 2160x3840)

BEAT_P = 0.5925
BEAT_PH = 0.26
BEATS = []
for _c in range(2):
    k = 0
    while True:
        t = _c * L + BEAT_PH + k * BEAT_P
        if t >= (_c + 1) * L - 0.05:
            break
        BEATS.append(t)
        k += 1
DROP1 = BEAT_PH + 35 * BEAT_P          # ~21.0
DROP2 = L + DROP1                       # ~50.12

# voice lines: (src_start, src_end, place_at)
_vw = json.load(open('vwords.json'))
LINES = [
    (0.0, 1.16, 0.35),     # It's over.
    (1.36, 2.62, 2.30),    # No token.
    (2.72, 6.12, 3.90),    # Ten times the chance... and still nothing.
    (6.24, 9.92, 8.10),    # Every chest. Every drop. Empty.
    (10.0, 13.1, 12.40),   # So you lie there... staring at the ceiling.
    (13.2, 14.24, L + 0.45),   # But listen.
    (14.3, 15.36, L + 1.95),   # Tomorrow...
    (15.45, 16.8, L + 3.55),   # it's a new map.
    (16.86, 20.42, L + 7.90),  # Chapter 8. New tournaments. New chances.
    (20.46, 23.28, DROP2 + 0.22),  # The token is gone. You're not.
    (23.45, 24.68, 2 * L - 0.45),  # See you on the island.
]

# caption words in global time
VWORDS = []   # (text, t0, t1, line_idx)
for li, (a, b, at) in enumerate(LINES):
    for w, s, e in _vw:
        if a <= s < b:
            VWORDS.append((w, at + s - a, at + e - a, li))

# song lyrics (from STT), per loop
_LYR = [("You", 1.16, 1.24), ("know,", 1.4, 2.08), ("you", 2.78, 2.96), ("know", 3.08, 3.56), ("where", 3.7, 4.66),
        ("you", 4.78, 4.92), ("are", 5.08, 6.58), ("with.", 6.68, 7.22),
        ("You", 7.98, 8.22), ("know", 8.3, 8.78), ("where", 8.94, 9.88), ("you", 10.12, 10.28), ("are", 10.38, 12.02),
        ("with.", 12.1, 12.54),
        ("Floor", 13.34, 13.94), ("collapsing,", 14.08, 15.5), ("falling.", 15.72, 18.18),
        ("Bouncing", 18.76, 19.6), ("back", 19.72, 20.34), ("and", 20.46, 20.86), ("wanting.", 21.0, 23.36),
        ("I", 24.18, 24.28), ("am", 24.46, 24.9), ("not", 25.02, 26.32), ("broken.", 26.4, 28.68)]
LYR_LINES = [(0, 8), (8, 14), (14, 17), (17, 21), (21, 25)]
LYRICS = []   # (text, t0, t1, line_id)
for c in range(2):
    for li, (i0, i1) in enumerate(LYR_LINES):
        for w, s, e in _LYR[i0:i1]:
            LYRICS.append((w, c * L + s, c * L + e, c * 10 + li))

# hits: (time, strength, kind)
HITS = [
    (0.85, 0.8, 'boom'), (2.62, 0.6, 'impact'), (2.95, 0.9, 'stamp'), (3.9, 0.5, 'whoosh'),
    (6.38, 0.8, 'crumble'), (7.96, 0.5, 'whoosh'), (8.58, 0.6, 'impact'), (9.94, 0.6, 'impact'),
    (10.98, 0.9, 'stamp'), (12.4, 0.4, 'whoosh'), (15.72, 1.0, 'shatter'), (18.76, 0.4, 'whoosh'),
    (DROP1, 1.0, 'drop'), (24.18, 0.6, 'impact'), (24.46, 0.6, 'impact'), (25.02, 0.7, 'impact'),
    (26.4, 1.0, 'shatter'),
    (L + 0.45, 0.3, 'heart'), (L + 1.95, 0.4, 'whoosh'), (L + 3.55, 0.8, 'boom'),
    (L + 7.9, 0.9, 'boom'), (L + 9.3, 0.6, 'impact'), (L + 10.5, 0.6, 'impact'),
    (L + 13.34, 0.8, 'whoosh'), (L + 15.72, 0.7, 'impact'),
    (L + 18.76, 0.5, 'impact'), (DROP2 - 1.777, 0.7, 'tick'), (DROP2 - 1.185, 0.8, 'tick'), (DROP2 - 0.5925, 0.9, 'tick'),
    (DROP2, 1.0, 'drop'),
    (L + 24.18, 0.8, 'impact'), (L + 24.46, 0.8, 'impact'), (L + 25.02, 0.9, 'impact'), (L + 26.4, 1.0, 'boom'),
    (2 * L - 0.45, 0.5, 'whoosh'),
]
