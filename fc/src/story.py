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


# ----------------------------------------------------------------- TAG 3
def tag3(variant="A"):
    """Tag 3: Rob spendet das Trikot, Kapitaen, Stadionsprecher Liam, Ultras, Abstimmung Pommesbude/Rasen/Flutlicht."""
    F = fans_of(3, 110)
    LIKES_NEW = likes_of(3, 169) - likes_of(2, 83)
    FOL_NEW = F - fans_of(2, 67)
    PREV = 869
    TOTAL = PREV + LIKES_NEW + FOL_NEW * 5          # 1.170 (Teilungen zaehlen erst ab diesem Video, kein Heimspiel)
    fmt = lambda n: f"{int(n):,}".replace(",", ".")
    H0 = {"fans": fans_of(2, 67), "kasse": PREV, "liga": 0.06}
    H1 = {"fans": F, "kasse": PREV, "liga": 0.07}
    H2 = {"fans": F, "kasse": TOTAL, "liga": 0.07}

    def CR(**k):
        return dict(count=F, seats=F, **k)
    return {
        "tag": 3, "title": "Das neue Trikot", "variant": "A",
        "hud0": H0,
        "shots": [
            {"id": "t3s1", "bg": "huegel", "hud": H0,
             "hud_events": [("l0#6", {"fans": F})],
             "char": dict(pose="armsup", face="joy", y=1090, scale=0.7),
             "crowd": CR(cheer=True),
             "ov": [dict(kind="profile", t="l0#6", until=None, y=560, fans=F, likes=likes_of(3, 169))],
             "sfx": [("l0", "Schiedsrichter-Pfiff, Stadion-Jubel steigt an, 3 Sekunden")],
             "lines": [
                 L("max", "[excited] Tag drei. Gestern hatten wir siebenundsechzig Fans. Heute sind es hundertzehn!",
                   f"TAG *3.* GESTERN: *67 FANS.* HEUTE: *{F}!*"),
             ]},
            {"id": "t3s2", "bg": "kasse", "hud": H1,
             "hud_events": [("l0#7", {"kasse": TOTAL})],
             "char": dict(pose="armsup", face="joy", prop=None, y=1090, scale=0.8),
             "ov": [dict(kind="math", t="l0#0", at=["l0#1", "l0#4", "l0#7"],
                         rows=[(f"+ {LIKES_NEW} LIKES × 1 €", "w"), (f"+ {FOL_NEW} FOLLOWER × 5 €", "w"), (f"{fmt(PREV)} € → {fmt(TOTAL)} €", "g")]),
                    dict(kind="kasse", t="l0#7", until=None, y=1030, v0=PREV, v1=TOTAL, count=1.2)],
             "sfx": [("l0#1", "Taschenrechner-Tippen"), ("l0#7", "Kassen-Klingeln, 'Cha-Ching' und Jubel, Münzregen")],
             "lines": [
                 L("max", "Hundertneunundsechzig Likes, dreiundvierzig neue Follower. Das macht elfhundertsiebzig Euro in der Vereinskasse.",
                   f"*{likes_of(3, 169)} LIKES,* *{FOL_NEW} NEUE FOLLOWER.* DAS MACHT *{fmt(TOTAL)} €* IN DER VEREINSKASSE."),
             ]},
            {"id": "t3s3", "bg": "huegel", "hud": H2,
             "char": dict(pose="pointcam", face="smug", y=1180, scale=0.55),
             "crowd": CR(cheer=False),
             "ov": [dict(kind="rule", t="l0#2", y=860, share=True, title="FÜR DEN VEREIN", at=["l0#2", "l0#3", "l0#9"])],
             "sfx": [("l0", "Jingle, triumphal, 'Ta-da!'"), ("l0#9", "Münzen klimpern, Jackpot"), ("l1#0", "Münzen klimpern, kurz")],
             "lines": [
                 L("max", "[excited] Und ab heute gibt es noch eine Regel: Jedes Teilen bringt dem Verein drei Euro.",
                   "UND AB HEUTE GIBT ES NOCH EINE *REGEL:* JEDES *TEILEN* BRINGT DEM VEREIN *3 €.*"),
                 L("max", "Likes bringen einen Euro, Follower fünf.", "*LIKES* BRINGEN *1 €,* *FOLLOWER* *5 €.*"),
             ]},
            {"id": "t3s4", "bg": "huegel", "hud": H2,
             "char": dict(pose="pointcam", face="smug", y=1230, scale=0.55),
             "crowd": CR(cheer=False),
             "ov": [dict(kind="comment", t="l0#8", until=None, y=640, user="povrob2020", text="Trikot-Idee als Bild", likes="Top")],
             "sfx": [("l0#8", "Messenger-Pling, Like-Pop"), ("l1#0", "Leises Raunen, gespannte Stille")],
             "lines": [
                 L("max", "Ihr habt Trikot-Ideen geschrieben. Der Top-Kommentar kommt von Rob. Pov Rob zweitausendzwanzig.",
                   "IHR HABT *TRIKOT-IDEEN* GESCHRIEBEN. DER *TOP-KOMMENTAR* KOMMT VON *ROB.* *@POVROB2020.*"),
                 L("max", "[whispers] Und er hat nicht nur geschrieben. Er hat gleich das Trikot gespendet.",
                   "UND ER HAT NICHT NUR GESCHRIEBEN. ER HAT GLEICH DAS *TRIKOT GESPENDET.*"),
             ]},
            {"id": "t3s5", "bg": "huegel", "hud": H2,
             "char": dict(pose="armsup", face="joy", y=1300, scale=0.55),
             "crowd": CR(cheer=True),
             "ov": [dict(kind="jersey", t=0.2, y=860),
                    dict(kind="word", t="l1#0", y=1500, text="250 € GESPART", col="y")],
             "sfx": [("l0", "Fanfare, Enthüllung, Jubel"), ("l1#0", "Kassen-Klingeln, kurz, und Applaus")],
             "lines": [
                 L("max", "[excited] Lila. Gold. Ein Wappen mit Krone. Und hinten die Nummer zehn, mit zwei Kronen.",
                   "*LILA. GOLD.* EIN *WAPPEN* MIT KRONE. UND HINTEN DIE NUMMER *10,* MIT ZWEI *KRONEN.*"),
                 L("max", "Die zweihundertfünfzig Euro bleiben in der Kasse. Danke, Rob!",
                   "DIE *250 €* BLEIBEN IN DER KASSE. *DANKE, ROB!*"),
             ]},
            {"id": "t3s6", "bg": "huegel", "hud": H2,
             "char": None, "actors": [act("rob_k", 540, 1840, 0.95, up=[("l0#13", "l1")])],
             "crowd": CR(cheer=True),
             "ov": [dict(kind="signing", t="l0#9", until=None, y=640, label="NEUER KAPITÄN", name="@povrob2020", role="NR. 10 · RECHTER FLÜGEL", price="KAPITÄNSBINDE", col="o")],
             "sfx": [("l0#9", "Fanfare, kurz, und Trillerpfeife"), ("l0#13", "Jubel, Stadion explodiert")],
             "lines": [
                 L("max", "Und weil er die Nummer zehn trägt, bekommt er noch etwas: die Kapitänsbinde. Rob ist unser Kapitän!",
                   "UND WEIL ER DIE NUMMER *10* TRÄGT, BEKOMMT ER NOCH ETWAS: DIE *KAPITÄNSBINDE.* *ROB* IST UNSER *KAPITÄN!*"),
             ]},
            {"id": "t3s7", "bg": "huegel", "hud": H2,
             "char": None, "actors": [act("liam", 540, 1800, 0.9, hl=[("l0#6", "l1")])],
             "crowd": CR(cheer=False),
             "ov": [dict(kind="tag", t="l0#6", until=None, x=540, y=1190, name="Liam", role="STADIONSPRECHER"),
                    dict(kind="bench", t="l0#8", y=1640, text="")],
             "sfx": [("l0#0", "Fanfare, kurz"), ("l0#6", "Mikrofon-Test, Rückkopplung, kurz, Stadion-Durchsage-Hall")],
             "lines": [
                 L("max", "[excited] Neu auf dem Kartoffelacker: unser Stadionsprecher. Liam. Eigene Bank, eigenes Mikrofon.",
                   "NEU AUF DEM KARTOFFELACKER: UNSER *STADIONSPRECHER.* *LIAM.* EIGENE *BANK,* EIGENES *MIKROFON.*"),
             ]},
            {"id": "t3s8", "bg": "huegel", "hud": H2,
             "char": None, "actors": [act("toni", 540, 1840, 0.95, up=[("l1#2", "l1+3.0")])],
             "crowd": CR(cheer=True),
             "ov": [dict(kind="banner", t=0.2, until="l1", y=560, l1="FCG", l2="ULTRAS"),
                    dict(kind="tickets", t="l1#0", until=None, y=640, items=[(9, "@ToniJaeger")], at=["l1#0"], title="DAUERKARTE")],
             "sfx": [("l0", "Trommelwirbel, Fans singen, 2 Sekunden"), ("l1#0", "Pling, kurz, Jubel")],
             "lines": [
                 L("max", "Bei den Ultras gibt es Zuwachs.", "BEI DEN *ULTRAS* GIBT ES *ZUWACHS.*"),
                 L("max", "Toni Jaeger bekommt eine Dauerkarte.", "*@TONIJAEGER* BEKOMMT EINE *DAUERKARTE.*"),
             ]},
            {"id": "t3s9", "bg": "huegel", "hud": H2,
             "char": dict(pose="pointcam", face="smug", y=1230, scale=0.55),
             "crowd": CR(cheer=True),
             "ov": [dict(kind="tag", t="l0#3", until=None, x=540, y=1000, name="MAX", role="PRÄSIDENT · ULTRA", num=9),
                    dict(kind="banner", t="l0#6", y=560, l1="FCG", l2="ULTRAS")],
             "sfx": [("l0#3", "Trommelwirbel, kurz"), ("l0#7", "Trockener Rimshot, 'Ba-dum-tss'")],
             "lines": [
                 L("max", "Und ich? [deadpan] Ich bin jetzt Ultra. Präsident und Ultra.",
                   "UND ICH? ICH BIN JETZT *ULTRA.* *PRÄSIDENT* UND *ULTRA.*"),
             ]},
            {"id": "t3s10", "bg": "huegel", "hud": H2,
             "char": None,
             "actors": [act("toni", 270, 1840, 0.85), act("jonas_t", 800, 1840, 0.95, hl=[("l0#9", "l2")])],
             "crowd": CR(cheer=True),
             "ov": [dict(kind="banner", t=0.2, until="l0#6", y=560, l1="FCG", l2="ULTRAS"),
                    dict(kind="tag", t="l0#9", until=None, x=800, y=1130, name="Jonas", role="TROMMLER · 7 JAHRE")],
             "sfx": [("l0#9", "Kindertrommel, laut, schnell, Fans jubeln"), ("l1#3", "Riesiger Trommelwirbel, Stadion bebt")],
             "lines": [
                 L("max", "Die Ultras haben einen eigenen Fanblock. Und einen Trommler: Jonas.",
                   "DIE *ULTRAS* HABEN EINEN EIGENEN *FANBLOCK.* UND EINEN *TROMMLER:* *JONAS.*"),
                 L("max", "Sieben Jahre alt. [laughs] Lauter als das ganze Stadion.",
                   "*7 JAHRE* ALT. *LAUTER* ALS DAS GANZE *STADION.*"),
             ]},
            {"id": "t3s11", "bg": "huegel", "hud": H2,
             "char": None,
             "actors": [act("ahmad", 170, 1850, 0.72, leash=True, hl=[("l0#5", "l0#9")]), act("bobby", 690, 1850, 0.8)],
             "crowd": CR(cheer=False),
             "ov": [dict(kind="tag", t="l0#0", until=None, x=690, y=1130, name="Bobby", role="MASKOTTCHEN"),
                    dict(kind="tag", t="l0#5", until=None, x=225, y=1330, name="@Ahmad", role="AUFPASSER · AUF PROBE"),
                    dict(kind="stamp", t="l0#12", text="PROBEZEIT", color="r")],
             "sfx": [("l0#0", "Dicke Katze miaut tief, träge, komisch"), ("l0#12", "Stempel-Schlag, laut")],
             "lines": [
                 L("max", "Bobby sitzt auf der Bank. Ahmad hält die Leine. Immer noch auf Probe.",
                   "*BOBBY* SITZT AUF DER BANK. *@AHMAD* HÄLT DIE LEINE. IMMER NOCH AUF *PROBE.*"),
             ]},
            {"id": "t3s12", "bg": "dark", "hud": H2, "hold": 4.0,
             "char": None,
             "ov": [dict(kind="choice3", t=0.0, q="WAS KAUFEN WIR?", next=4, share=True,
                         a=("POMMESBUDE", "HUNGRIGE FANS = MEHR FANS", "800 €"),
                         b=("NEUER RASEN", "SCHLUSS MIT KARTOFFELACKER", "1.200 €"),
                         c=("FLUTLICHTER", "RICHTIGE MASTEN STATT FUNZEL", "500 €"),
                         at=["l1#0", "l2#0", "l3#0"])],
             "sfx": [(0.0, "Game-Show-Fanfare, kurz"), ("l1#0", "Pling, kurz"), ("l2#0", "Pling, kurz"), ("l3#0", "Pling, kurz"),
                     ("l5", "Ticken einer Uhr, leise, bis zum Ende")],
             "lines": [
                 L("max", "[excited] Jetzt entscheidet ihr, was wir kaufen.", "JETZT *ENTSCHEIDET IHR,* WAS WIR *KAUFEN.*"),
                 L("max", "A: eine Pommesbude, achthundert Euro.", "*A:* EINE *POMMESBUDE,* *800 €.*"),
                 L("max", "B: ein richtiger Rasen, zwölfhundert Euro.", "*B:* EIN RICHTIGER *RASEN,* *1.200 €.*"),
                 L("max", "C: richtige Flutlichter, fünfhundert Euro.", "*C:* RICHTIGE *FLUTLICHTER,* *500 €.*"),
                 L("max", "Die Kasse reicht für A und C. Beim Rasen fehlen noch dreißig Euro.",
                   "DIE KASSE REICHT FÜR *A* UND *C.* BEIM *RASEN* FEHLEN NOCH *30 €.*"),
                 L("max", "[whispers] Schreibt A, B oder C. Und teilt das Video!", "SCHREIBT *A, B ODER C.* UND *TEILT* DAS VIDEO!"),
             ]},
        ],
        "caption": "",
        "tags": "#fussball #fcgraetsche #verein #storytime #comic #deutsch #kreisklasse #fyp",
        "pinned": "A = Pommesbude 800 € | B = Neuer Rasen 1.200 € | C = Flutlichter 500 € - schreib A, B oder C! 1 Like = 1 € · 1 Follower = 5 € · 1 Teilen = 3 € für den Verein.",
    }


def tag3w():
    """Tag 3 als Stadion-Version mit Kamerafahrt (gleiche Sprechzeilen wie tag3)."""
    ep = tag3("A")
    ep["variant"] = "B"
    ep["world_actors"] = [
        dict(n="rob", x=2200, y=1500, s=0.55), dict(n="rob_k", x=2200, y=1500, s=0.55),
        dict(n="liam", x=3950, y=1200, s=0.3), dict(n="toni", x=1900, y=1300, s=0.35),
        dict(n="jonas_t", x=2650, y=1300, s=0.33), dict(n="max", x=2300, y=1330, s=0.2, pose="pointcam", face="smug"),
        dict(n="ben", x=600, y=1230, s=0.28), dict(n="ahmad", x=520, y=1250, s=0.26), dict(n="bobby", x=760, y=1260, s=0.27),
    ]
    NAR = None
    cfg = {
        "t3s1": dict(cam=(2200, 894, 0.85), push=(1750, 0, 0.0), wcheer=True, travel=0.1),
        "t3s2": dict(cam=(5000, 890, 1.0), push=(150, 0, 0.05)),
        "t3s3": dict(cam=(2200, 880, 1.0), push=(0, 0, 0.05)),
        "t3s4": dict(cam=(2200, 900, 1.1), push=(0, 0, 0.04)),
        "t3s5": dict(cam=(2200, 1047, 1.5), push=(0, 0, 0.05), wcheer=True),
        "t3s6": dict(cam=(2200, 1150, 2.0), push=(0, 0, 0.08), wcheer=True),
        "t3s7": dict(cam=(3950, 916, 1.9), push=(60, 0, 0.06)),
        "t3s8": dict(cam=(2000, 994, 1.6), push=(60, 0, 0.05), wcheer=True),
        "t3s9": dict(cam=(2300, 1105, 2.4), push=(0, 0, 0.06), wcheer=True),
        "t3s10": dict(cam=(1900, 950, 1.1), push=(800, 0, 0.2), wcheer=True),
        "t3s11": dict(cam=(640, 980, 2.0), push=(30, 0, 0.06)),
        "t3s12": dict(cam=(2800, 880, 0.85), push=(2600, 0, 0.0), dim=0.45, markers="abc"),
    }
    # Sichtbarkeit je Shot
    hide = {}
    for sh in ep["shots"]:
        i = int(sh["id"][3:].replace("s", ""))
        h = ["rob_k"] if i < 6 else ["rob"]
        if i not in (9, 10):
            h.append("max")
        if i < 10:
            h.append("jonas_t")
        hide[sh["id"]] = h
    wact = {"t3s6": {"rob_k": dict(up=[("l0#13", "l1")])}, "t3s7": {"liam": dict(hl=[("l0#6", "l1")])},
            "t3s8": {"toni": dict(up=[("l1#2", "l1+3.0")])}, "t3s10": {"jonas_t": dict(hl=[("l0#9", "l2")])},
            "t3s11": {"ahmad": dict(hl=[("l0#5", "l0#9")])}}
    for sh in ep["shots"]:
        c = cfg[sh["id"]]
        sh["world"] = True
        sh["bg"] = "world"
        sh["cam"] = c["cam"]; sh["push"] = c.get("push", (0, 0, 0))
        if "travel" in c:
            sh["travel"] = c["travel"]
        sh["wcheer"] = c.get("wcheer", False)
        sh["char"] = c.get("char")
        sh["whide"] = hide[sh["id"]]
        sh["wact"] = wact.get(sh["id"], {})
        sh.pop("crowd", None); sh.pop("actors", None)
        if c.get("dim"):
            sh["dim"] = c["dim"]
        if c.get("markers"):
            sh["markers"] = c["markers"]
        # Overlays: Karten fuer Orte, die jetzt die Welt zeigt, entfallen
        sh["ov"] = [o for o in sh.get("ov", []) if o["kind"] not in ("banner", "bench")]
        for o in sh["ov"]:
            if o["kind"] == "jersey":
                o["y"] = 700
    byid = {sh["id"]: sh for sh in ep["shots"]}
    for o in byid["t3s7"]["ov"]:
        if o["kind"] == "tag":
            o["y"] = 1090
    for o in byid["t3s9"]["ov"]:
        if o["kind"] == "tag":
            o["x"], o["y"] = 540, 860
    byid["t3s10"]["ov"] = [o for o in byid["t3s10"]["ov"] if o["kind"] != "tag"]
    for o in byid["t3s11"]["ov"]:
        if o["kind"] == "tag" and o["name"] == "Bobby":
            o["x"], o["y"] = 780, 1150
        if o["kind"] == "tag" and o["name"] == "@Ahmad":
            o["x"], o["y"] = 300, 1100
    return ep


# ----------------------------------------------------------------- TAG 4
def _sy(y):
    """Figurengroesse nach Tiefe (Fusspunkt-y im Panorama)."""
    return round(0.0011 * max(1.0, y - 1000), 3)


def tag4(variant="A"):
    """Tag 4: Rasen (Sponsor), Neuzugang @kxrlian, neue Mitarbeiter, Heimspiel 1:1 gegen FC Matschburg. Stadion-Perspektive."""
    from numwords import num_de
    fmt = lambda n: f"{int(n):,}".replace(",", ".")
    F = fans_of(4, 120)
    LIKES, SHARES, NEWF = 49, 46, 10
    PREV = 1170
    ADD = LIKES + SHARES * 3 + NEWF * 5          # 237
    K1 = PREV + ADD                              # 1.407
    EINTR = F * EINTRITT                         # 360
    K2 = K1 + EINTR                              # 1.767
    H0 = {"fans": 110, "kasse": PREV, "liga": 0.08}
    H1 = {"fans": F, "kasse": PREV, "liga": 0.09}
    H2 = {"fans": F, "kasse": K1, "liga": 0.09}
    H3 = {"fans": F, "kasse": K2, "liga": 0.10}
    # Figuren (Fusspunkt im Panorama, Groesse nach Tiefe)
    ACT = [
        ("sebbo", 2700, 1500), ("hans", 880, 1235), ("ref1", 1950, 1450), ("ref2", 2850, 1450), ("luisa", 1720, 1195),
        ("mika", 3500, 1195), ("vipolo", 4450, 1205), ("kxrlian", 2000, 1450),
        ("rob", 2650, 1430), ("jeremy", 2250, 1320), ("kalle", 2050, 1700), ("oemer", 2450, 1600),
        ("gegner", 2150, 1260), ("gegner2", 2480, 1340), ("gegner3", 1850, 1380), ("gkeeper", 2200, 1170),
    ]
    world_actors = [dict(n=n, x=x, y=y, s=_sy(y)) for (n, x, y) in ACT]
    world_actors.append(dict(n="ball", x=2200, y=1500, s=1))
    ALL = [a[0] for a in ACT] + ["ball"]
    MATCH = ["rob", "jeremy", "kalle", "oemer", "gegner", "gegner2", "gegner3", "gkeeper", "ball"]

    def only(*names):
        return [n for n in ALL if n not in names]

    def shot(id_, lines, cam, push=(0, 0, 0), show=(), grass=0, **kw):
        sh = {"id": id_, "bg": "world", "world": True, "cam": cam, "push": push, "whide": only(*show), "grass": grass,
              "wact": kw.pop("wact", {}), "hud": kw.pop("hud"), "lines": lines}
        sh.update(kw)
        return sh
    fl = lambda *a, **k: None
    shots = [
        shot("t4s1", [L("max", "[excited] Tag vier. Hundertzwanzig Fans!", f"TAG *4.* *{F}* FANS!")],
             (2200, 894, 0.85), push=(1750, 0, 0.0), hud=H0, travel=0.1, wcheer=True,
             hud_events=[("l0#2", {"fans": F})], ov=[], sfx=[("l0", "Schiedsrichter-Pfiff, Stadion-Jubel steigt an, 3 Sekunden")]),
        shot("t4s2", [L("max", "Neunundvierzig Likes, sechsundvierzig Mal geteilt, zehn neue Follower. Das macht vierzehnhundertsieben Euro in der Vereinskasse.",
                        f"*{LIKES} LIKES,* *{SHARES} MAL GETEILT,* *{NEWF} NEUE FOLLOWER.* DAS MACHT *{fmt(K1)} €* IN DER VEREINSKASSE.")],
             (5000, 890, 1.0), push=(150, 0, 0.05), hud=H1, hud_events=[("l0#10", {"kasse": K1})],
             ov=[dict(kind="math", t="l0#0", at=["l0#1", "l0#4", "l0#7", "l0#10"],
                      rows=[(f"{LIKES} LIKES × 1 €", "w"), (f"{SHARES} TEILUNGEN × 3 €", "w"), (f"{NEWF} FOLLOWER × 5 €", "w"), (f"{fmt(PREV)} € → {fmt(K1)} €", "g")]),
                   dict(kind="kasse", t="l0#10", until=None, y=1100, v0=PREV, v1=K1, count=1.2)],
             sfx=[("l0#1", "Taschenrechner-Tippen"), ("l0#10", "Kassen-Klingeln, 'Cha-Ching' und Jubel, Münzregen")]),
        shot("t4s3", [L("max", "Ihr habt abgestimmt: B, der neue Rasen, gewinnt!", "IHR HABT ABGESTIMMT: *B,* DER NEUE *RASEN,* GEWINNT!")],
             (2200, 1050, 1.0), push=(0, 0, 0.05), hud=H2, wcheer=True,
             ov=[dict(kind="signing", t="l0#4", until=None, y=640, label="ABSTIMMUNG: B GEWINNT", name="NEUER RASEN", role="WIRD GEBAUT", price="1.200 €", col="o")],
             sfx=[("l0", "Game-Show-Fanfare, kurz"), ("l0#6", "Jubel, Fanfare")]),
        shot("t4s4", [L("max", "[excited] Und den Rasen schenkt uns ein Fan: Scary Stroys und Edits.", "UND DEN *RASEN* SCHENKT UNS EIN FAN: *@SCARY.STROYSSSANDFTEDITS.*"),
                      L("max", "Die Kasse bleibt unangetastet.", "DIE *KASSE* BLEIBT *UNANGETASTET.*")],
             (2200, 1050, 1.15), push=(0, 0, 0.05), hud=H2,
             ov=[dict(kind="tag", t="l0#7", until="l1+1.0", x=540, y=700, name="@scary.stroysssandftedits", role="RASEN-SPONSOR"),
                 dict(kind="kasse", t="l1#0", until=None, y=1100, v0=K1, v1=K1, count=0.1)],
             sfx=[("l0#7", "Messenger-Pling, kurz"), ("l1", "Kassen-Klingeln, kurz")]),
        shot("t4s5", [L("max", "Der Kartoffelacker wird zum Rasen. Platzwart wird Sebbo.", "DER *KARTOFFELACKER* WIRD ZUM *RASEN.* *PLATZWART* WIRD *SEBBO.*")],
             (2200, 1100, 0.9), push=(0, -80, 0.0), show=("sebbo",), grass=[0.3, "l0#5"], hud=H2, wcheer=True,
             ov=[dict(kind="tag", t="l0#7", until=None, x=540, y=900, name="@sebbo503", role="PLATZWART")],
             sfx=[("l0", "Rasenmäher, laut, 3 Sekunden"), ("l0#5", "Fanfare, kurz, Jubel")]),
        shot("t4s6a", [L("max", "[excited] Neu im Team: Hans auf der Ersatzbank.", "*NEU* IM TEAM: *HANS* AUF DER *ERSATZBANK.*")],
             (800, 960, 2.0), push=(60, 0, 0.05), show=("hans",), grass=1, hud=H2,
             ov=[dict(kind="tag", t="l0#4", until=None, x=540, y=760, name="@hansalebt.ioo", role="BANKWÄRMER")],
             sfx=[("l0#4", "Kurze Fanfare, dann Jubel")]),
        shot("t4s6b", [L("max", "Its not that deep und Yannis pfeifen.", "*@ITSNOTTHATDEEP14* UND *@YANNIS.18SPR* PFEIFEN.")],
             (2250, 1112, 1.3), push=(0, 0, 0.05), show=("ref1", "ref2"), grass=1, hud=H2,
             ov=[dict(kind="tag", t=0.2, until="l0#4", x=300, y=720, name="@itsnotthatdeep14", role="SCHIEDSRICHTER"),
                 dict(kind="tag", t="l0#4", until=None, x=700, y=900, name="@yannis.18spr", role="LINIENRICHTER")],
             sfx=[("l0#4", "Trillerpfeife, laut")]),
        shot("t4s6c", [L("max", "Luisa wird Torwarttrainerin, Mika ist Ordner, und Vipolo ist unsere Eckfahne.",
                         "*@LUISAAAAA_ING* WIRD *TORWARTTRAINERIN,* *@MIKAZ84* IST *ORDNER,* UND *@RL_VIPOLO* IST UNSERE *ECKFAHNE.*")],
             (1720, 1000, 1.5), push=(2800, 0, 0.0), show=("luisa", "mika", "vipolo"), grass=1, hud=H2, travel=0.1,
             ov=[dict(kind="tag", t="l0#0", until="l0#4", x=540, y=800, name="@luisaaaaa_ing", role="TORWARTTRAINERIN"),
                 dict(kind="tag", t="l0#4", until="l0#9", x=540, y=800, name="@mikaz84", role="ORDNER"),
                 dict(kind="tag", t="l0#9", until=None, x=540, y=800, name="@rl_vipolo", role="ECKFAHNE")],
             sfx=[("l0#0", "Pling, kurz"), ("l0#4", "Pling, kurz"), ("l0#9", "Pling, kurz")]),
        shot("t4s7", [L("max", "Und im Angriff: Kxrlian. Linker Flügel, Nummer siebenundsiebzig. Kurze Haare, Haarband, Tattoos.",
                        "UND IM *ANGRIFF:* *@KXRLIAN.* *LINKER FLÜGEL,* NUMMER *77.* KURZE HAARE, HAARBAND, *TATTOOS.*")],
             (2000, 1103, 1.7), push=(0, 0, 0.06), show=("kxrlian",), grass=1, hud=H2, wcheer=True,
             ov=[dict(kind="signing", t="l0#4", until=None, y=640, label="NEUZUGANG", name="@kxrlian", role="LINKER FLÜGEL · Nr. 77", price="ABLÖSEFREI", col="o")],
             wact={"kxrlian": dict(up=[("l0#8", "l0+9")])},
             sfx=[("l0#3", "Kurze Fanfare, dann Jubel")]),
        shot("t4s8", [L("max", "Ballerl spendet uns einen Imbiss. [whispers] Der kommt bald.", "*@BALLERRL_27* SPENDET UNS EINEN *IMBISS.* DER KOMMT *BALD.*")],
             (5000, 900, 1.2), push=(-100, 0, 0.0), grass=1, hud=H2, markers="a",
             ov=[dict(kind="tag", t="l0#0", until=None, x=540, y=800, name="@ballerrl_27", role="SPENDET IMBISS · KOMMT BALD")],
             sfx=[("l0#4", "Pling, kurz")]),
        shot("t4s9", [L("max", "[excited] Dann das Heimspiel gegen den FC Matschburg. Auf dem neuen Rasen!", "DANN DAS *HEIMSPIEL* GEGEN DEN *FC MATSCHBURG.* AUF DEM NEUEN *RASEN!*")],
             (2200, 1050, 0.95), push=(0, 0, 0.05), show=tuple(MATCH[:-1]), grass=1, hud=H2, wcheer=True,
             ov=[dict(kind="vs", t=0.2, until="l0#6", y=700, title="HEIMSPIEL", home="FC GRÄTSCHE", away="FC MATSCHBURG")],
             sfx=[("l0", "Schiedsrichter-Pfiff, Anstoß"), ("l0#6", "Fans singen, kurz")]),
        shot("t4s10", [L("max", "Rob flankt.", "*ROB* FLANKT."),
                       L("max", "Kxrlian zieht an drei Gegnern vorbei.", "*KXRLIAN* ZIEHT AN *DREI GEGNERN* VORBEI."),
                       L("max", "[shouts] Tor! Eins zu null!", "*TOR!* *EINS ZU NULL!*")],
             (2200, 1040, 1.0), push=(0, 0, 0.12), show=tuple(MATCH), grass=1, hud=H2, wcheer=("l2#0", "l2+9"),
             ov=[dict(kind="score", t=0.1, y=400, min=62, home="FCG", away="MAT", hs=1, **{"as": 0}, flash="l2#1"),
                 dict(kind="word", t="l2#1", y=780, text="TOOOR!", col="g")],
             wact={"rob": dict(up=[("l0", "l0+0.6")]),
                   "ball": dict(path=[(0.0, 2640, 1425), ("l0#0", 2640, 1425), ("l0+0.1", 2640, 1425), ("l1#0", 1780, 1395)]),
                   "kxrlian": dict(run=True, path=[(0.0, 2000, 1450), ("l1#0", 1750, 1400), ("l1#4", 2000, 1330), ("l1+0.2", 2220, 1270), ("l2#0", 2230, 1260)]),
                   "gegner3": dict(path=[(0.0, 1850, 1380), ("l1#2", 1830, 1360), ("l1#6", 1700, 1400)]),
                   "gegner": dict(path=[(0.0, 2150, 1260), ("l1#4", 2100, 1300), ("l1#7", 1950, 1340)]),
                   "gegner2": dict(path=[(0.0, 2480, 1340), ("l1#5", 2400, 1360), ("l1#8", 2300, 1420)])},
             sfx=[("l0#0", "Fußball wird getreten, dumpfer Schlag"), ("l2#0", "Fußball wird getreten, dumpfer Schlag"),
                  ("l2#1", "Tor-Jubel, Horn, Stadion explodiert")]),
        shot("t4s11", [L("max", "Doch kurz vor Schluss gleicht Matschburg aus.", "DOCH KURZ VOR SCHLUSS GLEICHT *MATSCHBURG* AUS."),
                       L("max", "[deadpan] Eins zu eins.", "*EINS ZU EINS.*")],
             (2200, 1040, 1.1), push=(0, 0, 0.1), show=tuple(MATCH), grass=1, hud=H2,
             ov=[dict(kind="score", t=0.1, y=400, min=88, home="FCG", away="MAT", hs=1, **{"as": 1}, flash="l1#0"),
                 dict(kind="word", t="l1#0", y=780, text="1:1", col="r")],
             wact={"gegner": dict(up=[("l1#0", "l1+9")], path=[(0.0, 2150, 1260), ("l0#4", 2200, 1240), ("l0#6", 2200, 1235)]),
                   "ball": dict(path=[(0.0, 2250, 1250), ("l0#4", 2250, 1250), ("l0#7", 2200, 1180), ("l1#0", 2200, 1165)]),
                   "kxrlian": dict(path=[(0.0, 2220, 1270), (1.0, 2000, 1450)]), "jeremy": dict(path=[(0.0, 2250, 1320), (1.0, 2300, 1400)]),
                   "gkeeper": dict(up=[("l1#0", "l1+9")])},
             sfx=[("l0#6", "Fußball wird getreten, dumpfer Schlag"), ("l1#0", "Gegner-Jubel, kurzes Buh der Fans, Posaune 'Wah-wah-wah'")]),
        shot("t4s12", [L("max", "Hundertzwanzig Fans zahlen drei Euro Eintritt. Das sind dreihundertsechzig Euro. Die Kasse steht bei siebzehnhundertsiebenundsechzig Euro.",
                         f"*{F} FANS* ZAHLEN *3 €* EINTRITT. DAS SIND *{EINTR} €.* DIE KASSE STEHT BEI *{fmt(K2)} €.*")],
             (3950, 900, 0.9), push=(-500, 0, 0.05), grass=1, hud=H2, wcheer=True, hud_events=[("l0#12", {"kasse": K2})],
             ov=[dict(kind="math", t="l0#0", at=["l0#3", "l0#12"],
                      rows=[(f"{F} FANS × 3 € = {EINTR} €", "w"), (f"{fmt(K1)} € → {fmt(K2)} €", "g")]),
                 dict(kind="kasse", t="l0#12", until=None, y=1100, v0=K1, v1=K2, count=1.2)],
             sfx=[("l0#3", "Taschenrechner-Tippen"), ("l0#12", "Kassen-Klingeln, 'Cha-Ching' und Jubel, Münzregen")]),
        shot("t4s13", [L("max", "[excited] Was kaufen wir?", "*WAS* KAUFEN WIR?"),
                       L("max", "A: ein krasser Stürmer, fünfzehnhundert Euro.", "*A:* EIN KRASSER *STÜRMER,* *1.500 €.*"),
                       L("max", "B: die Gegengerade, fünfzehnhundert Euro.", "*B:* DIE *GEGENGERADE,* *1.500 €.*"),
                       L("max", "C: Flutlichter, fünfhundert Euro.", "*C:* *FLUTLICHTER,* *500 €.*"),
                       L("max", "Jeder Like bringt einen Euro, jeder Follower fünf und jedes Teilen drei.", "JEDER *LIKE* BRINGT *1 €,* JEDER *FOLLOWER* *5 €* UND JEDES *TEILEN* *3 €.*"),
                       L("max", "[whispers] Schreibt A, B oder C. Und teilt das Video!", "SCHREIBT *A, B ODER C.* UND *TEILT* DAS VIDEO!")],
             (2800, 880, 0.85), push=(2600, 0, 0.0), grass=1, hud=H3, dim=0.5, hold=3.0,
             ov=[dict(kind="choice3", t=0.0, q="WAS KAUFEN WIR?", next=5, share=True,
                      a=("KRASSER STÜRMER", "VOM TABELLENFÜHRER", "1.500 €"),
                      b=("GEGENGERADE", "NEUE TRIBÜNE LINKS", "1.500 €"),
                      c=("FLUTLICHTER", "RICHTIGE MASTEN STATT FUNZEL", "500 €"),
                      at=["l1#0", "l2#0", "l3#0"])],
             sfx=[(0.0, "Game-Show-Fanfare, kurz"), ("l1#0", "Pling, kurz"), ("l2#0", "Pling, kurz"), ("l3#0", "Pling, kurz"), ("l5", "Ticken einer Uhr, leise, bis zum Ende")]),
    ]
    for sh in shots:
        sh.setdefault("ov", []); sh.setdefault("hud_events", []); sh.setdefault("sfx", [])
    return {
        "tag": 4, "title": "Rasen und Heimspiel", "variant": variant, "hud0": H0,
        "world_actors": world_actors, "shots": shots,
        "caption": "", "tags": "#fussball #fcgraetsche #verein #storytime #comic #deutsch #kreisklasse #fyp",
        "pinned": "A = Krasser Stürmer 1.500 € | B = Gegengerade 1.500 € | C = Flutlichter 500 € - schreib A, B oder C! 1 Like = 1 € · 1 Follower = 5 € · 1 Teilen = 3 € für den Verein.",
    }


# ----------------------------------------------------------------- TAG 5
def tag5(variant="A"):
    """Tag 5: A gewinnt (krasser Stuermer Rocco Blitz), Imbiss und Flutlichter gespendet, neue Leute, Aufstellung 4-4-2, Auswaertsspiel morgen."""
    fmt = lambda n: f"{int(n):,}".replace(",", ".")
    F = fans_of(5, 127)
    LIKES, SHARES, NEWF = 53, 38, 7
    PREV = 1767
    K1 = PREV + LIKES + SHARES * 3 + NEWF * 5      # 1.969
    K2 = K1 - 1500                                 # 469
    H0 = {"fans": 120, "kasse": PREV, "liga": 0.10}
    H1 = {"fans": F, "kasse": PREV, "liga": 0.11}
    H2 = {"fans": F, "kasse": K1, "liga": 0.11}
    H3 = {"fans": F, "kasse": K2, "liga": 0.11}
    ACT = [
        ("rocco", 2200, 1450, 0.5), ("verox", 5420, 1225, 0.3), ("lennox", 2000, 1235, 0.3), ("jelle", 2500, 1235, 0.3),
        ("maxprvt", 860, 1240, 0.3), ("niklas", 1500, 1245, 0.3),
    ]
    world_actors = [dict(n=n, x=x, y=y, s=sc) for (n, x, y, sc) in ACT]
    ALL = [a[0] for a in ACT]

    def only(*names):
        return [n for n in ALL if n not in names]

    def shot(id_, lines, cam, push=(0, 0, 0), show=(), **kw):
        sh = {"id": id_, "bg": "world", "world": True, "cam": cam, "push": push, "whide": only(*show), "grass": 1,
              "wact": kw.pop("wact", {}), "hud": kw.pop("hud"), "lines": lines, "ov": [], "hud_events": [], "sfx": []}
        sh.update(kw)
        return sh
    shots = [
        shot("t5s1", [L("max", "[excited] Tag fünf. Hundertsiebenundzwanzig Fans!", f"TAG *5.* *{F}* FANS!")],
             (2200, 894, 0.85), push=(1750, 0, 0.0), hud=H0, travel=0.1, wcheer=True, hud_events=[("l0#2", {"fans": F})],
             sfx=[("l0", "Schiedsrichter-Pfiff, Stadion-Jubel steigt an, 3 Sekunden")]),
        shot("t5s2", [L("max", "Dreiundfünfzig Likes, achtunddreißig Mal geteilt, sieben neue Follower. Das macht neunzehnhundertneunundsechzig Euro in der Vereinskasse.",
                        f"*{LIKES} LIKES,* *{SHARES} MAL GETEILT,* *{NEWF} NEUE FOLLOWER.* DAS MACHT *{fmt(K1)} €* IN DER VEREINSKASSE.")],
             (5000, 890, 1.0), push=(150, 0, 0.05), hud=H1, hud_events=[("l0#10", {"kasse": K1})],
             ov=[dict(kind="math", t="l0#0", at=["l0#1", "l0#4", "l0#7", "l0#10"],
                      rows=[(f"{LIKES} LIKES × 1 €", "w"), (f"{SHARES} TEILUNGEN × 3 €", "w"), (f"{NEWF} FOLLOWER × 5 €", "w"), (f"{fmt(PREV)} € → {fmt(K1)} €", "g")]),
                   dict(kind="kasse", t="l0#10", until=None, y=1100, v0=PREV, v1=K1, count=1.2)],
             sfx=[("l0#1", "Taschenrechner-Tippen"), ("l0#10", "Kassen-Klingeln, 'Cha-Ching' und Jubel, Münzregen")]),
        shot("t5s3", [L("max", "Ihr habt abgestimmt: A, der krasse Stürmer, gewinnt!", "IHR HABT ABGESTIMMT: *A,* DER KRASSE *STÜRMER,* GEWINNT!")],
             (2200, 1050, 1.0), push=(0, 0, 0.05), hud=H2, wcheer=True,
             ov=[dict(kind="signing", t="l0#4", until=None, y=640, label="ABSTIMMUNG: A GEWINNT", name="KRASSER STÜRMER", role="WIRD GEKAUFT", price="1.500 €", col="o")],
             sfx=[("l0", "Game-Show-Fanfare, kurz"), ("l0#6", "Jubel, Fanfare")]),
        shot("t5s4", [L("max", "[excited] Fünfzehnhundert Euro. Und hier ist er: Rocco Blitz. Nummer siebzehn. Goldene Haare, Sonnenbrille, Goldkette.",
                        "*1.500 €.* UND HIER IST ER: *ROCCO BLITZ.* NUMMER *17.* GOLDENE HAARE, SONNENBRILLE, GOLDKETTE."),
                      L("max", "Die Kasse sinkt auf vierhundertneunundsechzig Euro. [whispers] Aber es gibt noch mehr.",
                        f"DIE *KASSE* SINKT AUF *{K2} €.* *ABER* ES GIBT NOCH *MEHR.*")],
             (2200, 1103, 1.7), push=(0, 0, 0.06), show=("rocco",), hud=H2, wcheer=True, hud_events=[("l1#4", {"kasse": K2})],
             ov=[dict(kind="signing", t="l0#5", until="l1", y=640, label="NEUZUGANG", name="ROCCO BLITZ", role="STÜRMER · Nr. 17", price="1.500 €", col="o"),
                 dict(kind="kasse", t="l1#4", until=None, y=1100, v0=K1, v1=K2, count=1.2)],
             wact={"rocco": dict(up=[("l0#5", "l0+9")])},
             sfx=[("l0#5", "Kurze Fanfare, dann Jubel"), ("l1#4", "Kassen-Klingeln, kurz")]),
        shot("t5s5", [L("max", "[excited] Ballerl hat uns den Imbiss geschenkt. Verox arbeitet dort.", "*@BALLERRL_27* HAT UNS DEN *IMBISS* GESCHENKT. *@VEROX_EDITOR* ARBEITET DORT.")],
             (5300, 900, 1.1), push=(-100, 0, 0.0), show=("verox",), hud=H3, imbiss=True, wcheer=True,
             ov=[dict(kind="tag", t="l0#0", until="l0#5", x=540, y=640, name="@ballerrl_27", role="SPENDET DEN IMBISS"),
                 dict(kind="tag", t="l0#5", until=None, x=540, y=640, name="@verox_editor", role="IMBISS-MITARBEITER")],
             wact={"verox": dict(up=[("l0#5", "l0+9")])},
             sfx=[("l0#0", "Pling, kurz"), ("l0#5", "Pling, kurz, Jubel")]),
        shot("t5s6", [L("max", "Und Dari Pedder spendet die Flutlichter. [shouts] Licht an!", "UND *@DARIPEDDER9* SPENDET DIE *FLUTLICHTER.* *LICHT AN!*")],
             (3150, 760, 1.0), push=(1500, 0, 0.0), hud=H3, imbiss=True, lights=True, dimfx=(0.0, "l0#5", 0.6, 0.6), wcheer=True,
             ov=[dict(kind="tag", t="l0#1", until=None, x=540, y=640, name="@daripedder9", role="SPENDET DIE FLUTLICHTER"),
                 dict(kind="word", t="l0#5", y=900, text="LICHT AN!", col="y")],
             sfx=[("l0#5", "Flutlicht schaltet sich an, lautes Klacken, Surren, dann Jubel")]),
        shot("t5s7", [L("max", "Neu im Block: Lennox ist unser Capo.", "*NEU* IM *BLOCK:* *@LENNOX.472* IST UNSER *CAPO.*"),
                      L("max", "Jelle ist seit Tag eins dabei und steht jetzt bei den Ultras.", "*@04.JELLE* IST SEIT *TAG 1* DABEI UND STEHT JETZT BEI DEN *ULTRAS.*")],
             (2250, 870, 1.5), push=(0, 0, 0.06), show=("lennox", "jelle"), hud=H3, imbiss=True, lights=True, dim=0.3, wcheer=True,
             ov=[dict(kind="tag", t="l0#3", until="l1", x=300, y=700, name="@lennox.472", role="CAPO DER ULTRAS"),
                 dict(kind="tag", t="l1#0", until=None, x=780, y=700, name="@04.jelle", role="ULTRA · SEIT TAG 1")],
             wact={"lennox": dict(up=[("l0#3", "l0+9")]), "jelle": dict(up=[("l1#0", "l1+9")])},
             sfx=[("l0#3", "Megafon-Durchsage, Trommelwirbel, Jubel"), ("l1#0", "Fans singen, kurz")]),
        shot("t5s8", [L("max", "Im Tor sitzt Max P R V T auf der Bank, Nummer zwölf, lange Haare.", "IM *TOR* SITZT *@MAXPRVT07* AUF DER *BANK,* NUMMER *12,* LANGE HAARE."),
                      L("max", "Und Niklas ist unser Zeugwart.", "UND *@NIKLAS1234551* IST UNSER *ZEUGWART.*")],
             (860, 880, 1.6), push=(700, 0, 0.0), show=("maxprvt", "niklas"), hud=H3, imbiss=True, lights=True, dim=0.3,
             ov=[dict(kind="tag", t="l0#3", until="l1", x=540, y=640, name="@maxprvt07", role="ERSATZTORWART · Nr. 12"),
                 dict(kind="tag", t="l1#1", until=None, x=540, y=640, name="@niklas1234551", role="ZEUGWART")],
             sfx=[("l0#3", "Pling, kurz"), ("l1#1", "Pling, kurz")]),
        shot("t5s9", [L("max", "[excited] Das ist die Aufstellung für morgen: vier, vier, zwei. Romeo verteidigt, Domme spielt im Mittelfeld.",
                        "DAS IST DIE *AUFSTELLUNG* FÜR MORGEN: *4-4-2.* *@ROMEOSTEGMANN* VERTEIDIGT, *@DOMME_125* SPIELT IM *MITTELFELD.*")],
             (2200, 1050, 0.95), push=(0, 0, 0.04), hud=H3, imbiss=True, lights=True, dim=0.4, hold=1.5,
             ov=[dict(kind="lineup", t="l0#5", until=None, y=1000, title="AUFSTELLUNG 4-4-2", rows=[
                 [(1, "Sabine", (110, 210, 90))],
                 [(14, "Tim", (108, 75, 208)), (5, "Kalle", (108, 75, 208)), (6, "@romeostegmann", (108, 75, 208)), (7, "Jonas", (108, 75, 208))],
                 [(10, "Rob (C)", (255, 200, 46)), (8, "@domme_125", (108, 75, 208)), (9, "Ömer", (108, 75, 208)), (77, "@kxrlian", (108, 75, 208))],
                 [(11, "Jeremy", (108, 75, 208)), (17, "Rocco", (108, 75, 208))]])],
             sfx=[("l0#0", "Fanfare, kurz"), ("l0#12", "Pling, kurz")]),
        shot("t5s10", [L("max", "Denn morgen steigt unser erstes Auswärtsspiel!", "DENN *MORGEN* STEIGT UNSER ERSTES *AUSWÄRTSSPIEL!*"),
                       L("max", "Und dafür brauchen wir ein Auswärtstrikot.", "UND DAFÜR BRAUCHEN WIR EIN *AUSWÄRTSTRIKOT.*"),
                       L("max", "Schreibt eure Trikot-Ideen in die Kommentare. Der Top-Kommentar wird unser neues Auswärtstrikot.",
                         "SCHREIBT EURE *TRIKOT-IDEEN* IN DIE KOMMENTARE. DER *TOP-KOMMENTAR* WIRD UNSER NEUES *AUSWÄRTSTRIKOT.*")],
             (2800, 880, 0.9), push=(-900, 0, 0.0), hud=H3, imbiss=True, lights=True, dim=0.3, wcheer=True,
             ov=[dict(kind="signing", t="l0#1", until="l1", y=640, label="MORGEN", name="AUSWÄRTSSPIEL", role="DAS ERSTE MAL AUSWÄRTS", price="TRIKOT GESUCHT", col="o"),
                 dict(kind="comment", t="l2#2", until=None, y=640, user="dein.name", text="Meine Auswärtstrikot-Idee ...", likes="9.999")],
             sfx=[("l0#1", "Fanfare, kurz, Jubel"), ("l2#2", "Messenger-Pling, Like-Pop")]),
        shot("t5s11", [L("max", "[excited] Und was bauen wir als Nächstes?", "UND WAS *BAUEN* WIR ALS *NÄCHSTES?*"),
                       L("max", "A: die Gegengerade, fünfzehnhundert Euro.", "*A:* DIE *GEGENGERADE,* *1.500 €.*"),
                       L("max", "B: ein Trainingsplatz, achthundert Euro.", "*B:* EIN *TRAININGSPLATZ,* *800 €.*"),
                       L("max", "C: ein Mannschaftsbus, zwölfhundert Euro.", "*C:* EIN *MANNSCHAFTSBUS,* *1.200 €.*"),
                       L("max", "Jeder Like bringt einen Euro, jeder Follower fünf und jedes Teilen drei.", "JEDER *LIKE* BRINGT *1 €,* JEDER *FOLLOWER* *5 €* UND JEDES *TEILEN* *3 €.*"),
                       L("max", "[whispers] Schreibt A, B oder C. Und teilt das Video!", "SCHREIBT *A, B ODER C.* UND *TEILT* DAS VIDEO!")],
             (2800, 880, 0.85), push=(2600, 0, 0.0), hud=H3, imbiss=True, lights=True, dim=0.5, hold=3.0,
             ov=[dict(kind="choice3", t=0.0, q="WAS BAUEN WIR ALS NÄCHSTES?", next=6, share=True,
                      a=("GEGENGERADE", "NEUE TRIBÜNE LINKS", "1.500 €"),
                      b=("TRAININGSPLATZ", "FÜR DIE MANNSCHAFT", "800 €"),
                      c=("MANNSCHAFTSBUS", "FÜR AUSWÄRTSSPIELE", "1.200 €"),
                      at=["l1#0", "l2#0", "l3#0"])],
             sfx=[(0.0, "Game-Show-Fanfare, kurz"), ("l1#0", "Pling, kurz"), ("l2#0", "Pling, kurz"), ("l3#0", "Pling, kurz"), ("l5", "Ticken einer Uhr, leise, bis zum Ende")]),
    ]
    return {
        "tag": 5, "title": "Der krasse Stuermer", "variant": variant, "hud0": H0,
        "world_actors": world_actors, "shots": shots,
        "caption": "", "tags": "#fussball #fcgraetsche #verein #storytime #comic #deutsch #kreisklasse #fyp",
        "pinned": "Schreib deine AUSWÄRTSTRIKOT-IDEE in die Kommentare! A = Gegengerade 1.500 € | B = Trainingsplatz 800 € | C = Mannschaftsbus 1.200 €. 1 Like = 1 € · 1 Follower = 5 € · 1 Teilen = 3 €.",
    }


def get(tag, variant="A"):
    return {1: lambda: tag1(), 2: lambda: tag2(variant), 3: lambda: (tag3w() if variant == "B" else tag3(variant)), 4: lambda: tag4(variant), 5: lambda: tag5(variant)}[tag]()


JOBS = [(1, "A"), (2, "A"), (3, "A"), (3, "B"), (4, "A"), (5, "A")]
