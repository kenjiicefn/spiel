# -*- coding: utf-8 -*-
"""Story-Daten fuer OBDACHLOS ODER MILLIONAER? (Tag 1-3).
Eine Quelle -> Skripte, ElevenLabs-Texte, SFX-Listen und Render-Timeline.

Zeilenformat: (wer, gesprochener Text mit ElevenLabs-Tags, Untertitel mit *Highlight*)
"""

SERIES = "OBDACHLOS ODER MILLIONÄR?"
GOLD_, PINK_, CYAN_, RED_, GREEN_ = (255, 200, 46), (255, 105, 160), (110, 220, 255), (255, 77, 77), (61, 220, 132)

# Stimmen: wer -> (Datei-Kuerzel, Beschreibung)
VOICES = {
    "max":    ("max",   "Max (19): junger Mann, schnell, panisch-ironisch, Storyteller direkt in die Kamera"),
    "mama":   ("mama",  "Mama: Frau um die 45-50, streng, laut, trocken. Kommt immer aus dem Off (Tür/Flur)"),
    "hakan":  ("neben", "Hakan (Pfandleiher): ruhiger Mann, trockener Humor"),
    "marvin": ("neben", "Marvin Millionär (Online-Coach): glatt, überheblich, Verkäufer-Stimme"),
    "gerda":  ("neben", "Gerda (74): freundliche Oma, etwas zittrig"),
    "bus":    ("neben", "Busfahrer: genervt, kurz angebunden"),
    "oma":    ("neben", "Oma: liebevoll, schwerhörig, schenkt gern"),
    "beamter": ("beamter", "Hauptkommissar Brandt (Polizei): Mann 40-50, tief, kontrolliert, bürokratisch, lange Pausen, kaum Emotion"),
    "leitstelle": ("leitstelle", "Leitstelle (Funk): Frau, sachlich, knapp"),
    "harry": ("harry", "Harry Prime: tief, ruhig, kalt, wird verzerrt"),
}


def L(who, say, cap=None):
    import re
    plain = re.sub(r"\[[^\]]*\]", "", say)
    plain = re.sub(r"\s+", " ", plain).strip()
    return {"who": who, "say": say, "cap": cap or plain}


def btc():
    """Bitcoin-Spende (community.json 'bitcoin'): Anzahl, aktueller Kurs, Spendername."""
    import track
    return track.load()["bitcoin"]


def community(tag=2):
    """Echte Zahlen fuer den Start von Tag `tag` (community.json, gepflegt von src/track.py)."""
    import track
    d = track.load()
    lk, fo, b = track.payout(d, tag)
    return {"likes": lk, "followers": fo, "bonus": b}


# ----------------------------------------------------------------- TAG 1
def tag1():
    return {
        "tag": 1, "title": "Der Zettel",
        "hud0": {"konto": 3.47, "rw": 0},
        "shots": [
            {"id": "t1s1", "bg": "room", "hud": {"konto": 3.47, "rw": 0},
             "char": dict(pose="hold", face="shock", prop="auszug"),
             "slam": ["OBDACHLOS", "ODER MILLIONÄR?"],
             "sfx": [(0.0, "Schallplatten-Kratzer (record scratch), dann tiefer Bass-Drop mit Hall"),
                     (0.4, "Kurzer Comedy-Stinger: panische Streicher, 1 Sekunde")],
             "lines": [
                 L("max", "[nervous] Das hier ist mein gesamtes Geld. Drei Euro siebenundvierzig.",
                   "DAS HIER IST MEIN GESAMTES GELD. *3,47 €.*"),
                 L("max", "[sighs] In hundert Tagen schmeißt Mama mich raus. Außer ich werde... Millionär.",
                   "IN 100 TAGEN SCHMEISST MAMA MICH RAUS. AUSSER ICH WERDE... *MILLIONÄR.*"),
             ]},
            {"id": "t1s2", "bg": "kitchen", "hud": {"konto": 3.47, "rw": 0},
             "char": dict(pose="point", face="worry"),
             "ov": [dict(kind="note", t="l0#3", until="l2#0", text=["Ab dem 1. zahlst du", "400 € Miete.", "Sonst stehen deine", "Koffer vor der Tür.", "– Mama"]),
                    dict(kind="sticker", t="l2#0", until="l3", y=480, col="r", label="MIETE", val="−400 €", snd="alert"),
                    dict(kind="sticker", t="l2#5", until="l3", y=680, col="g", label="GEHALT", val="+538 €", snd="kaching")],
             "sfx": [("l0#3", "Papier klatscht auf einen Holztisch"),
                     ("l3", "Tür knallt weit entfernt, dumpfer Schrei aus dem Flur")],
             "lines": [
                 L("max", "Gestern lag dieser Zettel auf meinem Bett.", "GESTERN LAG DIESER *ZETTEL* AUF MEINEM BETT."),
                 L("max", "[sighs] Ja, ich hab meine Ausbildung abgebrochen. Ich weiß, ich weiß.", "JA, ICH HAB MEINE *AUSBILDUNG* ABGEBROCHEN. ICH WEISS, ICH WEISS."),
                 L("max", "Vierhundert Euro Miete. Mein Gehalt? [deadpan] Fünfhundertachtunddreißig. Minijob. Pizza ausfahren.",
                   "400 € MIETE. MEIN GEHALT? *538 €.* MINIJOB. PIZZA AUSFAHREN."),
                 L("mama", "[firm] Maaax! Hast du den Zettel gelesen?!", "MAMA: MAAAX! HAST DU DEN ZETTEL GELESEN?!"),
                 L("max", "[whispers] Sie hat Ohren wie eine Fledermaus.", "SIE HAT OHREN WIE EINE *FLEDERMAUS.*"),
             ]},
            {"id": "t1s3", "bg": "dark", "hud": {"konto": 3.47, "rw": 0},
             "char": dict(pose="shrug", face="deadpan", y=1180, scale=0.62),
             "ov": [dict(kind="math", t="l0#0", at=["l0#0", "l0#2", "l0#5", "l0#7"], rows=[("1.000.000 €", "w"), ("÷ 538 €", "w"), ("= 1.859 MONATE", "g"), ("= 155 JAHRE", "r")])],
             "sfx": [("l0#0", "Taschenrechner-Tippen, schnell"), ("l0#8+0.3", "Trauriges Posaunen-'Wah-wah-wah'")],
             "lines": [
                 L("max", "Eine Million durch mein Gehalt? Das sind hundertfünfundfünfzig Jahre.",
                   "EINE MILLION DURCH MEIN GEHALT? DAS SIND *155 JAHRE.*"),
                 L("max", "[sighs] Ich hab aber nur hundert Tage.", "ICH HAB ABER NUR *100 TAGE.*"),
             ]},
            {"id": "t1s3b", "bg": "dark", "hud": {"konto": 3.47, "rw": 0},
             "char": dict(pose="armsup", face="joy", y=1230, scale=0.55),
             "ov": [dict(kind="rule", t="l0#5", at=["l0#7", "l0#12"], title="AB JETZT")],
             "sfx": [("l0#5", "Jingle, triumphal, 'Ta-da!'"), ("l0#16", "Münzen klimpern, Jackpot")],
             "lines": [
                 L("max", "Aber ich hab ja euch. Ab jetzt gilt: [excited] Jeder Like ist ein Euro für mich. Jeder Follower sind fünf Euro.",
                   "ABER ICH HAB JA *EUCH.* AB JETZT: *1 LIKE = 1 €.* *1 FOLLOWER = 5 €.*"),
                 L("max", "Die Likes unter diesem Video landen morgen auf meinem Konto. [whispers] Kein Druck.",
                   "DIE LIKES UNTER DIESEM VIDEO LANDEN *MORGEN* AUF MEINEM KONTO. KEIN DRUCK."),
             ]},
            {"id": "t1s4", "bg": "room", "hud": {"konto": 3.47, "rw": 0},
             "char": dict(pose="phone", face="smug", prop="phone"),
             "ov": [dict(kind="chat", t="l0#4", title="Kleinanzeigen", at=["l0#5", "l0#7+0.1", "l1#0", "l1#2"], msgs=[
                 ("me", "Sneaker, nur 1x getragen. VB 80 €"),
                 ("dieter", "Dieter_89: Letzter Preis?"),
                 ("me", "80 €."),
                 ("dieter", "Dieter_89: Nehme 12 €. Hole in 5 Min ab"),
             ]),
                 dict(kind="konto_pop", t="l2", text="+12 €")],
             "hud_events": [("l2", {"konto": 15.47})],
             "sfx": [("l0#5", "Messenger-Pling x4 im Abstand von je 1 Sekunde"), ("l2", "Kassen-Klingeln, 'Cha-Ching'")],
             "lines": [
                 L("max", "Also verkaufe ich alles. Zuerst meine Sneaker. Achtzig Euro.",
                   "ICH VERKAUFE ALLES. ERST DIE SNEAKER. *80 €.*"),
                 L("max", "[laughs] Dieter bietet zwölf Euro. Für Schuhe, die hundertachtzig gekostet haben.",
                   "DIETER BIETET *12 €.* FÜR SCHUHE, DIE 180 € GEKOSTET HABEN."),
                 L("max", "Ich nehm's. Ich hab keine Wahl.", "ICH NEHM'S. ICH HAB KEINE WAHL."),
                 L("max", "Als Nächstes: mein Fahrrad. Meine Switch. Meine Zimmerpflanze. [whispers] Karl.",
                   "ALS NÄCHSTES: FAHRRAD. SWITCH. ZIMMERPFLANZE. *KARL.*"),
             ]},
            {"id": "t1s5", "bg": "hall", "hud": {"konto": 15.47, "rw": 0},
             "hud_events": [("l0#9", {"rw": 40})],
             "char": dict(pose="handshead", face="scream", x=330),
             "ov": [dict(kind="mama_door", t=0.0),
                    dict(kind="sticker", t="l1#5", y=470, col="r", label="BRAUCHE", val="400 €", snd="alert"),
                    dict(kind="sticker", t="l1#9", y=670, col="y", label="HAB", val="15 €", snd="pop")],
             "sfx": [(0.0, "Tür fliegt auf, lauter Knall"), ("l1#0", "Dramatischer Orchester-Hit, dann Stille")],
             "lines": [
                 L("mama", "[firm] Max! Die Miete ist nicht am Monatsende. Sondern am Freitag!",
                   "MAMA: DIE MIETE IST NICHT AM MONATSENDE. SONDERN AM *FREITAG!*"),
                 L("max", "[gasps] Freitag?! Das sind sieben Tage. Ich brauche vierhundert Euro und hab fünfzehn.",
                   "FREITAG?! 7 TAGE. ICH BRAUCHE *400 €.* ICH HAB *15 €.*"),
             ]},
            {"id": "t1s6", "bg": "room", "hud": {"konto": 15.47, "rw": 40},
             "char": dict(pose="idle", face="think", x=540),
             "ov": [dict(kind="watch", t="l0#2"), dict(kind="course", t="l0#6")],
             "sfx": [("l0#2", "Alte Taschenuhr tickt, Glockenspiel-Plink"), ("l0#6", "Werbe-Jingle, übertrieben glitzernd, 'Ding!'"),
                     ("l2", "Spannungs-Puls, tiefer Herzschlag, 3 Schläge")],
             "lines": [
                 L("max", "Zwei Ideen. Opas alte Uhr. Oder dieser Online-Kurs: In sieben Tagen zum Millionär. Nur neunundvierzig Euro.",
                   "IDEE A: *OPAS UHR.* IDEE B: ONLINE-KURS „IN 7 TAGEN ZUM MILLIONÄR“. NUR *49 €.*"),
                 L("max", "Beide Ideen sind schlecht. [laughs] Deshalb entscheidet ihr.", "BEIDE IDEEN SIND SCHLECHT. DESHALB *ENTSCHEIDET IHR.*"),
                 L("max", "[whispers] Schreibt A oder B. Und lasst einen Like da. Jeder Euro zählt.", "SCHREIBT *A ODER B.* UND LASST EINEN *LIKE* DA. JEDER EURO ZÄHLT."),
             ]},
            {"id": "t1s7", "bg": "dark", "hud": {"konto": 15.47, "rw": 40}, "hold": 5.0,
             "char": None,
             "ov": [dict(kind="choice", t=0.0, q="WIE HOLT MAX DIE MIETE?", next=2,
                         a=("Opas Uhr verkaufen", ["WERT: CA. 400 €", "RAUSWURF +10 %"]),
                         b=("Millionär-Kurs kaufen", ["KOSTEN: 49 €", "VERSPRECHEN: 10.000 €"]))],
             "sfx": [(0.0, "Game-Show-Fanfare, kurz"), (2.0, "Ticken einer Uhr, leise, bis zum Ende")],
             "lines": []},
        ],
        "caption": "Tag 1: Obdachlos oder Millionär? 3,47 € auf dem Konto, Mama will Miete. 1 Like = 1 €, 1 Follower = 5 €. Opas Uhr oder der Millionär-Kurs? A oder B 👇",
        "tags": "#storytime #comic #deutsch #duentscheidest #millionär #obdachlos #mama #fyp",
        "pinned": "A = Opas Uhr verkaufen ⌚  |  B = Millionär-Kurs kaufen 📈  — schreib A oder B, Mehrheit entscheidet Tag 2!",
    }


# ----------------------------------------------------------------- TAG 2
def tag2(variant):
    import math
    from numwords import num_de, eur_words, eur_cap
    A = variant == "A"
    # Abstimmung Tag 1 (echt): 67 Stimmen, 67 % fuer A (Opas Uhr)
    pa, pb = (67, 33) if A else (33, 67)
    poll = dict(kind="poll", t=0.0, a=("Opas Uhr", pa), b=("Millionär-Kurs", pb),
                votes="67 Stimmen", winner="a" if A else "b")
    # --- Community-Kasse: echte Likes/Follower von Tag 1 ---
    com = community()
    lk, fo, bonus = com["likes"], com["followers"], com["bonus"]
    K0 = 15.47                       # Stand Ende Tag 1
    KP = round(K0 + 30, 2)           # nach Uhr (A) bzw. Kettenbrief (B): beides +30 netto
    K1 = round(KP + bonus, 2)        # nach der Community-Auszahlung
    KEND = 395.47                    # Tag 3 erwartet diesen Stand -> der Rueckkauf-Preis gleicht aus
    BB = round(K1 - KEND, 2)         # Rueckkauf der Uhr (A) bzw. Lizenzgebuehr (B)
    if BB < 35:
        raise ValueError(f"Community-Bonus {bonus} EUR passt nicht zur Tag-2-Dramaturgie (Ausgleich {BB} EUR) - Folge muss neu geplant werden.")
    W = lambda n: num_de(n)
    payout = {"id": "t2c", "bg": "dark", "hud": {"konto": KP, "rw": 50 if A else 65},
              "char": dict(pose="armsup", face="joy", y=1230, scale=0.55),
              "ov": [dict(kind="math", t="l0#8", at=["l0#9", "l0#12", "l1#0"],
                          rows=[(f"{lk} LIKES × 1 €", "w"), (f"{fo} FOLLOWER × 5 €", "w"), (f"= +{bonus} €", "g")]),
                     dict(kind="konto_pop", t="l1#2", text=f"+{bonus} €")],
              "hud_events": [("l1#2", {"konto": K1})],
              "sfx": [("l0#8", "Taschenrechner-Tippen"), ("l1#2", "Jubel kurz")],
              "lines": [
                  L("max", f"[excited] Zum Glück hab ich euch! Gestern habt ihr geliefert: {W(lk)} Likes und {W(fo)} Follower.",
                    f"ZUM GLÜCK HAB ICH *EUCH!* GESTERN HABT IHR GELIEFERT: *{lk} LIKES* UND *{fo} FOLLOWER.*"),
                  L("max", f"Das sind {eur_words(bonus)}. Konto: {eur_words(K1)}.",
                    f"DAS SIND *+{bonus} €.* KONTO: *{eur_cap(K1)}.*"),
              ]}
    donate = {"id": "t2d", "bg": "dark", "hud": {"konto": K1, "rw": 50 if A else 65}, "hold": 0.6,
              "char": dict(pose="pointcam", face="smug", y=1230, scale=0.55),
              "ov": [dict(kind="donate", t="l0#1", at=["l0#12", "l1#1", "l1#3", "l1#5"], title="SPENDEN-BOX")],
              "sfx": [("l0#1", "Jingle, freundlich, 'Ta-da!'")],
              "lines": [
                  L("max", "[excited] Neu: die Spendenbox! Schreibt in die Kommentare, was ihr mir spendet. Zum Beispiel: tausend Euro.",
                    "NEU: DIE *SPENDENBOX!* SCHREIBT IN DIE KOMMENTARE, WAS IHR MIR SPENDET. ZUM BEISPIEL: *1.000 €.*"),
                  L("max", "Oder Gegenstände. Oder Jobangebote. [whispers] Der Top-Kommentar wird gespendet.",
                    "ODER *GEGENSTÄNDE.* ODER *JOBANGEBOTE.* DER *TOP-KOMMENTAR* WIRD GESPENDET."),
              ]}
    intro_a = [
        {"id": "t2a1", "bg": "pawn", "hud": {"konto": K0, "rw": 40},
         "char": dict(pose="hold", face="shock", prop="watch"),
         "ov": [dict(kind="stamp", t="l1", text="ROLAX", color="r")],
         "hud_events": [("l2", {"konto": KP})],
         "sfx": [(0.0, "Türglocke eines Ladens, 'Ding-Dong'"), ("l1", "Stempel-Schlag, laut"),
                 ("l2", "Münzen klimpern, kurz, enttäuscht")],
         "lines": [
             L("max", "[nervous] Opas Uhr. Ich dachte vierhundert. Der Pfandleiher sagt: Das ist keine Rolex.",
               "OPAS UHR. ICH DACHTE *400 €.* DER PFANDLEIHER SAGT: DAS IST KEINE ROLEX."),
             L("hakan", "[laughs] Das ist eine Rolax. Dreißig Euro, mein Freund.", "HAKAN: DAS IST EINE *ROLAX.* 30 €, MEIN FREUND."),
             L("max", f"Dreißig. Konto: {eur_words(KP)}.", f"30 €. KONTO: *{eur_cap(KP)}*"),
         ]},
        {"id": "t2a2", "bg": "hall", "hud": {"konto": KP, "rw": 40},
         "hud_events": [(1.0, {"rw": 50})],
         "char": dict(pose="handshead", face="scream", x=330),
         "ov": [dict(kind="mama_door", t=0.0)],
         "sfx": [(0.0, "Haustür fliegt auf"), (0.4, "Schritte, schnell, wütend")],
         "lines": [
             L("mama", "[firm] Max?! Wo ist Opas Uhr?! Du holst sie zurück. Heute!", "MAMA: MAX?! WO IST *OPAS UHR?!* DU HOLST SIE *ZURÜCK.* HEUTE!"),
         ]},
    ]
    buyback_a = {"id": "t2e", "bg": "pawn", "hud": {"konto": K1, "rw": 50},
                 "char": dict(pose="hold", face="shock", prop="watch"),
                 "ov": [dict(kind="konto_pop", t="l1#5", text=f"−{int(BB)} €")],
                 "hud_events": [("l1#5", {"konto": KEND})],
                 "sfx": [(0.0, "Türglocke eines Ladens, 'Ding-Dong'"), ("l3", "Ba-dum-tss, Comedy-Drums")],
                 "lines": [
                     L("max", "[nervous] Hakan, ich brauche Opas Uhr zurück. Sofort.", "HAKAN, ICH BRAUCHE *OPAS UHR* ZURÜCK. SOFORT."),
                     L("hakan", f"[laughs] Natürlich. Die Rolax kostet jetzt {eur_words(BB)}.", f"HAKAN: DIE *ROLAX* KOSTET JETZT *{int(BB)} €.*"),
                     L("max", "Ich hab sie dir für dreißig verkauft!", "ICH HAB SIE DIR FÜR *30 €* VERKAUFT!"),
                     L("hakan", "Ja. Und jetzt hat sie Familiengeschichte.", "HAKAN: JA. UND JETZT HAT SIE *FAMILIENGESCHICHTE.*"),
                     L("max", "[sighs] Konto: dreihundertfünfundneunzig Euro siebenundvierzig.", "KONTO: *395,47 €.*"),
                 ]}
    buyback_b = {"id": "t2f", "bg": "room", "hud": {"konto": K1, "rw": 65},
                 "char": dict(pose="phone", face="shock", prop="phone"),
                 "ov": [dict(kind="konto_pop", t="l0#4", text=f"−{int(BB)} €")],
                 "hud_events": [("l0#4", {"konto": KEND})],
                 "sfx": [(0.0, "Kreditkarten-Piepen, Kassenton, leicht negativ")],
                 "lines": [
                     L("marvin", f"Weiterverkauf verboten. Lizenzgebühr: {eur_words(BB)}.", f"MARVIN: WEITERVERKAUF VERBOTEN. LIZENZGEBÜHR: *{int(BB)} €.*"),
                     L("max", "[sighs] Stand im Kleingedruckten. Konto: dreihundertfünfundneunzig Euro siebenundvierzig.",
                       "STAND IM KLEINGEDRUCKTEN. KONTO: *395,47 €.*"),
                 ]}
    intro_b = [
        {"id": "t2b1", "bg": "room", "hud": {"konto": K0, "rw": 40},
         "char": dict(pose="idle", face="deadpan", x=540),
         "ov": [dict(kind="video", t=0.4, name="Marvin Millionär", text="LEKTION 1", sub="VERKAUFE DIESEN KURS WEITER"),
                dict(kind="konto_pop", t="l0+1.2", text="−49 €"), dict(kind="konto_pop", t="l2+4.6", text="+79 €")],
         "hud_events": [("l0+1.2", {"konto": round(K0 - 49, 2)}), ("l2+5.0", {"konto": KP})],
         "sfx": [("l0+1.2", "Kreditkarten-Piepen, Kassenton, leicht negativ"), ("l1", "Werbe-Jingle, extra glitzernd"),
                 ("l2+5.0", "Kassen-Klingeln, 'Cha-Ching'")],
         "lines": [
             L("max", "Ich hab den Kurs gekauft. Neunundvierzig Euro. Lektion eins:",
               "ICH HAB DEN KURS GEKAUFT. *49 €.* LEKTION EINS:"),
             L("marvin", "Verkaufe diesen Kurs weiter.", "MARVIN: VERKAUFE DIESEN KURS WEITER."),
             L("max", f"[deadpan] Das ist keine Lektion. Das ist ein Kettenbrief. Ich verkauf ihn an Dieter. Für neunundsiebzig Euro. Konto: {eur_words(KP)}.",
               f"DAS IST KEINE LEKTION. DAS IST EIN *KETTENBRIEF.* ICH VERKAUF IHN AN DIETER FÜR 79 €. KONTO: *{eur_cap(KP)}*"),
         ]},
        {"id": "t2b2", "bg": "hall", "hud": {"konto": KP, "rw": 40},
         "hud_events": [(1.0, {"rw": 65})],
         "char": dict(pose="handshead", face="scream", x=330),
         "ov": [dict(kind="mama_door", t=0.0)],
         "sfx": [(0.0, "Haustür fliegt auf"), (0.4, "Schritte, schnell, wütend")],
         "lines": [
             L("mama", "[firm] Max?! Wer ist Marvin Millionär?!", "MAMA: MAX?! WER IST *MARVIN MILLIONÄR?!*"),
         ]},
    ]
    body = [
        {"id": "t2s6", "bg": "hall", "hud": {"konto": 395.47, "rw": 50 if A else 65},
         "hud_events": [("l1", {"rw": 60})],
         "char": dict(pose="phone", face="worry", x=330, prop="konto_phone"),
         "ov": [dict(kind="mama_door", t=0.0), dict(kind="clock", t=0.2, text="FREITAG 06:00")],
         "sfx": [(0.0, "Wecker klingelt, früh am Morgen"), ("l1", "Dumpfer Gong, Gerichts-Stimmung")],
         "lines": [
             L("mama", "Freitag, sechs Uhr. Zeig Konto.", "MAMA: FREITAG, 6 UHR. ZEIG KONTO."),
             L("mama", "Dir fehlen vier Euro dreiundfünfzig.", "MAMA: DIR FEHLEN *4,53 €.*"),
         ]},
        {"id": "t2s7", "bg": "hall", "hud": {"konto": 395.47, "rw": 60},
         "char": dict(pose="idle", face="scream", x=330),
         "ov": [dict(kind="koffer", t=0.2)],
         "sfx": [(0.2, "Koffer wird vor die Tür gestellt, Rollen-Quietschen"), ("l0+3.0", "Grillen zirpen, peinliche Stille")],
         "lines": [
             L("max", "[whispers] Wegen vier Euro dreiundfünfzig stehe ich auf der Straße.",
               "WEGEN *4,53 €* STEHE ICH AUF DER STRASSE."),
             L("max", "Mama schaut mich an wie ein Löwe ein Zebra. [nervous] Und ich bin das Zebra.",
               "MAMA SCHAUT MICH AN WIE EIN LÖWE EIN ZEBRA. UND ICH BIN DAS *ZEBRA.*"),
         ]},
        {"id": "t2s8", "bg": "dark", "hud": {"konto": 395.47, "rw": 60}, "hold": 5.0,
         "char": None,
         "ov": [dict(kind="choice", t=0.0, q="WIE HOLT MAX DIE LETZTEN 4,53 €?", next=3,
                     a=("Mama anflehen", ["RAUSWURF −10 %", "PREIS: HAUSARBEIT"]),
                     b=("Oma anrufen", ["OMA SCHENKT GERN", "OMA PETZT AUCH GERN"]))],
         "sfx": [(0.0, "Game-Show-Fanfare, kurz"), (2.0, "Ticken einer Uhr, leise, bis zum Ende")],
         "lines": []},
    ]
    return {
        "tag": 2, "title": "Der Pfandleiher" if A else "Der Kettenbrief", "variant": variant,
        "hud0": {"konto": 15.47, "rw": 40},
        "recap": poll,
        "shots": [dict(id="t2p", bg="dark", hud={"konto": 15.47, "rw": 40}, char=dict(pose="idle", face="sarcasm", y=1250, scale=0.55),
                       ov=[poll], sfx=[(0.0, "Whoosh, Karte fährt ein"), (1.8, "Kurzer Trommelwirbel, dann Cymbal")],
                       lines=[L("max", "[sarcastic] Letzte Folge habt ihr entschieden. Danke. Ihr Verräter.",
                                "LETZTE FOLGE HABT *IHR* ENTSCHIEDEN. DANKE. IHR VERRÄTER."),
                              L("max", "Tag zwei von hundert. Konto: fünfzehn Euro siebenundvierzig. Rauswurf: vierzig Prozent. [sighs] Los geht's.",
                                "TAG *2* VON 100. KONTO: *15,47 €.* RAUSWURF: *40 %.* LOS GEHT'S.")])]
                  + (intro_a if A else intro_b) + [payout, donate, buyback_a if A else buyback_b] + body,
        "caption": "Tag 2: Max hat nur noch 4,53 € Lücke bis zur Miete. NEU: Spendenbox – schreib in die Kommentare, was du Max spendest (Geld, Gegenstände, Jobs). Der Top-Kommentar wird gespendet! Mama anflehen oder Oma anrufen? 👇 A oder B",
        "tags": "#storytime #comic #deutsch #duentscheidest #millionär #obdachlos #mama #fyp",
        "pinned": "A = Mama anflehen 🥺  |  B = Oma anrufen 👵 — schreib A oder B!  |  Spendenbox: schreib in die Kommentare, was du Max spendest (💸 Geld, 🎁 Gegenstände, 💼 Jobangebote). Der Top-Kommentar wird gespendet!",
    }


# ----------------------------------------------------------------- TAG 3
def tag3(variant):
    A = variant == "A"
    poll = dict(kind="poll", t=0.0, a=("Mama anflehen", 73 if A else 27), b=("Oma anrufen", 27 if A else 73),
                votes="648 Stimmen", winner="a" if A else "b")
    k = 0.00 if A else 0.47
    com = community(3)
    lk, fo, bonus = com["likes"], com["followers"], com["bonus"]
    K3 = round(k + bonus, 2)
    from numwords import eur_words as _ew, num_de as _nd0
    views = 14000
    intro_a = [
        {"id": "t3a1", "bg": "hall", "hud": {"konto": 395.47, "rw": 60},
         "hud_events": [("l2", {"konto": 0.00, "rw": 50})],
         "char": dict(pose="clasp", face="beg", x=330),
         "ov": [dict(kind="mama_door", t=0.0), dict(kind="konto_pop", t="l2", text="−395,47 €")],
         "sfx": [(0.0, "Kniefall, Rumms"), ("l2", "Geldscheine werden gezählt, Rascheln, dann Stempel")],
         "lines": [
             L("max", "[desperate] Mama, bitte. Ich mach alles. Ich zahl den Rest nächsten Monat.", "MAMA, BITTE. ICH MACH *ALLES.*"),
             L("mama", "Drei Wochen Hausarbeit. Bad, Fenster, Keller.", "MAMA: DREI WOCHEN *HAUSARBEIT.* BAD, FENSTER, KELLER."),
             L("max", "Deal. Konto: null Euro.", "DEAL. KONTO: *0 €.*"),
         ]},
    ]
    intro_b = [
        {"id": "t3b1", "bg": "room", "hud": {"konto": 395.47, "rw": 60},
         "hud_events": [("l0+1.5", {"konto": 400.47}), ("l1+3.4", {"konto": 0.47}), ("l2+0.8", {"rw": 75})],
         "char": dict(pose="phone", face="shock", prop="phone"),
         "ov": [dict(kind="konto_pop", t="l0+1.5", text="+5 €"), dict(kind="konto_pop", t="l1+3.4", text="−400 €")],
         "sfx": [(0.0, "Wählton, altes Telefon, dann Klicken"), ("l0+1.5", "Kleines Pling, PayPal-ähnlich"), ("l2", "Mama-Schrei von weitem")],
         "lines": [
             L("oma", "Ach Junge, hier sind fünf Euro. Kauf dir was Schönes.", "OMA: ACH JUNGE, HIER SIND *5 €.* KAUF DIR WAS SCHÖNES."),
             L("max", "Oma, ich brauch vier Euro dreiundfünfzig. [sighs] Danke. Miete bezahlt.", "OMA, ICH BRAUCH *4,53 €.* DANKE. MIETE BEZAHLT."),
             L("mama", "[firm] Oma hat angerufen. Du schnorrst?!", "MAMA: OMA HAT ANGERUFEN. DU *SCHNORRST?!*"),
         ]},
    ]
    kk = f"{k:.2f}".replace(".", ",")
    from numwords import num_de as _nd
    bt = btc()
    BTC_EUR = int(bt["anzahl"] * bt["kurs_eur"])
    BTC_K = int(round(BTC_EUR / 1000))
    BTC_WORDS = _nd(BTC_K)
    FINDERLOHN = int(round((25 + 0.03 * (BTC_EUR - 500)) / 100.0) * 100)   # Finderlohn: 5 % bis 500 EUR, 3 % darueber
    body = [
        {"id": "t3s3", "bg": "kitchen", "hud": {"konto": k, "rw": 50 if A else 75},
         "hud_events": [("l0#5", {"rw": 70})],
         "char": dict(pose="idle", face="deadpan", x=540),
         "ov": [dict(kind="mama_door", t=0.0),
                dict(kind="sticker", t="l0#5", label="INFLATION", val=f"{70 - (50 if A else 75):+d} %".replace("-", "−"),
                     col="r" if A else "g", y=470, snd="alert")],
         "sfx": [(0.0, "Küchengeräusche, Tasse klirrt"), ("l1+0.5", "Ba-dum-tss, Comedy-Drums")],
         "lines": [
             L("mama", "Nächsten Monat sind es fünfhundert Euro. Inflation.", "MAMA: NÄCHSTEN MONAT *500 €.* INFLATION."),
             L("max", "[deadpan] Inflation. In meiner Küche.", "INFLATION. IN MEINER KÜCHE."),
             L("max", "Hundert Euro mehr. Für dasselbe Zimmer. Mit demselben Schimmel.", "*100 €* MEHR. FÜR DASSELBE ZIMMER. MIT DEMSELBEN *SCHIMMEL.*"),
         ]},
        {"id": "t3s4", "bg": "dark", "hud": {"konto": k, "rw": 70},
         "char": dict(pose="shrug", face="worry", y=1180, scale=0.62),
         "ov": [dict(kind="math", t=0.3, rows=[("GEHALT 538 €", "w"), ("− MIETE 500 €", "r"), ("= 38 €", "g"), ("ZIEL: 1.000.000 €", "w")])],
         "sfx": [(0.3, "Taschenrechner-Tippen"), ("l1", "Trauriges Posaunen-'Wah-wah-wah'")],
         "lines": [
             L("max", "Gehalt: fünfhundertachtunddreißig. Miete: fünfhundert. Übrig: achtunddreißig Euro. Ich brauche keinen Plan B.",
               "GEHALT *538 €.* MIETE *500 €.* ÜBRIG: *38 €.* ICH BRAUCHE KEINEN PLAN B."),
             L("max", "[whispers] Ich brauche euch.", "ICH BRAUCHE *EUCH.*"),
         ]},
        {"id": "t3c", "bg": "dark", "hud": {"konto": k, "rw": 70},
         "char": dict(pose="armsup", face="joy", y=1230, scale=0.55),
         "ov": [dict(kind="math", t="l0#8", at=["l0#9", "l0#12", "l1#0"],
                     rows=[(f"{lk} LIKES × 1 €", "w"), (f"{fo} FOLLOWER × 5 €", "w"), (f"= +{bonus:,} €".replace(",", "."), "g")]),
                dict(kind="konto_pop", t="l1#2", text=f"+{bonus:,} €".replace(",", ".")),
                dict(kind="sticker", t="l2#1", label="AUFRUFE", val=f"{views:,}".replace(",", "."), col="y", y=930, snd="coin")],
         "hud_events": [("l1#2", {"konto": K3})],
         "sfx": [("l0#8", "Taschenrechner-Tippen"), ("l1#2", "Jubel kurz")],
         "lines": [
             L("max", f"[excited] Zum Glück hab ich euch! Gestern habt ihr geliefert: {_nd0(lk)} Likes und {_nd0(fo)} Follower.",
               f"ZUM GLÜCK HAB ICH *EUCH!* GESTERN HABT IHR GELIEFERT: *{lk} LIKES* UND *{fo} FOLLOWER.*"),
             L("max", f"Das sind {_ew(bonus)}. Konto: {_ew(K3)}.",
               f"DAS SIND *+{bonus:,} €.* KONTO: *{K3:,.2f} €.*".replace(",", "X").replace(".", ",").replace("X", ".")),
             L("max", f"Und {_nd0(views // 1000)}tausend Aufrufe! [warmly] Danke für euren Support. Ihr seid verrückt.",
               f"UND *{views:,} AUFRUFE!* DANKE FÜR EUREN *SUPPORT.* IHR SEID VERRÜCKT.".replace(",", ".")),
         ]},
        {"id": "t3s5", "bg": "room", "hud": {"konto": K3, "rw": 70},
         "hud_events": [("l4#3", {"rw": 50})],
         "char": dict(pose="pointcam", face="smug", x=540),
         "ov": [dict(kind="rule", t="l0#6", at=["l0#6", "l0#11"], until="l4", title="ZUR ERINNERUNG"),
                dict(kind="sticker", t="l4#3", label="MAMA SCHAUT HIN", val="−20 %", col="g", y=470, snd="coin")],
         "sfx": [("l0#6", "Jingle, triumphal, 'Ta-da!'"), ("l0#13", "Münzen klimpern, Jackpot")],
         "lines": [
             L("max", "Ihr schaut mir gerade zu. Ihr seid mein Gehalt. Zur Erinnerung: [excited] Ein Like ist ein Euro. Ein Follower sind fünf Euro.",
               "IHR SEID MEIN GEHALT. ZUR ERINNERUNG: *1 LIKE = 1 €.* *1 FOLLOWER = 5 €.*"),
             L("mama", "[firm] Das ist doch kein Beruf!", "MAMA: DAS IST DOCH *KEIN BERUF!*"),
             L("max", "[whispers] Mama, das ist mein Beruf.", "MAMA, DAS IST MEIN *BERUF.*"),
             L("max", "Ihr bezahlt meine Miete. Mit Daumen und Herzchen.", "IHR BEZAHLT MEINE MIETE. MIT *DAUMEN* UND *HERZCHEN.*"),
             L("mama", "[firm] Na gut. Zeig mir die Zahlen.", "MAMA: NA GUT. ZEIG MIR DIE *ZAHLEN.*"),
         ]},
        {"id": "t3s6", "bg": "dark", "hud": {"konto": K3, "rw": 50},
         "char": dict(pose="armsup", face="joy", y=1230, scale=0.55),
         "ov": [dict(kind="math", t=0.3, rows=[("200.000 FOLLOWER", "w"), ("× 5 €", "w"), ("= 1.000.000 €", "g")])],
         "sfx": [(0.3, "Taschenrechner-Tippen"), ("l0+3.5", "Kassen-Klingeln, 'Cha-Ching' und Jubel")],
         "lines": [
             L("max", "Zweihunderttausend Follower. Das ist eine Million. [sighs] Wir fangen bei null an.",
               "200.000 FOLLOWER SIND *EINE MILLION.* WIR FANGEN BEI *NULL* AN."),
             L("max", "Eine Million Likes gehen auch. Oder eine Mischung. Hauptsache, ihr bleibt dran.",
               "EINE MILLION LIKES GEHEN AUCH. ODER EINE MISCHUNG. HAUPTSACHE: *IHR BLEIBT DRAN.*"),
         ]},
        {"id": "t3btc", "bg": "dark", "hud": {"konto": K3, "rw": 50}, "hold": 0.8,
         "char": dict(pose="handshead", face="scream", y=1230, scale=0.55),
         "ov": [dict(kind="btc", t="l0#6", at=["l0#6", "l1#0", "l2#0"], name=bt["spender_cap"],
                     amount=f"{bt['anzahl']} BITCOIN", eur=f"≈ {BTC_EUR:,}".replace(",", ".") + " €")],
         "sfx": [("l0#6", "Messenger-Pling"), ("l2#0", "Sirene in der Ferne, kurz")],
         "lines": [
             L("max", f"[nervous] Moment. Ich habe den Top-Kommentar gelesen. {bt['spender_sprech']} schreibt: Ich spende Max zwei Bitcoin.",
               f"MOMENT. ICH HABE DEN *TOP-KOMMENTAR* GELESEN. {bt['spender_cap']} SCHREIBT: *ICH SPENDE MAX 2 BITCOIN.*"),
             L("max", f"Zwei Bitcoin. Das sind etwa {BTC_WORDS}tausend Euro.",
               f"2 BITCOIN. DAS SIND ETWA *{BTC_K}.000 €.*"),
             L("max", "[whispers] Aber die Wallet ist heiß. Das Geld stammt aus einem Verbrechen, und die Polizei beobachtet sie.",
               "ABER DIE WALLET IST *HEISS.* DAS GELD STAMMT AUS EINEM *VERBRECHEN.* DIE *POLIZEI* BEOBACHTET SIE."),
             L("max", "Nehme ich es, steht bald die Polizei vor unserer Tür. [nervous] Und Mama schmeißt mich endgültig raus.",
               "NEHM ICH ES, STEHT BALD DIE *POLIZEI* VOR UNSERER TÜR. UND MAMA SCHMEISST MICH *ENDGÜLTIG* RAUS."),
             L("max", "Melden und Finderlohn kassieren. Oder alles nehmen und beten. Ihr entscheidet.",
               "*MELDEN* UND FINDERLOHN KASSIEREN. ODER ALLES *NEHMEN* UND BETEN. *IHR ENTSCHEIDET.*"),
         ]},
        {"id": "t3s7", "bg": "dark", "hud": {"konto": K3, "rw": 50}, "hold": 5.0,
         "char": None,
         "ov": [dict(kind="choice", t=0.0, q=f"WAS MACHT MAX MIT DEN {bt['anzahl']} BITCOIN?", qw=17, next=4,
                     a=("Melden & Finderlohn", ["LEGAL", f"FINDERLOHN {FINDERLOHN:,} €".replace(",", "."), "RAUSWURF −10 %"]),
                     b=("Alles behalten", [f"+{BTC_EUR:,} €".replace(",", "."), "POLIZEI-RISIKO", "RAUSWURF +30 %"]))],
         "sfx": [(0.0, "Game-Show-Fanfare, kurz"), (2.0, "Ticken einer Uhr, leise, bis zum Ende")],
         "lines": []},
    ]
    return {
        "tag": 3, "title": "Der Deal mit euch", "variant": variant,
        "hud0": {"konto": 395.47, "rw": 60},
        "shots": [dict(id="t3p", bg="dark", hud={"konto": 395.47, "rw": 60}, char=dict(pose="idle", face="sarcasm", y=1250, scale=0.55),
                       ov=[poll], sfx=[(0.0, "Whoosh, Karte fährt ein"), (1.8, "Kurzer Trommelwirbel, dann Cymbal")],
                       lines=[L("max", "[sarcastic] Ihr habt entschieden. Mal wieder.", "IHR HABT ENTSCHIEDEN. *MAL WIEDER.*"),
                              L("max", "Tag drei von hundert. Ich hab noch genau einen Plan. [whispers] Und der hat mit euch zu tun.",
                                "TAG *3* VON 100. ICH HAB NOCH GENAU *EINEN PLAN.* UND DER HAT MIT *EUCH* ZU TUN.")])]
                  + (intro_a if A else intro_b) + body,
        "caption": f"Tag 3: {bt.get('spender_name', 'Jemand')} spendet Max 2 Bitcoin (ca. {f"{BTC_EUR:,}".replace(",", ".")} €), aber die Wallet ist heiß. Melden oder behalten? Danke für 14.000 Aufrufe! 👇 A oder B",
        "tags": "#storytime #comic #deutsch #duentscheidest #millionär #obdachlos #bitcoin #fyp",
        "pinned": "A = Melden & Finderlohn 👮  |  B = Alles behalten 💰 — schreib A oder B!  |  Spendenbox: Top-Kommentar wird gespendet!",
    }


# ----------------------------------------------------------------- TAG 4
def tag4(variant="B"):
    """Tag 4 Teil 1: Die Wache (Variante B = 'Alles behalten' hat Tag 3 gewonnen)."""
    bt = btc()
    BTC_EUR = int(bt["anzahl"] * bt["kurs_eur"])
    from numwords import num_de, eur_words
    LIKES, FOLL, VIEWS, CPV = 3000, 1300, 21000, 0.50
    BONUS = LIKES * 1 + FOLL * 5                 # 9.500
    DON = int(VIEWS * CPV)                       # 10.500
    K0 = 2026.47
    K1 = round(K0 + BONUS, 2); K2 = round(K1 + DON, 2); K3 = round(K2 + BTC_EUR, 2); K4 = round(K3 - 1200, 2)
    de = lambda v: f"{v:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
    d0 = lambda v: f"{v:,}".replace(",", ".")
    BTC_D = d0(BTC_EUR)
    D = dict(pose="idle", face="worry", y=1190, scale=0.6)
    shots = [
        {"id": "t4p", "bg": "dark", "hud": {"konto": K0, "rw": 80},
         "char": dict(pose="idle", face="sarcasm", y=1250, scale=0.55),
         "ov": [dict(kind="poll", t=0.0, a=("Melden & Finderlohn", 43), b=("Alles behalten", 57), votes="1.660 Stimmen", winner="b")],
         "sfx": [(0.0, "Whoosh, Karte fährt ein"), (1.8, "Kurzer Trommelwirbel, dann Cymbal")],
         "lines": [
             L("max", "[excited] Ihr habt entschieden. Alles behalten.", "IHR HABT ENTSCHIEDEN. *ALLES BEHALTEN.*"),
             L("max", "Tag vier von hundert. [nervous] Okay. Okay okay okay. Das ist viel Geld.",
               "TAG *4* VON 100. OKAY. OKAY OKAY OKAY. DAS IST *VIEL GELD.*"),
         ]},
        {"id": "t4c", "bg": "dark", "hud": {"konto": K0, "rw": 80},
         "hud_events": [("l1#2", {"konto": K1})],
         "char": dict(pose="armsup", face="joy", y=1230, scale=0.55),
         "ov": [dict(kind="math", t="l0#5", at=["l0#5", "l0#7", "l1#2"],
                     rows=[(f"{d0(LIKES)} LIKES × 1 €", "w"), (f"{d0(FOLL)} FOLLOWER × 5 €", "w"), (f"= +{d0(BONUS)} €", "g")]),
                dict(kind="konto_pop", t="l1#2", text=f"+{d0(BONUS)} €")],
         "sfx": [("l0#5", "Taschenrechner-Tippen"), ("l1#2", "Jubel kurz")],
         "lines": [
             L("max", f"Gestern habt ihr wieder geliefert. {num_de(LIKES)} Likes, {num_de(FOLL)} Follower.",
               f"GESTERN HABT IHR WIEDER GELIEFERT. *{d0(LIKES)} LIKES.* *{d0(FOLL)} FOLLOWER.*"),
             L("max", f"Macht zusammen {eur_words(BONUS)}. Konto: {eur_words(K1)}.",
               f"MACHT ZUSAMMEN *+{d0(BONUS)} €.* KONTO: *{de(K1)} €.*"),
             L("max", "[warmly] Und ehrlich: danke für die Aufrufe. Ich hab nicht gedacht, dass das so abgeht.",
               "UND EHRLICH: *DANKE* FÜR DIE AUFRUFE. ICH HAB NICHT GEDACHT, DASS DAS SO ABGEHT."),
         ]},
        {"id": "t4sh", "bg": "room", "hud": {"konto": K1, "rw": 80},
         "char": dict(pose="pointcam", face="smug", prop="phone", x=540),
         "ov": [dict(kind="rule", t="l0#5", at=["l0#5", "l1#0"], until="l2", title="NEUE REGEL")],
         "sfx": [("l0#5", "Jingle, freundlich, 'Ta-da!'")],
         "lines": [
             L("max", "[nervous] Ab heute gibt's noch was Neues. Teilen zählt jetzt auch.",
               "AB HEUTE GIBT'S NOCH WAS NEUES. *TEILEN* ZÄHLT JETZT AUCH."),
             L("max", "Jedes Mal, wenn ihr das Video teilt: zwei Euro extra. Für mich.",
               "JEDES MAL, WENN IHR DAS VIDEO TEILT: *2 € EXTRA.* FÜR MICH."),
             L("max", "[laughs] Also los. Teilt das Ding wie verrückt. Ich brauch wirklich jeden Cent.",
               "ALSO LOS. TEILT DAS DING WIE VERRÜCKT. ICH BRAUCH WIRKLICH *JEDEN CENT.*"),
         ]},
        {"id": "t4r", "bg": "dark", "hud": {"konto": K1, "rw": 80},
         "hud_events": [("l2#2", {"konto": K2})],
         "char": dict(pose="handshead", face="shock", y=1230, scale=0.55),
         "ov": [dict(kind="chat", t="l0#8", at=["l0#8"], until="l1#8", title="TOP-KOMMENTAR",
                     msgs=[("them", "Rafufu674: Ich spende 0,50 € pro Aufruf dieser Folge.")]),
                dict(kind="math", t="l1#8", at=["l1#8", "l2#2"], rows=[(f"{d0(VIEWS)} AUFRUFE × 0,50 €", "w"), (f"= +{d0(DON)} €", "g")]),
                dict(kind="konto_pop", t="l2#2", text=f"+{d0(DON)} €")],
         "sfx": [("l0#8", "Messenger-Pling"), ("l2#2", "Kassen-Klingeln, 'Cha-Ching'")],
         "lines": [
             L("max", "[nervous] Und dann ist da noch der Top-Kommentar. Rafufu674 schreibt:",
               "UND DANN IST DA NOCH DER *TOP-KOMMENTAR.* RAFUFU674 SCHREIBT:"),
             L("max", f"Ich spende fünfzig Cent pro Aufruf dieser Folge. {num_de(VIEWS // 1000)}tausend Aufrufe.",
               f"ICH SPENDE *0,50 €* PRO AUFRUF DIESER FOLGE. *{d0(VIEWS)} AUFRUFE.*"),
             L("max", f"Das sind {eur_words(DON)}. [warmly] Rafufu674, danke. Ihr alle, danke.",
               f"DAS SIND *+{d0(DON)} €.* RAFUFU674, DANKE. IHR ALLE, DANKE."),
         ]},
        {"id": "t4btc", "bg": "dark", "hud": {"konto": K2, "rw": 80},
         "hud_events": [("l1#4", {"konto": K3})],
         "char": dict(pose="armsup", face="joy", y=1230, scale=0.55),
         "ov": [dict(kind="btc", t="l0#5", at=["l0#5", "l1#0", "l1#2"], name=bt["spender_cap"],
                     amount=f"{bt['anzahl']} BITCOIN", eur=f"≈ {BTC_EUR:,}".replace(",", ".") + " €"),
                dict(kind="konto_pop", t="l1#4", text=f"+{BTC_EUR:,} €".replace(",", "."))],
         "sfx": [("l0#1", "Sirene in der Ferne, sehr kurz, fast unhoerbar"), ("l1#4", "Kassen-Klingeln, 'Cha-Ching' und Jubel")],
         "lines": [
             L("max", "[whispers] Und dann ist da noch der Bitcoin.", "UND DANN IST DA NOCH DER *BITCOIN.*"),
             L("max", f"Zwei Bitcoin. {eur_words(BTC_EUR)}. Auf einen Schlag.",
               f"*2 BITCOIN.* *{BTC_D} €.* AUF EINEN SCHLAG."),
             L("max", "[laughs] Ich bin... ich glaube ich bin reich?", "ICH BIN... ICH GLAUBE ICH BIN *REICH?*"),
         ]},
        {"id": "t4s", "bg": "room", "hud": {"konto": K3, "rw": 80},
         "hud_events": [("l0#6", {"konto": K4})],
         "char": dict(pose="phone", face="smug", prop="phone", x=540),
         "ov": [dict(kind="konto_pop", t="l0#6", text="−1.200 €")],
         "sfx": [("l0#0", "Kreditkarten-Piepen, Kassenton, mehrfach"), ("l1#0", "Unboxing, Karton reißt")],
         "lines": [
             L("max", "[excited] Erstes, was ich mache: neues Mikro. Ringlicht. Und—",
               "ERSTES, WAS ICH MACHE: *NEUES MIKRO.* *RINGLICHT.* UND—"),
             L("max", "[deadpan] Ein Handy. Ein richtiges Handy. Kein Karton mehr.",
               "EIN HANDY. EIN *RICHTIGES HANDY.* KEIN KARTON MEHR."),
         ]},
        {"id": "t4k", "bg": "hall", "hud": {"konto": K4, "rw": 80},
         "char": dict(pose="idle", face="worry", x=330),
         "ov": [dict(kind="mama_door", t=0.0)],
         "sfx": [(0.0, "Lieferwagen haelt vor dem Haus, Motor aus"), ("l2", "Klopfen an der Tür, laut, zweimal")],
         "lines": [
             L("max", "[nervous] Moment. Was ist das für ein Geräusch.", "MOMENT. WAS IST DAS FÜR EIN *GERÄUSCH?*"),
             L("max", "Ein Lieferwagen. Vor unserem Haus. [whispers] Das ist kein Paket.",
               "EIN LIEFERWAGEN. VOR UNSEREM HAUS. DAS IST *KEIN PAKET.*"),
             L("max", "Zwei Beamte. Vor der Tür.", "*ZWEI BEAMTE.* VOR DER TÜR."),
         ]},
        {"id": "t4w", "bg": "verhoer", "fg": "verhoer", "hud": {"konto": K4, "rw": 80},
         "char": dict(D),
         "ov": [dict(kind="clock", t=0.2, text="WACHE, VERHÖR"),
                dict(kind="sticker", t="l1#10", label="STATUS", val="ZEUGE", col="g", y=440, snd="alert")],
         "sfx": [(0.0, "Autotür knallt, kurze Fahrt, Motorgeraeusch"), ("l0", "Tür fällt zu, hallender Flur"),
                 ("l1", "Stuhl rutscht ueber Boden, Leuchtstoffroehre brummt")],
         "lines": [
             L("max", "[deadpan] Ich muss mit. Zur Wache. Freiwillig, sagen sie.", "ICH MUSS MIT. ZUR *WACHE.* FREIWILLIG, SAGEN SIE."),
             L("beamter", "Setzen Sie sich. Das ist nur ein Gespräch. Sie sind Zeuge, kein Verdächtiger.",
               "BEAMTER: SETZEN SIE SICH. DAS IST NUR EIN GESPRÄCH. SIE SIND *ZEUGE,* KEIN VERDÄCHTIGER."),
             L("max", "[whispers] Mama durfte nicht mit. Sie wartet im Flur. Ich bin allein mit zwei Beamten, einem Tisch und einer Lampe.",
               "MAMA DURFTE NICHT MIT. SIE WARTET IM FLUR. ICH BIN *ALLEIN* MIT ZWEI BEAMTEN, EINEM TISCH UND EINER LAMPE."),
         ]},
        {"id": "t4v", "bg": "verhoer", "fg": "verhoer", "hud": {"konto": K4, "rw": 80},
         "char": dict(D),
         "sfx": [(0.0, "Papier wird auf Tisch gelegt"), ("l2", "Stift klickt, Notizen")],
         "lines": [
             L("beamter", "Zwei Bitcoin, eingegangen über eine Wallet aus einem laufenden Ermittlungsverfahren. Woher kennen Sie den Absender?",
               "BEAMTER: *ZWEI BITCOIN,* EINGEGANGEN ÜBER EINE WALLET AUS EINEM LAUFENDEN *ERMITTLUNGSVERFAHREN.* WOHER KENNEN SIE DEN ABSENDER?"),
             L("max", "[nervous] Gar nicht. Ein Kommentar unter meinem Video. Name: Harry Prime.",
               "GAR NICHT. EIN KOMMENTAR UNTER MEINEM VIDEO. NAME: *HARRY PRIME.*"),
             L("beamter", "Harry Prime ist ein Nutzername, kein Name. Ich brauche den echten. Für die Akte.",
               "BEAMTER: HARRY PRIME IST EIN *NUTZERNAME,* KEIN NAME. ICH BRAUCHE DEN *ECHTEN.* FÜR DIE AKTE."),
             L("max", "[whispers] Ich hab keinen echten Namen. Nur den Account.", "ICH HAB KEINEN *ECHTEN NAMEN.* NUR DEN ACCOUNT."),
             L("beamter", "Dann geben Sie mir den Account-Namen. Vollständig, buchstabiert.",
               "BEAMTER: DANN GEBEN SIE MIR DEN ACCOUNT-NAMEN. *VOLLSTÄNDIG, BUCHSTABIERT.*"),
         ]},
        {"id": "t4h", "bg": "verhoer", "fg": "verhoer", "hud": {"konto": K4, "rw": 80},
         "char": dict(pose="handshead", face="scream", prop="phone", y=1190, scale=0.6),
         "ov": [dict(kind="chat", t="l1#6", at=["l1#6", "l2#6"], title="UNBEKANNT",
                     msgs=[("them", "Harry Prime: Sag meinen Namen nicht."), ("them", "Harry Prime: Sonst passiert deiner Mutter was.")])],
         "sfx": [(0.0, "Leises Rauschen, Neonroehre"), ("l1", "Handy vibriert auf Metalltisch, Rascheln"), ("l2#6", "Herzschlag, laut, zwei Schläge")],
         "lines": [
             L("beamter", "Ich warte, Herr Max.", "BEAMTER: ICH WARTE, HERR MAX."),
             L("max", "[whispers] Mein Handy vibriert auf dem Tisch. Unbekannte Nummer. Direkt vor den Beamten.",
               "MEIN HANDY VIBRIERT AUF DEM TISCH. *UNBEKANNTE NUMMER.* DIREKT VOR DEN BEAMTEN."),
             L("max", "[nervous] Harry Prime. Sag meinen Namen nicht. Sonst passiert deiner Mutter was.",
               "HARRY PRIME. SAG MEINEN NAMEN NICHT. SONST PASSIERT DEINER *MUTTER* WAS."),
             L("beamter", "Was stand in der Nachricht?", "BEAMTER: WAS STAND IN DER NACHRICHT?"),
             L("max", "[sighs] Nichts. Werbung.", "NICHTS. *WERBUNG.*"),
             L("beamter", "Herr Max. Den Namen. Jetzt.", "BEAMTER: HERR MAX. *DEN NAMEN.* JETZT."),
         ]},
        {"id": "t4end", "bg": "dark", "hud": {"konto": K4, "rw": 80}, "hold": 4.4,
         "char": None,
         "ov": [dict(kind="choice", t=0.0, q="SAGT MAX DEN VOLLEN NAMEN?", qw=17, next=5,
                     a=("Namen sagen", ["RISIKO FÜR MAMA", "MAX STEHT SAUBER DA"]),
                     b=("Schweigen", ["MAMA BLEIBT SICHER", "MAX BLEIBT VERDÄCHTIG"]))],
         "sfx": [(0.0, "Game-Show-Fanfare, kurz"), (2.0, "Ticken einer Uhr, leise, bis zum Ende")],
         "lines": []},
        {"id": "t4u", "bg": "dark", "hud": {"konto": K4, "rw": 80},
         "char": dict(pose="pointcam", face="smug", y=1230, scale=0.55),
         "ov": [dict(kind="rule", t=0.0, title="TEIL 2 BEI")],
         "sfx": [(0.0, "Jingle, freundlich, 'Ta-da!'")],
         "lines": [
             L("max", "[excited] Teil zwei gibt's erst bei tausend Likes auf diesem Video. Also los, Daumen hoch!",
               "TEIL *2* GIBT'S ERST BEI *1.000 LIKES* AUF DIESEM VIDEO. ALSO LOS, DAUMEN HOCH!"),
         ]},
    ]
    return {
        "tag": 4, "title": "Die Wache (Teil 1)", "variant": variant,
        "hud0": {"konto": K0, "rw": 80},
        "shots": shots,
        "caption": "Tag 4: Der Bitcoin ist da – und plötzlich steht die Polizei vor der Tür. Sagt Max den vollen Namen oder schweigt er? 👇 A oder B",
        "tags": "#storytime #comic #deutsch #duentscheidest #millionär #obdachlos #polizei #fyp",
        "pinned": "A = Namen sagen 🗣️  |  B = Schweigen 🤐 — schreib A oder B!  |  Teil 2 gibt's bei 1.000 Likes!",
    }


# ----------------------------------------------------------------- TAG 4 TEIL 2
def tag4_t2():
    """Tag 4 Teil 2: Der Name (A hat gewonnen: Max sagt den Namen)."""
    from numwords import num_de, eur_words
    LIKES, NEW_FOLL, SHARES, VIEWS = 4000, 900, 1350, 41000
    FOLL_TOTAL, GOAL = 2750, 4000
    BTC_EUR = int(btc()["anzahl"] * btc()["kurs_eur"])
    K_T1 = 157028.47                              # Endstand Teil 1 (HUD)
    K1 = round(K_T1 - BTC_EUR, 2)                 # nach Beschlagnahme
    BONUS = LIKES * 1 + NEW_FOLL * 5 + SHARES * 2   # 11.200
    K2 = round(K1 + BONUS, 2)
    K3 = round(K2 + VIEWS * 1, 2)                 # nach tt-black (1 EUR pro Aufruf)
    d0 = lambda v: f"{v:,}".replace(",", ".")
    de = lambda v: f"{v:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
    D = dict(pose="idle", face="worry", y=1190, scale=0.6)
    V = {"bg": "verhoer", "fg": "verhoer"}
    chat_h = [("them", "Harry Prime: Sag meinen Namen nicht."), ("them", "Harry Prime: Sonst passiert deiner Mutter was.")]
    ch_end = dict(kind="choice", t=0.0, q="WAS MACHT MAX?", qw=17, next=5, share=True, footer="short",
                  a=("Mit Harry schreiben", ["ALS KÖDER FÜR BRANDT", "SICHER, MIT PRÄMIE"]),
                  b=("Harry öffentlich outen", ["VIRAL, FOLLOWER-SCHUB", "RISIKO FÜR MAMA"]))
    shots = [
        {"id": "t5p", "bg": "dark", "hud": {"konto": K_T1, "rw": 80},
         "char": dict(pose="idle", face="sarcasm", y=1250, scale=0.55),
         "ov": [dict(kind="poll", t=0.0, a=("Namen sagen", 62), b=("Schweigen", 38), votes="", winner="a")],
         "sfx": [(0.0, "Whoosh, Karte fährt ein"), (1.8, "Kurzer Trommelwirbel, dann Cymbal")],
         "lines": [
             L("max", "[sighs] Ihr habt entschieden. Namen sagen.", "IHR HABT ENTSCHIEDEN. *NAMEN SAGEN.*"),
             L("max", "[whispers] Tut mir leid, Mama.", "TUT MIR LEID, *MAMA.*"),
         ]},
        dict(V, id="t5v1", hud={"konto": K_T1, "rw": 80}, char=dict(D),
             ov=[dict(kind="chat", t="l2#4", at=["l2#4", "l2#6"], until="l5", title="UNBEKANNT", msgs=chat_h),
                 dict(kind="sticker", t="l6#0", label="HAUPTKOMMISSAR", val="BRANDT", col="y", y=440, snd="pop")],
             sfx=[(0.0, "Leuchtstoffroehre brummt"), ("l4#5", "Stinger")],
             lines=[
                 L("beamter", "Ich höre, Herr Max.", "BRANDT: ICH HÖRE, HERR MAX."),
                 L("max", "[nervous] Der Account heißt Harry Primee. Buchstabiert: Ha. Iks. Er. Er. Ypsilon. Pe. Er. I. Em. E. E.",
                   "DER ACCOUNT HEISST *HARRY PRIMEE.* BUCHSTABIERT: *H X R R Y P R I M E E.*"),
                 L("max", "Und das hier ist die Nachricht. [whispers] Er droht meiner Mutter.",
                   "UND DAS HIER IST DIE *NACHRICHT.* ER DROHT MEINER *MUTTER.*"),
                 L("beamter", "Das hätten Sie mir sofort zeigen müssen.", "BRANDT: DAS HÄTTEN SIE MIR *SOFORT* ZEIGEN MÜSSEN."),
                 L("beamter", "Den Account kennen wir. Seit drei Monaten.", "BRANDT: DEN ACCOUNT KENNEN WIR. *SEIT DREI MONATEN.*"),
                 L("max", "Wie war Ihr Name nochmal?", "WIE WAR IHR NAME NOCHMAL?"),
                 L("beamter", "Brandt. Hauptkommissar Brandt.", "BRANDT. *HAUPTKOMMISSAR BRANDT.*"),
             ]),
        dict(V, id="t5f", hud={"konto": K_T1, "rw": 80}, char=dict(D),
             ov=[dict(kind="sticker", t="l0#0", label="FUNK", val="STREIFE 12", col="y", y=440, snd="alert")],
             sfx=[(0.0, "Funk-Knacken"), ("l1", "Funk-Knacken")],
             lines=[
                 dict(L("beamter", "Brandt an Leitstelle. Streife zwölf zum Haus der Familie. Sichern. Niemand rein, niemand raus.",
                        "*BRANDT AN LEITSTELLE.* STREIFE 12 ZUM HAUS DER FAMILIE. *SICHERN.* NIEMAND REIN, NIEMAND RAUS."), fx="radio"),
                 L("leitstelle", "Leitstelle an Brandt. Streife zwölf unterwegs. Ankunft in vier Minuten.",
                   "*LEITSTELLE AN BRANDT.* STREIFE 12 UNTERWEGS. ANKUNFT IN 4 MINUTEN."),
                 L("max", "[whispers] Er schickt die Polizei zu mir nach Hause. Und ich sitze hier auf der Wache.",
                   "ER SCHICKT DIE POLIZEI ZU MIR NACH HAUSE. UND ICH SITZE HIER AUF DER *WACHE.*"),
             ]),
        dict(V, id="t5b", hud={"konto": K_T1, "rw": 80}, hud_events=[("l2#5", {"konto": K1})],
             char=dict(pose="handshead", face="shock", y=1190, scale=0.6),
             ov=[dict(kind="stamp", t="l2#4", text="BESCHLAGNAHMT"), dict(kind="konto_pop", t="l2#5", text=f"−{d0(BTC_EUR)} €")],
             sfx=[("l2#4", "Orchester-Hit")],
             lines=[
                 L("beamter", "Zu den zwei Bitcoin. Die Wallet gehört zu einem Betrugsring. Harry Prime hat Ihren Account benutzt, um Geld zu waschen.",
                   "BRANDT: ZU DEN *ZWEI BITCOIN.* DIE WALLET GEHÖRT ZU EINEM *BETRUGSRING.* HARRY PRIME HAT IHREN ACCOUNT BENUTZT, UM GELD ZU *WASCHEN.*"),
                 L("max", "[confused] Was? Ich hab nur einen Kommentar gelesen!", "WAS? ICH HAB NUR EINEN *KOMMENTAR* GELESEN!"),
                 L("beamter", f"Die Bitcoin sind beschlagnahmt. {eur_words(BTC_EUR)}.", f"BRANDT: DIE BITCOIN SIND *BESCHLAGNAHMT.* *{d0(BTC_EUR)} EURO.*"),
                 L("max", "[screams] Meine Millionen!", "*MEINE MILLIONEN!*"),
                 L("beamter", "Das waren nie Ihre.", "BRANDT: DAS WAREN *NIE* IHRE."),
             ]),
        dict(V, id="t5m", hud={"konto": K1, "rw": 80}, hud_events=[("l0", {"rw": 90}), ("l7#2", {"rw": 55})],
             char=dict(D), ov=[dict(kind="mama_door", t=0.0)],
             sfx=[(0.0, "Tür fliegt auf")],
             lines=[
                 L("mama", "[shouting] Was wollen Sie von meinem Kind?!", "MAMA: WAS WOLLEN SIE VON MEINEM *KIND?!*"),
                 L("beamter", "Setzen Sie sich bitte.", "BRANDT: SETZEN SIE SICH BITTE."),
                 L("beamter", "Jemand hat Ihrem Sohn gedroht. Und Ihnen.", "BRANDT: JEMAND HAT IHREM SOHN *GEDROHT.* UND IHNEN."),
                 L("mama", "[quietly] Wer droht meinem Sohn?", "MAMA: WER *DROHT* MEINEM SOHN?"),
                 L("beamter", "Das wollen wir herausfinden.", "BRANDT: DAS WOLLEN WIR HERAUSFINDEN."),
                 L("mama", "[firm] Dann finden Sie es. Schnell.", "MAMA: DANN FINDEN SIE ES. *SCHNELL.*"),
                 L("max", "[whispers] Mama? Du bist nicht sauer?", "MAMA? DU BIST NICHT *SAUER?*"),
                 L("mama", "[dry] Doch. Auf den, der dir droht. Auf dich später.", "MAMA: DOCH. AUF DEN, DER DIR DROHT. *AUF DICH SPÄTER.*"),
             ]),
        dict(V, id="t5s", hud={"konto": K1, "rw": 55}, char=dict(D), ov=[dict(kind="mama_door", t=0.0)],
             sfx=[("l5", "Papier")],
             lines=[
                 L("beamter", "Das Haus wird heute durchsucht. Sie schlafen heute Nacht woanders. In einem Hotel. Bewacht.",
                   "BRANDT: DAS HAUS WIRD HEUTE DURCHSUCHT. SIE SCHLAFEN HEUTE NACHT WOANDERS. IN EINEM *HOTEL.* BEWACHT."),
                 L("max", "Ein Hotel?", "EIN *HOTEL?*"),
                 L("mama", "[dry] Wer bezahlt das?", "MAMA: WER BEZAHLT DAS?"),
                 L("beamter", "Der Staat.", "BRANDT: DER *STAAT.*"),
                 L("mama", "[dry] Dann bleiben wir länger.", "MAMA: DANN BLEIBEN WIR *LÄNGER.*"),
                 L("beamter", "Ihr Handy ist Beweismittel. Hier ist ein Ersatzgerät. Wir lesen mit.",
                   "BRANDT: IHR HANDY IST *BEWEISMITTEL.* HIER IST EIN ERSATZGERÄT. *WIR LESEN MIT.*"),
                 L("max", "[shocked] Mein neues Handy! Zwölfhundert Euro!", "MEIN NEUES *HANDY!* *1.200 EURO!*"),
             ]),
        {"id": "t5a", "bg": "auto", "hud": {"konto": K1, "rw": 55},
         "hud_events": [("l2#12", {"konto": K2}), ("l4#5", {"konto": K3})],
         "char": dict(pose="phone", face="smug", prop="phone", y=1230, scale=0.55),
         "ov": [dict(kind="math", t="l1#0", at=["l1#0", "l1#2", "l1#5", "l2#12"], until="l3",
                     rows=[(f"{d0(LIKES)} LIKES × 1 €", "w"), (f"{d0(NEW_FOLL)} FOLLOWER × 5 €", "w"),
                           (f"{d0(SHARES)} SHARES × 2 €", "w"), (f"= +{d0(BONUS)} €", "g")]),
                dict(kind="konto_pop", t="l2#12", text=f"+{d0(BONUS)} €"),
                dict(kind="chat", t="l3#7", at=["l3#7"], until="l4#0", title="TOP-KOMMENTAR",
                     msgs=[("them", "TT_black: Ich spende dir pro Aufruf 1 €.")]),
                dict(kind="math", t="l4#0", at=["l4#0", "l4#5"], rows=[(f"{d0(VIEWS)} AUFRUFE × 1 €", "w"), (f"= +{d0(VIEWS)} €", "g")]),
                dict(kind="konto_pop", t="l4#5", text=f"+{d0(VIEWS)} €")],
         "sfx": [("l0", "Funk-Knacken"), ("l3#7", "Messenger"), ("l4#5", "Kassen-Klingeln")],
         "lines": [
             L("max", "[nervous] Im Polizeiauto. Ich schau kurz aufs Handy. Nur ganz kurz.", "IM POLIZEIAUTO. ICH SCHAU KURZ AUFS HANDY. NUR GANZ KURZ."),
             L("max", f"[excited] {num_de(LIKES)} Likes. {num_de(NEW_FOLL)} neue Follower. {num_de(SHARES)} Mal geteilt.",
               f"*{d0(LIKES)} LIKES.* *{d0(NEW_FOLL)} NEUE FOLLOWER.* *{d0(SHARES)} MAL GETEILT.*"),
             L("max", f"Das macht: Likes, {num_de(LIKES)} Euro. Follower, {num_de(NEW_FOLL * 5)} Euro. Shares, {num_de(SHARES * 2)} Euro. Zusammen {num_de(BONUS)} Euro.",
               f"DAS MACHT: LIKES, *{d0(LIKES)} €.* FOLLOWER, *{d0(NEW_FOLL * 5)} €.* SHARES, *{d0(SHARES * 2)} €.* ZUSAMMEN *{d0(BONUS)} €.*"),
             L("max", "Und dann ist da noch der Top-Kommentar. [warmly] T. T. Black schreibt: Ich spende dir pro Aufruf einen Euro.",
               "UND DANN IST DA NOCH DER *TOP-KOMMENTAR.* TT_BLACK SCHREIBT: ICH SPENDE DIR PRO AUFRUF *EINEN EURO.*"),
             L("max", f"{num_de(VIEWS)} Aufrufe mal ein Euro. {num_de(VIEWS)} Euro.",
               f"*{d0(VIEWS)} AUFRUFE* MAL *1 €.* *{d0(VIEWS)} €.*"),
             L("max", "[warmly] Danke für die Aufrufe. Ich hab nicht gedacht, dass das so abgeht.",
               "*DANKE* FÜR DIE AUFRUFE. ICH HAB NICHT GEDACHT, DASS DAS SO ABGEHT."),
             L("max", f"Konto: {eur_words(K3)}.", f"KONTO: *{de(K3)} €.*"),
             L("mama", "[dry] Du freust dich über Likes, während jemand uns droht?", "MAMA: DU FREUST DICH ÜBER LIKES, WÄHREND JEMAND UNS DROHT?"),
             L("max", f"Mama, es sind {num_de(VIEWS)} Euro!", f"MAMA, ES SIND *{d0(VIEWS)} EURO!*"),
             L("mama", "[sighs] Na gut. Freu dich leise.", "MAMA: NA GUT. *FREU DICH LEISE.*"),
         ]},
        {"id": "t5r", "bg": "dark", "hud": {"konto": K3, "rw": 55},
         "char": dict(pose="pointcam", face="smug", y=1230, scale=0.55),
         "ov": [dict(kind="rule", t="l0#9", at=["l0#9", "l0#14", "l0#20"], title="DIE REGELN", share=True)],
         "sfx": [("l0#9", "Jingle, triumphal, 'Ta-da!'")],
         "lines": [
             L("max", "[excited] Und weil ihr so gut seid: nochmal die Regeln. Ein Like ist ein Euro. Ein Follower sind fünf Euro. Und ein Share sind zwei Euro. Teilen lohnt sich!",
               "UND WEIL IHR SO GUT SEID: NOCHMAL DIE *REGELN.* *1 LIKE = 1 €.* *1 FOLLOWER = 5 €.* UND *1 SHARE = 2 €.* *TEILEN LOHNT SICH!*"),
         ]},
        {"id": "t5g", "bg": "dark", "hud": {"konto": K3, "rw": 55},
         "char": dict(pose="armsup", face="joy", y=1230, scale=0.55),
         "ov": [dict(kind="goal", t="l0#4", cur=FOLL_TOTAL, goal=GOAL)],
         "sfx": [("l1#0", "Münzen klimpern, kurz")],
         "lines": [
             L("max", f"[nervous] Und jetzt wird's groß. {num_de(FOLL_TOTAL)} Follower. Bei viertausend schalte ich den Live-Stream frei.",
               f"UND JETZT WIRD'S GROSS. *{d0(FOLL_TOTAL)} FOLLOWER.* BEI *4.000* SCHALTE ICH DEN *LIVE-STREAM* FREI."),
             L("max", "Live-Geschenke. Direkt aufs Konto. [laughs] Das ist kein Gehalt mehr. Das ist ein Gehaltssprung.",
               "*LIVE-GESCHENKE.* DIREKT AUFS *KONTO.* DAS IST KEIN GEHALT MEHR. DAS IST EIN *GEHALTSSPRUNG.*"),
             L("max", f"Euch fehlen nur noch {num_de(GOAL - FOLL_TOTAL)} Follower.", f"EUCH FEHLEN NUR NOCH *{d0(GOAL - FOLL_TOTAL)} FOLLOWER.*"),
         ]},
        {"id": "t5h", "bg": "hotel", "hud": {"konto": K3, "rw": 55},
         "char": dict(pose="phone", face="worry", prop="phone", y=1230, scale=0.55),
         "ov": [dict(kind="chat", t="l2#0", at=["l2#0"], title="UNBEKANNT",
                     msgs=[("them", "Harry Prime: Danke, Max. Genau das wollte ich. Jetzt jagt die Polizei den Falschen. Das war nur der Anfang.")])],
         "sfx": [("l1", "Spannungs-Puls"), ("l2#0", "Messenger")],
         "lines": [
             L("max", "[whispers] Zwei Uhr nachts. Hotelzimmer. Mama schläft. Mein Handy summt.", "ZWEI UHR NACHTS. HOTELZIMMER. MAMA SCHLÄFT. *MEIN HANDY SUMMT.*"),
             L("max", "Unbekannte Nummer.", "*UNBEKANNTE NUMMER.*"),
             L("harry", "[whispers] Danke, Max. Genau das wollte ich. Jetzt jagt die Polizei den Falschen. Das war nur der Anfang.",
               "HARRY PRIME: DANKE, MAX. *GENAU DAS WOLLTE ICH.* JETZT JAGT DIE POLIZEI DEN *FALSCHEN.* DAS WAR NUR DER *ANFANG.*"),
             L("max", "[whispers] Er hat mich benutzt.", "ER HAT MICH *BENUTZT.*"),
         ]},
        {"id": "t5e", "bg": "dark", "hud": {"konto": K3, "rw": 55}, "hold": 3.0,
         "char": None, "ov": [ch_end],
         "sfx": [(0.0, "Game-Show-Fanfare, kurz"), (2.0, "Ticken einer Uhr, leise, bis zum Ende")],
         "lines": [
             L("max", "[excited] Folge fünf: Ihr entscheidet! A: Ich schreibe mit Harry Prime. Als Köder für Brandt. B: Ich oute ihn öffentlich vor allen Followern.",
               "FOLGE *5:* IHR ENTSCHEIDET! *A:* ICH SCHREIBE MIT HARRY PRIME. ALS KÖDER FÜR BRANDT. *B:* ICH OUTE IHN ÖFFENTLICH VOR ALLEN FOLLOWERN."),
             L("max", "Schreib A oder B in die Kommentare. Und denkt dran: Ein Like ist ein Euro. Ein Follower fünf. Ein Share zwei. Also los, Daumen hoch, teilen und folgen!",
               "SCHREIB *A* ODER *B* IN DIE KOMMENTARE. UND DENKT DRAN: *1 LIKE = 1 €.* *1 FOLLOWER = 5 €.* *1 SHARE = 2 €.* ALSO LOS, DAUMEN HOCH, TEILEN UND FOLGEN!"),
         ]},
    ]
    return {
        "tag": 4, "title": "Der Name (Teil 2)", "variant": "T2",
        "hud0": {"konto": K_T1, "rw": 80},
        "shots": shots,
        "caption": "Tag 4 Teil 2: Max sagt den Namen, die Bitcoin sind weg, Mama kommt dazu. Und Harry Prime meldet sich. 👇 A oder B",
        "tags": "#storytime #comic #deutsch #duentscheidest #millionär #obdachlos #polizei #fyp",
        "pinned": "A = Mit Harry schreiben (Köder) 🎣  |  B = Harry öffentlich outen 📣 — schreib A oder B!  |  1 Like = 1 €, 1 Follower = 5 €, 1 Share = 2 €",
    }


# ----------------------------------------------------------------- TAG 4 TEIL 2 (gekuerzt, max. 150 s)
def tag4_t2c():
    """Teil 2 in der Kurzfassung: gleiche Handlung, gestrichene Nebenzeilen, kuerzere Pausen."""
    from numwords import num_de, eur_words
    LIKES, NEW_FOLL, SHARES, VIEWS = 4000, 900, 1350, 41000
    FOLL_TOTAL, GOAL = 2750, 4000
    BTC_EUR = int(btc()["anzahl"] * btc()["kurs_eur"])
    K_T1 = 157028.47
    K1 = round(K_T1 - BTC_EUR, 2)
    BONUS = LIKES * 1 + NEW_FOLL * 5 + SHARES * 2
    K2 = round(K1 + BONUS, 2)
    K3 = round(K2 + VIEWS * 1, 2)
    d0 = lambda v: f"{v:,}".replace(",", ".")
    D = dict(pose="idle", face="worry", y=1190, scale=0.6)
    V = {"bg": "verhoer", "fg": "verhoer"}
    chat_h = [("them", "Harry Prime: Sag meinen Namen nicht."), ("them", "Harry Prime: Sonst passiert deiner Mutter was.")]
    ch_end = dict(kind="choice", t=0.0, q="WAS MACHT MAX?", qw=17, next=5, share=True, footer="short",
                  a=("Mit Harry schreiben", ["ALS KÖDER FÜR BRANDT", "SICHER, MIT PRÄMIE"]),
                  b=("Harry öffentlich outen", ["VIRAL, FOLLOWER-SCHUB", "RISIKO FÜR MAMA"]))
    shots = [
        {"id": "t5p", "bg": "dark", "hud": {"konto": K_T1, "rw": 80},
         "char": dict(pose="idle", face="sarcasm", y=1250, scale=0.55),
         "ov": [dict(kind="poll", t=0.0, a=("Namen sagen", 62), b=("Schweigen", 38), votes="", winner="a")],
         "sfx": [(0.0, "Whoosh, Karte fährt ein"), (1.8, "Kurzer Trommelwirbel, dann Cymbal")],
         "lines": [
             L("max", "[sighs] Ihr habt entschieden. Namen sagen.", "IHR HABT ENTSCHIEDEN. *NAMEN SAGEN.*"),
             L("max", "[whispers] Tut mir leid, Mama.", "TUT MIR LEID, *MAMA.*"),
         ]},
        dict(V, id="t5v1", hud={"konto": K_T1, "rw": 80}, char=dict(D),
             ov=[dict(kind="chat", t="l1#4", at=["l1#4", "l1#6"], until="l4", title="UNBEKANNT", msgs=chat_h),
                 dict(kind="sticker", t="l5#0", label="HAUPTKOMMISSAR", val="BRANDT", col="y", y=440, snd="pop")],
             sfx=[(0.0, "Leuchtstoffroehre brummt")],
             lines=[
                 L("beamter", "Ich höre, Herr Max.", "BRANDT: ICH HÖRE, HERR MAX."),
                 L("max", "[nervous] Der Account heißt Harry Primee. Buchstabiert: Ha. Iks. Er. Er. Ypsilon. Pe. Er. I. Em. E. E.",
                   "DER ACCOUNT HEISST *HARRY PRIMEE.* BUCHSTABIERT: *H X R R Y P R I M E E.*"),
                 L("max", "Und das hier ist die Nachricht. [whispers] Er droht meiner Mutter.",
                   "UND DAS HIER IST DIE *NACHRICHT.* ER DROHT MEINER *MUTTER.*"),
                 L("beamter", "Das hätten Sie mir sofort zeigen müssen.", "BRANDT: DAS HÄTTEN SIE MIR *SOFORT* ZEIGEN MÜSSEN."),
                 L("max", "Wie war Ihr Name nochmal?", "WIE WAR IHR NAME NOCHMAL?"),
                 L("beamter", "Brandt. Hauptkommissar Brandt.", "BRANDT. *HAUPTKOMMISSAR BRANDT.*"),
             ]),
        dict(V, id="t5f", hud={"konto": K_T1, "rw": 80}, char=dict(D),
             ov=[dict(kind="sticker", t="l0#0", label="FUNK", val="STREIFE 12", col="y", y=440, snd="alert")],
             sfx=[(0.0, "Funk-Knacken"), ("l1", "Funk-Knacken")],
             lines=[
                 dict(L("beamter", "Brandt an Leitstelle. Streife zwölf zum Haus der Familie. Sichern. Niemand rein, niemand raus.",
                        "*BRANDT AN LEITSTELLE.* STREIFE 12 ZUM HAUS DER FAMILIE. *SICHERN.* NIEMAND REIN, NIEMAND RAUS."), fx="radio"),
                 L("leitstelle", "Streife zwölf unterwegs. Ankunft in vier Minuten.",
                   "LEITSTELLE: STREIFE 12 UNTERWEGS. ANKUNFT IN 4 MINUTEN."),
                 L("max", "[whispers] Er schickt die Polizei zu mir nach Hause. Und ich sitze hier auf der Wache.",
                   "ER SCHICKT DIE POLIZEI ZU MIR NACH HAUSE. UND ICH SITZE HIER AUF DER *WACHE.*"),
             ]),
        dict(V, id="t5b", hud={"konto": K_T1, "rw": 80}, hud_events=[("l1#5", {"konto": K1})],
             char=dict(pose="handshead", face="shock", y=1190, scale=0.6),
             ov=[dict(kind="stamp", t="l1#4", text="BESCHLAGNAHMT"), dict(kind="konto_pop", t="l1#5", text=f"−{d0(BTC_EUR)} €")],
             sfx=[("l1#4", "Orchester-Hit")],
             lines=[
                 L("beamter", "Zu den zwei Bitcoin. Die Wallet gehört zu einem Betrugsring. Harry Prime hat Ihren Account benutzt, um Geld zu waschen.",
                   "BRANDT: ZU DEN *ZWEI BITCOIN.* DIE WALLET GEHÖRT ZU EINEM *BETRUGSRING.* HARRY PRIME HAT IHREN ACCOUNT BENUTZT, UM GELD ZU *WASCHEN.*"),
                 L("beamter", f"Die Bitcoin sind beschlagnahmt. {eur_words(BTC_EUR)}.", f"BRANDT: DIE BITCOIN SIND *BESCHLAGNAHMT.* *{d0(BTC_EUR)} EURO.*"),
                 L("max", "[screams] Meine Millionen!", "*MEINE MILLIONEN!*"),
                 L("beamter", "Das waren nie Ihre.", "BRANDT: DAS WAREN *NIE* IHRE."),
             ]),
        dict(V, id="t5m", hud={"konto": K1, "rw": 80}, hud_events=[("l0", {"rw": 90}), ("l4#2", {"rw": 55})],
             char=dict(D), ov=[dict(kind="mama_door", t=0.0)],
             sfx=[(0.0, "Tür fliegt auf")],
             lines=[
                 L("mama", "[shouting] Was wollen Sie von meinem Kind?!", "MAMA: WAS WOLLEN SIE VON MEINEM *KIND?!*"),
                 L("beamter", "Jemand hat Ihrem Sohn gedroht. Und Ihnen.", "BRANDT: JEMAND HAT IHREM SOHN *GEDROHT.* UND IHNEN."),
                 L("mama", "[quietly] Wer droht meinem Sohn?", "MAMA: WER *DROHT* MEINEM SOHN?"),
                 L("max", "[whispers] Mama? Du bist nicht sauer?", "MAMA? DU BIST NICHT *SAUER?*"),
                 L("mama", "[dry] Doch. Auf den, der dir droht. Auf dich später.", "MAMA: DOCH. AUF DEN, DER DIR DROHT. *AUF DICH SPÄTER.*"),
             ]),
        dict(V, id="t5s", hud={"konto": K1, "rw": 55}, char=dict(D), ov=[dict(kind="mama_door", t=0.0)],
             sfx=[("l5", "Papier")],
             lines=[
                 L("beamter", "Sie schlafen heute Nacht woanders. In einem Hotel. Bewacht.",
                   "BRANDT: SIE SCHLAFEN HEUTE NACHT WOANDERS. IN EINEM *HOTEL.* BEWACHT."),
                 L("max", "Ein Hotel?", "EIN *HOTEL?*"),
                 L("mama", "[dry] Wer bezahlt das?", "MAMA: WER BEZAHLT DAS?"),
                 L("beamter", "Der Staat.", "BRANDT: DER *STAAT.*"),
                 L("mama", "[dry] Dann bleiben wir länger.", "MAMA: DANN BLEIBEN WIR *LÄNGER.*"),
                 L("beamter", "Ihr Handy ist Beweismittel. Hier ist ein Ersatzgerät. Wir lesen mit.",
                   "BRANDT: IHR HANDY IST *BEWEISMITTEL.* HIER IST EIN ERSATZGERÄT. *WIR LESEN MIT.*"),
                 L("max", "[shocked] Mein neues Handy! Zwölfhundert Euro!", "MEIN NEUES *HANDY!* *1.200 EURO!*"),
             ]),
        {"id": "t5a", "bg": "auto", "hud": {"konto": K1, "rw": 55},
         "hud_events": [("l0#7", {"konto": K2}), ("l2#5", {"konto": K3})],
         "char": dict(pose="phone", face="smug", prop="phone", y=1230, scale=0.55),
         "ov": [dict(kind="math", t="l0#0", at=["l0#0", "l0#2", "l0#5", "l0#7"], until="l1",
                     rows=[(f"{d0(LIKES)} LIKES × 1 €", "w"), (f"{d0(NEW_FOLL)} FOLLOWER × 5 €", "w"),
                           (f"{d0(SHARES)} SHARES × 2 €", "w"), (f"= +{d0(BONUS)} €", "g")]),
                dict(kind="konto_pop", t="l0#7", text=f"+{d0(BONUS)} €"),
                dict(kind="chat", t="l1#7", at=["l1#7"], until="l2#0", title="TOP-KOMMENTAR",
                     msgs=[("them", "TT_black: Ich spende dir pro Aufruf 1 €.")]),
                dict(kind="math", t="l2#0", at=["l2#0", "l2#5"], rows=[(f"{d0(VIEWS)} AUFRUFE × 1 €", "w"), (f"= +{d0(VIEWS)} €", "g")]),
                dict(kind="konto_pop", t="l2#5", text=f"+{d0(VIEWS)} €")],
         "sfx": [("l1#7", "Messenger"), ("l2#5", "Kassen-Klingeln")],
         "lines": [
             L("max", f"[excited] {num_de(LIKES)} Likes. {num_de(NEW_FOLL)} neue Follower. {num_de(SHARES)} Mal geteilt.",
               f"*{d0(LIKES)} LIKES.* *{d0(NEW_FOLL)} NEUE FOLLOWER.* *{d0(SHARES)} MAL GETEILT.*"),
             L("max", "Und dann ist da noch der Top-Kommentar. [warmly] T. T. Black schreibt: Ich spende dir pro Aufruf einen Euro.",
               "UND DANN IST DA NOCH DER *TOP-KOMMENTAR.* TT_BLACK SCHREIBT: ICH SPENDE DIR PRO AUFRUF *EINEN EURO.*"),
             L("max", f"{num_de(VIEWS)} Aufrufe mal ein Euro. {num_de(VIEWS)} Euro.",
               f"*{d0(VIEWS)} AUFRUFE* MAL *1 €.* *{d0(VIEWS)} €.*"),
             L("max", "[warmly] Danke für die Aufrufe. Ich hab nicht gedacht, dass das so abgeht.",
               "*DANKE* FÜR DIE AUFRUFE. ICH HAB NICHT GEDACHT, DASS DAS SO ABGEHT."),
         ]},
        {"id": "t5r", "bg": "dark", "hud": {"konto": K3, "rw": 55},
         "char": dict(pose="pointcam", face="smug", y=1230, scale=0.55),
         "ov": [dict(kind="rule", t="l0#0", at=["l0#0", "l0#5", "l0#11"], title="DIE REGELN", share=True)],
         "sfx": [("l0#0", "Jingle, triumphal, 'Ta-da!'")],
         "lines": [
             L("max", "Ein Like ist ein Euro. Ein Follower sind fünf Euro. Und ein Share sind zwei Euro. Teilen lohnt sich!",
               "*1 LIKE = 1 €.* *1 FOLLOWER = 5 €.* UND *1 SHARE = 2 €.* *TEILEN LOHNT SICH!*"),
         ]},
        {"id": "t5g", "bg": "dark", "hud": {"konto": K3, "rw": 55},
         "char": dict(pose="armsup", face="joy", y=1230, scale=0.55),
         "ov": [dict(kind="goal", t="l0#4", cur=FOLL_TOTAL, goal=GOAL)],
         "sfx": [("l1#0", "Münzen klimpern, kurz")],
         "lines": [
             L("max", f"[nervous] Und jetzt wird's groß. {num_de(FOLL_TOTAL)} Follower. Bei viertausend schalte ich den Live-Stream frei.",
               f"UND JETZT WIRD'S GROSS. *{d0(FOLL_TOTAL)} FOLLOWER.* BEI *4.000* SCHALTE ICH DEN *LIVE-STREAM* FREI."),
             L("max", "Live-Geschenke. Direkt aufs Konto.", "*LIVE-GESCHENKE.* DIREKT AUFS *KONTO.*"),
             L("max", f"Euch fehlen nur noch {num_de(GOAL - FOLL_TOTAL)} Follower.", f"EUCH FEHLEN NUR NOCH *{d0(GOAL - FOLL_TOTAL)} FOLLOWER.*"),
         ]},
        {"id": "t5h", "bg": "hotel", "hud": {"konto": K3, "rw": 55},
         "char": dict(pose="phone", face="worry", prop="phone", y=1230, scale=0.55),
         "ov": [dict(kind="chat", t="l2#0", at=["l2#0"], title="UNBEKANNT",
                     msgs=[("them", "Harry Prime: Danke, Max. Genau das wollte ich. Jetzt jagt die Polizei den Falschen. Das war nur der Anfang.")])],
         "sfx": [("l1", "Spannungs-Puls"), ("l2#0", "Messenger")],
         "lines": [
             L("max", "[whispers] Zwei Uhr nachts. Hotelzimmer. Mama schläft. Mein Handy summt.", "ZWEI UHR NACHTS. HOTELZIMMER. MAMA SCHLÄFT. *MEIN HANDY SUMMT.*"),
             L("max", "Unbekannte Nummer.", "*UNBEKANNTE NUMMER.*"),
             L("harry", "[whispers] Danke, Max. Genau das wollte ich. Jetzt jagt die Polizei den Falschen. Das war nur der Anfang.",
               "HARRY PRIME: DANKE, MAX. *GENAU DAS WOLLTE ICH.* JETZT JAGT DIE POLIZEI DEN *FALSCHEN.* DAS WAR NUR DER *ANFANG.*"),
             L("max", "[whispers] Er hat mich benutzt.", "ER HAT MICH *BENUTZT.*"),
         ]},
        {"id": "t5e", "bg": "dark", "hud": {"konto": K3, "rw": 55}, "hold": 0.6,
         "char": None, "ov": [ch_end],
         "sfx": [(0.0, "Game-Show-Fanfare, kurz"), (2.0, "Ticken einer Uhr, leise, bis zum Ende")],
         "lines": [
             L("max", "[excited] Folge fünf: Ihr entscheidet! A: Ich schreibe mit Harry Prime. Als Köder für Brandt. B: Ich oute ihn öffentlich vor allen Followern.",
               "FOLGE *5:* IHR ENTSCHEIDET! *A:* ICH SCHREIBE MIT HARRY PRIME. ALS KÖDER FÜR BRANDT. *B:* ICH OUTE IHN ÖFFENTLICH VOR ALLEN FOLLOWERN."),
             L("max", "Schreib A oder B in die Kommentare. Also los, Daumen hoch, teilen und folgen!",
               "SCHREIB *A* ODER *B* IN DIE KOMMENTARE. ALSO LOS, DAUMEN HOCH, TEILEN UND FOLGEN!"),
         ]},
    ]
    return {
        "tag": 4, "title": "Der Name (Teil 2, kurz)", "variant": "T2c", "gap": 0.10, "lead": 0.15,
        "hud0": {"konto": K_T1, "rw": 80},
        "shots": shots,
        "caption": "Tag 4 Teil 2: Max sagt den Namen, die Bitcoin sind weg, Mama kommt dazu. Und Harry Prime meldet sich. 👇 A oder B",
        "tags": "#storytime #comic #deutsch #duentscheidest #millionär #obdachlos #polizei #fyp",
        "pinned": "A = Mit Harry schreiben (Köder) 🎣  |  B = Harry öffentlich outen 📣 — schreib A oder B!  |  1 Like = 1 €, 1 Follower = 5 €, 1 Share = 2 €",
    }


# ----------------------------------------------------------------- TAG 5
def tag5(variant="A"):
    """Tag 5: Rueckblick, Abrechnung, Tims 5-EUR-Spende, Schaden im Haus, Koeder-Chat mit Harry Prime."""
    d0 = lambda v: f"{v:,}".replace(",", ".")
    LIKES, FOLL_NEW, FOLL_TOTAL, GOAL = 1100, 558, 3308, 4000
    VIEWS, PER_VIEW, REPAIR = 11000, 5, 41000
    K0 = 73026.47                                    # Endstand Tag 4 Teil 2
    B1 = LIKES * 1 + FOLL_NEW * 5                    # 3.890
    DON = VIEWS * PER_VIEW                           # 55.000
    K1 = round(K0 + B1, 2); K2 = round(K1 + DON, 2); K3 = round(K2 - REPAIR, 2)
    chat1 = [("me", "Alles klar, Chef."), ("them", "Zeig im nächsten Video meinen QR-Code. Dafür 3 Bitcoin."),
             ("me", "Gerne. Wann?"), ("them", "Du klingst nervös, Max.")]
    ch_end = dict(kind="choice", t=0.0, q="WAS MACHT MAX?", qw=17, next=6, share=True, footer="short",
                  a=("Live-Falle für Harry", ["AB 4.000 FOLLOWERN", "BRANDT VERFOLGT DIE SPUR"]),
                  b=("Harry allein treffen", ["OHNE BRANDT", "RISKANT, MEHR GELD"]))
    shots = [
        {"id": "t6r", "bg": "dark", "hud": {"konto": K0, "rw": 55}, "char": None,
         "ov": [dict(kind="recap", t="l0#1", at=["l0#1", "l0#10", "l0#16", "l0#26"],
                     rows=["100 TAGE FÜR 1 MILLION", "HARRY PRIME: 2 BITCOIN", "NAME GESAGT · BITCOIN WEG", "„DAS WAR NUR DER ANFANG.“"])],
         "lines": [
             L("max", "[fast] Bisher: Hundert Tage für eine Million, sonst fliege ich raus. Harry Prime schenkt mir zwei Bitcoin. Ich sage der Polizei seinen Namen. Die Bitcoin sind weg. Harry schreibt: Das war nur der Anfang.",
               "BISHER: *100 TAGE* FÜR EINE MILLION, SONST FLIEGE ICH RAUS. HARRY PRIME SCHENKT MIR *ZWEI BITCOIN.* ICH SAGE DER POLIZEI SEINEN NAMEN. DIE BITCOIN SIND WEG. HARRY SCHREIBT: *DAS WAR NUR DER ANFANG.*"),
         ]},
        {"id": "t6p", "bg": "dark", "hud": {"konto": K0, "rw": 55}, "hold": 1.1,
         "char": dict(pose="armsup", face="joy", y=1230, scale=0.55),
         "ov": [dict(kind="poll", t=0.0, a=("Mit Harry schreiben", 62), b=("Harry outen", 38), votes="", winner="a")],
         "sfx": [(0.0, "Whoosh, Karte fährt ein")],
         "lines": [L("max", "[excited] Ihr habt entschieden. A.", "IHR HABT ENTSCHIEDEN. *A.*")]},
        {"id": "t6a", "bg": "dark", "hud": {"konto": K0, "rw": 55},
         "hud_events": [("l0#4", {"konto": K1}), ("l2#4", {"konto": K2})],
         "char": dict(pose="armsup", face="joy", y=1230, scale=0.55),
         "ov": [dict(kind="math", t="l0#0", at=["l0#0", "l0#2", "l0#4"], until="l1",
                     rows=[(f"{d0(LIKES)} LIKES × 1 €", "w"), (f"{d0(FOLL_NEW)} FOLLOWER × 5 €", "w"), (f"= +{d0(B1)} €", "g")]),
                dict(kind="konto_pop", t="l0#4", text=f"+{d0(B1)} €"),
                dict(kind="chat", t="l1#2", at=["l1#2"], until="l2", title="TOP-KOMMENTAR", msgs=[("them", "Tim: Ich spende dir 5 € pro Aufruf.")]),
                dict(kind="math", t="l2#0", at=["l2#0", "l2#4"], rows=[(f"{d0(VIEWS)} AUFRUFE × 5 €", "w"), (f"= +{d0(DON)} €", "g")]),
                dict(kind="konto_pop", t="l2#4", text=f"+{d0(DON)} €")],
         "sfx": [("l1#2", "Messenger"), ("l2#4", "Kassen-Klingeln")],
         "lines": [
             L("max", f"Elfhundert Likes, fünfhundertachtundfünfzig Follower: dreitausendachthundertneunzig Euro.",
               f"*{d0(LIKES)} LIKES,* *{d0(FOLL_NEW)} FOLLOWER:* *{d0(B1)} €.*"),
             L("max", "[warmly] Und Tim schreibt: Ich spende dir fünf Euro pro Aufruf.", "UND *TIM* SCHREIBT: ICH SPENDE DIR *5 € PRO AUFRUF.*"),
             L("max", "Elftausend Aufrufe mal fünf. Fünfundfünfzigtausend Euro! [laughs] Danke, Tim.",
               f"*{d0(VIEWS)} AUFRUFE* MAL *5.* *{d0(DON)} €!* DANKE, TIM."),
         ]},
        {"id": "t6h", "bg": "chaos", "hud": {"konto": K2, "rw": 55},
         "hud_events": [("l5", {"konto": K3, "rw": 25})],
         "char": dict(pose="idle", face="shock", x=330, y=1230, scale=0.55),
         "ov": [dict(kind="mama_door", t=0.0),
                dict(kind="bill", t="l2#1", at=["l2#1", "l2#3", "l2#5", "l2#7", "l2#9", "l2#16"], until="l5",
                     rows=[("HAUSTÜR", "4.800 €"), ("KÜCHE", "16.500 €"), ("BODEN", "11.200 €"), ("FENSTER", "4.500 €"), ("MAX' ZIMMER", "4.000 €")],
                     total=f"{d0(REPAIR)} €"),
                dict(kind="konto_pop", t="l5#0", text=f"−{d0(REPAIR)} €")],
         "sfx": [(0.0, "Tür fliegt auf")],
         "lines": [
             L("mama", "[shouting] Max! Komm her!", "MAMA: MAX! KOMM HER!"),
             L("max", "[shocked] Die Haustür. Die Küche. [whispers] Karl, du lebst.", "DIE HAUSTÜR. DIE KÜCHE. *KARL, DU LEBST.*"),
             L("mama", "[dry] Die Polizei hat alles aufgerissen. Der Staat zahlt irgendwann. In einem Jahr. Hier die Rechnung: einundvierzigtausend Euro.",
               f"MAMA: DIE POLIZEI HAT ALLES AUFGERISSEN. DER STAAT ZAHLT IRGENDWANN. IN EINEM JAHR. HIER DIE RECHNUNG: *{d0(REPAIR)} EURO.*"),
             L("max", "[screams] Einundvierzigtausend?!", f"*{d0(REPAIR)}?!*"),
             L("mama", "[dry] Auf dich später, hab ich gesagt. Später ist jetzt.", "MAMA: AUF DICH SPÄTER, HAB ICH GESAGT. *SPÄTER IST JETZT.*"),
             L("max", "[sighs] Ich zahle.", "*ICH ZAHLE.*"),
             L("mama", "[softly] Zum ersten Mal machst du etwas richtig.", "MAMA: ZUM ERSTEN MAL MACHST DU ETWAS *RICHTIG.*"),
         ]},
        {"id": "t6b", "bg": "room", "hud": {"konto": K3, "rw": 25},
         "char": dict(pose="phone", face="worry", prop="phone", y=1230, scale=0.55),
         "ov": [dict(kind="chat", t="l1#0", at=["l1#0", "l2#0", "l5#0", "l6#0"], title="UNBEKANNT", msgs=chat1)],
         "sfx": [("l2#0", "Messenger")],
         "lines": [
             L("beamter", "Sie tippen, ich diktiere. Schreiben Sie: Alles klar, Chef.", "BRANDT: SIE TIPPEN, ICH DIKTIERE. SCHREIBEN SIE: *ALLES KLAR, CHEF.*"),
             L("max", "Alles klar, Chef. [whispers] Ich hab Angst.", "ALLES KLAR, CHEF. *ICH HAB ANGST.*"),
             L("harry", "[whispers] Gut, dass du dich meldest. Zeig im nächsten Video einen QR-Code. Meine Wallet. Dafür bekommst du drei Bitcoin.",
               "HARRY PRIME: GUT, DASS DU DICH MELDEST. ZEIG IM NÄCHSTEN VIDEO EINEN *QR-CODE.* MEINE *WALLET.* DAFÜR BEKOMMST DU *DREI BITCOIN.*"),
             L("max", "[whispers] Wieder Geldwäsche.", "*WIEDER GELDWÄSCHE.*"),
             L("beamter", "Schreiben Sie: Gerne. Wann?", "BRANDT: SCHREIBEN SIE: *GERNE. WANN?*"),
             L("max", "Gerne. Wann? Chef.", "GERNE. WANN? CHEF."),
             L("harry", "[whispers] Du klingst nervös, Max.", "HARRY PRIME: DU KLINGST *NERVÖS,* MAX."),
             L("max", "[panicking] Ich? Total entspannt. Chef.", "ICH? TOTAL ENTSPANNT. CHEF."),
         ]},
        {"id": "t6t", "bg": "dark", "hud": {"konto": K3, "rw": 25},
         "char": dict(pose="handshead", face="shock", prop="phone", y=1230, scale=0.55),
         "ov": [dict(kind="chat", t="l0#0", at=["l0#0"], until="l1", title="UNBEKANNT",
                     msgs=[("them", "Vor eurem Haus steht Streife zwölf. Schöne Grüße an Brandt.")]),
                dict(kind="sticker", t="l1#4", label="MAULWURF?", val="LEITSTELLE", col="r", y=440, snd="alert")],
         "sfx": [(0.0, "Spannungs-Puls")],
         "lines": [
             L("harry", "[whispers] Vor eurem Haus steht Streife zwölf. Schöne Grüße an Brandt.",
               "HARRY PRIME: VOR EUREM HAUS STEHT *STREIFE ZWÖLF.* SCHÖNE GRÜSSE AN *BRANDT.*"),
             L("beamter", "Streife zwölf. Die Nummer kannte nur die Leitstelle. Jemand redet.",
               "BRANDT: STREIFE ZWÖLF. DIE NUMMER KANNTE NUR DIE *LEITSTELLE.* *JEMAND REDET.*"),
             L("max", "[whispers] Jemand bei der Polizei arbeitet für ihn.", "*JEMAND BEI DER POLIZEI* ARBEITET FÜR IHN."),
         ]},
        {"id": "t6g", "bg": "dark", "hud": {"konto": K3, "rw": 25},
         "char": dict(pose="armsup", face="joy", y=1230, scale=0.55),
         "ov": [dict(kind="goal", t="l0#0", cur=FOLL_TOTAL, goal=GOAL)],
         "lines": [
             L("max", f"[nervous] Dreitausenddreihundertacht Follower. Bei viertausend gehe ich live. Euch fehlen sechshundertzweiundneunzig.",
               f"*{d0(FOLL_TOTAL)} FOLLOWER.* BEI *4.000* GEHE ICH *LIVE.* EUCH FEHLEN *{d0(GOAL - FOLL_TOTAL)}.*"),
         ]},
        {"id": "t6e", "bg": "dark", "hud": {"konto": K3, "rw": 25}, "hold": 0.6,
         "char": None, "ov": [ch_end],
         "sfx": [(0.0, "Game-Show-Fanfare, kurz")],
         "lines": [
             L("max", "[excited] Folge sechs: Ihr entscheidet! A: Live-Falle für Harry. B: Ich treffe Harry allein.",
               "FOLGE *6:* IHR ENTSCHEIDET! *A:* LIVE-FALLE FÜR HARRY. *B:* ICH TREFFE HARRY ALLEIN."),
             L("max", "Schreib A oder B. Ein Like ein Euro, ein Follower fünf, ein Share zwei. Also los, Daumen hoch, teilen und folgen!",
               "SCHREIB *A* ODER *B.* *1 LIKE = 1 €,* *1 FOLLOWER = 5 €,* *1 SHARE = 2 €.* ALSO LOS, DAUMEN HOCH, TEILEN UND FOLGEN!"),
         ]},
    ]
    return {
        "tag": 5, "title": "Der Preis", "variant": variant, "gap": 0.10, "lead": 0.15,
        "hud0": {"konto": K0, "rw": 55}, "shots": shots,
        "caption": "Tag 5: Tim spendet 5 € pro Aufruf, Mama stellt die Rechnung, und Harry Prime weiß mehr, als er wissen dürfte. 👇 A oder B",
        "tags": "#storytime #comic #deutsch #duentscheidest #millionär #obdachlos #polizei #fyp",
        "pinned": "A = Live-Falle für Harry 🎣  |  B = Harry allein treffen 🕶️ — schreib A oder B!  |  1 Like = 1 €, 1 Follower = 5 €, 1 Share = 2 €",
    }


# ----------------------------------------------------------------- TAG 6
def tag6(variant="A"):
    """Tag 6: Harry-Drohung als Cold Open, Rueckblick mit Clips, Abrechnung, 25-EUR-Spende, Fangfrage (Maulwurf Voss), Miete-Countdown."""
    d0 = lambda v: f"{v:,}".replace(",", ".")
    LIKES, FOLL_NEW, SHARES, FOLL_TOTAL, GOAL = 280, 393, 48, 3701, 4000
    VIEWS, PER_VIEW = 1979, 25
    B1 = LIKES + FOLL_NEW * 5 + SHARES * 2           # 2.341
    DON = VIEWS * PER_VIEW                           # 49.475
    K0 = 90916.47                                    # Endstand Tag 5
    K1 = round(K0 + B1, 2); K2 = round(K1 + DON, 2)
    D = dict(pose="idle", face="worry", y=1190, scale=0.6)
    V = {"bg": "verhoer", "fg": "verhoer"}
    ch_end = dict(kind="choice", t=0.0, q="WAS MACHT MAX?", qw=17, next=7, share=True, footer="short",
                  a=("Voss sofort stellen", ["SOFORT", "RISIKO: ER WARNT HARRY"]),
                  b=("Voss in die Falle", ["LIVE-STREAM ALS KÖDER", "GEDULD NÖTIG"]))
    shots = [
        {"id": "t7h", "bg": "dark", "hud": {"konto": K0, "rw": 25},
         "char": dict(pose="handshead", face="shock", prop="phone", y=1230, scale=0.55),
         "ov": [dict(kind="chat", t="l0#0", at=["l0#0"], title="UNBEKANNT",
                     msgs=[("them", "Harry Prime: Morgen, 20 Uhr. Dein QR-Code im Video. Sonst bekommt deine Mutter Besuch.")])],
         "sfx": [(0.0, "Spannungs-Puls"), ("l0#0", "Messenger")],
         "lines": [L("harry", "[whispers] Morgen, zwanzig Uhr. Dein QR-Code im Video. Sonst bekommt deine Mutter Besuch.",
                     "HARRY PRIME: MORGEN, *20 UHR.* DEIN *QR-CODE* IM VIDEO. SONST BEKOMMT DEINE *MUTTER* BESUCH.")]},
        {"id": "t7r", "bg": "dark", "hud": {"konto": K0, "rw": 25}, "char": None, "hold": 0.3,
         "clips": [dict(src="tag-04/tag-04-B.mp4", ss=57.0, dur=2.4), dict(src="tag-04/tag-04-T2c.mp4", ss=46.0, dur=2.4),
                   dict(src="tag-05/tag-05-A.mp4", ss=78.5, dur=2.6)],
         "sfx": [(0.0, "Whoosh, Karte fährt ein")],
         "lines": [L("max", "[fast] Bisher: Harry Prime schenkt mir zwei Bitcoin. Ich sage der Polizei seinen Namen. Die Bitcoin sind weg. Und Harry weiß, wo die Streife steht.",
                     "BISHER: HARRY PRIME SCHENKT MIR *ZWEI BITCOIN.* ICH SAGE DER POLIZEI SEINEN NAMEN. DIE BITCOIN SIND WEG. UND HARRY WEISS, WO DIE *STREIFE* STEHT.")]},
        {"id": "t7p", "bg": "dark", "hud": {"konto": K0, "rw": 25}, "hold": 1.1,
         "char": dict(pose="armsup", face="joy", y=1230, scale=0.55),
         "ov": [dict(kind="poll", t=0.0, a=("Live-Falle", 78), b=("Allein treffen", 22), votes="220 Stimmen", winner="a")],
         "sfx": [(0.0, "Whoosh, Karte fährt ein")],
         "lines": [L("max", "[excited] Ihr habt entschieden. A. Live-Falle.", "IHR HABT ENTSCHIEDEN. *A.* LIVE-FALLE.")]},
        {"id": "t7a", "bg": "dark", "hud": {"konto": K0, "rw": 25},
         "hud_events": [("l0#6", {"konto": K1}), ("l2#5", {"konto": K2})],
         "char": dict(pose="armsup", face="joy", y=1230, scale=0.55),
         "ov": [dict(kind="math", t="l0#0", at=["l0#0", "l0#2", "l0#4", "l0#6"], until="l1",
                     rows=[(f"{d0(LIKES)} LIKES × 1 €", "w"), (f"{d0(FOLL_NEW)} FOLLOWER × 5 €", "w"),
                           (f"{d0(SHARES)} SHARES × 2 €", "w"), (f"= +{d0(B1)} €", "g")]),
                dict(kind="konto_pop", t="l0#6", text=f"+{d0(B1)} €"),
                dict(kind="chat", t="l1#2", at=["l1#2"], until="l2", title="TOP-KOMMENTAR", msgs=[("them", "Luca: Ich spende dir 25 € pro Aufruf.")]),
                dict(kind="math", t="l2#0", at=["l2#0", "l2#5"], rows=[(f"{d0(VIEWS)} AUFRUFE × 25 €", "w"), (f"= +{d0(DON)} €", "g")]),
                dict(kind="konto_pop", t="l2#5", text=f"+{d0(DON)} €")],
         "sfx": [("l1#2", "Messenger"), ("l2#5", "Kassen-Klingeln")],
         "lines": [
             L("max", "Zweihundertachtzig Likes, dreihundertdreiundneunzig Follower, achtundvierzig Shares: zweitausenddreihunderteinundvierzig Euro.",
               f"*{d0(LIKES)} LIKES,* *{d0(FOLL_NEW)} FOLLOWER,* *{d0(SHARES)} SHARES:* *{d0(B1)} €.*"),
             L("max", "[warmly] Und Luca schreibt: Ich spende dir fünfundzwanzig Euro pro Aufruf.", "UND *LUCA* SCHREIBT: ICH SPENDE DIR *25 € PRO AUFRUF.*"),
             L("max", "Fast zweitausend Aufrufe mal fünfundzwanzig. Neunundvierzigtausendvierhundertfünfundsiebzig Euro! [laughs] Danke, Luca.",
               f"*FAST 2.000 AUFRUFE* MAL *25.* *{d0(DON)} €!* DANKE, LUCA."),
         ]},
        dict(V, id="t7b", hud={"konto": K2, "rw": 25}, char=dict(D),
             ov=[dict(kind="math", t="l2#2", at=["l2#2", "l2#7", "l2#11"], rows=[("LEITSTELLE: 3", "w"), ("SCHREIBTISCH: 5", "w"), ("VOSS: 9", "r")])],
             sfx=[(0.0, "Leuchtstoffroehre brummt")],
             lines=[
                 L("beamter", "Wir stellen dem Maulwurf eine Falle. Drei Leute bekommen drei verschiedene Streifennummern.",
                   "BRANDT: WIR STELLEN DEM *MAULWURF* EINE *FALLE.* DREI LEUTE BEKOMMEN DREI VERSCHIEDENE *STREIFENNUMMERN.*"),
                 L("max", "[nervous] Und wer die falsche Nummer nennt, ist der Maulwurf?", "UND WER DIE FALSCHE NUMMER NENNT, IST DER *MAULWURF?*"),
                 L("beamter", "Die Leitstelle bekommt Streife drei. Der Schreibtisch Streife fünf. Und Voss bekommt Streife neun.",
                   "BRANDT: DIE LEITSTELLE BEKOMMT *STREIFE DREI.* DER SCHREIBTISCH *STREIFE FÜNF.* UND *VOSS* BEKOMMT *STREIFE NEUN.*"),
                 L("beamter", "Sie schreiben nichts. Wir warten, welche Nummer er nennt.", "BRANDT: SIE SCHREIBEN NICHTS. WIR WARTEN, WELCHE NUMMER ER NENNT."),
             ]),
        dict(V, id="t7c", hud={"konto": K2, "rw": 25}, char=dict(pose="handshead", face="shock", prop="phone", y=1190, scale=0.6),
             ov=[dict(kind="chat", t="l0#0", at=["l0#0"], until="l3", title="UNBEKANNT", msgs=[("them", "Harry Prime: Streife neun steht vor eurem Haus. Schöne Grüße an Brandt.")]),
                 dict(kind="sticker", t="l3#0", label="MAULWURF", val="VOSS", col="r", y=440, snd="alert")],
             sfx=[(0.0, "Spannungs-Puls"), ("l0#0", "Messenger"), ("l3#0", "Orchester-Hit")],
             lines=[
                 L("harry", "[whispers] Streife neun steht vor eurem Haus. Schöne Grüße an Brandt.",
                   "HARRY PRIME: *STREIFE NEUN* STEHT VOR EUREM HAUS. SCHÖNE GRÜSSE AN *BRANDT.*"),
                 L("beamter", "Streife neun. Die Nummer kannte nur einer.", "BRANDT: *STREIFE NEUN.* DIE NUMMER KANNTE NUR *EINER.*"),
                 L("max", "[whispers] Voss?", "*VOSS?*"),
                 L("beamter", "Voss.", "BRANDT: *VOSS.*"),
             ]),
        {"id": "t7m", "bg": "kitchen", "hud": {"konto": K2, "rw": 25},
         "char": dict(pose="idle", face="worry", x=330, y=1230, scale=0.55),
         "ov": [dict(kind="mama_door", t=0.0), dict(kind="sticker", t="l0#4", label="MIETE IN 3 TAGEN", val="500 €", col="r", y=440, snd="alert")],
         "sfx": [(0.0, "Tür knallt")],
         "lines": [
             L("mama", "[dry] Max. Die Miete ist in drei Tagen fällig. Fünfhundert Euro.", "MAMA: MAX. DIE *MIETE* IST IN *DREI TAGEN* FÄLLIG. *500 EURO.*"),
             L("max", "Mama, ich habe über hundertvierzigtausend Euro.", "MAMA, ICH HABE ÜBER *140.000 EURO.*"),
             L("mama", "[dry] Dann überweis sie. Nicht in Bitcoin.", "MAMA: DANN ÜBERWEIS SIE. *NICHT IN BITCOIN.*"),
             L("max", "[sighs] Ich überweise.", "*ICH ÜBERWEISE.*"),
         ]},
        {"id": "t7g", "bg": "dark", "hud": {"konto": K2, "rw": 25},
         "char": dict(pose="armsup", face="joy", y=1230, scale=0.55),
         "ov": [dict(kind="goal", t="l0#0", cur=FOLL_TOTAL, goal=GOAL), dict(kind="sticker", t="l0#6", label="LIVE-STREAM", val="MORGEN", col="g", y=440, snd="coin")],
         "lines": [L("max", "[nervous] Dreitausendsiebenhunderteins Follower. Euch fehlen noch zweihundertneunundneunzig. Morgen gehe ich live!",
                     f"*{d0(FOLL_TOTAL)} FOLLOWER.* EUCH FEHLEN NOCH *{d0(GOAL - FOLL_TOTAL)}.* *MORGEN* GEHE ICH *LIVE!*")]},
        {"id": "t7e", "bg": "dark", "hud": {"konto": K2, "rw": 25}, "hold": 0.6, "char": None, "ov": [ch_end],
         "sfx": [(0.0, "Game-Show-Fanfare, kurz")],
         "lines": [
             L("max", "[excited] Folge sieben: Ihr entscheidet! A: Ich konfrontiere Voss sofort. B: Ich lasse ihn in die Falle laufen.",
               "FOLGE *7:* IHR ENTSCHEIDET! *A:* ICH KONFRONTIERE VOSS SOFORT. *B:* ICH LASSE IHN IN DIE FALLE LAUFEN."),
             L("max", "Schreib A oder B. Ein Like ein Euro, ein Follower fünf, ein Share zwei. Also los, Daumen hoch, teilen und folgen!",
               "SCHREIB *A* ODER *B.* *1 LIKE = 1 €,* *1 FOLLOWER = 5 €,* *1 SHARE = 2 €.* ALSO LOS, DAUMEN HOCH, TEILEN UND FOLGEN!"),
         ]},
    ]
    return {
        "tag": 6, "title": "Die Fangfrage", "variant": variant, "gap": 0.10, "lead": 0.15,
        "hud0": {"konto": K0, "rw": 25}, "shots": shots,
        "caption": "Tag 6: Harry droht mit Mama, Luca spendet 25 € pro Aufruf und Brandt stellt dem Maulwurf eine Falle. 👇 A oder B",
        "tags": "#storytime #comic #deutsch #duentscheidest #millionär #obdachlos #polizei #fyp",
        "pinned": "A = Voss sofort stellen  |  B = Voss in die Falle — schreib A oder B!  |  1 Like = 1 €, 1 Follower = 5 €, 1 Share = 2 €",
    }


# ----------------------------------------------------------------- TAG 7
def tag7(variant="A"):
    """Tag 7: Voss-Abstimmung (B, 92 %), Rueckblick, Abrechnung, Luca 25 EUR/Aufruf, Brandts Koeder (Live-Stream), Follower-Ziel, Miete, Voss schreibt."""
    from numwords import num_de
    d0 = lambda v: f"{v:,}".replace(",", ".")
    LIKES, FOLL_NEW, SHARES, FOLL_TOTAL, GOAL = 278, 70, 46, 3771, 4000
    VIEWS, PER_VIEW = 2441, 25
    B1 = LIKES + FOLL_NEW * 5 + SHARES * 2           # 720
    DON = VIEWS * PER_VIEW                           # 61.025
    K0 = 142732.47                                   # Endstand Tag 6
    K1 = round(K0 + B1, 2); K2 = round(K1 + DON, 2)  # 204.477,47
    D = dict(pose="idle", face="worry", y=1190, scale=0.6)
    V = {"bg": "verhoer", "fg": "verhoer"}
    ch_end = dict(kind="choice", t=0.0, q="WAS MACHT MAX?", qw=17, next=8, share=True, footer="short",
                  a=("Voss melden", ["SICHER", "FALLE PLATZT VIELLEICHT"]),
                  b=("Voss weiter ködern", ["RISKANT", "BRINGT BEWEISE"]))
    shots = [
        dict(V, id="t8h", hud={"konto": K0, "rw": 25}, char=dict(D),
             sfx=[(0.0, "Funk-Rauschen"), (0.0, "Leuchtstoffroehre brummt")],
             lines=[dict(L("beamter", "[whispers] Voss ahnt nichts. Die Falle steht. Niemand rührt sich.",
                           "BRANDT: *VOSS* AHNT NICHTS. DIE *FALLE* STEHT. NIEMAND RÜHRT SICH."), fx="radio")]),
        {"id": "t8r", "bg": "dark", "hud": {"konto": K0, "rw": 25}, "char": None, "hold": 0.3,
         "clips": [dict(src="tag-06/tag-06-A.mp4", ss=2.5, dur=2.4), dict(src="tag-06/tag-06-A.mp4", ss=40.0, dur=2.4),
                   dict(src="tag-06/tag-06-A.mp4", ss=59.0, dur=2.6)],
         "sfx": [(0.0, "Whoosh, Karte fährt ein")],
         "lines": [L("max", "[fast] Bisher: Harry droht mir mit Mama. Brandt stellt dem Maulwurf eine Falle. Und der Maulwurf heißt Voss.",
                     "BISHER: *HARRY* DROHT MIR MIT *MAMA.* BRANDT STELLT DEM MAULWURF EINE *FALLE.* UND DER MAULWURF HEISST *VOSS.*")]},
        {"id": "t8p", "bg": "dark", "hud": {"konto": K0, "rw": 25}, "hold": 1.1,
         "char": dict(pose="armsup", face="joy", y=1230, scale=0.55),
         "ov": [dict(kind="poll", t=0.0, a=("Voss sofort stellen", 8), b=("Voss in die Falle", 92), votes="172 Stimmen", winner="b")],
         "sfx": [(0.0, "Whoosh, Karte fährt ein")],
         "lines": [L("max", "[excited] Ihr habt entschieden. B. Voss in die Falle.", "IHR HABT ENTSCHIEDEN. *B.* VOSS IN DIE FALLE.")]},
        {"id": "t8a", "bg": "dark", "hud": {"konto": K0, "rw": 25},
         "hud_events": [("l0#6", {"konto": K1}), ("l2#5", {"konto": K2})],
         "char": dict(pose="armsup", face="joy", y=1230, scale=0.55),
         "ov": [dict(kind="math", t="l0#0", at=["l0#0", "l0#2", "l0#4", "l0#6"], until="l1",
                     rows=[(f"{d0(LIKES)} LIKES × 1 €", "w"), (f"{d0(FOLL_NEW)} FOLLOWER × 5 €", "w"),
                           (f"{d0(SHARES)} SHARES × 2 €", "w"), (f"= +{d0(B1)} €", "g")]),
                dict(kind="konto_pop", t="l0#6", text=f"+{d0(B1)} €"),
                dict(kind="chat", t="l1#2", at=["l1#2"], until="l2", title="TOP-KOMMENTAR", msgs=[("them", "Luca: Ich spende dir 25 € pro Aufruf.")]),
                dict(kind="math", t="l2#0", at=["l2#0", "l2#5"], rows=[(f"{d0(VIEWS)} AUFRUFE × 25 €", "w"), (f"= +{d0(DON)} €", "g")]),
                dict(kind="konto_pop", t="l2#5", text=f"+{d0(DON)} €")],
         "sfx": [("l1#2", "Messenger"), ("l2#5", "Kassen-Klingeln")],
         "lines": [
             L("max", f"{num_de(LIKES)} Likes, {num_de(FOLL_NEW)} Follower, {num_de(SHARES)} Shares: {num_de(B1)} Euro.",
               f"*{d0(LIKES)} LIKES,* *{d0(FOLL_NEW)} FOLLOWER,* *{d0(SHARES)} SHARES:* *{d0(B1)} €.*"),
             L("max", "[warmly] Und Luca schreibt: Ich spende dir fünfundzwanzig Euro pro Aufruf.", "UND *LUCA* SCHREIBT: ICH SPENDE DIR *25 € PRO AUFRUF.*"),
             L("max", f"Nicht viele Aufrufe, aber Luca zahlt pro Aufruf. {num_de(VIEWS)} mal fünfundzwanzig. {num_de(DON)} Euro! [laughs] Danke, Luca.",
               f"NICHT VIELE AUFRUFE, ABER LUCA ZAHLT. *{d0(VIEWS)}* MAL *25.* *{d0(DON)} €!* DANKE, LUCA."),
         ]},
        dict(V, id="t8b", hud={"konto": K2, "rw": 25}, char=dict(D),
             ov=[dict(kind="sticker", t="l0#3", label="KÖDER", val="LIVE-STREAM", col="g", y=440, snd="coin")],
             sfx=[(0.0, "Leuchtstoffroehre brummt")],
             lines=[
                 L("beamter", "Der Köder ist ein Live-Stream. Harry meldet sich im Chat. Und Voss liest mit.",
                   "BRANDT: DER *KÖDER* IST EIN *LIVE-STREAM.* HARRY MELDET SICH IM CHAT. UND *VOSS* LIEST MIT."),
                 L("max", "[nervous] Und Voss merkt nichts?", "UND *VOSS* MERKT NICHTS?"),
                 L("beamter", "Er glaubt, er ist der Einzige, der es weiß. Aber ohne Reichweite kein Köder.",
                   "BRANDT: ER GLAUBT, ER IST DER *EINZIGE.* ABER OHNE *REICHWEITE* KEIN KÖDER."),
                 L("beamter", "Sie brauchen viertausend Follower. Dann gehen Sie live.", "BRANDT: SIE BRAUCHEN *4.000 FOLLOWER.* DANN GEHEN SIE *LIVE.*"),
             ]),
        {"id": "t8g", "bg": "dark", "hud": {"konto": K2, "rw": 25},
         "char": dict(pose="armsup", face="joy", y=1230, scale=0.55),
         "ov": [dict(kind="goal", t="l0#0", cur=FOLL_TOTAL, goal=GOAL), dict(kind="sticker", t="l0#6", label="LIVE-STREAM", val="BEI 4.000", col="g", y=440, snd="coin")],
         "lines": [L("max", f"[nervous] {num_de(FOLL_TOTAL)} Follower. Euch fehlen noch {num_de(GOAL - FOLL_TOTAL)}. Dann gehe ich live!",
                     f"*{d0(FOLL_TOTAL)} FOLLOWER.* EUCH FEHLEN NOCH *{d0(GOAL - FOLL_TOTAL)}.* DANN GEHE ICH *LIVE!*")]},
        {"id": "t8m", "bg": "kitchen", "hud": {"konto": K2, "rw": 25},
         "char": dict(pose="idle", face="worry", x=330, y=1230, scale=0.55),
         "ov": [dict(kind="mama_door", t=0.0), dict(kind="sticker", t="l0#4", label="MIETE IN 2 TAGEN", val="500 €", col="r", y=440, snd="alert")],
         "sfx": [(0.0, "Tür knallt")],
         "lines": [
             L("mama", "[dry] Max. Die Miete ist in zwei Tagen fällig. Fünfhundert Euro.", "MAMA: MAX. DIE *MIETE* IST IN *ZWEI TAGEN* FÄLLIG. *500 EURO.*"),
             L("max", "Mama, ich habe über zweihunderttausend Euro.", "MAMA, ICH HABE ÜBER *200.000 EURO.*"),
             L("mama", "[dry] Dann überweis sie. Aber diesmal ohne Polizei.", "MAMA: DANN ÜBERWEIS SIE. ABER DIESMAL *OHNE POLIZEI.*"),
             L("max", "[sighs] Ich überweise.", "*ICH ÜBERWEISE.*"),
         ]},
        {"id": "t8v", "bg": "dark", "hud": {"konto": K2, "rw": 25},
         "char": dict(pose="handshead", face="shock", prop="phone", y=1190, scale=0.6),
         "ov": [dict(kind="chat", t="l0#0", at=["l0#0"], title="VOSS", msgs=[("them", "Voss: Max, ich muss mit dir reden. Allein. Heute Nacht.")]),
                dict(kind="sticker", t="l2#0", label="VOSS", val="SCHREIBT MIR", col="r", y=440, snd="alert")],
         "sfx": [(0.0, "Spannungs-Puls"), ("l0#0", "Messenger"), ("l2#0", "Orchester-Hit")],
         "lines": [
             L("max", "[whispers] Eine Nachricht. Von Voss.", "EINE NACHRICHT. VON *VOSS.*"),
             L("max", "[whispers] Er weiß nichts von der Falle. Oder doch?", "ER WEISS NICHTS VON DER FALLE. *ODER DOCH?*"),
             L("max", "[nervous] Brandt darf das nicht sehen. Noch nicht.", "BRANDT DARF DAS *NICHT* SEHEN. NOCH NICHT."),
         ]},
        {"id": "t8e", "bg": "dark", "hud": {"konto": K2, "rw": 25}, "hold": 0.6, "char": None, "ov": [ch_end],
         "sfx": [(0.0, "Game-Show-Fanfare, kurz")],
         "lines": [
             L("max", "[excited] Folge acht: Ihr entscheidet! A: Ich melde Voss' Nachricht an Brandt. B: Ich antworte Voss und ködere ihn weiter.",
               "FOLGE *8:* IHR ENTSCHEIDET! *A:* ICH MELDE VOSS' NACHRICHT AN BRANDT. *B:* ICH ANTWORTE VOSS UND KÖDERE IHN WEITER."),
             L("max", "Schreib A oder B. Ein Like ein Euro, ein Follower fünf, ein Share zwei. Also los, Daumen hoch, teilen und folgen!",
               "SCHREIB *A* ODER *B.* *1 LIKE = 1 €,* *1 FOLLOWER = 5 €,* *1 SHARE = 2 €.* ALSO LOS, DAUMEN HOCH, TEILEN UND FOLGEN!"),
         ]},
    ]
    return {
        "tag": 7, "title": "Der Köder", "variant": variant, "gap": 0.10, "lead": 0.15,
        "hud0": {"konto": K0, "rw": 25}, "shots": shots,
        "caption": "Tag 7: Ihr habt entschieden, Voss läuft in die Falle. Luca zahlt 25 € pro Aufruf, der Live-Stream wird der Köder, und Voss schreibt Max. 👇 A oder B",
        "tags": "#storytime #comic #deutsch #duentscheidest #millionär #obdachlos #polizei #fyp",
        "pinned": "A = Voss melden  |  B = Voss weiter ködern — schreib A oder B!  |  1 Like = 1 €, 1 Follower = 5 €, 1 Share = 2 €",
    }


# ----------------------------------------------------------------- TAG 8
def tag8(variant="A"):
    """Tag 8: Abstimmung Tag 7 (B, 70 %), Cold Open Voss-Zusage, Rueckblick, Abrechnung (neue Regel 1 Aufruf = 2 EUR), Brandt/Live-Freischaltung, Live-Stream mit Harry im Chat, Parkhaus-Countdown."""
    from numwords import num_de
    d0 = lambda v: f"{v:,}".replace(",", ".")
    LIKES, FOLL_NEW, SHARES, VIEWS = 965, 1063, 37, 20200
    FOLL_TOTAL, GOAL = 4834, 4000
    B1 = LIKES + FOLL_NEW * 5 + SHARES * 2 + VIEWS * 2   # 46.754
    K0 = 204477.47                                       # Endstand Tag 7
    K1 = round(K0 + B1, 2)                               # 251.231,47
    D = dict(pose="idle", face="worry", y=1190, scale=0.6)
    V = {"bg": "verhoer", "fg": "verhoer"}
    ch_end = dict(kind="choice", t=0.0, q="WAS MACHT MAX?", qw=17, next=9, share=True, footer="short",
                  a=("Brandt einweihen", ["SICHER", "VOSS WIRD VIELLEICHT GEWARNT"]),
                  b=("Allein zu Voss", ["RISKANT", "BRINGT DIE WAHRHEIT"]))
    shots = [
        {"id": "t9h", "bg": "dark", "hud": {"konto": K0, "rw": 25},
         "char": dict(pose="handshead", face="shock", prop="phone", y=1230, scale=0.55),
         "ov": [dict(kind="chat", t="l0#0", at=["l0#0", "l0#5"], title="VOSS",
                     msgs=[("them", "Voss: Komm allein. Parkhaus, 23 Uhr."), ("me", "Ich komme allein.")])],
         "sfx": [(0.0, "Spannungs-Puls"), ("l0#0", "Messenger"), ("l0#5", "Messenger")],
         "lines": [
             L("max", "[whispers] Parkhaus. Dreiundzwanzig Uhr. Ich schreibe: Ich komme allein.",
               "*PARKHAUS.* *23 UHR.* ICH SCHREIBE: ICH KOMME *ALLEIN.*"),
             L("max", "[nervous] Ich weiß, das ist Wahnsinn. Aber Voss weiß etwas.", "ICH WEISS, DAS IST *WAHNSINN.* ABER *VOSS* WEISS ETWAS."),
             L("beamter", "Max? Kommen Sie, wir fangen an.", "BRANDT: MAX? KOMMEN SIE, WIR FANGEN AN."),
         ]},
        {"id": "t9r", "bg": "dark", "hud": {"konto": K0, "rw": 25}, "char": None, "hold": 0.3,
         "clips": [dict(rt=(7, "A", "tag-07/audio/timing-A.json"), ss=36.0, dur=2.8), dict(rt=(7, "A", "tag-07/audio/timing-A.json"), ss=72.0, dur=2.8)],
         "sfx": [(0.0, "Whoosh, Karte fährt ein")],
         "lines": [L("max", "[fast] Bisher: Voss schreibt mir heimlich. Ich habe Brandt nichts gesagt. Und ihr habt entschieden: Ich ködere Voss weiter. Harry Prime droht im Hintergrund.",
                     "BISHER: *VOSS* SCHREIBT MIR HEIMLICH. ICH HABE *BRANDT* NICHTS GESAGT. UND IHR HABT ENTSCHIEDEN: ICH *KÖDERE VOSS* WEITER. *HARRY PRIME* DROHT IM HINTERGRUND.")]},
        {"id": "t9p", "bg": "dark", "hud": {"konto": K0, "rw": 25}, "hold": 1.1,
         "char": dict(pose="armsup", face="joy", y=1230, scale=0.55),
         "ov": [dict(kind="poll", t=0.0, a=("Voss melden", 30), b=("Voss weiter ködern", 70), votes="311 Stimmen", winner="b")],
         "sfx": [(0.0, "Whoosh, Karte fährt ein")],
         "lines": [L("max", "[excited] Ihr habt entschieden. B. Weiter ködern.", "IHR HABT ENTSCHIEDEN. *B.* WEITER KÖDERN.")]},
        {"id": "t9a", "bg": "dark", "hud": {"konto": K0, "rw": 25},
         "hud_events": [("l2#1", {"konto": K1})],
         "char": dict(pose="armsup", face="joy", y=1230, scale=0.55),
         "ov": [dict(kind="math", t="l0#0", at=["l0#0", "l0#2", "l0#4", "l1#7", "l2#1"], until="l3",
                     rows=[(f"{d0(LIKES)} LIKES × 1 €", "w"), (f"{d0(FOLL_NEW)} FOLLOWER × 5 €", "w"), (f"{d0(SHARES)} SHARES × 2 €", "w"),
                           (f"NEU: {d0(VIEWS)} AUFRUFE × 2 €", "r"), (f"= +{d0(B1)} €", "g")]),
                dict(kind="konto_pop", t="l2#1", text=f"+{d0(B1)} €")],
         "sfx": [("l1#0", "Kassen-Klingeln"), ("l2#1", "Kassen-Klingeln")],
         "lines": [
             L("max", f"{num_de(LIKES)} Likes, {num_de(FOLL_NEW)} Follower, {num_de(SHARES)} Shares.",
               f"*{d0(LIKES)} LIKES,* *{d0(FOLL_NEW)} FOLLOWER,* *{d0(SHARES)} SHARES.*"),
             L("max", f"[excited] Und neu: Jeder Aufruf zählt zwei Euro. {num_de(VIEWS)} Aufrufe! Das sind {num_de(VIEWS * 2)} Euro.",
               f"UND NEU: JEDER *AUFRUF* ZÄHLT *2 €.* *{d0(VIEWS)} AUFRUFE!* DAS SIND *{d0(VIEWS * 2)} €.*"),
             L("max", f"Zusammen {num_de(B1)} Euro. Spenden sind ab jetzt alles, nur kein Geld pro Aufruf.",
               f"ZUSAMMEN *{d0(B1)} €.* SPENDEN SIND AB JETZT *ALLES,* NUR KEIN GELD PRO AUFRUF."),
         ]},
        dict(V, id="t9b", hud={"konto": K1, "rw": 25}, hud_events=[("l0#3", {"rw": 15})], char=dict(D),
             sfx=[(0.0, "Leuchtstoffroehre brummt")],
             lines=[
                 L("beamter", "Gute Arbeit, Max. Ihre Zahlen sind das beste Argument, das wir hatten.",
                   "BRANDT: *GUTE ARBEIT,* MAX. IHRE ZAHLEN SIND DAS BESTE ARGUMENT, DAS WIR HATTEN."),
                 L("beamter", "Der Live-Stream ist freigeschaltet. Heute Abend sind Sie live. Harry soll glauben, er ist unbeobachtet.",
                   "BRANDT: DER *LIVE-STREAM* IST FREIGESCHALTET. HEUTE ABEND SIND SIE *LIVE.* HARRY SOLL GLAUBEN, ER IST *UNBEOBACHTET.*"),
                 L("beamter", "Wir sichern die Leitung. Alles, was Harry im Chat schreibt, sehen wir sofort.",
                   "BRANDT: WIR SICHERN DIE *LEITUNG.* ALLES, WAS *HARRY* IM CHAT SCHREIBT, SEHEN WIR SOFORT."),
                 L("max", "[nervous] Und wenn er nicht auftaucht?", "UND WENN ER *NICHT* AUFTAUCHT?"),
                 L("beamter", "Dann taucht Voss auf. Er hat Dienst bis Mitternacht. Er bleibt im Revier.",
                   "BRANDT: DANN TAUCHT *VOSS* AUF. ER HAT DIENST BIS MITTERNACHT. ER BLEIBT IM *REVIER.*"),
                 L("max", "[nervous] Im Revier. Natürlich.", "IM *REVIER.* NATÜRLICH."),
             ]),
        {"id": "t9g", "bg": "dark", "hud": {"konto": K1, "rw": 15},
         "char": dict(pose="armsup", face="joy", y=1230, scale=0.55),
         "ov": [dict(kind="goal", t="l0#0", cur=FOLL_TOTAL, goal=GOAL), dict(kind="sticker", t="l0#6", label="LIVE-STREAM", val="HEUTE ABEND", col="g", y=440, snd="coin")],
         "lines": [L("max", f"[excited] {num_de(FOLL_TOTAL)} Follower! Das Ziel ist erreicht. Ich gehe live!",
                     f"*{d0(FOLL_TOTAL)} FOLLOWER!* DAS ZIEL IST *ERREICHT.* ICH GEHE *LIVE!*")]},
        {"id": "t9l", "bg": "room", "hud": {"konto": K1, "rw": 15},
         "char": dict(pose="pointcam", face="smug", y=1190, scale=0.6),
         "ov": [dict(kind="chat", t="l0#5", at=["l0#5", "l0#9", "l2#0"], title="LIVE-CHAT",
                     msgs=[("them", "Mia: Endlich live, Max!"), ("them", "Kaan: Ist das der Köder?"), ("them", "Harry Prime: Schöner Köder, Max. Aber wer hört zu?")]),
                dict(kind="sticker", t="l0#0", until="l0#5", y=440, col="r", label="LIVE", val="22:20", snd="pop")],
         "sfx": [(0.0, "Spannungs-Puls"), ("l0#5", "Messenger"), ("l0#9", "Messenger"), ("l2#0", "Messenger"), ("l2#0", "Orchester-Hit")],
         "lines": [
             L("max", "[excited] Hallo Leute, ich bin live! Danke, dass ihr da seid.", "HALLO LEUTE, ICH BIN *LIVE!* DANKE, DASS IHR DA SEID."),
             L("max", "Mia, danke. Kaan, gute Frage. Wir werden sehen, wer hier alles mitliest.",
               "*MIA,* DANKE. *KAAN,* GUTE FRAGE. WIR WERDEN SEHEN, WER HIER ALLES MITLIEST."),
             L("harry", "[whispers] Schöner Köder, Max. Aber wer hört zu?", "HARRY PRIME: SCHÖNER *KÖDER,* MAX. ABER WER *HÖRT ZU?*"),
             L("max", "[whispers] Harry. Er ist im Chat.", "*HARRY.* ER IST IM CHAT."),
             L("max", "[nervous] Und vor dem Haus steht ein Auto. Das stand gestern nicht da. Brandt? Oder Voss?",
               "UND VOR DEM HAUS STEHT EIN *AUTO.* DAS STAND GESTERN NICHT DA. *BRANDT?* ODER *VOSS?*"),
         ]},
        {"id": "t9f", "bg": "dark", "hud": {"konto": K1, "rw": 15}, "char": None,
         "ov": [dict(kind="sticker", t="l0#0", y=440, col="g", label="FUNK", val="BRANDT", snd="pop")],
         "sfx": [(0.0, "Funk-Rauschen"), ("l1#0", "Funk-Rauschen")],
         "lines": [
             dict(L("beamter", "Brandt an Leitstelle. Wie ist die Lage?", "BRANDT: BRANDT AN *LEITSTELLE.* WIE IST DIE LAGE?"), fx="radio"),
             L("leitstelle", "Leitstelle an Brandt. Fahrzeug vor dem Haus bestätigt. Niemand steigt aus.",
               "LEITSTELLE: LEITSTELLE AN BRANDT. *FAHRZEUG* VOR DEM HAUS BESTÄTIGT. NIEMAND STEIGT AUS."),
             dict(L("beamter", "Beobachten. Nicht eingreifen. Und Max sagen wir nichts.", "BRANDT: *BEOBACHTEN.* NICHT EINGREIFEN. UND *MAX* SAGEN WIR NICHTS."), fx="radio"),
         ]},
        {"id": "t9v", "bg": "dark", "hud": {"konto": K1, "rw": 15},
         "char": dict(pose="handshead", face="shock", prop="phone", y=1190, scale=0.6),
         "ov": [dict(kind="sticker", t="l0#0", y=440, col="r", label="PARKHAUS", val="23:00", snd="alert")],
         "sfx": [(0.0, "Spannungs-Puls"), ("l0#0", "Orchester-Hit")],
         "lines": [
             L("max", "[whispers] Zweiundzwanzig Uhr vierzig. In zwanzig Minuten wartet Voss im Parkhaus.",
               "*22:40.* IN *20 MINUTEN* WARTET *VOSS* IM PARKHAUS."),
             L("max", "[nervous] Brandt darf es nicht wissen. Noch nicht.", "BRANDT DARF ES *NICHT* WISSEN. *NOCH NICHT.*"),
             L("max", "[whispers] Voss ist der Einzige, der alles weiß. Ich habe keine Wahl.", "*VOSS* IST DER EINZIGE, DER ALLES WEISS. ICH HABE KEINE *WAHL.*"),
         ]},
        {"id": "t9e", "bg": "dark", "hud": {"konto": K1, "rw": 15}, "hold": 0.6, "char": None, "ov": [ch_end],
         "sfx": [(0.0, "Game-Show-Fanfare, kurz")],
         "lines": [
             L("max", "[excited] Folge neun: das große Finale mit Harry und Voss! A: Ich weihe Brandt ein. B: Ich gehe allein zu Voss.",
               "FOLGE *9:* DAS GROSSE *FINALE* MIT HARRY UND VOSS! *A:* ICH WEIHE BRANDT EIN. *B:* ICH GEHE ALLEIN ZU VOSS."),
             L("max", "Schreib A oder B. Ein Like ein Euro, ein Follower fünf, ein Share zwei, ein Aufruf zwei. Also los, Daumen hoch, teilen und folgen!",
               "SCHREIB *A* ODER *B.* *1 LIKE = 1 €,* *1 FOLLOWER = 5 €,* *1 SHARE = 2 €,* *1 AUFRUF = 2 €.* ALSO LOS, DAUMEN HOCH, TEILEN UND FOLGEN!"),
         ]},
    ]
    return {
        "tag": 8, "title": "Der Live-Stream", "variant": variant, "gap": 0.10, "lead": 0.15,
        "hud0": {"konto": K0, "rw": 25}, "shots": shots,
        "caption": "Tag 8: Ihr habt entschieden, Max ködert Voss weiter. Der Live-Stream ist freigeschaltet, Harry meldet sich im Chat, und um 23 Uhr wartet Voss im Parkhaus. 👇 A oder B",
        "tags": "#storytime #comic #deutsch #duentscheidest #millionär #obdachlos #polizei #livestream #fyp",
        "pinned": "A = Brandt einweihen  |  B = Allein zu Voss — schreib A oder B!  |  1 Like = 1 €, 1 Follower = 5 €, 1 Share = 2 €, 1 Aufruf = 2 €",
    }


# ----------------------------------------------------------------- TAG 9
def tag9(variant="A"):
    """Tag 9: Abstimmung Tag 8 (A, 73 %), Cold Open Brandt sieht Voss' Nachricht, Rueckblick (rt-Clips Tag 8), Abrechnung (nur Tag-8-Video),
    Brandts Plan + Funk, Parkhaus: Voss, dann Harry (Twist), Sirenen, A/B fuer Folge 10 (Polizei)."""
    from numwords import num_de
    d0 = lambda v: f"{v:,}".replace(",", ".")
    LIKES, FOLL_NEW, SHARES, VIEWS = 224, 867, 92, 3235
    B1 = LIKES + FOLL_NEW * 5 + SHARES * 2 + VIEWS * 2   # 11.213
    K0 = 251231.47                                       # Endstand Tag 8
    K1 = round(K0 + B1, 2)                               # 262.444,47
    D = dict(pose="idle", face="worry", y=1190, scale=0.6)
    V = {"bg": "verhoer", "fg": "verhoer"}
    RT8 = (8, "A", "tag-08/audio/timing-A.json")
    ch_end = dict(kind="choice", t=0.0, q="WAS MACHT MAX?", qw=17, next=10, share=True, footer="short",
                  a=("Weglaufen", ["SICHER", "BRANDT MACHT DEN REST"]),
                  b=("Harry zur Rede stellen", ["RISKANT", "BIS DIE POLIZEI DA IST"]))
    shots = [
        {"id": "t10h", "bg": "dark", "hud": {"konto": K0, "rw": 15},
         "char": dict(pose="handshead", face="shock", prop="phone", y=1230, scale=0.55),
         "ov": [dict(kind="chat", t="l1", at=["l1"], title="VOSS", msgs=[("them", "Voss: Komm allein. Parkhaus, 23 Uhr.")])],
         "sfx": [(0.0, "Spannungs-Puls"), ("l1", "Messenger")],
         "lines": [
             L("max", "[nervous] Herr Brandt, ich muss Ihnen etwas zeigen. Eine Nachricht von Voss.",
               "HERR *BRANDT,* ICH MUSS IHNEN ETWAS ZEIGEN. EINE NACHRICHT VON *VOSS.*"),
             L("beamter", "Das hätten Sie mir früher sagen müssen. Zeigen Sie her.", "BRANDT: DAS HÄTTEN SIE MIR *FRÜHER* SAGEN MÜSSEN. ZEIGEN SIE HER."),
         ]},
        {"id": "t10r", "bg": "dark", "hud": {"konto": K0, "rw": 15}, "char": None, "hold": 0.3,
         "clips": [dict(rt=RT8, ss=9.0, dur=2.8), dict(rt=RT8, ss=48.0, dur=2.8), dict(rt=RT8, ss=80.0, dur=2.8)],
         "sfx": [(0.0, "Whoosh, Karte fährt ein")],
         "lines": [L("max", "[fast] Bisher: Voss will mich nachts im Parkhaus treffen. Harry Prime lauert im Chat. Und ihr habt entschieden: Ich weihe Brandt ein.",
                     "BISHER: *VOSS* WILL MICH NACHTS IM *PARKHAUS* TREFFEN. *HARRY PRIME* LAUERT IM CHAT. UND IHR HABT ENTSCHIEDEN: ICH WEIHE *BRANDT* EIN.")]},
        {"id": "t10p", "bg": "dark", "hud": {"konto": K0, "rw": 15}, "hold": 1.1,
         "char": dict(pose="armsup", face="joy", y=1230, scale=0.55),
         "ov": [dict(kind="poll", t=0.0, a=("Brandt einweihen", 73), b=("Allein zu Voss", 27), votes="140 Stimmen", winner="a")],
         "sfx": [(0.0, "Whoosh, Karte fährt ein")],
         "lines": [L("max", "[excited] Ihr habt entschieden. A. Brandt einweihen.", "IHR HABT ENTSCHIEDEN. *A.* BRANDT EINWEIHEN.")]},
        {"id": "t10a", "bg": "dark", "hud": {"konto": K0, "rw": 15},
         "hud_events": [("l2#4", {"konto": K1})],
         "char": dict(pose="armsup", face="joy", y=1230, scale=0.55),
         "ov": [dict(kind="math", t="l0#0", at=["l0#0", "l0#2", "l0#5", "l1#1", "l2#1"],
                     rows=[(f"{d0(LIKES)} LIKES × 1 €", "w"), (f"{d0(FOLL_NEW)} FOLLOWER × 5 €", "w"), (f"{d0(SHARES)} SHARES × 2 €", "w"),
                           (f"{d0(VIEWS)} AUFRUFE × 2 €", "w"), (f"= +{d0(B1)} €", "g")]),
                dict(kind="konto_pop", t="l2#4", text=f"+{d0(B1)} €")],
         "sfx": [("l1#1", "Kassen-Klingeln"), ("l2#4", "Kassen-Klingeln")],
         "lines": [
             L("max", f"{num_de(LIKES)} Likes, {num_de(FOLL_NEW)} neue Follower, {num_de(SHARES)} Shares.",
               f"*{d0(LIKES)} LIKES,* *{d0(FOLL_NEW)} NEUE FOLLOWER,* *{d0(SHARES)} SHARES.*"),
             L("max", f"Dazu {num_de(VIEWS)} Aufrufe, zwei Euro das Stück. Das sind {num_de(VIEWS * 2)} Euro.",
               f"DAZU *{d0(VIEWS)} AUFRUFE,* 2 € DAS STÜCK. DAS SIND *{d0(VIEWS * 2)} €.*"),
             L("max", f"[excited] Zusammen {num_de(B1)} Euro. Das Konto: über {num_de(262000)} Euro!",
               f"ZUSAMMEN *{d0(B1)} €.* DAS KONTO: ÜBER *262.000 €!*"),
         ]},
        dict(V, id="t10b", hud={"konto": K1, "rw": 15}, char=dict(D),
             ov=[dict(kind="sticker", t="l0#9", label="TREFFEN", val="23:00", col="r", y=440, snd="alert")],
             sfx=[(0.0, "Leuchtstoffroehre brummt")],
             lines=[
                 L("beamter", "Gut. Voss glaubt, Sie kommen allein. Das tun Sie auch. Ich bin nur nicht weit weg.",
                   "BRANDT: GUT. *VOSS* GLAUBT, SIE KOMMEN *ALLEIN.* DAS TUN SIE AUCH. ICH BIN NUR NICHT WEIT WEG."),
                 L("max", "[nervous] Und wenn er etwas merkt?", "UND WENN ER ETWAS *MERKT?*"),
                 L("beamter", "Ich höre alles über Funk. Gehen Sie hin, hören Sie zu, riskieren Sie nichts.",
                   "BRANDT: ICH HÖRE ALLES ÜBER *FUNK.* GEHEN SIE HIN, HÖREN SIE ZU, RISKIEREN SIE *NICHTS.*"),
                 L("max", "[sighs] Ich bin der Köder. Schon wieder.", "ICH BIN DER *KÖDER.* SCHON WIEDER."),
                 L("beamter", "Der beste, den wir haben.", "BRANDT: DER *BESTE,* DEN WIR HABEN."),
             ]),
        {"id": "t10f", "bg": "dark", "hud": {"konto": K1, "rw": 15}, "char": None,
         "ov": [dict(kind="sticker", t="l0#0", y=440, col="g", label="FUNK", val="BRANDT", snd="pop")],
         "sfx": [(0.0, "Funk-Rauschen"), ("l1#0", "Funk-Rauschen")],
         "lines": [
             dict(L("beamter", "Brandt an Leitstelle. Streife bereithalten, Parkhaus am Markt. Noch nicht eingreifen.",
                    "BRANDT: BRANDT AN *LEITSTELLE.* STREIFE BEREITHALTEN, PARKHAUS AM MARKT. NOCH *NICHT* EINGREIFEN."), fx="radio"),
             L("leitstelle", "Leitstelle an Brandt. Verstanden. Zwei Wagen stehen bereit.",
               "LEITSTELLE: LEITSTELLE AN BRANDT. *VERSTANDEN.* ZWEI WAGEN STEHEN BEREIT."),
             dict(L("beamter", "Auf mein Zeichen.", "BRANDT: AUF MEIN *ZEICHEN.*"), fx="radio"),
         ]},
        {"id": "t10m", "bg": "auto", "hud": {"konto": K1, "rw": 15},
         "char": dict(pose="handshead", face="worry", prop="phone", y=1190, scale=0.6),
         "ov": [dict(kind="sticker", t="l0#0", y=440, col="r", label="PARKHAUS", val="22:55", snd="alert")],
         "sfx": [(0.0, "Spannungs-Puls")],
         "lines": [
             L("max", "[whispers] Zweiundzwanzig Uhr fünfundfünfzig. Ich bin allein im Parkhaus. Zumindest sieht es so aus.",
               "*22:55.* ICH BIN *ALLEIN* IM PARKHAUS. ZUMINDEST SIEHT ES SO AUS."),
             L("max", "[nervous] Mein Herz hämmert lauter als jeder Motor hier.", "MEIN HERZ HÄMMERT LAUTER ALS JEDER *MOTOR* HIER."),
         ]},
        {"id": "t10v", "bg": "auto", "hud": {"konto": K1, "rw": 15},
         "char": dict(pose="handshead", face="shock", prop="phone", y=1190, scale=0.6),
         "ov": [dict(kind="sticker", t="l0#0", until="l0#7", y=440, col="r", label="PARKHAUS", val="23:00", snd="alert"),
                dict(kind="chat", t="l0#7", at=["l0#7", "l2"], title="VOSS IST DA",
                     msgs=[("them", "Voss: Gut, dass du allein bist."), ("them", "Voss: Wir warten noch auf jemanden.")])],
         "sfx": [(0.0, "Spannungs-Puls"), ("l0#7", "Orchester-Hit"), ("l0#7", "Messenger"), ("l2", "Messenger")],
         "lines": [
             L("max", "[whispers] Dreiundzwanzig Uhr. Brandt hört mit. Und da kommt Voss.",
               "*23 UHR.* BRANDT HÖRT MIT. UND DA KOMMT *VOSS.*"),
             L("max", "[nervous] Er lächelt. Das gefällt mir nicht.", "ER LÄCHELT. DAS GEFÄLLT MIR *NICHT.*"),
             L("max", "[whispers] Er wartet auf jemanden. Auf wen?", "ER WARTET AUF JEMANDEN. AUF *WEN?*"),
         ]},
        {"id": "t10x", "bg": "auto", "hud": {"konto": K1, "rw": 15},
         "char": dict(pose="idle", face="shock", y=1190, scale=0.6),
         "ov": [dict(kind="sticker", t="l0#0", until="l2", y=440, col="r", label="HARRY PRIME", val="IST DA", snd="alert"),
                dict(kind="chat", t="l2", at=["l2"], title="VOSS", msgs=[("them", "Voss: Der Junge hat den Köder geschluckt.")])],
         "sfx": [(0.0, "Orchester-Hit"), ("l2", "Messenger")],
         "lines": [
             L("harry", "[calm] Voss. Pünktlich wie immer.", "HARRY PRIME: *VOSS.* PÜNKTLICH WIE IMMER."),
             L("max", "[whispers] Harry? Harry kennt Voss?", "*HARRY?* HARRY KENNT *VOSS?*"),
             L("harry", "[smug] Zwei Bitcoin, Max. Der Köder. Und du hast gebissen.", "HARRY PRIME: ZWEI *BITCOIN,* MAX. DER *KÖDER.* UND DU HAST GEBISSEN."),
             L("harry", "[smug] Die Wallet war Voss' Falle. Wir brauchten einen, der alles ausbadet. Dich.",
               "HARRY PRIME: DIE *WALLET* WAR *VOSS'* FALLE. WIR BRAUCHTEN EINEN, DER ALLES AUSBADET. *DICH.*"),
             L("max", "[whispers] Sie haben mich benutzt. Alle beide.", "SIE HABEN MICH *BENUTZT.* ALLE BEIDE."),
         ]},
        {"id": "t10w", "bg": "auto", "hud": {"konto": K1, "rw": 15},
         "char": dict(pose="handshead", face="scream", prop="phone", y=1190, scale=0.6),
         "ov": [dict(kind="sticker", t="l0#4", y=440, col="r", label="TWIST", val="ZUSAMMEN", snd="alert")],
         "sfx": [(0.0, "Spannungs-Puls"), ("l1#0", "Funk-Rauschen"), ("l2#0", "Funk-Rauschen")],
         "lines": [
             L("max", "[whispers] Harry und Voss. Die ganze Zeit. Der Bitcoin war nur der Köder.",
               "*HARRY* UND *VOSS.* DIE GANZE ZEIT. DER BITCOIN WAR NUR DER *KÖDER.*"),
             dict(L("beamter", "Brandt an Leitstelle. Harry Prime ist hier, zusammen mit Voss. Streife ins Parkhaus. Jetzt!",
                    "BRANDT: BRANDT AN LEITSTELLE. *HARRY PRIME* IST HIER, ZUSAMMEN MIT *VOSS.* *STREIFE* INS PARKHAUS. *JETZT!*"), fx="radio"),
             L("leitstelle", "Verstanden. Zwei Wagen rücken aus.", "LEITSTELLE: *VERSTANDEN.* ZWEI WAGEN RÜCKEN AUS."),
         ]},
        {"id": "t10s", "bg": "auto", "hud": {"konto": K1, "rw": 15},
         "char": dict(pose="handshead", face="shock", y=1190, scale=0.6),
         "ov": [dict(kind="sticker", t="l0#0", y=440, col="r", label="POLIZEI", val="SIRENEN", snd="alert")],
         "sfx": [(0.0, "Sirenen")],
         "lines": [
             L("harry", "[sharp] Sirenen! Voss, wer hat die gerufen?", "HARRY PRIME: *SIRENEN!* VOSS, WER HAT DIE GERUFEN?"),
             L("max", "[nervous] Brandt hat die Polizei gerufen. Und jetzt?", "*BRANDT* HAT DIE *POLIZEI* GERUFEN. UND JETZT?"),
             L("max", "[whispers] Weglaufen? Oder Harry zur Rede stellen? Ich muss mich entscheiden.",
               "*WEGLAUFEN?* ODER *HARRY* ZUR REDE STELLEN? ICH MUSS MICH ENTSCHEIDEN."),
             dict(L("beamter", "Brandt an alle Einheiten. Zugriff, sobald ich es sage.", "BRANDT: BRANDT AN ALLE EINHEITEN. *ZUGRIFF,* SOBALD ICH ES SAGE."), fx="radio"),
         ]},
        {"id": "t10e", "bg": "dark", "hud": {"konto": K1, "rw": 15}, "hold": 0.6, "char": None, "ov": [ch_end],
         "sfx": [(0.0, "Game-Show-Fanfare, kurz")],
         "lines": [
             L("max", "[excited] Folge zehn: das große Finale mit der Polizei! A: Ich laufe weg. B: Ich stelle Harry zur Rede.",
               "FOLGE *10:* DAS GROSSE *FINALE* MIT DER POLIZEI! *A:* ICH LAUFE WEG. *B:* ICH STELLE HARRY ZUR REDE."),
             L("max", "Schreib A oder B. Ein Like ein Euro, ein Follower fünf, ein Share zwei, ein Aufruf zwei. Also los, Daumen hoch, teilen und folgen!",
               "SCHREIB *A* ODER *B.* *1 LIKE = 1 €,* *1 FOLLOWER = 5 €,* *1 SHARE = 2 €,* *1 AUFRUF = 2 €.* ALSO LOS, DAUMEN HOCH, TEILEN UND FOLGEN!"),
         ]},
    ]
    return {
        "tag": 9, "title": "Die Falle im Parkhaus", "variant": variant, "gap": 0.10, "lead": 0.15,
        "hud0": {"konto": K0, "rw": 15}, "shots": shots,
        "caption": "Tag 9: Ihr habt entschieden, Max weiht Brandt ein. Im Parkhaus wartet Voss, doch dann taucht Harry auf: Die beiden stecken zusammen. Und Brandt hat die Streife gerufen. 👇 A oder B",
        "tags": "#storytime #comic #deutsch #duentscheidest #millionär #obdachlos #polizei #plottwist #fyp",
        "pinned": "A = Weglaufen  |  B = Harry zur Rede stellen — schreib A oder B!  |  1 Like = 1 €, 1 Follower = 5 €, 1 Share = 2 €, 1 Aufruf = 2 €",
    }


def tag10(variant="A"):
    """Tag 10 (Finale): Abstimmung Tag 9 (B, 76 %), Cold Open Parkhaus mit Sirenen, Rueckblick (rt-Clips Tag 9), Abrechnung (nur Tag-9-Video),
    Max stellt Harry zur Rede, Zugriff der Polizei, Festnahme Harry + Voss, Beweise, Belohnung +50.000, Abspann + A/B fuer Folge 11."""
    from numwords import num_de
    d0 = lambda v: f"{v:,}".replace(",", ".")
    LIKES, FOLL_NEW, SHARES, VIEWS = 378, 1467, 70, 6238
    B1 = LIKES + FOLL_NEW * 5 + SHARES * 2 + VIEWS * 2   # 20.329
    K0 = 262444.47                                       # Endstand Tag 9
    K1 = round(K0 + B1, 2)                               # 282.773,47
    BEL = 50000
    K2 = round(K1 + BEL, 2)                              # 332.773,47
    assert B1 == 20329 and K1 == 282773.47 and K2 == 332773.47
    D = dict(pose="idle", face="worry", y=1190, scale=0.6)
    V = {"bg": "verhoer", "fg": "verhoer"}
    RT9 = (9, "A", "tag-09/audio/timing-A.json")
    ch_end = dict(kind="choice", t=0.0, q="WAS MACHT MAX?", qw=17, next=11, share=True, footer="short",
                  a=("Neue Wohnung kaufen", ["FÜR MAMA UND MAX", "SICHER UND ZUHAUSE"]),
                  b=("Geld in Krypto", ["SPIELGELD, COMIC", "RISKANT"]))
    shots = [
        {"id": "t11h", "bg": "auto", "hud": {"konto": K0, "rw": 15},
         "char": dict(pose="handshead", face="shock", y=1230, scale=0.55),
         "ov": [dict(kind="sticker", t="l0#0", y=440, col="r", label="PARKHAUS", val="SIRENEN", snd="alert")],
         "sfx": [(0.0, "Sirenen"), (0.3, "Spannungs-Puls")],
         "lines": [
             L("max", "[whispers] Sirenen. Harry links, Voss rechts, und ich mittendrin.", "*SIRENEN.* *HARRY* LINKS, *VOSS* RECHTS, UND ICH MITTENDRIN."),
             L("harry", "[sharp] Rühr dich nicht, Junge.", "HARRY PRIME: RÜHR DICH *NICHT,* JUNGE."),
         ]},
        {"id": "t11r", "bg": "dark", "hud": {"konto": K0, "rw": 15}, "char": None, "hold": 0.3,
         "clips": [dict(rt=RT9, ss=70.5, dur=2.8), dict(rt=RT9, ss=82.0, dur=2.8), dict(rt=RT9, ss=107.0, dur=2.8)],
         "sfx": [(0.0, "Whoosh, Karte fährt ein")],
         "lines": [L("max", "[fast] Bisher: Harry und Voss stecken zusammen. Der Bitcoin war nur der Köder. Und ihr habt entschieden: Ich stelle Harry zur Rede.",
                     "BISHER: *HARRY* UND *VOSS* STECKEN ZUSAMMEN. DER *BITCOIN* WAR NUR DER *KÖDER.* UND IHR HABT ENTSCHIEDEN: ICH STELLE *HARRY* ZUR REDE.")]},
        {"id": "t11p", "bg": "dark", "hud": {"konto": K0, "rw": 15}, "hold": 1.1,
         "char": dict(pose="armsup", face="joy", y=1230, scale=0.55),
         "ov": [dict(kind="poll", t=0.0, a=("Weglaufen", 24), b=("Harry zur Rede", 76), votes="368 Stimmen", winner="b")],
         "sfx": [(0.0, "Whoosh, Karte fährt ein")],
         "lines": [L("max", "[excited] Ihr habt entschieden. B. Harry zur Rede stellen.", "IHR HABT ENTSCHIEDEN. *B.* HARRY ZUR REDE STELLEN.")]},
        {"id": "t11a", "bg": "dark", "hud": {"konto": K0, "rw": 15},
         "hud_events": [("l2#4", {"konto": K1})],
         "char": dict(pose="armsup", face="joy", y=1230, scale=0.55),
         "ov": [dict(kind="math", t="l0#0", at=["l0#0", "l0#2", "l0#5", "l1#1", "l2#1"],
                     rows=[(f"{d0(LIKES)} LIKES × 1 €", "w"), (f"{d0(FOLL_NEW)} FOLLOWER × 5 €", "w"), (f"{d0(SHARES)} SHARES × 2 €", "w"),
                           (f"{d0(VIEWS)} AUFRUFE × 2 €", "w"), (f"= +{d0(B1)} €", "g")]),
                dict(kind="konto_pop", t="l2#4", text=f"+{d0(B1)} €")],
         "sfx": [("l1#1", "Kassen-Klingeln"), ("l2#4", "Kassen-Klingeln")],
         "lines": [
             L("max", f"{num_de(LIKES)} Likes, {num_de(FOLL_NEW)} neue Follower, {num_de(SHARES)} Shares.",
               f"*{d0(LIKES)} LIKES,* *{d0(FOLL_NEW)} NEUE FOLLOWER,* *{d0(SHARES)} SHARES.*"),
             L("max", f"Dazu {num_de(VIEWS)} Aufrufe, zwei Euro das Stück. Das sind {num_de(VIEWS * 2)} Euro.",
               f"DAZU *{d0(VIEWS)} AUFRUFE,* 2 € DAS STÜCK. DAS SIND *{d0(VIEWS * 2)} €.*"),
             L("max", f"[excited] Zusammen {num_de(B1)} Euro. Das Konto: über {num_de(282000)} Euro!",
               f"ZUSAMMEN *{d0(B1)} €.* DAS KONTO: ÜBER *282.000 €!*"),
         ]},
        {"id": "t11c", "bg": "auto", "hud": {"konto": K1, "rw": 15},
         "char": dict(pose="idle", face="shock", y=1190, scale=0.6),
         "ov": [dict(kind="sticker", t="l0#0", y=440, col="r", label="ZUR REDE", val="HARRY", snd="alert")],
         "sfx": [(0.0, "Spannungs-Puls"), ("l3", "Orchester-Hit")],
         "lines": [
             L("max", "[sharp] Harry! Ich weiß alles. Der Bitcoin war ein Köder, die Wallet eine Falle.", "*HARRY!* ICH WEISS ALLES. DER *BITCOIN* WAR EIN *KÖDER,* DIE *WALLET* EINE *FALLE.*"),
             L("harry", "[calm] Klug, Max. Aber das nützt dir nichts mehr.", "HARRY PRIME: KLUG, MAX. ABER DAS NÜTZT DIR *NICHTS* MEHR."),
             L("max", "[angry] Warum ich? Warum musste ausgerechnet ich dafür herhalten?", "WARUM *ICH?* WARUM MUSSTE AUSGERECHNET ICH DAFÜR HERHALTEN?"),
             L("harry", "[smug] Weil du nichts hattest. Wer nichts hat, fragt nichts. Voss hat den Plan gemacht, ich habe dich nur hineingeführt.",
               "HARRY PRIME: WEIL DU *NICHTS* HATTEST. WER NICHTS HAT, FRAGT NICHTS. *VOSS* HAT DEN PLAN GEMACHT, ICH HABE DICH NUR HINEINGEFÜHRT."),
             L("harry", "[cold] Sentimental. Das war schon immer dein Problem.", "HARRY PRIME: *SENTIMENTAL.* DAS WAR SCHON IMMER DEIN PROBLEM."),
             L("max", "[sharp] Ich hatte drei Euro. Aber ich hatte Freunde, die zusehen.", "ICH HATTE *DREI EURO.* ABER ICH HATTE *FREUNDE,* DIE ZUSEHEN."),
         ]},
        {"id": "t11v", "bg": "auto", "hud": {"konto": K1, "rw": 15},
         "char": dict(pose="handshead", face="shock", prop="phone", y=1190, scale=0.6),
         "ov": [dict(kind="sticker", t="l0#0", until="l0#2", y=440, col="r", label="VOSS", val="FLIEHT", snd="alert"),
                dict(kind="chat", t="l0#2", at=["l0#2", "l1#0"], title="VOSS",
                     msgs=[("them", "Voss: Harry, lass uns verschwinden!"), ("them", "Voss: Der Hinterausgang ist frei.")])],
         "sfx": [(0.0, "Sirenen"), ("l0#2", "Messenger"), ("l1#0", "Messenger")],
         "lines": [
             L("harry", "[cold] Voss, wir gehen. Sofort.", "HARRY PRIME: *VOSS,* WIR GEHEN. *SOFORT.*"),
             L("max", "[nervous] Da laufen sie! Hinten raus, durch den Notausgang!", "DA LAUFEN SIE! HINTEN RAUS, DURCH DEN *NOTAUSGANG!*"),
             dict(L("beamter", "Brandt an alle Einheiten. Zugriff! Jetzt!", "BRANDT: BRANDT AN ALLE EINHEITEN. *ZUGRIFF!* *JETZT!*"), fx="radio"),
             L("leitstelle", "Alle Ausgänge sind gesperrt. Einheiten rücken ein.", "LEITSTELLE: ALLE *AUSGÄNGE* SIND GESPERRT. EINHEITEN RÜCKEN EIN."),
         ]},
        {"id": "t11z", "bg": "garage", "hud": {"konto": K1, "rw": 15}, "hold": 0.9, "cap_y": 1170,
         # Festnahme sichtbar: Beat 1 Zugriff, Beat 2 Haende hoch, Beat 3 Handschellen (Nahaufnahme + KLICK), Beat 4 Abfuehren; Max klein unten links
         "char": dict(pose="handshead", face="scream", x=215, y=1340, scale=0.42),
         "char_at": [("l3", dict(face="shock")), ("l4", dict(pose="idle", face="joy"))],
         "ov": [dict(kind="arrest", t=0.0, at=["l1", "l3", "l3#2", "l3#6", "l4"]),
                dict(kind="sticker", t="l0#0", until="l0#4", y=440, col="g", label="ZUGRIFF", val="POLIZEI", snd="alert")],
         "sfx": [(0.0, "Zugriff"), ("l1", "Orchester-Hit"), ("l3#6", "Festnahme")],
         "lines": [
             L("beamter", "Polizei! Hände hoch, Harry Prime! Sie auch, Voss!", "BRANDT: *POLIZEI!* HÄNDE HOCH, *HARRY PRIME!* SIE AUCH, *VOSS!*"),
             L("harry", "[sharp] Das war nicht geplant.", "HARRY PRIME: DAS WAR *NICHT* GEPLANT."),
             L("harry", "[sharp] Max, das wirst du bereuen!", "HARRY PRIME: MAX, DAS WIRST DU *BEREUEN!*"),
             L("beamter", "Harry Prime, Voss. Sie sind vorläufig festgenommen.", "BRANDT: HARRY PRIME, VOSS. SIE SIND *FESTGENOMMEN.*"),
             L("max", "[whispers] Sie haben sie. Beide.", "SIE HABEN SIE. *BEIDE.*"),
         ]},
        dict(V, id="t11b", hud={"konto": K1, "rw": 15}, char=dict(D, face="joy", pose="armsup"),
             ov=[dict(kind="chat", t="l0#4", at=["l0#4", "l1#0"], title="BEWEIS",
                      msgs=[("them", "Voss: Der Junge schluckt alles."), ("them", "Voss: Harry, die Wallet ist bereit.")])],
             sfx=[(0.0, "Leuchtstoffroehre brummt"), ("l0#4", "Messenger"), ("l1#0", "Messenger")],
             lines=[
                 L("max", "[nervous] Herr Brandt, hier ist der ganze Chat mit Voss. Jede Nachricht.", "HERR *BRANDT,* HIER IST DER GANZE *CHAT* MIT *VOSS.* JEDE NACHRICHT."),
                 L("beamter", "Das hält vor Gericht. Gute Arbeit, Max.", "BRANDT: DAS HÄLT VOR *GERICHT.* GUTE ARBEIT, MAX."),
             ]),
        dict(V, id="t11d", hud={"konto": K1, "rw": 15}, char=dict(D, face="joy", pose="armsup"),
             hud_events=[("l1#6", {"konto": K2}), ("l3#0", {"rw": 5})],
             ov=[dict(kind="math", t="l0#4", at=["l0#4", "l0#6", "l1#0"],
                      rows=[(f"KONTO {d0(int(K1))} €", "w"), (f"BELOHNUNG + {d0(BEL)} €", "w"), (f"= {d0(int(K2))} €", "g")]),
                 dict(kind="konto_pop", t="l1#6", text=f"+{d0(BEL)} €"),
                 dict(kind="sticker", t="l3#0", y=880, col="g", label="RAUSWURF", val="5 %", snd="kaching")],
             sfx=[("l1#6", "Kassen-Klingeln"), ("l2", "Jingle, triumphal")],
             lines=[
                 L("beamter", "Ohne Sie hätten wir die beiden nie gefasst. Dafür gibt es eine Belohnung.", "BRANDT: OHNE SIE HÄTTEN WIR DIE BEIDEN NIE GEFASST. DAFÜR GIBT ES EINE *BELOHNUNG.*"),
                 L("max", f"[excited] Fünfzigtausend Euro?! Das Konto: über {num_de(332000)} Euro!", f"*50.000 €?!* DAS KONTO: ÜBER *332.000 €!*"),
                 L("max", "Und Mama? Das Rauswurf-Risiko ist nur noch fünf Prozent.", "UND MAMA? DAS *RAUSWURF-RISIKO* IST NUR NOCH *5 %.*"),
                 L("max", "[laughs] Fast sicher. Fast.", "FAST SICHER. *FAST.*"),
             ]),
        {"id": "t11n", "bg": "auto", "hud": {"konto": K2, "rw": 5},
         "char": dict(pose="armsup", face="joy", y=1190, scale=0.6),
         "ov": [dict(kind="sticker", t="l1#0", y=440, col="g", label="KONTO", val="332.773 €", snd="kaching")],
         "sfx": [("l1#0", "Kassen-Klingeln")],
         "lines": [
             L("beamter", "Das Geld gehört Ihnen, Max. Überlegen Sie gut, was Sie damit tun.", "BRANDT: DAS GELD GEHÖRT IHNEN, MAX. ÜBERLEGEN SIE GUT, WAS SIE DAMIT TUN."),
             L("max", "[sighs] Mama und ich wohnen zur Miete, und der Zettel hängt noch am Kühlschrank.", "*MAMA* UND ICH WOHNEN ZUR *MIETE,* UND DER *ZETTEL* HÄNGT NOCH AM KÜHLSCHRANK."),
             L("max", "[excited] Vielleicht kaufe ich uns eine Wohnung. Oder ich werfe alles in Krypto. Alles nur Spielgeld, versteht sich.", "VIELLEICHT KAUFE ICH UNS EINE *WOHNUNG.* ODER ICH WERFE ALLES IN *KRYPTO.* ALLES NUR *SPIELGELD,* VERSTEHT SICH."),
         ]},
        {"id": "t11e", "bg": "dark", "hud": {"konto": K2, "rw": 5}, "hold": 0.6, "char": None, "ov": [ch_end],
         "sfx": [(0.0, "Game-Show-Fanfare, kurz")],
         "lines": [
             L("max", "[excited] Folge elf: ein neuer Abschnitt! A: Ich investiere das Geld. B: Ich verfolge die neue Spur.",
               "FOLGE *11:* EIN NEUER *ABSCHNITT!* *A:* ICH INVESTIERE DAS GELD. *B:* ICH VERFOLGE DIE NEUE SPUR."),
             L("max", "Schreib A oder B. Ein Like ein Euro, ein Follower fünf, ein Share zwei, ein Aufruf zwei. Also los, Daumen hoch, teilen und folgen!",
               "SCHREIB *A* ODER *B.* *1 LIKE = 1 €,* *1 FOLLOWER = 5 €,* *1 SHARE = 2 €,* *1 AUFRUF = 2 €.* ALSO LOS, DAUMEN HOCH, TEILEN UND FOLGEN!"),
         ]},
    ]
    return {
        "tag": 10, "title": "Das Finale", "variant": variant, "gap": 0.10, "lead": 0.15,
        "hud0": {"konto": K0, "rw": 15}, "shots": shots,
        "caption": "Tag 10: Ihr habt entschieden, Max stellt Harry zur Rede. Dann greift die Polizei zu: Harry und Voss sind festgenommen, Max bekommt eine Belohnung. Und jetzt: Neue Wohnung für Mama und Max oder alles in Krypto (Spielgeld, Comic)? 👇 A oder B",
        "tags": "#storytime #comic #deutsch #duentscheidest #millionär #obdachlos #polizei #finale #fyp",
        "pinned": "A = Neue Wohnung für Mama und Max  |  B = Geld in Krypto (Spielgeld, Comic) — schreib A oder B!  |  1 Like = 1 €, 1 Follower = 5 €, 1 Share = 2 €, 1 Aufruf = 2 €",
    }


def tag11(variant="A"):
    """Tag 11 (neuer Abschnitt: Neues Zuhause und neue Nachbarn): Abstimmung Tag 10 = A (ohne Prozentzahl), Cold Open vor der Wohnungstuer,
    Rueckblick (rt-Clips Tag 10), Abrechnung (nur Tag-10-Video), Wohnungskauf 140.000, Einzug, Stinger Brandt als Nachbar, Endkarte Folge 12."""
    from numwords import num_de
    d0 = lambda v: f"{v:,}".replace(",", ".")
    LIKES, FOLL_NEW, SHARES, VIEWS = 185, 455, 66, 2996
    B1 = LIKES + FOLL_NEW * 5 + SHARES * 2 + VIEWS * 2   # 8.584
    K0 = 332773.47
    K1 = round(K0 + B1, 2)                               # 341.357,47
    PREIS = 140000
    K2 = round(K1 - PREIS, 2)                            # 201.357,47
    assert B1 == 8584 and K1 == 341357.47 and K2 == 201357.47
    RT10 = (10, "A", "tag-10/audio/timing-A.json")
    ch_end = dict(kind="choice", t=0.0, q="WAS MACHT MAX?", qw=17, next=12, share=True, footer="short",
                  a=("Nachbarn einladen", ["EINWEIHUNGSFEST", "NEUE FREUNDE?"]),
                  b=("Erst renovieren", ["MÖBEL KAUFEN", "ERST MAL RUHE"]))
    shots = [
        {"id": "t12h", "bg": "treppenhaus", "hud": {"konto": K0, "rw": 5},
         "char": dict(pose="hold", face="joy", y=1230, scale=0.55),
         "ov": [dict(kind="key", t=0.2, x=860, y=560),
                dict(kind="sticker", t="l0#0", y=440, col="y", label="NEUE TÜR", val="HAUS", snd="alert")],
         "sfx": [(0.0, "Schlüsselbund klimpert"), ("l1", "Schloss klickt")],
         "lines": [
             L("max", "[whispers] Mama, nicht gucken. Ich schließe auf.", "MAMA, NICHT GUCKEN. ICH *SCHLIESSE* AUF."),
             L("mama", "[warm] Mach schon, Junge. Mir wird kalt.", "MAMA: MACH SCHON, JUNGE. MIR WIRD *KALT.*"),
         ]},
        {"id": "t12r", "bg": "dark", "hud": {"konto": K0, "rw": 5}, "char": None, "hold": 0.3,
         "clips": [dict(rt=RT10, ss=68.0, dur=2.6), dict(rt=RT10, ss=80.0, dur=2.6), dict(rt=RT10, ss=92.0, dur=2.6)],
         "sfx": [(0.0, "Whoosh, Karte fährt ein")],
         "lines": [L("max", "[fast] Bisher: Harry und Voss sind festgenommen, und ich habe fünfzigtausend Euro Belohnung. Ihr habt entschieden: Wir kaufen eine Wohnung.",
                     "BISHER: *HARRY* UND *VOSS* SIND FESTGENOMMEN, UND ICH HABE *50.000 €* BELOHNUNG. IHR HABT ENTSCHIEDEN: WIR KAUFEN EINE *WOHNUNG.*")]},
        {"id": "t12a", "bg": "dark", "hud": {"konto": K0, "rw": 5},
         "hud_events": [("l3#4", {"konto": K1})],
         "char": dict(pose="armsup", face="joy", y=1230, scale=0.55),
         "ov": [dict(kind="sticker", t=0.0, until="l1#0", y=440, col="g", label="OPTION", val="A GEWINNT", snd="kaching"),
                dict(kind="math", t="l1#0", at=["l1#0", "l1#2", "l2#0", "l2#2", "l3#0"],
                     rows=[(f"{d0(LIKES)} LIKES × 1 €", "w"), (f"{d0(FOLL_NEW)} FOLLOWER × 5 €", "w"), (f"{d0(SHARES)} SHARES × 2 €", "w"),
                           (f"{d0(VIEWS)} AUFRUFE × 2 €", "w"), (f"= +{d0(B1)} €", "g")]),
                dict(kind="konto_pop", t="l3#4", text=f"+{d0(B1)} €")],
         "sfx": [("l1#0", "Kassen-Klingeln"), ("l3#4", "Kassen-Klingeln")],
         "lines": [
             L("max", "[excited] A hat gewonnen!", "*A* HAT GEWONNEN!"),
             L("max", f"{num_de(LIKES)} Likes, {num_de(FOLL_NEW)} neue Follower, {num_de(SHARES)} Shares.",
               f"*{d0(LIKES)} LIKES,* *{d0(FOLL_NEW)} NEUE FOLLOWER,* *{d0(SHARES)} SHARES.*"),
             L("max", f"Dazu {num_de(VIEWS)} Aufrufe, zwei Euro das Stück.", f"DAZU *{d0(VIEWS)} AUFRUFE,* 2 € DAS STÜCK."),
             L("max", f"[excited] Zusammen {num_de(B1)} Euro. Das Konto: über {num_de(341000)} Euro!",
               f"ZUSAMMEN *{d0(B1)} €.* DAS KONTO: ÜBER *341.000 €!*"),
         ]},
        {"id": "t12k", "bg": "treppenhaus", "hud": {"konto": K1, "rw": 5},
         "hud_events": [("l0#4", {"konto": K2}), ("l2#0", {"rw": 0})],
         "char": dict(pose="armsup", face="joy", y=1230, scale=0.55),
         "ov": [dict(kind="math", t="l0#0", at=["l0#0", "l0#4", "l0#6"],
                     rows=[(f"KONTO {d0(int(K1))} €", "w"), (f"WOHNUNG − {d0(PREIS)} €", "r"), (f"= {d0(int(K2))} €", "g")]),
                dict(kind="konto_pop", t="l0#4", text=f"−{d0(PREIS)} €"),
                dict(kind="sticker", t="l2#0", y=880, col="g", label="RAUSWURF", val="0 %", snd="kaching")],
         "sfx": [("l0#4", "Kassen-Klingeln"), ("l2#0", "Jingle, triumphal")],
         "lines": [
             L("max", f"Also kaufe ich sie: {num_de(PREIS)} Euro, Spielgeld. Das Konto: noch über {num_de(201000)} Euro.",
               f"ALSO KAUFE ICH SIE: *{d0(PREIS)} €,* SPIELGELD. DAS KONTO: NOCH ÜBER *201.000 €.*"),
             L("mama", "[softly] Ein eigenes Zuhause. Danke, mein Junge.", "MAMA: EIN EIGENES *ZUHAUSE.* DANKE, MEIN JUNGE."),
             L("max", "[laughs] Rauswurf-Risiko: null Prozent!", "*RAUSWURF-RISIKO:* NULL PROZENT!"),
         ]},
        {"id": "t12e", "bg": "wohnung", "hud": {"konto": K2, "rw": 0},
         "char": dict(pose="shrug", face="smug", y=1230, scale=0.55),
         "ov": [dict(kind="note", t="l1#0", until="l2#0", text=["RUHEZEIT", "AB 22 UHR!", "– Nachbar"])],
         "sfx": [(0.0, "Umzugskartons knarren"), ("l1#0", "Messenger")],
         "lines": [
             L("max", "[sighs] Erster Abend. Zwei Matratzen und ein Karton als Tisch.", "ERSTER ABEND. ZWEI *MATRATZEN* UND EIN *KARTON* ALS TISCH."),
             L("max", "Und an der Tür hängt schon ein Zettel von den Nachbarn.", "UND AN DER TÜR HÄNGT SCHON EIN *ZETTEL* VON DEN *NACHBARN.*"),
             L("mama", "[warm] Egal. Hauptsache, es ist unseres.", "MAMA: EGAL. HAUPTSACHE, ES IST *UNSERES.*"),
         ]},
        {"id": "t12s", "bg": "treppenhaus", "hud": {"konto": K2, "rw": 0},
         "char": dict(pose="idle", face="shock", y=1230, x=300, scale=0.55),
         "ov": [dict(kind="figure", t="l1#0", who="brandt", arms="fold", face="smile", x=830, feet=1380, scale=0.95, flip=True),
                dict(kind="sticker", t="l2#0", y=440, col="r", label="NEUER NACHBAR", val="BRANDT", snd="alert")],
         "sfx": [(0.0, "Türklingel"), ("l2#0", "Orchester-Hit")],
         "lines": [
             L("max", "[whispers] Da hat jemand geklingelt.", "DA HAT JEMAND *GEKLINGELT.*"),
             L("beamter", "Guten Abend, Max. Ich bin Brandt. Ihr neuer Nachbar, gegenüber.", "BRANDT: GUTEN ABEND, MAX. ICH BIN *BRANDT.* IHR NEUER *NACHBAR,* GEGENÜBER."),
             L("max", "[shouting] Sie?!", "*SIE?!*"),
         ]},
        {"id": "t12f", "bg": "dark", "hud": {"konto": K2, "rw": 0}, "hold": 0.6, "char": None, "ov": [ch_end],
         "sfx": [(0.0, "Game-Show-Fanfare, kurz")],
         "lines": [
             L("max", "[excited] Folge zwölf! A: Nachbarn zum Einweihungsfest einladen. B: Erst renovieren und Möbel kaufen.",
               "FOLGE *12!* *A:* NACHBARN ZUM *EINWEIHUNGSFEST* EINLADEN. *B:* ERST *RENOVIEREN* UND MÖBEL KAUFEN."),
             L("max", "Schreib A oder B. Ein Like ein Euro, ein Follower fünf, ein Share zwei, ein Aufruf zwei. Also los, Daumen hoch, teilen und folgen!",
               "SCHREIB *A* ODER *B.* *1 LIKE = 1 €,* *1 FOLLOWER = 5 €,* *1 SHARE = 2 €,* *1 AUFRUF = 2 €.* ALSO LOS, DAUMEN HOCH, TEILEN UND FOLGEN!"),
         ]},
    ]
    return {
        "tag": 11, "title": "Neues Zuhause", "variant": variant, "gap": 0.10, "lead": 0.15,
        "hud0": {"konto": K0, "rw": 5}, "shots": shots,
        "caption": "Tag 11: Ihr habt entschieden, Max und Mama kaufen eine Wohnung (Spielgeld, Comic). Der erste Abend im neuen Zuhause, und wer steht plötzlich im Treppenhaus? Einweihungsfest mit den Nachbarn oder erst renovieren? 👇 A oder B",
        "tags": "#storytime #comic #deutsch #duentscheidest #millionär #obdachlos #neuezuhause #nachbarn #fyp",
        "pinned": "A = Nachbarn zum Einweihungsfest einladen  |  B = Erst renovieren und Möbel kaufen — schreib A oder B!  |  1 Like = 1 €, 1 Follower = 5 €, 1 Share = 2 €, 1 Aufruf = 2 €",
    }


def tag12(variant="A"):
    """Tag 12: Abstimmung Tag 11 = B (renovieren und Moebel kaufen, ohne Stimmenzahl), Cold Open in der leeren Wohnung, Rueckblick (rt-Clips Tag 11),
    Abrechnung (nur Tag-11-Video), Moebelhaus mit Mama, Kontokarte, Einrichtung am Abend + Nachbarn-Zettel, Brandt-Stinger, Endkarte Folge 13."""
    from numwords import num_de
    d0 = lambda v: f"{v:,}".replace(",", ".")
    LIKES, FOLL_NEW, SHARES, VIEWS = 80, 4, 35, 792
    B1 = LIKES + FOLL_NEW * 5 + SHARES * 2 + VIEWS * 2   # 1.754
    K0 = 201357.47
    K1 = round(K0 + B1, 2)                               # 203.111,47
    SOFA, BETT, KUECHE, SCHRANK, LAMPEN = 4800, 3200, 12500, 2400, 1600
    PREIS = SOFA + BETT + KUECHE + SCHRANK + LAMPEN      # 24.500
    K2 = round(K1 - PREIS, 2)                            # 178.611,47
    assert B1 == 1754 and K1 == 203111.47 and PREIS == 24500 and K2 == 178611.47
    RT11 = (11, "A", "tag-11/audio/timing-A.json")
    ch_end = dict(kind="choice", t=0.0, q="WAS MACHT MAX?", qw=17, next=13, share=True, footer="short",
                  a=("Einweihungsfest", ["PARTY IM", "NEUEN HEIM"]),
                  b=("Brandt ausfragen", ["NACHBAR-CHECK", "WAS WILL ER?"]))
    shots = [
        {"id": "t13h", "bg": "wohnung", "hud": {"konto": K0, "rw": 0},
         "char": dict(pose="shrug", face="smug", y=1230, scale=0.55),
         "ov": [dict(kind="sticker", t="l0#0", y=440, col="y", label="TAG 12", val="MÖBEL", snd="alert")],
         "sfx": [(0.0, "Umzugskartons knarren")],
         "lines": [
             L("max", "[sighs] Zwei Matratzen und ein Karton. So wohnt kein Millionär.", "ZWEI *MATRATZEN* UND EIN *KARTON.* SO WOHNT KEIN *MILLIONÄR.*"),
             L("mama", "[warm] Dann kaufen wir Möbel, Junge. Aber mit Verstand.", "MAMA: DANN KAUFEN WIR *MÖBEL,* JUNGE. ABER MIT *VERSTAND.*"),
         ]},
        {"id": "t13r", "bg": "dark", "hud": {"konto": K0, "rw": 0}, "char": None, "hold": 0.3,
         "clips": [dict(rt=RT11, ss=26.0, dur=2.6), dict(rt=RT11, ss=36.0, dur=2.6), dict(rt=RT11, ss=47.0, dur=2.6)],
         "sfx": [(0.0, "Whoosh, Karte fährt ein")],
         "lines": [L("max", "[fast] Bisher: Wir haben eine Wohnung gekauft, und Brandt wohnt gegenüber. Ihr habt entschieden: Erst renovieren und Möbel kaufen.",
                     "BISHER: WIR HABEN EINE *WOHNUNG* GEKAUFT, UND *BRANDT* WOHNT GEGENÜBER. IHR HABT ENTSCHIEDEN: ERST *RENOVIEREN* UND *MÖBEL* KAUFEN.")]},
        {"id": "t13a", "bg": "dark", "hud": {"konto": K0, "rw": 0},
         "hud_events": [("l3#4", {"konto": K1})],
         "char": dict(pose="armsup", face="joy", y=1230, scale=0.55),
         "ov": [dict(kind="sticker", t=0.0, until="l1#0", y=440, col="g", label="OPTION", val="B GEWINNT", snd="kaching"),
                dict(kind="math", t="l1#0", at=["l1#0", "l1#2", "l2#0", "l2#2", "l3#0"],
                     rows=[(f"{d0(LIKES)} LIKES × 1 €", "w"), (f"{FOLL_NEW} FOLLOWER × 5 €", "w"), (f"{d0(SHARES)} SHARES × 2 €", "w"),
                           (f"{d0(VIEWS)} AUFRUFE × 2 €", "w"), (f"= +{d0(B1)} €", "g")]),
                dict(kind="konto_pop", t="l3#4", text=f"+{d0(B1)} €")],
         "sfx": [("l1#0", "Kassen-Klingeln"), ("l3#4", "Kassen-Klingeln")],
         "lines": [
             L("max", "[excited] B hat gewonnen!", "*B* HAT GEWONNEN!"),
             L("max", f"{num_de(LIKES)} Likes, {num_de(FOLL_NEW)} neue Follower, {num_de(SHARES)} Shares.",
               f"*{d0(LIKES)} LIKES,* *{FOLL_NEW} NEUE FOLLOWER,* *{d0(SHARES)} SHARES.*"),
             L("max", f"Dazu {num_de(VIEWS)} Aufrufe, zwei Euro das Stück.", f"DAZU *{d0(VIEWS)} AUFRUFE,* 2 € DAS STÜCK."),
             L("max", f"[excited] Zusammen {num_de(B1)} Euro. Das Konto: über {num_de(203000)} Euro!",
               f"ZUSAMMEN *{d0(B1)} €.* DAS KONTO: ÜBER *203.000 €!*"),
         ]},
        {"id": "t13m", "bg": "moebelhaus", "hud": {"konto": K1, "rw": 0},
         "char": dict(pose="idle", face="shock", y=1230, scale=0.55),
         "ov": [dict(kind="tab", t="l1#0", at=["l1#0", "l3#0", "l3#3", "l3#6", "l3#9", "l4#0"],
                     rows=[("SOFA", f"{d0(SOFA)} €", "w"), ("BETT", f"{d0(BETT)} €", "w"), ("KÜCHE", f"{d0(KUECHE)} €", "w"),
                           ("SCHRANK", f"{d0(SCHRANK)} €", "w"), ("LAMPEN/DEKO", f"{d0(LAMPEN)} €", "w"), ("SUMME", f"{d0(PREIS)} €", "r")])],
         "sfx": [(0.0, "Einkaufswagen rollt, Kaufhaus-Ambiente"), ("l1#0", "Messenger"), ("l4#0", "Posaune, Wah-wah")],
         "lines": [
             L("mama", "[warm] Dieses Sofa, Max. Genau wie bei Tante Inge.", "MAMA: DIESES *SOFA,* MAX. GENAU WIE BEI *TANTE INGE.*"),
             L("max", f"[nervous] {num_de(SOFA)} Euro? Mama, das ist ein Sofa, kein Auto!", f"*{d0(SOFA)} €?* MAMA, DAS IST EIN *SOFA,* KEIN *AUTO!*"),
             L("mama", "[warm] Darauf sitzt man zwanzig Jahre. Und das Bett nehmen wir auch.", "MAMA: DARAUF SITZT MAN *ZWANZIG JAHRE.* UND DAS *BETT* NEHMEN WIR AUCH."),
             L("max", f"[fast] Bett {num_de(BETT)}, Küche {num_de(KUECHE)}, Schrank {num_de(SCHRANK)}, Lampen und Deko {num_de(LAMPEN)}.",
               f"BETT *{d0(BETT)} €,* KÜCHE *{d0(KUECHE)} €,* SCHRANK *{d0(SCHRANK)} €,* LAMPEN UND DEKO *{d0(LAMPEN)} €.*"),
             L("max", f"Zusammen {num_de(PREIS)} Euro. Alles Spielgeld.", f"ZUSAMMEN *{d0(PREIS)} €.* ALLES *SPIELGELD.*"),
         ]},
        {"id": "t13k", "bg": "moebelhaus", "hud": {"konto": K1, "rw": 0},
         "hud_events": [("l0#4", {"konto": K2})],
         "char": dict(pose="armsup", face="joy", y=1230, scale=0.55),
         "ov": [dict(kind="math", t="l0#0", at=["l0#0", "l0#4", "l0#6"],
                     rows=[(f"KONTO {d0(int(K1))} €", "w"), (f"EINRICHTUNG − {d0(PREIS)} €", "r"), (f"= {d0(int(K2))} €", "g")]),
                dict(kind="konto_pop", t="l0#4", text=f"−{d0(PREIS)} €"),
                dict(kind="sticker", t="l1#0", y=880, col="g", label="RAUSWURF", val="0 %", snd="kaching")],
         "sfx": [("l0#4", "Kassen-Klingeln")],
         "lines": [
             L("max", f"Ich zahle. Das Konto: noch über {num_de(178000)} Euro.", f"ICH ZAHLE. DAS KONTO: NOCH ÜBER *{d0(178000)} €.*"),
             L("mama", "[softly] Ein Zuhause mit Möbeln. Jetzt ist es wirklich unseres.", "MAMA: EIN ZUHAUSE MIT *MÖBELN.* JETZT IST ES WIRKLICH *UNSERES.*"),
             L("max", "[laughs] Du hast die Lampe vierzig Minuten ausgesucht.", "DU HAST DIE *LAMPE* VIERZIG MINUTEN AUSGESUCHT."),
         ]},
        {"id": "t13e", "bg": "wohnung2", "hud": {"konto": K2, "rw": 0},
         "char": dict(pose="shrug", face="smug", y=1230, scale=0.55),
         "ov": [dict(kind="chat", t="l1#0", title="NACHBARN-ZETTEL", at=["l1#0", "l1#3", "l2#0"],
                     msgs=[("x", "Familie Weber: Willkommen im Haus!"), ("x", "Frau Kunz: Schönes Sofa!"), ("x", "Hausverwaltung: Ruhezeit ab 22 Uhr.")])],
         "sfx": [(0.0, "Möbel rücken, Wohnzimmer-Ruhe"), ("l1#0", "Messenger"), ("l2#0", "Messenger")],
         "lines": [
             L("max", "[sighs] Am Abend steht alles. Sofa, Bett, Küche. Sogar die Lampen leuchten.", "AM ABEND STEHT ALLES. *SOFA,* *BETT,* *KÜCHE.* SOGAR DIE *LAMPEN* LEUCHTEN."),
             L("max", "Und schon hängen Zettel von den Nachbarn an der Tür.", "UND SCHON HÄNGEN *ZETTEL* VON DEN *NACHBARN* AN DER TÜR."),
             L("mama", "[warm] Nette Leute. Die laden wir bald ein.", "MAMA: NETTE LEUTE. DIE LADEN WIR BALD *EIN.*"),
         ]},
        {"id": "t13s", "bg": "treppenhaus", "hud": {"konto": K2, "rw": 0},
         "char": dict(pose="idle", face="shock", y=1230, x=300, scale=0.55),
         "ov": [dict(kind="figure", t=0.0, who="brandt", arms="fold", face="smile", x=830, feet=1380, scale=0.95, flip=True),
                dict(kind="sticker", t="l1#0", y=440, col="r", label="NACHBAR", val="BRANDT", snd="alert")],
         "sfx": [(0.0, "Schritte im Treppenhaus"), ("l1#0", "Orchester-Hit")],
         "lines": [
             L("beamter", "Schönes Sofa, Max.", "BRANDT: SCHÖNES *SOFA,* MAX."),
             L("max", "[whispers] Woher weiß er das?", "WOHER WEISS ER *DAS?*"),
         ]},
        {"id": "t13f", "bg": "dark", "hud": {"konto": K2, "rw": 0}, "hold": 0.6, "char": None, "ov": [ch_end],
         "sfx": [(0.0, "Game-Show-Fanfare, kurz")],
         "lines": [
             L("max", "[excited] Folge dreizehn! A: Einweihungsfest geben. B: Nachbar Brandt ausfragen.",
               "FOLGE *13!* *A:* *EINWEIHUNGSFEST* GEBEN. *B:* NACHBAR *BRANDT* AUSFRAGEN."),
             L("max", "Schreib A oder B. Ein Like ein Euro, ein Follower fünf, ein Share zwei, ein Aufruf zwei. Also los, Daumen hoch, teilen und folgen!",
               "SCHREIB *A* ODER *B.* *1 LIKE = 1 €,* *1 FOLLOWER = 5 €,* *1 SHARE = 2 €,* *1 AUFRUF = 2 €.* ALSO LOS, DAUMEN HOCH, TEILEN UND FOLGEN!"),
         ]},
    ]
    return {
        "tag": 12, "title": "Möbelhaus", "variant": variant, "gap": 0.10, "lead": 0.15,
        "hud0": {"konto": K0, "rw": 0}, "shots": shots,
        "caption": "Tag 12: Ihr habt entschieden, erst renovieren und Möbel kaufen. Max und Mama im Möbelhaus (Spielgeld, Comic): Mama hat Meinungen, Max rechnet. Und Brandt sieht durchs Treppenhaus alles. Einweihungsfest oder Brandt ausfragen? 👇 A oder B",
        "tags": "#storytime #comic #deutsch #duentscheidest #millionär #obdachlos #neuezuhause #nachbarn #fyp",
        "pinned": "A = Einweihungsfest geben  |  B = Nachbar Brandt ausfragen — schreib A oder B!  |  1 Like = 1 €, 1 Follower = 5 €, 1 Share = 2 €, 1 Aufruf = 2 €",
    }


def tag13(variant="A"):
    """Tag 13: Abstimmung Tag 12 = A (Einweihungsfest, ohne Stimmenzahl). Cold Open (Nacht, Einbrecher-Schatten), Hook-Karte mit den Spielregeln,
    kurzer Rueckblick (rt-Clips Tag 12), Abrechnung (nur Tag-12-Video), Mitte-Erklaerung, Einbruch-Szene mit Brandt, Zettel, Mama, Endkarte Folge 14.
    Keine Ausgaben, Konto bleibt bei 179.902,47."""
    from numwords import num_de
    d0 = lambda v: f"{v:,}".replace(",", ".")
    LIKES, SHARES, VIEWS = 69, 32, 579                    # 0 neue Follower: keine Follower-Zeile
    B1 = LIKES + SHARES * 2 + VIEWS * 2                   # 1.291
    K0 = 178611.47
    K1 = round(K0 + B1, 2)                                # 179.902,47
    assert B1 == 1291 and K1 == 179902.47
    RT12 = (12, "A", "tag-12/audio/timing-A.json")
    ch_end = dict(kind="choice", t=0.0, q="WAS MACHT MAX?", qw=17, next=14, share=True, footer="short",
                  a=("Die Polizei rufen", ["POLIZEI 110", "SICHER IST SICHER"]),
                  b=("Selbst nachsehen", ["WAS WOLLTE ER?", "ZETTEL-SPUR"]))
    MX = dict(y=1230, x=690, scale=0.55)
    BR = dict(kind="figure", who="brandt", x=230, feet=1330, scale=0.8)
    shots = [
        {"id": "t14c", "bg": "nacht", "nohud": True, "hud": {"konto": K0, "rw": 0}, "char": None, "hold": 4.6,
         "ov": [dict(kind="nacht_cold", t=0.0, at=["l1"]),
                dict(kind="sticker", t=0.9, y=210, col="r", label="TAG 13", val="EINBRUCH?", snd="alert")],
         "sfx": [(0.0, "Dunkle Drone"), (0.0, "Spannungs-Puls, Herzklopfen"), (1.6, "Knarren, Dielenboden"), ("l1", "Taschenlampe klickt"),
                 (4.6, "Spannungs-Puls, Herzklopfen")],
         "lines": [
             L("max", "[whispers] Zwei Uhr nachts. Da ist jemand in der Wohnung.", "ZWEI UHR *NACHTS.* DA IST *JEMAND* IN DER WOHNUNG."),
             L("max", "[whispers] Das ist nicht Mama.", "DAS IST NICHT *MAMA.*"),
         ]},
        {"id": "t14h", "bg": "dark", "hud": {"konto": K0, "rw": 0}, "char": None, "hold": 1.0,
         "ov": [dict(kind="rules4", t=0.0, at=["l0#2", "l0#6", "l0#9", "l0#12"])],
         "sfx": [(0.0, "Orchester-Hit")],
         "lines": [
             L("max", "Neu hier? Jeder Like ein Euro, jeder Follower fünf, jedes Teilen zwei, jeder Aufruf zwei. Alles Spielgeld, ihr entscheidet am Ende.",
               "NEU HIER? *JEDER LIKE* EIN EURO, *JEDER FOLLOWER* FÜNF, *JEDES TEILEN* ZWEI, *JEDER AUFRUF* ZWEI. ALLES *SPIELGELD,* IHR ENTSCHEIDET AM ENDE."),
         ]},
        {"id": "t14r", "bg": "dark", "hud": {"konto": K0, "rw": 0}, "char": None, "hold": 0.3,
         "clips": [dict(rt=RT12, ss=33.0, dur=2.3), dict(rt=RT12, ss=68.0, dur=2.3), dict(rt=RT12, ss=78.2, dur=2.3)],
         "sfx": [(0.0, "Whoosh, Karte fährt ein")],
         "lines": [L("max", "[fast] Bisher: Wir haben Möbel gekauft, und Brandt kennt unser Sofa. Ihr habt entschieden: Einweihungsfest!",
                     "BISHER: WIR HABEN *MÖBEL* GEKAUFT, UND *BRANDT* KENNT UNSER *SOFA.* IHR HABT ENTSCHIEDEN: *EINWEIHUNGSFEST!*")]},
        {"id": "t14a", "bg": "dark", "hud": {"konto": K0, "rw": 0},
         "hud_events": [("l3#4", {"konto": K1})],
         "char": dict(pose="armsup", face="joy", y=1230, scale=0.55),
         "ov": [dict(kind="sticker", t=0.0, until="l1#0", y=440, col="g", label="OPTION", val="A GEWINNT", snd="kaching"),
                dict(kind="math", t="l1#0", at=["l1#0", "l1#2", "l2#0", "l3#0"],
                     rows=[(f"{d0(LIKES)} LIKES × 1 €", "w"), (f"{d0(SHARES)} SHARES × 2 €", "w"),
                           (f"{d0(VIEWS)} AUFRUFE × 2 €", "w"), (f"= +{d0(B1)} €", "g")]),
                dict(kind="konto_pop", t="l3#4", text=f"+{d0(B1)} €")],
         "sfx": [("l1#0", "Kassen-Klingeln"), ("l3#4", "Kassen-Klingeln")],
         "lines": [
             L("max", "[excited] A hat gewonnen!", "*A* HAT GEWONNEN!"),
             L("max", f"{num_de(LIKES)} Likes, {num_de(SHARES)} Shares.", f"*{d0(LIKES)} LIKES,* *{d0(SHARES)} SHARES.*"),
             L("max", f"Dazu {num_de(VIEWS)} Aufrufe, zwei Euro das Stück.", f"DAZU *{d0(VIEWS)} AUFRUFE,* 2 € DAS STÜCK."),
             L("max", f"[excited] Zusammen {num_de(B1)} Euro. Das Konto: über {num_de(179000)} Euro!",
               f"ZUSAMMEN *{d0(B1)} €.* DAS KONTO: ÜBER *179.000 €!*"),
         ]},
        {"id": "t14e", "bg": "dark", "hud": {"konto": K1, "rw": 0},
         "char": dict(pose="pointcam", face="smug", y=1230, scale=0.55),
         "ov": [dict(kind="weg", t=0.0, konto=int(K1), at=["l0#3", "l0#7", "l0#8", "l0#9", "l0#10", "l0#14"])],
         "sfx": [],
         "lines": [
             L("max", "So wächst das Konto bis zur Million: liken, folgen, teilen, ansehen. Und ihr entscheidet per A oder B in den Kommentaren.",
               "SO WÄCHST DAS *KONTO* BIS ZUR *MILLION:* LIKEN, FOLGEN, TEILEN, ANSEHEN. UND IHR ENTSCHEIDET PER *A* ODER *B* IN DEN KOMMENTAREN."),
         ]},
        {"id": "t14q", "bg": "nacht", "hud": {"konto": K1, "rw": 0}, "hold": 4.0,
         "char": dict(pose="hold", face="worry", **MX),
         "ov": [dict(kind="nacht_sneak", t=0.0), dict(kind="zzz", t=0.4)],
         "sfx": [(0.0, "Dunkle Drone"), (0.4, "Schritte schleichen"), (1.6, "Knarren, Dielenboden"), (2.4, "Spannungs-Puls, Herzklopfen")],
         "lines": []},
        {"id": "t14n", "bg": "nacht", "hud": {"konto": K1, "rw": 0},
         "char": dict(pose="hold", face="worry", **MX),
         "ov": [dict(kind="zzz", t=0.2), dict(BR, t="l2", arms="down", face="stern")],
         "sfx": [(0.0, "Schritte schleichen"), ("l1", "Klopfen an der Tür"), ("l2", "Spannungs-Puls, Herzklopfen")],
         "lines": [
             L("max", "[whispers] Mama schläft. Ich schleiche mal nach vorn.", "MAMA *SCHLÄFT.* ICH SCHLEICHE MAL NACH VORN."),
             L("max", "[whispers] Wer klopft denn jetzt?", "WER *KLOPFT* DENN JETZT?"),
             L("beamter", "Leise, Max. Jemand ist in Ihrer Wohnung.", "BRANDT: LEISE, MAX. *JEMAND* IST IN IHRER WOHNUNG."),
         ]},
        {"id": "t14b", "bg": "nacht", "hud": {"konto": K1, "rw": 0}, "hold": 2.2,
         "char": dict(pose="point", face="scream", **MX),
         "char_at": [("l0", dict(pose="hold", face="shock")), ("l1", dict(pose="point", face="scream")), ("l2", dict(pose="handshead", face="shock"))],
         "ov": [dict(kind="nacht_stellen", t=0.0, at=["l0", "l1", "l2"], bx=BR["x"], bfeet=BR["feet"], bscale=BR["scale"]),
                dict(BR, t=0.0, arms="torch", face="stern"),
                dict(kind="sticker", t="l1", y=440, col="r", label="ALARM", val="EINBRUCH", snd="alert")],
         "sfx": [("l0", "Taschenlampe klickt"), ("l1+0.5", "Schritte rennen"), ("l1+1.3", "Balkontür schiebt"), ("l2", "Orchester-Hit")],
         "lines": [
             L("beamter", "Da. Hinter dem Sofa.", "BRANDT: DA. HINTER DEM *SOFA.*"),
             L("max", "[shouting] Stehen bleiben!", "*STEHEN* BLEIBEN!"),
             L("max", "[nervous] Er ist über den Balkon!", "ER IST ÜBER DEN *BALKON!*"),
         ]},
        {"id": "t14z", "bg": "nacht", "hud": {"konto": K1, "rw": 0}, "hold": 1.6,
         "char": dict(pose="hold", face="worry", **MX),
         "ov": [dict(BR, t=0.0, arms="fold", face="stern"),
                dict(kind="note", t="l1", text=["ICH WEISS,", "WAS IN DER", "WOHNUNG IST.", "– ???"])],
         "sfx": [("l0", "Papier"), ("l1", "Orchester-Hit"), ("l2", "Spannungs-Puls, Herzklopfen")],
         "lines": [
             L("max", "[whispers] Er hat einen Zettel dagelassen.", "ER HAT EINEN *ZETTEL* DAGELASSEN."),
             L("max", "Ich weiß, was in der Wohnung ist.", "ICH WEISS, WAS IN DER *WOHNUNG* IST."),
             L("beamter", "Der kommt wieder, Max.", "BRANDT: DER KOMMT *WIEDER,* MAX."),
         ]},
        {"id": "t14m", "bg": "nacht", "hud": {"konto": K1, "rw": 0}, "hold": 1.6,
         "char": dict(pose="handshead", face="shock", y=1230, x=400, scale=0.55),
         "ov": [dict(kind="mama_door", t=0.0)],
         "sfx": [(0.0, "Tür knallt")],
         "lines": [
             L("mama", "[warm] Was ist denn hier los?", "MAMA: WAS IST DENN HIER *LOS?*"),
             L("max", "[nervous] Mama, wir hatten Besuch.", "MAMA, WIR HATTEN *BESUCH.*"),
         ]},
        {"id": "t14f", "bg": "dark", "hud": {"konto": K1, "rw": 0}, "hold": 0.6, "char": None, "ov": [ch_end],
         "sfx": [(0.0, "Game-Show-Fanfare, kurz")],
         "lines": [
             L("max", "[excited] Folge vierzehn! A: Die Polizei rufen. B: Selbst nachsehen, was er gesucht hat.",
               "FOLGE *14!* *A:* DIE *POLIZEI* RUFEN. *B:* SELBST *NACHSEHEN,* WAS ER GESUCHT HAT."),
             L("max", "Schreib A oder B. Und folgt mir, sonst verpasst ihr, wer da war!",
               "SCHREIB *A* ODER *B.* UND *FOLGT* MIR, SONST VERPASST IHR, WER DA WAR!"),
         ]},
    ]
    return {
        "tag": 13, "title": "Nachts in der Wohnung", "variant": variant, "gap": 0.10, "lead": 0.15,
        "hud0": {"konto": K0, "rw": 0}, "shots": shots,
        "caption": "Tag 13: Wer schleicht nachts durch Max' Wohnung? 😱 Nach dem Einweihungsfest steht plötzlich ein Einbrecher im Wohnzimmer, und Brandt hilft Max (Spielgeld, Comic). Neu hier? So spielst du mit: 1 Like = 1 €, 1 Follower = 5 €, 1 Share = 2 €, 1 Aufruf = 2 €. Max' Weg zur Million in 100 Tagen, ihr entscheidet. Polizei rufen oder selbst nachsehen? 👇 A oder B",
        "tags": "#storytime #comic #deutsch #duentscheidest #millionär #obdachlos #neuezuhause #nachbarn #fyp",
        "pinned": "A = Die Polizei rufen  |  B = Selbst nachsehen, was er gesucht hat — schreib A oder B!  |  1 Like = 1 €, 1 Follower = 5 €, 1 Share = 2 €, 1 Aufruf = 2 €",
    }


def tag14(variant="A"):
    """Tag 14 (Comeback, Look 2): Pause, Rueckblick, Regeln, Tresor hinter der Wand, Foto mit Brandt. Zeichnung in look2.py je Shot-ID.
    Keine Abrechnung (keine Zahlen zu Tag 13), Konto bleibt 179.902,47."""
    K = {"konto": 179902.47, "rw": 0}
    S = lambda i, lines, sfx=(), hold=0.0, lead=0.12: {"lead": lead, "id": i, "bg": "dark", "hud": K, "char": None, "lines": lines, "sfx": list(sfx), "hold": hold}
    shots = [
        S("a", [L("max", "[whispers] Sechs Wochen war hier Funkstille.", "*SECHS WOCHEN* WAR HIER *FUNKSTILLE.*"),
                L("max", "[whispers] Und ich weiß jetzt, warum der Einbrecher da war.", "UND ICH WEISS JETZT, WARUM DER *EINBRECHER* DA WAR.")],
          [(0.0, "Dunkle Drone"), (0.0, "Regen"), (0.05, "Taschenlampe klickt"), ("l1", "Donner"), ("l1+0.6", "Spannungs-Puls, Herzklopfen"), ("l1+1.2", "Riser")], 0.25),
        S("b", [L("max", "[excited] Wir sind zurück! Tag vierzehn!", "WIR SIND *ZURÜCK!* *TAG 14!*")],
          [(0.0, "Bass-Drop"), (0.0, "Beat"), ("l0#3", "Bass-Drop")], 0.35),
        S("c", [L("max", "[fast] Kurz für alle: Hundert Tage, drei Euro siebenundvierzig Startgeld, eine Million.", "KURZ FÜR ALLE: *100 TAGE,* *3,47€* STARTGELD, *EINE MILLION.*"),
                L("max", "[fast] Harry Prime sitzt im Knast, Mama und ich haben endlich eine Wohnung.", "*HARRY PRIME* SITZT IM *KNAST,* MAMA UND ICH HABEN ENDLICH EINE *WOHNUNG.*"),
                L("max", "Und dann stand nachts jemand in unserem Wohnzimmer.", "UND DANN STAND NACHTS *JEMAND* IN UNSEREM *WOHNZIMMER.*")],
          [(0.0, "Beat"), ("l0", "Whoosh"), ("l1", "Whoosh"), ("l1#0", "Gittertür"), ("l2", "Whoosh"), ("l2", "Donner")], 0.1),
        S("d", [L("max", "[excited] So spielst du mit: Ein Like, ein Euro. Ein Follower, fünf. Teilen, zwei. Ein Aufruf, zwei.",
                  "SO SPIELST DU MIT: *1 LIKE,* 1 EURO. *1 FOLLOWER,* 5. *TEILEN,* 2. *1 AUFRUF,* 2.")],
          [(0.0, "Beat"), ("l0#4", "Münze"), ("l0#8", "Münze"), ("l0#11", "Münze"), ("l0#13", "Münze")], 0.7),
        S("e", [L("max", "[nervous] Eure Abstimmung habe ich in der Pause leider verschlafen.", "EURE *ABSTIMMUNG* HABE ICH IN DER PAUSE LEIDER *VERSCHLAFEN.*"),
                L("max", "Also mache ich es selbst.", "ALSO MACHE ICH ES *SELBST.*")],
          [(0.0, "Posaunen"), ("l1", "Bass-Drop")], 0.2),
        S("f", [L("max", "[whispers] Auf dem Zettel stand: Ich weiß, was in der Wohnung ist.", "AUF DEM ZETTEL STAND: *ICH WEISS,* WAS IN DER *WOHNUNG* IST."),
                L("max", "[whispers] Also klopfe ich jetzt jede Wand ab.", "ALSO *KLOPFE* ICH JETZT *JEDE WAND* AB.")],
          [(0.0, "Regen"), (0.0, "Dunkle Drone"), ("l0", "Papier"), ("l1+2.6", "Wandklopfen")], 1.6),
        S("g", [L("max", "[curious] Moment. Die klingt hohl.", "MOMENT. DIE KLINGT *HOHL.*")],
          [(0.0, "Hohlklopfen"), ("l0+0.2", "Spannungs-Puls, Herzklopfen"), ("l0+1.4", "Riser")], 1.0, lead=0.75),
        S("h", [L("max", "[shouting] Da ist ein Tresor!", "DA IST EIN *TRESOR!*")],
          [(0.0, "Wand bricht"), (0.55, "Wand bricht"), (1.1, "Wand bricht"), (1.1, "Bass-Drop")], 0.8, lead=1.2),
        S("i", [L("mama", "[shouting] Max! Es ist drei Uhr nachts! Was machst du mit meiner Wand?", "MAX! ES IST *3 UHR NACHTS!* WAS MACHST DU MIT MEINER *WAND?*"),
                L("max", "[nervous] Mama, hinter deiner Wand ist ein Tresor.", "MAMA, HINTER DEINER WAND IST EIN *TRESOR.*"),
                L("mama", "[firm] Dann mach ihn auf!", "DANN MACH IHN *AUF!*")],
          [(0.0, "Tür knallt"), (0.0, "Orchester-Hit"), ("l2-0.55", "Grille"), ("l2", "Bass-Drop")], 0.3),
        S("j", [L("max", "[curious] Da klebt ein Foto dran.", "DA KLEBT EIN *FOTO* DRAN."),
                L("max", "[whispers] Das ist unsere Haustür. Und der Mann davor...", "DAS IST UNSERE *HAUSTÜR.* UND DER *MANN* DAVOR...")],
          [(0.0, "Papier"), ("l1", "Dunkle Drone"), ("l1+1.0", "Riser")], 0.1),
        S("k", [L("max", "[nervous] Wer klopft denn jetzt?", "WER *KLOPFT* DENN JETZT?")], [(0.1, "Hohlklopfen"), (0.1, "Bass-Drop")], 0.1, lead=0.72),
        S("l", [L("beamter", "Guten Abend, Max.", "GUTEN ABEND, *MAX.*"), L("beamter", "Ich habe noch Licht gesehen.", "ICH HABE NOCH *LICHT* GESEHEN.")],
          [(0.0, "Knarren, Dielenboden"), (0.0, "Regen"), (0.35, "Donner"), ("l1", "Spannungs-Puls, Herzklopfen")], 0.3, lead=0.55),
        S("m", [L("max", "[whispers] Der Mann auf dem Foto... ist Brandt.", "DER MANN AUF DEM FOTO... IST *BRANDT.*")],
          [(0.0, "Spannungs-Puls, Herzklopfen"), ("l0#6", "Bass-Drop"), ("l0#6", "Orchester-Hit")], 0.7),
        S("n", [L("max", "[excited] Folge fünfzehn! A: Brandt zur Rede stellen. B: Den Tresor heimlich öffnen.", "FOLGE *15!* *A:* BRANDT ZUR *REDE* STELLEN. *B:* DEN TRESOR *HEIMLICH* ÖFFNEN."),
                L("max", "Schreib A oder B. Und folgt mir, sonst verpasst ihr, was da drin ist!", "SCHREIB *A* ODER *B.* UND *FOLGT* MIR, SONST VERPASST IHR, WAS DA *DRIN* IST!")],
          [(0.0, "Beat"), ("l0#2", "Bass-Drop"), ("l0#7", "Bass-Drop")], 0.5),
    ]
    return {"tag": 14, "look": 2, "title": "Der Tresor hinter der Wand", "variant": variant, "gap": 0.10, "lead": 0.12, "hud0": K, "shots": shots,
        "caption": "Tag 14: Wir sind zurück! 😱 Hinter Mamas Wand steckt ein Tresor, und auf dem Foto daran ist jemand, den wir kennen... (Comic, KI-Stimmen). Was macht Max? 👇 A = Brandt zur Rede stellen, B = Tresor heimlich öffnen. 1 Like = 1 €, 1 Follower = 5 €, 1 Share = 2 €, 1 Aufruf = 2 €.",
        "tags": "#storytime #comic #deutsch #duentscheidest #millionär #obdachlos #tresor #cliffhanger #fyp",
        "pinned": "A = Brandt zur Rede stellen  |  B = Tresor heimlich öffnen. Schreib A oder B!"}


def tag15(variant="A"):
    """Tag 15 (Look 2, Szenen in look15.py): Brandt abwimmeln, B gewinnt (69 %), Abrechnung nur Comeback-Video (+2.132), Tresor auf, Foto Mama + Brandt + Baby."""
    K0 = {"konto": 179902.47, "rw": 0}; K1 = {"konto": 182034.47, "rw": 0}
    def S(i, lines, sfx=(), hold=0.0, lead=0.12, hud=K1, **k): return dict({"lead": lead, "id": "o" + i, "bg": "dark", "hud": hud, "char": None, "lines": lines, "sfx": list(sfx), "hold": hold}, **k)
    shots = [
        S("a", [L("beamter", "[suspicious] Max. Warum liegt da Schutt im Flur?", "MAX. WARUM LIEGT DA *SCHUTT* IM FLUR?")],
          [(0.0, "Donner"), (0.0, "Regen"), (0.0, "Dunkle Drone"), ("l0#3", "Spannungs-Puls, Herzklopfen")], 0.15, hud=K0),
        S("b", [L("max", "[nervous] Ich, äh... hänge ein Bild auf.", "ICH, ÄH... HÄNGE EIN *BILD* AUF."),
                L("beamter", "Um drei Uhr nachts?", "UM *3 UHR* NACHTS?"),
                L("max", "[nervous] Ein sehr schweres Bild.", "EIN *SEHR* SCHWERES BILD.")],
          [(0.0, "Regen"), ("l0", "Grille"), ("l2+1.0", "Posaunen")], 0.55, hud=K0),
        S("c", [L("beamter", "[low voice] Gute Nacht, Max. Ich habe ein Auge auf Sie.", "GUTE NACHT, MAX. ICH HABE EIN *AUGE* AUF SIE.")],
          [(0.0, "Dunkle Drone"), ("l0#3", "Spannungs-Puls, Herzklopfen"), ("l0#3", "Riser")], 0.35, hud=K0),
        S("d", [L("max", "[excited] Tag fünfzehn! Ihr habt entschieden: B! Wir knacken den Tresor!", "*TAG 15!* IHR HABT ENTSCHIEDEN: *B!* WIR KNACKEN DEN *TRESOR!*")],
          [(0.0, "Tür knallt"), (0.0, "Bass-Drop"), (0.0, "Beat"), ("l0#5", "Bass-Drop")], 0.2, hud=K0),
        S("e", [L("max", "[fast] Vierundneunzig Likes, vier neue Follower, einundzwanzig Shares, neunhundertachtundachtzig Aufrufe.", "*94* LIKES, *4* NEUE FOLLOWER, *21* SHARES, *988* AUFRUFE."),
                L("max", "[excited] Macht zweitausendeinhundertzweiunddreißig Euro! Damit habe ich über hundertzweiundachtzigtausend!", "MACHT *2.132* EURO! DAMIT HABE ICH ÜBER *182.000!*")],
          [(0.0, "Beat"), ("l0#0", "Münze"), ("l0#2", "Münze"), ("l0#5", "Münze"), ("l0#7", "Münze"), ("l1#1", "Münzen klimpern, Jackpot"), ("l1#1", "Bass-Drop")], 0.35, hud=K0, konto_to=(182034.47, "l1#1")),
        S("f", [L("max", "[fast] Neu hier? Ich habe hundert Tage für eine Million, und ihr bestimmt, was ich mache.", "NEU HIER? ICH HABE *100 TAGE* FÜR *EINE MILLION,* UND *IHR* BESTIMMT, WAS ICH MACHE.")],
          [(0.0, "Beat")], 0.1),
        S("g", [L("mama", "[whispers] Psst! Gib mir den Kochtopf.", "PSST! GIB MIR DEN *KOCHTOPF.*"),
                L("max", "[whispers] Mama, woher kannst du sowas?", "MAMA, WOHER *KANNST* DU SOWAS?"),
                L("mama", "[firm] Ich bin Mutter. Ich höre alles.", "ICH BIN *MUTTER.* ICH HÖRE *ALLES.*")],
          [(0.0, "Regen"), (0.0, "Schritte schleichen"), ("l1", "Grille"), ("l2+1.0", "Ba-dum-tss")], 0.5),
        S("h", [L("mama", "[whispers] Links. Weiter. Weiter... Stopp!", "LINKS. WEITER. WEITER... *STOPP!*")],
          [(0.0, "Spannungs-Puls, Herzklopfen"), (0.1, "Taschenuhr"), ("l0#1", "Taschenuhr"), ("l0#2", "Taschenuhr"), (0.0, "Riser"), ("l0#3+0.45", "Gittertür")], 0.75),
        S("i", [L("max", "[excited] Er ist offen!", "ER IST *OFFEN!*"),
                L("max", "[confused] Kein Geld? Nur ein Umschlag?", "KEIN *GELD?* NUR EIN *UMSCHLAG?*")],
          [(0.0, "Knarren, Dielenboden"), ("l0", "Bass-Drop"), ("l0", "Werbe-Jingle"), ("l1", "Posaunen")], 0.15, lead=0.6),
        S("j", [L("max", "[curious] Ein altes Foto. Mama, das bist ja du!", "EIN ALTES *FOTO.* MAMA, DAS BIST JA *DU!*"),
                L("max", "[whispers] Und der Mann neben dir... ist Brandt.", "UND DER *MANN* NEBEN DIR... IST *BRANDT.*")],
          [(0.0, "Papier"), (0.0, "Dunkle Drone"), ("l1", "Papier"), ("l1#6", "Bass-Drop"), ("l1#6", "Orchester-Hit")], 0.5),
        S("k", [L("max", "[nervous] Und wer ist das Baby?", "UND WER IST DAS *BABY?*"),
                L("mama", "[sad] Das bist du, Max.", "DAS BIST *DU,* MAX.")],
          [(0.0, "Spannungs-Puls, Herzklopfen"), ("l1", "Donner"), ("l1+0.6", "Spannungs-Puls, Herzklopfen")], 0.7),
        S("l", [L("max", "[whispers] Hinten steht was. Für meinen Sohn. B.", "HINTEN STEHT WAS. *FÜR MEINEN SOHN.* *B.*"),
                L("max", "[shouting] Brandt ist mein Vater?!", "*BRANDT* IST MEIN *VATER?!*")],
          [(0.0, "Papier"), (0.0, "Dunkle Drone"), ("l0#3", "Riser"), ("l1", "Bass-Drop"), ("l1", "Orchester-Hit")], 0.7),
        S("m", [L("max", "[excited] Folge sechzehn! A: Mama muss alles erzählen. B: Sofort rüber zu Brandt.", "FOLGE *16!* *A:* MAMA MUSS ALLES *ERZÄHLEN.* *B:* SOFORT RÜBER ZU *BRANDT.*"),
                L("max", "Schreib A oder B. Und folgt mir, sonst verpasst ihr die Wahrheit!", "SCHREIB *A* ODER *B.* UND *FOLGT* MIR, SONST VERPASST IHR DIE *WAHRHEIT!*")],
          [(0.0, "Beat"), ("l0#2", "Bass-Drop"), ("l0#7", "Bass-Drop")], 0.5),
    ]
    return {"tag": 15, "look": 2, "title": "Das Foto im Tresor", "variant": variant, "gap": 0.10, "lead": 0.12, "hud0": K0, "shots": shots,
        "caption": "Tag 15: Ihr wolltet den Tresor knacken. Kein Geld drin, nur ein altes Foto... und das ändert ALLES 😱 (Comic, KI-Stimmen). Was macht Max? 👇 A = Mama muss alles erzählen, B = Sofort rüber zu Brandt. 1 Like = 1 €, 1 Follower = 5 €, 1 Share = 2 €, 1 Aufruf = 2 €.",
        "tags": "#storytime #comic #deutsch #duentscheidest #millionär #obdachlos #familiengeheimnis #plottwist #fyp",
        "pinned": "A = Mama muss alles erzählen  |  B = Sofort rüber zu Brandt. Schreib A oder B!"}


def tag16(variant="A"):
    """Tag 16 (Look 2, Szenen in look16.py): A gewinnt, Abrechnung Tag 15 (+1.084, Follower -13 nicht erwaehnt), Mama erzaehlt, Brandt ist der Vater, Erpresserzettel."""
    K0 = {"konto": 182034.47, "rw": 0}; K1 = {"konto": 183118.47, "rw": 0}
    def S(i, lines, sfx=(), hold=0.0, lead=0.12, hud=K1, **k): return dict({"lead": lead, "id": "p" + i, "bg": "dark", "hud": hud, "char": None, "lines": lines, "sfx": list(sfx), "hold": hold}, **k)
    shots = [
        S("a", [L("max", "[serious] Mama. Ist Brandt mein Vater?", "MAMA. IST *BRANDT* MEIN *VATER?*"),
                L("mama", "[sad] Setz dich, Max.", "SETZ DICH, *MAX.*")],
          [(0.0, "Dunkle Drone"), (0.0, "Regen"), (0.0, "Spannungs-Puls, Herzklopfen"), ("l0#4", "Orchester-Hit"), ("l1", "Donner")], 0.45, hud=K0),
        S("b", [L("max", "[excited] Tag sechzehn! Ihr habt entschieden: A! Mama muss alles erzählen!", "*TAG 16!* IHR HABT ENTSCHIEDEN: *A!* MAMA MUSS ALLES *ERZÄHLEN!*")],
          [(0.0, "Bass-Drop"), (0.0, "Beat"), ("l0#5", "Bass-Drop")], 0.15, hud=K0),
        S("c", [L("max", "[fast] Vierunddreißig Likes, zwölf Shares, fünfhundertdreizehn Aufrufe.", "*34* LIKES, *12* SHARES, *513* AUFRUFE."),
                L("max", "[excited] Macht tausendvierundachtzig Euro! Damit habe ich über hundertdreiundachtzigtausend!", "MACHT *1.084* EURO! DAMIT HABE ICH ÜBER *183.000!*")],
          [(0.0, "Beat"), ("l0#0", "Münze"), ("l0#2", "Münze"), ("l0#4", "Münze"), ("l1#1", "Münzen klimpern, Jackpot"), ("l1#1", "Bass-Drop")], 0.3, hud=K0, konto_to=(183118.47, "l1#1")),
        S("d", [L("max", "[fast] Neu hier? Hundert Tage, eine Million, und ihr bestimmt, was ich mache!", "NEU HIER? *100 TAGE,* *EINE MILLION,* UND *IHR* BESTIMMT, WAS ICH MACHE!")],
          [(0.0, "Beat")], 0.1),
        S("e", [L("mama", "[softly] Vor neunzehn Jahren waren wir verliebt. Er war ein junger Polizist.", "VOR *19 JAHREN* WAREN WIR *VERLIEBT.* ER WAR EIN JUNGER *POLIZIST.*")],
          [(0.0, "Whoosh"), ("l0#4", "Whoosh")], 0.35),
        S("f", [L("mama", "[sad] Dann jagte er eine Bande. Und eines Nachts war er weg.", "DANN JAGTE ER EINE *BANDE.* UND EINES NACHTS WAR ER *WEG.*"),
                L("max", "[nervous] Einfach weg?", "EINFACH *WEG?*")],
          [(0.0, "Regen"), (0.0, "Dunkle Drone"), ("l0#3", "Riser"), ("l0#10", "Donner"), ("l0#10", "Bass-Drop")], 0.2),
        S("g", [L("beamter", "[serious] Weil ich euch schützen musste.", "WEIL ICH EUCH *SCHÜTZEN* MUSSTE."),
                L("max", "[shouting] Brandt?!", "*BRANDT?!*")],
          [(0.0, "Knarren, Dielenboden"), (0.0, "Regen"), ("l0", "Spannungs-Puls, Herzklopfen"), ("l1", "Orchester-Hit")], 0.3, lead=0.5),
        S("h", [L("mama", "[angry] Neunzehn Jahre! Und du klingelst nicht mal?", "*19 JAHRE!* UND DU *KLINGELST* NICHT MAL?"),
                L("beamter", "[nervous] Ich wohne doch jetzt gegenüber.", "ICH WOHNE DOCH JETZT *GEGENÜBER.*")],
          [(0.0, "Bass-Drop"), ("l1", "Grille"), ("l1+1.5", "Ba-dum-tss")], 0.45),
        S("i", [L("beamter", "[softly] Max. Ich bin dein Vater.", "MAX. ICH BIN DEIN *VATER.*"),
                L("max", "[confused] Krass. Kriege ich jetzt neunzehn Jahre Taschengeld?", "KRASS. KRIEGE ICH JETZT *19 JAHRE* *TASCHENGELD?*")],
          [(0.0, "Spannungs-Puls, Herzklopfen"), ("l0#4", "Orchester-Hit"), ("l1#1", "Grille"), ("l1#6", "Posaunen")], 0.6),
        S("j", [L("max", "[whispers] Moment. Da schiebt jemand einen Zettel durch.", "MOMENT. DA SCHIEBT JEMAND EINEN *ZETTEL* DURCH."),
                L("max", "[nervous] Hunderttausend Euro bis morgen, oder alle erfahren euer Geheimnis.", "*100.000* EURO BIS *MORGEN,* ODER ALLE ERFAHREN EUER *GEHEIMNIS.*")],
          [(0.0, "Papier"), (0.0, "Dunkle Drone"), ("l0#6", "Papier"), ("l1", "Bass-Drop"), ("l1#7", "Riser")], 0.35),
        S("k", [L("beamter", "[low voice] Die Bande. Sie hat uns gefunden.", "DIE *BANDE.* SIE HAT UNS *GEFUNDEN.*")],
          [(0.0, "Donner"), (0.0, "Regen"), (0.0, "Spannungs-Puls, Herzklopfen"), ("l0#6", "Orchester-Hit")], 0.6),
        S("l", [L("max", "[excited] Folge siebzehn! A: Wir zahlen die Hunderttausend. B: Wir stellen ihnen eine Falle.", "FOLGE *17!* *A:* WIR *ZAHLEN* DIE *100.000.* *B:* WIR STELLEN IHNEN EINE *FALLE.*"),
                L("max", "Schreib A oder B. Und folgt mir, sonst verpasst ihr, wer dahintersteckt!", "SCHREIB *A* ODER *B.* UND *FOLGT* MIR, SONST VERPASST IHR, *WER* DAHINTERSTECKT!")],
          [(0.0, "Beat"), ("l0#2", "Bass-Drop"), ("l0#7", "Bass-Drop")], 0.5),
    ]
    return {"tag": 16, "look": 2, "title": "Mein Vater, der Polizist", "variant": variant, "gap": 0.10, "lead": 0.12, "hud0": K0, "shots": shots,
        "caption": "Tag 16: Mama packt aus. Brandt ist wirklich mein Vater 😱 Und dann kommt ein Zettel unter der Tür durch... (Comic, KI-Stimmen). Was macht Max? 👇 A = 100.000 € zahlen, B = Falle stellen. 1 Like = 1 €, 1 Follower = 5 €, 1 Share = 2 €, 1 Aufruf = 2 €.",
        "tags": "#storytime #comic #deutsch #duentscheidest #millionär #obdachlos #familiengeheimnis #plottwist #fyp",
        "pinned": "A = Wir zahlen die 100.000 €  |  B = Wir stellen ihnen eine Falle. Schreib A oder B!"}


# ----------------------------------------------------------------- "START HIER" (Tag 0, Variante S)
def tag0(variant="S"):
    """Einsteiger-Video: Hook, Regeln, Rueckblick Tag 1-7 (Teaser-Niveau, keine Spoiler, keine aktuellen Zahlen), Rollen, Aufruf."""
    T = {1: (1, "A", "tag-01/audio/timing.json"), 2: (2, "A", "tag-02/audio/timing-A.json"), 3: (3, "A", "tag-03/audio/timing-A.json"),
         4: (4, "B", "tag-04/audio/timing-B.json"), 42: (4, "T2c", "tag-04/audio/T2c/timing-T2c.json"),
         5: (5, "A", "tag-05/audio/timing-A.json"), 6: (6, "A", "tag-06/audio/timing-A.json"),
         7: (7, "A", "tag-07/audio/timing-A.json")}
    clip = lambda k, ss, dur=2.8: dict(rt=T[k], ss=ss, dur=dur)
    D = dict(pose="armsup", face="joy", y=1230, scale=0.55)
    R = lambda i, head, clips, lines, **kw: dict(id=f"s0r{i}", bg="dark", nohud=True, char=None, hold=1.5, head=head, clips=clips, lines=lines, **kw)
    main = [dict(icon="max", name="MAX", sub="HAT 100 TAGE", col=GOLD_), dict(icon="mama", name="MAMA", sub="HAT DIE SCHLÜSSEL", col=PINK_),
            dict(icon="brandt", name="BRANDT", sub="HAUPTKOMMISSAR", col=CYAN_), dict(icon="harry", name="HARRY PRIME", sub="SPENDET BITCOIN", col=RED_),
            dict(icon="leit", name="LEITSTELLE", sub="FUNK, SACHLICH", col=GREEN_)]
    side = [dict(icon="hakan", name="HAKAN", sub="PFANDLEIHER", col=GOLD_), dict(icon="oma", name="OMA", sub="SCHENKT GERN", col=PINK_),
            dict(icon="marvin", name="MARVIN MILLIONÄR", sub="ONLINE-COACH", col=GREEN_), dict(icon="dieter", name="DIETER", sub="KLEINANZEIGEN-FEILSCHER", col=CYAN_),
            dict(icon="karl", name="KARL", sub="ZIMMERPFLANZE", col=GREEN_), dict(icon="spender", name="SPENDER", sub="RAFUFU674, TIM, LUCA", col=GOLD_)]
    shots = [
        {"id": "s0h", "bg": "room", "nohud": True, "hold": 0.6, "char": dict(pose="pointcam", face="smug"),
         "slam": ["OBDACHLOS", "ODER MILLIONÄR?"],
         "ov": [dict(kind="sticker", t=0.9, y=230, col="y", label="START HIER", val="2 MINUTEN", snd="pop")],
         "lines": [L("max", "[excited] Neu hier? Hundert Tage, drei Euro siebenundvierzig, eine Million. Und ihr entscheidet, was Max tut.",
                     "NEU HIER? *100 TAGE,* *3,47 €,* *EINE MILLION.* UND IHR *ENTSCHEIDET,* WAS MAX TUT.")]},
        {"id": "s0z", "bg": "kitchen", "nohud": True, "hold": 0.5, "char": dict(pose="point", face="worry"),
         "ov": [dict(kind="note", t="l0#4", until="l0#11", text=["In 100 Tagen", "stehen deine Koffer", "vor der Tür.", "– Mama"])],
         "lines": [L("max", "Mama hat mir einen Zettel hingelegt. In hundert Tagen schmeißt sie mich raus, außer ich werde Millionär.",
                     "MAMA HAT MIR EINEN *ZETTEL* HINGELEGT. IN *100 TAGEN* SCHMEISST SIE MICH RAUS, AUSSER ICH WERDE *MILLIONÄR.*")]},
        {"id": "s0a", "bg": "dark", "nohud": True, "char": None, "hold": 0.8,
         "ov": [dict(kind="choice", t="l0#4", q="IHR ENTSCHEIDET!", qw=17, next=0, footer="none",
                     a=("Option A", ["IN DIE KOMMENTARE"]), b=("Option B", ["MEHRHEIT GEWINNT"]))],
         "lines": [L("max", "Am Ende jeder Folge stimmt ihr ab. A oder B, in die Kommentare. Die Mehrheit entscheidet.",
                     "AM ENDE JEDER FOLGE STIMMT IHR AB. *A ODER B,* IN DIE KOMMENTARE. DIE *MEHRHEIT* ENTSCHEIDET.")]},
        {"id": "s0g", "bg": "dark", "nohud": True, "hold": 0.6, "char": D,
         "ov": [dict(kind="rule", t="l0#2", share=True, title="SO VERDIENT MAX", at=["l0#3", "l0#8", "l0#13"])],
         "lines": [L("max", "[excited] So verdiene ich: Ein Like ist ein Euro. Ein Follower fünf Euro. Ein Share zwei Euro.",
                     "SO VERDIENE ICH: *1 LIKE = 1 €.* *1 FOLLOWER = 5 €.* *1 SHARE = 2 €.*")]},
        {"id": "s0d", "bg": "dark", "nohud": True, "hold": 0.7, "char": D,
         "ov": [dict(kind="donate", t="l0#1", at=["l0#1", "l0#2", "l0#3", "l0#4"])],
         "lines": [L("max", "Dazu die Spendenbox: Der Top-Kommentar wird gespendet. Aufrufe zählen nur über so eine Spende.",
                     "DAZU DIE *SPENDENBOX:* DER *TOP-KOMMENTAR* WIRD GESPENDET. *AUFRUFE* ZÄHLEN NUR ÜBER SO EINE SPENDE.")]},
        R(1, ("TAG 1", "DER ZETTEL"), [clip(1, 13.4), clip(1, 28.2), clip(1, 74.3)],
          [L("max", "Tag eins: Mamas Zettel, vierhundert Euro Miete, und ich habe nur drei Euro siebenundvierzig. Ihr wählt: Opas Uhr verkaufen.",
             "TAG *1:* MAMAS ZETTEL, *400 €* MIETE, UND ICH HABE NUR *3,47 €.* IHR WÄHLT: *OPAS UHR* VERKAUFEN.")]),
        R(2, ("TAG 2", "DER PFANDLEIHER"), [clip(2, 16.0), clip(2, 51.0), clip(2, 29.0)],
          [L("max", "Tag zwei: Pfandleiher Hakan gibt dreißig Euro für Opas Uhr. Die Spendenbox startet, und Mama will die Uhr zurück.",
             "TAG *2:* PFANDLEIHER *HAKAN* GIBT *30 €* FÜR OPAS UHR. DIE *SPENDENBOX* STARTET, UND MAMA WILL DIE UHR ZURÜCK.")]),
        R(3, ("TAG 3", "DER DEAL MIT EUCH"), [clip(3, 20.5), clip(3, 91.0), clip(3, 62.0)],
          [L("max", "Tag drei: Die Miete steigt auf fünfhundert Euro. Harry Prime spendet zwei Bitcoin, und die Polizei schaut zu. Ihr sagt: Alles behalten.",
             "TAG *3:* DIE MIETE STEIGT AUF *500 €.* *HARRY PRIME* SPENDET *ZWEI BITCOIN,* UND DIE POLIZEI SCHAUT ZU. IHR SAGT: *ALLES BEHALTEN.*")]),
        R(4, ("TAG 4", "DIE POLIZEI"), [clip(4, 28.0, 2.6), clip(4, 57.0, 2.6), clip(4, 86.0, 2.6), clip(42, 56.0, 2.6)],
          [L("max", "Tag vier: Teilen zählt jetzt auch. Die Bitcoin kommen an, und die Polizei steht vor der Tür.",
             "TAG *4:* *TEILEN* ZÄHLT JETZT AUCH. DIE BITCOIN KOMMEN AN, UND DIE *POLIZEI* STEHT VOR DER TÜR."),
           L("max", "Verhör auf der Wache. Die Bitcoin werden beschlagnahmt, und Mama platzt mittendrin rein.",
             "*VERHÖR* AUF DER WACHE. DIE BITCOIN WERDEN *BESCHLAGNAHMT,* UND MAMA PLATZT MITTENDRIN REIN.")]),
        R(5, ("TAG 5", "DIE RECHNUNG"), [clip(5, 33.0, 3.0), clip(5, 42.0, 3.0)],
          [L("max", "Tag fünf: Nach der Durchsuchung ist unser Haus ein Trümmerfeld. Ich bezahle die Reparatur, und Harry Prime meldet sich wieder.",
             "TAG *5:* NACH DER DURCHSUCHUNG IST UNSER HAUS EIN *TRÜMMERFELD.* ICH BEZAHLE DIE REPARATUR, UND *HARRY PRIME* MELDET SICH WIEDER.")]),
        R(6, ("TAG 6", "WIE ES WEITERGEHT"), [clip(6, 64.5, 2.8), clip(6, 20.0, 2.6)],
          [L("max", "Tag sechs: Die Lage spitzt sich zu. Und Mama will schon wieder Miete.",
             "TAG *6:* DIE LAGE *SPITZT SICH ZU.* UND MAMA WILL SCHON WIEDER *MIETE.*")]),
        R(7, ("TAG 7", "DER KÖDER"), [clip(7, 36.0, 2.6), clip(7, 42.0, 2.6)],
          [L("max", "Tag sieben: Ihr habt entschieden. Brandt stellt dem Maulwurf eine Falle, und ein Live-Stream wird der Köder.",
             "TAG *7:* IHR HABT *ENTSCHIEDEN.* BRANDT STELLT DEM MAULWURF EINE *FALLE,* UND EIN *LIVE-STREAM* WIRD DER *KÖDER.*")]),
        {"id": "s0c1", "bg": "dark", "nohud": True, "hold": 1.0, "char": None,
         "ov": [dict(kind="cast", t="l0#3", items=main, at=["l0#3", "l1", "l3", "l5", "l7"])],
         "lines": [
             L("max", "Wer ist dabei? Ich bin Max, neunzehn, gelbe Mütze, pleite.", "WER IST DABEI? ICH BIN *MAX,* 19, GELBE MÜTZE, PLEITE."),
             L("max", "Mama. Sie hat die Schlüssel.", "*MAMA.* SIE HAT DIE SCHLÜSSEL."),
             L("mama", "[firm] Max! Komm her!", "MAMA: MAX! KOMM HER!"),
             L("max", "Dann die Polizei.", "DANN DIE *POLIZEI.*"),
             L("beamter", "Hauptkommissar Brandt. Ich höre.", "BRANDT: HAUPTKOMMISSAR BRANDT. ICH HÖRE."),
             L("max", "Harry Prime. Der mit den Bitcoin.", "*HARRY PRIME.* DER MIT DEN BITCOIN."),
             L("harry", "[whispers] Gut, dass du dich meldest.", "HARRY PRIME: GUT, DASS DU DICH MELDEST."),
             L("max", "Und die Leitstelle.", "UND DIE *LEITSTELLE.*"),
             L("leitstelle", "Leitstelle an alle. Bitte kommen.", "LEITSTELLE: LEITSTELLE AN ALLE. BITTE KOMMEN."),
         ]},
        {"id": "s0c2", "bg": "dark", "nohud": True, "hold": 1.8, "char": None,
         "ov": [dict(kind="cast", t="l0#1", title="DAZU", items=side, at=["l0#1", "l0#5", "l1#0", "l1#4", "l1#8", "l2#2"])],
         "lines": [
             L("max", "Dazu Hakan, der Pfandleiher, und Oma, die immer schenkt.", "DAZU *HAKAN,* DER PFANDLEIHER, UND *OMA,* DIE IMMER SCHENKT."),
             L("max", "Marvin Millionär, der Online-Coach. Dieter, der Kleinanzeigen-Feilscher. Und Karl, meine Zimmerpflanze.",
               "*MARVIN MILLIONÄR,* DER ONLINE-COACH. *DIETER,* DER KLEINANZEIGEN-FEILSCHER. UND *KARL,* MEINE ZIMMERPFLANZE."),
             L("max", "Und ihr: Spender wie Rafufu674, Tim und Luca.", "UND IHR: *SPENDER* WIE *RAFUFU674,* *TIM* UND *LUCA.*"),
         ]},
        {"id": "s0e", "bg": "dark", "nohud": True, "char": D, "hold": 2.6,
         "ov": [dict(kind="rule", t="l0#3", share=True, title="SO HILFST DU", at=["l0#4", "l0#9", "l0#13"]),
                dict(kind="sticker", t="l0#14", y=230, col="g", label="DU ENTSCHEIDEST", val="A / B", snd="coin")],
         "lines": [
             L("max", "[excited] Jetzt bist du dabei. Schreib A oder B in die Kommentare, folge mir und teile das Video.",
               "JETZT BIST DU DABEI. SCHREIB *A ODER B* IN DIE KOMMENTARE, *FOLGE MIR* UND *TEILE* DAS VIDEO."),
         ]},
    ]
    return {
        "tag": 0, "title": "START HIER", "variant": variant, "gap": 0.12, "lead": 0.15, "hud0": {"konto": 0, "rw": 0}, "shots": shots,
        "caption": "START HIER: Obdachlos oder Millionär in 2 Minuten. 100 Tage, 3,47 Euro, eine Million. Ihr entscheidet. 👇 A oder B in die Kommentare",
        "tags": "#storytime #comic #deutsch #duentscheidest #millionär #obdachlos #fyp",
        "pinned": "Neu hier? Schreib A oder B in die Kommentare  |  1 Like = 1 €, 1 Follower = 5 €, 1 Share = 2 €",
    }


def get(tag, variant="A"):
    return {0: lambda: tag0(variant), 1: lambda: tag1(), 2: lambda: tag2(variant), 3: lambda: tag3(variant), 5: lambda: tag5(variant), 6: lambda: tag6(variant), 7: lambda: tag7(variant), 8: lambda: tag8(variant), 9: lambda: tag9(variant), 10: lambda: tag10(variant), 11: lambda: tag11(variant), 12: lambda: tag12(variant), 13: lambda: tag13(variant), 14: lambda: tag14(variant), 15: lambda: tag15(variant), 16: lambda: tag16(variant), 4: lambda: tag4_t2c() if variant == "T2c" else (tag4_t2() if variant == "T2" else tag4(variant))}[tag]()


JOBS = [(1, "A"), (2, "A"), (2, "B"), (3, "A"), (3, "B"), (4, "B"), (0, "S")]
