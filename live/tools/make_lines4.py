# -*- coding: utf-8 -*-
"""Satzliste Version 1.11 (Kauf-Saetze je Ziel, Aufforderungen, Tageszeit, Tagesform, Meilensteine, ...).
Schreibt lines4.src.json, raw4_max1.txt/raw4_max2.txt (Aufnahmetexte) und raw4_max*.order.json. Rechnet die Zeichen (= Credits)."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
L = {
 # Kauf-Satz je Ziel (Kategorie buy_<id>)
 "buy_kaffee": ["Kaffee! Endlich bin ich wach. Danke euch."],
 "buy_pizza": ["Pizza! Mit extra Käse. Ihr seid die Besten."],
 "buy_stativ": ["Ein Stativ! Jetzt wackelt das Bild nicht mehr."],
 "buy_ringlicht": ["Das Ringlicht! Jetzt sehe ich aus wie ein Star."],
 "buy_kopfhoerer": ["Neue Kopfhörer! Ich höre euch jetzt gestochen scharf."],
 "buy_webcam": ["Eine Webcam! Ab jetzt in richtig scharf."],
 "buy_miete": ["Miete bezahlt! Mama, ich lebe noch hier!"],
 "buy_tastatur": ["Die Gaming-Tastatur! Sie leuchtet in allen Farben."],
 "buy_monitor": ["Ein Monitor! Ich sehe endlich alles groß."],
 "buy_schreibtisch": ["Ein richtiger Schreibtisch! Ich komme mir vor wie ein Chef."],
 "buy_mikro": ["Das neue Mikro! Ab jetzt klinge ich wie ein Profi."],
 "buy_stuhl": ["Der Gaming-Stuhl! Mein Rücken sagt Danke."],
 "buy_kamera": ["Eine echte Kamera! Jetzt wird das richtig Kino."],
 "buy_pc": ["Der Gaming-PC! Der Lüfter klingt wie ein Düsenjet."],
 "buy_studio": ["Mein eigenes Studio! Ich fasse es nicht."],
 "buy_auto": ["Ein Auto! Mama will sofort mitfahren."],
 "buy_wohnung": ["Meine eigene Wohnung! Mama, ich ziehe aus!"],
 "buy_sportwagen": ["Ein Sportwagen! Mama, schnall dich an!"],
 "buy_villa": ["Eine Villa! Karl, die Pflanze, bekommt ein eigenes Zimmer."],
 # nach dem Kauf / Regal
 "goal_next": ["Weiter geht's! Das nächste Ding steht schon auf meiner Wunschliste.", "Das Regal wird voller. Mama schüttelt den Kopf.", "Ein Ding weniger auf der Wunschliste. Der Rest wartet."],
 "regal_hint": ["Schaut auf mein Regal! Da steht alles, was ihr mir gekauft habt.", "Das Regal gehört euch. Jedes Ding da habt ihr möglich gemacht.", "Seht ihr die leeren Plätze im Regal? Die füllen wir noch."],
 # Aufforderungen
 "cta_like": ["Tippt auf den Bildschirm! Jedes Like füllt mein Konto.", "Habt ihr schon geliked? Das kostet nichts und hilft mir sehr.", "Likes, Likes, Likes! Ich brauche jeden einzelnen.", "Wenn dir der Live gefällt, gib ein Like. Das war's schon.", "Tippt doppelt aufs Bild, das ist ein Like für Max!", "Ein Like geht schnell, aber es hilft mir lange.", "Mein Herz-Zähler wartet auf euch. Tippt auf das Herz!"],
 "cta_follow": ["Folgt mir! Dann verpasst ihr keinen Live und mein Konto freut sich.", "Du bist noch nicht dabei? Drück auf Folgen, ich warte.", "Ein Follower ist ein Freund. Ein Freund hilft beim Reichwerden.", "Kleiner Klick, große Wirkung: Folgen!", "Folgen nicht vergessen. Mama sagt, das gehört sich so.", "Neu hier? Dann drück oben auf Folgen. Danke!", "Wer folgt, ist beim nächsten Live sofort wieder dabei."],
 "cta_share": ["Teilt den Live mit einem Freund. Das bringt mir richtig viel.", "Kennt ihr jemanden, der Entscheidungen liebt? Schickt ihm den Live!", "Teilen hilft doppelt: Ich bekomme Geld und neue Zuschauer.", "Ein Klick auf Teilen, und der Live landet bei euren Freunden.", "Teilen ist die beste Werbung. Und sie kostet nichts."],
 "cta_gift": ["Ihr müsst nicht liken oder folgen. Ein Geschenk allein reicht schon.", "Jedes Geschenk landet als Geld auf meinem Konto.", "Eine Rose ist ein kleiner Schritt zum nächsten Ziel.", "Du willst helfen? Schick ein Geschenk, mehr brauchst du nicht.", "Geschenke machen mich sprachlos. Na gut, fast.", "Auch ein kleines Geschenk bringt mich weiter. Jeder Euro zählt.", "Kein Like, kein Folgen, nur ein Geschenk? Geht auch. Danke!"],
 "cta_vote": ["Schreibt A oder B in den Chat. Ihr bestimmt, was passiert!", "Nicht nur zuschauen! Stimmt ab, euer Wort zählt.", "Jede Stimme zählt, auch die einzelne. Tippt A oder B!"],
 # Tageszeit und Live-Dauer
 "greet_morning": ["Guten Morgen! Wer ist schon so früh wach? Ich brauche Kaffee.", "Morgens im Live? Ihr seid verrückt. Ich liebe es."],
 "greet_day": ["Guten Tag, ihr Lieben! Schön, dass ihr mitten am Tag da seid.", "Mittagspause? Perfekt, dann entscheidet ihr gleich mit."],
 "greet_evening": ["Guten Abend! Der perfekte Moment für ein paar Entscheidungen.", "Feierabend, Leute! Setzt euch hin, jetzt wird es spannend."],
 "greet_night": ["Es ist spät und wir sind immer noch da. Respekt, Nachteulen!", "Mitternachts-Live! Mama schläft, ich entscheide in Ruhe."],
 "live_30": ["Eine halbe Stunde schon! Die Zeit fliegt mit euch."],
 "live_60": ["Eine ganze Stunde! Danke, dass ihr bleibt."],
 "live_120": ["Zwei Stunden live! Ich bin heiser, aber glücklich."],
 # Tagesform
 "mood_gut": ["Heute bin ich in Topform. Ich spüre es, heute klappt alles.", "Gute Laune heute! Sogar Karl, die Pflanze, sieht glücklich aus.", "Ich habe heute richtig Lust auf Risiko. Gebt mir Entscheidungen!", "Heute fühle ich mich wie ein Millionär. Fast.", "Ich singe heute unter der Dusche. Die Nachbarn leiden."],
 "mood_muede": ["Ich bin heute so müde. Ich glaube, ich habe im Stehen geschlafen.", "Noch ein Kaffee, dann bin ich bei euch. Vielleicht.", "Meine Augen sind zu, aber mein Mund redet weiter.", "Wenn ich gleich A schreie, obwohl B gemeint war, bin ich müde.", "Ich gähne gleich ins Mikro. Entschuldigung."],
 "mood_hungrig": ["Mein Magen knurrt lauter als das Mikro. Ich brauche Pizza.", "Ich habe heute noch nichts gegessen. Außer Hoffnung.", "Wer schickt mir eine Rose für eine Pizza? Ich frage nur so.", "Ich träume heute nur von Nudeln und Geld.", "Mein Kühlschrank hat nur Licht. Das Licht ist gut."],
 "mood_nervoes": ["Ich bin heute nervös. Mama hat gestern so komisch geschaut.", "Mein Herz klopft. Eine falsche Entscheidung, und der Koffer steht draußen.", "Bitte entscheidet heute weise. Ich habe schwache Nerven.", "Ich zittere ein bisschen. Das ist bestimmt der Kaffee.", "Ich kaue schon an den Nägeln. Und an der Tastatur."],
 # Meilensteine, Top-Spender, Stille, Wunschliste, Mini-Event
 "milestone_100": ["Hundert Euro! Das ist mehr, als ich je gespart habe."],
 "milestone_1000": ["Tausend Euro auf dem Konto! Ich muss mich setzen."],
 "milestone_10000": ["Zehntausend Euro! Wer hätte das gedacht, ich nicht."],
 "milestone_100000": ["Hunderttausend Euro! Mama, du glaubst es nicht!"],
 "milestone_1000000": ["Eine Million! Ich bin offiziell Millionär! Fast."],
 "topdonor_new": ["Ein neuer Spitzenreiter! Der Thron hat einen neuen Besitzer.", "Überholt! Du bist jetzt mein größter Fan.", "Da hat jemand den Spitzenplatz geklaut. Glückwunsch!"],
 "quiet": ["Hallo? Ist da jemand? Ich rede mit mir selbst.", "Es ist so still. Sogar Karl sagt nichts.", "Schreibt irgendwas in den Chat. Ein A reicht schon.", "Ich höre nur mein eigenes Echo. Jemand da?", "Wenn niemand schreibt, entscheide ich alles selbst. Das will keiner."],
 "wish_start": ["Wunschliste! Was soll ich als Nächstes kaufen? A oder B?", "Ihr bestimmt mein Shopping! Welches Ding soll ich zuerst holen?", "Einkaufsbummel! Zwei Dinge stehen zur Wahl. Ihr entscheidet."],
 "wish_result": ["Das nehme ich! Jetzt muss nur noch das Geld reichen.", "Entschieden! Dafür wird jetzt gespart.", "Gute Wahl, ich hatte da schon ein Auge drauf."],
 "event_start": ["Doppel-Minute! Eine Minute lang zählt alles doppelt!", "Achtung, Doppel-Minute! Jetzt zählt jede Hilfe zweimal!", "Alles zählt doppelt! Schnell, solange die Minute läuft!"],
 "event_end": ["Die Doppel-Minute ist vorbei. Danke für eure Hilfe!", "Vorbei! Das war eine Minute voller Geld."],
}
flat = [(c, i, t) for c, ls in L.items() for i, t in enumerate(ls)]
# Aufnahmen: Server-Zeitlimit ca. 30 s je Anfrage -> Stuecke bis ca. 950 Zeichen
CH = 950
recs, cur, n = [], [], 0
for c, i, t in flat:
    if cur and n + len(t) + 2 > CH: recs.append(cur); cur, n = [], 0
    cur.append((c, i, t)); n += len(t) + 2
if cur: recs.append(cur)
# bestehende Kategorien (topdonor_new) bekommen Indizes ab 10, damit Dateinamen nicht kollidieren
def idx(c, i): return i + 10 if c == "topdonor_new" else i
for n, rec in enumerate(recs, 1):
    open(os.path.join(HERE, f"raw4_max{n}.txt"), "w", encoding="utf-8").write("\n\n".join(t for _, _, t in rec))
    json.dump([[c, idx(c, i)] for c, i, _ in rec], open(os.path.join(HERE, f"raw4_max{n}.order.json"), "w"))
src = {"max": {c: {} for c in L}}
for c, ls in L.items():
    for i, t in enumerate(ls): src["max"][c][str(idx(c, i))] = t
json.dump(src, open(os.path.join(HERE, "lines4.src.json"), "w"), ensure_ascii=False, indent=1)
print("Saetze:", len(flat), "| Zeichen Text:", sum(len(t) for _, _, t in flat), "| mit Trenner je Aufnahme:", [len(open(os.path.join(HERE, f'raw4_max{n}.txt'), encoding='utf-8').read()) for n in range(1, len(recs) + 1)])
