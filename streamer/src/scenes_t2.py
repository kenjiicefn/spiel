# -*- coding: utf-8 -*-
"""Tag 2 'Der Marathon': Szenen, Karten, SFX. Schnittstelle wie T1 in render.py (spec/card_state/draw_card/konto/sfx/tref)."""
import numpy as np
from PIL import Image
from stills import *

TAG = 2
PURPLE_T = (160, 110, 255, 255)
L_ = lambda i, dt=0.0: ("l", i, dt)


def tref(s, t):
    if isinstance(t, tuple): return s["lines"][t[1]]["t"] + t[2]
    return t


def _max(pose, face, x, y, s=.65): return dict(pose=pose, face=face, x=x, y=y, s=s)


SPECS = [
    # 1 Umfrage-Rückblick
    dict(bg="dark", card="umfrage", cardy=260, max=_max("point", "joy", 330, 1060), hud=(47.5, 6, None)),
    # 2 Abrechnung
    dict(bg="dark", card="bill", cardy=250, max=_max("phone", "joy", 330, 1080), hud=(47.5, 6, None),
         face_ev=[(L_(1), "shock")], konto_ev=[(L_(1, 0.35), 1092.5)]),
    # 3 Spende
    dict(bg="dark", card="alert", cardy=330, cargs=("SAWIO862", "verschenkt 100 SUBS", "= 300 €", PURPLE_T),
         max=_max("point", "joy", 330, 1060), hud=(1092.5, 6, None), konto_ev=[(L_(1, 0.0), 1392.5)]),
    # 4 Tür, Kaution
    dict(bg="door", max=_max("clasp", "worry", -60, 700, .92), hud=(1392.5, 6, None),
         face_ev=[(L_(2), "smug")], konto_ev=[(L_(2, 0.5), 492.5)],
         stick=[(L_(2, 0.3), "KAUTION BEZAHLT", "− 900 €", GREEN, 700, 420, 3)]),
    # 5 Tür, zweite Forderung
    dict(bg="door", max=_max("clasp", "shock", -60, 700, .92), hud=(492.5, 6, None),
         face_ev=[(L_(2), "deadpan")],
         stick=[(L_(1, 1.0), "MIETE + STROM", "570 €", RED_T, 700, 420, -3)]),
    # 6 Marathon-Start
    dict(bg="dark", card="clock", cardy=280, cargs=("MARATHON-STREAM", "STUNDE 1 / 12", "3 ZUSCHAUER: BOT, OMA, TROLL", LIME_T),
         max=_max("point", "joy", 330, 1090), hud=(492.5, 6, 3)),
    # 7 Zitrone
    dict(bg="dark", card="task", cardy=300, cargs=("MATHE_MO", "ISS EINE ZITRONE", "+10 €", CYAN_T),
         max=_max("hold", "worry", 330, 1090), hud=(492.5, 6, 4), face_ev=[(L_(1), "strain")], konto_ev=[(L_(1, 0.1), 502.5)]),
    # 8 Pizza
    dict(bg="dark", card="task", cardy=300, cargs=("PIZZA_PAUL", "PIZZA MIT BANANE UND KETCHUP", "+20 €", CYAN_T),
         max=_max("hold", "worry", 330, 1090), hud=(502.5, 6, 5), face_ev=[(L_(0, 2.6), "strain")], konto_ev=[(L_(0, 3.0), 522.5)]),
    # 9 Liegestütze
    dict(bg="dark", card="task", cardy=300, cargs=("CHAT", "20 LIEGESTÜTZE IM HOODIE", "+15 €", CYAN_T),
         max=_max("armsup", "strain", 330, 1060), hud=(522.5, 6, 6), konto_ev=[(L_(1, 2.0), 537.5)]),
    # 10 Laptop brennt
    dict(bg="dark", card="laptop", cardy=260, max=_max("handshead", "scream", 300, 1090, .66), hud=(537.5, 6, 6), reveal=[L_(1, 0.1)]),
    # 11 Pixel
    dict(bg="dark", card="chat", cardy=300, cargs=[("Max", "Wie alt bist du?", GREY_T), ("Pixel", "19. Und drei Viertel. Mach den Lüfter sauber, du Anfänger.", CYAN_T)],
         max=_max("shrug", "shock", 330, 1090), hud=(537.5, 6, 6), reveal=[L_(0, 0.2), L_(1, 0.1)], face_ev=[(L_(2), "deadpan")]),
    # 12 2 Uhr nachts, Kowalski
    dict(bg="door", card="banner", cardy=230, cargs=("02:00 UHR NACHTS", RED_T), max=_max("clasp", "worry", -60, 700, .92), hud=(537.5, 6, 7)),
    # 13 Sub von M_aus_Dortmund
    dict(bg="dark", card="alert", cardy=330, cargs=("M_AUS_DORTMUND", "hat 3 € abonniert", "+3 €", PURPLE_T),
         max=_max("point", "think", 330, 1060), hud=(537.5, 6, 7), konto_ev=[(0.5, 540.5)]),
    # 14 Ende
    dict(bg="dark", card="clock", cardy=280, cargs=("MARATHON GESCHAFFT", "STUNDE 12 / 12", "23 ZUSCHAUER", LIME_T),
         max=_max("shrug", "deadpan", 330, 1090), hud=(540.5, 6, 23), konto_ev=[(L_(0, 4.8), 565.0)],
         stick=[(L_(1, 0.0), "FEHLT NOCH", "5 €", RED_T, 700, 780, 3)]),
    # 15 A/B
    dict(bg="dark", card="poll", cardy=250, max=_max("shrug", "think", 330, 1290, .62), hud=(565.0, 6, None)),
]


def spec(i): return SPECS[i]


def konto(sp, s, lt, base):
    v = base
    for (te, tv) in sorted([(tref(s, t), val) for t, val in sp.get("konto_ev", [])]):
        if lt < te: break
        p = min(1.0, (lt - te) / 0.8); e = 1 - (1 - p) ** 3
        v = v + (tv - v) * e if p < 1 else tv
    return v


# ------------------------------------------------------------------ Karten
def _bill(img, y, n):
    c = Cv(W, 820)
    glass(c, 50, 10, W - 50, 800, LIME_T, r=40, ow=7)
    c.text((W / 2, 70), "ABRECHNUNG TAG 1", 46, LIME_T, f="blk")
    rows = [("♥ LIKES", "65 × 1 €", "65 €", RED_T), ("✎ KOMMENTARE", "20 × 2 €", "40 €", CYAN_T),
            ("➤ GETEILT", "144 × 5 €", "720 €", OR_T), ("★ FOLLOWER", "22 × 10 €", "220 €", LIME_T)]
    for i, (lbl, calc, val, col) in enumerate(rows[:min(n, 4)]):
        y0 = 120 + i * 130
        c.rect(80, y0, W - 80, y0 + 112, (14, 44, 56, 255), r=24, ow=4, oc=col)
        c.text((120, y0 + 38), lbl.replace("♥ ", "").replace("✎ ", "").replace("➤ ", "").replace("★ ", ""), 36, WHITE_T, anchor="lm", f="blk")
        c.text((120, y0 + 82), calc, 28, GREY_T, anchor="lm", f="bold")
        c.text((W - 120, y0 + 60), "+" + val, 54, col, anchor="rm", f="blk")
    if n >= 5:
        c.rect(80, 660, W - 80, 780, (14, 60, 40, 255), r=28, ow=6, oc=GREEN)
        c.text((120, 720), "SUMME", 40, WHITE_T, anchor="lm", f="blk")
        c.text((W - 120, 720), "+1.045 €", 74, GREEN, anchor="rm", f="blk")
    img.alpha_composite(c.out(), (0, y))


def _umfrage(img, y, p):
    c = Cv(W, 760)
    glass(c, 50, 10, W - 50, 740, LIME_T, r=40, ow=7)
    c.text((W / 2, 64), "LETZTE FOLGE", 34, GREY_T, f="bold")
    c.text((W / 2, 118), "IHR HABT ENTSCHIEDEN", 48, LIME_T, f="blk")
    for i, (key, lbl, pc, col, win) in enumerate((("A", "12 STUNDEN STREAMEN", 84, CYAN_T, True), ("B", "MAMA ANRUFEN", 16, OR_T, False))):
        y0 = 190 + i * 210
        c.rect(80, y0, W - 80, y0 + 180, (14, 44, 56, 255), r=30, ow=5, oc=col if win else (60, 100, 115, 255))
        c.ell(160, y0 + 90, 52, 52, col); c.text((160, y0 + 94), key, 64, OUT, f="blk")
        c.text((240, y0 + 52), lbl, 38, WHITE_T, anchor="lm", f="blk")
        bw = W - 80 - 240 - 160
        c.rect(240, y0 + 100, 240 + bw, y0 + 138, (8, 28, 36, 255), r=19)
        fw = max(8, int(bw * pc / 100 * p))
        c.rect(240, y0 + 100, 240 + fw, y0 + 138, col, r=19)
        c.text((W - 110, y0 + 118), f"{int(round(pc * p))} %", 52, col, anchor="rm", f="blk")
    c.text((120, 680), "44 STIMMEN", 30, GREY_T, anchor="lm", f="bold")
    c.rect(W - 380, 650, W - 90, 710, LIME_T, r=16); c.text((W - 235, 681), "GEWONNEN!", 32, OUT, f="blk")
    img.alpha_composite(c.out(), (0, y))


def _alert(img, y, args):
    name, txt, val, col = args
    c = Cv(W, 560)
    glass(c, 50, 10, W - 50, 540, col, r=44, ow=9)
    c.rect(50, 10, W - 50, 96, col, r=44); c.rect(50, 60, W - 50, 96, col)
    c.text((W / 2, 55), "NEUER ALERT!", 40, WHITE_T, f="blk")
    c.text((W / 2, 200), name, 72, LIME_T, f="blk")
    c.text((W / 2, 300), txt, 52, WHITE_T, f="blk")
    c.text((W / 2, 430), val, 100, GREEN, f="blk")
    img.alpha_composite(c.out(), (0, y))


def _task(img, y, args):
    who, txt, rew, col = args
    c = Cv(W, 620)
    glass(c, 50, 10, W - 50, 600, col, r=44, ow=8)
    c.text((W / 2, 70), "AUFGABE VON " + who, 38, GREY_T, f="blk")
    # Text auf zwei Zeilen
    words = txt.split(); lines = [" ".join(words[:len(words) // 2 or 1]), " ".join(words[len(words) // 2 or 1:])] if len(txt) > 16 else [txt]
    for k, ln in enumerate(lines):
        if ln: c.text((W / 2, 220 + k * 90 - (len(lines) - 1) * 45), ln, 66 if len(ln) < 18 else 54, WHITE_T, f="blk")
    c.rect(280, 430, W - 280, 560, (14, 60, 40, 255), r=30, ow=6, oc=GREEN)
    c.text((W / 2, 497), rew, 84, GREEN, f="blk")
    img.alpha_composite(c.out(), (0, y))


def _clock(img, y, args):
    t1, big, sub, col = args
    c = Cv(W, 560)
    glass(c, 50, 10, W - 50, 540, col, r=44, ow=8)
    c.text((W / 2, 80), t1, 44, GREY_T, f="blk")
    c.text((W / 2, 230), big, 88, col, f="blk")
    c.rect(120, 340, W - 120, 380, (8, 28, 36, 255), r=20, ow=3, oc=col)
    try:
        a, b = [int(x) for x in big.replace("STUNDE", "").split("/")]
        c.rect(124, 344, 124 + int((W - 248) * a / b), 376, col, r=16)
    except Exception: pass
    c.text((W / 2, 460), sub, 40, WHITE_T, f="blk")
    img.alpha_composite(c.out(), (0, y))


def _banner(img, y, args):
    txt, col = args
    c = Cv(W, 200)
    c.rect(60, 20, W - 60, 170, PANEL, r=34, ow=7, oc=col)
    c.text((W / 2, 95), txt, 62, col, f="blk")
    img.alpha_composite(c.out(), (0, y))


def _laptop(img, y, n):
    c = Cv(W, 800)
    glass(c, 50, 10, W - 50, 780, RED_T, r=44, ow=8)
    c.text((W / 2, 70), "LAPTOP · TEMPERATUR", 40, GREY_T, f="blk")
    c.text((W / 2, 190), "98 °C", 120, RED_T, f="blk")
    c.rect(110, 290, W - 110, 340, (8, 28, 36, 255), r=25, ow=3, oc=RED_T)
    c.rect(114, 294, W - 114, 336, RED_T, r=21)
    c.text((W / 2, 400), "⚠ ÜBERHITZUNG ⚠", 46, OR_T, f="blk")
    if n >= 1:
        c.rect(90, 470, W - 90, 740, (14, 44, 56, 255), r=30, ow=5, oc=CYAN_T)
        c.text((130, 520), "Pixel:", 38, CYAN_T, anchor="lm", f="blk")
        c.text((130, 600), "Hey Max! Dein Laptop brennt gleich!", 40, WHITE_T, anchor="lm", f="bold")
        c.text((130, 670), "Ich bin Pixel, ich helf dir!", 40, WHITE_T, anchor="lm", f="bold")
    img.alpha_composite(c.out(), (0, y))


def _chat(img, y, msgs, n):
    c = Cv(W, 800)
    glass(c, 60, 10, W - 60, 780, PURPLE_T, r=36, ow=6)
    c.rect(60, 10, W - 60, 90, PURPLE_T, r=36); c.rect(60, 60, W - 60, 90, PURPLE_T)
    c.text((W / 2, 52), "STREAM-CHAT", 34, WHITE_T, f="blk")
    yy = 150
    for who, msg, col in msgs[:n]:
        c.text((100, yy), who + ":", 36, col, anchor="lm", f="blk")
        words = msg.split(); lines = []; cur = ""
        for w_ in words:
            if len(cur + " " + w_) > 34: lines.append(cur); cur = w_
            else: cur = (cur + " " + w_).strip()
        lines.append(cur)
        for k, ln in enumerate(lines): c.text((100, yy + 52 + k * 48), ln, 38, WHITE_T, anchor="lm", f="bold")
        yy += 70 + 48 * len(lines) + 40
    img.alpha_composite(c.out(), (0, y))


def card_state(kind, sp, s, lt):
    if kind == "bill":
        n = 0
        ts = [L_(0, 0.1), L_(0, 1.7), L_(0, 3.2), L_(0, 5.25), L_(1, 0.1)]
        return sum(1 for t in ts if lt >= tref(s, t))
    if kind == "umfrage": return int(min(10, max(0, (lt - 0.3) / 0.8 * 10)))
    if kind in ("laptop", "chat"): return sum(1 for t in sp.get("reveal", []) if lt >= tref(s, t))
    return None


def draw_card(sp, state):
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0)); k = sp["card"]; y = sp["cardy"]; a = sp.get("cargs")
    if k == "bill": _bill(im, y, state)
    elif k == "umfrage": _umfrage(im, y, state / 10)
    elif k == "alert": _alert(im, y, a)
    elif k == "task": _task(im, y, a)
    elif k == "clock": _clock(im, y, a)
    elif k == "banner": _banner(im, y, a)
    elif k == "laptop": _laptop(im, y, state)
    elif k == "chat": _chat(im, y, a, state)
    elif k == "poll": card_poll(im, ["PIXEL ALS", "MOD EINSTELLEN"], ["KAI UM", "COLLAB BITTEN"], y)
    return im


# ------------------------------------------------------------------ SFX
def sfx(shots):
    ev = []
    for i, s in enumerate(shots):
        t0 = s["t0"]; sp = SPECS[i]
        if i > 0: ev.append((t0, "swish", 1.0))
        k = sp.get("card")
        if k in ("alert", "task", "clock", "umfrage", "poll", "laptop"): ev.append((t0 + 0.05, "whoosh", 0.8))
        for st in sp.get("stick", []): ev.append((t0 + tref(s, st[0]), "pop", 1.0))
        if k == "bill":
            for j, t in enumerate([L_(0, 0.1), L_(0, 1.7), L_(0, 3.2), L_(0, 5.25)]): ev.append((t0 + tref(s, t), "coin", 1.0))
            ev.append((t0 + tref(s, L_(1, 0.1)), "kaching", 1.0))
        if k == "alert": ev.append((t0 + 0.2, "kaching" if sp["cargs"][0] == "SAWIO862" else "bloop", 1.0))
        if k == "task":
            for (t, v) in sp.get("konto_ev", []): ev.append((t0 + tref(s, t), "kaching", 0.9))
        if k == "chat":
            for t in sp.get("reveal", []): ev.append((t0 + tref(s, t), "bloop", 1.0))
        if k == "laptop": ev.append((t0 + 0.1, "alert", 0.8)); ev.append((t0 + tref(s, L_(1, 0.1)), "bloop", 1.0))
        if k == "banner": ev.append((t0 + 0.05, "alert", 0.8)); ev.append((t0 + tref(s, L_(0, 0.1)), "impact", 0.7))
        if i == 3: ev.append((t0 + tref(s, L_(2, 0.5)), "kaching", 1.0))
        if i == 4: ev.append((t0 + tref(s, L_(2, 0.2)), "bwomp", 1.0))
        if i == 5: ev.append((t0 + 0.05, "impact", 0.8))
        if i == 12: ev.append((t0 + 0.5, "kaching", 0.8))
        if i == 13: ev.append((t0 + tref(s, L_(0, 4.8)), "kaching", 0.9)); ev.append((t0 + tref(s, L_(2, 0.0)), "impact", 0.8))
        if i == 14: ev.append((t0 + 0.05, "whoosh", 1.0)); ev.append((t0 + 1.6, "pop", 1.0))
    return ev
