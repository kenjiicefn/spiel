# -*- coding: utf-8 -*-
"""v1.16: (1) Prioritaet-A-Saetze aus lines5.src.json, (2) 30 neue Entscheidungen (dq43..dq72, dr43A|B..dr72A|B).
Schreibt decisions.json (haengt an), lines6.src.json und die Aufnahmetexte raw6_max<n>.txt/.order.json. Keine API-Aufrufe."""
import json, os, re
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
# (Titel, A-Label,(gain,loss,rauswurf,chance), B-Label,(...), dq, drA, drB)
D = [
("Max sammelt Pfandflaschen im Park.", "Den ganzen Tag sammeln", (45,0,-4,90), "Nur eine Runde drehen", (15,0,2,100),
 "Pfandflaschen im Park! A: den ganzen Tag sammeln. B: nur eine Runde.", "Mein Rücken protestiert, mein Beutel klirrt.", "Eine Runde, dann Sofa. Mein Rücken lächelt."),
("Max' Handy-Akku ist fast leer.", "Im Café laden", (0,5,-2,100), "Offline bleiben", (0,0,4,100),
 "Mein Akku stirbt! A: im Café laden. B: offline bleiben.", "Café, Steckdose, ein Wasser. Gerettet.", "Offline! Ich rede einfach mit der Wand."),
("Mama bittet Max, ihren Kuchen zum Nachbarn zu bringen.", "Brav hintragen", (10,0,-8,100), "Selbst aufessen", (0,0,16,100),
 "Mamas Kuchen soll zum Nachbarn. A: brav hintragen. B: selbst aufessen.", "Kuchen geliefert, ohne zu probieren. Fast.", "Der Kuchen ist weg. Mama darf es nie erfahren."),
("Max könnte in der Fußgängerzone Gitarre spielen.", "Loslegen", (70,0,-2,70), "Lieber zuhause üben", (0,0,-3,100),
 "Gitarre in der Fußgängerzone! A: loslegen. B: zuhause üben.", "Drei Akkorde, ein Hut, großes Kino.", "Zuhause üben. Die Nachbarn schweigen tapfer."),
("Über Nacht hat es geschneit.", "Gehwege schippen", (50,0,-5,90), "Im Bett bleiben", (0,0,8,100),
 "Schnee überall! A: Gehwege schippen. B: im Bett bleiben.", "Schaufel raus. Ich bin ein Wintersportler.", "Bett! Der Schnee läuft mir nicht weg."),
("Max' Fahrrad hat einen Platten.", "Selbst flicken", (0,10,3,60), "Zu Fuß gehen", (0,0,5,100),
 "Platter Reifen! A: selbst flicken. B: zu Fuß gehen.", "Flicken, pumpen, beten.", "Zu Fuß. Meine Schuhe haben es nicht anders verdient."),
("Max hat Zahnschmerzen.", "Zum Zahnarzt", (0,120,-8,100), "Hausmittel probieren", (0,10,10,40),
 "Zahnschmerzen! A: zum Zahnarzt. B: Hausmittel probieren.", "Zahnarzt. Teuer, aber der Zahn schweigt.", "Nelkenöl und Hoffnung. Mutig und dumm."),
("Frau Berger sucht jemanden zum Fensterputzen.", "Für 40 Euro putzen", (40,0,-5,100), "Mehr verlangen: 70 Euro", (70,10,6,45),
 "Frau Berger will saubere Fenster. A: vierzig Euro nehmen. B: siebzig verlangen.", "Fenster blitzblank. Ich sehe sogar mich.", "Siebzig! Mal sehen, ob Frau Berger lacht."),
("Mamas Geburtstag steht an.", "Blumen kaufen", (0,25,-14,100), "Selbst gemalte Karte", (0,0,-6,80),
 "Mama hat Geburtstag! A: Blumen kaufen. B: Karte selbst malen.", "Blumen! Mama weint, ich auch ein bisschen.", "Meine Karte: ein Strichmännchen mit Herz."),
("Der Handyvertrag läuft aus.", "Neuen Vertrag abschließen", (0,60,4,100), "Prepaid nehmen", (0,20,-2,100),
 "Der Handyvertrag endet! A: neuer Vertrag. B: Prepaid.", "Neuer Vertrag. Das Kleingedruckte lese ich morgen.", "Prepaid. Kein Vertrag, keine Überraschungen."),
("Max entdeckt einen Sessel am Sperrmüll.", "Aufpolieren und verkaufen", (40,0,6,70), "Liegen lassen", (0,0,-2,100),
 "Ein Sessel am Sperrmüll! A: aufpolieren und verkaufen. B: liegen lassen.", "Der Sessel glänzt. Fast wie ein Möbelhaus.", "Liegen lassen. Mama hätte ihn sowieso gesehen."),
("Mitten im Stream fällt der Strom aus.", "Im Dunkeln weitermachen", (30,0,5,50), "Kerzen und Pause", (0,5,-3,100),
 "Stromausfall im Stream! A: im Dunkeln weitermachen. B: Kerzen und Pause.", "Taschenlampe im Gesicht. Gruselig, aber spannend.", "Kerzen an, Pause. Sehr romantisch, leider allein."),
("Max verpasst den letzten Bus.", "Taxi nehmen", (0,40,-2,100), "Nach Hause laufen", (0,0,3,100),
 "Letzter Bus weg! A: Taxi nehmen. B: nach Hause laufen.", "Taxi! Der Fahrer kennt jetzt meine ganze Geschichte.", "Ich laufe. Zehntausend Schritte, gratis."),
("Max' Haare sehen wild aus.", "Zum Friseur", (0,35,-4,100), "Selbst schneiden", (0,0,8,40),
 "Meine Haare! A: zum Friseur. B: selbst schneiden.", "Friseur! Jetzt sehe ich fast seriös aus.", "Selbst geschnitten. Ich nenne es Kunst."),
("Max hat ein Vorstellungsgespräch in der Bäckerei.", "Pünktlich hingehen", (80,0,-8,70), "Lieber ausschlafen", (0,0,12,100),
 "Vorstellungsgespräch in der Bäckerei! A: pünktlich hingehen. B: ausschlafen.", "Ich rieche nach Brötchen. Das muss ein Zeichen sein.", "Ausgeschlafen und arbeitslos. Hauptsache fit."),
("Das Nachbarskind braucht Nachhilfe in Mathe.", "Nachhilfe geben", (45,0,-4,85), "Zugeben, dass Max es selbst nicht kann", (0,0,2,100),
 "Das Nachbarskind braucht Mathe-Nachhilfe. A: helfen. B: ehrlich zugeben, dass ich es nicht kann.", "Eins plus eins ist zwei. Ich bin ein Genie.", "Ehrlichkeit! Mathe war schon immer mein Feind."),
("Mama kauft ein Regal zum Selbstaufbauen.", "Nach Anleitung bauen", (20,0,-6,65), "Ohne Anleitung bauen", (0,0,10,35),
 "Ein Regal zum Selbstaufbauen! A: nach Anleitung. B: ohne Anleitung.", "Das Regal steht. Es sind sogar keine Schrauben übrig.", "Ohne Anleitung! Das Regal hat jetzt Charakter."),
("Ein Café sucht Auftritte für den Comedy-Abend.", "Auftreten", (90,0,4,50), "Lieber zuschauen", (0,10,-2,100),
 "Comedy-Abend im Café! A: selbst auftreten. B: zuschauen.", "Ich war lustig. Die Kaffeemaschine hat gelacht.", "Zuschauen. Zuschauen ist auch Kunst."),
("Ein Lieferdienst sucht Fahrer für den Abend.", "Abend-Schicht fahren", (60,0,-5,90), "Lieber streamen", (40,0,3,70),
 "Der Lieferdienst sucht Fahrer! A: Schicht fahren. B: lieber streamen.", "Pedale treten, Burger bringen. Ich bin der Burger-Bote.", "Streamen! Da liefere ich Unterhaltung."),
("Max sieht eine Sonnenbrille im Schaufenster.", "Kaufen", (0,90,6,100), "Vorbeigehen", (0,0,-3,100),
 "Eine coole Sonnenbrille! A: kaufen. B: vorbeigehen.", "Sonnenbrille auf. Jetzt bin ich ein Star. Nachts.", "Vorbeigehen. Mein Konto atmet auf."),
("Das Restaurant sucht jemanden zum Abwaschen.", "Abwaschen", (55,0,-4,95), "Lieber Pause machen", (0,0,6,100),
 "Das Restaurant sucht Tellerwäscher! A: abwaschen. B: Pause machen.", "Berge von Tellern. Aber ich bin der Boss der Spüle.", "Pause! Die Teller laufen mir nicht weg."),
("Eine streunende Katze folgt Max nach Hause.", "Reinlassen", (0,15,12,100), "Draußen füttern", (0,10,-4,100),
 "Eine Katze folgt mir! A: reinlassen. B: draußen füttern.", "Die Katze ist drin. Mama weiß es noch nicht.", "Draußen füttern. Die Katze schmatzt zufrieden."),
("Mama sagt: Die Wäsche muss heute noch gewaschen werden.", "Sofort waschen", (0,5,-10,100), "Später machen", (0,0,14,100),
 "Berge von Wäsche! A: sofort waschen. B: später machen.", "Wäsche gewaschen. Ich bin ein Haushaltsprofi.", "Später. Die Socken können warten."),
("Beim Stadtfest weist Max Autos in Parklücken.", "Mitmachen", (50,0,2,70), "Lieber das Fest genießen", (0,15,-2,100),
 "Stadtfest! A: Autos einweisen. B: Fest genießen.", "Ich winke Autos ein. Ich bin ein Verkehrsprofi.", "Bratwurst statt Verkehr. Gute Wahl."),
("Max backt Pfannkuchen für den Flohmarkt.", "Verkaufen", (80,20,-2,70), "Alle selbst essen", (0,0,4,100),
 "Pfannkuchen für den Flohmarkt! A: verkaufen. B: selbst essen.", "Alle weg! Mein Stand duftet nach Erfolg.", "Alle selbst gegessen. Ich bereue nichts."),
("Der Opa nebenan braucht Hilfe im Garten.", "Rasen mähen", (40,0,-6,100), "Im Liegestuhl zuschauen", (0,0,5,100),
 "Der Opa braucht Hilfe im Garten! A: Rasen mähen. B: im Liegestuhl zuschauen.", "Rasen gemäht. Ich fühle mich wie ein Gärtner.", "Liegestuhl! Der Opa schaut etwas streng."),
("Max könnte früh morgens Zeitungen austragen.", "Um fünf Uhr aufstehen", (45,0,-5,95), "Ausschlafen", (0,0,4,100),
 "Zeitungen austragen! A: um fünf aufstehen. B: ausschlafen.", "Um fünf! Selbst die Vögel sind noch müde.", "Ausschlafen. Die Zeitung ist ohnehin von gestern."),
("Der Kühlschrank brummt und kühlt nicht mehr.", "Reparieren lassen", (0,70,-4,100), "Alles schnell aufessen", (0,0,8,100),
 "Der Kühlschrank ist kaputt! A: reparieren lassen. B: alles aufessen.", "Repariert! Meine Butter freut sich.", "Alles aufgegessen. Mein Bauch ist ein Kühlschrank."),
("Die Nachbarn feiern bis drei Uhr nachts.", "Höflich klopfen", (0,0,-2,70), "Einfach mitfeiern", (0,25,10,90),
 "Die Nachbarn feiern laut! A: höflich klopfen. B: mitfeiern.", "Ich klopfe höflich. Die Musik wird leiser. Fast.", "Mitgefeiert! Morgen früh bereue ich alles."),
("In der Kneipe ist Karaoke-Abend.", "Mitsingen", (40,0,5,60), "Nur klatschen", (0,0,-2,100),
 "Karaoke-Abend! A: mitsingen. B: nur klatschen.", "Ich singe. Die Gläser zittern, das Publikum auch.", "Klatschen. Das kann ich perfekt."),
]
assert len(D) == 30
# ---- Entscheidungen anhaengen ----
dp = os.path.join(ROOT, "decisions.json"); dec = json.load(open(dp, encoding="utf-8"))
have = {x["title"] for x in dec}; base = len(dec)
if D[0][0] not in have:
    for t, al, a, bl, b, *_ in D:
        k = ("gain", "loss", "rauswurf", "chance")
        dec.append({"title": t, "a": dict(label=al, **dict(zip(k, a))), "b": dict(label=bl, **dict(zip(k, b)))})
    json.dump(dec, open(dp, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    base = len(dec) - 30
else:
    base = [x["title"] for x in dec].index(D[0][0])
assert base == 42, base
# ---- Quelle + Aufnahmen ----
md = open(os.path.join(ROOT, "SATZLISTE-NEU.md"), encoding="utf-8").read()
catsA = re.findall(r"### `([a-z_0-9]+)` · Priorität A", md)
s5 = json.load(open(os.path.join(HERE, "lines5.src.json"), encoding="utf-8"))["max"]
flat = [(c, int(i), t) for c in catsA for i, t in s5[c].items()]
src = {"max": {}}
for c, i, t in flat: src["max"].setdefault(c, {})[str(i)] = t
for n, (_, _, _, _, _, q, ra, rb) in enumerate(D, base + 1):
    for c, t in ((f"dq{n}", q), (f"dr{n}A", ra), (f"dr{n}B", rb)):
        src["max"].setdefault(c, {})["0"] = t; flat.append((c, 0, t))
json.dump(src, open(os.path.join(HERE, "lines6.src.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
recs, cur, n = [], [], 0
for c, i, t in flat:
    if cur and n + len(t) + 2 > 950: recs.append(cur); cur, n = [], 0
    cur.append((c, i, t)); n += len(t) + 2
if cur: recs.append(cur)
for k, rec in enumerate(recs, 1):
    open(os.path.join(HERE, f"raw6_max{k}.txt"), "w", encoding="utf-8").write("\n\n".join(t for _, _, t in rec))
    json.dump([[c, i] for c, i, _ in rec], open(os.path.join(HERE, f"raw6_max{k}.order.json"), "w"))
tA = sum(len(t) for c, i, t in flat if not re.match(r"d[qr]\d", c)); tD = sum(len(t) for c, i, t in flat if re.match(r"d[qr]\d", c))
sepcost = sum(len("\n\n".join(t for _, _, t in r)) for r in recs)
print("A:", sum(1 for c, i, t in flat if not re.match(r"d[qr]\d", c)), "Saetze", tA, "Zeichen | Entscheidungen: 90 Saetze", tD, "Zeichen | Batches", len(recs), "| gesendet (mit Trennern):", sepcost, "| max Zeile dq:", max(len(t) for c,i,t in flat if c.startswith('dq')))
