# -*- coding: utf-8 -*-
"""Tag 1 rendern:  python render.py --frame 12.5 | --sheet | --video"""
import os, sys, math, json, re, subprocess, random
sys.path.insert(0, os.path.dirname(__file__))
import numpy as np
from PIL import Image, ImageDraw
import art
from art import *
import lines as LN, story

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "tag-01"))
AUD = os.path.join(ROOT, "audio")
FPS = 30
LEAD, GAP = 0.35, 0.22
SCENE_Y = 310                      # Szene beginnt unter dem HUD
SCENE_H = H - SCENE_Y

# ------------------------------------------------------------------ Zeilen laden
LINE = {}      # id -> dict(who, text, cap, dur, st, en, chars, cs, ce)


def _decode(path, af=None, sr=22050):
    cmd = ["ffmpeg", "-v", "error", "-i", path] + (["-af", af] if af else []) + ["-f", "f32le", "-ac", "1", "-ar", str(sr), "-"]
    return np.frombuffer(subprocess.run(cmd, capture_output=True).stdout, dtype=np.float32)


for lid, who, text, cap in LN.LINES:
    al = json.load(open(os.path.join(AUD, lid + ".json")))
    ch, cs, ce = al["characters"], al["character_start_times_seconds"], al["character_end_times_seconds"]
    i0 = 0
    if text.startswith("["):
        i0 = text.index("]") + 1
        while i0 < len(text) and text[i0] == " ":
            i0 += 1
    k = len(ch) - 1
    while k > 0 and ch[k].strip() == "":
        k -= 1
    mp3 = os.path.join(AUD, lid + ".mp3")
    LINE[lid] = dict(id=lid, who=who, text=text, cap=cap, st=cs[i0], en=ce[k], chars="".join(ch), cs=cs, ce=ce,
                     dur=ce[k] + 0.18, mp3=mp3)
    a = _decode(mp3, sr=16000)
    n = int(len(a) / 16000 * FPS) + 2
    a = np.concatenate([a, np.zeros(2000, dtype=np.float32)])
    rms = np.array([np.sqrt(np.mean(a[int(i * 16000 / FPS):int((i + 1) * 16000 / FPS) + 1] ** 2) + 1e-12) for i in range(n)])
    ref = np.percentile(rms, 92) + 1e-9
    LINE[lid]["env"] = rms / ref


def find_t(lid, sub):
    L = LINE[lid]
    i = L["chars"].find(sub)
    return L["cs"][i] if i >= 0 else 0.0


# ------------------------------------------------------------------ Zeitplan
SHOTS = []
t = 0.0
for sh in story.SHOTS:
    sh = dict(sh)
    cur = LEAD
    sh["lt"] = {}
    for lid in sh["lines"]:
        sh["lt"][lid] = cur
        cur += LINE[lid]["dur"] + GAP
    sh["t0"] = t

    def res(x, sh=sh):
        if isinstance(x, tuple):
            lid, off = x
            if isinstance(off, str):
                return sh["lt"][lid] + find_t(lid, off[1:])
            return sh["lt"][lid] + off
        return x
    sh["res"] = res
    sh["dur"] = cur - GAP + sh.get("hold", 0.5)
    SHOTS.append(sh)
    t += sh["dur"]
TOTAL = t
for sh in SHOTS:
    for L in sh["lines"]:
        LINE[L]["T0"] = sh["t0"] + sh["lt"][L]


def shot_at(T):
    for sh in SHOTS:
        if T < sh["t0"] + sh["dur"]:
            return sh
    return SHOTS[-1]


def mouth_of(who, T):
    for L in LINE.values():
        if L["who"] == who and L["T0"] <= T < L["T0"] + L["dur"]:
            i = int((T - L["T0"]) * FPS)
            e = L["env"][min(i, len(L["env"]) - 1)]
            return 2 if e > 0.62 else (1 if e > 0.2 else 0)
    return 0


def speaking(T):
    for L in LINE.values():
        if L["T0"] <= T < L["T0"] + L["dur"]:
            return L
    return None


# ------------------------------------------------------------------ Hilfen
def ease_out_back(p):
    p = max(0.0, min(1.0, p)); c1 = 1.70158; c3 = c1 + 1
    return 1 + c3 * (p - 1) ** 3 + c1 * (p - 1) ** 2


def paste_center(base, im, cx, cy, scale=1.0, alpha=1.0, rot=0.0):
    if scale <= 0.01 or alpha <= 0.01:
        return
    if scale != 1.0:
        im = im.resize((max(1, int(im.width * scale)), max(1, int(im.height * scale))), Image.BILINEAR)
    if rot:
        im = im.rotate(rot, Image.BICUBIC, expand=True)
    if alpha < 1.0:
        im = im.copy(); a = im.getchannel("A").point(lambda v: int(v * alpha)); im.putalpha(a)
    base.alpha_composite(im, (int(cx - im.width / 2), int(cy - im.height / 2)))


_oc = {}


def cached(key, fn):
    if key not in _oc:
        _oc[key] = fn()
    return _oc[key]


def pill(c, x0, y0, x1, y1, fill, ow=8, r=40):
    c.rect(x0, y0 + 8, x1, y1 + 8, (0, 0, 0, 90), r=r)
    c.rect(x0, y0, x1, y1, fill, r=r, ow=ow)


# ------------------------------------------------------------------ Overlays (statische Bilder)
def img_title():
    c = Cv(1000, 640)
    pill(c, 20, 20, 980, 600, NAVY + (255,), 10, 60)
    c.text((500, 130), "TAG 1 VON 100", 40, CYAN, f="blk")
    c.text((500, 270), "TRADER", 150, WHITE, f="blk", ow=10)
    c.text((500, 380), "oder", 56, VIOLET, f="blk")
    c.text((500, 490), "OBDACHLOS?", 128, (255, 90, 170), f="blk", ow=10)
    c.text((500, 568), "COMIC · SPIELGELD · KEIN FINANZRAT", 26, (170, 180, 230), f="bold")
    return c.out()


def img_mahnung():
    c = Cv(780, 600)
    c.rect(24, 30, 756, 580, (0, 0, 0, 90), r=14)
    c.rect(14, 14, 744, 560, (250, 247, 240, 255), r=14, ow=8)
    c.rect(14, 14, 744, 120, RED + (255,), r=14, ow=8)
    c.text((380, 68), "LETZTE MAHNUNG", 62, WHITE, f="blk")
    c.text((60, 180), "Mietrückstand: 3 Monate", 38, INK, anchor="lm", f="bold")
    c.text((380, 300), "1.260,00 €", 116, (190, 20, 50), f="blk")
    c.text((60, 420), "Frist: 100 Tage", 44, INK, anchor="lm", f="blk")
    c.text((60, 475), "danach Räumung", 34, (90, 90, 110), anchor="lm", f="bold")
    c.ell(620, 470, 90, 90, None, 10, RED)
    c.text((620, 470), "RÄUMUNG", 30, RED, f="blk")
    return c.out()


def img_versus():
    c = Cv(980, 270)
    pill(c, 10, 20, 460, 250, (30, 40, 110, 255), 8, 40)
    c.text((235, 70), "DEIN KONTO", 32, CYAN, f="blk")
    c.text((235, 150), "47,30 €", 76, MINT, f="blk")
    c.text((235, 215), "Spielgeld", 26, (170, 180, 230), f="bold")
    pill(c, 520, 20, 970, 250, (110, 20, 60, 255), 8, 40)
    c.text((745, 70), "MIETE OFFEN", 32, (255, 160, 190), f="blk")
    c.text((745, 150), "1.260 €", 76, WHITE, f="blk")
    c.text((745, 215), "Frist: 100 Tage", 26, (255, 190, 210), f="bold")
    c.text((490, 135), "≠", 70, GOLD, f="blk", ow=6)
    return c.out()


def img_goal():
    c = Cv(980, 330)
    pill(c, 10, 20, 970, 310, NAVY + (255,), 10, 50)
    c.text((490, 80), "ZIEL IN 100 TAGEN", 38, CYAN, f="blk")
    c.text((490, 170), "2.000.000 €", 112, GOLD, f="blk", ow=8)
    c.text((490, 258), "MULTIMILLIONÄR  oder  STRASSE", 36, WHITE, f="blk")
    return c.out()


def img_rule_row(i):
    rows = [("♥", "1 LIKE", "= 1 €", (255, 100, 130)), ("✎", "1 KOMMENTAR", "= 2 €", CYAN),
            ("➦", "1 TEILEN", "= 5 €", MINT), ("★", "1 FOLLOWER", "= 10 €", GOLD)]
    ic, lab, val, col = rows[i]
    c = Cv(940, 140)
    pill(c, 6, 10, 934, 126, NAVY_L + (255,), 8, 36)
    c.ell(80, 68, 46, 46, col + (255,), 6)
    c.text((80, 70), ic, 52, INK, f="mono")
    c.text((170, 68), lab, 52, WHITE, anchor="lm", f="blk")
    c.text((910, 68), val, 62, col, anchor="rm", f="blk")
    return c.out()


def img_rules_head():
    c = Cv(940, 170)
    pill(c, 6, 10, 934, 160, VIOLET_D + (255,), 8, 36)
    c.text((470, 58), "STORY-GELD FÜR DIE FOLGE", 46, WHITE, f="blk")
    c.text((470, 118), "ALLES SPIELGELD · KEIN ECHTES GELD", 32, GOLD, f="blk")
    return c.out()


def img_phone_frame():
    c = Cv(780, 1130)
    c.rect(20, 20, 760, 1110, (10, 10, 24, 255), r=80, ow=10)
    return c.out()


def img_guru_back():
    c = Cv(700, 1030)
    for y in range(1030):
        tt = y / 1030
        c.rect(0, y, 700, y + 1, (int(60 + 150 * tt), int(30 + 40 * tt), int(150 - 60 * tt), 255))
    c.rect(0, 0, 700, 90, (0, 0, 0, 150))
    c.rect(26, 24, 150, 64, RED + (255,), r=14)
    c.text((88, 45), "LIVE", 30, WHITE, f="blk")
    c.text((420, 45), "MARCO MOON · GURU-ACADEMY", 24, WHITE, f="blk")
    c.rect(0, 800, 700, 1030, (0, 0, 0, 120))
    return c.out()


def guru_overlay(lt, T):
    pf = cached("pf", img_phone_frame)
    out = []
    pr = ease_out_back(lt / 0.4)
    out.append((pf, 540, 930, pr, 1.0, 0))
    sc = cached("gb", img_guru_back)
    scr = sc.copy()
    g = art.guru_bust(mouth_of("guru", T))
    scr.alpha_composite(g, (70, 150 + int(6 * math.sin(T * 6))))
    # Kommentar-Blasen unten
    d = Cv(700, 220)
    msgs = [("Lisa", "WOW 🚀"), ("tim_trader", "Wie geht das?!")]
    for j, (n_, m_) in enumerate(msgs):
        d.rect(24, 12 + j * 96, 560, 92 + j * 96, (255, 255, 255, 230), r=34)
        d.text((52, 52 + j * 96), n_ + ":", 28, VIOLET_D, anchor="lm", f="blk")
        d.text((190 if j == 0 else 270, 52 + j * 96), m_.replace(" 🚀", " !!"), 30, INK, anchor="lm", f="bold")
    scr.alpha_composite(d.out(), (0, 790))
    out.append((scr, 540, 930, pr, 1.0, 0))
    return out


def img_price900():
    c = Cv(420, 300)
    pts = []
    for i in range(24):
        a = math.pi * 2 * i / 24
        r = 140 if i % 2 == 0 else 108
        pts.append((210 + math.cos(a) * r * 1.2, 150 + math.sin(a) * r))
    c.poly(pts, RED + (255,), 8, INK)
    c.text((210, 112), "KURS", 40, WHITE, f="blk")
    c.text((210, 182), "900 €", 92, WHITE, f="blk", ow=4)
    return c.out()


def img_cross():
    c = Cv(900, 640)
    c.line([(130, 70), (770, 570)], RED, 70)
    c.line([(770, 70), (130, 570)], RED, 70)
    c.rect(200, 250, 700, 410, (14, 12, 38, 255), r=30, ow=8, oc=RED)
    c.text((450, 330), "NEIN DANKE", 78, WHITE, f="blk")
    return c.out()


def img_opt(letter, title, stake, rows, col, risk):
    c = Cv(980, 400)
    pill(c, 10, 14, 970, 386, NAVY + (255,), 10, 50)
    c.ell(106, 106, 76, 76, col + (255,), 8)
    c.text((106, 110), letter, 110, INK, f="blk")
    c.text((210, 74), title, 60, WHITE, anchor="lm", f="blk")
    c.text((210, 142), stake, 44, col, anchor="lm", f="blk")
    for j, (sym, txt, cc) in enumerate(rows):
        c.text((60, 232 + j * 48), sym, 34, cc, anchor="lm", f="mono")
        c.text((110, 232 + j * 48), txt, 34, WHITE, anchor="lm", f="bold")
    c.rect(500, 300, 950, 366, (110, 20, 60, 255), r=22, ow=5)
    c.text((725, 334), risk, 30, WHITE, f="blk")
    return c.out()


OPT_A = lambda: img_opt("A", "BONKI KAUFEN", "30 € REIN (Spielgeld)",
                        [("▲", "Chance: bis +120 € Gewinn", MINT), ("▼", "Risiko: alles weg", RED)], CYAN, "VERLUST: RAUSWURF +15 %")
OPT_B = lambda: img_opt("B", "NUR ÜBEN", "10 € REIN (Spielgeld)",
                        [("▲", "Chance: kleiner Gewinn", MINT), ("▼", "Risiko: kleiner Verlust", RED)], GOLD, "VERLUST: RAUSWURF +5 %")


def img_poll_card(letter, title, sub, col):
    c = Cv(470, 560)
    pill(c, 8, 12, 462, 548, NAVY + (255,), 10, 50)
    c.ell(235, 130, 90, 90, col + (255,), 8)
    c.text((235, 134), letter, 130, INK, f="blk")
    c.text((235, 280), title, 52, WHITE, f="blk")
    c.text((235, 340), sub, 34, col, f="blk")
    c.rect(50, 410, 420, 450, (40, 50, 120, 255), r=20)
    c.text((235, 492), "? STIMMEN", 32, (170, 180, 230), f="blk")
    return c.out()


def img_endcard():
    c = Cv(980, 170)
    pill(c, 8, 12, 972, 158, VIOLET + (255,), 10, 60)
    c.text((490, 62), "SCHREIB  A  ODER  B", 62, WHITE, f="blk")
    c.text((490, 124), "IN DIE KOMMENTARE  ↓", 38, GOLD, f="blk")
    return c.out()


# ------------------------------------------------------------------ Trading-App (dynamisch)
_rnd = random.Random(11)
CANDLES = []
_p = 100.0
for i in range(26):          # Pump: erst flach, dann senkrecht nach oben
    o = _p
    drift = 1.5 if i < 10 else (9 + (i - 10) * 3.4)
    cl = o + drift + _rnd.uniform(-3, 4)
    hi = max(o, cl) + _rnd.uniform(1, 6); lo = min(o, cl) - _rnd.uniform(1, 5)
    CANDLES.append((o, hi, lo, cl)); _p = cl
for i in range(3):           # kleiner Wackler am Ende
    o = _p
    cl = o - (14 + i * 9)
    CANDLES.append((o, o + 4, cl - 5, cl)); _p = cl


def app_overlay(lt, T, sh):
    """Phone-UI mit Chart. lt = Zeit seit Shot-Start; n11 zeigt den Pump, n12 den Wackler."""
    n11 = sh["lt"]["n11"]; n12 = sh["lt"]["n12"]
    c = Cv(900, 1100, S=1)
    c.rect(10, 10, 890, 1090, (12, 14, 38, 255), r=46, ow=8)
    c.rect(10, 10, 890, 120, (24, 30, 80, 255), r=46)
    c.rect(10, 70, 890, 120, (24, 30, 80, 255))
    c.text((60, 66), "KursRakete", 40, CYAN, anchor="lm", f="blk")
    c.rect(640, 38, 860, 94, (70, 40, 160, 255), r=22)
    c.text((750, 66), "DEMO · SPIELGELD", 20, WHITE, f="blk")
    c.text((60, 170), "BONKI", 66, WHITE, anchor="lm", f="blk")
    c.text((60, 226), "Meme-Coin (erfunden)", 26, (160, 170, 230), anchor="lm", f="bold")
    # Fortschritt der Kerzen
    prog = max(0.0, min(1.0, (lt - n11 - 1.2) / 4.6))
    n_vis = 2 + int(prog * 24)
    if lt > n12 + 2.0:
        n_vis = 24 + min(3, int((lt - n12 - 2.0) / 0.5) + 1)
    n_vis = min(n_vis, len(CANDLES))
    vis = CANDLES[:n_vis]
    lo = min(v[2] for v in CANDLES) - 5; hi_ = max(v[1] for v in CANDLES) + 10
    def Y(v): return 960 - (v - lo) / (hi_ - lo) * 610
    for gy in range(360, 970, 120):
        c.line([(36, gy), (864, gy)], (40, 48, 100), 2)
    bw = 828 / len(CANDLES)
    for i, (o, h_, l_, cl) in enumerate(vis):
        x = 36 + i * bw + bw / 2
        col = MINT if cl >= o else RED
        c.line([(x, Y(h_)), (x, Y(l_))], col, 3)
        c.rect(x - bw * 0.32, Y(max(o, cl)), x + bw * 0.32, max(Y(min(o, cl)), Y(max(o, cl)) + 3), col)
    last = vis[-1][3]
    pct = (last - 100) / 100 * 100
    pct = min(pct, 412.0) if lt < n12 + 2.0 else min(412.0, pct)
    shown = max(0, int(pct * min(1, prog * 1.15))) if lt < n12 + 2.0 else int(380 - 40 * min(3, (lt - n12 - 2.0) / 0.5))
    down = lt > n12 + 2.0
    col = RED if down else MINT
    c.text((840, 170), f"{'▼' if down else '▲'} {shown:+d} %".replace("+-", "-") if shown else "+0 %", 74, col, anchor="rm", f="blk")
    c.text((840, 226), "HEUTE", 26, (160, 170, 230), anchor="rm", f="bold")
    if down:
        bl = int(T * 6) % 2
        c.text((450, 330), "!! WACKELT !!", 40, RED if bl else GOLD, f="blk")
    # Buttons
    c.rect(50, 990, 440, 1070, MINT + (255,), r=30, ow=6)
    c.text((245, 1030), "KAUFEN", 40, INK, f="blk")
    c.rect(460, 990, 850, 1070, (60, 66, 120, 255), r=30, ow=6)
    c.text((655, 1030), "VERKAUFEN", 36, WHITE, f="blk")
    return [(c.im.convert("RGBA"), 540, 880, ease_out_back(lt / 0.4), 1.0, 0)]


# ------------------------------------------------------------------ HUD
def fmt_eur(v):
    s = f"{v:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
    return s + " €"


def hud_state(sh, lt):
    k0, r0 = story.START["konto"], story.START["rw"]
    # Werte aus vorherigen Shots
    for s in SHOTS:
        for (te, v) in s.get("hud", []):
            tabs = s["t0"] + s["res"](te)
            if tabs < sh["t0"] + lt - 0.8 - 1e-9 and s is not sh:
                k0 = v.get("konto", k0); r0 = v.get("rw", r0)
    rd, kd, flash = r0, k0, 0
    for (te, v) in sh.get("hud", []):
        te = sh["res"](te)
        if lt >= te:
            p = min(1.0, (lt - te) / 0.8); e = 1 - (1 - p) ** 3
            if "rw" in v:
                rd = r0 + (v["rw"] - r0) * e; flash = 1 if p < 1 else 0
            if "konto" in v:
                kd = k0 + (v["konto"] - k0) * e
    return kd, rd, flash


def draw_hud(base, tag, kd, rd, flash, T):
    key = (round(kd, 2), int(round(rd)), flash, int(T * 8) % 2 if flash else 0)
    def mk():
        c = Cv(W, 300)
        c.rect(26, 26, 620, 276, (20, 28, 80, 255), r=44, ow=9, oc=CYAN)
        c.text((56, 66), f"TAG {tag} VON 100", 26, CYAN, anchor="lm", f="blk")
        c.text((590, 66), "SPIELGELD-KONTO · NICO", 20, (170, 180, 230), anchor="rm", f="blk")
        c.text((56, 140), fmt_eur(kd), 78, WHITE, anchor="lm", f="blk")
        c.rect(56, 204, 590, 238, (10, 12, 40, 255), r=17)
        prog = max(0.015, min(1.0, kd / story.GOAL))
        c.rect(58, 206, 58 + 530 * prog, 236, MINT + (255,), r=15)
        c.text((323, 221), "ZIEL 2.000.000 €", 20, WHITE, f="blk")
        oc = RED if flash and key[3] else VIOLET
        sx = 5 * math.sin(T * 50) if rd >= 70 else 0
        c.rect(640 + sx, 26, 1054 + sx, 276, (90, 20, 90, 255), r=44, ow=9, oc=oc)
        c.text((672 + sx, 66), "RAUSWURF-RISIKO", 24, (255, 190, 230), anchor="lm", f="blk")
        c.text((1020 + sx, 146), f"{int(round(rd))} %", 84, WHITE, anchor="rm", f="blk")
        c.rect(672 + sx, 204, 1022 + sx, 238, (40, 8, 50, 255), r=17)
        c.rect(674 + sx, 206, 674 + sx + max(6, 346 * min(1, rd / 100)), 236, (255, 90, 170, 255) if rd < 70 else RED + (255,), r=15)
        return c.out()
    img = cached(("hud", key), mk) if len(_oc) < 4000 else mk()
    base.alpha_composite(img, (0, 0))


FOOT = None


def draw_footer(base):
    global FOOT
    if FOOT is None:
        c = Cv(W, 70)
        c.rect(0, 0, W, 70, (8, 8, 28, 235))
        c.text((540, 36), "COMIC · SPIELGELD · KEIN FINANZRAT · KI-STIMME", 27, (190, 200, 255), f="blk")
        FOOT = c.out()
    base.alpha_composite(FOOT, (0, H - 70))


# ------------------------------------------------------------------ Untertitel
def parse_cap(cap):
    words = []
    hl = False
    for tok in cap.split(" "):
        h = hl or tok.startswith("*")
        if tok.startswith("*"):
            hl = True
        if tok.count("*") and (tok.endswith("*") or tok.rstrip(".,!?:;").endswith("*")):
            hl = False
        words.append((tok.replace("*", ""), h))
    return words


def chunk(words, maxw=4, maxc=24):
    out, cur = [], []
    for w in words:
        if cur and (len(cur) >= maxw or sum(len(x[0]) + 1 for x in cur) + len(w[0]) > maxc):
            out.append(cur); cur = []
        cur.append(w)
    if cur:
        out.append(cur)
    return out


CAPS = []   # (t0, t1, who, chunk)
for sh in SHOTS:
    for lid in sh["lines"]:
        L = LINE[lid]
        chunks = chunk(parse_cap(L["cap"]))
        tot = sum(sum(len(w[0]) + 1 for w in c_) for c_ in chunks)
        a = L["T0"] + L["st"]; b = L["T0"] + L["en"]
        pos = 0
        for c_ in chunks:
            ln_ = sum(len(w[0]) + 1 for w in c_)
            t0 = a + (b - a) * pos / tot; t1 = a + (b - a) * (pos + ln_) / tot
            CAPS.append((max(0, t0 - 0.1), t1 + (0.25 if c_ is chunks[-1] else 0.0), L["who"], c_))
            pos += ln_

CAPCOL = {"nico": WHITE, "kessler": (255, 150, 205), "guru": GOLD}


def draw_caption(base, T):
    for (a, b, who, ch) in CAPS:
        if a <= T < b:
            break
    else:
        return
    d = ImageDraw.Draw(base)
    size = 76
    while True:
        f = font("blk", size)
        ws = [d.textlength(w + " ", font=f) for w, _ in ch]
        total = sum(ws) - d.textlength(" ", font=f)
        if total <= 960 or size < 40:
            break
        size -= 4
    x = (W - total) / 2
    y = 1655
    d.rounded_rectangle([x - 28, y - size * 0.75, x + total + 28, y + size * 0.75], 30, fill=(8, 8, 28, 190))
    for (w, hl), wd in zip(ch, ws):
        col = CYAN if hl else CAPCOL.get(who, WHITE)
        d.text((x, y), w, font=f, fill=col, anchor="lm", stroke_width=6, stroke_fill=INK)
        x += wd


# ------------------------------------------------------------------ Frame
def actor_img(a, T, sh):
    key = a["key"]
    face = a.get("face", "neutral")
    mouth = mouth_of({"nico": "nico", "kessler": "kessler"}[key], T)
    blink = ((T + (0.7 if key == "nico" else 1.9)) % 3.4) < 0.13
    if mouth and face == "neutral":
        pass
    if a["fig"] == "nico":
        im = art.nico(a.get("pose", "idle"), face, mouth, blink)
    else:
        im = art.kessler(a.get("pose", "hold"), face, mouth, blink)
    if a.get("crop"):
        im = im.crop((0, 0, im.width, a["crop"]))
    sc = a.get("scale", 1.0)
    if sc != 1.0:
        im = im.resize((int(im.width * sc), int(im.height * sc)), Image.BILINEAR)
    return im, mouth


def render_frame(T):
    sh = shot_at(T)
    lt = T - sh["t0"]
    scene = art.get_bg(sh["bg"]).copy()
    # Zeichen
    for a in sh["actors"]:
        if "show_from" in a and lt < sh["res"](a["show_from"]):
            continue
        im, mouth = actor_img(a, T, sh)
        bob = 5 * math.sin(T * 5.0) + (6 * mouth if mouth else 0)
        sx = 0
        for (ts, mag) in sh.get("shake", []):
            if 0 <= lt - ts < 1.6:
                sx += mag * 14 * math.sin(lt * 70) * (1 - (lt - ts) / 1.6)
        if a["key"] == "nico" and a.get("pose") in ("up", "head"):
            bob += 4 * math.sin(T * 9)
        scene.alpha_composite(im, (int(a["x"] + sx), int(a["y"] - SCENE_Y - bob)))
    # Kamera
    z0, z1 = sh.get("cam", (1.0, 1.0))
    z = z0 + (z1 - z0) * min(1.0, lt / sh["dur"])
    if z != 1.0:
        cw, ch_ = W / z, SCENE_H / z
        x0 = (W - cw) / 2; y0 = (SCENE_H - ch_) * 0.55
        scene = scene.crop((int(x0), int(y0), int(x0 + cw), int(y0 + ch_))).resize((W, SCENE_H), Image.BILINEAR)
    frame = Image.new("RGBA", (W, H), (10, 10, 30, 255))
    frame.alpha_composite(scene, (0, SCENE_Y))
    # Overlays
    draw_overlays(frame, sh, lt, T)
    kd, rd, fl = hud_state(sh, lt)
    draw_hud(frame, 1, kd, rd, fl, T)
    draw_caption(frame, T)
    draw_footer(frame)
    return frame.convert("RGB")


def draw_overlays(frame, sh, lt, T):
    for o in sh["ov"]:
        t0 = sh["res"](o["t"]); ot = lt - t0
        if ot < 0 or ot > o["d"]:
            continue
        k = o["k"]
        fade_out = min(1.0, (o["d"] - ot) / 0.35) if o["d"] < 30 else 1.0
        pr = ease_out_back(ot / 0.4)
        if k == "title":
            paste_center(frame, cached("title", img_title), 540, 860, pr, fade_out)
        elif k == "mahnung":
            sh_ = 1 + 0.03 * math.sin(ot * 30) * max(0, 1 - ot * 2.5)
            paste_center(frame, cached("mahn", img_mahnung), 560, 880, pr * sh_, fade_out, -4)
        elif k == "versus":
            paste_center(frame, cached("vs", img_versus), 540, 490, pr, fade_out)
        elif k == "goal":
            paste_center(frame, cached("goal", img_goal), 540, 500, pr, fade_out)
        elif k == "rules":
            paste_center(frame, cached("rh", img_rules_head), 540, 440, ease_out_back(ot / 0.4), fade_out)
            anchors = ["@Like", "@Kommentar", "@Teilen", "@Follower"]
            for i, an in enumerate(anchors):
                ta = sh["res"](("n08", an)) - t0 - 0.1
                if ot >= ta:
                    paste_center(frame, cached(("rr", i), lambda i=i: img_rule_row(i)), 540, 640 + i * 150, ease_out_back((ot - ta) / 0.35), fade_out)
        elif k == "guru":
            for (im, cx, cy, sc, al, rot) in guru_overlay(ot, T):
                if ot > 0:
                    paste_center(frame, im, cx, cy + 20, sc, al, rot)
        elif k == "price900":
            paste_center(frame, cached("p900", img_price900), 800, 1180, pr, fade_out, 8)
        elif k == "cross":
            paste_center(frame, cached("cross", img_cross), 540, 900, pr, fade_out)
        elif k == "app":
            for (im, cx, cy, sc, al, rot) in app_overlay(lt - t0, T, sh):
                paste_center(frame, im, 600, 810, sc * 0.82, al, rot)
        elif k == "optA":
            paste_center(frame, cached("oa", OPT_A), 540, 560, pr, 1.0)
        elif k == "optB":
            paste_center(frame, cached("oa", OPT_A), 540, 560, 1.0, 1.0)
            paste_center(frame, cached("ob", OPT_B), 540, 990, pr, 1.0)
        elif k == "poll":
            pulse = 1 + 0.025 * math.sin(T * 6)
            paste_center(frame, cached("pa", lambda: img_poll_card("A", "BONKI KAUFEN", "30 € REIN", CYAN)), 290, 760, pr * pulse, 1.0)
            paste_center(frame, cached("pb", lambda: img_poll_card("B", "NUR ÜBEN", "10 € REIN", GOLD)), 790, 760, pr * (2 - pulse), 1.0)
        elif k == "endcard":
            paste_center(frame, cached("end", img_endcard), 540, 1260, ease_out_back(ot / 0.4) * (1 + 0.02 * math.sin(T * 6)), 1.0)


# ------------------------------------------------------------------ Audio
SR = 44100


def _load44(path, af=None):
    cmd = ["ffmpeg", "-v", "error", "-i", path] + (["-af", af] if af else []) + ["-f", "f32le", "-ac", "2", "-ar", str(SR), "-"]
    a = np.frombuffer(subprocess.run(cmd, capture_output=True).stdout, dtype=np.float32)
    return a.reshape(-1, 2)


def _env(n, a=0.004, dec=0.2, cur=3.0):
    tt = np.arange(n) / SR
    return np.minimum(1, tt / max(a, 1e-4)) * np.exp(-tt / dec * cur / 3)


def sfx_knock():
    n = int(0.22 * SR); tt = np.arange(n) / SR
    f = 160 * np.exp(-tt * 18) + 70
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * _env(n, 0.002, 0.07) + np.random.RandomState(1).randn(n) * 0.25 * _env(n, 0.001, 0.015)
    return x * 0.9


def sfx_thud():
    n = int(0.5 * SR); tt = np.arange(n) / SR
    x = np.sin(2 * np.pi * np.cumsum(90 * np.exp(-tt * 6) + 38) / SR) * _env(n, 0.002, 0.2) + np.random.RandomState(2).randn(n) * 0.2 * _env(n, 0.001, 0.03)
    return x


def sfx_whoosh():
    n = int(0.5 * SR); r = np.random.RandomState(3).randn(n)
    b = np.cumsum(r); b -= np.convolve(b, np.ones(200) / 200, "same")
    tt = np.arange(n) / SR
    return b / (np.abs(b).max() + 1e-9) * np.sin(np.pi * tt / 0.5) ** 2 * 0.5


def sfx_pop():
    n = int(0.16 * SR); tt = np.arange(n) / SR
    return np.sin(2 * np.pi * np.cumsum(520 + 700 * np.exp(-tt * 40)) / SR) * _env(n, 0.002, 0.07) * 0.5


def sfx_ping():
    n = int(0.7 * SR); tt = np.arange(n) / SR
    return (np.sin(2 * np.pi * 1320 * tt) + 0.4 * np.sin(2 * np.pi * 1980 * tt)) * _env(n, 0.002, 0.3) * 0.35


def sfx_cash():
    n = int(0.9 * SR); out = np.zeros(n)
    for k, (f, t0) in enumerate([(1568, 0.0), (2093, 0.09)]):
        m = int(0.6 * SR); tt = np.arange(m) / SR
        s = np.sin(2 * np.pi * f * tt) * _env(m, 0.002, 0.25)
        i = int(t0 * SR); out[i:i + m] += s[:n - i] * 0.4
    return out


def sfx_buzz():
    n = int(0.55 * SR); tt = np.arange(n) / SR
    return np.sign(np.sin(2 * np.pi * 110 * tt)) * 0.28 * _env(n, 0.003, 0.4, 1.5)


def sfx_alarm():
    n = int(0.7 * SR); tt = np.arange(n) / SR
    f = 600 + 300 * (np.sin(2 * np.pi * 4 * tt) > 0)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.22 * _env(n, 0.005, 0.5, 1.2)


def sfx_rise():
    n = int(3.2 * SR); tt = np.arange(n) / SR
    f = 300 * np.exp(tt * 0.62)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.16 * np.minimum(1, tt / 0.3) * np.minimum(1, (3.2 - tt) / 0.2)


def sfx_wobble():
    n = int(1.6 * SR); tt = np.arange(n) / SR
    f = 700 * np.exp(-tt * 0.9) * (1 + 0.1 * np.sin(2 * np.pi * 9 * tt))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.2 * np.minimum(1, (1.6 - tt) / 0.3)


def sfx_pad_low():
    n = int(2.8 * SR); tt = np.arange(n) / SR
    return (np.sin(2 * np.pi * 55 * tt) + 0.5 * np.sin(2 * np.pi * 82.4 * tt)) * 0.15 * np.sin(np.pi * tt / 2.8)


SFX = {"knock": sfx_knock, "thud": sfx_thud, "whoosh": sfx_whoosh, "pop": sfx_pop, "ping": sfx_ping, "cash": sfx_cash,
       "buzz": sfx_buzz, "alarm": sfx_alarm, "rise": sfx_rise, "wobble": sfx_wobble, "pad_low": sfx_pad_low}


def music(total):
    """Ruhiges Lo-Fi-Beet: Moll-Akkorde + weicher Beat, sehr leise unter den Stimmen."""
    n = int(total * SR); tt = np.arange(n) / SR
    out = np.zeros(n)
    chords = [(110, 130.8, 164.8), (87.3, 110, 130.8), (98, 123.5, 146.8), (82.4, 98, 123.5)]
    bar = 60 / 84 * 4
    for i, ch in enumerate(chords * int(total / (bar * 4) + 2)):
        a, b = int(i * bar * SR), int((i + 1) * bar * SR)
        if a >= n: break
        m = min(b, n) - a; t2 = np.arange(m) / SR
        s = sum(np.sin(2 * np.pi * f * t2) + 0.3 * np.sin(2 * np.pi * f * 2 * t2) for f in ch) / 3
        out[a:a + m] += s * 0.5 * np.minimum(1, t2 / 0.4) * np.minimum(1, (bar - t2) / 0.5)
    beat = 60 / 84
    for k in range(int(total / beat) + 1):
        a = int(k * beat * SR)
        if a >= n: break
        m = min(int(0.2 * SR), n - a); t2 = np.arange(m) / SR
        if k % 2 == 0:
            out[a:a + m] += np.sin(2 * np.pi * np.cumsum(120 * np.exp(-t2 * 25) + 45) / SR) * np.exp(-t2 * 14) * 0.9
        else:
            out[a:a + m] += np.random.RandomState(k).randn(m) * np.exp(-t2 * 40) * 0.12
    return out * 0.11


def mix_audio(path):
    n = int((TOTAL + 0.5) * SR)
    buf = np.zeros((n, 2))
    m = music(TOTAL + 0.5)
    fade = np.minimum(1, (TOTAL + 0.5 - np.arange(n) / SR) / 1.5)
    buf += (m * fade)[:, None]
    afs = {"nico": None, "kessler": "highpass=f=200,lowpass=f=2800,volume=0.95",      # durch die Tuer
           "guru": "highpass=f=250,lowpass=f=4200,acompressor"}                         # Handy-Lautsprecher
    for sh in SHOTS:
        for lid in sh["lines"]:
            L = LINE[lid]
            seg = _load44(L["mp3"], afs.get(L["who"]))
            seg = seg / (np.abs(seg).max() + 1e-9) * 0.88
            i = int(L["T0"] * SR)
            buf[i:i + len(seg)] += seg[:n - i]
        for (te, name) in sh.get("sfx", []):
            x = SFX[name]()
            i = int((sh["t0"] + sh["res"](te)) * SR)
            if 0 <= i < n:
                buf[i:i + len(x)] += (x[:n - i] * (0.55 if name != "knock" else 0.7))[:, None]
    buf = np.tanh(buf * 0.95)
    pcm = (buf * 32767).astype("<i2")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "s16le", "-ar", str(SR), "-ac", "2", "-i", "-", path], input=pcm.tobytes(), check=True)


# ------------------------------------------------------------------ Video
def _work(f):
    return render_frame(f / FPS).tobytes()


def make_video(out):
    from multiprocessing import Pool
    n = int(TOTAL * FPS)
    wav = os.path.join(ROOT, "mix.wav")
    mix_audio(wav)
    tmp = os.path.join(ROOT, "_video.mp4")
    p = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                          "-i", wav, "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k",
                          "-shortest", "-movflags", "+faststart", out], stdin=subprocess.PIPE)
    with Pool(4) as pool:
        for i, b in enumerate(pool.imap(_work, range(n), chunksize=6)):
            p.stdin.write(b)
            if i % 300 == 0:
                print(f"{i}/{n}", flush=True)
    p.stdin.close(); p.wait()
    print("fertig", out, f"{TOTAL:.1f}s")


if __name__ == "__main__":
    a = sys.argv[1:]
    SCR = "/tmp/claude-0/-home-user-spiel/db5039bd-84c4-5899-ad84-c8c8a4cf3054/scratchpad"
    if a and a[0] == "--frame":
        render_frame(float(a[1])).save(os.path.join(SCR, f"f_{a[1]}.png"))
    elif a and a[0] == "--sheet":
        # ein Standbild pro Shot (Mitte der ersten Zeile + 1 s)
        ims = []
        for sh in SHOTS:
            ims.append(render_frame(min(sh["t0"] + sh["dur"] - 0.2, sh["t0"] + LEAD + 2.2)).resize((360, 640)))
        cols = 7; rows = (len(ims) + cols - 1) // cols
        sheet = Image.new("RGB", (cols * 360, rows * 640))
        for i, im in enumerate(ims):
            sheet.paste(im, ((i % cols) * 360, (i // cols) * 640))
        sheet.save(os.path.join(SCR, "sheet.png"))
    elif a and a[0] == "--video":
        make_video(os.path.join(ROOT, "tag-01.mp4"))
    else:
        print(f"Gesamtlaenge {TOTAL:.1f}s")
        for sh in SHOTS:
            print(sh["id"], f"{sh['t0']:.1f}", f"{sh['dur']:.1f}")
