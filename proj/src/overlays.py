# -*- coding: utf-8 -*-
"""Einblendungen (Karten, Chat, Umfrage, A/B-Card ...)."""
import math
from PIL import Image, ImageChops
from gfx import *

_c = {}


def cached(key, fn):
    if key not in _c:
        _c[key] = fn()
    return _c[key]


def ease_back(p):
    p = max(0.0, min(1.0, p))
    c1, c3 = 1.70158, 2.70158
    return 1 + c3 * (p - 1) ** 3 + c1 * (p - 1) ** 2


def wrap_lines(txt, maxc):
    words, out, cur = txt.split(), [], ""
    for w in words:
        if len(cur) + len(w) + 1 > maxc and cur:
            out.append(cur); cur = w
        else:
            cur = (cur + " " + w).strip()
    if cur:
        out.append(cur)
    return out


# ------------------------------------------------------------ einzelne Karten (statisch)
def card_note(o):
    def mk():
        c = Cv(620, 520)
        c.rect(30, 40, 590, 490, (255, 232, 120, 255), r=10, ow=9)
        c.rect(230, 10, 390, 62, (255, 255, 255, 170), r=4)        # Tesafilm
        for i, ln in enumerate(o["text"]):
            last = ln.startswith("–")
            c.text((310, 120 + i * 68), ln, 46 if not last else 52, (200, 40, 90, 255) if last else (50, 30, 30, 255),
                   f="bold" if not last else "blk")
        return c.out().rotate(5, resample=Image.BICUBIC, expand=True)
    return cached(("note", id(o)), mk)


def card_math(o, n):
    rows = o["rows"]
    colmap = {"w": WHITE, "g": GREEN, "r": RED}

    def mk():
        c = Cv(900, 120 * len(rows) + 90)
        c.rect(10, 10, 890, 120 * len(rows) + 80, (20, 14, 52, 245), r=36, ow=10, oc=GOLD)
        for i, (txt, col) in enumerate(rows[:n]):
            sz = 74 if len(txt) < 14 else 58
            c.text((450, 75 + i * 120), txt, sz, colmap[col], ow=6)
        return c.out()
    return cached(("math", id(o), n), mk)


def card_tab(o, n):
    """Preisliste: Zeilen (Label links 44 px, Wert rechts 58 px, Farbe), n Zeilen sichtbar; letzte Zeile = Summe."""
    rows = o["rows"]
    colmap = {"w": WHITE, "g": GREEN, "r": RED, "y": GOLD}

    def mk():
        h = 92 * n + 60
        c = Cv(900, h)
        c.rect(10, 10, 890, h - 10, (20, 14, 52, 245), r=36, ow=10, oc=GOLD)
        for i, (lab, val, col) in enumerate(rows[:n]):
            y = 62 + 46 + i * 92 - 20
            c.text((50, y + 20), lab, 44, WHITE, anchor="lm", ow=5)
            c.text((850, y + 20), val, 58, colmap[col], anchor="rm", ow=6)
        return c.out()
    return cached(("tab", id(o), n), mk)


def card_chat(o, n):
    def mk():
        c = Cv(900, 800)
        c.rect(10, 10, 890, 790, (240, 245, 250, 255), r=44, ow=10)
        c.rect(10, 10, 890, 130, (61, 220, 132, 255), r=44, ow=10)
        c.rect(14, 80, 886, 130, (61, 220, 132, 255))
        c.text((450, 70), o["title"].upper(), 50, (10, 60, 40, 255))
        y = 170
        for i, (who, txt) in enumerate(o["msgs"][:n]):
            lines = wrap_lines(txt, 26)
            h = 38 + 52 * len(lines)
            me = who == "me"
            x0, x1 = (230, 870) if me else (30, 700)
            c.rect(x0, y, x1, y + h, (150, 240, 190, 255) if me else (255, 255, 255, 255), r=28, ow=7)
            for j, ln in enumerate(lines):
                c.text((x0 + 26, y + 40 + j * 52), ln, 38, OUT, anchor="lm", f="bold")
            y += h + 24
        return c.out()
    return cached(("chat", id(o), n), mk)


def card_poll(o, pa, pb, win):
    def mk():
        c = Cv(960, 640)
        c.rect(10, 10, 950, 630, (20, 14, 52, 248), r=40, ow=10, oc=GOLD)
        c.text((480, 84), "LETZTE FOLGE", 62, GOLD, ow=6)
        c.text((480, 154), "HABT IHR ENTSCHIEDEN", 42, WHITE, ow=4)
        for i, (key, pct) in enumerate((("a", pa), ("b", pb))):
            y = 230 + i * 150
            lab, real = o[key]
            col = GREEN if key == "a" else RED
            isw = win and o["winner"] == key
            c.rect(40, y, 920, y + 120, (45, 36, 92, 255), r=26, ow=8, oc=GOLD if isw else OUT)
            w = max(0, int(880 * pct / 100))
            if w > 30:
                c.rect(44, y + 4, 44 + w - 8, y + 116, col + (255,), r=22)
            c.ell(100, y + 60, 36, 36, WHITE, ow=7); c.text((100, y + 62), key.upper(), 40, OUT)
            c.text((160, y + 62), lab, 40, WHITE, anchor="lm", ow=5)
            c.text((900, y + 62), f"{int(round(pct))} %", 46, WHITE, anchor="rm", ow=5)
        c.text((250, 545), o["votes"], 30, (180, 170, 220, 255), f="bold")
        if win:
            c.rect(640, 508, 940, 572, GOLD + (255,), r=14, ow=7)
            c.text((790, 541), "GEWONNEN!", 38, OUT)
        return c.out()
    return cached(("poll", id(o), int(pa), int(pb), win), mk)


def card_choice(o, which):
    def mk():
        if which == "q":
            c = Cv(960, 230)
            lines = wrap_lines(o["q"], o.get("qw", 22))
            for i, ln in enumerate(lines):
                c.text((480, 115 + (i - (len(lines) - 1) / 2) * 90), ln, 70, WHITE, ow=8)
            return c.out()
        title, chips = o[which]
        col = GREEN if which == "a" else RED
        coldark = (30, 140, 80) if which == "a" else (170, 30, 50)
        c = Cv(960, 430)
        c.rect(12, 12, 948, 418, col + (255,), r=48, ow=10)
        c.rect(20, 20, 940, 160, tuple(min(255, v + 30) for v in col) + (255,), r=40)
        c.ell(110, 92, 62, 62, WHITE, ow=8); c.text((110, 96), which.upper(), 76, coldark)
        c.text((200, 92), title, 52 if len(title) < 22 else 44, WHITE, anchor="lm", ow=6)
        x, y = 50, 220
        for ch in chips:
            tw = len(ch) * 24 + 56
            if x + tw > 920:
                x, y = 50, y + 90
            c.rect(x, y, x + tw, y + 74, (20, 14, 52, 255), r=37, ow=6)
            c.text((x + tw / 2, y + 38), ch, 36, WHITE, f="blk")
            x += tw + 18
        return c.out()
    return cached(("choice", id(o), which), mk)


def card_watch(o):
    def mk():
        c = Cv(420, 480)
        c.rect(10, 10, 410, 470, (20, 14, 52, 245), r=40, ow=9, oc=GOLD)
        c.text((210, 64), "IDEE A", 44, GREEN, ow=5)
        c.line([(210, 110), (210, 170)], 8, GOLD)
        c.ell(210, 270, 100, 100, GOLD, ow=10); c.ell(210, 270, 80, 80, (255, 250, 230, 255), ow=6)
        for k in range(12):
            a = k * math.pi / 6
            c.line([(210 + 66 * math.sin(a), 270 - 66 * math.cos(a)), (210 + 74 * math.sin(a), 270 - 74 * math.cos(a))], 5, OUT)
        c.line([(210, 270), (210, 218)], 8, OUT); c.line([(210, 270), (246, 282)], 8, OUT)
        c.text((210, 410), "OPAS UHR", 46, WHITE, ow=5)
        return c.out()
    return cached(("watch",), mk)


def card_course(o):
    def mk():
        c = Cv(460, 480)
        c.rect(10, 10, 450, 470, (20, 14, 52, 245), r=40, ow=9, oc=GOLD)
        c.text((230, 64), "IDEE B", 44, RED, ow=5)
        c.rect(60, 110, 400, 290, (40, 40, 80, 255), r=14, ow=8)
        c.rect(72, 122, 388, 278, (255, 214, 90, 255), r=6)
        c.text((230, 160), "IN 7 TAGEN", 36, OUT); c.text((230, 205), "ZUM MILLIONÄR", 34, OUT)
        c.text((230, 252), "$$$", 38, (180, 40, 40, 255))
        c.rect(30, 290, 430, 312, (70, 70, 110, 255), r=8, ow=6)
        c.rect(300, 350, 440, 430, RED + (255,), r=20, ow=7); c.text((370, 392), "49 €", 50, WHITE)
        c.text((150, 392), "KURS", 46, WHITE, ow=5)
        return c.out()
    return cached(("course",), mk)


def card_video(o):
    def mk():
        c = Cv(760, 640)
        c.rect(10, 10, 750, 630, (30, 22, 70, 255), r=36, ow=10, oc=GOLD)
        c.rect(40, 70, 720, 470, (120, 90, 210, 255), r=20, ow=8)
        c.ell(380, 330, 112, 125, SKIN, ow=9)
        c.pie((262, 190, 498, 330), 180, 360, (30, 24, 40, 255), ow=8)
        c.rect(290, 300, 470, 350, (20, 20, 20, 255), r=22, ow=6)
        c.line([(320, 410), (440, 410)], 9, OUT)
        c.rect(250, 440, 510, 470, (30, 30, 60, 255))
        c.poly([(260, 470), (500, 470), (540, 560), (220, 560)], (40, 40, 80, 255), ow=8)
        c.poly([(350, 470), (380, 530), (410, 470)], WHITE, ow=5)
        c.rect(60, 30, 330, 66, (255, 80, 80, 255), r=10)
        c.text((195, 49), "● LIVE-CALL", 26, WHITE)
        c.rect(40, 476, 720, 560, (20, 14, 52, 255), r=10)
        c.text((380, 505), "MARVIN MILLIONÄR", 30, GOLD)
        c.text((380, 538), o["text"] + ": " + o["sub"], 24, WHITE, f="bold")
        return c.out()
    return cached(("video", id(o)), mk)


def card_stamp(o):
    def mk():
        wd = max(620, len(o["text"]) * 64 + 80)
        c = Cv(wd, 240)
        c.rect(14, 14, wd - 14, 226, (255, 255, 255, 40), r=24, ow=14, oc=(230, 40, 60, 255))
        c.text((wd / 2, 124), o["text"], min(130, int((wd - 100) / max(1, len(o["text"])) / 0.68)), (230, 40, 60, 255))
        return c.out().rotate(12, resample=Image.BICUBIC, expand=True)
    return cached(("stamp", id(o)), mk)


def card_calendar(o):
    def mk():
        c = Cv(560, 460)
        c.rect(10, 10, 550, 450, WHITE + (255,), r=36, ow=10)
        c.rect(10, 10, 550, 120, (230, 50, 70, 255), r=36, ow=10); c.rect(14, 80, 546, 120, (230, 50, 70, 255))
        c.text((280, 66), "FREITAG", 62, WHITE)
        c.text((280, 250), "4", 190, OUT)
        c.text((280, 380), "TAGE BIS ZUR MIETE", 38, (200, 40, 60, 255))
        return c.out()
    return cached(("cal",), mk)


def card_clock(o):
    def mk():
        c = Cv(760, 210)
        c.rect(10, 10, 750, 200, (10, 10, 20, 255), r=30, ow=9, oc=GOLD)
        c.text((380, 108), o["text"], min(88, int(880 / max(1, len(o["text"])))), (80, 255, 140, 255), f="blk")
        return c.out()
    return cached(("clock", id(o)), mk)


def card_koffer(o):
    def mk():
        c = Cv(340, 420)
        c.line([(120, 90), (120, 40), (220, 40), (220, 90)], 20, OUT)
        c.rect(20, 80, 320, 400, (214, 62, 72, 255), r=34, ow=10)
        c.rect(60, 80, 90, 400, (150, 30, 50, 255)); c.rect(250, 80, 280, 400, (150, 30, 50, 255))
        c.rect(120, 200, 220, 240, GOLD + (255,), r=10, ow=7)
        c.ell(60, 440 - 52, 14, 14, OUT); c.ell(280, 388, 14, 14, OUT)
        c.rect(130, 130, 210, 170, (255, 255, 255, 255), r=6, ow=5); c.text((170, 150), "MAX", 26, OUT)
        return c.out()
    return cached(("koffer",), mk)


def card_sticker(o):
    def mk():
        col = {"g": GREEN, "r": RED, "y": GOLD}[o.get("col", "g")]
        c = Cv(900, 170)
        c.rect(10, 10, 890, 160, (20, 14, 52, 250), r=48, ow=9, oc=col)
        c.text((60, 88), o["label"], 44, WHITE, anchor="lm", ow=5)
        c.text((850, 88), o["val"], 78, col, anchor="rm", ow=6)
        return c.out()
    return cached(("stk", id(o)), mk)


def card_key(o):
    def mk():
        c = Cv(360, 420)
        c.ell(180, 90, 70, 70, None, ow=12, oc=(190, 190, 205, 255)); c.ell(180, 90, 70, 70, None, ow=3)
        for i, (dx, col) in enumerate(((-60, GOLD), (0, (220, 220, 235)), (60, GOLD))):
            x = 180 + dx
            c.line([(x, 150), (x, 300)], 34, OUT)
            c.line([(x, 150), (x, 300)], 20, col + (255,) if len(col) == 3 else col)
            c.rect(x - 10, 300, x + 30, 330, col + (255,), ow=5)
        c.rect(110, 330, 250, 400, (255, 255, 255, 255), r=10, ow=6)
        c.text((180, 366), "NEU", 40, (200, 40, 90, 255))
        return c.out().rotate(-12, resample=Image.BICUBIC, expand=True)
    return cached(("key",), mk)


def card_goal(o, blink):
    """Follower-Ziel: Fortschrittsbalken bis zur Live-Freischaltung."""
    cur, goal = o["cur"], o["goal"]
    def mk():
        c = Cv(940, 520)
        edge = GOLD if blink else (255, 255, 255)
        c.rect(10, 10, 930, 510, (20, 14, 52, 250), r=46, ow=11, oc=edge)
        c.text((470, 76), "FOLLOWER-ZIEL", 56, GOLD, ow=5)
        c.rect(50, 140, 890, 230, (45, 36, 92, 255), r=30, ow=8)
        prog = max(0.02, min(1.0, cur / goal))
        c.rect(58, 148, 58 + 824 * prog, 222, (110, 200, 255, 255), r=26)
        c.text((470, 185), f"{cur:,} / {goal:,}".replace(",", "."), 52, WHITE, ow=6)
        c.rect(50, 270, 890, 410, (30, 140, 80, 255) if blink else (24, 110, 66, 255), r=30, ow=8)
        done = cur >= goal
        c.text((470, 312), "LIVE-STREAM FREIGESCHALTET" if done else "BEI 4.000: LIVE-STREAM", 50, WHITE, ow=6)
        c.text((470, 370), "LIVE-GESCHENKE = SPENDEN", 40, (220, 255, 230, 255), ow=5)
        c.text((470, 455), "ZIEL ERREICHT!" if done else f"NOCH {goal - cur:,} FOLLOWER".replace(",", "."), 54, GOLD, ow=6)
        return c.out()
    return cached(("goal", id(o), blink), mk)


def card_recap(o, n):
    """BISHER-Karte: Stichpunkte erscheinen nacheinander."""
    rows = o["rows"]
    def mk():
        c = Cv(940, 140 + 135 * len(rows))
        c.rect(10, 10, 930, 130 + 135 * len(rows), (20, 14, 52, 250), r=46, ow=11, oc=GOLD)
        c.text((470, 78), "BISHER", 60, GOLD, ow=5)
        for i, txt in enumerate(rows[:n]):
            y0 = 140 + i * 135
            c.rect(40, y0, 900, y0 + 112, (45, 36, 92, 255), r=28, ow=7)
            c.text((470, y0 + 58), txt, 40 if len(txt) < 28 else 34, WHITE, ow=5)
        return c.out()
    return cached(("recap", id(o), n), mk)


def card_bill(o, n):
    """Reparaturrechnung: Zeilen (Posten, Betrag) + Summe."""
    rows = o["rows"]
    def mk():
        c = Cv(940, 190 + 90 * (len(rows) + 1))
        c.rect(10, 10, 930, 180 + 90 * (len(rows) + 1), (250, 246, 232, 255), r=40, ow=10)
        c.text((470, 78), "RECHNUNG", 62, (150, 30, 40, 255), ow=0)
        c.line([(60, 130), (880, 130)], 6, OUT, cap=False)
        for i, (lab, val) in enumerate(rows[:min(n, len(rows))]):
            y = 190 + i * 90
            c.text((70, y), lab, 44, OUT, anchor="lm", ow=0)
            c.text((870, y), val, 44, OUT, anchor="rm", ow=0)
        if n > len(rows):
            y = 190 + len(rows) * 90
            c.line([(60, y - 40), (880, y - 40)], 6, OUT, cap=False)
            c.text((70, y), "SUMME", 54, (150, 30, 40, 255), anchor="lm", ow=0)
            c.text((870, y), o["total"], 58, (150, 30, 40, 255), anchor="rm", ow=0)
        return c.out()
    return cached(("bill", id(o), n), mk)


def card_rule(o, n=2):
    def mk():
        sh3 = bool(o.get("share"))
        c = Cv(940, 830 if sh3 else 600)
        c.rect(10, 10, 930, 820 if sh3 else 590, (20, 14, 52, 250), r=46, ow=11, oc=GOLD)
        c.text((470, 78), o.get("title", "AB JETZT"), 56, GOLD, ow=5)
        if sh3 and n >= 3:
            c.rect(40, 610, 900, 810, (45, 36, 92, 255), r=30, ow=8)
            c.poly([(110, 760), (150, 700), (150, 730), (210, 730), (210, 790), (150, 790), (150, 820)], (110, 255, 160, 255), ow=6)
            c.text((270, 710), "1 SHARE", 70, WHITE, anchor="lm", ow=6)
            c.text((870, 710), "= 2 €", 70, (110, 255, 160, 255), anchor="rm", ow=6)
        # Herz
        if n >= 1:
            c.rect(40, 150, 900, 350, (45, 36, 92, 255), r=30, ow=8)
            c.ell(142, 232, 38, 38, (255, 70, 110, 255)); c.ell(194, 232, 38, 38, (255, 70, 110, 255))
            c.poly([(110, 250), (226, 250), (168, 318)], (255, 70, 110, 255))
            c.text((270, 250), "1 LIKE", 70, WHITE, anchor="lm", ow=6)
            c.text((870, 250), "= 1 €", 70, GREEN, anchor="rm", ow=6)
        if n >= 2:
            c.rect(40, 380, 900, 580, (45, 36, 92, 255), r=30, ow=8)
            c.ell(168, 455, 36, 36, (110, 200, 255, 255), ow=6); c.pie((100, 482, 236, 600), 180, 360, (110, 200, 255, 255), ow=6)
            c.text((270, 480), "1 FOLLOWER", 48, WHITE, anchor="lm", ow=5)
            c.text((870, 480), "= 5 €", 70, GOLD, anchor="rm", ow=6)
        return c.out()
    return cached(("rule", o.get("title"), n, bool(o.get("share"))), mk)


def card_rules4(o, n):
    """HOOK-/REGEL-KARTE 'SO SPIELST DU MIT': vier grosse Zeilen (Like, Follower, Share, Aufruf), n Zeilen sichtbar."""
    def mk():
        c = Cv(980, 1190)
        c.rect(10, 10, 970, 1180, (20, 14, 52, 250), r=52, ow=12, oc=GOLD)
        c.text((490, 92), "SO SPIELST DU MIT", 78, GOLD, ow=7)
        c.text((490, 164), "SPIELGELD · MAX' WEG ZUR MILLION", 36, (200, 190, 240, 255), ow=4, f="bold")
        rows = [("1 LIKE", "= 1 €", GREEN, "heart"), ("1 FOLLOWER", "= 5 €", GOLD, "person"),
                ("1 SHARE", "= 2 €", (110, 255, 160), "share"), ("1 AUFRUF", "= 2 €", CYAN, "eye")]
        for i, (lab, val, col, ic) in enumerate(rows[:n]):
            y0 = 215 + i * 215
            c.rect(40, y0, 940, y0 + 190, (45, 36, 92, 255), r=34, ow=9)
            cx, cy = 150, y0 + 95
            if ic == "heart":
                c.ell(cx - 26, cy - 14, 32, 32, (255, 70, 110, 255)); c.ell(cx + 26, cy - 14, 32, 32, (255, 70, 110, 255))
                c.poly([(cx - 56, cy + 2), (cx + 56, cy + 2), (cx, cy + 62)], (255, 70, 110, 255))
            elif ic == "person":
                c.ell(cx, cy - 22, 30, 30, (110, 200, 255, 255), ow=6); c.pie((cx - 56, cy + 12, cx + 56, cy + 116), 180, 360, (110, 200, 255, 255), ow=6)
                c.rect(cx + 40, cy - 56, cx + 50, cy - 18, WHITE + (255,)); c.rect(cx + 26, cy - 42, cx + 64, cy - 32, WHITE + (255,))
            elif ic == "share":
                c.poly([(cx - 52, cy + 44), (cx - 52, cy - 6), (cx - 6, cy - 6), (cx - 6, cy - 40), (cx + 56, cy + 8), (cx - 6, cy + 56), (cx - 6, cy + 24), (cx - 20, cy + 24)],
                       (110, 255, 160, 255), ow=7)
            else:
                c.ell(cx, cy, 62, 40, WHITE + (255,), ow=7); c.ell(cx, cy, 24, 24, (60, 120, 220, 255), ow=5); c.ell(cx, cy, 9, 9, OUT + (255,))
            c.text((235, cy + 2), lab, 76 if len(lab) < 9 else 56, WHITE, anchor="lm", ow=7)
            c.text((920, cy + 2), val, 82, col, anchor="rm", ow=8)
        if n >= 4:
            c.text((490, 1118), "ALLES SPIELGELD · 100 TAGE", 40, WHITE, ow=5)
        return c.out()
    return cached(("rules4", id(o), n), mk)


def card_weg(o, n):
    """Mitte-Erklaerung: Konto-Balken zur Million, vier Wege (liken, folgen, teilen, ansehen), A/B-Streifen. n = Anzahl erreichter Zeitpunkte."""
    def mk():
        c = Cv(960, 690)
        c.rect(10, 10, 950, 680, (20, 14, 52, 250), r=46, ow=11, oc=GOLD)
        c.text((480, 66), "WEG ZUR MILLION", 56, GOLD, ow=5)
        c.rect(50, 108, 910, 168, (45, 36, 92, 255), r=26, ow=8)
        prog = max(0.03, min(1.0, o["konto"] / 1_000_000))
        c.rect(58, 116, 58 + 844 * prog, 160, GOLD + (255,), r=18)
        c.text((480, 204), f"KONTO {o['konto']:,} € VON 1.000.000 €".replace(",", "."), 40, WHITE, ow=6)
        chips = [("LIKEN", (255, 70, 110)), ("FOLGEN", (110, 200, 255)), ("TEILEN", (110, 255, 160)), ("ANSEHEN", (255, 214, 90))]
        for i, (lab, col) in enumerate(chips):
            if n < 2 + i:
                continue
            x0 = 50 + (i % 2) * 440
            y0 = 248 + (i // 2) * 118
            c.rect(x0, y0, x0 + 420, y0 + 100, (45, 36, 92, 255), r=28, ow=8, oc=col)
            c.ell(x0 + 56, y0 + 50, 26, 26, col + (255,), ow=5)
            c.text((x0 + 100, y0 + 52), lab, 52, WHITE, anchor="lm", ow=6)
        if n >= 6:
            c.rect(50, 490, 910, 665, (30, 140, 80, 255), r=34, ow=9)
            c.ell(130, 577, 50, 50, WHITE + (255,), ow=7); c.text((130, 581), "A", 64, (30, 140, 80, 255), ow=0)
            c.ell(830, 577, 50, 50, WHITE + (255,), ow=7); c.text((830, 581), "B", 64, (170, 30, 50, 255), ow=0)
            c.text((480, 536), "IHR ENTSCHEIDET", 50, WHITE, ow=6)
            c.text((480, 604), "A ODER B IM KOMMENTAR", 36, (220, 255, 230, 255), ow=5)
        return c.out()
    return cached(("weg", id(o), n), mk)


def card_zzz(lt):
    c = Cv(360, 360)
    for i, (x, y, sz) in enumerate(((60, 300, 64), (140, 200, 88), (230, 90, 116))):
        ph = (lt * 0.8 + i * 0.33) % 1.0
        a = 255 if ph < 0.75 else int(255 * (1 - (ph - 0.75) / 0.25))
        c.text((x + 6 * math.sin(lt * 2 + i), y - 14 * ph), "Z", sz, (200, 220, 255, a), ow=7, oc=(26, 16, 51, a))
    return c.out()



def card_donate(o, n=3):
    """SPENDEN-BOX: Geld / Gegenstaende / Jobangebote (Zeilen erscheinen nacheinander)."""
    def mk():
        BLUE = (110, 200, 255)
        c = Cv(940, 900)
        c.rect(10, 10, 930, 890, (20, 14, 52, 250), r=46, ow=11, oc=GOLD)
        c.text((470, 78), o.get("title", "SPENDEN-BOX"), 60, GOLD, ow=5)
        rows = [("GELD", "Z.B. „ICH SPENDE MAX 1.000 €“", GREEN),
                ("GEGENSTÄNDE", "BESSERES SETUP FÜR MICH", BLUE),
                ("JOBANGEBOTE", "MEHR GELD PRO MONAT", GOLD)]
        if n >= 4:
            c.rect(40, 790, 900, 868, GOLD + (255,), r=26, ow=7)
            c.text((470, 830), "TOP-KOMMENTAR WIRD GESPENDET", 40, OUT)
        for i, (a, b, col) in enumerate(rows[:min(n, 3)]):
            y0 = 140 + i * 215
            c.rect(40, y0, 900, y0 + 190, (45, 36, 92, 255), r=30, ow=8)
            cx, cy = 140, y0 + 100
            if i == 0:      # Muenze
                c.ell(cx, cy, 52, 52, GOLD, ow=7)
                c.text((cx, cy + 2), "€", 64, OUT)
            elif i == 1:    # Geschenk
                c.rect(cx - 46, cy - 14, cx + 46, cy + 52, (255, 90, 120, 255), r=6, ow=7)
                c.rect(cx - 56, cy - 40, cx + 56, cy - 10, (255, 135, 160, 255), r=6, ow=7)
                c.rect(cx - 9, cy - 40, cx + 9, cy + 52, GOLD + (255,), ow=5)
                c.ell(cx - 20, cy - 56, 20, 15, GOLD + (255,), ow=6); c.ell(cx + 20, cy - 56, 20, 15, GOLD + (255,), ow=6)
            else:           # Aktenkoffer
                c.line([(cx - 24, cy - 18), (cx - 24, cy - 46), (cx + 24, cy - 46), (cx + 24, cy - 18)], 11, OUT + (255,))
                c.rect(cx - 56, cy - 22, cx + 56, cy + 46, (170, 112, 66, 255), r=12, ow=7)
                c.rect(cx - 12, cy + 2, cx + 12, cy + 22, GOLD + (255,), r=4, ow=5)
            c.text((250, y0 + 62), a, 54, col, anchor="lm", ow=6)
            c.text((250, y0 + 134), b, 34, WHITE, anchor="lm", ow=5)
        return c.out()
    return cached(("donate", o.get("title"), n), mk)


def card_btc(o, n=3):
    """Bitcoin-Spende: 1 = Kommentar, 2 = Betrag, 3 = Polizei-Warnung."""
    def mk():
        ORG = (247, 147, 26)
        H = {1: 340, 2: 620, 3: 960}[min(max(n, 1), 3)]
        c = Cv(940, H)
        c.rect(10, 10, 930, H - 10, (20, 14, 52, 250), r=46, ow=11, oc=ORG)
        c.text((470, 66), "TOP-KOMMENTAR", 44, ORG, ow=5)
        if n >= 1:      # Kommentar
            c.rect(40, 120, 900, 300, (45, 36, 92, 255), r=30, ow=8)
            c.ell(124, 210, 44, 44, (120, 120, 150, 255), ow=6)
            c.ell(124, 196, 16, 16, (200, 200, 220, 255)); c.ell(124, 238, 28, 18, (200, 200, 220, 255))
            c.text((200, 166), o["name"], 36, GOLD, anchor="lm", ow=4)
            c.text((200, 232), "ICH SPENDE MAX " + o["amount"], 40, WHITE, anchor="lm", ow=5)
        if n >= 2:      # Betrag
            c.rect(40, 330, 900, 590, (45, 36, 92, 255), r=30, ow=8)
            c.ell(160, 460, 70, 70, ORG + (255,), ow=8)
            c.text((160, 464), "B", 92, WHITE, ow=6)
            c.line([(146, 384), (146, 404)], 8, WHITE + (255,)); c.line([(174, 384), (174, 404)], 8, WHITE + (255,))
            c.line([(146, 516), (146, 536)], 8, WHITE + (255,)); c.line([(174, 516), (174, 536)], 8, WHITE + (255,))
            c.text((270, 424), o["amount"], 62, WHITE, anchor="lm", ow=6)
            c.text((270, 520), o["eur"], 64, GREEN, anchor="lm", ow=6)
        if n >= 3:      # Warnung
            c.rect(40, 620, 900, 925, (150, 20, 30, 255), r=30, ow=9, oc=RED)
            c.text((470, 680), "ACHTUNG", 60, WHITE, ow=6)
            c.text((470, 758), "WALLET WIRD VON DER", 42, WHITE, ow=5)
            c.text((470, 814), "POLIZEI BEOBACHTET", 50, GOLD, ow=6)
            c.text((470, 876), "HERKUNFT: VERBRECHEN", 34, WHITE, ow=4)
        return c.out()
    return cached(("btc", o.get("name"), o.get("eur"), n), mk)


def door_mama(shake):
    def mk():
        c = Cv(430, 1200)
        c.rect(20, 40, 410, 1190, (30, 20, 56, 255), r=10, ow=12)
        c.rect(40, 60, 390, 1190, (200, 150, 110, 255))
        c.rect(40, 60, 390, 1190, (28, 20, 48, 255))      # Tuerblatt offen = dunkler Raum
        # Silhouette
        sil = (14, 8, 30, 255)
        c.ell(215, 380, 92, 104, sil)                      # Kopf
        c.ell(215, 258, 50, 50, sil)                       # Dutt
        c.poly([(70, 1190), (100, 560), (330, 560), (360, 1190)], sil)
        c.rect(180, 470, 250, 570, sil)
        # wuetende Augen
        c.poly([(160, 372), (200, 388), (160, 398)], (255, 255, 255, 255))
        c.poly([(270, 372), (230, 388), (270, 398)], (255, 255, 255, 255))
        c.line([(150, 350), (200, 372)], 9, (14, 8, 30, 255)); c.line([(280, 350), (230, 372)], 9, (14, 8, 30, 255))
        # Kochloeffel
        c.line([(330, 820), (400, 560)], 14, (210, 160, 100, 255))
        c.ell(404, 540, 24, 38, (210, 160, 100, 255), ow=7)
        return c.out()
    return cached(("door",), mk)


# ------------------------------------------------------------ Rollen-Karte (Raster mit Icon, Name, Einzeiler)
def _paste_c(c, img, cx, cy, w, h):
    """PIL-Bild (RGBA) skaliert in den Cv einsetzen (Koordinaten in Cv-Einheiten)."""
    im = img.resize((int(w * c.S), int(h * c.S)), Image.LANCZOS)
    c.im.alpha_composite(im, (int((cx - w / 2) * c.S), int((cy - h / 2) * c.S)))


def _circle_clip(c, cx, cy, R):
    """Alles ausserhalb des Kreises (cx,cy,R) transparent machen (nach dem Zeichnen des Icons aufrufen)."""
    S = c.S
    m = Image.new("L", c.im.size, 0)
    from PIL import ImageDraw as _ID
    _ID.Draw(m).ellipse([(cx - R) * S, (cy - R) * S, (cx + R) * S, (cy + R) * S], fill=255)
    a = ImageChops.multiply(c.im.getchannel("A"), m)
    c.im.putalpha(a)


def _icon(kind, R=84):
    """Rund geschnittenes Icon (eigene Zeichenflaeche), Rueckgabe: RGBA-Bild (2R+14 Pixel)."""
    c = Cv(2 * R + 14, 2 * R + 14)
    cx = cy = R + 7
    SK, SKD = (246, 201, 165), (226, 172, 136)
    DK = (14, 8, 30, 255)
    bgc = {"max": (108, 75, 208), "mama": (150, 40, 80), "brandt": (40, 70, 130), "harry": (30, 22, 48), "leit": (30, 110, 120),
           "hakan": (140, 96, 50), "oma": (150, 90, 160), "marvin": (30, 120, 90), "dieter": (120, 80, 50), "karl": (70, 150, 90),
           "spender": (110, 70, 150)}[kind]
    c.ell(cx, cy, R, R, bgc + (255,), ow=7)
    if kind == "max":
        sp = sprite("idle", "joy", None, False, None)
        _paste_c(c, sp.crop((150, 8, 550, 408)), cx, cy + 6, 2 * R * 1.12, 2 * R * 1.12)
    elif kind == "mama":
        _paste_c(c, door_mama(0).crop((40, 150, 400, 610)), cx, cy + 6, 2 * R * 1.0, 2 * R * 1.28)
    elif kind == "brandt":
        c.rect(cx - 62, cy + 40, cx + 62, cy + R, (30, 44, 90, 255), r=10)
        c.ell(cx, cy + 6, 44, 50, SK + (255,), ow=5)
        c.rect(cx - 52, cy - 46, cx + 52, cy - 14, (22, 30, 70, 255), r=8, ow=5)
        c.rect(cx - 64, cy - 20, cx + 64, cy - 8, (14, 18, 44, 255), r=5, ow=4)
        c.ell(cx, cy - 31, 10, 10, GOLD + (255,), ow=3)
        c.line([(cx - 28, cy - 2), (cx - 10, cy - 2)], 6, DK); c.line([(cx + 10, cy - 2), (cx + 28, cy - 2)], 6, DK)
        c.rect(cx - 24, cy + 26, cx + 24, cy + 36, (60, 36, 26, 255), r=5)
        c.line([(cx - 16, cy + 46), (cx + 16, cy + 46)], 5, DK)
    elif kind == "harry":
        c.ell(cx, cy + 8, 62, 70, (46, 40, 70, 255), ow=6)
        c.ell(cx, cy + 14, 40, 46, (6, 4, 12, 255))
        c.ell(cx - 16, cy + 6, 9, 6, (255, 60, 60, 255)); c.ell(cx + 16, cy + 6, 9, 6, (255, 60, 60, 255))
        c.ell(cx + 38, cy + 46, 22, 22, (247, 147, 26, 255), ow=5); c.text((cx + 38, cy + 48), "B", 28, WHITE)
    elif kind == "leit":
        c.ell(cx, cy + 62, 58, 36, (240, 240, 245, 255), ow=5)
        c.ell(cx, cy + 6, 42, 48, SK + (255,), ow=5)
        c.ell(cx, cy - 22, 46, 26, (120, 70, 40, 255), ow=5)
        c.arc((cx - 56, cy - 62, cx + 56, cy + 40), 180, 360, 8, DK)
        c.ell(cx - 54, cy + 6, 11, 17, DK); c.ell(cx + 54, cy + 6, 11, 17, DK)
        c.line([(cx + 54, cy + 14), (cx + 40, cy + 40)], 6, DK)
        c.ell(cx - 16, cy + 6, 5, 6, DK); c.ell(cx + 16, cy + 6, 5, 6, DK)
        c.line([(cx - 14, cy + 28), (cx + 14, cy + 28)], 5, DK)
    elif kind == "hakan":
        c.ell(cx, cy + 66, 62, 40, (60, 50, 70, 255), ow=5)
        c.ell(cx, cy + 4, 46, 52, SK + (255,), ow=5)
        c.ell(cx, cy - 36, 30, 10, SKD + (255,))
        c.line([(cx - 28, cy - 12), (cx - 10, cy - 18)], 7, DK); c.line([(cx + 10, cy - 18), (cx + 28, cy - 12)], 7, DK)
        c.ell(cx - 17, cy - 2, 5, 6, DK); c.ell(cx + 17, cy - 2, 5, 6, DK)
        c.ell(cx + 17, cy - 2, 17, 17, None, ow=4, oc=GOLD)
        c.poly([(cx - 36, cy + 22), (cx, cy + 14), (cx + 36, cy + 22), (cx + 28, cy + 36), (cx, cy + 28), (cx - 28, cy + 36)], DK)
    elif kind == "oma":
        c.ell(cx, cy - 56, 26, 22, (225, 225, 232, 255), ow=5)
        c.ell(cx, cy + 66, 62, 40, (240, 170, 200, 255), ow=5)
        c.ell(cx, cy + 4, 46, 52, SK + (255,), ow=5)
        c.ell(cx, cy - 30, 48, 28, (225, 225, 232, 255), ow=5)
        c.ell(cx - 18, cy + 2, 14, 14, WHITE + (255,), ow=4); c.ell(cx + 18, cy + 2, 14, 14, WHITE + (255,), ow=4)
        c.ell(cx - 18, cy + 2, 4, 5, DK); c.ell(cx + 18, cy + 2, 4, 5, DK)
        c.line([(cx - 4, cy + 2), (cx + 4, cy + 2)], 4, DK)
        c.ell(cx - 30, cy + 22, 8, 6, (255, 140, 150, 255)); c.ell(cx + 30, cy + 22, 8, 6, (255, 140, 150, 255))
        c.arc((cx - 16, cy + 16, cx + 16, cy + 42), 20, 160, 5, DK)
    elif kind == "marvin":
        c.poly([(cx - 62, cy + R), (cx - 40, cy + 44), (cx + 40, cy + 44), (cx + 62, cy + R)], (30, 30, 50, 255), ow=5)
        c.poly([(cx - 20, cy + 44), (cx, cy + 74), (cx + 20, cy + 44)], WHITE + (255,), ow=4)
        c.poly([(cx - 7, cy + 56), (cx + 7, cy + 56), (cx + 10, cy + R), (cx - 10, cy + R)], GOLD + (255,), ow=3)
        c.ell(cx, cy + 4, 44, 50, SK + (255,), ow=5)
        c.ell(cx, cy - 34, 46, 22, (40, 24, 18, 255), ow=5)
        c.rect(cx - 40, cy - 12, cx + 40, cy + 6, DK, r=6)
        c.rect(cx - 22, cy + 18, cx + 22, cy + 34, WHITE + (255,), r=7, ow=4)
    elif kind == "dieter":
        c.ell(cx, cy + 66, 62, 40, (90, 100, 60, 255), ow=5)
        c.ell(cx, cy + 4, 44, 50, SK + (255,), ow=5)
        c.ell(cx + 4, cy + 8, 10, 16, SKD + (255,), ow=4)
        c.poly([(cx - 48, cy - 22), (cx + 48, cy - 22), (cx + 40, cy - 52), (cx - 40, cy - 52)], (150, 100, 60, 255), ow=5)
        c.rect(cx - 60, cy - 26, cx + 20, cy - 16, (120, 78, 44, 255), r=5, ow=4)
        c.ell(cx - 16, cy - 4, 5, 6, DK); c.ell(cx + 18, cy - 4, 5, 6, DK)
        c.line([(cx - 14, cy + 28), (cx + 12, cy + 24)], 5, DK)
        c.rect(cx - 30, cy + 44, cx + 30, cy + 70, WHITE + (255,), r=8, ow=4)
        c.text((cx, cy + 58), "12 €", 20, OUT)
    elif kind == "karl":
        c.poly([(cx - 46, cy + 8), (cx + 46, cy + 8), (cx + 34, cy + R - 4), (cx - 34, cy + R - 4)], (200, 110, 70, 255), ow=5)
        c.rect(cx - 52, cy - 2, cx + 52, cy + 16, (220, 130, 86, 255), r=6, ow=5)
        for (dx, dy, rx, ry) in ((-34, -34, 22, 40), (0, -50, 20, 44), (34, -34, 22, 40)):
            c.ell(cx + dx, cy + dy, rx, ry, (60, 190, 90, 255), ow=5)
        c.ell(cx - 14, cy + 34, 6, 7, WHITE + (255,), ow=3); c.ell(cx + 14, cy + 34, 6, 7, WHITE + (255,), ow=3)
        c.ell(cx - 14, cy + 35, 3, 3, DK); c.ell(cx + 14, cy + 35, 3, 3, DK)
        c.arc((cx - 12, cy + 38, cx + 12, cy + 58), 20, 160, 4, DK)
    elif kind == "spender":
        c.ell(cx - 8, cy + 4, 46, 46, GOLD + (255,), ow=6)
        c.text((cx - 8, cy + 6), "€", 60, OUT)
        c.ell(cx + 30, cy - 44, 14, 13, (255, 70, 110, 255)); c.ell(cx + 52, cy - 44, 14, 13, (255, 70, 110, 255))
        c.poly([(cx + 18, cy - 38), (cx + 64, cy - 38), (cx + 41, cy - 14)], (255, 70, 110, 255))
    _circle_clip(c, cx, cy, R)
    c.ell(cx, cy, R, R, None, ow=7)
    return c.out()


def card_cast(o, n, act):
    """n = Anzahl sichtbarer Kacheln, act = aktive (hervorgehobene) Kachel."""
    items = o["items"]
    TW, TH, G = 460, 300, 20
    rows = (len(items) + 1) // 2

    def mk():
        c = Cv(980, 100 + rows * (TH + G) + 10)
        c.rect(10, 10, 970, c.h - 10, (20, 14, 52, 250), r=46, ow=11, oc=GOLD)
        c.text((490, 62), o.get("title", "DIE BESETZUNG"), 52, GOLD, ow=5)
        for i, it in enumerate(items[:n]):
            r_, k_ = divmod(i, 2)
            last_alone = (i == len(items) - 1 and len(items) % 2 == 1)
            x0 = 260 + 0 if last_alone else 30 + k_ * (TW + G)
            x0 = 260 if last_alone else x0
            y0 = 100 + r_ * (TH + G)
            on = (i == act)
            col = it.get("col", GOLD)
            c.rect(x0, y0, x0 + TW, y0 + TH, (66, 52, 128, 255) if on else (40, 32, 82, 255), r=32, ow=9 if on else 7,
                   oc=col if on else OUT)
            ic = _icon(it["icon"], 78)
            c.im.alpha_composite(ic.resize((ic.width * c.S, ic.height * c.S), Image.LANCZOS), (int((x0 + TW / 2 - ic.width / 2) * c.S), int((y0 + 98 - ic.height / 2) * c.S)))
            c.text((x0 + TW / 2, y0 + 207), it["name"], 36 if len(it["name"]) < 14 else 30, WHITE if on else (200, 192, 230), ow=5)
            c.text((x0 + TW / 2, y0 + 258), it["sub"], 22 if len(it["sub"]) > 19 else 25, col if on else (160, 150, 200), ow=4)
        return c.out()
    return cached(("cast", id(o), n, act), mk)


def pasteo(base, img, cx, cy, scale=1.0, alpha=1.0, angle=0):
    if scale <= 0.01 or alpha <= 0.01:
        return
    im = img
    if abs(scale - 1) > 0.002:
        im = im.resize((max(1, int(im.width * scale)), max(1, int(im.height * scale))), Image.BILINEAR)
    if alpha < 0.995:
        a = im.getchannel("A").point(lambda v: int(v * alpha))
        im = im.copy(); im.putalpha(a)
    base.paste(im, (int(cx - im.width / 2), int(cy - im.height / 2)), im)


def draw_overlay(base, o, lt, shot_dur, ctx):
    """base: RGBA Frame. lt: lokale Shot-Zeit."""
    k = o["kind"]
    t0 = o.get("t", 0.0)
    if lt < t0:
        return
    el = lt - t0
    dur = {"konto_pop": 1.6, "stamp": 1.6, "slam": 2.2}.get(k)
    if dur is None:
        dur = (o["until"] - t0) if "until" in o else shot_dur - t0
    if el > dur:
        return
    pop = ease_back(el / 0.28)
    fade = 1.0 if (dur - el) > 0.22 else max(0.0, (dur - el) / 0.22)
    if k == "note":
        pasteo(base, card_note(o), 540, 585, pop, fade)
    elif k == "math":
        if "at" in o:
            n = max(1, sum(1 for tt in o["at"] if lt >= tt))
        else:
            n = min(len(o["rows"]), 1 + int(el / 0.75))
        pasteo(base, card_math(o, n), 540, 330 + (120 * len(o["rows"]) + 90) / 2, pop, fade)
    elif k == "tab":
        n = max(1, sum(1 for tt in o["at"] if lt >= tt))
        pasteo(base, card_tab(o, n), 540, 330 + (92 * n + 60) / 2, pop if n == 1 else 1.0, fade)
    elif k == "chat":
        n = sum(1 for tt in o["at"] if lt >= tt)
        n = min(n, len(o["msgs"]))
        if n >= 1:
            pasteo(base, card_chat(o, n), 540, 700, pop * 0.88, fade)
    elif k == "poll":
        e2 = max(0.0, el - 0.35)
        ea = min(1.0, e2 / 1.0)
        ea = 1 - (1 - ea) ** 3
        win = el > 1.6
        pasteo(base, card_poll(o, o["a"][1] * ea, o["b"][1] * ea, win), 540, 640, pop, fade)
    elif k == "choice":
        pasteo(base, card_choice(o, "q"), 540, 430, ease_back(el / 0.3), 1.0)
        if el > 0.25:
            pasteo(base, card_choice(o, "a"), 540, 780, ease_back((el - 0.25) / 0.3), 1.0)
        if el > 0.65:
            pasteo(base, card_choice(o, "b"), 540, 1250, ease_back((el - 0.65) / 0.3), 1.0)
        if el > 1.2 and o.get("footer", "full") != "none":
            pulse = 1 + 0.03 * math.sin(el * 5)
            c = Cv(960, 120)
            c.rect(10, 10, 950, 110, WHITE + (255,), r=50, ow=8)
            c.text((480, 62), "SCHREIB A ODER B IN DIE KOMMENTARE!", 34, OUT)
            pasteo(base, c.out(), 540, 1560, pulse, 1.0)
            c2 = Cv(860, 90)
            c2.text((430, 45), f"FOLGE {o['next']}: IHR ENTSCHEIDET", 42, GOLD, ow=6)
            pasteo(base, c2.out(), 540, 1690, 1.0, 1.0)
            if o.get("footer", "full") == "full":
                c3 = Cv(960, 80)
                c3.text((480, 40), "1 LIKE = 1 €  ·  1 FOLLOWER = 5 €  ·  1 SHARE = 2 €" if o.get("share") else "1 LIKE = 1 €   ·   1 FOLLOWER = 5 €", 34 if o.get("share") else 38, WHITE, ow=6)
                pasteo(base, c3.out(), 540, 1790, 1.0, 1.0)
    elif k == "watch":
        pasteo(base, card_watch(o), 250, 640, pop, fade)
    elif k == "course":
        pasteo(base, card_course(o), 800, 640, pop, fade)
    elif k == "video":
        pasteo(base, card_video(o), 540, 640, pop, fade)
    elif k == "stamp":
        pasteo(base, card_stamp(o), 540, 800, 1.0 + max(0, 0.6 - el * 3), fade)
    elif k == "calendar":
        pasteo(base, card_calendar(o), 540, 640, pop, fade)
    elif k == "clock":
        pasteo(base, card_clock(o), 540, 620, pop, fade)
    elif k == "koffer":
        pasteo(base, card_koffer(o), 830, 1500, pop, 1.0)
    elif k == "rule":
        n_r = sum(1 for tt in o["at"] if lt >= tt) if "at" in o else (3 if o.get("share") else 2)
        pasteo(base, card_rule(o, n_r), 540, 705 if o.get("share") else 700, pop * (0.9 if o.get("share") else 1.0), fade)
    elif k == "recap":
        n_r = sum(1 for tt in o["at"] if lt >= tt)
        if n_r >= 1:
            pasteo(base, card_recap(o, min(n_r, len(o["rows"]))), 540, 330 + (140 + 135 * len(o["rows"])) / 2, pop, fade)
    elif k == "bill":
        n_r = sum(1 for tt in o["at"] if lt >= tt)
        if n_r >= 1:
            pasteo(base, card_bill(o, min(n_r, len(o["rows"]) + 1)), 540, 320 + (190 + 90 * (len(o["rows"]) + 1)) / 2, pop, fade)
    elif k == "goal":
        pasteo(base, card_goal(o, int(lt * 2.5) % 2 == 0), 540, 760, pop, fade)
    elif k == "donate":
        n_r = sum(1 for tt in o["at"] if lt >= tt) if "at" in o else 4
        if n_r >= 1:
            pasteo(base, card_donate(o, n_r), 540, 720, pop * 0.84, fade)
    elif k == "btc":
        n_r = sum(1 for tt in o["at"] if lt >= tt) if "at" in o else 3
        if n_r >= 1:
            im = card_btc(o, min(n_r, 3))
            pasteo(base, im, 540, 335 + im.height * 0.72 / 2, pop * 0.72, fade)
    elif k == "rules4":
        n_r = sum(1 for tt in o["at"] if lt >= tt) if "at" in o else 4
        if n_r >= 1:
            pasteo(base, card_rules4(o, n_r), 540, 940, pop * 0.96 if n_r == 1 else 0.96, fade)
    elif k == "weg":
        n_r = max(1, sum(1 for tt in o["at"] if lt >= tt)) if "at" in o else 6
        pasteo(base, card_weg(o, n_r), 540, 330 + 690 / 2, pop, fade)
    elif k == "zzz":
        pasteo(base, card_zzz(lt), 215, 640, 1.0, fade)
    elif k == "nacht_cold":
        import nacht
        nacht.draw_cold(base, o, lt)
    elif k == "nacht_sneak":
        import nacht
        nacht.draw_sneak(base, o, lt)
    elif k == "nacht_stellen":
        import nacht
        nacht.draw_stellen(base, o, lt, get_bg("nacht"))
    elif k == "sticker":
        pasteo(base, card_sticker(o), 540, o.get("y", 480), pop, fade)
    elif k == "key":
        pasteo(base, card_key(o), o.get("x", 840), o.get("y", 560) + 8 * math.sin(lt * 3), pop, fade)
    elif k == "figure":
        import arrest
        im = arrest.person(o["who"], o.get("arms", "hip"), o.get("face", "smile"), scale=o.get("scale", 1.0), flip=o.get("flip", False))
        slide = (1 - ease_back(min(1, el / 0.5))) * 160
        base.paste(im, (int(o.get("x", 800) - im.width / 2 + slide), int(o.get("feet", 1100) - im.height * 0.94)), im)
    elif k == "konto_pop":
        txt = o["text"]
        col = GREEN if txt.startswith("+") else RED
        cw = 420 if len(txt) <= 8 else 640
        c = Cv(cw, 140)
        c.text((cw // 2, 70), txt, 96 if len(txt) <= 8 else 84, col, ow=9)
        p = el / dur
        pasteo(base, c.out(), 300, 345 - 50 * p, ease_back(el / 0.2), 1.0 if p < 0.6 else (1 - p) / 0.4)
    elif k == "mama_door":
        sh = 6 * math.sin(lt * 40) if ctx.get("mama_talking") else 0
        pasteo(base, door_mama(0), 860 + sh, 960, pop, 1.0)
    elif k == "cast":
        n_r = sum(1 for tt in o["at"] if lt >= tt)
        if n_r >= 1:
            im = card_cast(o, n_r, n_r - 1)
            pasteo(base, im, 540, 330 + im.height / 2 + 40, 1.0 if n_r > 1 else pop, fade)
    elif k == "arrest":
        import arrest
        arrest.draw(base, o, lt)
    elif k == "slam":
        pass
