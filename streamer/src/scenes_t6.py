# -*- coding: utf-8 -*-
"""Tag 6 'Das Urteil': Szenen, Karten, SFX (gleiche Schnittstelle wie scenes_t3)."""
from PIL import Image
from stills import *
import scenes_t2 as T2
from scenes_t2 import tref, konto, _alert, L_, PURPLE_T, _max

TAG = 6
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
    for i, (key, lbl, pc, col, win) in enumerate((("A", "CHAD VOR GERICHT", 81, CYAN_T, True), ("B", "CHAD VERZEIHEN", 19, OR_T, False))):
        y0 = 190 + i * 210
        c.rect(80, y0, W - 80, y0 + 180, (14, 44, 56, 255), r=30, ow=5, oc=col if win else (60, 100, 115, 255))
        c.ell(160, y0 + 90, 52, 52, col); c.text((160, y0 + 94), key, 64, OUT, f="blk")
        c.text((240, y0 + 52), lbl, 38, WHITE_T, anchor="lm", f="blk")
        bw = W - 80 - 240 - 160
        c.rect(240, y0 + 100, 240 + bw, y0 + 138, (8, 28, 36, 255), r=19)
        c.rect(240, y0 + 100, 240 + max(8, int(bw * pc / 100 * p)), y0 + 138, col, r=19)
        c.text((W - 110, y0 + 118), f"{int(round(pc * p))} %", 52, col, anchor="rm", f="blk")
    c.text((120, 680), "402 STIMMEN", 30, GREY_T, anchor="lm", f="bold")
    c.rect(W - 380, 650, W - 90, 710, LIME_T, r=16); c.text((W - 235, 681), "GEWONNEN!", 32, OUT, f="blk")
    img.alpha_composite(c.out(), (0, y))


def _bill(img, y, n):
    c = Cv(W, 900)
    glass(c, 50, 10, W - 50, 880, LIME_T, r=40, ow=7)
    c.text((W / 2, 64), "ABRECHNUNG TAG 5", 46, LIME_T, f="blk")
    rows = [("LIKES", "339 × 1 €", "339 €", RED_T), ("KOMMENTARE", "35 × 2 €", "70 €", CYAN_T), ("GETEILT", "266 × 5 €", "1.330 €", OR_T),
            ("FOLLOWER", "133 × 10 €", "1.330 €", LIME_T), ("NACHZÜGLER TAG 1–4", "110 + 971 + 73 + 207", "1.361 €", GREY_T)]
    for i, (lbl, calc, val, col) in enumerate(rows[:min(n, 5)]):
        y0 = 110 + i * 128
        c.rect(80, y0, W - 80, y0 + 112, (14, 44, 56, 255), r=24, ow=4, oc=col)
        c.text((120, y0 + 38), lbl, 34, WHITE_T, anchor="lm", f="blk")
        c.text((120, y0 + 82), calc, 26, GREY_T, anchor="lm", f="bold")
        c.text((W - 120, y0 + 60), "+" + val, 50, col, anchor="rm", f="blk")
    if n >= 6:
        c.rect(80, 760, W - 80, 870, (14, 60, 40, 255), r=28, ow=6, oc=GREEN)
        c.text((120, 815), "SUMME", 40, WHITE_T, anchor="lm", f="blk")
        c.text((W - 120, 815), "+4.430 €", 70, GREEN, anchor="rm", f="blk")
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
    c.text((W / 2, 80), "DAS URTEIL", 54, GREY_T, f="blk")
    c.text((W / 2, 200), "ABMAHNUNG NICHTIG", 66, GREEN, f="blk")
    c.text((W / 2, 320), "CHAD ZAHLT", 50, WHITE_T, f="blk")
    v = int(20000 * min(1, p * 1.3))
    c.text((W / 2, 430), f"{v:,}".replace(",", ".") + " €", 120, LIME_T, f="blk")
    img.alpha_composite(c.out(), (0, y))


def draw_card(sp, state):
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0)); k = sp["card"]; y = sp["cardy"]
    if k == "umfrage": _umfrage(im, y, state / 10)
    elif k == "bill": _bill(im, y, state)
    elif k == "alert": _alert(im, y, sp["cargs"])
    elif k == "panel": _panel(im, y, sp["cargs"], state)
    elif k == "zaehler": _zaehler(im, y, state / 10)
    elif k == "poll": card_poll(im, ["EIGENE", "WOHNUNG"], ["IM ZIMMER", "+ STUDIO"], y)
    return im


SPECS = [
    dict(bg="dark", card="umfrage", cardy=260, max=_max("point", "joy", 330, 1060), hud=(110048.0, 27, None)),
    dict(bg="dark", card="bill", cardy=250, max=_max("phone", "shock", 330, 1160, .6), hud=(110048.0, 27, None),
         reveal=[L_(0, 0.1), L_(0, 1.0), L_(0, 1.9), L_(0, 3.9), L_(1, 2.6), L_(1, 4.4)],
         konto_ev=[(L_(1, 4.4), 114478.0)], face_ev=[(L_(1), "joy")]),
    dict(bg="dark", card="alert", cardy=330, cargs=("RICKY_PRO9", "spendet 1000 SUBS", "= 3.000 €", PURPLE_T),
         max=_max("point", "joy", 330, 1060), hud=(114478.0, 27, None), konto_ev=[(L_(1, 0.1), 117478.0)]),
    dict(bg="dark", card="panel", cardy=300,
         cargs=("GERICHT · RICHTERIN DR. FINK", PURPLE_T, [("BERGER GEGEN CHAD", WHITE_T, 48), ("ABMAHNUNG: 15.000 €", RED_T, 50), ("KURS = GRATIS?", OR_T, 52)]),
         reveal=[L_(0, 0.8), L_(1, 0.8), L_(1, 3.4)], max=_max("shrug", "think", 330, 1100, .62), hud=(117478.0, 27, None), face_ev=[(L_(2), "worry")]),
    dict(bg="dark", card="panel", cardy=300,
         cargs=("ZEUGE · PIXEL", CYAN_T, [("SERVER-LOGS", GREEN, 56), ("KURS = UMBENANNTE GRATIS-SEITE", OR_T, 38), ("CHAD: BETRIEBSGEHEIMNIS?", RED_T, 44)]),
         reveal=[L_(1, 0.6), L_(1, 2.6), L_(2, 0.5)], max=_max("point", "smug", 330, 1100, .62), hud=(117478.0, 27, None), face_ev=[(L_(1), "joy")]),
    dict(bg="dark", card="zaehler", cardy=300, max=_max("armsup", "joy", 330, 1100, .62), hud=(117478.0, 27, None),
         konto_ev=[(L_(0, 4.5), 137478.0)], stick=[(L_(0, 4.5), "SCHMERZENSGELD", "+ 20.000 €", GREEN, 800, 960, 3)], face_ev=[(L_(1), "worry"), (L_(2), "joy")]),
    dict(bg="dark", card="panel", cardy=300,
         cargs=("NACHRICHT · FRAU KOWALSKI", RED_T, [("ÜBER 130.000 €!", WHITE_T, 56), ("MIETE JETZT: 2.000 €", RED_T, 52), ("= MARKTWIRTSCHAFT", OR_T, 46)]),
         reveal=[L_(0, 1.2), L_(0, 4.2), L_(2, 0.4)], max=_max("clasp", "shock", 330, 1100, .62), hud=(137478.0, 27, None), face_ev=[(L_(1), "scream")]),
    dict(bg="dark", card="panel", cardy=300,
         cargs=("NACHRICHT · ANWALT GOAT", CYAN_T, [("AUSZIEHEN ODER VERHANDELN?", WHITE_T, 44), ("BEIDES HAT VOR- UND NACHTEILE", OR_T, 36)]),
         reveal=[L_(0, 0.8), L_(0, 4.0)], max=_max("shrug", "think", 330, 1160, .6), hud=(137478.0, 27, None), face_ev=[(L_(1), "scream")]),
    dict(bg="dark", card="poll", cardy=250, max=_max("shrug", "think", 330, 1290, .62), hud=(137478.0, 27, None)),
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
        if i == 3: ev.append((t0 + 0.05, "impact", 0.8))
        if i == 5: ev.append((t0 + 0.05, "impact", 0.9)); ev.append((t0 + tref(s, L_(0, 4.5)), "kaching", 1.0))
        if i == 6: ev.append((t0 + 0.05, "alert", 0.7))
        if i == 8: ev.append((t0 + 1.6, "pop", 1.0))
    return ev
