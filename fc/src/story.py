# -*- coding: utf-8 -*-
"""Story-Daten fuer FC GRAETSCHE (Tag 1-2).
Eine Quelle -> Skripte, ElevenLabs-Texte, SFX-Listen und Render-Timeline.
Zeilenformat: (wer, gesprochener Text mit ElevenLabs-Tags, Untertitel mit *Highlight*)
Es gibt nur EINE Stimme: Max (Erzaehler, Praesident/Gruender des Vereins).
"""
import json, os, re

SERIES = "FC GRÄTSCHE"
CLUB = "FC Grätsche"
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))

VOICES = {"max": ("max", "Max (19): junger Mann, schnell, begeistert, trocken-ironisch, Storyteller direkt in die Kamera (dieselbe Stimme wie bei OBDACHLOS ODER MILLIONÄR)")}

EINTRITT = 3     # Euro pro Fan und Heimspiel


def L(who, say, cap=None):
    plain = re.sub(r"\[[^\]]*\]", "", say)
    plain = re.sub(r"\s+", " ", plain).strip()
    return {"who": who, "say": say, "cap": cap or plain}


def community():
    """Echte Zahlen aus community.json (vom Nutzer gepflegt: Fans = Follower je Tag)."""
    p = os.path.join(ROOT, "community.json")
    d = json.load(open(p, encoding="utf-8")) if os.path.exists(p) else {}
    return d


def fans_of(tag, default):
    d = community().get("fans", {})
    return int(d.get(str(tag), default))


def likes_of(tag, default):
    d = community().get("likes", {})
    return int(d.get(str(tag), default))


def lvl(fans, full=150):
    return max(0.0, min(1.0, fans / full))


def act(n, x, y, s=0.55, **kw):
    a = dict(n=n, x=x, y=y, s=s)
    a.update(kw)
    return a


# ----------------------------------------------------------------- TAG 1
def tag1():
    H0 = {"fans": 0, "kasse": 250, "liga": 0.02}
    team_x = {"sabine": 140, "kalle": 340, "oemer": 540, "tim": 740, "jonas": 940}
    lineup = [act(n, x, 1760, 0.62, hl=hl) for (n, x), hl in zip(team_x.items(), (["l1", "l2"], ["l3", "l4"], ["l2", "l3"], ["l4", "l5"], ["l4", "l5"]))]
    # hl-Fenster pro Spieler werden unten explizit gesetzt
    lineup = [
        act("sabine", 125, 1800, 0.8, hl=[("l0#4", "l1")]),
        act("kalle", 335, 1800, 0.8, hl=[("l2#4", "l3")]),
        act("oemer", 545, 1800, 0.8, hl=[("l1#1", "l2")]),
        act("tim", 755, 1800, 0.8),
        act("jonas", 965, 1800, 0.8),
    ]
    return {
        "tag": 1, "title": "Die Gründung",
        "hud0": H0,
        "shots": [
            {"id": "t1s1", "bg": "acker", "hud": H0,
             "char": dict(pose="pointcam", face="joy", y=840),
             "slam": ["FC GRÄTSCHE", "VEREIN GEGRÜNDET"],
             "ov": [dict(kind="headline", t="l1#1", until="l2", y=640, lines=[("1 FOLLOW", WHITE_), ("= 1 FAN", GREEN_)])],
             "sfx": [(0.0, "Schiedsrichter-Pfiff, laut und kurz, dann Stadion-Jubel, 2 Sekunden"),
                     (0.5, "Kurzer Comedy-Stinger: Trompete 'Ta-da', 1 Sekunde")],
             "lines": [
                 L("max", "[excited] Ich habe heute einen Fußballverein gegründet.",
                   "ICH HABE HEUTE EINEN *FUSSBALLVEREIN* GEGRÜNDET."),
                 L("max", "Jeder neue Follower wird ein Fan und steht auf unserer Tribüne.",
                   "JEDER NEUE *FOLLOWER* WIRD EIN *FAN* UND STEHT AUF UNSERER *TRIBÜNE.*"),
             ]},
            {"id": "t1s2", "bg": "acker", "hud": H0,
             "char": dict(pose="hold", face="smug", prop="ball", y=980, scale=0.9),
             "ov": [dict(kind="profile", t=0.1, until="l1", y=560, fans=0),
                    dict(kind="fans", t="l1#1", n0=0, n1=0, col="r", y=720, count=0.1)],
             "sfx": [("l0", "Wellblech-Tür quietscht, dann ein einzelner Hund bellt in der Ferne"),
                     ("l1#1", "Trauriges Posaunen-'Wah-wah-wah'")],
             "lines": [
                 L("max", "Willkommen beim FC Grätsche. Kreisklasse C, ein Kartoffelacker und ein Vereinsheim aus Wellblech.",
                   "WILLKOMMEN BEIM *FC GRÄTSCHE.* KREISKLASSE C, EIN *KARTOFFELACKER* UND EIN VEREINSHEIM AUS WELLBLECH."),
                 L("max", "[deadpan] Meine Fans? Null. Nur ich. Der Präsident.",
                   "MEINE FANS? *NULL.* NUR ICH. DER *PRÄSIDENT.*"),
             ]},
            {"id": "t1s3", "bg": "huegel", "hud": H0,
             "char": None, "actors": lineup,
             "ov": [dict(kind="tag", t="l0#4", until="l1", x=260, y=1240, name="SABINE", role="TORFRAU · 58", num=1),
                    dict(kind="tag", t="l1#1", until="l2", x=545, y=1240, name="ÖMER", role="STURM · PIZZABOTE", num=9),
                    dict(kind="tag", t="l2#4", until="l3", x=335, y=1240, name="KALLE", role="ABWEHR · 120 KILO", num=5)],
             "crowd": dict(level=0.0),
             "sfx": [("l0", "Gemurmel auf einem Fußballplatz, leise, dann ein kleines Akkordeon-Motiv"),
                     ("l1#1", "Moped knattert vorbei, Hupe, 1 Sekunde"),
                     ("l2#4", "Schwere Schritte in Gummistiefeln durch Matsch, 2 Schläge")],
             "lines": [
                 L("max", "Das ist unsere Mannschaft. Im Tor: Sabine, achtundfünfzig, Fleischereifachverkäuferin.",
                   "DAS IST UNSERE MANNSCHAFT. IM TOR: *SABINE,* 58, FLEISCHEREIFACHVERKÄUFERIN."),
                 L("max", "Im Sturm: Ömer, Pizzabote. Schneller als sein Moped.",
                   "IM STURM: *ÖMER,* PIZZABOTE. SCHNELLER ALS SEIN *MOPED.*"),
                 L("max", "In der Abwehr: Kalle. Hundertzwanzig Kilo. [laughs] In Gummistiefeln.",
                   "IN DER ABWEHR: *KALLE.* 120 KILO. IN *GUMMISTIEFELN.*"),
             ]},
            {"id": "t1s4", "bg": "cl", "hud": H0,
             "char": dict(pose="armsup", face="joy", y=1230, scale=0.55),
             "ov": [dict(kind="headline", t="l0#2", until="l1", y=620, lines=[("UNSER ZIEL:", WHITE_), ("CHAMPIONS", GOLD_), ("LEAGUE", GOLD_)])],
             "sfx": [("l0#2", "Champions-League-artige Hymne, Chor und Pauken, 3 Sekunden, episch"),
                     ("l1", "Stadion-Jubel, kurz")],
             "lines": [
                 L("max", "Unser Ziel: die Champions League.",
                   "UNSER ZIEL: DIE *CHAMPIONS LEAGUE.*"),
                 L("max", "[whispers] In hundert Tagen.", "IN *100 TAGEN.*"),
             ]},
            {"id": "t1s5", "bg": "huegel", "hud": H0,
             "char": dict(pose="idle", face="deadpan", y=1020, scale=0.8),
             "crowd": dict(level=0.0),
             "ov": [dict(kind="headline", t=0.3, until="l0#5", y=660, lines=[("MORGEN:", WHITE_), ("1. SPIEL", GOLD_)]),
                    dict(kind="fans", t="l0#8", n0=0, n1=0, col="r", y=780, count=0.1)],
             "sfx": [("l0", "Anstoß-Pfiff und Trommel-Wirbel, kurz"),
                     ("l0#8", "Einzelne Grille zirpt, Windgeräusch, peinliche Stille")],
             "lines": [
                 L("max", "[deadpan] Morgen steigt unser erstes Spiel. Aber die Tribüne? Komplett leer.",
                   "MORGEN STEIGT UNSER *ERSTES SPIEL.* ABER DIE *TRIBÜNE?* *KOMPLETT LEER.*"),
             ]},
            {"id": "t1s6", "bg": "huegel", "hud": H0,
             "char": dict(pose="pointcam", face="smug", y=1020, scale=0.8),
             "crowd": dict(level=0.0, to=0.3, t0="l0#4", t1="l0+3.5", ghost=True),
             "ov": [dict(kind="pass", t="l1#4", until=None, y=470, title="GRÜNDER-FAN", sub="Dauerkarte Nr. 001")],
             "sfx": [("l0#4", "Stadionjubel steigt langsam an, dann Klatschen"), ("l1#4", "Messenger-Pling, kurz")],
             "lines": [
                 L("max", "Wir brauchen euch. Folgt jetzt, und ihr seid sofort Fans auf der Tribüne.",
                   "WIR BRAUCHEN *EUCH.* FOLGT JETZT, UND IHR SEID SOFORT *FANS* AUF DER *TRIBÜNE.*"),
                 L("max", "Schreibt Gründer in die Kommentare und holt euch eure Dauerkarte.",
                   "SCHREIBT *GRÜNDER* IN DIE KOMMENTARE UND HOLT EUCH EURE *DAUERKARTE.*"),
             ]},
            {"id": "t1s6b", "bg": "huegel", "hud": H0,
             "char": dict(pose="armsup", face="joy", y=1090, scale=0.7),
             "crowd": dict(level=0.3, ghost=True),
             "ov": [dict(kind="rule", t=0.4, title="FÜR DEN VEREIN", at=["l0#5", "l0#11"])],
             "sfx": [("l0#0", "Jingle, triumphal, 'Ta-da!'"), ("l0#5", "Münzen klimpern, kurz"), ("l0#11", "Münzen klimpern, Jackpot")],
             "lines": [
                 L("max", "[excited] Und ab sofort schenkt jeder Like dem Verein einen Euro und jeder Follower fünf Euro.",
                   "AB SOFORT SCHENKT JEDER *LIKE 1 €* DEM VEREIN UND JEDER *FOLLOWER 5 €.*"),
             ]},
            {"id": "t1s6c", "bg": "huegel", "hud": H0,
             "char": dict(pose="pointcam", face="smug", y=1090, scale=0.7),
             "crowd": dict(level=0.3, to=0.45, t0="l0#3", t1="l1+2.0", ghost=True),
             "ov": [dict(kind="search", t=0.3, title="WIR SUCHEN", y=700,
                         items=["SPIELER", "TRAINER", "MASKOTTCHEN", "KAPITÄN"], at=["l0#3", "l0#5", "l0#7", "l0#10"])],
             "sfx": [("l0#3", "Pling, kurz"), ("l0#5", "Pling, kurz"), ("l0#7", "Pling, kurz"), ("l0#10", "Pling, kurz, dann Trillerpfeife"),
                     ("l1#4", "Messenger-Pling, Like-Pop")],
             "lines": [
                 L("max", "Außerdem suchen wir noch: Spieler, einen Trainer, ein Maskottchen und einen Kapitän.",
                   "AUSSERDEM SUCHEN WIR: *SPIELER,* EINEN *TRAINER,* EIN *MASKOTTCHEN* UND EINEN *KAPITÄN.*"),
                 L("max", "[whispers] Bewirb dich in den Kommentaren. Die meisten Likes bekommen den Job.",
                   "BEWIRB DICH IN DEN KOMMENTAREN. DIE MEISTEN *LIKES* BEKOMMEN DEN *JOB.*"),
             ]},
            {"id": "t1s7", "bg": "kasse", "hud": H0,
             "char": dict(pose="hold", face="smug", prop="dose", y=1050, scale=0.85),
             "ov": [dict(kind="kasse", t="l0#4", y=620, v0=250, v1=250, count=0.1)],
             "sfx": [("l0#4", "Münzen klimpern in einer Blechdose, 2 Sekunden"),
                     ("l0#9", "Kassen-Klingeln, kurz")],
             "lines": [
                 L("max", "[excited] Ab heute entscheidet ihr. Vereinskasse: zweihundertfünfzig Euro, und sie wächst mit jedem Like und Follower.",
                   "AB HEUTE *ENTSCHEIDET IHR.* VEREINSKASSE: *250 €,* UND SIE WÄCHST MIT JEDEM *LIKE* UND *FOLLOWER.*"),
             ]},
            {"id": "t1s8", "bg": "dark", "hud": H0, "hold": 4.0,
             "char": None,
             "ov": [dict(kind="choice3", t=0.0, q="WAS BEKOMMT DER FC GRÄTSCHE?", next=2,
                         a=("NEUE TRIKOTS", "MIT SPONSOR", "250 €"),
                         b=("NEUES FLUTLICHT", "4 MASTEN STATT 1 FUNZEL", "500 €"),
                         c=("KRASSER STÜRMER", "VOM TABELLENFÜHRER", "1.500 €"),
                         at=["l0#3", "l0#7", "l0#11"])],
             "sfx": [(0.0, "Game-Show-Fanfare, kurz"), ("l0#3", "Pling, kurz"), ("l0#7", "Pling, kurz"), ("l0#11", "Pling, kurz"),
                     ("l1", "Ticken einer Uhr, leise, bis zum Ende")],
             "lines": [
                 L("max", "Was kaufen wir? A: Trikots, zweihundertfünfzig Euro. B: Flutlicht, fünfhundert Euro. C: ein krasser Stürmer, fünfzehnhundert Euro.",
                   "WAS KAUFEN WIR? *A:* *TRIKOTS,* *250 €.* *B:* *FLUTLICHT,* *500 €.* *C:* KRASSER *STÜRMER,* *1.500 €.*"),
                 L("max", "[whispers] Schreibt A, B oder C. Tribüne und Rasen kommen später.",
                   "SCHREIBT *A, B ODER C.* TRIBÜNE UND RASEN KOMMEN SPÄTER."),
             ]},
        ],
        "caption": "Tag 1: Ich habe einen Fußballverein gegründet! ⚽ Jeder Follower wird sofort Fan auf unserer Tribüne. 1 Like = 1 € und 1 Follower = 5 € für den Verein! Wir suchen Spieler, Trainer, Maskottchen und Kapitän: bewirb dich in den Kommentaren. Und was kaufen wir? A Trikots (250 €), B Flutlicht (500 €) oder C ein krasser Stürmer (1.500 €)? 👇",
        "tags": "#fussball #fcgraetsche #verein #storytime #comic #deutsch #kreisklasse #fyp",
        "pinned": "A = Neue Trikots 250 € 👕 | B = Neues Flutlicht 500 € 💡 | C = Krasser Stürmer 1.500 € ⚽ — schreib A, B oder C! Du willst Spieler, Trainer, Maskottchen oder Kapitän werden? Bewirb dich hier, die Bewerbung mit den meisten Likes bekommt den Job. 1 Like = 1 € · 1 Follower = 5 € für den Verein!",
    }


WHITE_ = (250, 250, 252)
GREEN_ = (61, 220, 132)
GOLD_ = (255, 200, 46)
RED_ = (255, 77, 77)


# ----------------------------------------------------------------- TAG 2
def tag2(variant="A"):
    """Tag 2, Gewinner-Variante A (Trikots). Echte Zahlen aus community.json."""
    from numwords import num_de
    F = fans_of(2, 63)
    LIKES = likes_of(2, 83)
    ENTRY = F * EINTRITT
    BASE = 250
    TOTAL = BASE + LIKES + F * 5 + ENTRY
    P = 250
    pct = int(community().get("vote1", {}).get("A", 75))
    votes = community().get("vote1_stimmen", {}).get("A")
    Fw, Lw, Tw = num_de(F), num_de(LIKES), num_de(TOTAL)
    fmt = lambda n: f"{int(n):,}".replace(",", ".")
    lv = lvl(F)
    BIG = F >= 400
    SMALL = F <= 180
    DK = community().get("dauerkarten", [])
    dk_items = [(d["nr"], d["tag"]) for d in DK]
    dk_say = [d.get("gesprochen", d["tag"].lstrip("@")) for d in DK]
    dk_cap = [d["tag"].upper() for d in DK]
    n_dk = len(DK)
    dk_say_s = ", ".join(dk_say[:-1]) + " und " + dk_say[-1] if n_dk > 1 else (dk_say[0] if dk_say else "")
    dk_cap_s = ", ".join(dk_cap[:-1]) + " UND " + dk_cap[-1] if n_dk > 1 else (dk_cap[0] if dk_cap else "")
    dk_at = [f"l0#{5 + i}" for i in range(max(0, n_dk - 1))] + ([f"l0#{5 + n_dk}"] if n_dk else [])
    H1 = {"fans": 0, "kasse": BASE, "liga": 0.04}
    H2 = {"fans": F, "kasse": BASE, "liga": 0.04}
    H4 = {"fans": F, "kasse": TOTAL, "liga": 0.06}
    goal = act("goal", 540, 1500, 1.0)
    keeper = act("sabine", 540, 1480, 0.42)

    def CR(**k):
        return dict(count=F, seats=F, **k) if SMALL else dict(level=lv, **k)
    return {
        "tag": 2, "title": "Das erste Spiel", "variant": "A",
        "hud0": H1,
        "shots": [
            {"id": "t2s1", "bg": "huegel", "hud": H1,
             "hud_events": [("l0#5", {"fans": F})],
             "char": dict(pose="armsup", face="joy", y=1090, scale=0.7),
             "crowd": (dict(count=0, seats=F, to=F, t0="l0#5", t1="l0#5+1.3", cheer=True, wave=[("l1#10", "l1")]) if SMALL else dict(level=0.0, to=lv, t0=0.2, t1=3.5, cheer=True)),
             "ov": [dict(kind="profile", t="l0#5", until="l1", y=560, fans=F, likes=LIKES)] + (
                 [dict(kind="headline", t="l1#6", until=None, y=720, lines=[("HILFS-", WHITE_), ("TRIBÜNEN", GOLD_)])] if BIG else
                 [dict(kind="tag", t="l1#10", until=None, x=540, y=560, name="SCHWIEGERMUTTER", role="SABINES · 1. REIHE")]),
             "sfx": [("l0", "Schiedsrichter-Pfiff, Stadion-Jubel steigt an, 3 Sekunden"),
                     ("l0#4", "Gewaltiger Fan-Jubel, Trommeln, 3 Sekunden")],
             "lines": [
                 L("max", f"[excited] Tag zwei. Gestern hatte der FC Grätsche null Fans. Heute sind es {Fw}!",
                   f"TAG *2.* GESTERN: *0 FANS.* HEUTE: *{fmt(F)}!*"),
                 (L("max", "Ihr seid so viele, dass wir Hilfstribünen aus Paletten bauen mussten.",
                    "IHR SEID SO VIELE, DASS WIR *HILFSTRIBÜNEN* AUS PALETTEN BAUEN MUSSTEN.") if BIG else
                  L("max", "Die Tribüne ist nicht mehr leer. In der ersten Reihe: Sabines Schwiegermutter.",
                    "DIE *TRIBÜNE* IST NICHT MEHR LEER. IN DER ERSTEN REIHE: *SABINES SCHWIEGERMUTTER.*")),
             ]},
            {"id": "t2s2", "bg": "huegel", "hud": H2,
             "char": dict(pose="pointcam", face="smug", y=1230, scale=0.55),
             "crowd": CR(cheer=False),
             "ov": [dict(kind="tickets", t=0.3, y=700, items=dk_items, at=dk_at, title="DAUERKARTEN")],
             "sfx": [("l0#5", "Messenger-Pling, kurz")] + [(x, "Pling, kurz") for x in dk_at[1:]],
             "lines": [
                 L("max", f"Die ersten Dauerkarten gehen an: {dk_say_s}.",
                   f"DIE ERSTEN *DAUERKARTEN* GEHEN AN: {dk_cap_s}."),
             ]},
            {"id": "t2s3", "bg": "huegel", "hud": H2,
             "char": None, "actors": [act("toni", 540, 1840, 0.95, up=[("l0#4", "l0+9")])],
             "crowd": CR(cheer=True),
             "ov": [dict(kind="banner", t=0.2, y=560, l1="FCG", l2="ULTRAS"),
                    dict(kind="tag", t="l0#5", until=None, x=540, y=1215, name="@ToniJaeger", role="ULTRA-LEITER")],
             "sfx": [("l0", "Trommelwirbel, Fans singen, 2 Sekunden"), ("l0#5", "Megafon-Durchsage, kurz, Jubel")],
             "lines": [
                 L("max", "Die Ultras bekommen einen Anführer: Toni Jaeger.",
                   "DIE *ULTRAS* BEKOMMEN EINEN ANFÜHRER: *@TONIJAEGER.*"),
             ]},
            {"id": "t2s4", "bg": "huegel", "hud": H2,
             "char": None, "actors": [act("ben", 540, 1840, 0.95, hl=[("l0#2", "l1")])],
             "crowd": CR(cheer=True),
             "ov": [dict(kind="signing", t="l0#2", until=None, y=700, label="NEUER TRAINER", name="@Ben", role="TRAINER · DAUERKARTE Nr. 008", price="1 KASTEN BIER", col="o")],
             "sfx": [("l0#2", "Fanfare, kurz, dann eine Trillerpfeife, laut")],
             "lines": [
                 L("max", "[excited] Trainer wird Ben, die Bewerbung mit den meisten Likes. Gehalt: ein Kasten Bier.",
                   "*TRAINER* WIRD *@BEN,* DIE BEWERBUNG MIT DEN MEISTEN *LIKES.* GEHALT: *EIN KASTEN BIER.*"),
             ]},
            {"id": "t2s5", "bg": "huegel", "hud": H2,
             "char": None,
             "actors": [act("jeremy", 310, 1830, 0.85, hl=[("l1#3", "l1+3.0")]), act("rob", 770, 1830, 0.85, hl=[("l0#1", "l1")])],
             "crowd": CR(cheer=True),
             "ov": [dict(kind="tag", t="l0#1", until=None, x=770, y=1190, name="@Rob", role="RECHTER FLÜGEL", num=10),
                    dict(kind="tag", t="l1#3", until=None, x=310, y=1190, name="@Jeremy_MGD", role="STÜRMER", num=11)],
             "sfx": [("l0#1", "Kurze Fanfare, dann Jubel"), ("l1#3", "Kurzer Pling, Jubel")],
             "lines": [
                 L("max", "[excited] Neu im Team: Rob, rechter Flügel, Nummer zehn. Blonde Locken, Tape an der Hand, Stutzen bis zum Knie.",
                   "NEU: *@ROB,* *RECHTER FLÜGEL,* NUMMER *10.* BLONDE LOCKEN, TAPE AN DER HAND, STUTZEN BIS ZUM KNIE."),
                 L("max", "Und im Sturm: Jeremy M G D.", "UND IM STURM: *@JEREMY_MGD.*"),
             ]},
            {"id": "t2s6", "bg": "huegel", "hud": H2,
             "char": None,
             "actors": [act("ahmad", 170, 1850, 0.72, leash=True, hl=[("l1#3", "l1")]), act("bobby", 690, 1850, 0.8)],
             "crowd": CR(cheer=False),
             "ov": [dict(kind="tag", t="l0#3", until=None, x=690, y=1130, name="Bobby", role="MASKOTTCHEN"),
                    dict(kind="tag", t="l1#3", until=None, x=225, y=1330, name="@Ahmad", role="AUFPASSER · AUF PROBE"),
                    dict(kind="stamp", t="l1#8", text="PROBEZEIT", color="r")],
             "sfx": [("l0#3", "Dicke Katze miaut tief, träge, komisch"), ("l1#8", "Stempel-Schlag, laut")],
             "lines": [
                 L("max", "Das Maskottchen ist Bobby. Eine Katze. Eine sehr, sehr dicke Katze.",
                   "DAS *MASKOTTCHEN* IST *BOBBY.* EINE KATZE. EINE SEHR, SEHR *DICKE* KATZE."),
                 L("max", "Auf Bobby passt Ahmad auf. Erstmal nur auf Probe.",
                   "AUF BOBBY PASST *@AHMAD* AUF. ERSTMAL NUR AUF *PROBE.*"),
             ]},
            {"id": "t2s7", "bg": "huegel", "hud": H2,
             "char": None,
             "actors": [goal, act("sabine", 540, 1480, 0.42, up=[("l0#15", "l0+9")]), act("gegner", 700, 1760, 0.5, up=[("l0#15", "l0+9")]), act("gegner2", 380, 1790, 0.5)],
             "crowd": CR(wave=[("l0#15", "l1")]),
             "ov": [dict(kind="vs", t=0.2, until="l0#8", y=900, title="1. SPIEL", home="FC GRÄTSCHE", away="SV PFÜTZENBACH"),
                    dict(kind="score", t="l0#8", y=400, min=5, home="FCG", away="SVP", hs=0, **{"as": 1}, flash="l0#15"),
                    dict(kind="ball", t=0, pts=[("l0#14", 900, 1650, 46), ("l0#15", 560, 1400, 36)], arc=120),
                    dict(kind="word", t="l0#15", y=760, text="0:1", col="r")],
             "sfx": [("l0", "Schiedsrichter-Pfiff, Anstoß"),
                     ("l0#14", "Fußball wird getreten, dumpfer Schlag"),
                     ("l0#15", "Gegner-Jubel, kurzes Buh der Fans"),
                     ("l0#16", "Trauriges Posaunen-'Wah-wah-wah'")],
             "lines": [
                 L("max", "Dann unser erstes Spiel gegen den SV Pfützenbach. Fünfte Minute: null zu eins. Sabine hat gerade ihrer Schwiegermutter zugewinkt.",
                   "DANN UNSER *ERSTES SPIEL* GEGEN DEN *SV PFÜTZENBACH.* 5. MINUTE: *0:1.* SABINE HAT GERADE IHRER *SCHWIEGERMUTTER* ZUGEWINKT."),
             ]},
            {"id": "t2s8", "bg": "huegel", "hud": H2,
             "char": None,
             "actors": [goal, act("gegner2", 540, 1470, 0.42), act("rob", 830, 1780, 0.52, hl=[("l0#2", "l0#6")]), act("jeremy", 470, 1780, 0.55, up=[("l0#8", "l1")])],
             "crowd": CR(cheer=True),
             "ov": [dict(kind="score", t=0.1, y=400, min=40, home="FCG", away="SVP", hs=1, **{"as": 1}, flash="l0#10"),
                    dict(kind="ball", t=0, pts=[("l0#2", 860, 1660, 46), ("l0#8", 560, 1440, 34)], arc=150),
                    dict(kind="word", t="l0#10", y=780, text="TOOOR!", col="g")],
             "sfx": [("l0#2", "Fußball wird getreten, dumpfer Schlag"),
                     ("l0#8", "Wuchtiger Kopfball-Aufprall"),
                     ("l0#10", "Tor-Jubel, Horn, Stadion explodiert")],
             "lines": [
                 L("max", "Doch dann flankt Rob von rechts, und Jeremy M G D köpft ein. Eins zu eins!",
                   "DOCH DANN FLANKT *@ROB* VON RECHTS UND *@JEREMY_MGD* KÖPFT EIN. *EINS ZU EINS!*"),
             ]},
            {"id": "t2s9", "bg": "huegel", "hud": H2,
             "char": None,
             "actors": [goal, act("sabine", 540, 1480, 0.42), act("kalle", 540, 1790, 0.95, up=[("l1#3", "l2")])],
             "crowd": CR(cheer=True),
             "ov": [dict(kind="score", t=0.1, y=400, min=90, home="FCG", away="SVP", hs=2, **{"as": 1}, flash="l1#4"),
                    dict(kind="ball", t=0, pts=[("l0#5", 940, 1380, 30), ("l1#1", 640, 1200, 44), ("l1#3", 560, 1440, 34)], arc=160),
                    dict(kind="word", t="l1#4", y=780, text="TOOOR!", col="g")],
             "sfx": [("l0#0", "Letzte-Minute-Spannung: tiefer Herzschlag, Trommeln, Crowd summt"),
                     ("l1#3", "Wuchtiger Kopfball-Aufprall, dann Stadion explodiert, Horn"),
                     ("l2", "Siegesgesang, Fans singen 'Oh wie ist das schön'-ähnlich, 3 Sekunden")],
             "lines": [
                 L("max", "Neunzigste Minute, letzte Ecke. [whispers] Kalle steigt hoch. In Gummistiefeln.",
                   "90. MINUTE, LETZTE ECKE. *KALLE* STEIGT HOCH. IN *GUMMISTIEFELN.*"),
                 L("max", "[shouts] Kopfball! Zwei zu eins!", "*KOPFBALL!* ZWEI ZU EINS!"),
                 L("max", "[excited] Wir gewinnen!", "WIR *GEWINNEN!*"),
             ]},
            {"id": "t2s10", "bg": "kasse", "hud": H2,
             "hud_events": [("l0#9", {"kasse": TOTAL})],
             "char": dict(pose="armsup", face="joy", prop=None, y=1090, scale=0.8),
             "ov": [dict(kind="math", t="l0#0", at=["l0#3", "l0#4", "l0#6", "l0#9"],
                         rows=[(f"{fmt(LIKES)} LIKES × 1 €", "w"), (f"{fmt(F)} FOLLOWER × 5 €", "w"), (f"{fmt(F)} FANS × 3 € EINTRITT", "w"), (f"+ 250 € = {fmt(TOTAL)} €", "g")]),
                    dict(kind="kasse", t="l0#9", until=None, y=1030, v0=BASE, v1=TOTAL, count=1.2)],
             "sfx": [("l0#3", "Taschenrechner-Tippen"), ("l0#9", "Kassen-Klingeln, 'Cha-Ching' und Jubel, Münzregen")],
             "lines": [
                 L("max", f"[excited] Und das Geld? Likes, Follower und Eintritt bringen zusammen {Tw} Euro.",
                   f"UND DAS GELD? *LIKES,* *FOLLOWER* UND *EINTRITT* BRINGEN ZUSAMMEN *{fmt(TOTAL)} €.*"),
             ]},
            {"id": "t2s11", "bg": "huegel", "hud": H4,
             "char": dict(pose="armsup", face="joy", y=1200, scale=0.62),
             "crowd": CR(cheer=True),
             "ov": [dict(kind="signing", t="l1#0", until=None, y=660, label="NEU IM VEREIN", name="NEUE TRIKOTS", role="ABSTIMMUNG: A GEWINNT", price=f"{P} €", col="o"),
                    dict(kind="comment", t="l1#13", until=None, y=1040, user="dein.name", text="Deine Trikot-Idee?", likes="9.999")],
             "sfx": [("l0#0", "Game-Show-Fanfare, kurz"), ("l1#0", "Fanfare, kurz, dann Jubel"), ("l1#13", "Messenger-Pling, Like-Pop")],
             "lines": [
                 (L("max", f"[excited] Und ihr habt abgestimmt! A: die neuen Trikots gewinnt mit {num_de(votes)} Stimmen. Das sind {num_de(pct)} Prozent.",
                    f"IHR HABT ABGESTIMMT: *NEUE TRIKOTS* GEWINNT MIT *{votes} STIMMEN.* DAS SIND *{pct} %.*") if votes else
                  L("max", f"[excited] Und ihr habt abgestimmt! A: die neuen Trikots gewinnt mit {num_de(pct)} Prozent.",
                    f"IHR HABT ABGESTIMMT: *NEUE TRIKOTS* GEWINNT MIT *{pct} %.*")),
                 L("max", "Preis: zweihundertfünfzig Euro, die Kasse reicht. Aber wie sehen sie aus? Schreibt eure Trikot-Ideen in die Kommentare. Der Top-Kommentar wird in Tag drei unser neues Trikot.",
                   "PREIS: *250 €,* DIE KASSE REICHT. ABER WIE SEHEN SIE AUS? SCHREIBT EURE *TRIKOT-IDEEN* IN DIE KOMMENTARE. DER *TOP-KOMMENTAR* WIRD IN *TAG 3* UNSER NEUES *TRIKOT.*"),
             ]},
            {"id": "t2s12", "bg": "huegel", "hud": H4, "hold": 3.0,
             "char": dict(pose="pointcam", face="smug", y=1090, scale=0.7),
             "crowd": CR(cheer=False),
             "ov": [dict(kind="rule", t="l0#8", until="l1", title="FÜR DEN VEREIN", at=["l0#9", "l0#13"]),
                    dict(kind="search", t="l1#4", title="WIR SUCHEN", y=640, items=["KAPITÄN"])],
             "sfx": [("l0#0", "Jingle, triumphal, 'Ta-da!'"), ("l0#9", "Münzen klimpern, kurz"), ("l0#13", "Münzen klimpern, Jackpot"),
                     ("l1#4", "Pling, kurz, dann Trillerpfeife")],
             "lines": [
                 L("max", "Und vergesst nicht: Jeder Like schenkt dem Verein einen Euro, jeder Follower fünf.",
                   "UND VERGESST NICHT: JEDER *LIKE* SCHENKT DEM VEREIN *1 €,* JEDER *FOLLOWER* *5 €.*"),
                 L("max", "Und der nächste Posten: Kapitän. Bewerbt euch in den Kommentaren.",
                   "UND DER NÄCHSTE POSTEN: *KAPITÄN.* BEWERBT EUCH IN DEN *KOMMENTAREN.*"),
             ]},
        ],
        "caption": f"Tag 2: {fmt(F)} Fans, {fmt(LIKES)} Likes! ⚽ Dauerkarten für @Eugen.xclose, @Yannis, @Verox, @Alexander, @DerDari, @Malik, @Gulian und @Ben. Trainer ist @Ben, Ultra-Leiter @ToniJaeger, neu im Team @Rob und @Jeremy_MGD, Maskottchen Bobby mit @Ahmad auf Probe. Die neuen Trikots haben gewonnen: schreib deine Trikot-Idee, der Top-Kommentar wird in Tag 3 unser neues Trikot! 1 Like = 1 €, 1 Follower = 5 € für den Verein. Und wer wird Kapitän? Bewirb dich 👇",
        "tags": "#fussball #fcgraetsche #verein #storytime #comic #deutsch #kreisklasse #fyp",
        "pinned": "Schreib deine TRIKOT-IDEE in die Kommentare, der Top-Kommentar wird in Tag 3 unser neues Trikot! 👕 Und du willst Kapitän werden? Bewirb dich hier. 1 Like = 1 € · 1 Follower = 5 € für den Verein.",
    }


def get(tag, variant="A"):
    return {1: lambda: tag1(), 2: lambda: tag2(variant)}[tag]()


JOBS = [(1, "A"), (2, "A")]
