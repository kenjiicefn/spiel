# Heinzistan LIVE 1.3.0 und die TikTok-LIVE-Regeln

Anlass: TikTok schränkt LIVEs ein wegen „mechanischem, automatischem oder nicht interaktivem Auffordern zum Senden von Geschenken“. Version 1.2.0 hatte genau solche Stellen. Diese Datei sagt, was geändert wurde und was als Risiko bleibt.

**Wichtig:** Kein Programm kann garantieren, dass ein Account nicht eingeschränkt wird. Die Regeln hier stammen aus Sekundärquellen (siehe `../REGELN-TIKTOK.md`), nicht aus dem Originaltext von TikTok. Entscheidend ist die Begründung, die TikTok in der App nennt.

## Was in 1.2.0 riskant war und was 1.3.0 daraus macht

| In 1.2.0 | Problem | In 1.3.0 |
|---|---|---|
| Laufband alle 4,5 s: „1 Rose = 10 € für die Staatskasse“, „Mit jedem Geschenk wächst dein Haus“, „Ab 1.000 Münzen wird dein Haus ein Schloss“ | Dauerschleife mit Geschenk-Aufruf, also genau „mechanisch/automatisch“ | Entfernt. Laufband wechselt alle 8 s und zeigt nur neutrale Infos (Spielgeld, Ziel-Stand, KI-Hinweis) |
| Karte „SO HILFST DU HEINZISTAN“ mit „1 ROSE +10 €, und dein Haus wächst“ und Preisliste „Villa ab 150 Münzen“ | Geschenk gegen Gegenleistung, wirkt wie ein Preis | Ersetzt durch „SO FUNKTIONIERT HEINZISTAN“ (Abstimmen, Haus, Likes, Spielgeld) |
| Haus wächst nach gespendeten Münzen (10 Stufen bis Schloss) | Geschenk = Belohnung, gestaffelt nach Wert | Haus wächst nur durchs Mitmachen: Abstimmen, Liken, Teilen. Geschenke ändern am Haus nichts |
| Geschenk = Münzen × 10 € in die Kasse, senkt den Hunger | Geschenk als Spielmechanik | Geschenk ändert Kasse und Stimmung nicht. Kein Umrechnungskurs mehr (`geld.proMuenze` gelöscht) |
| Banner „RIESEN-GESCHENK“ mit Feuerwerk, Geschenk-Name und Betrag | Je teurer, desto größer die Show = Anreiz | Jedes Geschenk bekommt dasselbe kleine „Danke, Name!“, ohne Name des Geschenks, ohne Wert, höchstens alle 15 s pro Zuschauer |
| „Top-Spender“ mit Krone, Rangliste nach Münzen, „210 Münzen gespendet“ | Wettbewerb ums Schenken | Entfernt. „Die größten Häuser“ zählt Baupunkte fürs Mitmachen. Geschenk-Werte werden nicht einmal gespeichert |
| Spotlight: „Mit jedem Geschenk wächst dein Haus weiter“, „noch X Münzen bis Villa“ | Persönlicher Geschenk-Aufruf bei jedem Ereignis | „Wer abstimmt, baut an seinem Haus mit“, Fortschritt in Baupunkten |
| 13 Sprachsätze wie „Eine Rose für Heinzistan! Dein Haus wird größer“, „Wer schenkt, bekommt ein größeres Haus“, „Neuer Top-Spender!“ | Gesprochener Aufruf bzw. Versprechen | Abgeschaltet (`"off": true`). Nach einem Geschenk kommen nur reine Dankes-Sätze |
| „Einreisegebühr bezahlt! Fünf Euro …“, „Zehn Euro für die Kasse“, Toast „+5 € Einreisegebühr“ | Klingt nach echter Zahlung | Sätze abgeschaltet, Toast ohne Betrag |
| „Glücks-Event“ mit Kleeblatt | Glücksspiel-Wortwahl | Heißt „Like-Meilenstein“ |
| Spielgeld nur ab und zu erwähnt | Beträge können nach echtem Geld aussehen | Dauerhaft im Bild: „Comic-Spiel · Spielgeld, kein echtes Geld · keine Gewinne · KI-Stimme“, dazu im Laufband und auf der Info-Karte |

Der Test `npm test` enthält einen **Regel-Check**: Er schlägt fehl, wenn in aktiven Sätzen, im Laufband, in den Entscheidungen oder im Overlay wieder Wörter wie Geschenk, Rose, Münze, Spende, Top-Spender, Gewinnspiel auftauchen.

## Restrisiko (ehrlich)

1. **Vorab aufgenommene Stimme in Dauerschleife.** Der Präsident redet in der Pause alle 7 bis 14 Sekunden mit festen Clips. Das kann als „nicht interaktiv“ gelten, auch ganz ohne Geschenk-Aufrufe. Das beste Gegenmittel bist du: selbst reden, Leute mit Namen begrüßen, im Chat antworten. Wer es ruhiger will: `sprache.dauerredenPauseSek` in `config.json` erhöhen, z. B. `[20, 40]`.
2. **Follow-Hinweise bleiben** („Wer folgt, bekommt ein Haus“). Das ist kein Geschenk-Aufruf und laut Recherche in Maßen erlaubt, kann bei zu viel Wiederholung aber auch auffallen.
3. **Euro-Beträge im Bild.** Die Kasse zeigt „€“. Die Kennzeichnung als Spielgeld ist dauerhaft sichtbar, ein flüchtiger Prüfer kann es trotzdem falsch lesen.
4. **Nur zwei Dankes-Clips.** Mehr Abwechslung wäre besser. Vorschläge zum Einsprechen: „Danke dir! Das ist lieb.“ · „Vielen Dank! Heinzistan winkt zurück.“ · „Oh, danke! Ich werd ganz rot.“ · „Dankeschön! Schön, dass du da bist.“
5. **Was du selbst sagst und schreibst**, prüft kein Programm: keine Geschenke erbitten (auch nicht im Titel), keine Preise oder Verlosungen versprechen.
6. **Die Wortliste im Regel-Check ist kein Verständnis.** Neue Formulierungen erkennt sie nicht. Wer Texte ergänzt, muss mitdenken.

## Vor dem Live

- Titel ehrlich, z. B. „Comic-Spiel mit KI-Stimme · alles Spielgeld · keine Gewinne“.
- In TikTok als **KI-generierter Inhalt** kennzeichnen.
- `npm test` muss grün sein.
- Nicht stundenlang allein laufen lassen.

## Nachtrag 1.4.0: Control Panel und Geschenk-Einstellungen

Im Control Panel (`/panel.html`) lassen sich Geschenk-Funktionen wieder einschalten: großes Dank-Banner, Geschenk-Name, ein Hinweis-Banner alle X Minuten, Spielgeld und Baupunkte je Dank. **Im Standard ist alles aus**, und das ist die Einstellung, die zu den Regeln oben passt.

Wer etwas davon einschaltet, geht bewusst Risiko ein. Grob von harmlos nach heikel:

1. Großes Dank-Banner, Geschenk-Name zeigen: Dank ist erlaubt, wird aber auffälliger.
2. Spielgeld je Dank: ein Geschenk bewirkt wieder etwas im Spiel.
3. Hinweis-Banner alle X Minuten: ein automatisch wiederholter Hinweis auf Geschenke. Genau diese Art hat TikTok bemängelt. Darum technisch begrenzt: frühestens alle 3 Minuten, nur in der Pause, auf Wunsch nur bei aktivem Chat.
4. Baupunkte je Dank und Geschenk-Texte im Laufband: Geschenk gegen Gegenleistung bzw. Dauerschleife. Das ist der Zustand von 1.2.0.

Die Ampel im Panel zählt diese Punkte zusammen. Sie ist eine Einschätzung, keine Auskunft von TikTok.

## Nachtrag 1.6.0: Geschenke im Konto

Auf Wunsch zählen Geschenke wieder in der Staatskasse, und im Konto steht „🎁 Geschenke“ als Einnahme-Quelle. Das ist ein **bewusst eingegangenes Restrisiko**: Ein Geschenk bewirkt etwas im Spiel (Gegenleistung) und wird dauerhaft im Bild gezeigt. Entschärft ist es so weit es geht:

- Immer ein **fester** Betrag je Geschenk (Standard 10 € Spielgeld), nie nach Größe oder Anzahl.
- Kein Aufruf im Bild oder in der Sprache („schenkt, dann …“), kein Geschenk-Name, keine Rangliste, kein Hauswachstum durch Geschenke.
- Die Ampel im Panel steht dadurch im Standard auf **mittel**. Mit Betrag 0 steht sie auf niedrig und das Konto zeigt weiter 0 € bei Geschenken.

Wenn TikTok wieder einschränkt: im Panel „Spielgeld für die Kasse je Geschenk“ auf 0 stellen.
