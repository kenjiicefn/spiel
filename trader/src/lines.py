# -*- coding: utf-8 -*-
"""Sprechtexte Tag 1 (Zahlen ausgeschrieben, [Tags] = Regieanweisung fuer die Stimme).
cap = Untertitel (Ziffern erlaubt), *Wort* = Hervorhebung."""

VOICES = {   # ElevenLabs voice_ids aus proj/voices.json
    "nico": "FQbXYdGaLb8D5OEvWxL1",     # Stimme "Max" (Wunsch des Nutzers fuer die Hauptfigur)
    "kessler": "osOSBU32DbajVf80ognH",  # Stimme "Mama" (Vermieterin)
    "guru": "ihKzzfFLm4ZDK1z8S8Gq",     # Stimme "Harry Prime" (Trading-Guru im Handy-Clip)
}
MODEL = "eleven_v4"

LINES = [
 ("n01", "nico", "[nervous] Siebenundvierzig Euro dreißig. Das ist alles, was ich noch habe.",
         "*47,30 €*. DAS IST ALLES, WAS ICH NOCH HABE."),
 ("n02", "nico", "[whispers] Und gleich klopft jemand an die Tür.",
         "UND GLEICH KLOPFT JEMAND AN DIE *TÜR*."),
 ("k01", "kessler", "Nico! Machen Sie auf! Ich weiß, dass Sie da sind!",
         "FRAU KESSLER: NICO! MACHEN SIE AUF! ICH WEISS, DASS SIE DA SIND!"),
 ("n03", "nico", "[whispers] Frau Kessler. Die Vermieterin.",
         "FRAU KESSLER. DIE *VERMIETERIN*."),
 ("k02", "kessler", "Drei Monate Miete offen. Zwölfhundertsechzig Euro. Sie haben hundert Tage. Dann stehen Ihre Koffer auf der Straße.",
         "DREI MONATE MIETE OFFEN. *1.260 €*. SIE HABEN *100 TAGE*. DANN STEHEN IHRE KOFFER AUF DER STRASSE."),
 ("n04", "nico", "[nervous] Hundert Tage. Zwölfhundertsechzig Euro. Und ich habe siebenundvierzig.",
         "*100 TAGE*. 1.260 €. UND ICH HABE *47*."),
 ("n05", "nico", "[excited] Aber ich hab einen Plan. Ich werde Trader. Mit meinem letzten Geld, nur mit dem Handy.",
         "ABER ICH HAB EINEN PLAN. ICH WERDE *TRADER*. MIT MEINEM LETZTEN GELD."),
 ("n06", "nico", "Das Ziel: in hundert Tagen Multimillionär. Sonst lande ich auf der Straße.",
         "DAS ZIEL: IN 100 TAGEN *MULTIMILLIONÄR*. SONST LANDE ICH AUF DER STRASSE."),
 ("n07", "nico", "[fast] Und ihr entscheidet jeden Trade. Am Ende jeder Folge: A oder B in die Kommentare.",
         "UND *IHR* ENTSCHEIDET JEDEN TRADE. A ODER B IN DIE KOMMENTARE."),
 ("n08", "nico", "Die Regeln für mein Story-Geld: Ein Like ein Euro, ein Kommentar zwei, Teilen fünf, ein Follower zehn. Alles nur Spielgeld, aber es zählt in meiner Geschichte.",
         "1 LIKE = 1 €. 1 KOMMENTAR = 2 €. TEILEN = 5 €. FOLLOWER = 10 €. *ALLES SPIELGELD*."),
 ("n09", "nico", "[nervous] Okay. Erstmal gucken, was die Trading-App so kann.",
         "OKAY. ERSTMAL GUCKEN, WAS DIE *TRADING-APP* KANN."),
 ("g01", "guru", "Hey Leute, Marco Moon hier! Ich war pleite und bin in sieben Tagen Millionär geworden! Mein Geheimkurs kostet nur neunhundert Euro!",
         "MARCO MOON: ICH WAR PLEITE UND BIN IN *7 TAGEN MILLIONÄR* GEWORDEN! MEIN GEHEIMKURS KOSTET NUR 900 €!"),
 ("n10", "nico", "[sighs] Neunhundert Euro für einen Kurs? Dann bin ich ja noch ärmer. Nein danke.",
         "900 € FÜR EINEN KURS? DANN BIN ICH JA NOCH *ÄRMER*. NEIN DANKE."),
 ("n11", "nico", "[excited] Moment. Was ist das? Bonki. Ein Meme-Coin. Plus vierhundertzwölf Prozent heute!",
         "MOMENT. WAS IST DAS? *BONKI*. EIN MEME-COIN. *+412 %* HEUTE!"),
 ("n12", "nico", "[nervous] Der Chart geht senkrecht nach oben. Das kann doch nur gut gehen. Oder? Oder doch nicht?",
         "DER CHART GEHT SENKRECHT NACH OBEN. DAS KANN DOCH NUR GUT GEHEN. *ODER?*"),
 ("n13", "nico", "Erster Trade. Option A: dreißig Euro in Bonki. Hohes Risiko. Entweder fett Gewinn, oder alles weg und die Vermieterin freut sich.",
         "*A*: 30 € IN BONKI. HOHES RISIKO. ENTWEDER FETT GEWINN ODER ALLES WEG."),
 ("n14", "nico", "Option B: nur zehn Euro und erstmal üben. Kleiner Gewinn oder kleiner Verlust. Sicher, aber langsam.",
         "*B*: NUR 10 € UND ERSTMAL ÜBEN. KLEINER GEWINN ODER KLEINER VERLUST."),
 ("k03", "kessler", "Ich höre Sie tippen, Nico! Das Geld kriege ich, so oder so!",
         "FRAU KESSLER: ICH HÖRE SIE TIPPEN, NICO! DAS GELD KRIEGE ICH, SO ODER SO!"),
 ("n15", "nico", "[fast] Schreibt A oder B in die Kommentare. Morgen seht ihr, was mit meinem Geld passiert.",
         "SCHREIBT *A* ODER *B* IN DIE KOMMENTARE. MORGEN SEHT IHR, WAS PASSIERT."),
]
