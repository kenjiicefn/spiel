# Neue Max-Sätze (Version 1.13) zur Freigabe

Stand: **nur Text, nichts erzeugt, keine Credits verbraucht.** Erzeugt wird erst nach deinem Ja (ElevenLabs, 1 Zeichen = 1 Credit).
Alle Sätze sind vom Regel-Check (`npm run lint:rules`, Test `test/v113.test.js`) geprüft: keine Geschenke, Spenden, Rosen, Glücksspiel-Wörter, kein echtes Geld, keine Gewinne.
Das Overlay läuft auch **ohne** diese Clips: fehlt eine Kategorie, nimmt Max eine vorhandene (Rückfall) oder schweigt; das Bild läuft immer.

**Gesamt: 236 Sätze. 12.892 Zeichen reiner Text (= 12.892 Credits)**; mit dem Trenner zwischen den Sätzen (2 Zeichen je Satz) rund **13.364 Credits**. aufgeteilt in 15 Aufnahmen (je höchstens ca. 950 Zeichen).

## Vorschlag zur Auswahl (Priorität)

| Priorität | Inhalt | Sätze | Zeichen |
|---|---|---|---|
| A | wichtig: Hinweise Spielgeld/KI. neue/wiederkehrende Zuschauer. Challenges. Mini-Spiele. Abschied. interaktives Dauerreden | 99 | 5.390 |
| B | gut: Wunschobjekte. Stammgast. Tagesziel. Begrüßungen. Geschichten. Chat-Antworten | 101 | 5.738 |
| C | optional: Event-Reaktionen. kleine Ergänzungen | 36 | 1.764 |

Nur A: 99 Sätze. 5.390 Credits. A + B: 200 Sätze. 11.128 Credits.

Neue Kategorien (Code ruft sie schon auf): `hint_spielgeld`, `hint_ki`, `newviewer`, `returning`, `stammgast`, `likes_ms`, `daily_done`, `challenge_start|ok|fail`, `mini_start|win|nowin`, `quiz_start|win`, `poll_start`, `poll_result_yes|no|tie`, `guess_start|win`, `idle_story`, `bye`, `ev_<event-id>`, `buy_<ziel-id>`.
Bestehende Kategorien werden erweitert (Dateinamen `max_<kategorie>_n1xx.mp3`, Index ab 100, kollidiert nicht mit den alten Clips).

Rückfall ohne Clip: `challenge_ok` → `outcome_good`, `challenge_fail` → `outcome_bad`, `mini_win|quiz_win|guess_win` → `outcome_good`, `mini_nowin` → `outcome_bad`, `daily_done` → `outcome_good`, `newviewer` → `join`, `buy_<neu>` → `goal_next`, `ev_<id>` → Kategorie des Events. Ohne Rückfall (Max schweigt, Bild läuft): `hint_*`, `returning`, `stammgast`, `likes_ms`, `*_start`, `poll_result_*`, `bye`, `idle_story`.

## Liste

### `hint_spielgeld` · Priorität A · 8 Sätze · 611 Zeichen
*Hinweis: Spielgeld (selten, alle 7-12 min)*

1. Kleine Erinnerung: Das hier ist ein Comic-Spiel. Alle Beträge sind Spielgeld. (77)
2. Mein Kontostand ist Spielgeld. Hier fließt kein echtes Geld. (60)
3. Alles, was oben im Bild steht, ist Spielgeld. Keine Auszahlung, keine Gewinne. (78)
4. Ich spiele hier eine Figur. Das Geld, die Miete und der Rauswurf sind ausgedacht. (81)
5. Falls jemand neu dazukommt: Das ist Unterhaltung. Spielgeld, Spielregeln, Spielspaß. (84)
6. Niemand muss hier etwas tun. Zuschauen und Mitraten reicht völlig. (66)
7. Nur zur Sicherheit: Meine Geschichte ist erfunden und das Geld im Bild ist Spielgeld. (85)
8. Das Konto da oben zählt nur im Spiel. Im echten Leben spare ich noch für Socken. (80)

### `hint_ki` · Priorität A · 6 Sätze · 468 Zeichen
*Hinweis: KI-Stimme (selten, alle 7-12 min)*

1. Übrigens: Meine Stimme ist KI-generiert. Ich bin kein echter Mensch, nur eine Figur. (84)
2. Hinweis in eigener Sache: Meine Stimme kommt von einer KI. (58)
3. Ich klinge menschlich, bin aber eine KI-Stimme. Die Geschichte dahinter ist ausgedacht. (87)
4. Kurz erklärt: Die Sätze sind vorgefertigt, eine KI spricht sie. Die Figur Max gibt es nur im Spiel. (99)
5. Meine Stimme ist künstlich erzeugt. Dafür kann sie nie heiser werden. (69)
6. Alles hier ist Fiktion. Die Stimme ist KI, die Geschichte ist erfunden. (71)

### `newviewer` · Priorität A · 8 Sätze · 463 Zeichen
*Neuer Zuschauer (Name steht im Bild)*

1. Ein neuer Gast! Schön, dass du reinschaust. (43)
2. Willkommen, neuer Zuschauer! Schau dich in Ruhe um. (51)
3. Hey, du bist zum ersten Mal hier! Setz dich, es geht gleich weiter. (67)
4. Neu im Live? Dann bist du bei der nächsten Abstimmung ganz vorne mit dabei. (75)
5. Willkommen an Bord, ich freue mich über jeden neuen Zuschauer. (62)
6. Erster Besuch? Perfekt, du hast noch nichts verpasst. (53)
7. Ein neues Gesicht! Oder ein neuer Name, ich sehe ja nur Namen. (62)
8. Hallo, Neuling! Der Chat ist offen, wenn du magst. (50)

### `returning` · Priorität A · 6 Sätze · 272 Zeichen
*Wiederkehrer*

1. Schön, dass du wieder da bist! (30)
2. Ah, ein bekannter Name! Willkommen zurück. (42)
3. Du hast es dir nicht nehmen lassen. Schön, dich wiederzusehen. (62)
4. Willkommen zurück, du hast ein paar Entscheidungen verpasst. (60)
5. Wieder da! Das freut mich ehrlich. (34)
6. Der Zuschauer von neulich ist zurück, super! (44)

### `stammgast` · Priorität B · 6 Sätze · 327 Zeichen
*Stammchatter*

1. Da ist ein Stammgast! Du gehörst fast zum Inventar. (51)
2. Unser Stammchatter ist da. Jetzt wird es gemütlich. (51)
3. Ein treuer Zuschauer! Danke, dass du immer wieder vorbeischaust. (64)
4. Stammgast im Anflug. Der Platz ist noch warm. (45)
5. Du bist so oft hier, Karl, die Pflanze, kennt dich schon. (57)
6. Willkommen, Stammgast! Du kennst die Regeln besser als ich. (59)

### `likes_ms` · Priorität A · 8 Sätze · 352 Zeichen
*Like-Marken (100/250/500 ...), nur Dank, keine Bitte*

1. Schon so viele Likes! Danke fürs Mitmachen. (43)
2. Das Herz-Konto füllt sich. Ihr seid großartig. (46)
3. Die Likes steigen! Das gefällt mir. (35)
4. Das fühlt sich gut an. Danke an alle, die mitmachen. (52)
5. Die Marke ist geknackt! Danke, ihr Lieben. (42)
6. So viele Herzen, ich werde ganz rot. (36)
7. Wir kommen voran! Danke für jedes Herz. (39)
8. Likes im Anmarsch. Ich sehe es an der Leiste, es wird bunt. (59)

### `daily_done` · Priorität B · 6 Sätze · 292 Zeichen
*Tagesziel Chat geschafft*

1. Tagesziel geschafft! Danke fürs Mitschreiben. (45)
2. Der Chat hat es geschafft! Das Tagesziel ist voll. (50)
3. Ihr wart zusammen laut, das Ziel ist erreicht. (46)
4. Geschafft! Ein Hoch auf alle, die geschrieben haben. (52)
5. Das Tagesziel ist voll, ich ziehe den Hut. (42)
6. Alle Nachrichten gezählt, Ziel erreicht. Starke Leistung. (57)

### `challenge_start` · Priorität A · 6 Sätze · 272 Zeichen
*Challenge beginnt (freundlich, freiwillig)*

1. Neue Challenge! Macht mit, wenn ihr Lust habt. (46)
2. Eine Aufgabe für den Chat. Wer mag, hilft mit. (46)
3. Challenge-Zeit! Schaut auf den Balken. (38)
4. Gemeinsames Ziel! Die Uhr läuft schon. (38)
5. Wir haben eine Challenge. Zusammen schaffen wir das. (52)
6. Jetzt wird es sportlich. Der Balken wartet auf euch. (52)

### `challenge_ok` · Priorität A · 5 Sätze · 199 Zeichen
*Challenge geschafft*

1. Geschafft! Danke, Team. (23)
2. Challenge gemeistert, das habt ihr stark gemacht. (49)
3. Der Balken ist voll! Ihr seid der Wahnsinn. (43)
4. Das war knapp, aber ihr habt es geschafft. (42)
5. Erledigt! Mama wäre stolz auf diesen Chat. (42)

### `challenge_fail` · Priorität B · 4 Sätze · 202 Zeichen
*Challenge verpasst (ohne Vorwurf)*

1. Diesmal nicht ganz. Aber der Versuch zählt. (43)
2. Nicht geschafft, das macht nichts. Das nächste Mal klappt es. (61)
3. Knapp daneben. Ich bin trotzdem stolz auf euch. (47)
4. Die Zeit war zu kurz. Nächstes Mal schaffen wir es. (51)

### `mini_start` · Priorität B · 4 Sätze · 208 Zeichen
*Mini-Spiel beginnt (Münzwurf, Zahlenraten, Schnelltipp, Würfel)*

1. Ein Mini-Spiel startet! Macht mit, es kostet nichts. (52)
2. Spielzeit! Schaut auf die Leiste. (33)
3. Kleine Pause von den Entscheidungen. Jetzt wird geraten. (56)
4. Mini-Spiel! Wer mitmacht, steht danach vielleicht auf der Fan-Wand. (67)

### `mini_win` · Priorität A · 4 Sätze · 160 Zeichen
*Mini-Spiel: Sieger*

1. Und wir haben einen Sieger! Glückwunsch. (40)
2. Richtig! Das war schnell. (25)
3. Der Name steht gleich auf der Fan-Wand. Glückwunsch. (52)
4. Gut gespielt! Das war die richtige Antwort. (43)

### `mini_nowin` · Priorität B · 3 Sätze · 137 Zeichen
*Mini-Spiel: niemand richtig*

1. Niemand hat es getroffen. Das war knifflig. (43)
2. Kein Sieger diesmal. Beim nächsten Mal klappt es. (49)
3. Keiner richtig, ich bin ein bisschen traurig. (45)

### `quiz_start` · Priorität A · 5 Sätze · 228 Zeichen
*Wort-Quiz beginnt*

1. Wort-Quiz! Wer errät das Wort zuerst? (37)
2. Rätselzeit. Schreibt die Lösung in den Chat. (44)
3. Ich habe ein Rätsel für euch. Die Buchstaben stehen im Bild. (60)
4. Zeit für ein Wort-Quiz. Wer zuerst tippt, hat es. (49)
5. Kopf anschalten! Ein Wort ist gesucht. (38)

### `quiz_win` · Priorität B · 4 Sätze · 122 Zeichen
*Wort-Quiz: richtig*

1. Richtig! Das Wort war genau das. (32)
2. Volltreffer! Du bist schnell. (29)
3. Da hat jemand mitgedacht. Glückwunsch! (38)
4. Gelöst! Das ging flott. (23)

### `poll_start` · Priorität A · 5 Sätze · 203 Zeichen
*Umfrage 'Sollte Max ...?' beginnt*

1. Umfrage! Sollte ich das tun? Antwortet mit Ja oder Nein. (56)
2. Ihr seid dran: Ja oder Nein? (28)
3. Eine Frage an euch. Ja oder Nein in den Chat. (45)
4. Ich brauche eure Meinung. Ja oder Nein? (39)
5. Kleine Umfrage! Jede Antwort zählt. (35)

### `poll_result_yes` · Priorität A · 4 Sätze · 128 Zeichen
*Umfrage: Ja*

1. Die Mehrheit sagt Ja. Dann machen wir das. (42)
2. Ja gewinnt! Ich gehe es an. (27)
3. Ihr sagt Ja. Mutig, aber gut. (29)
4. Ja! Ich nehme das als Auftrag. (30)

### `poll_result_no` · Priorität A · 4 Sätze · 144 Zeichen
*Umfrage: Nein*

1. Die Mehrheit sagt Nein. Dann lasse ich es. (42)
2. Nein gewinnt. Schade, aber okay. (32)
3. Ihr sagt Nein. Ich füge mich. (29)
4. Nein! Gut, dann bleibt alles, wie es ist. (41)

### `poll_result_tie` · Priorität B · 3 Sätze · 132 Zeichen
*Umfrage: Gleichstand*

1. Unentschieden! Ihr seid euch so uneinig wie ich. (48)
2. Gleichstand. Das ist die schwierigste Antwort. (46)
3. Genau gleich viele. Ich bleibe ratlos. (38)

### `guess_start` · Priorität B · 4 Sätze · 209 Zeichen
*Ratespiel Tagesbetrag beginnt*

1. Ratespiel! Wie hoch ist mein Konto gleich? Schreibt eure Zahl. (62)
2. Zahlen raten: Wer liegt am nächsten am Kontostand? (50)
3. Schätzt den Kontostand, wenn die Zeit um ist. (45)
4. Tippt eure Zahl! Es zählt, wer am nächsten dran ist. (52)

### `guess_win` · Priorität B · 3 Sätze · 109 Zeichen
*Ratespiel: Sieger*

1. Fast genau! Du hattest den besten Riecher. (42)
2. Am nächsten dran! Glückwunsch. (30)
3. Knapper Sieg für den besten Schätzer. (37)

### `ev_fund-gebuesch` · Priorität C · 1 Sätze · 55 Zeichen
*Event: Fund im Gebüsch*

1. Ein Umschlag im Gebüsch! Das nenne ich einen guten Tag. (55)

### `ev_fund-strasse` · Priorität C · 1 Sätze · 59 Zeichen
*Event: Fund auf der Straße*

1. Ein dicker Umschlag auf dem Gehweg! Ich zähle zweimal nach. (59)

### `ev_katze` · Priorität C · 1 Sätze · 53 Zeichen
*Event: Katze*

1. Eine Katze! Sie schnurrt lauter als mein Kühlschrank. (53)

### `ev_regenbogen` · Priorität C · 1 Sätze · 51 Zeichen
*Event: Regenbogen*

1. Ein Regenbogen! Der Himmel hat sich schick gemacht. (51)

### `ev_flohmarkt` · Priorität C · 1 Sätze · 65 Zeichen
*Event: Flohmarkt*

1. Meine alten Comics finden ein neues Zuhause. Tschüss, ihr Helden. (65)

### `ev_bus` · Priorität C · 1 Sätze · 49 Zeichen
*Event: Bus verpasst*

1. Der Bus ist weg. Wir waren so nah, zwei Sekunden. (49)

### `ev_wind` · Priorität C · 1 Sätze · 49 Zeichen
*Event: Windböe*

1. Meine Pappschilder fliegen! Fangt sie, irgendwer! (49)

### `ev_strassenfest` · Priorität C · 1 Sätze · 51 Zeichen
*Event: Straßenfest*

1. Straßenfest! Ich tanze, auch wenn es niemand sieht. (51)

### `ev_schnee` · Priorität C · 1 Sätze · 55 Zeichen
*Event: Schnee*

1. Schnee! Hübsch anzusehen, aber mein Schlafsack zittert. (55)

### `ev_nachbar` · Priorität C · 1 Sätze · 50 Zeichen
*Event: Nachbar mit Suppe*

1. Ein Nachbar mit Suppe! Es gibt noch gute Menschen. (50)

### `ev_aushang` · Priorität C · 1 Sätze · 47 Zeichen
*Event: Job-Zettel*

1. Ein Job-Zettel am Brett! Ich frage gleich nach. (47)

### `ev_feuerwehr` · Priorität C · 1 Sätze · 59 Zeichen
*Event: Feuerwehr-Übung*

1. Die Feuerwehr übt neben mir. Mein Trommelfell macht Urlaub. (59)

### `ev_laterne` · Priorität C · 1 Sätze · 60 Zeichen
*Event: Laterne fällt aus*

1. Die Laterne geht aus! Jetzt rede ich eben im Dunkeln weiter. (60)

### `ev_amsel` · Priorität C · 1 Sätze · 58 Zeichen
*Event: Amsel*

1. Eine Amsel singt für mich. Das ist mein Konzert des Tages. (58)

### `ev_bibliothek` · Priorität C · 1 Sätze · 66 Zeichen
*Event: Bücherei-WLAN*

1. Das WLAN in der Bücherei läuft! Ich lade alles hoch, was ich habe. (66)

### `ev_pfandautomat` · Priorität C · 1 Sätze · 78 Zeichen
*Event: Pfandautomat spinnt*

1. Der Pfandautomat spuckt alles wieder aus. Auch Maschinen haben schlechte Tage. (78)

### `ev_sonnenuntergang` · Priorität C · 1 Sätze · 58 Zeichen
*Event: Sonnenuntergang*

1. Sonnenuntergang. Für einen Moment ist alles still und gut. (58)

### `buy_schlafsack` · Priorität B · 1 Sätze · 60 Zeichen
*Wunschobjekt: Schlafsack*

1. Ein Schlafsack ohne Löcher! Ich schlafe heute wie ein König. (60)

### `buy_bewerbungsfoto` · Priorität B · 1 Sätze · 65 Zeichen
*Wunschobjekt: Bewerbungsfoto*

1. Das Bewerbungsfoto! Ich lächle professionell, das habe ich geübt. (65)

### `buy_rucksack` · Priorität B · 1 Sätze · 61 Zeichen
*Wunschobjekt: Rucksack*

1. Ein Rucksack! Jetzt passt mein ganzes Leben auf einen Rücken. (61)

### `buy_monatskarte` · Priorität B · 1 Sätze · 63 Zeichen
*Wunschobjekt: Monatskarte*

1. Die Monatskarte! Ich fahre jetzt Bus, bis mir schwindelig wird. (63)

### `buy_kaffeemaschine` · Priorität B · 1 Sätze · 60 Zeichen
*Wunschobjekt: Kaffeemaschine*

1. Eine Kaffeemaschine! Ab jetzt gibt es Kaffee mit Knopfdruck. (60)

### `buy_skateboard` · Priorität B · 1 Sätze · 63 Zeichen
*Wunschobjekt: Skateboard*

1. Ein Skateboard! Ich fahre vorsichtig. Also ungefähr zehn Meter. (63)

### `buy_mikrowelle` · Priorität B · 1 Sätze · 75 Zeichen
*Wunschobjekt: Mikrowelle*

1. Eine Mikrowelle! Meine Nudeln werden heiß, ohne dass ich den Herd anbrülle. (75)

### `buy_winterjacke` · Priorität B · 1 Sätze · 57 Zeichen
*Wunschobjekt: Winterjacke*

1. Eine Winterjacke! Der Schnee kann kommen, ich bin bereit. (57)

### `buy_gitarre` · Priorität B · 1 Sätze · 81 Zeichen
*Wunschobjekt: Gitarre*

1. Eine Gitarre! Die Nachbarn werden ein Konzert bekommen, ob sie wollen oder nicht. (81)

### `buy_fahrrad` · Priorität B · 1 Sätze · 75 Zeichen
*Wunschobjekt: Fahrrad*

1. Ein Fahrrad! Ich bin so schnell, dass mich sogar die Sorgen nicht einholen. (75)

### `buy_handy` · Priorität B · 1 Sätze · 64 Zeichen
*Wunschobjekt: Handy*

1. Ein neues Handy! Der Bildschirm hat keinen einzigen Sprung mehr. (64)

### `buy_matratze` · Priorität B · 1 Sätze · 44 Zeichen
*Wunschobjekt: Matratze*

1. Eine Matratze! Mein Rücken weint vor Freude. (44)

### `buy_laptop` · Priorität B · 1 Sätze · 71 Zeichen
*Wunschobjekt: Laptop*

1. Ein Laptop! Jetzt kann ich Bewerbungen schreiben und nebenbei streamen. (71)

### `buy_waschmaschine` · Priorität B · 1 Sätze · 71 Zeichen
*Wunschobjekt: Waschmaschine*

1. Eine Waschmaschine! Meine Socken sehen zum ersten Mal Wasser von innen. (71)

### `buy_wohnungsdepot` · Priorität B · 1 Sätze · 70 Zeichen
*Wunschobjekt: Wohnungsdepot*

1. Das Wohnungsdepot ist zusammen! Jetzt fehlt nur noch die richtige Tür. (70)

### `buy_fuehrerschein` · Priorität B · 1 Sätze · 64 Zeichen
*Wunschobjekt: Führerschein*

1. Der Führerschein! Ich fahre nie wieder ohne Schein, versprochen. (64)

### `buy_kueche` · Priorität B · 1 Sätze · 63 Zeichen
*Wunschobjekt: Küche*

1. Eine eigene Küche! Ich koche nur noch mit Topflappen und Stolz. (63)

### `wish_start` · Priorität B · 3 Sätze · 147 Zeichen
*Wunschliste-Abstimmung (zusätzlich zu den 3 vorhandenen)*

1. Wunschzettel-Zeit! Zwei Dinge, eine Wahl: A oder B? (51)
2. Was fehlt mir am meisten? Ihr entscheidet: A oder B. (52)
3. Neue Runde Wunschliste! Welches Ding zuerst? (44)

### `wish_result` · Priorität B · 3 Sätze · 103 Zeichen
*Wunschliste: Ergebnis*

1. Gute Wahl, das brauche ich wirklich. (36)
2. Dann wird zuerst dafür gespart. (31)
3. Das hätte ich auch gewählt, ehrlich. (36)

### `regal_hint` · Priorität B · 3 Sätze · 198 Zeichen
*Hinweis aufs Regal (neutral)*

1. Mein Regal hat jetzt zwei Seiten. Schaut ruhig mal rein. (56)
2. Im Regal kommt immer etwas Neues dazu. Ich wechsle die Seiten, damit nichts fehlt. (82)
3. Viele leere Plätze im Regal. Die grauen Umrisse warten noch. (60)

### `goal_next` · Priorität C · 3 Sätze · 130 Zeichen
*Nach einem Kauf*

1. Das Regal wartet auf das nächste Stück. (39)
2. Weiter im Text, die Wunschliste ist noch lang. (46)
3. Ein Ding hab ich, das nächste kommt bestimmt. (45)

### `greet_morning` · Priorität B · 2 Sätze · 131 Zeichen
*Begrüßung Morgen*

1. Guten Morgen, Frühaufsteher! Der Kaffee ist noch Wunschdenken. (62)
2. Morgenstund hat Gold im Mund, sagt Mama. Ich habe nur Gähnen im Mund. (69)

### `greet_day` · Priorität B · 2 Sätze · 89 Zeichen
*Begrüßung Tag*

1. Hallo am helllichten Tag! Schön, dass ihr Zeit habt. (52)
2. Mittags im Live? Genau mein Publikum. (37)

### `greet_evening` · Priorität B · 2 Sätze · 97 Zeichen
*Begrüßung Abend*

1. Guten Abend, ihr Lieben! Setzt euch, es wird gemütlich. (55)
2. Der Abend ist da, die Entscheidungen auch. (42)

### `greet_night` · Priorität B · 2 Sätze · 93 Zeichen
*Begrüßung Nacht*

1. Nachtschicht im Live! Ihr seid die Besten. (42)
2. Es ist dunkel draußen, aber hier brennt noch Licht. (51)

### `bye` · Priorität A · 6 Sätze · 252 Zeichen
*Abschied (Panel-Knopf 'Abschied')*

1. Ich mache gleich Schluss. Danke, dass ihr da wart. (50)
2. Das war's für heute. Passt auf euch auf. (40)
3. Bis zum nächsten Mal! Karl und ich winken. (42)
4. Danke fürs Zuschauen. Bis bald! (31)
5. Feierabend für Max. Gute Nacht und bis morgen. (46)
6. Tschüss, ihr Lieben. Es war schön mit euch. (43)

### `idle` · Priorität A · 24 Sätze · 1638 Zeichen
*Dauerreden, interaktiv (zusätzlich zu den vorhandenen)*

1. Schreibt mir ruhig, welche Entscheidung euch bisher am besten gefallen hat. (75)
2. Welches Ding im Regal findet ihr am wichtigsten? Schreibt es in den Chat. (73)
3. Ich frage mich, ob Karl, die Pflanze, eigentlich gegossen werden will. (70)
4. Wenn ihr eine Frage habt, stellt sie ruhig. Ich beantworte, was ich kann. (73)
5. Gleich kommt wieder eine Entscheidung. Haltet die Tasten bereit. (64)
6. Fun Fact: Ich trinke seit Tagen Leitungswasser und nenne es Sekt. (65)
7. Meine Mama sagt, ich soll mehr aufräumen. Mein Regal sagt das Gleiche. (70)
8. Ich wünsche mir einen Schlafsack, der nicht nach Keller riecht. (63)
9. Manchmal vergesse ich, dass so viele zuschauen. Dann winke ich einfach. (71)
10. Heute probiere ich eine neue Strategie: Ich entscheide nie hungrig. (67)
11. Wer von euch hat schon mal einen Umzug gemacht? Erzählt es mir im Chat. (71)
12. Ich lese gleich mal in den Chat. Ihr seid nämlich besser als jede Serie. (72)
13. Mein größter Traum? Ein Küchentisch, an dem niemand hinter mir sitzt. (69)
14. Habt ihr eure Lieblingsentscheidung schon gesehen? Es gibt viele. (65)
15. Meine Pflanze Karl liebt die Abstimmungen. Er stimmt immer für Wasser. (70)
16. Ich schaue aufs Regal und denke: Da ist noch Platz für Träume. (62)
17. Der Rauswurf-Balken ist wie ein Wetterbericht. Heute: wechselhaft. (66)
18. Jede Stimme ist ein kleiner Schubser für mich. Danke dafür. (59)
19. Wenn ihr mir einen Tipp geben wollt, schreibt ihn in den Chat. Ich schaue rein. (79)
20. Es gibt keine falsche Antwort. Nur eine, die Mama nicht lustig findet. (70)
21. Ich habe heute Morgen versucht, Kaffee ohne Maschine zu kochen. Fragt nicht. (76)
22. Zwischendurch ein kleines Mini-Spiel? Ich liebe Rätsel. (55)
23. Wisst ihr, was ich an euch mag? Ihr seid freundlich. Das ist selten im Netz. (76)
24. Wenn es still wird, bastle ich Pläne. Meistens schlechte. (57)

### `idle_story` · Priorität B · 20 Sätze · 1596 Zeichen
*NEUE Kategorie: Dauerreden-Geschichten aus Max' Leben*

1. Als ich klein war, wollte ich Feuerwehrmann werden. Dann sah ich eine Leiter. (77)
2. Mein erster Job war Zeitungen austragen. Ich habe die Hälfte heimlich gelesen. (78)
3. In meiner Straße gibt es einen Hund, der mich jeden Morgen begrüßt. Ich nenne ihn Chef. (87)
4. Ich habe mal versucht, ein Zelt aufzubauen. Es war ein Regenschirm mit Ambitionen. (82)
5. Mamas Nudelsoße ist die beste der Welt. Das sage ich nur, weil sie mitliest. (76)
6. Mein Schlafsack hat Löcher. Er ist luftig, nennen wir es Klimaanlage. (69)
7. Früher dachte ich, Bewerbungen schreibt man mit Glitzerstift. Dann kam die Realität. (84)
8. Im Bus habe ich neulich jemanden getroffen, der genauso müde war wie ich. Wir haben zusammen geschwiegen. (105)
9. Ich übe heimlich Gitarre. Nur ein Akkord, aber den mit Gefühl. (62)
10. Meine Lieblingsstelle in der Stadt ist die Bank am Fluss. Dort bin ich mit mir im Reinen. (89)
11. Neulich habe ich einen Pfandbon gefunden und sofort von Pizza geträumt. (71)
12. Ich sammle Pfandflaschen mit Stil. Jede Flasche bekommt einen Namen. (68)
13. Mein Traumjob wäre Wettermann. Dann dürfte ich jeden Tag sagen: Es kommt drauf an. (82)
14. Ich habe gelernt, dass man mit einer Plane und etwas Geduld fast alles überlebt. (80)
15. Sonntags koche ich Nudeln mit dem Wasserkocher. Das ist meine Haute Cuisine. (76)
16. Als Kind habe ich Schiffe aus Papier gebaut. Heute baue ich Pläne aus Papier. Die sinken auch. (94)
17. Wenn ich Sorgen habe, zähle ich Laternen. Gestern waren es zweihundertdrei. (75)
18. Ich telefoniere gern mit Oma. Sie fragt immer, ob ich genug esse. Ich sage ja, und der Magen lacht. (99)
19. Mein Pappschild hat schon bessere Tage gesehen. Es ist wie ich, nur trockener. (78)
20. Das Beste an meinem Leben: Es kann nur besser werden. Hoffe ich. (64)

### `kw_hallo` · Priorität B · 3 Sätze · 98 Zeichen
*Chat: Hallo (zusätzlich)*

1. Hey, willkommen im Chat! (24)
2. Hallo! Der Chat wird immer lebendiger. (38)
3. Servus! Schön, dass du mitschreibst. (36)

### `kw_frage` · Priorität B · 2 Sätze · 103 Zeichen
*Chat: Fragen (zusätzlich)*

1. Du fragst, ich überlege. Gib mir einen Moment. (46)
2. Spannende Frage. Ich glaube, die gebe ich an Mama weiter. (57)

### `kw_liebe` · Priorität B · 2 Sätze · 73 Zeichen
*Chat: Lob (zusätzlich)*

1. Danke, das geht runter wie warmer Kakao. (40)
2. Ihr seid der beste Chat der Welt. (33)

### `quiet` · Priorität B · 3 Sätze · 165 Zeichen
*Stille ansprechen (zusätzlich, freundlich)*

1. Kein Mucks im Chat. Ist hier jemand eingeschlafen? (50)
2. Wenn ihr nichts schreibt, erzähle ich Geschichten. Ihr habt die Wahl. (69)
3. Ich warte geduldig. Ein einziges Hallo reicht. (46)

### `decision_start` · Priorität C · 2 Sätze · 93 Zeichen
*Entscheidung beginnt (zusätzlich)*

1. Neue Entscheidung! Zwei Wege, eine Wahl: A oder B? (50)
2. Los geht's: Wohin soll Max gehen? A oder B? (43)

### `outcome_good` · Priorität C · 3 Sätze · 95 Zeichen
*Gutes Ergebnis (zusätzlich)*

1. Das lief rund! Gut gemacht, ihr alle. (37)
2. Treffer, das Konto freut sich. (30)
3. Ein Lichtblick! Das tut gut. (28)

### `outcome_bad` · Priorität C · 3 Sätze · 97 Zeichen
*Schlechtes Ergebnis (zusätzlich)*

1. Autsch, das war nicht der Plan. (31)
2. Das nehmen wir als Lektion. (27)
3. Das tat weh. Aber Max steht wieder auf. (39)

### `rauswurf_low` · Priorität C · 2 Sätze · 95 Zeichen
*Rauswurf niedrig (zusätzlich)*

1. Der Balken ist niedrig. Ich traue mich kaum zu atmen. (53)
2. Gute Zeiten! Der Koffer bleibt im Schrank. (42)

### `rauswurf_high` · Priorität C · 2 Sätze · 91 Zeichen
*Rauswurf hoch (zusätzlich)*

1. Der Balken ist hoch. Bitte entscheidet mit Bedacht. (51)
2. Es wird eng. Ich spüre den Koffer schon. (40)

### `event_start` · Priorität C · 2 Sätze · 123 Zeichen
*Bonus-Minute beginnt (ersetzt die alten 'Doppel-Minute'-Sätze)*

1. Bonus-Minute! Likes, Folgen und Teilen zählen mehr, aber alles bleibt Spielgeld. (80)
2. Die Bonus-Minute läuft! Wer mag, macht mit. (43)

### `event_end` · Priorität C · 2 Sätze · 77 Zeichen
*Bonus-Minute endet*

1. Bonus-Minute vorbei. Danke fürs Dabeisein. (42)
2. Die Minute ist um, das war lebhaft. (35)

## Aufnahme (nach Freigabe)

1. `python3 tools/make_lines5.py` erzeugt `raw5_max*.txt` (Text je Aufnahme) und `raw5_max*.order.json`.
2. Jede Aufnahme mit ElevenLabs (`eleven_v4`, eine Variante, Stimme von Max) erzeugen und als `tools/raw/raw5_max<n>.mp3` ablegen.
3. Ein Skript analog `tools/build_bank4.py` (auf `lines5.src.json` / `raw5_*` umstellen) schneidet die Clips, prüft sie per Spracherkennung und hängt sie an `public/clips/lines.json` an.
