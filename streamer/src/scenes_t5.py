# -*- coding: utf-8 -*-
"""Tag 5 'Anwalt Goat': Szenen, Karten, SFX (gleiche Schnittstelle wie scenes_t3)."""
from PIL import Image
from stills import *
import scenes_t2 as T2
from scenes_t2 import tref, konto, _alert, L_, PURPLE_T, _max

TAG = 5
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
    for i, (key, lbl, pc, col, win) in enumerate((("A", "15.000 € BEZAHLEN", 6, CYAN_T, False), ("B", "ANWALT AUS DEM CHAT", 94, OR_T, True))):
        y0 = 190 + i * 210
        c.rect(80, y0, W - 80, y0 + 180, (14, 44, 56, 255), r=30, ow=5, oc=col if win else (60, 100, 115, 255))
        c.ell(160, y0 + 90, 52, 52, col); c.text((160, y0 + 94), key, 64, OUT, f="blk")
        c.text((240, y0 + 52), lbl, 38, WHITE_T, anchor="lm", f="blk")
        bw = W - 80 - 240 - 160
        c.rect(240, y0 + 100, 240 + bw, y0 + 138, (8, 28, 36, 255), r=19)
        c.rect(240, y0 + 100, 240 + max(8, int(bw * pc / 100 * p)), y0 + 138, col, r=19)
        c.text((W - 110, y0 + 118), f"{int(round(pc * p))} %", 52, col, anchor="rm", f="blk")
    c.text((120, 680), "3.604 STIMMEN", 30, GREY_T, anchor="lm", f="bold")
    c.rect(W - 380, 650, W - 90, 710, LIME_T, r=16); c.text((W - 235, 681), "GEWONNEN!", 32, OUT, f="blk")
    img.alpha_composite(c.out(), (0, y))


def _bill(img, y, n):
    c = Cv(W, 900)
    glass(c, 50, 10, W - 50, 880, LIME_T, r=40, ow=7)
    c.text((W / 2, 64), "ABRECHNUNG TAG 4", 46, LIME_T, f="blk")
    rows = [("LIKES", "2.209 × 1 €", "2.209 €", RED_T), ("KOMMENTARE", "333 × 2 €", "666 €", CYAN_T), ("GETEILT", "583 × 5 €", "2.915 €", OR_T),
            ("FOLLOWER", "4.753 × 10 €", "47.530 €", LIME_T), ("NACHZÜGLER TAG 1–3", "5.479 + 19.796 + 1.690", "26.965 €", GREY_T)]
    for i, (lbl, calc, val, col) in enumerate(rows[:min(n, 5)]):
        y0 = 110 + i * 128
        c.rect(80, y0, W - 80, y0 + 112, (14, 44, 56, 255), r=24, ow=4, oc=col)
        c.text((120, y0 + 38), lbl, 34, WHITE_T, anchor="lm", f="blk")
        c.text((120, y0 + 82), calc, 26, GREY_T, anchor="lm", f="bold")
        c.text((W - 120, y0 + 60), "+" + val, 50, col, anchor="rm", f="blk")
    if n >= 6:
        c.rect(80, 760, W - 80, 870, (14, 60, 40, 255), r=28, ow=6, oc=GREEN)
        c.text((120, 815), "SUMME", 40, WHITE_T, anchor="lm", f="blk")
        c.text((W - 120, 815), "+80.285 €", 70, GREEN, anchor="rm", f="blk")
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
    c.text((W / 2, 80), "KONTO-MEILENSTEIN", 50, GREY_T, f="blk")
    v = int(27263 + (110048 - 27263) * p)
    c.text((W / 2, 250), f"{v:,}".replace(",", ".") + " €", 120, LIME_T, f="blk")
    c.text((W / 2, 400), "100.000 € GEKNACKT!", 62, OR_T, f="blk")
    img.alpha_composite(c.out(), (0, y))


def draw_card(sp, state):
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0)); k = sp["card"]; y = sp["cardy"]
    if k == "umfrage": _umfrage(im, y, state / 10)
    elif k == "bill": _bill(im, y, state)
    elif k == "alert": _alert(im, y, sp["cargs"])
    elif k == "panel": _panel(im, y, sp["cargs"], state)
    elif k == "zaehler": _zaehler(im, y, state / 10)
    elif k == "poll": card_poll(im, ["CHAD VOR", "GERICHT"], ["CHAD VERZEIHEN", "(PRAKTIKANT)"], y)
    return im


SPECS = [
    dict(bg="dark", card="umfrage", cardy=260, max=_max("point", "joy", 330, 1060), hud=(27263.0, 28, None)),
    dict(bg="dark", card="bill", cardy=250, max=_max("phone", "shock", 330, 1160, .6), hud=(27263.0, 28, None),
         reveal=[L_(0, 0.1), L_(0, 1.0), L_(0, 1.9), L_(0, 3.9), L_(1, 2.6), L_(1, 4.2)],
         konto_ev=[(L_(1, 4.2), 107548.0)], face_ev=[(L_(1), "joy")]),
    dict(bg="dark", card="alert", cardy=330, cargs=("USXRR941", "spendet 1000 SUBS", "= 3.000 €", PURPLE_T),
         max=_max("point", "joy", 330, 1060), hud=(107548.0, 28, None), konto_ev=[(L_(1, 0.1), 110548.0)]),
    dict(bg="dark", card="panel", cardy=300,
         cargs=("KOMMENTAR · THEGOAT_0999", PURPLE_T, [("ICH BIN PROFESSIONELLER ANWALT.", WHITE_T, 40), ("ICH BRAUCHE KEIN GELD.", GREEN, 46), ("EINGESTELLT: ANWALT GOAT", LIME_T, 50)]),
         reveal=[L_(0, 1.0), L_(0, 3.0), L_(1, 1.0)], max=_max("point", "joy", 330, 1100, .62), hud=(110548.0, 28, None), face_ev=[(L_(2), "smug")]),
    dict(bg="dark", card="panel", cardy=300,
         cargs=("VIDEOCALL · ANWALT GOAT", CYAN_T, [("ABMAHNUNG: KEINE RECHTSGRUNDLAGE", WHITE_T, 36), ("KURS = GRATIS-VIDEOS", OR_T, 52), ("SCREENSHOTS + MAIL AN PLATTFORM", GREEN, 34)]),
         reveal=[L_(0, 1.2), L_(0, 3.8), L_(2, 0.8)], max=_max("shrug", "smug", 330, 1100, .62), hud=(110548.0, 28, None), face_ev=[(L_(1), "deadpan")]),
    dict(bg="dark", card="panel", cardy=300,
         cargs=("VIDEOCALL · COACH CHAD", RED_T, [("ABMAHNUNG ZURÜCKGEZOGEN!", GREEN, 50), ("ICH KOMME WIEDER.", RED_T, 54), ("ALS MANAGER · 90 %", OR_T, 52)]),
         reveal=[L_(0, 1.2), L_(1, 0.4), L_(1, 2.6)], max=_max("armsup", "joy", 330, 1100, .62), hud=(110548.0, 28, None), face_ev=[(L_(1), "worry"), (L_(2), "sarcasm")]),
    dict(bg="dark", card="zaehler", cardy=300, max=_max("armsup", "shock", 330, 1100, .62), hud=(110548.0, 28, None),
         konto_ev=[(0.6, 110048.0)], stick=[(0.6, "ANWALT GOAT", "− 500 €", RED_T, 800, 960, 3)], face_ev=[(L_(1), "worry"), (L_(2), "deadpan")]),
    dict(bg="dark", card="panel", cardy=300,
         cargs=("NACHRICHT · ANWALT GOAT", CYAN_T, [("CHAD DROHT: RUFSCHÄDIGUNG", RED_T, 44), ("ANZEIGEN ODER VERZEIHEN?", WHITE_T, 46)]),
         reveal=[L_(0, 0.5), L_(0, 3.8)], max=_max("shrug", "think", 330, 1160, .6), hud=(110048.0, 28, None), face_ev=[(L_(1), "scream")]),
    dict(bg="dark", card="poll", cardy=250, max=_max("shrug", "think", 330, 1290, .62), hud=(110048.0, 28, None)),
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
        if i == 3: ev.append((t0 + tref(s, L_(2, 0.0)), "alert", 0.7))
        if i == 4: ev.append((t0 + 0.05, "alert", 0.7))
        if i == 5: ev.append((t0 + tref(s, L_(1, 0.0)), "impact", 0.8))
        if i == 6: ev.append((t0 + 0.4, "kaching", 1.0)); ev.append((t0 + 0.7, "pop", 1.0))
        if i == 8: ev.append((t0 + 1.6, "pop", 1.0))
    return ev
