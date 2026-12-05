"""Shared timing: voice placement, hit points for shake/flash/sfx."""
INTRO_AT = 0.25       # intro voice "THIS IS THE FINAL BATTLE" starts here
M = 3.75              # main voice offset
END = M + 58.05 + 1.6  # total length
FPS = 30
START_TIME = "17:00"  # on-screen window (user's info)
END_TIME = "19:00"


def m(t):
    return t + M


# (abs_time, strength, kind)  kind: impact | whoosh | coin | stamp | boom
HITS = [
    (INTRO_AT + 0.24, 0.7, 'impact'), (INTRO_AT + 0.96, 0.7, 'impact'),
    (INTRO_AT + 1.84, 0.8, 'impact'), (INTRO_AT + 2.40, 1.0, 'boom'),
    (m(0.10), 0.3, 'whoosh'), (m(1.20), 0.5, 'whoosh'), (m(2.22), 0.8, 'stamp'),
    (m(3.54), 0.4, 'whoosh'), (m(4.80), 0.6, 'coin'), (m(6.30), 1.0, 'boom'), (m(6.96), 0.5, 'impact'),
    (m(7.58), 0.6, 'impact'),
    (m(8.42), 0.5, 'whoosh'), (m(10.38), 0.8, 'stamp'), (m(11.04), 0.4, 'pop'), (m(11.86), 0.4, 'pop'),
    (m(12.64), 0.4, 'pop'),
    (m(13.88), 0.4, 'whoosh'), (m(16.00), 0.6, 'impact'), (m(18.82), 1.0, 'boom'),
    (m(20.36), 0.3, 'whoosh'), (m(22.30), 1.0, 'boom'),
    (m(23.04), 0.4, 'whoosh'), (m(24.04), 0.7, 'stamp'), (m(24.90), 0.4, 'whoosh'), (m(26.20), 0.7, 'stamp'),
    (m(27.18), 0.4, 'whoosh'), (m(29.08), 0.6, 'impact'), (m(30.64), 0.8, 'impact'), (m(31.14), 1.0, 'boom'),
    (m(31.84), 0.3, 'whoosh'),
    (m(36.54), 0.4, 'whoosh'), (m(37.38), 1.0, 'boom'), (m(38.74), 0.9, 'stamp'), (m(40.44), 0.6, 'impact'),
    (m(41.90), 1.0, 'boom'), (m(43.00), 0.5, 'whoosh'), (m(43.86), 0.6, 'coin'), (m(45.24), 0.5, 'whoosh'),
    (m(45.90), 0.5, 'whoosh'), (m(46.74), 0.6, 'impact'), (m(48.18), 0.7, 'impact'),
    (m(51.60), 1.0, 'boom'),
    (m(52.44), 0.7, 'impact'), (m(53.34), 0.8, 'impact'), (m(54.62), 0.8, 'impact'),
    (m(56.00), 1.0, 'boom'), (m(56.56), 0.9, 'impact'), (m(57.00), 0.9, 'impact'), (m(57.32), 1.0, 'boom'),
]

# moments the music drops out / comes back (abs)
MUSIC = {
    'drop1': m(0.0),          # beat starts after intro
    'break_start': m(31.6),   # kids moment: beat out, pad + heartbeat
    'drop2': m(36.5),         # back in hard
    'whisper_start': m(48.9), # silence + riser
    'drop3': m(51.6),         # final drop
    'end': m(58.2),
}

# ---- user's song (looped 2x), 120 BPM
SONG_LEN = 32.392
BEAT_P = 0.4992
BEAT_PH = 0.035
BEATS = []      # (time, is_downbeat)
for _copy in range(2):
    _k = 0
    while True:
        _t = _copy * SONG_LEN + BEAT_PH + _k * BEAT_P
        if _t > (_copy + 1) * SONG_LEN or _t > END:
            break
        BEATS.append((_t, _k % 4 == 2))
        _k += 1
