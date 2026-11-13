# -*- coding: utf-8 -*-
"""Tag 4 'Chads Kurs': Szenen, Karten, SFX (gleiche Schnittstelle wie scenes_t3)."""
from PIL import Image
from stills import *
import scenes_t2 as T2
from scenes_t2 import tref, konto, _alert, L_, PURPLE_T, _max

TAG = 4
spec = lambda i: SPECS[i]
konto = T2.konto


def _panel_state(sp, s, lt): return sum(1 for t in sp["reveal"] if lt >= tref(s, t))


def card_state(kind, sp, s, lt):
    if kind == "bill": return sum(1 for t in sp["reveal"] if lt >= tref(s, t))
    if kind == "umfrage": return int(min(10, max(0, (lt - 0.3) / 0.8 * 10)))
    if kind == "zaehler": return int(min(10, max(0, (lt - 0.4) / 2.2 * 10)))
    if kind == "panel": return _panel_state(sp, s, lt)
    return None


def _umfrage(img, y, p):
    c = Cv(W, 760)
    glass(c, 50, 10, W - 50, 740, LIME_T, r=40, ow=7)
    c.text((W / 2, 64), "LETZTE FOLGE", 34, GREY_T, f="bold")
    c.text((W / 2, 118), "IHR HABT ENTSCHIEDEN", 48, LIME_T, f="blk")
    for i, (key, lbl, pc, col, win) in enumerate((("A", "CHADS KURS KAUFEN", 17, CYAN_T, False), ("B", "CHAD BLOSSSTELLEN", 83, OR_T, True))):
        y0 = 190 + i * 210
        c.rect(80, y0, W - 80, y0 + 180, (14, 44, 56, 255), r=30, ow=5, oc=col if win else (60, 100, 115, 255))
        c.ell(160, y0 + 90, 52, 52, col); c.text((160, y0 + 94), key, 64, OUT, f="blk")
        c.text((240, y0 + 52), lbl, 38, WHITE_T, anchor="lm", f="blk")
        bw = W - 80 - 240 - 160
        c.rect(240, y0 + 100, 240 + bw, y0 + 138, (8, 28, 36, 255), r=19)
        c.rect(240, y0 + 100, 240 + max(8, int(bw * pc / 100 * p)), y0 + 138, col, r=19)
        c.text((W - 110, y0 + 118), f"{int(round(pc * p))} %", 52, col, anchor="rm", f="blk")
    c.text((120, 680), "589 STIMMEN", 30, GREY_T, anchor="lm", f="bold")
    c.rect(W - 380, 650, W - 90, 710, LIME_T, r=16); c.text((W - 235, 681), "GEWONNEN!", 32, OUT, f="blk")
    img.alpha_composite(c.out(), (0, y))


def _bill(img, y, n):
    c = Cv(W, 900)
    glass(c, 50, 10, W - 50, 880, LIME_T, r=40, ow=7)
    c.text((W / 2, 64), "ABRECHNUNG TAG 3", 46, LIME_T, f="blk")
    rows = [("LIKES", "416 × 1 €", "416 €", RED_T), ("KOMMENTARE", "38 × 2 €", "76 €", CYAN_T), ("GETEILT", "216 × 5 €", "1.080 €", OR_T),
            ("FOLLOWER", "383 × 10 €", "3.830 €", LIME_T), ("NACHZÜGLER TAG 1+2", "2.788 + 36", "2.824 €", GREY_T)]
    for i, (lbl, calc, val, col) in enumerate(rows[:min(n, 5)]):
        y0 = 110 + i * 128
        c.rect(80, y0, W - 80, y0 + 112, (14, 44, 56, 255), r=24, ow=4, oc=col)
        c.text((120, y0 + 38), lbl, 34, WHITE_T, anchor="lm", f="blk")
        c.text((120, y0 + 82), calc, 26, GREY_T, anchor="lm", f="bold")
        c.text((W - 120, y0 + 60), "+" + val, 50, col, anchor="rm", f="blk")
    if n >= 6:
        c.rect(80, 760, W - 80, 870, (14, 60, 40, 255), r=28, ow=6, oc=GREEN)
        c.text((120, 815), "SUMME", 40, WHITE_T, anchor="lm", f="blk")
        c.text((W - 120, 815), "+8.226 €", 70, GREEN, anchor="rm", f="blk")
    img.alpha_composite(c.out(), (0, y))


def _panel(img, y, a, n):
    """a = (Titel, Farbe, [(Text, Textfarbe, Größe), ...]); n Zeilen sichtbar."""
    title, col, rows = a
    h = 150 + 120 * len(rows)
    c = Cv(W, h + 40)
    glass(c, 50, 10, W - 50, h + 20, col, r=40, ow=7)
    c.rect(50, 10, W - 50, 96, col, r=40); c.rect(50, 60, W - 50, 96, col)
    c.text((W / 2, 55), title, 38, WHITE_T, f="blk")
    for i, (txt, tc, sz) in enumerate(rows[:n]):
        c.text((100, 150 + i * 120 + 60), txt, sz, tc, anchor="lm", f="blk")
    img.alpha_composite(c.out(), (0, y))


def _zaehler(img, y, p):
    c = Cv(W, 560)
    glass(c, 50, 10, W - 50, 540, LIME_T, r=44, ow=9)
    c.text((W / 2, 80), "FOLLOWER", 50, GREY_T, f="blk")
    v = 1241 + int((1624 - 1241) * p)
    c.text((W / 2, 250), f"{v:,}".replace(",", "."), 150, LIME_T, f="blk")
    c.text((W / 2, 400), "CHAD BESIEGT!", 66, OR_T, f="blk")
    c.text((W / 2, 480), f"+{v - 1241} NEUE", 40, GREEN, f="blk")
    img.alpha_composite(c.out(), (0, y))


def draw_card(sp, state):
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0)); k = sp["card"]; y = sp["cardy"]
    if k == "umfrage": _umfrage(im, y, state / 10)
    elif k == "bill": _bill(im, y, state)
    elif k == "alert": _alert(im, y, sp["cargs"])
    elif k == "panel": _panel(im, y, sp["cargs"], state)
    elif k == "zaehler": _zaehler(im, y, state / 10)
    elif k == "poll": card_poll(im, ["15.000 €", "BEZAHLEN"], ["ANWALT AUS", "DEM CHAT"], y)
    return im


SPECS = [
    dict(bg="dark", card="umfrage", cardy=260, max=_max("point", "joy", 330, 1060), hud=(18287.0, 29, None)),
    dict(bg="dark", card="bill", cardy=250, max=_max("phone", "shock", 330, 1160, .6), hud=(18287.0, 29, None),
         reveal=[L_(0, 0.1), L_(0, 1.0), L_(0, 1.9), L_(0, 3.9), L_(1, 2.6), L_(1, 3.9)],
         konto_ev=[(L_(1, 3.9), 26513.0)], face_ev=[(L_(1), "joy")]),
    dict(bg="dark", card="alert", cardy=330, cargs=("FABRICE.BHMER7", "spendet 250 SUBS", "= 750 €", PURPLE_T),
         max=_max("point", "joy", 330, 1060), hud=(26513.0, 29, None), konto_ev=[(L_(1, 0.1), 27263.0)]),
    dict(bg="dark", card="panel", cardy=300,
         cargs=("PIXEL · TERMINAL", CYAN_T, [("> login chads-masterclass.de", WHITE_T, 40), ("ZUGANG GEKNACKT!", GREEN, 52), ("kurs_inhalt.zip", GREY_T, 44), ("= 100 % GRATIS-VIDEOS", OR_T, 52)]),
         reveal=[L_(0, 0.3), L_(0, 1.6), L_(1, 0.3), L_(1, 1.4)], max=_max("phone", "shock", 330, 1160, .6), hud=(27263.0, 29, None), face_ev=[(L_(1), "think")]),
    dict(bg="dark", card="panel", cardy=300,
         cargs=("LIVE · MAX LIEST DEN KURS", RED_T, [("SCHRITT 1: HOL DIR FOLLOWER", WHITE_T, 44), ("SCHRITT 2: HOL DIR MEHR FOLLOWER", WHITE_T, 40), ("PREIS: 999 €", RED_T, 70)]),
         reveal=[L_(0, 2.5), L_(1, 0.1), L_(1, 4.1)], max=_max("hold", "deadpan", 330, 1100, .62), hud=(27263.0, 29, None), face_ev=[(L_(1, 2.6), "smug")]),
    dict(bg="dark", card="panel", cardy=300,
         cargs=("VIDEOCALL · COACH CHAD", RED_T, [("⚠ GEISTIGES EIGENTUM!", RED_T, 56), ("DAS IST EIN GRATIS-VIDEO", WHITE_T, 44), ("ICH KOMME WIEDER. MIT ANWALT.", OR_T, 40)]),
         reveal=[L_(0, 2.3), L_(1, 0.8), L_(2, 0.8)], max=_max("shrug", "smug", 330, 1100, .62), hud=(27263.0, 29, None), face_ev=[(L_(0), "worry"), (L_(1), "joy")]),
    dict(bg="dark", card="zaehler", cardy=300, max=_max("armsup", "joy", 330, 1100, .62), hud=(27263.0, 29, None), face_ev=[(L_(1), "deadpan")]),
    dict(bg="dark", card="panel", cardy=300,
         cargs=("NEUE E-MAIL · COACH CHAD", PURPLE_T, [("BETREFF: ABMAHNUNG", RED_T, 52), ("15.000 € ODER KLAGE", WHITE_T, 56), ("FRIST: 3 TAGE", OR_T, 60)]),
         reveal=[L_(0, 3.3), L_(1, 0.1), L_(1, 3.1)], max=_max("phone", "shock", 330, 1160, .6), hud=(27263.0, 29, None), face_ev=[(L_(1), "scream")]),
    dict(bg="dark", card="poll", cardy=250, max=_max("shrug", "think", 330, 1290, .62), hud=(27263.0, 29, None)),
]


def sfx(shots):
    ev = []
    for i, s in enumerate(shots):
        t0 = s["t0"]; sp = SPECS[i]; k = sp.get("card")
        if i > 0: ev.append((t0, "swish", 1.0))
        if k in ("alert", "umfrage", "poll", "panel", "zaehler"): ev.append((t0 + 0.05, "whoosh", 0.8))
        if k == "bill":
            for t in sp["reveal"][:5]: ev.append((t0 + tref(s, t), "coin", 1.0))
            ev.append((t0 + tref(s, sp["reveal"][5]), "kaching", 1.0))
        if k == "alert": ev.append((t0 + 0.2, "kaching", 1.0)); ev.append((t0 + 0.9, "kaching", 0.7))
        if k == "panel":
            for t in sp["reveal"]: ev.append((t0 + tref(s, t), "bloop", 0.8))
        if i == 5: ev.append((t0 + 0.05, "alert", 0.7)); ev.append((t0 + tref(s, L_(2, 0.7)), "impact", 0.8))
        if i == 6: ev.append((t0 + 0.4, "kaching", 1.0)); ev.append((t0 + tref(s, L_(1, 0.1)), "pop", 1.0))
        if i == 7: ev.append((t0 + 0.05, "alert", 0.6))
        if i == 8: ev.append((t0 + 1.6, "pop", 1.0))
    return ev
