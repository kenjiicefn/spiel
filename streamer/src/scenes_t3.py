# -*- coding: utf-8 -*-
"""Tag 3 'Der Durchbruch': Szenen, Karten, SFX (gleiche Schnittstelle wie scenes_t2)."""
from PIL import Image
from stills import *
import scenes_t2 as T2
from scenes_t2 import tref, konto, _alert, _chat, _banner, L_, PURPLE_T, _max

TAG = 3
spec = lambda i: SPECS[i]
konto = T2.konto


def card_state(kind, sp, s, lt):
    if kind == "bill": return sum(1 for t in [L_(0, 0.1), L_(0, 1.9), L_(0, 3.8), L_(0, 5.4), L_(0, 6.4), L_(1, 0.1)] if lt >= tref(s, t))
    if kind == "umfrage": return int(min(10, max(0, (lt - 0.3) / 0.8 * 10)))
    if kind == "shop": return sum(1 for t in sp["reveal"] if lt >= tref(s, t))
    if kind == "item": return sum(1 for t in sp["reveal"] if lt >= tref(s, t))
    if kind == "dm": return sum(1 for t in sp["reveal"] if lt >= tref(s, t))
    return None


def _umfrage(img, y, p):
    c = Cv(W, 760)
    glass(c, 50, 10, W - 50, 740, LIME_T, r=40, ow=7)
    c.text((W / 2, 64), "LETZTE FOLGE", 34, GREY_T, f="bold")
    c.text((W / 2, 118), "IHR HABT ENTSCHIEDEN", 48, LIME_T, f="blk")
    for i, (key, lbl, pc, col, win) in enumerate((("A", "PIXEL ALS MOD", 58, CYAN_T, True), ("B", "KAI UM COLLAB BITTEN", 42, OR_T, False))):
        y0 = 190 + i * 210
        c.rect(80, y0, W - 80, y0 + 180, (14, 44, 56, 255), r=30, ow=5, oc=col if win else (60, 100, 115, 255))
        c.ell(160, y0 + 90, 52, 52, col); c.text((160, y0 + 94), key, 64, OUT, f="blk")
        c.text((240, y0 + 52), lbl, 38, WHITE_T, anchor="lm", f="blk")
        bw = W - 80 - 240 - 160
        c.rect(240, y0 + 100, 240 + bw, y0 + 138, (8, 28, 36, 255), r=19)
        c.rect(240, y0 + 100, 240 + max(8, int(bw * pc / 100 * p)), y0 + 138, col, r=19)
        c.text((W - 110, y0 + 118), f"{int(round(pc * p))} %", 52, col, anchor="rm", f="blk")
    c.text((120, 680), "3.980 STIMMEN", 30, GREY_T, anchor="lm", f="bold")
    c.rect(W - 380, 650, W - 90, 710, LIME_T, r=16); c.text((W - 235, 681), "GEWONNEN!", 32, OUT, f="blk")
    img.alpha_composite(c.out(), (0, y))


def _bill(img, y, n):
    c = Cv(W, 900)
    glass(c, 50, 10, W - 50, 880, LIME_T, r=40, ow=7)
    c.text((W / 2, 64), "ABRECHNUNG TAG 2", 46, LIME_T, f="blk")
    rows = [("LIKES", "6.206 × 1 €", "6.206 €", RED_T), ("KOMMENTARE", "232 × 2 €", "464 €", CYAN_T), ("GETEILT", "1.693 × 5 €", "8.465 €", OR_T),
            ("FOLLOWER", "1.219 × 10 €", "12.190 €", LIME_T), ("NACHZÜGLER TAG 1", "133 + 7 + 8", "187 €", GREY_T)]
    for i, (lbl, calc, val, col) in enumerate(rows[:min(n, 5)]):
        y0 = 110 + i * 128
        c.rect(80, y0, W - 80, y0 + 112, (14, 44, 56, 255), r=24, ow=4, oc=col)
        c.text((120, y0 + 38), lbl, 34, WHITE_T, anchor="lm", f="blk")
        c.text((120, y0 + 82), calc, 26, GREY_T, anchor="lm", f="bold")
        c.text((W - 120, y0 + 60), "+" + val, 50, col, anchor="rm", f="blk")
    if n >= 6:
        c.rect(80, 760, W - 80, 870, (14, 60, 40, 255), r=28, ow=6, oc=GREEN)
        c.text((120, 815), "SUMME", 40, WHITE_T, anchor="lm", f="blk")
        c.text((W - 120, 815), "+27.512 €", 70, GREEN, anchor="rm", f="blk")
    img.alpha_composite(c.out(), (0, y))


def _shop(img, y, n):
    c = Cv(W, 760)
    glass(c, 50, 10, W - 50, 740, CYAN_T, r=40, ow=7)
    c.text((W / 2, 70), "EINKAUFSLISTE", 46, CYAN_T, f="blk")
    items = [("MIKROFON", "1.500 €", "SETUP 2"), ("RINGLICHT", "2.600 €", "SETUP 3"), ("GAMING-PC", "8.000 €", "SETUP 4")]
    for i, (nm, pr, lv) in enumerate(items[:min(n, 3)]):
        y0 = 130 + i * 150
        c.rect(80, y0, W - 80, y0 + 130, (14, 44, 56, 255), r=26, ow=4, oc=CYAN_T)
        c.text((120, y0 + 46), nm, 46, WHITE_T, anchor="lm", f="blk")
        c.text((120, y0 + 98), lv, 26, GREY_T, anchor="lm", f="bold")
        c.text((W - 120, y0 + 66), "− " + pr, 54, RED_T, anchor="rm", f="blk")
    if n >= 3:
        c.text((W / 2, 650), "GESAMT  − 12.100 €", 56, OR_T, f="blk")
    img.alpha_composite(c.out(), (0, y))


def _vertrag(img, y):
    c = Cv(W, 700)
    c.rect(70, 10, W - 70, 690, (243, 234, 210, 255), r=14, ow=6)
    c.text((W / 2, 80), "ARBEITSVERTRAG", 52, (27, 42, 46, 255), f="blk")
    c.text((W / 2, 150), "Mod · Pixel · 19", 30, (80, 90, 80, 255), f="bold")
    for k, (a, b) in enumerate((("Gehalt", "10 %"), ("Verpflegung", "PIZZA"), ("Getränk", "COLA"))):
        yy = 260 + k * 110
        c.text((130, yy), a + ":", 38, (27, 42, 46, 255), anchor="lm", f="bold")
        c.text((W - 130, yy), b, 56, (200, 70, 20, 255), anchor="rm", f="blk")
        c.rect(120, yy + 42, W - 120, yy + 46, (150, 140, 110, 255))
    c.text((W / 2, 600), "Unterschrift:  Max B. ✍", 30, (27, 42, 46, 255), f="bold")
    img.alpha_composite(c.out().rotate(-2, resample=Image.BICUBIC), (0, y))


def _item(img, y, n):
    names = [("MIKROFON", "SETUP-LEVEL 2", CYAN_T), ("RINGLICHT", "SETUP-LEVEL 3", OR_T), ("GAMING-PC", "SETUP-LEVEL 4", LIME_T)]
    nm, lv, col = names[max(0, min(2, n - 1))]
    c = Cv(W, 700)
    glass(c, 50, 10, W - 50, 680, col, r=44, ow=9)
    c.text((W / 2, 80), "AUSGEPACKT!", 44, GREY_T, f="blk")
    c.text((W / 2, 250), nm, 96, col, f="blk")
    c.rect(180, 380, W - 180, 520, (14, 60, 40, 255), r=34, ow=6, oc=GREEN)
    c.text((W / 2, 450), lv + " ↑", 56, GREEN, f="blk")
    c.text((W / 2, 610), "★ ★ ★" if n == 3 else "★ ★" if n == 2 else "★", 52, col, f="blk")
    img.alpha_composite(c.out(), (0, y))


def _dm(img, y, n):
    c = Cv(W, 800)
    glass(c, 50, 10, W - 50, 780, PURPLE_T, r=36, ow=6)
    c.rect(50, 10, W - 50, 90, PURPLE_T, r=36); c.rect(50, 60, W - 50, 90, PURPLE_T)
    c.text((W / 2, 52), "NEUE NACHRICHT · COACH CHAD", 32, WHITE_T, f="blk")
    msgs = [("Chad:", ["Max, mein Freund!", "STREAMING-MASTERCLASS", "Nur 999 €!"]), ("Chad:", ["Ich mache dich in 3 Tagen", "zum Millionär.", "GARANTIERT."])]
    yy = 150
    for who, lines in msgs[:min(n, 2)]:
        c.text((90, yy), who, 34, OR_T, anchor="lm", f="blk")
        for k, ln in enumerate(lines): c.text((90, yy + 50 + k * 50), ln, 38, WHITE_T, anchor="lm", f="bold")
        yy += 90 + 50 * len(lines) + 30
    img.alpha_composite(c.out(), (0, y))


def draw_card(sp, state):
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0)); k = sp["card"]; y = sp["cardy"]; a = sp.get("cargs")
    if k == "umfrage": _umfrage(im, y, state / 10)
    elif k == "bill": _bill(im, y, state)
    elif k == "alert": _alert(im, y, a)
    elif k == "shop": _shop(im, y, state)
    elif k == "vertrag": _vertrag(im, y)
    elif k == "item": _item(im, y, max(1, state))
    elif k == "dm": _dm(im, y, state)
    elif k == "poll": card_poll(im, ["KURS KAUFEN", "(999 €)"], ["CHAD LIVE", "BLOSSSTELLEN"], y)
    return im


SPECS = [
    dict(bg="dark", card="umfrage", cardy=260, max=_max("point", "joy", 330, 1060), hud=(565.0, 6, None)),
    dict(bg="dark", card="bill", cardy=250, max=_max("phone", "shock", 330, 1160, .6), hud=(565.0, 6, None), konto_ev=[(L_(1, 0.35), 28077.0)], face_ev=[(L_(2), "joy")]),
    dict(bg="dark", card="alert", cardy=330, cargs=("MILAN123368", "verschenkt 1.000 SUBS", "= 3.000 €", PURPLE_T),
         max=_max("point", "joy", 330, 1060), hud=(28077.0, 6, None), konto_ev=[(L_(1, 0.1), 31077.0)]),
    dict(bg="door", max=_max("clasp", "worry", -60, 700, .92), hud=(31077.0, 6, None), konto_ev=[(L_(3, 0.4), 30387.0)],
         stick=[(L_(3, 0.3), "MIETE + STROM", "− 690 €", RED_T, 700, 420, 3)]),
    dict(bg="door", max=_max("clasp", "worry", -60, 700, .92), hud=(30387.0, 6, None), days_ev=[(L_(2, 0.5), 30)],
         face_ev=[(L_(1), "deadpan"), (L_(2), "smug")], stick=[(L_(2, 0.6), "MIETE GESICHERT", "30 TAGE", GREEN, 700, 420, -3)]),
    dict(bg="dark", card="shop", cardy=250, max=_max("point", "joy", 330, 1160, .6), hud=(30387.0, 30, None),
         reveal=[L_(0, 1.5), L_(0, 2.7), L_(0, 3.9)], konto_ev=[(L_(0, 4.6), 18287.0)]),
    dict(bg="dark", card="vertrag", cardy=270, max=_max("hold", "smug", 330, 1060), hud=(18287.0, 30, None), face_ev=[(L_(2), "deadpan")]),
    dict(bg="dark", card="item", cardy=300, max=_max("armsup", "joy", 330, 1100, .62), hud=(18287.0, 30, None), reveal=[0.0, L_(1, 0.0), L_(2, 0.0)]),
    dict(bg="dark", card="dm", cardy=300, max=_max("phone", "worry", 330, 1100, .62), hud=(18287.0, 30, None), reveal=[L_(1, 0.1), L_(2, 0.1)],
         face_ev=[(L_(3), "shock"), (L_(4), "deadpan")]),
    dict(bg="dark", card="poll", cardy=250, max=_max("shrug", "think", 330, 1290, .62), hud=(18287.0, 30, None)),
]


def sfx(shots):
    ev = []
    for i, s in enumerate(shots):
        t0 = s["t0"]; sp = SPECS[i]; k = sp.get("card")
        if i > 0: ev.append((t0, "swish", 1.0))
        if k in ("alert", "umfrage", "poll", "shop", "vertrag", "item", "dm"): ev.append((t0 + 0.05, "whoosh", 0.8))
        for st in sp.get("stick", []): ev.append((t0 + tref(s, st[0]), "pop", 1.0))
        if k == "bill":
            for t in [L_(0, 0.1), L_(0, 1.9), L_(0, 3.8), L_(0, 5.4), L_(0, 6.4)]: ev.append((t0 + tref(s, t), "coin", 1.0))
            ev.append((t0 + tref(s, L_(1, 0.1)), "kaching", 1.0))
        if k == "alert": ev.append((t0 + 0.2, "kaching", 1.0)); ev.append((t0 + 0.9, "kaching", 0.7))
        if k in ("shop", "item", "dm"):
            for t in sp.get("reveal", []): ev.append((t0 + tref(s, t), "kaching" if k == "shop" else ("impact" if k == "item" else "bloop"), 0.8))
        if i == 3: ev.append((t0 + tref(s, L_(3, 0.4)), "kaching", 1.0))
        if i == 4: ev.append((t0 + tref(s, L_(0, 0.0)), "alert", 0.6))
        if i == 6: ev.append((t0 + 0.4, "pop", 1.0))
        if i == 9: ev.append((t0 + 0.05, "whoosh", 1.0)); ev.append((t0 + 1.6, "pop", 1.0))
    return ev
