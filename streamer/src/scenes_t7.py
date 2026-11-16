# -*- coding: utf-8 -*-
"""Tag 7 'Der Umzug': Szenen, Karten, SFX (gleiche Schnittstelle wie scenes_t3)."""
from PIL import Image
from stills import *
import scenes_t2 as T2
from scenes_t2 import tref, konto, _alert, L_, PURPLE_T, _max

TAG = 7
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
    for i, (key, lbl, col, win) in enumerate((("A", "EIGENE WOHNUNG", CYAN_T, True), ("B", "IM ZIMMER BLEIBEN", OR_T, False))):
        y0 = 190 + i * 210
        c.rect(80, y0, W - 80, y0 + 180, (14, 44, 56, 255), r=30, ow=5, oc=col if win else (60, 100, 115, 255))
        c.ell(160, y0 + 90, 52, 52, col if win else (70, 100, 112, 255)); c.text((160, y0 + 94), key, 64, OUT, f="blk")
        c.text((250, y0 + 90), lbl, 44, WHITE_T if win else GREY_T, anchor="lm", f="blk")
    c.rect(W // 2 - 190, 650, W // 2 + 190, 715, LIME_T, r=16); c.text((W // 2, 683), "A GEWONNEN!", 36, OUT, f="blk")
    img.alpha_composite(c.out(), (0, y))


def _bill(img, y, n):
    c = Cv(W, 900)
    glass(c, 50, 10, W - 50, 880, LIME_T, r=40, ow=7)
    c.text((W / 2, 64), "ABRECHNUNG TAG 6", 46, LIME_T, f="blk")
    rows = [("LIKES", "150 × 1 €", "150 €", RED_T), ("KOMMENTARE", "12 × 2 €", "24 €", CYAN_T), ("GETEILT", "31 × 5 €", "155 €", OR_T),
            ("FOLLOWER", "0 × 10 €", "0 €", LIME_T), ("NACHZÜGLER TAG 1–5", "14 + 5 + 6 + 9 + 19", "53 €", GREY_T)]
    for i, (lbl, calc, val, col) in enumerate(rows[:min(n, 5)]):
        y0 = 110 + i * 128
        c.rect(80, y0, W - 80, y0 + 112, (14, 44, 56, 255), r=24, ow=4, oc=col)
        c.text((120, y0 + 38), lbl, 34, WHITE_T, anchor="lm", f="blk")
        c.text((120, y0 + 82), calc, 26, GREY_T, anchor="lm", f="bold")
        c.text((W - 120, y0 + 60), "+" + val, 50, col, anchor="rm", f="blk")
    if n >= 6:
        c.rect(80, 760, W - 80, 870, (14, 60, 40, 255), r=28, ow=6, oc=GREEN)
        c.text((120, 815), "SUMME", 40, WHITE_T, anchor="lm", f="blk")
        c.text((W - 120, 815), "+382 €", 70, GREEN, anchor="rm", f="blk")
    img.alpha_composite(c.out(), (0, y))


def _panel(img, y, a, n):
    """a = (Titel, Farbe, [(Text, Textfarbe, Größe), ...]); n Zeilen sichtbar."""
    title, col, rows = a[:3]
    rh = a[3] if len(a) > 3 else 120
    h = 150 + rh * len(rows)
    c = Cv(W, h + 40)
    glass(c, 50, 10, W - 50, h + 20, col, r=40, ow=7)
    c.rect(50, 10, W - 50, 96, col, r=40); c.rect(50, 60, W - 50, 96, col)
    c.text((W / 2, 55), title, 38, WHITE_T, f="blk")
    for i, (txt, tc, sz) in enumerate(rows[:n]):
        c.text((100, 150 + i * rh + rh // 2 - 10), txt, sz, tc, anchor="lm", f="blk")
    img.alpha_composite(c.out(), (0, y))


def _zaehler(img, y, p):
    c = Cv(W, 420)
    glass(c, 50, 10, W - 50, 405, LIME_T, r=44, ow=9)
    c.text((W / 2, 62), "DAS URTEIL", 46, GREY_T, f="blk")
    c.text((W / 2, 140), "ABMAHNUNG NICHTIG", 58, GREEN, f="blk")
    c.text((W / 2, 215), "CHAD ZAHLT", 40, WHITE_T, f="blk")
    v = int(20000 * min(1, p * 1.3))
    c.text((W / 2, 320), f"{v:,}".replace(",", ".") + " €", 104, LIME_T, f="blk")
    img.alpha_composite(c.out(), (0, y))


def draw_card(sp, state):
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0)); k = sp["card"]; y = sp["cardy"]
    if k == "umfrage": _umfrage(im, y, state / 10)
    elif k == "bill": _bill(im, y, state)
    elif k == "alert": _alert(im, y, sp["cargs"])
    elif k == "panel": _panel(im, y, sp["cargs"], state)
    elif k == "zaehler": _zaehler(im, y, state / 10)
    elif k == "poll": card_poll(im, ["SOFORT", "UNTERSCHREIBEN"], ["GOAT PRÜFT", "DEN VERTRAG"], y)
    return im


SPECS = [
    dict(bg="dark", card="umfrage", cardy=260, max=_max("point", "joy", 330, 1060), hud=(137478.0, 26, None)),
    dict(bg="dark", card="bill", cardy=250, max=_max("phone", "worry", 330, 1160, .6), hud=(137478.0, 26, None),
         reveal=[L_(0, 0.1), L_(0, 1.0), L_(0, 1.9), L_(0, 3.3), L_(1, 0.1), L_(1, 3.4)],
         konto_ev=[(L_(1, 3.4), 137860.0)], face_ev=[(L_(1), "deadpan")]),
    dict(bg="dark", card="alert", cardy=330, cargs=("MARCO.DTC227", "spendet 750 SUBS", "= 2.250 €", PURPLE_T),
         max=_max("point", "joy", 330, 1060), hud=(137860.0, 26, None), konto_ev=[(L_(1, 0.1), 140110.0)]),
    dict(bg="dark", card="panel", cardy=300,
         cargs=("BESUCH · MAKLER SCHUSTER", PURPLE_T, [("IMMOBILIEN SCHUSTER", WHITE_T, 48), ("DIE PERFEKTE WOHNUNG!", GREEN, 48), ("SCHNURRBART: KLEBEBAND", RED_T, 42)]),
         reveal=[L_(0, 0.6), L_(0, 3.0), L_(2, 1.0)], max=_max("shrug", "think", 330, 1100, .62), hud=(140110.0, 26, None), face_ev=[(L_(1), "think"), (L_(2), "shock")]),
    dict(bg="dark", card="panel", cardy=300,
         cargs=("BESICHTIGUNG · LOFT", CYAN_T, [("120 M² · DACHTERRASSE", WHITE_T, 48), ("MIETE: 3.000 €", OR_T, 54), ("KAUTION: 9.000 €", RED_T, 54)]),
         reveal=[L_(0, 0.8), L_(0, 2.8), L_(0, 4.6)], max=_max("armsup", "joy", 330, 1100, .62), hud=(140110.0, 26, None), face_ev=[(L_(1), "joy")]),
    dict(bg="door", max=_max("clasp", "worry", -60, 700, .92), hud=(140110.0, 26, None), face_ev=[(L_(1), "joy"), (L_(2), "deadpan")],
         stick=[(L_(0, 0.6), "KOWALSKI", "WEINT HEIMLICH", CYAN_T, 700, 420, 3), (L_(2, 0.2), "VERMISST UNS?", "NUR DIE MIETE", RED_T, 700, 420, -3)]),
    dict(bg="dark", card="panel", cardy=300,
         cargs=("NACHRICHT · ANWALT GOAT", CYAN_T, [("NICHTS OHNE MICH UNTERSCHREIBEN", WHITE_T, 36), ("MAKLER: MERKWÜRDIG", RED_T, 52)]),
         reveal=[L_(0, 0.8), L_(0, 3.6)], max=_max("shrug", "think", 330, 1160, .6), hud=(140110.0, 26, None), face_ev=[(L_(1), "beg")]),
    dict(bg="dark", card="panel", cardy=300,
         cargs=("MIETVERTRAG", OR_T, [("UNTERSCHRIFT: HIER!", WHITE_T, 52), ("KLEINGEDRUCKTES: KEINS*", GREEN, 44), ("*MINI-SCHRIFT AUF SEITE 14", RED_T, 38)]),
         reveal=[L_(0, 0.6), L_(0, 3.0), L_(1, 0.6)], max=_max("hold", "worry", 330, 1100, .62), hud=(140110.0, 26, None), face_ev=[(L_(1), "scream")]),
    dict(bg="dark", card="poll", cardy=250, max=_max("shrug", "think", 330, 1290, .62), hud=(140110.0, 26, None)),
]


def sfx(shots):
    ev = []
    for i, s in enumerate(shots):
        t0 = s["t0"]; sp = SPECS[i]; k = sp.get("card")
        if i > 0: ev.append((t0, "swish", 1.0))
        if k in ("alert", "umfrage", "poll", "panel"): ev.append((t0 + 0.05, "whoosh", 0.8))
        if k == "bill":
            for t in sp["reveal"][:5]: ev.append((t0 + tref(s, t), "coin", 1.0))
            ev.append((t0 + tref(s, sp["reveal"][5]), "kaching", 1.0))
        if k == "alert": ev.append((t0 + 0.2, "kaching", 1.0)); ev.append((t0 + 0.9, "kaching", 0.7))
        if k == "panel":
            for t in sp["reveal"]: ev.append((t0 + tref(s, t), "bloop", 0.8))
        for st in sp.get("stick", []): ev.append((t0 + tref(s, st[0]), "pop", 1.0))
        if i == 3: ev.append((t0 + 0.05, "alert", 0.7))
        if i == 4: ev.append((t0 + 0.05, "impact", 0.8))
        if i == 8: ev.append((t0 + 1.6, "pop", 1.0))
    return ev
