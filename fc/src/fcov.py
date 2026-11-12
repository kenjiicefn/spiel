# -*- coding: utf-8 -*-
"""FC GRÄTSCHE – Einblendungen (Profil, Fan-Zaehler, Kasse, Spielstand, Kommentar, A/B/C ...)."""
import math
from PIL import Image
from gfx import *
import overlays as OV
from overlays import cached, pasteo, ease_back, wrap_lines
import fcart
from fcart import LILA, LILA_D, GOLDJ, crest

DARK = (20, 14, 52, 248)
CARD2 = (45, 36, 92, 255)


def fmt_int(n):
    return f"{int(round(n)):,}".replace(",", ".")


def fmt_eur0(v):
    return fmt_int(v) + " €"


def pill(txt, size=34, bg=WHITE, fg=OUT, pad=26, h=None, ow=7):
    f_ = font("blk", size * 2)
    from PIL import ImageDraw
    tw = int(ImageDraw.Draw(Image.new("RGB", (4, 4))).textlength(txt, font=f_) / 2)
    h = h or int(size * 1.9)
    c = Cv(tw + pad * 2 + 16, h + 16)
    c.rect(8, 8, c.w - 8, c.h - 8, bg + (255,), r=h // 2, ow=ow)
    c.text((c.w / 2, c.h / 2 + 1), txt, size, fg, f="blk")
    return c.out()


# ------------------------------------------------------------ Karten
def card_profile(fans, hl=True, likes=None):
    def mk():
        c = Cv(940, 420)
        c.rect(10, 10, 930, 410, DARK, r=44, ow=10, oc=GOLDJ)
        cr = crest(180)
        c.im.alpha_composite(cr.resize((360, 360), Image.LANCZOS), (2 * 696, 2 * 36))
        c.text((60, 72), "FC Grätsche", 56, WHITE, anchor="lm", f="blk")
        c.text((62, 126), "@fcgraetsche", 28, (170, 160, 210, 255), anchor="lm", f="bold")
        x0 = 60
        for lab, val, hi in (("Gefolgt", "3", False), ("Follower", fmt_int(fans), hl), ("Likes", fmt_int(likes if likes is not None else fans * 3 + 12), False)):
            c.text((x0, 190), val, 46, WHITE, anchor="lm", f="blk")
            c.text((x0, 232), lab, 22, (170, 160, 210, 255), anchor="lm", f="bold")
            if hi:
                c.ell(x0 + 100 if len(val) > 3 else x0 + 70, 200, 108 if len(val) > 5 else 92, 52, None, ow=6, oc=(255, 70, 90, 255))
            x0 += 290 if len(val) > 4 else 230
        c.rect(50, 270, 530, 340, (255, 60, 100, 255), r=18, ow=0)
        c.text((290, 305), "Folgen", 36, WHITE, f="blk")
        c.rect(550, 270, 880, 340, (50, 44, 96, 255), r=18, ow=0)
        c.text((715, 305), "Nachricht", 34, WHITE, f="blk")
        c.rect(50, 358, 880, 394, (60, 50, 120, 255), r=18)
        c.text((465, 376), "1 FOLLOW = 1 FAN", 26, GREEN, f="blk")
        return c.out()
    return cached(("profile", int(fans), hl, likes), mk)


def card_fans(n, label="FANS", col=GREEN):
    def mk():
        s = fmt_int(n)
        c = Cv(900, 330)
        p = pill(label, 38)
        c.im.alpha_composite(p.resize((p.width * 2, p.height * 2), Image.LANCZOS), (int((900 - p.width) * 0.5) * 2, 0))
        c.text((450, 200), s, 170 if len(s) <= 5 else 140 if len(s) <= 7 else 110, col, ow=14)
        return c.out()
    return cached(("fans", int(n), label, col), mk)


def card_kasse(v, sub=None):
    def mk():
        c = Cv(900, 400)
        p = pill("VEREINSKASSE", 38)
        c.im.alpha_composite(p.resize((p.width * 2, p.height * 2), Image.LANCZOS), (int((900 - p.width) * 0.5) * 2, 0))
        s = fmt_eur0(v)
        c.text((450, 190), s, 150 if len(s) <= 8 else 118, GREEN, ow=14)
        if sub:
            q = pill(sub, 28, bg=(250, 250, 252), pad=22)
            c.im.alpha_composite(q.resize((q.width * 2, q.height * 2), Image.LANCZOS), (int((900 - q.width) * 0.5) * 2, 300 * 2))
        return c.out()
    return cached(("kasse", int(round(v)), sub), mk)


def card_nametag(name, role, num=None, col=GOLDJ):
    def mk():
        wd = max(520, 120 + int(max(len(name) * 26, len(role) * 15)))
        c = Cv(wd, 150)
        c.rect(8, 8, wd - 8, 142, (250, 250, 252, 255), r=26, ow=8)
        x = 40
        if num is not None:
            c.ell(66, 75, 38, 38, col + (255,), ow=6)
            c.text((66, 78), str(num), 44, OUT, f="blk")
            x = 122
        c.text((x, 58), name, 46 if len(name) <= 14 else 38, OUT, anchor="lm", f="blk")
        c.text((x, 108), role, 26, (110, 100, 150, 255), anchor="lm", f="blk")
        return c.out()
    return cached(("tag", name, role, num), mk)


def card_signing(o):
    def mk():
        c = Cv(900, 340)
        c.rect(10, 10, 890, 330, (250, 250, 252, 255), r=40, ow=9)
        c.rect(14, 14, 886, 108, (255, 140, 40, 255) if o.get("col") == "o" else LILA + (255,), r=34)
        c.text((450, 62), o.get("label", "NEUZUGANG"), 48, WHITE, ow=0)
        c.text((450, 168), o["name"], 64, OUT)
        c.text((450, 226), o["role"], 34, (110, 100, 150, 255))
        c.rect(250, 252, 650, 316, OUT + (255,), r=16)
        c.text((450, 286), o["price"], 46, GOLDJ if o["price"] != "ABLÖSEFREI" else GREEN)
        return c.out()
    return cached(("sign", o["name"], o["price"]), mk)


def card_comment(o):
    def mk():
        c = Cv(940, 270)
        c.rect(10, 10, 930, 260, (250, 250, 252, 255), r=34, ow=8)
        c.ell(80, 84, 34, 34, (180, 170, 215, 255), ow=0)
        c.text((80, 86), o.get("user", "d")[0].upper(), 36, WHITE, f="blk")
        c.text((136, 62), o.get("user", "dein.name"), 28, (110, 100, 150, 255), anchor="lm", f="bold")
        if o.get("top", True):
            c.rect(300, 44, 520, 82, (255, 60, 100, 255), r=10)
            c.text((410, 63), "Top-Kommentar", 22, WHITE, f="blk")
        lines = wrap_lines(o["text"], 34)[:2]
        for i, ln in enumerate(lines):
            c.text((136, 122 + i * 48), ln, 38, OUT, anchor="lm", f="blk")
        c.text((136, 232), "gerade eben · Antworten", 22, (150, 140, 190, 255), anchor="lm", f="bold")
        c.text((880, 70), f"♥ {o.get('likes', '999')}", 26, (255, 60, 100, 255), anchor="rm", f="bold")
        return c.out()
    return cached(("cmt", o["text"], o.get("user"), o.get("top", True)), mk)


def card_score(o, flash=False):
    def mk():
        c = Cv(760, 120)
        c.rect(8, 8, 752, 112, (22, 16, 54, 250), r=34, ow=7, oc=GOLDJ if flash else OUT)
        c.rect(24, 24, 150, 96, (255, 70, 90, 255) if o.get("min", 0) >= 80 else (61, 220, 132, 255), r=22)
        c.text((87, 62), f"{o['min']}'", 46, WHITE, f="blk")
        c.text((210, 62), o["home"], 40, WHITE, anchor="lm", f="blk")
        c.text((430, 62), f"{o['hs']} : {o['as']}", 58, GOLDJ if flash else WHITE, f="blk")
        c.text((730, 62), o["away"], 40, WHITE, anchor="rm", f="blk")
        return c.out()
    return cached(("score", o["min"], o["home"], o["away"], o["hs"], o["as"], flash), mk)


def card_vs(o):
    def mk():
        c = Cv(940, 460)
        c.rect(10, 10, 930, 450, DARK, r=44, ow=10, oc=GOLDJ)
        c.text((470, 66), o.get("title", "1. SPIEL"), 48, GOLDJ, ow=0)
        cr = crest(220)
        c.im.alpha_composite(cr.resize((440, 440), Image.LANCZOS), (2 * 90, 2 * 110))
        # Gegner-Wappen
        cx, cy = 770, 230
        c.poly([(cx - 85, cy - 95), (cx + 85, cy - 95), (cx + 85, cy + 20), (cx, cy + 105), (cx - 85, cy + 20)], (70, 130, 220, 255), ow=10)
        c.rect(cx - 62, cy - 72, cx - 20, cy + 20, WHITE)
        c.rect(cx + 20, cy - 72, cx + 62, cy + 20, WHITE)
        c.text((200, 392), o["home"], 30, WHITE, f="blk")
        c.text((760, 392), o["away"], 30, WHITE, f="blk")
        c.text((470, 230), "VS", 80, GOLDJ, ow=0)
        return c.out()
    return cached(("vs", o["home"], o["away"], o.get("title")), mk)


def card_choice3(o, which):
    cols = {"a": (61, 220, 132), "b": (255, 77, 77), "c": (110, 200, 255)}
    dark = {"a": (30, 140, 80), "b": (170, 30, 50), "c": (40, 110, 170)}

    def mk():
        if which == "q":
            c = Cv(960, 200)
            lines = wrap_lines(o["q"], 24)
            for i, ln in enumerate(lines):
                c.text((480, 100 + (i - (len(lines) - 1) / 2) * 86), ln, 70, WHITE, ow=8)
            return c.out()
        item = o[which]
        title, sub = item[0], item[1]
        price = item[2] if len(item) > 2 else None
        col = cols[which]
        c = Cv(960, 250)
        c.rect(12, 12, 948, 238, col + (255,), r=44, ow=10)
        c.ell(110, 125, 66, 66, WHITE, ow=8)
        c.text((110, 130), which.upper(), 84, dark[which])
        c.text((210, 100), title, 52 if len(title) < 12 else 38, WHITE, anchor="lm", ow=5)
        c.text((210, 186), sub, 26, (20, 14, 52, 255), anchor="lm", f="blk")
        if price:
            c.rect(690, 150, 930, 222, (20, 14, 52, 255), r=30)
            c.text((810, 187), price, 46, GOLDJ, f="blk")
        return c.out()
    return cached(("c3", id(o), which), mk)


def card_chips(o, n):
    def mk():
        c = Cv(940, 130)
        x = 0
        items = o["items"][:n]
        widths = [len(t) * 24 + 56 for t in items]
        tot = sum(widths) + 20 * (len(items) - 1)
        x = (940 - tot) / 2
        for t, w in zip(items, widths):
            c.rect(x, 20, x + w, 110, WHITE + (255,), r=45, ow=8)
            c.text((x + w / 2, 66), t, 34, OUT, f="blk")
            x += w + 20
        return c.out()
    return cached(("chips", tuple(o["items"]), n), mk)


def card_search(o, n):
    def mk():
        items = o["items"]
        c = Cv(940, 150 + 120 * len(items))
        c.rect(10, 10, 930, c.h - 10, DARK, r=46, ow=11, oc=GOLDJ)
        c.text((470, 78), o.get("title", "WIR SUCHEN"), 60, GOLDJ, ow=5)
        cols = [GREEN, (110, 200, 255), (255, 140, 40), (255, 105, 160), GOLDJ]
        for i, it in enumerate(items[:n]):
            y0 = 140 + i * 120
            c.rect(40, y0, 900, y0 + 100, CARD2, r=30, ow=8)
            c.ell(110, y0 + 50, 34, 34, cols[i % 5] + (255,), ow=6)
            c.text((110, y0 + 52), str(i + 1), 40, OUT, f="blk")
            c.text((175, y0 + 52), it, 52, WHITE, anchor="lm", ow=5)
        return c.out()
    return cached(("search", tuple(o["items"]), n, o.get("title")), mk)


def card_tickets(o, n):
    def mk():
        items = o["items"]
        rows = (len(items) + 1) // 2
        c = Cv(940, 160 + rows * 118)
        c.rect(10, 10, 930, c.h - 10, DARK, r=46, ow=11, oc=GOLDJ)
        c.text((470, 78), o.get("title", "DAUERKARTEN"), 58, GOLDJ, ow=5)
        for i, (nr, tag) in enumerate(items[:n]):
            col, row = i % 2, i // 2
            x0, y0 = 30 + col * 445, 140 + row * 118
            c.rect(x0, y0, x0 + 425, y0 + 104, (255, 226, 150, 255), r=24, ow=7)
            c.ell(x0, y0 + 52, 14, 14, DARK)
            c.ell(x0 + 425, y0 + 52, 14, 14, DARK)
            c.text((x0 + 36, y0 + 28), f"DAUERKARTE Nr. {nr:03d}", 20, (120, 90, 30, 255), anchor="lm", f="blk")
            size = 40 if len(tag) <= 12 else 32
            c.text((x0 + 36, y0 + 70), tag, size, OUT, anchor="lm", f="blk")
        return c.out()
    return cached(("tickets", tuple(o["items"]), n), mk)


def card_banner(o):
    def mk():
        c = Cv(900, 340)
        c.line([(60, 12), (60, 70)], 10, OUT)
        c.line([(840, 12), (840, 70)], 10, OUT)
        c.rect(40, 50, 860, 320, (24, 20, 32, 255), r=14, ow=10)
        c.rect(60, 70, 840, 300, None, r=8, ow=6, oc=GOLDJ + (255,))
        cr = crest(160)
        c.im.alpha_composite(cr.resize((200, 200), Image.LANCZOS), (2 * 90, 2 * 110))
        c.text((560, 150), o.get("l1", "FCG"), 96, GOLDJ, ow=0)
        c.text((560, 242), o.get("l2", "ULTRAS"), 90, WHITE, ow=0)
        return c.out()
    return cached(("banner", o.get("l1"), o.get("l2")), mk)


def _jersey_side(c, ox, oy, sc, back):
    PUR, PUR_D, GOLDY = (84, 38, 168, 255), (60, 24, 128, 255), (255, 206, 30, 255)
    def P(pts):
        return [(ox + x * sc, oy + y * sc) for x, y in pts]
    # Aermel
    c.poly(P([(40, 70), (92, 40), (112, 118), (58, 150), (6, 118)]), PUR, ow=8)
    c.poly(P([(260, 70), (208, 40), (188, 118), (242, 150), (294, 118)]), PUR, ow=8)
    c.poly(P([(6, 118), (58, 150), (50, 176), (-4, 144)]), GOLDY, ow=6)
    c.poly(P([(294, 118), (242, 150), (250, 176), (304, 144)]), GOLDY, ow=6)
    # Koerper
    c.poly(P([(92, 40), (208, 40), (226, 118), (232, 340), (68, 340), (74, 118)]), PUR, ow=8)
    # diagonale Streifen
    for k in range(5):
        x0 = 70 + k * 30
        c.poly(P([(x0, 340), (x0 + 22, 340), (x0 + 74, 120), (x0 + 52, 120)]), PUR_D)
    # goldene Schulterstreifen
    c.line(P([(98, 52), (82, 112)]), 10 * sc, GOLDY); c.line(P([(202, 52), (218, 112)]), 10 * sc, GOLDY)
    # Kragen
    if back:
        c.ell(ox + 150 * sc, oy + 40 * sc, 36 * sc, 20 * sc, GOLDY, ow=6)
        c.ell(ox + 150 * sc, oy + 36 * sc, 26 * sc, 12 * sc, PUR_D)
    else:
        c.ell(ox + 150 * sc, oy + 40 * sc, 36 * sc, 22 * sc, GOLDY, ow=6)
        c.ell(ox + 150 * sc, oy + 38 * sc, 26 * sc, 14 * sc, (30, 16, 70, 255))
    if back:
        c.text((ox + 150 * sc, oy + 92 * sc), "FC Grätsche", int(26 * sc), GOLDY, ow=3)
        c.text((ox + 150 * sc, oy + 205 * sc), "10", int(150 * sc), GOLDY, ow=6)
        for cx in (118, 182):
            c.poly(P([(cx - 14, 300), (cx - 14, 284), (cx - 7, 292), (cx, 280), (cx + 7, 292), (cx + 14, 284), (cx + 14, 300)]), (255, 214, 60, 255), ow=3)
    else:
        sh = crest(int(90 * sc))
        c.im.alpha_composite(sh.resize((int(70 * c.S * sc), int(70 * c.S * sc)), Image.LANCZOS), (int((ox + 150 * sc) * c.S), int((oy + 90 * sc) * c.S)))
        c.text((ox + 150 * sc, oy + 232 * sc), "FC Grätsche", int(34 * sc), GOLDY, ow=4)


def card_jersey(side="both"):
    def mk():
        c = Cv(960, 700)
        c.rect(10, 10, 950, 690, (22, 14, 48, 245), r=46, ow=11, oc=GOLDJ)
        c.text((480, 66), "DAS NEUE TRIKOT", 54, GOLDJ, ow=5)
        _jersey_side(c, 50, 130, 1.3, False)
        _jersey_side(c, 510, 130, 1.3, True)
        c.rect(180, 616, 780, 672, WHITE + (255,), r=24, ow=7)
        c.text((480, 644), "@povrob2020 · TOP-KOMMENTAR", 26, OUT, f="blk")
        return c.out()
    return cached(("jersey", side), mk)


def card_bench(o):
    def mk():
        c = Cv(900, 300)
        c.rect(120, 120, 780, 150, (150, 100, 60, 255), r=8, ow=8)          # Sitzflaeche
        c.rect(150, 150, 180, 260, (110, 70, 40, 255), r=6, ow=6)
        c.rect(720, 150, 750, 260, (110, 70, 40, 255), r=6, ow=6)
        c.rect(120, 80, 780, 100, (150, 100, 60, 255), r=8, ow=8)           # Lehne
        # Mikrofon auf Staender
        c.line([(450, 260), (450, 150)], 8, OUT); c.line([(420, 262), (480, 262)], 10, OUT)
        c.rect(430, 100, 470, 150, (60, 60, 80, 255), r=18, ow=6)
        if o.get("text"):
            c.text((450, 40), o["text"], 40, GOLDJ, ow=6)
        return c.out()
    return cached(("bench", o.get("text")), mk)


def card_lineup(o):
    """Aufstellung 4-4-2: o['rows'] = [[(nr, name), ...] von Tor bis Sturm]."""
    def mk():
        c = Cv(960, 1180)
        c.rect(10, 10, 950, 1170, (22, 14, 48, 245), r=46, ow=11, oc=GOLDJ)
        c.text((480, 66), o.get("title", "AUFSTELLUNG 4-4-2"), 54, GOLDJ, ow=5)
        c.rect(50, 120, 910, 1120, (46, 120, 60, 255), r=18, ow=8, oc=WHITE + (255,))
        c.line([(50, 620), (910, 620)], 6, WHITE + (255,), cap=False)
        c.ell(480, 620, 110, 110, None, ow=6, oc=WHITE + (255,))
        rows = o["rows"]
        ys = [1030, 830, 600, 330]
        rows = rows[::-1] if len(rows) == 4 and False else rows
        for ri, row in enumerate(rows):
            y = ys[ri]
            n = len(row)
            for i, (nr, name, col) in enumerate(row):
                x = 480 + (i - (n - 1) / 2) * (800 / max(n, 1)) * (0.95 if n > 1 else 0)
                c.ell(x, y, 40, 40, col + (255,), ow=6)
                c.text((x, y + 2), str(nr), 38, OUT, f="blk")
                c.rect(x - 94, y + 46, x + 94, y + 84, WHITE + (255,), r=14, ow=5)
                c.text((x, y + 66), name, 18 if len(name) > 11 else 28, OUT, f="blk")
        return c.out()
    return cached(("lineup", id(o)), mk)


def card_pass(o):
    def mk():
        c = Cv(760, 150)
        c.rect(8, 8, 752, 142, (61, 220, 132, 255), r=40, ow=8)
        cr = crest(120)
        c.im.alpha_composite(cr.resize((200, 200), Image.LANCZOS), (2 * 30, 2 * 18))
        c.text((170, 56), o.get("title", "GRÜNDER-FAN"), 46, OUT, anchor="lm")
        c.text((170, 106), o.get("sub", "Dauerkarte Nr. 001"), 30, (20, 90, 50, 255), anchor="lm")
        return c.out()
    return cached(("pass", o.get("title"), o.get("sub")), mk)


def card_word(txt, col):
    def mk():
        c = Cv(1000, 260)
        c.text((500, 130), txt, 140 if len(txt) < 8 else 110, col, ow=14)
        return c.out()
    return cached(("word", txt, col), mk)


def card_headline(o):
    def mk():
        c = Cv(980, 360)
        lines = o["lines"]
        for i, (txt, col) in enumerate(lines):
            c.text((490, 70 + i * 120), txt, 96 if len(txt) < 11 else 74, col, ow=11)
        return c.out()
    return cached(("head", tuple(map(tuple, o["lines"]))), mk)


# ------------------------------------------------------------ Zeichnen
def draw_overlay(base, o, lt, shot_dur, ctx):
    k = o["kind"]
    t0 = o.get("t", 0.0)
    if lt < t0:
        return
    el = lt - t0
    if k not in ("profile", "fans", "kasse", "tag", "signing", "comment", "score", "vs", "choice3", "chips", "pass",
                 "word", "ball", "headline", "ticker", "search", "tickets", "banner", "jersey", "bench", "lineup"):
        return OV.draw_overlay(base, o, lt, shot_dur, ctx)
    dur = {"word": 1.5, "tag": 2.2}.get(k)
    if dur is None:
        dur = (o["until"] - t0) if o.get("until") is not None else shot_dur - t0
    if el > dur:
        return
    pop = ease_back(el / 0.28)
    fade = 1.0 if (dur - el) > 0.22 else max(0.0, (dur - el) / 0.22)
    x, y = o.get("x", 540), o.get("y", 640)
    if k == "profile":
        pasteo(base, card_profile(o["fans"], True, o.get("likes")), x, y, pop, fade)
    elif k == "fans":
        p = min(1.0, el / o.get("count", 1.6))
        n = o["n0"] + (o["n1"] - o["n0"]) * (1 - (1 - p) ** 3)
        pasteo(base, card_fans(n, o.get("label", "FANS"), RED if o.get("col") == "r" else GREEN), x, y, pop, fade)
    elif k == "kasse":
        p = min(1.0, max(0.0, lt - o.get("delay", t0)) / o.get("count", 1.4))
        v = o["v0"] + (o["v1"] - o["v0"]) * (1 - (1 - p) ** 3)
        pasteo(base, card_kasse(v, o.get("sub")), x, y, pop, fade)
    elif k == "tag":
        pasteo(base, card_nametag(o["name"], o["role"], o.get("num")), x, y, pop, fade)
    elif k == "signing":
        pasteo(base, card_signing(o), x, y, pop, fade)
    elif k == "comment":
        pasteo(base, card_comment(o), x, y, pop * 0.92, fade)
    elif k == "score":
        flash = o.get("flash") is not None and 0 <= (lt - o["flash"]) < 1.4
        pasteo(base, card_score(o, flash), x, o.get("y", 380), pop, 1.0)
    elif k == "vs":
        pasteo(base, card_vs(o), x, y, pop, fade)
    elif k == "choice3":
        pasteo(base, card_choice3(o, "q"), 540, 400, ease_back(el / 0.3), 1.0)
        for i, key in enumerate("abc"):
            st = (o["at"][i] - t0) if "at" in o else 0.25 + i * 0.4
            if el > st:
                pasteo(base, card_choice3(o, key), 540, 640 + i * 285, ease_back((el - st) / 0.3), 1.0)
        if el > (o["at"][2] - t0 + 1.4 if "at" in o else 1.7):
            pulse = 1 + 0.03 * math.sin(el * 5)
            c = Cv(960, 110)
            c.rect(10, 10, 950, 100, WHITE + (255,), r=45, ow=8)
            c.text((480, 56), "SCHREIB A, B ODER C IN DIE KOMMENTARE!", 32, OUT)
            pasteo(base, c.out(), 540, 1530, pulse, 1.0)
            c2 = Cv(900, 90)
            c2.text((450, 45), f"TAG {o['next']}: IHR ENTSCHEIDET", 44, GOLDJ, ow=6)
            pasteo(base, c2.out(), 540, 1650, 1.0, 1.0)
            c3 = Cv(960, 80)
            c3.text((480, 40), "LIKE 1 €  ·  FOLLOW 5 €  ·  TEILEN 3 €" if o.get("share") else "1 LIKE = 1 €  ·  1 FOLLOWER = 5 €", 36 if not o.get("share") else 33, GREEN, ow=6)
            pasteo(base, c3.out(), 540, 1760, 1.0, 1.0)
    elif k == "chips":
        n = sum(1 for tt in o["at"] if lt >= tt) if "at" in o else len(o["items"])
        if n >= 1:
            pasteo(base, card_chips(o, n), x, y, pop, fade)
    elif k == "pass":
        pasteo(base, card_pass(o), x, y, pop, fade)
    elif k == "tickets":
        n = sum(1 for tt in o["at"] if lt >= tt) if "at" in o else len(o["items"])
        if n >= 1:
            pasteo(base, card_tickets(o, n), x, y, pop * 0.9, fade)
    elif k == "banner":
        pasteo(base, card_banner(o), x, y, pop, fade)
    elif k == "search":
        n = sum(1 for tt in o["at"] if lt >= tt) if "at" in o else len(o["items"])
        if n >= 1:
            pasteo(base, card_search(o, n), x, y, pop, fade)
    elif k == "lineup":
        pasteo(base, card_lineup(o), x, y, pop, fade)
    elif k == "jersey":
        pasteo(base, card_jersey(o.get("side", "both")), x, y, pop, fade)
    elif k == "bench":
        pasteo(base, card_bench(o), x, y, pop, fade)
    elif k == "word":
        col = {"g": GREEN, "y": GOLDJ, "r": RED, "w": WHITE}[o.get("col", "g")]
        sc = 1.0 + max(0, 0.35 - el * 2.0) + 0.03 * math.sin(el * 14)
        pasteo(base, card_word(o["text"], col), x, y, sc, fade)
    elif k == "headline":
        pasteo(base, card_headline(o), x, y, pop, fade)
    elif k == "ball":
        pts = o["pts"]          # [(t_abs, x, y, size)]
        if lt < pts[0][0] or lt > pts[-1][0] + 0.3:
            return
        a, b = pts[0], pts[-1]
        for i in range(len(pts) - 1):
            if pts[i][0] <= lt <= pts[i + 1][0]:
                a, b = pts[i], pts[i + 1]
                break
        else:
            a = b = pts[-1]
        p = 0 if b[0] == a[0] else min(1, max(0, (lt - a[0]) / (b[0] - a[0])))
        bx, by, bs = a[1] + (b[1] - a[1]) * p, a[2] + (b[2] - a[2]) * p, a[3] + (b[3] - a[3]) * p
        by -= o.get("arc", 0) * 4 * p * (1 - p) * (1 if i < len(pts) - 1 else 1)
        bs = max(20, int(bs))
        key = ("ball", bs // 4)
        if key not in cached.__dict__.setdefault("b", {}):
            cached.__dict__["b"][key] = fcart.football((bs // 4) * 4)
        base.paste(cached.__dict__["b"][key], (int(bx - bs / 2), int(by - bs / 2)), cached.__dict__["b"][key])
