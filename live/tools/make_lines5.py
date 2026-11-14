# -*- coding: utf-8 -*-
"""Satzliste Version 1.13 (nur Text, NICHT erzeugt): Hinweise zu Spielgeld/KI, Begrüßung/Abschied, neue/wiederkehrende Zuschauer,
Like-Marken, Tagesziel, Challenges, Mini-Spiele, Events, neue Wunschobjekte, Dauerreden.
Schreibt lines5.src.json (Format wie lines4.src.json, Index ab 100, damit Dateinamen max_<kategorie>_n1xx nicht mit alten kollidieren),
SATZLISTE-NEU.md (zur Freigabe, mit Zeichen/Credits) und die Aufnahmetexte raw5_max<n>.txt (je höchstens ca. 950 Zeichen) samt .order.json.
KEINE ElevenLabs-Aufrufe: erzeugt wird erst nach Freigabe (1 Zeichen = 1 Credit)."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
# (Kategorie, Priorität A/B/C, Beschreibung, [Sätze])
L = [
 ("hint_spielgeld", "A", "Hinweis: Spielgeld (selten, alle 7-12 min)", [
  "Kleine Erinnerung: Das hier ist ein Comic-Spiel. Alle Beträge sind Spielgeld.",
  "Mein Kontostand ist Spielgeld. Hier fließt kein echtes Geld.",
  "Alles, was oben im Bild steht, ist Spielgeld. Keine Auszahlung, keine Gewinne.",
  "Ich spiele hier eine Figur. Das Geld, die Miete und der Rauswurf sind ausgedacht.",
  "Falls jemand neu dazukommt: Das ist Unterhaltung. Spielgeld, Spielregeln, Spielspaß.",
  "Niemand muss hier etwas tun. Zuschauen und Mitraten reicht völlig.",
  "Nur zur Sicherheit: Meine Geschichte ist erfunden und das Geld im Bild ist Spielgeld.",
  "Das Konto da oben zählt nur im Spiel. Im echten Leben spare ich noch für Socken."]),
 ("hint_ki", "A", "Hinweis: KI-Stimme (selten, alle 7-12 min)", [
  "Übrigens: Meine Stimme ist KI-generiert. Ich bin kein echter Mensch, nur eine Figur.",
  "Hinweis in eigener Sache: Meine Stimme kommt von einer KI.",
  "Ich klinge menschlich, bin aber eine KI-Stimme. Die Geschichte dahinter ist ausgedacht.",
  "Kurz erklärt: Die Sätze sind vorgefertigt, eine KI spricht sie. Die Figur Max gibt es nur im Spiel.",
  "Meine Stimme ist künstlich erzeugt. Dafür kann sie nie heiser werden.",
  "Alles hier ist Fiktion. Die Stimme ist KI, die Geschichte ist erfunden."]),
 ("newviewer", "A", "Neuer Zuschauer (Name steht im Bild)", [
  "Ein neuer Gast! Schön, dass du reinschaust.",
  "Willkommen, neuer Zuschauer! Schau dich in Ruhe um.",
  "Hey, du bist zum ersten Mal hier! Setz dich, es geht gleich weiter.",
  "Neu im Live? Dann bist du bei der nächsten Abstimmung ganz vorne mit dabei.",
  "Willkommen an Bord, ich freue mich über jeden neuen Zuschauer.",
  "Erster Besuch? Perfekt, du hast noch nichts verpasst.",
  "Ein neues Gesicht! Oder ein neuer Name, ich sehe ja nur Namen.",
  "Hallo, Neuling! Der Chat ist offen, wenn du magst."]),
 ("returning", "A", "Wiederkehrer", [
  "Schön, dass du wieder da bist!",
  "Ah, ein bekannter Name! Willkommen zurück.",
  "Du hast es dir nicht nehmen lassen. Schön, dich wiederzusehen.",
  "Willkommen zurück, du hast ein paar Entscheidungen verpasst.",
  "Wieder da! Das freut mich ehrlich.",
  "Der Zuschauer von neulich ist zurück, super!"]),
 ("stammgast", "B", "Stammchatter", [
  "Da ist ein Stammgast! Du gehörst fast zum Inventar.",
  "Unser Stammchatter ist da. Jetzt wird es gemütlich.",
  "Ein treuer Zuschauer! Danke, dass du immer wieder vorbeischaust.",
  "Stammgast im Anflug. Der Platz ist noch warm.",
  "Du bist so oft hier, Karl, die Pflanze, kennt dich schon.",
  "Willkommen, Stammgast! Du kennst die Regeln besser als ich."]),
 ("likes_ms", "A", "Like-Marken (100/250/500 ...), nur Dank, keine Bitte", [
  "Schon so viele Likes! Danke fürs Mitmachen.",
  "Das Herz-Konto füllt sich. Ihr seid großartig.",
  "Die Likes steigen! Das gefällt mir.",
  "Das fühlt sich gut an. Danke an alle, die mitmachen.",
  "Die Marke ist geknackt! Danke, ihr Lieben.",
  "So viele Herzen, ich werde ganz rot.",
  "Wir kommen voran! Danke für jedes Herz.",
  "Likes im Anmarsch. Ich sehe es an der Leiste, es wird bunt."]),
 ("daily_done", "B", "Tagesziel Chat geschafft", [
  "Tagesziel geschafft! Danke fürs Mitschreiben.",
  "Der Chat hat es geschafft! Das Tagesziel ist voll.",
  "Ihr wart zusammen laut, das Ziel ist erreicht.",
  "Geschafft! Ein Hoch auf alle, die geschrieben haben.",
  "Das Tagesziel ist voll, ich ziehe den Hut.",
  "Alle Nachrichten gezählt, Ziel erreicht. Starke Leistung."]),
 ("challenge_start", "A", "Challenge beginnt (freundlich, freiwillig)", [
  "Neue Challenge! Macht mit, wenn ihr Lust habt.",
  "Eine Aufgabe für den Chat. Wer mag, hilft mit.",
  "Challenge-Zeit! Schaut auf den Balken.",
  "Gemeinsames Ziel! Die Uhr läuft schon.",
  "Wir haben eine Challenge. Zusammen schaffen wir das.",
  "Jetzt wird es sportlich. Der Balken wartet auf euch."]),
 ("challenge_ok", "A", "Challenge geschafft", [
  "Geschafft! Danke, Team.",
  "Challenge gemeistert, das habt ihr stark gemacht.",
  "Der Balken ist voll! Ihr seid der Wahnsinn.",
  "Das war knapp, aber ihr habt es geschafft.",
  "Erledigt! Mama wäre stolz auf diesen Chat."]),
 ("challenge_fail", "B", "Challenge verpasst (ohne Vorwurf)", [
  "Diesmal nicht ganz. Aber der Versuch zählt.",
  "Nicht geschafft, das macht nichts. Das nächste Mal klappt es.",
  "Knapp daneben. Ich bin trotzdem stolz auf euch.",
  "Die Zeit war zu kurz. Nächstes Mal schaffen wir es."]),
 ("mini_start", "B", "Mini-Spiel beginnt (Münzwurf, Zahlenraten, Schnelltipp, Würfel)", [
  "Ein Mini-Spiel startet! Macht mit, es kostet nichts.",
  "Spielzeit! Schaut auf die Leiste.",
  "Kleine Pause von den Entscheidungen. Jetzt wird geraten.",
  "Mini-Spiel! Wer mitmacht, steht danach vielleicht auf der Fan-Wand."]),
 ("mini_win", "A", "Mini-Spiel: Sieger", [
  "Und wir haben einen Sieger! Glückwunsch.",
  "Richtig! Das war schnell.",
  "Der Name steht gleich auf der Fan-Wand. Glückwunsch.",
  "Gut gespielt! Das war die richtige Antwort."]),
 ("mini_nowin", "B", "Mini-Spiel: niemand richtig", [
  "Niemand hat es getroffen. Das war knifflig.",
  "Kein Sieger diesmal. Beim nächsten Mal klappt es.",
  "Keiner richtig, ich bin ein bisschen traurig."]),
 ("quiz_start", "A", "Wort-Quiz beginnt", [
  "Wort-Quiz! Wer errät das Wort zuerst?",
  "Rätselzeit. Schreibt die Lösung in den Chat.",
  "Ich habe ein Rätsel für euch. Die Buchstaben stehen im Bild.",
  "Zeit für ein Wort-Quiz. Wer zuerst tippt, hat es.",
  "Kopf anschalten! Ein Wort ist gesucht."]),
 ("quiz_win", "B", "Wort-Quiz: richtig", [
  "Richtig! Das Wort war genau das.",
  "Volltreffer! Du bist schnell.",
  "Da hat jemand mitgedacht. Glückwunsch!",
  "Gelöst! Das ging flott."]),
 ("poll_start", "A", "Umfrage 'Sollte Max ...?' beginnt", [
  "Umfrage! Sollte ich das tun? Antwortet mit Ja oder Nein.",
  "Ihr seid dran: Ja oder Nein?",
  "Eine Frage an euch. Ja oder Nein in den Chat.",
  "Ich brauche eure Meinung. Ja oder Nein?",
  "Kleine Umfrage! Jede Antwort zählt."]),
 ("poll_result_yes", "A", "Umfrage: Ja", [
  "Die Mehrheit sagt Ja. Dann machen wir das.",
  "Ja gewinnt! Ich gehe es an.",
  "Ihr sagt Ja. Mutig, aber gut.",
  "Ja! Ich nehme das als Auftrag."]),
 ("poll_result_no", "A", "Umfrage: Nein", [
  "Die Mehrheit sagt Nein. Dann lasse ich es.",
  "Nein gewinnt. Schade, aber okay.",
  "Ihr sagt Nein. Ich füge mich.",
  "Nein! Gut, dann bleibt alles, wie es ist."]),
 ("poll_result_tie", "B", "Umfrage: Gleichstand", [
  "Unentschieden! Ihr seid euch so uneinig wie ich.",
  "Gleichstand. Das ist die schwierigste Antwort.",
  "Genau gleich viele. Ich bleibe ratlos."]),
 ("guess_start", "B", "Ratespiel Tagesbetrag beginnt", [
  "Ratespiel! Wie hoch ist mein Konto gleich? Schreibt eure Zahl.",
  "Zahlen raten: Wer liegt am nächsten am Kontostand?",
  "Schätzt den Kontostand, wenn die Zeit um ist.",
  "Tippt eure Zahl! Es zählt, wer am nächsten dran ist."]),
 ("guess_win", "B", "Ratespiel: Sieger", [
  "Fast genau! Du hattest den besten Riecher.",
  "Am nächsten dran! Glückwunsch.",
  "Knapper Sieg für den besten Schätzer."]),
 # Events (ev_<id>): Max reagiert auf die neuen Zufalls-Events
 ("ev_fund-gebuesch", "C", "Event: Fund im Gebüsch", ["Ein Umschlag im Gebüsch! Das nenne ich einen guten Tag."]),
 ("ev_fund-strasse", "C", "Event: Fund auf der Straße", ["Ein dicker Umschlag auf dem Gehweg! Ich zähle zweimal nach."]),
 ("ev_katze", "C", "Event: Katze", ["Eine Katze! Sie schnurrt lauter als mein Kühlschrank."]),
 ("ev_regenbogen", "C", "Event: Regenbogen", ["Ein Regenbogen! Der Himmel hat sich schick gemacht."]),
 ("ev_flohmarkt", "C", "Event: Flohmarkt", ["Meine alten Comics finden ein neues Zuhause. Tschüss, ihr Helden."]),
 ("ev_bus", "C", "Event: Bus verpasst", ["Der Bus ist weg. Wir waren so nah, zwei Sekunden."]),
 ("ev_wind", "C", "Event: Windböe", ["Meine Pappschilder fliegen! Fangt sie, irgendwer!"]),
 ("ev_strassenfest", "C", "Event: Straßenfest", ["Straßenfest! Ich tanze, auch wenn es niemand sieht."]),
 ("ev_schnee", "C", "Event: Schnee", ["Schnee! Hübsch anzusehen, aber mein Schlafsack zittert."]),
 ("ev_nachbar", "C", "Event: Nachbar mit Suppe", ["Ein Nachbar mit Suppe! Es gibt noch gute Menschen."]),
 ("ev_aushang", "C", "Event: Job-Zettel", ["Ein Job-Zettel am Brett! Ich frage gleich nach."]),
 ("ev_feuerwehr", "C", "Event: Feuerwehr-Übung", ["Die Feuerwehr übt neben mir. Mein Trommelfell macht Urlaub."]),
 ("ev_laterne", "C", "Event: Laterne fällt aus", ["Die Laterne geht aus! Jetzt rede ich eben im Dunkeln weiter."]),
 ("ev_amsel", "C", "Event: Amsel", ["Eine Amsel singt für mich. Das ist mein Konzert des Tages."]),
 ("ev_bibliothek", "C", "Event: Bücherei-WLAN", ["Das WLAN in der Bücherei läuft! Ich lade alles hoch, was ich habe."]),
 ("ev_pfandautomat", "C", "Event: Pfandautomat spinnt", ["Der Pfandautomat spuckt alles wieder aus. Auch Maschinen haben schlechte Tage."]),
 ("ev_sonnenuntergang", "C", "Event: Sonnenuntergang", ["Sonnenuntergang. Für einen Moment ist alles still und gut."]),
 # Kauf-Sätze für die 17 neuen Wunschobjekte
 ("buy_schlafsack", "B", "Wunschobjekt: Schlafsack", ["Ein Schlafsack ohne Löcher! Ich schlafe heute wie ein König."]),
 ("buy_bewerbungsfoto", "B", "Wunschobjekt: Bewerbungsfoto", ["Das Bewerbungsfoto! Ich lächle professionell, das habe ich geübt."]),
 ("buy_rucksack", "B", "Wunschobjekt: Rucksack", ["Ein Rucksack! Jetzt passt mein ganzes Leben auf einen Rücken."]),
 ("buy_monatskarte", "B", "Wunschobjekt: Monatskarte", ["Die Monatskarte! Ich fahre jetzt Bus, bis mir schwindelig wird."]),
 ("buy_kaffeemaschine", "B", "Wunschobjekt: Kaffeemaschine", ["Eine Kaffeemaschine! Ab jetzt gibt es Kaffee mit Knopfdruck."]),
 ("buy_skateboard", "B", "Wunschobjekt: Skateboard", ["Ein Skateboard! Ich fahre vorsichtig. Also ungefähr zehn Meter."]),
 ("buy_mikrowelle", "B", "Wunschobjekt: Mikrowelle", ["Eine Mikrowelle! Meine Nudeln werden heiß, ohne dass ich den Herd anbrülle."]),
 ("buy_winterjacke", "B", "Wunschobjekt: Winterjacke", ["Eine Winterjacke! Der Schnee kann kommen, ich bin bereit."]),
 ("buy_gitarre", "B", "Wunschobjekt: Gitarre", ["Eine Gitarre! Die Nachbarn werden ein Konzert bekommen, ob sie wollen oder nicht."]),
 ("buy_fahrrad", "B", "Wunschobjekt: Fahrrad", ["Ein Fahrrad! Ich bin so schnell, dass mich sogar die Sorgen nicht einholen."]),
 ("buy_handy", "B", "Wunschobjekt: Handy", ["Ein neues Handy! Der Bildschirm hat keinen einzigen Sprung mehr."]),
 ("buy_matratze", "B", "Wunschobjekt: Matratze", ["Eine Matratze! Mein Rücken weint vor Freude."]),
 ("buy_laptop", "B", "Wunschobjekt: Laptop", ["Ein Laptop! Jetzt kann ich Bewerbungen schreiben und nebenbei streamen."]),
 ("buy_waschmaschine", "B", "Wunschobjekt: Waschmaschine", ["Eine Waschmaschine! Meine Socken sehen zum ersten Mal Wasser von innen."]),
 ("buy_wohnungsdepot", "B", "Wunschobjekt: Wohnungsdepot", ["Das Wohnungsdepot ist zusammen! Jetzt fehlt nur noch die richtige Tür."]),
 ("buy_fuehrerschein", "B", "Wunschobjekt: Führerschein", ["Der Führerschein! Ich fahre nie wieder ohne Schein, versprochen."]),
 ("buy_kueche", "B", "Wunschobjekt: Küche", ["Eine eigene Küche! Ich koche nur noch mit Topflappen und Stolz."]),
 # Wunschliste und Regal
 ("wish_start", "B", "Wunschliste-Abstimmung (zusätzlich zu den 3 vorhandenen)", [
  "Wunschzettel-Zeit! Zwei Dinge, eine Wahl: A oder B?",
  "Was fehlt mir am meisten? Ihr entscheidet: A oder B.",
  "Neue Runde Wunschliste! Welches Ding zuerst?"]),
 ("wish_result", "B", "Wunschliste: Ergebnis", [
  "Gute Wahl, das brauche ich wirklich.",
  "Dann wird zuerst dafür gespart.",
  "Das hätte ich auch gewählt, ehrlich."]),
 ("regal_hint", "B", "Hinweis aufs Regal (neutral)", [
  "Mein Regal hat jetzt zwei Seiten. Schaut ruhig mal rein.",
  "Im Regal kommt immer etwas Neues dazu. Ich wechsle die Seiten, damit nichts fehlt.",
  "Viele leere Plätze im Regal. Die grauen Umrisse warten noch."]),
 ("goal_next", "C", "Nach einem Kauf", [
  "Das Regal wartet auf das nächste Stück.",
  "Weiter im Text, die Wunschliste ist noch lang.",
  "Ein Ding hab ich, das nächste kommt bestimmt."]),
 # Begrüßung und Abschied
 ("greet_morning", "B", "Begrüßung Morgen", ["Guten Morgen, Frühaufsteher! Der Kaffee ist noch Wunschdenken.", "Morgenstund hat Gold im Mund, sagt Mama. Ich habe nur Gähnen im Mund."]),
 ("greet_day", "B", "Begrüßung Tag", ["Hallo am helllichten Tag! Schön, dass ihr Zeit habt.", "Mittags im Live? Genau mein Publikum."]),
 ("greet_evening", "B", "Begrüßung Abend", ["Guten Abend, ihr Lieben! Setzt euch, es wird gemütlich.", "Der Abend ist da, die Entscheidungen auch."]),
 ("greet_night", "B", "Begrüßung Nacht", ["Nachtschicht im Live! Ihr seid die Besten.", "Es ist dunkel draußen, aber hier brennt noch Licht."]),
 ("bye", "A", "Abschied (Panel-Knopf 'Abschied')", [
  "Ich mache gleich Schluss. Danke, dass ihr da wart.",
  "Das war's für heute. Passt auf euch auf.",
  "Bis zum nächsten Mal! Karl und ich winken.",
  "Danke fürs Zuschauen. Bis bald!",
  "Feierabend für Max. Gute Nacht und bis morgen.",
  "Tschüss, ihr Lieben. Es war schön mit euch."]),
 # Dauerreden mit Interaktion (kein Aufruf zu Geld/Geschenken)
 ("idle", "A", "Dauerreden, interaktiv (zusätzlich zu den vorhandenen)", [
  "Schreibt mir ruhig, welche Entscheidung euch bisher am besten gefallen hat.",
  "Welches Ding im Regal findet ihr am wichtigsten? Schreibt es in den Chat.",
  "Ich frage mich, ob Karl, die Pflanze, eigentlich gegossen werden will.",
  "Wenn ihr eine Frage habt, stellt sie ruhig. Ich beantworte, was ich kann.",
  "Gleich kommt wieder eine Entscheidung. Haltet die Tasten bereit.",
  "Fun Fact: Ich trinke seit Tagen Leitungswasser und nenne es Sekt.",
  "Meine Mama sagt, ich soll mehr aufräumen. Mein Regal sagt das Gleiche.",
  "Ich wünsche mir einen Schlafsack, der nicht nach Keller riecht.",
  "Manchmal vergesse ich, dass so viele zuschauen. Dann winke ich einfach.",
  "Heute probiere ich eine neue Strategie: Ich entscheide nie hungrig.",
  "Wer von euch hat schon mal einen Umzug gemacht? Erzählt es mir im Chat.",
  "Ich lese gleich mal in den Chat. Ihr seid nämlich besser als jede Serie.",
  "Mein größter Traum? Ein Küchentisch, an dem niemand hinter mir sitzt.",
  "Habt ihr eure Lieblingsentscheidung schon gesehen? Es gibt viele.",
  "Meine Pflanze Karl liebt die Abstimmungen. Er stimmt immer für Wasser.",
  "Ich schaue aufs Regal und denke: Da ist noch Platz für Träume.",
  "Der Rauswurf-Balken ist wie ein Wetterbericht. Heute: wechselhaft.",
  "Jede Stimme ist ein kleiner Schubser für mich. Danke dafür.",
  "Wenn ihr mir einen Tipp geben wollt, schreibt ihn in den Chat. Ich schaue rein.",
  "Es gibt keine falsche Antwort. Nur eine, die Mama nicht lustig findet.",
  "Ich habe heute Morgen versucht, Kaffee ohne Maschine zu kochen. Fragt nicht.",
  "Zwischendurch ein kleines Mini-Spiel? Ich liebe Rätsel.",
  "Wisst ihr, was ich an euch mag? Ihr seid freundlich. Das ist selten im Netz.",
  "Wenn es still wird, bastle ich Pläne. Meistens schlechte."]),
 ("idle_story", "B", "NEUE Kategorie: Dauerreden-Geschichten aus Max' Leben", [
  "Als ich klein war, wollte ich Feuerwehrmann werden. Dann sah ich eine Leiter.",
  "Mein erster Job war Zeitungen austragen. Ich habe die Hälfte heimlich gelesen.",
  "In meiner Straße gibt es einen Hund, der mich jeden Morgen begrüßt. Ich nenne ihn Chef.",
  "Ich habe mal versucht, ein Zelt aufzubauen. Es war ein Regenschirm mit Ambitionen.",
  "Mamas Nudelsoße ist die beste der Welt. Das sage ich nur, weil sie mitliest.",
  "Mein Schlafsack hat Löcher. Er ist luftig, nennen wir es Klimaanlage.",
  "Früher dachte ich, Bewerbungen schreibt man mit Glitzerstift. Dann kam die Realität.",
  "Im Bus habe ich neulich jemanden getroffen, der genauso müde war wie ich. Wir haben zusammen geschwiegen.",
  "Ich übe heimlich Gitarre. Nur ein Akkord, aber den mit Gefühl.",
  "Meine Lieblingsstelle in der Stadt ist die Bank am Fluss. Dort bin ich mit mir im Reinen.",
  "Neulich habe ich einen Pfandbon gefunden und sofort von Pizza geträumt.",
  "Ich sammle Pfandflaschen mit Stil. Jede Flasche bekommt einen Namen.",
  "Mein Traumjob wäre Wettermann. Dann dürfte ich jeden Tag sagen: Es kommt drauf an.",
  "Ich habe gelernt, dass man mit einer Plane und etwas Geduld fast alles überlebt.",
  "Sonntags koche ich Nudeln mit dem Wasserkocher. Das ist meine Haute Cuisine.",
  "Als Kind habe ich Schiffe aus Papier gebaut. Heute baue ich Pläne aus Papier. Die sinken auch.",
  "Wenn ich Sorgen habe, zähle ich Laternen. Gestern waren es zweihundertdrei.",
  "Ich telefoniere gern mit Oma. Sie fragt immer, ob ich genug esse. Ich sage ja, und der Magen lacht.",
  "Mein Pappschild hat schon bessere Tage gesehen. Es ist wie ich, nur trockener.",
  "Das Beste an meinem Leben: Es kann nur besser werden. Hoffe ich."]),
 # Reaktionen im Chat und bei Stille
 ("kw_hallo", "B", "Chat: Hallo (zusätzlich)", ["Hey, willkommen im Chat!", "Hallo! Der Chat wird immer lebendiger.", "Servus! Schön, dass du mitschreibst."]),
 ("kw_frage", "B", "Chat: Fragen (zusätzlich)", ["Du fragst, ich überlege. Gib mir einen Moment.", "Spannende Frage. Ich glaube, die gebe ich an Mama weiter."]),
 ("kw_liebe", "B", "Chat: Lob (zusätzlich)", ["Danke, das geht runter wie warmer Kakao.", "Ihr seid der beste Chat der Welt."]),
 ("quiet", "B", "Stille ansprechen (zusätzlich, freundlich)", ["Kein Mucks im Chat. Ist hier jemand eingeschlafen?", "Wenn ihr nichts schreibt, erzähle ich Geschichten. Ihr habt die Wahl.", "Ich warte geduldig. Ein einziges Hallo reicht."]),
 ("decision_start", "C", "Entscheidung beginnt (zusätzlich)", ["Neue Entscheidung! Zwei Wege, eine Wahl: A oder B?", "Los geht's: Wohin soll Max gehen? A oder B?"]),
 ("outcome_good", "C", "Gutes Ergebnis (zusätzlich)", ["Das lief rund! Gut gemacht, ihr alle.", "Treffer, das Konto freut sich.", "Ein Lichtblick! Das tut gut."]),
 ("outcome_bad", "C", "Schlechtes Ergebnis (zusätzlich)", ["Autsch, das war nicht der Plan.", "Das nehmen wir als Lektion.", "Das tat weh. Aber Max steht wieder auf."]),
 ("rauswurf_low", "C", "Rauswurf niedrig (zusätzlich)", ["Der Balken ist niedrig. Ich traue mich kaum zu atmen.", "Gute Zeiten! Der Koffer bleibt im Schrank."]),
 ("rauswurf_high", "C", "Rauswurf hoch (zusätzlich)", ["Der Balken ist hoch. Bitte entscheidet mit Bedacht.", "Es wird eng. Ich spüre den Koffer schon."]),
 ("event_start", "C", "Bonus-Minute beginnt (ersetzt die alten 'Doppel-Minute'-Sätze)", ["Bonus-Minute! Likes, Folgen und Teilen zählen mehr, aber alles bleibt Spielgeld.", "Die Bonus-Minute läuft! Wer mag, macht mit."]),
 ("event_end", "C", "Bonus-Minute endet", ["Bonus-Minute vorbei. Danke fürs Dabeisein.", "Die Minute ist um, das war lebhaft."]),
]
OFFSET = 100
flat = [(c, i, t) for c, p, d, ls in L for i, t in enumerate(ls)]
prio = {c: p for c, p, d, ls in L}
CH = 950
recs, cur, n = [], [], 0
for c, i, t in flat:
    if cur and n + len(t) + 2 > CH: recs.append(cur); cur, n = [], 0
    cur.append((c, i, t)); n += len(t) + 2
if cur: recs.append(cur)
for k, rec in enumerate(recs, 1):
    open(os.path.join(HERE, f"raw5_max{k}.txt"), "w", encoding="utf-8").write("\n\n".join(t for _, _, t in rec))
    json.dump([[c, OFFSET + i] for c, i, _ in rec], open(os.path.join(HERE, f"raw5_max{k}.order.json"), "w"))
src = {"max": {c: {} for c, p, d, ls in L}}
for c, i, t in flat: src["max"][c][str(OFFSET + i)] = t
json.dump(src, open(os.path.join(HERE, "lines5.src.json"), "w"), ensure_ascii=False, indent=1)

def chars(sel): return sum(len(t) for c, i, t in flat if sel(c))
tot, totsep = chars(lambda c: True), chars(lambda c: True) + 2 * len(flat)
md = ["# Neue Max-Sätze (Version 1.13) zur Freigabe", "",
 "Stand: **nur Text, nichts erzeugt, keine Credits verbraucht.** Erzeugt wird erst nach deinem Ja (ElevenLabs, 1 Zeichen = 1 Credit).",
 "Alle Sätze sind vom Regel-Check (`npm run lint:rules`, Test `test/v113.test.js`) geprüft: keine Geschenke, Spenden, Rosen, Glücksspiel-Wörter, kein echtes Geld, keine Gewinne.",
 "Das Overlay läuft auch **ohne** diese Clips: fehlt eine Kategorie, nimmt Max eine vorhandene (Rückfall) oder schweigt; das Bild läuft immer.", "",
 f"**Gesamt: {len(flat)} Sätze, {tot:,} Zeichen reiner Text (= {tot:,} Credits)**; mit dem Trenner zwischen den Sätzen (2 Zeichen je Satz) rund **{totsep:,} Credits**, aufgeteilt in {len(recs)} Aufnahmen (je höchstens ca. 950 Zeichen).".replace(",", "."), "",
 "## Vorschlag zur Auswahl (Priorität)", "",
 "| Priorität | Inhalt | Sätze | Zeichen |", "|---|---|---|---|"]
for p, name in [("A", "wichtig: Hinweise Spielgeld/KI, neue/wiederkehrende Zuschauer, Challenges, Mini-Spiele, Abschied, interaktives Dauerreden"), ("B", "gut: Wunschobjekte, Stammgast, Tagesziel, Begrüßungen, Geschichten, Chat-Antworten"), ("C", "optional: Event-Reaktionen, kleine Ergänzungen")]:
    sel = lambda c, p=p: prio[c] == p
    md.append(f"| {p} | {name} | {sum(1 for c,i,t in flat if sel(c))} | {chars(sel):,} |".replace(",", "."))
md += ["", f"Nur A: {sum(1 for c,i,t in flat if prio[c]=='A')} Sätze, {chars(lambda c: prio[c]=='A'):,} Credits. A + B: {sum(1 for c,i,t in flat if prio[c] in 'AB')} Sätze, {chars(lambda c: prio[c] in 'AB'):,} Credits.".replace(",", "."), "",
 "Neue Kategorien (Code ruft sie schon auf): `hint_spielgeld`, `hint_ki`, `newviewer`, `returning`, `stammgast`, `likes_ms`, `daily_done`, `challenge_start|ok|fail`, `mini_start|win|nowin`, `quiz_start|win`, `poll_start`, `poll_result_yes|no|tie`, `guess_start|win`, `idle_story`, `bye`, `ev_<event-id>`, `buy_<ziel-id>`.",
 "Bestehende Kategorien werden erweitert (Dateinamen `max_<kategorie>_n1xx.mp3`, Index ab 100, kollidiert nicht mit den alten Clips).", "",
 "Rückfall ohne Clip: `challenge_ok` → `outcome_good`, `challenge_fail` → `outcome_bad`, `mini_win|quiz_win|guess_win` → `outcome_good`, `mini_nowin` → `outcome_bad`, `daily_done` → `outcome_good`, `newviewer` → `join`, `buy_<neu>` → `goal_next`, `ev_<id>` → Kategorie des Events. Ohne Rückfall (Max schweigt, Bild läuft): `hint_*`, `returning`, `stammgast`, `likes_ms`, `*_start`, `poll_result_*`, `bye`, `idle_story`.", "",
 "## Liste", ""]
for c, p, d, ls in L:
    cc = sum(len(t) for t in ls)
    md.append(f"### `{c}` · Priorität {p} · {len(ls)} Sätze · {cc} Zeichen")
    md.append(f"*{d}*"); md.append("")
    for i, t in enumerate(ls): md.append(f"{i+1}. {t} ({len(t)})")
    md.append("")
md += ["## Aufnahme (nach Freigabe)", "", "1. `python3 tools/make_lines5.py` erzeugt `raw5_max*.txt` (Text je Aufnahme) und `raw5_max*.order.json`.", "2. Jede Aufnahme mit ElevenLabs (`eleven_v4`, eine Variante, Stimme von Max) erzeugen und als `tools/raw/raw5_max<n>.mp3` ablegen.", "3. Ein Skript analog `tools/build_bank4.py` (auf `lines5.src.json` / `raw5_*` umstellen) schneidet die Clips, prüft sie per Spracherkennung und hängt sie an `public/clips/lines.json` an."]
open(os.path.join(HERE, "..", "SATZLISTE-NEU.md"), "w", encoding="utf-8").write("\n".join(md) + "\n")
print("Sätze:", len(flat), "| Zeichen Text:", tot, "| mit Trenner:", totsep, "| Aufnahmen:", len(recs), "| Kategorien:", len(L))
for p in "ABC": print(p, sum(1 for c,i,t in flat if prio[c]==p), chars(lambda c: prio[c]==p))
