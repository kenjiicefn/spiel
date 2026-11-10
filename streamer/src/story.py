# -*- coding: utf-8 -*-
"""Story-Daten STREAMER ODER OBDACHLOS? - eine Quelle fuer Skript, ElevenLabs-Texte, SFX, Caption.
Zeile: (wer, gesprochener Text mit ElevenLabs-Tags, Untertitel mit *Highlight*). Zahlen im Sprechtext in Woertern!"""
import re

SERIES = "STREAMER ODER OBDACHLOS?"
VOICES = {
    "max":      ("max", "Max (19): jung, schnell, panisch-ironisch, redet direkt in die Kamera"),
    "kowalski": ("kowalski", "Frau Kowalski (Vermieterin, ca. 60): rauchig, streng, genervt, aus dem Off/Tuer"),
    "oma":      ("neben", "Oma Inge (Nachbarin, 62): freundlich, neugierig"),
}


def L(who, say, cap=None):
    plain = re.sub(r"\[[^\]]*\]", "", say)
    plain = re.sub(r"\s+", " ", plain).strip()
    return {"who": who, "say": say, "cap": cap or plain}


def tag1():
    return {
        "tag": 1, "title": "Die Kaution",
        "hook": "Ich hab noch 47,50 € und in 7 Tagen bin ich obdachlos.",
        "shots": [
            {"still": "01_hook", "konto": 47.50, "tage": 7, "what": "Max hält den Kontoauszug in die Kamera, Dunkles Zimmer, Kartons.",
             "sfx": [(0.0, "Schallplatten-Kratzer, dann tiefer Bass-Drop mit Hall")],
             "lines": [L("max", "[nervous] Das hier ist mein gesamtes Geld. Siebenundvierzig Euro fünfzig.", "DAS HIER IST MEIN GESAMTES GELD. *47,50 €.*"),
                       L("max", "[sighs] Ich hab die Schule geschmissen und meine letzten Ersparnisse in diese Bude gesteckt.", "ICH HAB DIE *SCHULE GESCHMISSEN* UND MEIN LETZTES GELD IN DIESE BUDE GESTECKT.")]},
            {"still": "02_titel", "konto": 47.50, "tage": 7, "what": "Titel-Slam STREAMER / ODER OBDACHLOS? Max reißt die Arme hoch.",
             "sfx": [(0.0, "Kurzer Comedy-Stinger mit Gaming-Synth, 1 Sekunde, dann Bass-Drop")],
             "lines": [L("max", "[shouting] Und ich werde Streamer!", "UND ICH WERDE *STREAMER!*"),
                       L("max", "[deadpan] Oder obdachlos.", "ODER *OBDACHLOS.*")]},
            {"still": "03_bude", "konto": 47.50, "tage": 7, "what": "Zimmer-Reveal, Sticker 18 m² · 450 €. Schimmel, Matratze, Kartons.",
             "sfx": [(0.0, "Whoosh, dann trauriger Tuba-Ton (Wah-wah) kurz")],
             "lines": [L("max", "Achtzehn Quadratmeter. Vierhundertfünfzig Euro Miete. Schimmel inklusive.", "*18 M²*. *450 €* MIETE. SCHIMMEL INKLUSIVE."),
                       L("max", "[sarcastic] Mein Palast.", "MEIN *PALAST.*")]},
            {"still": "04_setup", "konto": 47.50, "tage": 7, "what": "Karton-Tisch: kaputter Laptop, Handy auf Dosen, Taschenlampe. Sticker SETUP-LEVEL 1/7.",
             "sfx": [(0.0, "Whoosh"), ("l3", "Alter Laptop-Lüfter heult kurz auf, dann Glitch-Sound")],
             "lines": [L("max", "Das ist mein Streamer-Setup. Ein Laptop von zweitausendvierzehn.", "MEIN *STREAMER-SETUP.* EIN LAPTOP VON *2014.*"),
                       L("max", "Das Handy ist die Kamera. Die Taschenlampe ist mein Ringlicht.", "DAS HANDY IST DIE KAMERA. DIE *TASCHENLAMPE* IST MEIN RINGLICHT."),
                       L("max", "[deadpan] Und der Tisch? Ein Karton.", "UND DER TISCH? EIN *KARTON.*")]},
            {"still": "05_vermieterin", "konto": 47.50, "tage": 7, "what": "Dunkle Tür, Silhouette Frau Kowalski mit Schlüsselbund. Max erstarrt.",
             "sfx": [(0.0, "Schlüsselbund klirrt, Tür quietscht"), ("l1", "Kurzer Gruselton, Streicher-Stich")],
             "lines": [L("kowalski", "[firm] Herr Berger! Die Kaution. Neunhundert Euro. Bis Freitag.", "KOWALSKI: HERR BERGER! DIE *KAUTION.* *900 €.* BIS FREITAG."),
                       L("max", "[whispers] Sie hört alles.", "SIE HÖRT *ALLES.*")]},
            {"still": "06_kaution", "konto": 47.50, "tage": 7, "what": "Karte KAUTION 900 € fällig Freitag. Rauswurf-Countdown läuft.",
             "sfx": [(0.0, "Alarm-Piepton, Stempel-Schlag"), ("l1", "Herzschlag, dumpf")],
             "lines": [L("max", "Bis Freitag. Das sind sieben Tage.", "BIS FREITAG. DAS SIND *7 TAGE.*"),
                       L("max", "[sighs] Sonst ist der Vertrag ungültig und ich bin... obdachlos.", "SONST IST DER VERTRAG UNGÜLTIG UND ICH BIN... *OBDACHLOS.*")]},
            {"still": "07_ziel", "konto": 47.50, "tage": 7, "what": "Ziel-Karte: 2.000.000 € in 100 Tagen. Der Balken ist fast leer.",
             "sfx": [(0.0, "Whoosh, dann Fanfare, die peinlich abbricht"), ("l2", "Wah-wah Posaune")],
             "lines": [L("max", "Mein Plan: Streamer werden. In hundert Tagen. Multimillionär. Zwei Millionen Euro.", "MEIN PLAN: STREAMER WERDEN. IN *100 TAGEN.* *2 MILLIONEN €.*"),
                       L("max", "[deadpan] Das ist zweiundvierzigtausend Mal mehr als ich habe.", "DAS IST *42.000-MAL* MEHR ALS ICH HABE."),
                       L("max", "Mathe war nie mein Fach.", "*MATHE* WAR NIE MEIN FACH.")]},
            {"still": "08_regeln", "konto": 47.50, "tage": 7, "what": "Regelkarte: Like 1 €, Kommentar 2 €, Teilen 5 €, Follower 10 €.",
             "sfx": [(0.0, "Whoosh"), ("l1", "Kassen-Cha-Ching"), ("l2", "Kassen-Cha-Ching"), ("l3", "Kassen-Cha-Ching"), ("l4", "Großes Cha-Ching mit Münzregen")],
             "lines": [L("max", "Und ihr seid mein Gehalt.", "UND IHR SEID *MEIN GEHALT.*"),
                       L("max", "Ein Like ist ein Euro. Ein Kommentar zwei. Teilen fünf.", "EIN *LIKE* = *1 €.* KOMMENTAR = *2 €.* TEILEN = *5 €.*"),
                       L("max", "[laughs] Ein Follower zehn!", "EIN *FOLLOWER* = *10 €!*")]},
            {"still": "09_live", "konto": 47.50, "tage": 7, "what": "Erster Stream. LIVE-Badge, 1 Zuschauer. Laptop ruckelt.",
             "sfx": [(0.0, "Twitch-ähnlicher Live-Start-Jingle, leise"), ("l1", "Glitch / Ruckeln, Lüfter heult")],
             "lines": [L("max", "[nervous] Mein erster Stream. Ich bin live!", "MEIN *ERSTER STREAM.* ICH BIN *LIVE!*"),
                       L("max", "Ein Zuschauer. Das ist ein Anfang.", "*EIN* ZUSCHAUER. DAS IST EIN ANFANG.")]},
            {"still": "10_chat", "konto": 47.50, "tage": 7, "what": "Chat: bot_7731, Oma_Inge_62, Troll_Tom.",
             "sfx": [(0.0, "Chat-Ploppen, drei kurze Pings"), ("l2", "Trauriger Tuba-Ton")],
             "lines": [L("max", "[sighs] Der erste ist ein Bot. Der zweite will, dass ich aufgebe.", "DER ERSTE IST EIN *BOT.* DER ZWEITE WILL, DASS ICH *AUFGEBE.*"),
                       L("max", "Und der dritte ist meine Nachbarin.", "UND DER DRITTE IST MEINE *NACHBARIN.*")]},
            {"still": "11_cliff", "konto": 47.50, "tage": 6, "what": "Zähler springt auf 6 Tage. Max panisch, Zuschauer-Sticker 3.",
             "sfx": [(0.0, "Uhr tickt laut, Sekundenzeiger"), ("l1", "Alarm-Stinger")],
             "lines": [L("max", "[nervous] Ich brauche Geld. Sofort.", "ICH BRAUCHE *GELD.* *SOFORT.*"),
                       L("max", "Neunhundert Euro. Sechs Tage.", "*900 €.* *6 TAGE.*")]},
            {"still": "12_ab", "konto": 47.50, "tage": 6, "what": "A/B-Karte.",
             "sfx": [(0.0, "Whoosh, Trommelwirbel kurz")],
             "lines": [L("max", "Ihr entscheidet. A: ein zwölf-Stunden-Marathon-Stream. B: Ich breche in den Chat vom größten Streamer der Stadt ein.", "*A:* 12-STUNDEN-MARATHON-STREAM. *B:* ICH BRECHE IN *KAIS CHAT* EIN."),
                       L("max", "Schreibt A oder B in die Kommentare. Und teilt das Video, das sind fünf Euro für mich!", "SCHREIBT *A* ODER *B.* TEILEN = *5 €!*")]},
        ],
        "musik": "Lo-Fi-Beat mit Gaming-Synth, 105 BPM, leicht schief und komisch, leise (-22 dB), loopbar, 90 Sekunden",
        "caption": "Max (19) hat die Schule geschmissen, 47,50 € übrig und in 7 Tagen muss die Kaution (900 €) bezahlt sein. 😱\n♥ 1 Like = 1 € · ✎ 1 Kommentar = 2 € · ➤ 1 Teilen = 5 € · ★ 1 Follower = 10 €\nSchreib A oder B in die Kommentare! (Kein echtes Geld, reine Comic-Story)\n#streameroderobdachlos #twitch #streamer #storytime #comic #fyp #viral #obdachlos #millionär",
        "pinned": "A oder B? 👇 A = 12-Stunden-Marathon-Stream · B = In Kais Chat einbrechen. Teilen = 5 €, Follower = 10 €!",
    }


def get(tag):
    return {1: tag1}[tag]()
