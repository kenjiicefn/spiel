# -*- coding: utf-8 -*-
"""Tag 8 'Seite 14': Szenen, Karten, SFX (gleiche Schnittstelle wie scenes_t3)."""
from PIL import Image
from stills import *
import scenes_t2 as T2
from scenes_t2 import tref, konto, _alert, L_, PURPLE_T, _max

TAG = 8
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
    for i, (key, lbl, col, win) in enumerate((("A", "SOFORT UNTERSCHREIBEN", CYAN_T, False), ("B", "GOAT PRÜFT DEN VERTRAG", OR_T, True))):
        y0 = 190 + i * 210
        c.rect(80, y0, W - 80, y0 + 180, (14, 44, 56, 255), r=30, ow=5, oc=col if win else (60, 100, 115, 255))
        c.ell(160, y0 + 90, 52, 52, col if win else (70, 100, 112, 255)); c.text((160, y0 + 94), key, 64, OUT, f="blk")
        c.text((250, y0 + 90), lbl, 44, WHITE_T if win else GREY_T, anchor="lm", f="blk")
    c.rect(W // 2 - 190, 650, W // 2 + 190, 715, LIME_T, r=16); c.text((W // 2, 683), "B GEWONNEN!", 36, OUT, f="blk")
    img.alpha_composite(c.out(), (0, y))


def _bill(img, y, n):
    c = Cv(W, 900)
    glass(c, 50, 10, W - 50, 880, LIME_T, r=40, ow=7)
    c.text((W / 2, 64), "ABRECHNUNG TAG 7", 46, LIME_T, f="blk")
    rows = [("LIKES", "195 × 1 €", "195 €", RED_T), ("KOMMENTARE", "50 × 2 €", "100 €", CYAN_T), ("GETEILT", "98 × 5 €", "490 €", OR_T),
            ("FOLLOWER", "34 × 10 €", "340 €", LIME_T)]
    for i, (lbl, calc, val, col) in enumerate(rows[:min(n, 5)]):
        y0 = 110 + i * 128
        c.rect(80, y0, W - 80, y0 + 112, (14, 44, 56, 255), r=24, ow=4, oc=col)
        c.text((120, y0 + 38), lbl, 34, WHITE_T, anchor="lm", f="blk")
        c.text((120, y0 + 82), calc, 26, GREY_T, anchor="lm", f="bold")
        c.text((W - 120, y0 + 60), "+" + val, 50, col, anchor="rm", f="blk")
    if n >= 5:
        c.rect(80, 760, W - 80, 870, (14, 60, 40, 255), r=28, ow=6, oc=GREEN)
        c.text((120, 815), "SUMME", 40, WHITE_T, anchor="lm", f="blk")
        c.text((W - 120, 815), "+1.125 €", 70, GREEN, anchor="rm", f="blk")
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
    elif k == "poll": card_poll(im, ["ALTBAU", "+ BALKON"], ["PENTHOUSE", "+ POOL"], y)
    return im


SPECS = [
    dict(bg="dark", card="umfrage", cardy=260, max=_max("point", "joy", 330, 1060), hud=(140110.0, 25, None)),
    dict(bg="dark", card="bill", cardy=250, max=_max("phone", "joy", 330, 1160, .6), hud=(140110.0, 25, None),
         reveal=[L_(0, 0.1), L_(0, 1.0), L_(0, 1.9), L_(0, 3.3), L_(1, 3.6)],
         konto_ev=[(L_(1, 3.6), 141235.0)], face_ev=[(L_(1), "joy")]),
    dict(bg="dark", card="panel", cardy=300,
         cargs=("VERTRAGSPRÜFUNG · ANWALT GOAT", CYAN_T, [("SEITE 14 · ABSATZ 9", WHITE_T, 48), ("90 % ALLER EINNAHMEN", RED_T, 52), ("AN DEN VERMIETER", OR_T, 48)]),
         reveal=[L_(0, 0.8), L_(0, 3.6), L_(0, 5.2)], max=_max("hold", "worry", 330, 1100, .62), hud=(141235.0, 25, None), face_ev=[(L_(1), "shock")]),
    dict(bg="dark", card="panel", cardy=300,
         cargs=("ENTTARNUNG!", PURPLE_T, [("FIRMA: SCHUSTER IMMOBILIEN", WHITE_T, 42), ("INHABER: CHAD SCHUSTER", RED_T, 48), ("SCHNURRBART: AB!", GREEN, 52)]),
         reveal=[L_(0, 0.8), L_(0, 3.0), L_(1, 0.6)], max=_max("point", "smug", 330, 1100, .62), hud=(141235.0, 25, None), face_ev=[(L_(1), "joy")]),
    dict(bg="dark", card="panel", cardy=300,
         cargs=("CHAD · LETZTE WORTE", RED_T, [("ICH BLEIBE DRAN!", WHITE_T, 56), ("NOCH EIN PLAN...", OR_T, 52)]),
         reveal=[L_(0, 1.4), L_(0, 3.6)], max=_max("armsup", "joy", 330, 1100, .62), hud=(141235.0, 25, None), face_ev=[(L_(1), "joy")]),
    dict(bg="door", max=_max("clasp", "worry", -60, 700, .92), hud=(141235.0, 25, None), face_ev=[(L_(0, 3.0), "joy")],
         stick=[(L_(0, 0.6), "KOWALSKI", "ERLEICHTERT", CYAN_T, 700, 420, 3), (L_(0, 4.0), "DAS KLOPFEN", "HÄTTE FEHLEN", OR_T, 700, 420, -3)]),
    dict(bg="dark", card="panel", cardy=300,
         cargs=("NACHRICHT · ANWALT GOAT", CYAN_T, [("ZWEI EHRLICHE ANGEBOTE", WHITE_T, 48), ("ALTBAU MIT BALKON · GÜNSTIG", GREEN, 40), ("PENTHOUSE MIT POOL · TEUER", OR_T, 40)]),
         reveal=[L_(0, 0.8), L_(0, 3.2), L_(0, 5.2)], max=_max("shrug", "think", 330, 1100, .62), hud=(141235.0, 25, None), face_ev=[(L_(1), "joy")]),
    dict(bg="dark", card="poll", cardy=250, max=_max("shrug", "think", 330, 1290, .62), hud=(141235.0, 25, None)),
]


def sfx(shots):
    ev = []
    for i, s in enumerate(shots):
        t0 = s["t0"]; sp = SPECS[i]; k = sp.get("card")
        if i > 0: ev.append((t0, "swish", 1.0))
        if k in ("umfrage", "poll", "panel"): ev.append((t0 + 0.05, "whoosh", 0.8))
        if k == "bill":
            for t in sp["reveal"][:4]: ev.append((t0 + tref(s, t), "coin", 1.0))
            ev.append((t0 + tref(s, sp["reveal"][4]), "kaching", 1.0))
        if k == "panel":
            for t in sp["reveal"]: ev.append((t0 + tref(s, t), "bloop", 0.8))
        for st in sp.get("stick", []): ev.append((t0 + tref(s, st[0]), "pop", 1.0))
        if i == 2: ev.append((t0 + 0.05, "impact", 0.8))
        if i == 3: ev.append((t0 + tref(s, L_(1, 0.0)), "pop", 1.0)); ev.append((t0 + tref(s, L_(2, 0.0)), "alert", 0.7))
        if i == 4: ev.append((t0 + 0.05, "impact", 0.9))
        if i == 7: ev.append((t0 + 1.6, "pop", 1.0))
    return ev
