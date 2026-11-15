# -*- coding: utf-8 -*-
"""STREAMER ODER OBDACHLOS? - Standbilder (Pillow). Neue Optik: Neon-Lime/Cyan/Orange auf Nachtblau-Teal.
Aufruf:  python src/stills.py 1          -> streamer/tag-01/stills/*.png + sheet.png
         python src/stills.py design     -> streamer/design/*.png
"""
import os, sys, math
sys.path.insert(0, os.path.dirname(__file__))
from gfx import *

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
BG0, BG1 = (6, 20, 28), (12, 46, 58)
PANEL = (7, 24, 32, 235)
LIME_T = (198, 255, 61, 255); CYAN_T = (25, 227, 255, 255); OR_T = (255, 122, 47, 255); RED_T = (255, 72, 60, 255)
WHITE_T = (250, 252, 252, 255); GREY_T = (140, 170, 180, 255)


def eur(v):
    s = f"{abs(v):,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
    if abs(v) >= 10000: s = f"{abs(v):,.0f}".replace(",", ".")
    return ("-" if v < 0 else "") + s + " €"


# ---------------------------------------------------------------- Hintergruende
def bg_dark():
    c = Cv(W, H, S=1, bg=BG0 + (255,))
    vgrad(c, 0, H, BG0, BG1)
    for x in range(0, W, 90):
        c.rect(x, 0, x + 2, H, (20, 64, 78, 255))
    for y in range(0, H, 90):
        c.rect(0, y, W, y + 2, (20, 64, 78, 255))
    for i in range(10):
        for j in range(18):
            x, y = 60 + i * 110 + (j % 2) * 55, 60 + j * 110
            c.text((x, y), "€", 34, (22, 74, 90, 255), f="blk")
    return c.out().convert("RGB")


def bg_room(mold=True, night=True, desk=True):
    c = Cv(W, H)
    c.rect(0, 0, W, H, (24, 52, 62, 255))                       # Wand (fleckig-graublau)
    for i in range(0, W, 108):
        c.rect(i, 0, i + 4, 1560, (20, 46, 56, 255))
    if mold:
        for (x, y, r) in ((880, 300, 70), (940, 360, 48), (60, 1380, 60), (120, 1420, 36), (980, 1450, 54)):
            c.ell(x, y, r, r * .8, (38, 70, 62, 255))
    c.rect(0, 1560, W, H, (58, 62, 70, 255))                     # Linoleum
    for i in range(0, W, 140):
        c.rect(i, 1560, i + 3, H, (46, 50, 58, 255))
    c.rect(0, 1546, W, 1572, (15, 33, 41, 255))
    # Fenster mit Neon-Stadt
    c.rect(70, 300, 420, 790, (6, 12, 38, 255), r=18, ow=10)
    for (x, y, w, h, col) in ((90, 520, 70, 250, (14, 24, 70)), (170, 440, 80, 330, (18, 30, 84)), (260, 560, 70, 210, (14, 24, 70)), (330, 480, 70, 290, (18, 30, 84))):
        c.rect(x, y, x + w, y + h, col + (255,))
        for yy in range(y + 16, y + h - 10, 36):
            for xx in range(x + 12, x + w - 14, 26):
                if (xx * yy) % 3: c.rect(xx, yy, xx + 10, yy + 14, (255, 226, 120, 255) if (xx + yy) % 2 else (25, 227, 255, 255))
    c.rect(200, 350, 280, 380, (255, 60, 120, 255), r=6); c.text((240, 365), "BAR", 22, WHITE, f="blk")
    c.line([(245, 300), (245, 790)], 8, OUT); c.line([(70, 545), (420, 545)], 8, OUT)
    # Matratze auf dem Boden (rechts)
    c.rect(640, 1460, 1140, 1560, (210, 214, 224, 255), r=18, ow=10)
    c.rect(655, 1430, 800, 1478, (245, 248, 250, 255), r=18, ow=8)
    # Glühbirne ohne Schirm
    c.line([(760, 0), (760, 150)], 6, OUT); c.ell(760, 170, 24, 28, (255, 238, 170, 255), ow=7)
    # Kartons links
    c.rect(20, 1290, 260, 1556, (186, 132, 76, 255), r=6, ow=9); c.line([(20, 1340), (260, 1340)], 6, OUT)
    c.rect(90, 1160, 300, 1296, (200, 148, 90, 255), r=6, ow=9); c.text((195, 1228), "MAX", 34, OUT, f="blk")
    return c.out().convert("RGB")


def bg_desk():
    """Setup-Ecke: Karton-Tisch, kaputter Laptop, Handy auf Dosen, Taschenlampe."""
    c = Cv(W, H)
    c.rect(0, 0, W, H, (24, 52, 62, 255))
    for i in range(0, W, 108):
        c.rect(i, 0, i + 4, 1560, (20, 46, 56, 255))
    c.rect(0, 1560, W, H, (58, 62, 70, 255)); c.rect(0, 1546, W, 1572, (15, 33, 41, 255))
    # Karton-Tisch
    c.rect(120, 1110, 960, 1560, (190, 138, 82, 255), r=8, ow=10)
    c.rect(120, 1110, 960, 1170, (212, 160, 100, 255), r=8, ow=10)
    c.text((540, 1380), "↑ OBEN ↑   BANANEN", 40, (150, 100, 56, 255), f="bold")
    # Laptop (Riss im Display)
    c.poly([(330, 1110), (700, 1110), (740, 1090), (370, 1090)], (60, 66, 78, 255), ow=7)
    c.rect(360, 800, 720, 1090, (30, 34, 44, 255), r=14, ow=10)
    c.rect(378, 818, 702, 1072, (14, 36, 52, 255), r=6)
    c.text((540, 920), "TWITCH", 46, (160, 110, 255, 255), f="blk")
    c.text((540, 990), "6 FPS", 38, (255, 72, 60, 255), f="blk")
    c.line([(520, 818), (560, 900), (520, 960), (590, 1072)], 5, (230, 240, 250, 255), cap=False)   # Riss
    # Handy-Kamera auf Dosen
    for x in (770, 836):
        c.rect(x, 990, x + 56, 1110, (170, 175, 185, 255), r=10, ow=8)
    c.rect(750, 790, 880, 996, (24, 26, 36, 255), r=18, ow=9); c.ell(815, 822, 9, 9, (80, 90, 120, 255))
    # Taschenlampe als Ringlicht
    c.rect(180, 940, 250, 1110, (120, 126, 140, 255), r=14, ow=8)
    c.poly([(170, 940), (260, 940), (300, 880), (130, 880)], (255, 226, 140, 255), ow=8)
    c.poly([(210, 880), (130, 560), (500, 650), (330, 880)], (255, 240, 170, 60))
    # Kopfhörer-Kabel
    c.line([(900, 1110), (960, 1230), (900, 1340)], 6, (240, 240, 240, 255))
    # Labels
    def lab(x, y, tx, col, side="L"):
        c.rect(x, y, x + 330, y + 70, PANEL, r=12, ow=5, oc=col[:3] + (255,))
        c.text((x + 165, y + 35), tx, 28, col, f="bold")
    lab(20, 700, "LAPTOP · BJ 2014", LIME_T); lab(690, 650, "KAMERA = HANDY", CYAN_T)
    lab(20, 1030, "RINGLICHT = LAMPE", OR_T)
    return c.out().convert("RGB")


def bg_door():
    c = Cv(W, H)
    c.rect(0, 0, W, H, (24, 52, 62, 255))
    for i in range(0, W, 108): c.rect(i, 0, i + 4, 1560, (20, 46, 56, 255))
    c.rect(0, 1560, W, H, (58, 62, 70, 255)); c.rect(0, 1546, W, 1572, (15, 33, 41, 255))
    c.rect(540, 280, 1030, 1560, (6, 14, 18, 255), r=10, ow=12)      # Tuer offen, dunkel
    # Silhouette Vermieterin mit Schluesselbund
    c.ell(790, 720, 80, 96, (14, 26, 32, 255)); c.poly([(690, 800), (890, 800), (950, 1560), (630, 1560)], (14, 26, 32, 255))
    c.ell(790, 640, 90, 70, (14, 26, 32, 255))      # Dutt
    c.poly([(740, 700), (760, 680), (760, 700)], (255, 240, 120, 255)); c.poly([(820, 700), (840, 680), (820, 700)], (255, 240, 120, 255))
    c.line([(930, 1060), (990, 1180)], 8, (190, 190, 200, 255)); c.ell(995, 1195, 26, 26, (200, 200, 210, 255), ow=6)
    return c.out().convert("RGB")


def _face(c, x, y, r, skin, brow=(40, 30, 28, 255), mouth="flat", shades=False, glasses=False, sweat=False):
    c.ell(x, y, r, r * 1.12, skin, ow=4)
    if shades:
        c.rect(x - r * .8, y - r * .28, x + r * .8, y + r * .12, (16, 16, 20, 255), r=8)
    else:
        c.ell(x - r * .38, y - r * .1, r * .13, r * .15, (20, 20, 24, 255)); c.ell(x + r * .38, y - r * .1, r * .13, r * .15, (20, 20, 24, 255))
        c.line([(x - r * .6, y - r * .42), (x - r * .18, y - r * .36)], 4, brow); c.line([(x + r * .18, y - r * .36), (x + r * .6, y - r * .42)], 4, brow)
    if glasses:
        c.ell(x - r * .38, y - r * .1, r * .3, r * .3, None, ow=3, oc=(30, 30, 36, 255)); c.ell(x + r * .38, y - r * .1, r * .3, r * .3, None, ow=3, oc=(30, 30, 36, 255))
    if mouth == "flat": c.line([(x - r * .3, y + r * .5), (x + r * .3, y + r * .5)], 4, (120, 60, 56, 255))
    elif mouth == "open": c.ell(x, y + r * .55, r * .22, r * .18, (120, 40, 44, 255))
    elif mouth == "smirk": c.line([(x - r * .3, y + r * .5), (x + r * .1, y + r * .55), (x + r * .34, y + r * .4)], 4, (120, 60, 56, 255))
    if sweat: c.ell(x + r * 1.0, y - r * .1, r * .14, r * .22, (140, 210, 255, 255), ow=2)


def bg_court():
    c = Cv(W, H)
    c.rect(0, 0, W, H, (58, 38, 26, 255))
    for x in range(0, W, 120):                                   # Holztaefelung
        c.rect(x + 8, 330, x + 112, 1540, (74, 48, 32, 255), r=6, ow=4, oc=(40, 26, 18, 255))
    c.rect(0, 1540, W, H, (44, 34, 30, 255)); c.rect(0, 1530, W, 1552, (30, 22, 18, 255))     # Boden
    for i in range(0, W, 140): c.rect(i, 1552, i + 4, H, (36, 28, 24, 255))
    # Schild GERICHT mit Waage
    c.rect(380, 118, 700, 200, (212, 170, 70, 255), r=20, ow=6, oc=(120, 84, 24, 255)); c.text((540, 160), "GERICHT", 54, (60, 36, 8, 255), f="blk")
    for cx in ():                                                  # (Waagen entfernt, HUD verdeckt sie)
        G = (212, 170, 70, 255)
        c.line([(cx, 70), (cx, 190)], 8, G); c.line([(cx - 40, 190), (cx + 40, 190)], 10, G); c.line([(cx - 60, 96), (cx + 60, 96)], 8, G)
        for dx in (-60, 60):
            c.line([(cx + dx, 96), (cx + dx - 18, 140)], 4, G); c.line([(cx + dx, 96), (cx + dx + 18, 140)], 4, G); c.rect(cx + dx - 26, 140, cx + dx + 26, 152, G, r=6)
    # Richterin hinter der Bank (Mitte)
    c.poly([(380, 1040), (400, 840), (540, 810), (680, 840), (700, 1040)], (22, 22, 30, 255), ow=5)       # Robe
    c.poly([(500, 830), (540, 920), (580, 830)], (245, 245, 250, 255), ow=4)                              # Kragen
    c.ell(540, 760, 84, 40, (110, 96, 92, 255)); c.ell(540, 700, 40, 34, (110, 96, 92, 255), ow=4)         # Haare + Dutt
    _face(c, 540, 770, 62, (238, 196, 168, 255), glasses=True, mouth="flat")
    # Richterbank
    c.rect(220, 930, 860, 1110, (98, 64, 40, 255), r=12, ow=8, oc=(40, 26, 18, 255)); c.rect(250, 960, 830, 1090, (84, 54, 34, 255), r=8, ow=4, oc=(40, 26, 18, 255))
    c.rect(400, 1000, 680, 1050, (212, 170, 70, 255), r=10, ow=4, oc=(120, 84, 24, 255)); c.text((540, 1026), "RICHTERIN DR. FINK", 26, (60, 36, 8, 255), f="blk")
    c.rect(700, 905, 760, 930, (120, 78, 44, 255), r=6, ow=4); c.rect(716, 880, 744, 906, (150, 100, 58, 255), r=4, ow=4)   # Hammer
    c.line([(760, 918), (810, 880)], 8, (150, 100, 58, 255))
    # Goat (links, Anzug, ruhig)
    c.poly([(50, 1120), (70, 880), (250, 880), (270, 1120)], (28, 40, 74, 255), ow=5); c.poly([(130, 880), (160, 960), (190, 880)], (240, 240, 245, 255), ow=3); c.poly([(150, 900), (160, 1000), (170, 900)], (200, 50, 50, 255), ow=3)
    c.ell(160, 820, 74, 40, (28, 22, 20, 255)); _face(c, 160, 830, 56, (214, 164, 126, 255), mouth="smirk")
    c.rect(30, 1096, 310, 1150, (98, 64, 40, 255), r=8, ow=5, oc=(40, 26, 18, 255)); c.text((170, 1124), "ANWALT GOAT", 24, (235, 215, 180, 255), f="blk")
    # Chad (rechts, geschniegelt, schwitzt)
    c.poly([(810, 1120), (830, 880), (1010, 880), (1030, 1120)], (60, 60, 70, 255), ow=5); c.poly([(890, 880), (920, 960), (950, 880)], (240, 240, 245, 255), ow=3); c.poly([(910, 900), (920, 1000), (930, 900)], (255, 150, 40, 255), ow=3)
    c.ell(920, 806, 78, 46, (245, 205, 90, 255), ow=4); _face(c, 920, 832, 56, (232, 168, 120, 255), shades=True, mouth="open", sweat=True)
    c.rect(780, 1096, 1060, 1150, (98, 64, 40, 255), r=8, ow=5, oc=(40, 26, 18, 255)); c.text((920, 1124), "CHAD", 24, (235, 215, 180, 255), f="blk")
    return c.out().convert("RGB")


BGS = {"court": bg_court, "dark": bg_dark, "room": bg_room, "desk": bg_desk, "door": bg_door}
_bg = {}
def get_bg(n):
    if n not in _bg: _bg[n] = BGS[n]()
    return _bg[n]


# ---------------------------------------------------------------- UI-Bausteine
def glass(c, x0, y0, x1, y1, col=CYAN_T, r=26, ow=5, fill=PANEL):
    c.rect(x0 + 6, y0 + 8, x1 + 6, y1 + 8, (0, 0, 0, 110), r=r)
    c.rect(x0, y0, x1, y1, fill, r=r, ow=ow, oc=col)


def hud(img, konto, days, tag, live=None):
    """Neu: schmale Glasleiste. Links KONTO (Lime), Mitte TAG, rechts RAUSWURF-Countdown mit Pips (Orange)."""
    c = Cv(W, 260)
    glass(c, 24, 20, 470, 150, LIME_T)
    c.text((52, 52), "KONTO", 22, GREY_T, anchor="lm", f="bold")
    col = LIME_T if konto >= 0 else RED_T
    c.text((52, 108), eur(konto), 52, col, anchor="lm", f="blk")
    glass(c, 486, 20, 600, 150, (60, 120, 140, 255))
    c.text((543, 60), "TAG", 22, GREY_T, f="bold"); c.text((543, 106), str(tag), 54, WHITE_T, f="blk")
    glass(c, 616, 20, 1056, 150, OR_T if days > 3 else RED_T)
    c.text((644, 52), "RAUSWURF IN", 22, GREY_T, anchor="lm", f="bold")
    c.text((644, 106), f"{days} TAG" + ("E" if days != 1 else ""), 52, OR_T if days > 3 else RED_T, anchor="lm", f="blk")
    for i in range(7):
        on = i < days
        c.rect(886 + i * 24, 76, 886 + i * 24 + 16, 124, (OR_T if days > 3 else RED_T) if on else (30, 62, 74, 255), r=5)
    if live is not None:
        c.rect(24, 168, 214, 224, (255, 40, 70, 255), r=14, ow=5)
        c.ell(54, 196, 9, 9, WHITE); c.text((140, 197), "LIVE", 34, WHITE, f="blk")
        glass(c, 228, 168, 440, 224, (60, 120, 140, 255), r=14)
        c.ell(256, 196, 8, 8, CYAN_T)
        c.text((276, 197), f"{live} ZUSCHAUER", 24, WHITE_T, anchor="lm", f="blk")
    img.alpha_composite(c.out(), (0, 0))


def caption(img, parts, y=1520, who="max"):
    """parts: Liste (Text, highlight?)"""
    d = ImageDraw.Draw(img)
    size = 84
    col = WHITE if who == "max" else (CYAN if who in ("chat", "pixel") else (255, 140, 66))
    while True:
        f = font("blk", size)
        ws = [d.textlength(t + " ", font=f) for t, _ in parts]
        tot = sum(ws) - d.textlength(" ", font=f)
        if tot <= 980 or size < 40: break
        size -= 4
    x = (W - tot) / 2
    for (t, hl), w in zip(parts, ws):
        d.text((x, y), t, font=f, fill=GOLD if hl else col, anchor="lm", stroke_width=11, stroke_fill=OUT)
        x += w


def put_max(img, pose, face, prop=None, x=190, y=800, scale=1.0, flip=False):
    s = sprite(pose, face, None, False, prop)
    if scale != 1.0: s = s.resize((int(s.width * scale), int(s.height * scale)), Image.LANCZOS)
    if flip: s = s.transpose(Image.FLIP_LEFT_RIGHT)
    img.alpha_composite(s, (int(x), int(y)))


def new_frame(bg):
    return get_bg(bg).convert("RGBA")


def tag_banner(img, text, y=300, col=LIME_T):
    c = Cv(W, 200)
    c.rect(60, 20, W - 60, 170, PANEL, r=34, ow=6, oc=col)
    c.text((W / 2, 95), text, 62, col, f="blk")
    img.alpha_composite(c.out(), (0, y))


# ---------------------------------------------------------------- Karten
def card_rule(img, y=260):
    c = Cv(W, 760)
    glass(c, 60, 10, W - 60, 740, LIME_T, r=40, ow=7)
    c.text((W / 2, 80), "SO BEZAHLT IHR MEINE MIETE", 46, LIME_T, f="blk")
    rows = [("♥", "1 LIKE", "1 €", RED_T), ("✎", "1 KOMMENTAR", "2 €", CYAN_T), ("➤", "1 TEILEN", "5 €", OR_T), ("★", "1 FOLLOWER", "10 €", LIME_T)]
    for i, (ic, lbl, val, col) in enumerate(rows):
        y0 = 140 + i * 142
        c.rect(100, y0, W - 100, y0 + 118, (14, 44, 56, 255), r=26, ow=4, oc=col)
        c.ell(170, y0 + 59, 38, 38, col, ow=0)
        if ic == "♥": c.text((170, y0 + 62), "♥", 44, OUT, f="bold")
        elif ic == "★": c.text((170, y0 + 62), "★", 44, OUT, f="bold")
        elif ic == "✎":
            c.rect(150, y0 + 42, 190, y0 + 68, OUT, r=8); c.poly([(160, y0 + 66), (156, y0 + 82), (174, y0 + 66)], OUT)
        else:
            c.poly([(152, y0 + 38), (192, y0 + 59), (152, y0 + 80), (160, y0 + 59)], OUT)
        c.text((240, y0 + 60), lbl, 48, WHITE_T, anchor="lm", f="blk")
        c.text((W - 140, y0 + 60), "= " + val, 56, col, anchor="rm", f="blk")
    img.alpha_composite(c.out(), (0, y))


def card_goal(img, y=260):
    c = Cv(W, 780)
    glass(c, 60, 10, W - 60, 760, CYAN_T, r=40, ow=7)
    c.text((W / 2, 80), "MEIN ZIEL", 46, GREY_T, f="blk")
    c.text((W / 2, 200), "2.000.000 €", 120, LIME_T, f="blk")
    c.text((W / 2, 300), "IN 100 TAGEN", 64, WHITE_T, f="blk")
    c.rect(120, 380, W - 120, 430, (14, 44, 56, 255), r=25, ow=4, oc=CYAN_T)
    c.rect(124, 384, 150, 426, LIME_T, r=21)
    c.text((W / 2, 480), "47,50 €  →  2.000.000 €", 40, GREY_T, f="bold")
    c.text((W / 2, 580), "Das ist 42.105-mal so viel.", 44, WHITE_T, f="blk")
    c.text((W / 2, 660), "Mathe war nie mein Fach.", 40, OR_T, f="bold")
    img.alpha_composite(c.out(), (0, y))


def card_kaution(img, y=260):
    c = Cv(W, 640)
    glass(c, 60, 10, W - 60, 620, RED_T, r=40, ow=7)
    c.text((W / 2, 70), "MIETVERTRAG · § 4", 36, GREY_T, f="bold")
    c.text((W / 2, 170), "KAUTION", 90, WHITE_T, f="blk")
    c.text((W / 2, 290), "900 €", 140, RED_T, f="blk")
    c.text((W / 2, 410), "FÄLLIG: FREITAG", 58, WHITE_T, f="blk")
    c.text((W / 2, 490), "Sonst ist der Vertrag ungültig.", 38, GREY_T, f="bold")
    c.text((W / 2, 560), "Unterschrift: Fr. Kowalski", 30, GREY_T, f="bold")
    img.alpha_composite(c.out(), (0, y))


def card_chat(img, msgs, y=300, viewers=1):
    c = Cv(W, 900)
    glass(c, 60, 10, W - 60, 880, (160, 110, 255, 255), r=36, ow=6)
    c.rect(60, 10, W - 60, 90, (160, 110, 255, 255), r=36); c.rect(60, 60, W - 60, 90, (160, 110, 255, 255))
    c.text((W / 2, 52), "STREAM-CHAT", 34, WHITE_T, f="blk")
    yy = 130
    for who, msg, col in msgs:
        c.text((100, yy), who + ":", 36, col, anchor="lm", f="blk")
        c.text((100, yy + 52), msg, 38, WHITE_T, anchor="lm", f="bold")
        yy += 150
    img.alpha_composite(c.out(), (0, y))


def card_poll(img, a, b, y=250, pa=None, pb=None):
    c = Cv(W, 1100)
    glass(c, 50, 10, W - 50, 1080, LIME_T, r=44, ow=8)
    c.text((W / 2, 85), "DU ENTSCHEIDEST!", 56, LIME_T, f="blk")
    c.text((W / 2, 145), "Schreib A oder B in die Kommentare", 34, GREY_T, f="bold")
    for i, (key, txt, col) in enumerate((("A", a, CYAN_T), ("B", b, OR_T))):
        y0 = 210 + i * 420
        c.rect(90, y0, W - 90, y0 + 380, (14, 44, 56, 255), r=34, ow=6, oc=col)
        c.ell(190, y0 + 190, 70, 70, col); c.text((190, y0 + 194), key, 90, OUT, f="blk")
        for k, line in enumerate(txt):
            c.text((300, y0 + 190 - (len(txt) - 1) * 36 + k * 72), line, 50, WHITE_T if k else col, anchor="lm", f="blk")
    c.text((W / 2, 1050), "Mehrheit gewinnt · nächste Folge morgen", 30, GREY_T, f="bold")
    img.alpha_composite(c.out(), (0, y))


def sticker(img, label, val, col, x=540, y=560, rot=-4):
    c = Cv(620, 190)
    c.rect(10, 10, 610, 180, (7, 24, 32, 255), r=30, ow=7, oc=col)
    c.text((310, 62), label, 30, GREY_T, f="bold"); c.text((310, 128), val, 70, col, f="blk")
    im = c.out().rotate(rot, expand=True, resample=Image.BICUBIC)
    img.alpha_composite(im, (int(x - im.width / 2), int(y - im.height / 2)))


def slam(img, l1, l2, y=700):
    c = Cv(W, 460)
    c.text((W / 2, 130), l1, 120, WHITE, ow=14, f="blk")
    c.text((W / 2, 300), l2, 88, GOLD, ow=14, f="blk")
    im = c.out().rotate(-3, resample=Image.BICUBIC)
    img.alpha_composite(im, (0, y))


# ---------------------------------------------------------------- Tag 1
def t1_frames():
    F = {}
    # 01 Hook
    im = new_frame("room"); put_max(im, "hold", "shock", "auszug", x=190, y=640, scale=1.0)
    hud(im, 47.50, 7, 1); caption(im, [("ICH HAB", False), ("47,50 €", True), ("ÜBRIG.", False)], y=1600); F["01_hook"] = im
    # 02 Titel
    im = new_frame("dark"); slam(im, "STREAMER", "ODER OBDACHLOS?", y=560)
    put_max(im, "armsup", "scream", None, x=300, y=1060, scale=0.62); hud(im, 47.50, 7, 1); F["02_titel"] = im
    # 03 Bude
    im = new_frame("room"); put_max(im, "shrug", "deadpan", None, x=190, y=640, scale=1.0)
    sticker(im, "EINZIMMERWOHNUNG", "18 m² · 450 €", CYAN_T, x=540, y=380, rot=-3)
    hud(im, 47.50, 7, 1); caption(im, [("MEIN", False), ("PALAST.", True)], y=1600); F["03_bude"] = im
    # 04 Setup
    im = new_frame("desk"); put_max(im, "point", "smug", None, x=330, y=1090, scale=0.62)
    sticker(im, "SETUP-LEVEL", "1 / 7", OR_T, x=700, y=420, rot=3)
    hud(im, 47.50, 7, 1); caption(im, [("MEIN", False), ("STREAMER-SETUP.", True)], y=1650); F["04_setup"] = im
    # 05 Vermieterin
    im = new_frame("door"); put_max(im, "clasp", "worry", None, x=-60, y=700, scale=0.92)
    hud(im, 47.50, 7, 1); caption(im, [("DIE", False), ("KAUTION.", True), ("900 €.", True)], y=1640, who="mama"); F["05_vermieterin"] = im
    # 06 Kaution
    im = new_frame("dark"); card_kaution(im, 260)
    put_max(im, "handshead", "scream", None, x=300, y=1000, scale=0.7); hud(im, 47.50, 7, 1)
    caption(im, [("BIS", False), ("FREITAG.", True)], y=1700); F["06_kaution"] = im
    # 07 Ziel
    im = new_frame("dark"); card_goal(im, 260)
    put_max(im, "point", "smug", None, x=330, y=1060, scale=0.65); hud(im, 47.50, 7, 1)
    caption(im, [("ODER ICH WERDE", False), ("MULTIMILLIONÄR.", True)], y=1760); F["07_ziel"] = im
    # 08 Regeln
    im = new_frame("dark"); card_rule(im, 260)
    put_max(im, "phone", "joy", None, x=330, y=1060, scale=0.65); hud(im, 47.50, 7, 1)
    caption(im, [("IHR SEID", False), ("MEIN GEHALT.", True)], y=1760); F["08_regeln"] = im
    # 09 Stream live
    im = new_frame("desk"); put_max(im, "hold", "worry", None, x=330, y=1090, scale=0.62)
    hud(im, 47.50, 7, 1, live=1); caption(im, [("EIN", False), ("ZUSCHAUER.", True)], y=1650); F["09_live"] = im
    # 10 Chat
    im = new_frame("dark")
    card_chat(im, [("bot_7731", "KAUFE FOLLOWER!!! 0,99€", GREY_T), ("Oma_Inge_62", "Bist du der Junge aus Nr. 4?", CYAN_T), ("Troll_Tom", "Aufgeben. Jetzt.", RED_T)], y=300)
    put_max(im, "handshead", "scream", None, x=300, y=1090, scale=0.66); hud(im, 47.50, 7, 1, live=3)
    caption(im, [("DAS IST", False), ("MEIN CHAT.", True)], y=1780, who="chat"); F["10_chat"] = im
    # 11 Cliffhanger Zaehler
    im = new_frame("room"); put_max(im, "point", "shock", None, x=190, y=640, scale=1.0)
    hud(im, 47.50, 6, 1); sticker(im, "ZUSCHAUER", "3", CYAN_T, x=700, y=380, rot=3)
    caption(im, [("ICH BRAUCHE", False), ("GELD.", True), ("SOFORT.", True)], y=1600); F["11_cliff"] = im
    # 12 A/B
    im = new_frame("dark"); card_poll(im, ["12 STUNDEN", "NONSTOP STREAMEN"], ["MAMA ANRUFEN", "UM GELD BITTEN"], y=250)
    put_max(im, "shrug", "think", None, x=330, y=1290, scale=0.62); hud(im, 47.50, 6, 1); F["12_ab"] = im
    return F


def sheet(frames, path, cols=4, scale=0.3):
    names = list(frames)
    w, h = int(W * scale), int(H * scale)
    rows = (len(names) + cols - 1) // cols
    sh = Image.new("RGB", (cols * (w + 8) + 8, rows * (h + 8) + 8), (3, 10, 14))
    for i, n in enumerate(names):
        t = frames[n].convert("RGB").resize((w, h), Image.LANCZOS)
        sh.paste(t, (8 + (i % cols) * (w + 8), 8 + (i // cols) * (h + 8)))
    sh.save(path)


def design():
    out = os.path.join(ROOT, "design"); os.makedirs(out, exist_ok=True)
    # Charakterbogen
    faces = ["shock", "worry", "deadpan", "scream", "smug", "think", "joy", "sarcasm", "strain", "beg"]
    sh = Image.new("RGB", (5 * 330 + 20, 2 * 560 + 120), BG0)
    d = ImageDraw.Draw(sh)
    d.text((20, 18), "MAX · Streamer oder obdachlos?  (Headset mit Klebeband, Taper Fade + Buzzcut, orange Hoodie)", font=font("blk", 30), fill=LIME_T[:3])
    for i, f in enumerate(faces):
        s = sprite("idle", f, None, False, None).resize((330, 637), Image.LANCZOS)
        s = s.crop((0, 0, 330, 560))
        sh.paste(s, (10 + (i % 5) * 330, 80 + (i // 5) * 560), s)
        d.text((10 + (i % 5) * 330 + 165, 80 + (i // 5) * 560 + 540), f.upper(), font=font("bold", 24), fill=GREY_T[:3], anchor="mm")
    sh.save(os.path.join(out, "max_gesichter.png"))
    # Farbpalette
    pal = [("NACHT", (6, 20, 28)), ("PANEL", (7, 24, 32)), ("LIME", (198, 255, 61)), ("CYAN", (25, 227, 255)),
           ("ORANGE", (255, 122, 47)), ("ROT", (255, 72, 60)), ("TWITCH-LILA", (160, 110, 255)), ("WEISS", (250, 252, 252))]
    im = Image.new("RGB", (1080, 330), BG0); d = ImageDraw.Draw(im)
    for i, (n, c) in enumerate(pal):
        x = 20 + (i % 4) * 262; y = 20 + (i // 4) * 150
        d.rounded_rectangle([x, y, x + 240, y + 130], 20, fill=c, outline=(60, 120, 140), width=3)
        d.text((x + 14, y + 100), n + "  #%02X%02X%02X" % c, font=font("bold", 20), fill=(0, 0, 0) if sum(c) > 380 else (255, 255, 255))
    im.save(os.path.join(out, "farben.png"))
    # Profilbild
    p = Image.new("RGB", (1080, 1080), BG0); c = Cv(1080, 1080, S=1, bg=BG0 + (255,))
    for r in range(540, 0, -30):
        t = r / 540; c.ell(540, 540, r, r, tuple(int(BG1[k] * (1 - t) + (30, 120, 100)[k] * t) for k in range(3)) + (255,))
    p = c.out().convert("RGBA")
    s = sprite("idle", "joy", None, False, None)
    s = s.crop((60, 0, 640, 660)).resize((900, 1024), Image.LANCZOS)
    p.alpha_composite(s, (90, 50))
    c2 = Cv(1080, 1080); c2.ell(540, 540, 530, 530, None, ow=14, oc=LIME_T)
    p.alpha_composite(c2.out(), (0, 0))
    p.convert("RGB").save(os.path.join(out, "profilbild_max.png"))
    rund = Image.new("RGBA", (1080, 1080), (0, 0, 0, 0)); m = Image.new("L", (1080, 1080), 0)
    ImageDraw.Draw(m).ellipse([4, 4, 1076, 1076], fill=255); rund.paste(p, (0, 0), m)
    rund.resize((360, 360), Image.LANCZOS).save(os.path.join(out, "profilbild_max_rund_vorschau.png"))
    print("design ->", out)


if __name__ == "__main__":
    arg = sys.argv[1] if len(sys.argv) > 1 else "1"
    if arg == "design":
        design()
    if arg == "1":
        F = t1_frames()
        out = os.path.join(ROOT, "tag-01", "stills"); os.makedirs(out, exist_ok=True)
        for n, im in F.items(): im.convert("RGB").save(os.path.join(out, n + ".png"))
        sheet(F, os.path.join(out, "_uebersicht.png"))
        print(len(F), "Standbilder ->", out)
