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
_vw = json.load(open('vwords2.json'))
LINES = [
    (0.0, 1.25, 0.30),          # 0 It's over.
    (1.4, 4.1, 1.40),           # 1 Seven twenty. No token.
    (4.2, 7.65, 4.30),          # 2 Ten times the chance... and you still didn't pull it.
    (7.7, 11.45, 8.00),         # 3 Every chest. Every drop. Empty.
    (11.5, 14.45, 11.75),       # 4 And right now... you feel like a loser.
    (14.5, 17.7, 16.00),        # 5 Everybody's posting their token. Not you.
    (17.8, 19.95, 24.40),       # 6 Let it hurt. Tonight.
    (19.95, 20.95, L + 0.30),   # 7 But listen.
    (20.95, 23.3, L + 1.50),    # 8 Losers quit. You don't.
    (23.85, 25.95, L + 4.20),   # 9 Tomorrow... a new chapter starts.
    (26.1, 30.2, L + 7.60),     # 10 Chapter 8. New map. New tournaments. New chances.
    (30.2, 34.62, L + 12.10),   # 11 Nobody remembers who pulled a token. They remember who kept grinding.
    (34.62, 36.98, DROP2 + 0.15),  # 12 The token is gone. You're not.
    (36.98, 39.78, L + 24.00),  # 13 So get up. Drop in. And win.
    (39.8, 41.2, 2 * L - 0.45), # 14 See you on the island.
]
VOICE_FILE = 'voice2.mp3'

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
    (0.70, 0.8, 'boom'), (2.0, 0.8, 'boom'), (3.28, 0.6, 'impact'), (3.6, 0.9, 'stamp'), (4.3, 0.5, 'whoosh'),
    (7.06, 0.8, 'crumble'), (8.0, 0.5, 'whoosh'), (8.46, 0.6, 'impact'), (9.90, 0.6, 'impact'),
    (10.94, 0.9, 'stamp'), (11.75, 0.4, 'whoosh'), (13.93, 1.0, 'shatter'),
    (16.14, 0.5, 'pop'), (16.9, 0.5, 'pop'), (17.6, 0.5, 'pop'), (18.3, 0.7, 'impact'), (19.2, 0.4, 'whoosh'),
    (DROP1, 1.0, 'drop'),
    (L + 0.43, 0.3, 'heart'), (L + 1.67, 0.8, 'impact'), (L + 2.23, 0.9, 'impact'), (L + 3.03, 0.6, 'impact'),
    (L + 3.27, 1.0, 'boom'), (L + 4.41, 0.4, 'whoosh'), (L + 5.15, 0.9, 'boom'),
    (L + 7.6, 0.5, 'whoosh'), (L + 7.98, 0.9, 'boom'), (L + 8.62, 0.6, 'impact'), (L + 9.74, 0.8, 'impact'),
    (L + 10.86, 0.8, 'impact'), (L + 12.1, 0.8, 'whoosh'), (L + 16.7, 0.8, 'impact'),
    (DROP2 - 1.777, 0.7, 'tick'), (DROP2 - 1.185, 0.8, 'tick'), (DROP2 - 0.5925, 0.9, 'tick'),
    (DROP2, 1.0, 'drop'),
    (L + 24.38, 0.9, 'boom'), (L + 25.1, 0.9, 'boom'), (L + 26.22, 1.0, 'boom'),
    (2 * L - 0.45, 0.5, 'whoosh'),
]
