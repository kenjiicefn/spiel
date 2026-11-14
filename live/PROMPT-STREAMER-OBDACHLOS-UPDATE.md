# Update-Prompt: Overlay von „Streamer oder Obdachlos“ um Ziele, Regal und Steuer-Panel erweitern

Kopiere alles unter der Linie in den Chat, in dem das Live-Programm für „Streamer oder Obdachlos“ gebaut wurde.

---

Du hast für mein TikTok-Projekt „Streamer oder Obdachlos“ ein Live-Programm gebaut (Node.js, Overlay 1080×1920 für OBS, Spielgeld-Konto, A/B-Abstimmung, vorab erzeugte Sprach-Clips). Bitte **erweitere es** um die folgenden Funktionen. Alles, was es schon gibt, bleibt. Das Design bleibt **eigenständig und passend zu meiner Streamer-Wohnung**, es soll nicht wie das Overlay eines anderen Formats aussehen. Falls du Zugriff auf das Repo `kenjiicefn/spiel` (Branch `claude/charming-turing-0mwk6f`, Ordner `live/`, Version 1.13.0) hast, lies dort `game.js`, `speech.js`, `server.js`, `goals.json`, `public/icons.js`, `public/overlay.*`, `public/panel.html` und `test/game.test.js` als Vorlage für die Logik. **Kopiere keine Figuren, Namen oder Bilder von Max**, nur die Technik.

## 1. Ziele zum „Kaufen“ mit Bildern und Regal
- 15 bis 25 Ziele in einer Datei `goals.json`: Name, Preis, Symbol, Wirkung auf das Risiko (Obdachlos-Risiko). Viele **kleine Schritte** (ca. 20 bis 150 €: Kaffee, Pizza, Handy-Stativ, Ringlicht, Kopfhörer), dann mittlere (Webcam, Mikro, Tastatur, Monitor, Schreibtisch, Gaming-Stuhl, Kamera, Gaming-PC), dann große (Studio, Auto, eigene Wohnung …) bis zum **Endziel** (wird nie abgebucht). Passe Namen und Preise an meine Geschichte an und **frage mich dazu kurz**.
- Symbole als **selbst gezeichnetes SVG** in einer Datei `public/icons.js` (keine fremden Bilder). Ein **Regal** im Overlay zeigt gekaufte Dinge farbig, offene als Silhouette, das nächste blinkt. Die Ziel-Karte zeigt das aktuelle Ziel mit Symbol.
- Beim Erreichen: Betrag wird abgebucht, Risiko ändert sich, kurze Kauf-Animation („GEKAUFT!“, Konfetti, ca. 4 s), und die Figur sagt einen eigenen Kauf-Satz.
- **Wunschlisten-Abstimmung:** Alle paar Entscheidungen (`wishEvery` in der config) fragt die Figur per A/B im Chat, welches von zwei offenen Zielen als Nächstes gekauft wird.

## 2. Mitmach-Feld statt „So hilfst du“-Dauerbanner (TikTok-sicher)
- **Kein Banner, das dauerhaft läuft.** Ein Feld im Overlay zeigt nur **gelegentlich** (alle 4 bis 7 Minuten, ca. 24 Sekunden, nur wenn im Chat etwas los ist) drei freundliche, freiwillige Hinweise: Liken, Folgen, Teilen, Chatten, Abstimmen (mehrere Textvarianten, mit Abwechslung, Texte in einer Datei `texts.json`). **Keine Geschenk-Texte, kein „Geschenk = Geld“, kein Umrechnungskurs.**
- Sonst zeigt dasselbe Feld ein **Tagesziel** (z. B. Chat-Nachrichten) oder bei Challenge/Mini-Spiel die jeweilige Leiste.
- Likes können Spielgeld geben (`likeEuro`, `likePer` in der config). Alle Beträge im Bild tragen die Einheit **„Spiel-€“**.
- Im Panel ein- und ausschaltbar.

## 3. Mehr Abwechslung und mehr Zuschauer-Interaktion
- **Danke-Streifen** für Dank (nach einem Geschenk, **ohne** Geschenk-Name, Wert oder Betrag), Follower, Teilen, neue Zuschauer und Wiederkehrer **mit Namen** (lange Namen mit „…“ kürzen, Zierschriften per NFKC normalisieren, nie leer). Chat-Texte werden **nicht** angezeigt, nur im Hintergrund auf A/B geprüft.
- **Mini-Event „Bonus-Minute“** (zufällig alle 10 bis 15 Minuten eine Minute lang zählen Likes, Folgen und Teilen doppelt; Geschenke zählen nie).
- **Aufforderungen** (Liken, Folgen, Teilen, Chatten, Abstimmen; **nie Geschenke**) höchstens alle 4 bis 7 Minuten und nur bei aktivem Chat, abwechslungsreich, nie zweimal dieselbe hintereinander, „Abstimmen“ nie während einer Abstimmung.
- **Tageszeit-Begrüßung** (Morgen, Tag, Abend, Nacht), Sätze zur Live-Dauer (30, 60, 120 Minuten), Konto-Meilensteine (100, 1.000, 10.000 …), Like-Marken, neue Zuschauer, Wiederkehrer, lange Stille. **Keine Top-Spender-Liste** (Anreiz zum Schenken): stattdessen eine **Fan-Wand** mit Punkten fürs Mitmachen (Abstimmen, Mini-Spiele, Folgen, Teilen).
- **Tagesform:** Pro Live wird eine Stimmung gewählt (z. B. gut, müde, hungrig, nervös; nie dieselbe wie beim letzten Mal), sie färbt die Dauerreden und steht im Overlay.
- **Wiederholungssperre:** `data/history.json` merkt sich gespielte Sätze (letzte 12 Stunden werden ausgelassen), auch über Neustarts hinweg. `data/` in `.gitignore`.

## 4. Steuer-Panel („Slide-Modul“)
- Ein **ausklappbarer Reiter „STEUERUNG“ am rechten Rand** der Overlay-Seite und eine eigene Seite `/panel.html`. Das Panel erscheint **nur im normalen Browserfenster**, wenn neben der Bühne Platz ist (ab ca. 330 px). **Nie im OBS-Format 1080×1920** (`?panel=1` erzwingt es, `?panel=0` verhindert es immer).
- Funktionen als große Buttons (Deutsch): neues Ziel hinzufügen (mit Symbol-Auswahl), Ziele bearbeiten, löschen, umsortieren, als aktuelles Ziel wählen, sofort erreichen, überspringen, zurücksetzen; Kontostand setzen und +/- Schnellbuttons (+100, +1.000, +10.000, −100, −1.000), Risiko setzen; Entscheidung starten oder überspringen, Abstimmungsdauer ändern; Doppel-Minute starten; neue Runde, Game Over; Dauerreden aus, leise, normal, viel; Tagesstimmung wählen; die Figur einen Satz einer gewählten Kategorie **sofort sagen lassen**; Geld-Werte (Folgen, Teilen, Likes, Like-Meilenstein) ändern; Mitmach-Feld an/aus; **Sicherer Modus** und **Regel-Check** (siehe Abschnitt 7). Der aktuelle Zustand wird live angezeigt.
- Änderungen werden **dauerhaft gespeichert** (`goals.json`, `data/settings.json`), damit ich nichts neu machen muss. Ungültige Werte in der Datei beim Laden ignorieren (`__proto__` und ähnliche Schlüssel blocken).
- **Sicherheit (Pflicht):** Alle Steuer-Endpunkte (`/api/panel/...`) nur von **localhost** (127.0.0.1 oder ::1), mit passendem Host-Kopf, ohne fremde Origin und ohne Proxy-Kopf, sonst **403**. POST nur mit JSON. Eingaben prüfen (Zahlenbereiche, Name höchstens 28 Zeichen, HTML-Zeichen entfernen).

## 5. Sätze und Töne
- Wiederverwendbar ist ein Paket **`soundquellen-universell.zip`** (hat dir der Nutzer vielleicht gegeben): 29 selbst erzeugte Soundeffekte plus universelle Sprach-Clips mit der Stimme des anderen Formats. Die Sprach-Clips passen nur, wenn meine Figur dieselbe Stimme hat. **Frage mich, welche Stimme meine Figur hat**, und nimm sonst die Textliste `Sprachsaetze-universell.md` zum Neuaufnehmen.
- Neue Sätze erzeugst du per ElevenLabs (Modell `eleven_v4`, **nur eine Variante**, pro Aufnahme höchstens ca. 950 Zeichen, sonst Zeitüberschreitung, jeden Clip danach mit Spracherkennung gegen den Text prüfen). **Nenne mir vor dem Erzeugen die Satzliste mit Zeichenzahl und warte auf mein Ja** (1 Zeichen = 1 Credit).

## 6. Qualität und Arbeitsweise
- **Tests** (`npm test`): Ziele, Kauf, Wunschliste, Danke-Meldungen, Verlauf, Tagesform, Panel-Befehle mit ungültigen Eingaben und der Zugriffsschutz.
- **Versionsprüfung:** Overlay-Version (`CLIENT_VER`) und `package.json` gemeinsam hochzählen.
- Zeige mir **Screenshots** (Regal, Banner, Kauf-Animation, Wunschlisten-Abstimmung, Panel, Overlay mit Panel im Browser) **bevor** du die ZIP baust. Layout 1080×1920 darf sich nicht überlappen.
- Sage ehrlich, was **nicht** getestet ist (die echte TikTok-Verbindung kannst du in einer Cloud-Umgebung nicht testen).
- Antworte auf Deutsch, locker, kurz. Keine Passwörter oder Schlüssel in Chats oder Dateien.
- Wichtiger Hinweis von mir: Mein Account hatte eine Einschränkung wegen „nicht originaler oder reproduzierter Inhalte“. Lass das Programm deshalb **nicht allein den ganzen Live tragen**: Biete einen ruhigen Modus (Figur spricht nur bei Ereignissen) und kennzeichne die KI-Stimme in TikTok.

Frage mich zuerst kurz (in einer Nachricht): Ziele und Preise, Name und Charakter der Figur, welche Stimme, wie viel Spielgeld pro Like/Folgen/Teilen, und ob du zuerst Screenshots oder gleich alles bauen sollst.

## 7. Sicherheitsregeln für TikTok LIVE (Pflicht, gilt für alles oben)
Mein anderes Format („Max LIVE“) hat wiederholt LIVE-Einschränkungen bekommen wegen „mechanischem, automatischem oder nicht interaktivem Auffordern zum Senden von Geschenken“ und war einmal gesperrt. Darum baust du **konservativ**:
1. **Keine Aufforderung zu Geschenken, Spenden, Rosen, Diamanten, Münzen oder Ähnlichem**, weder im Bild noch in gesprochenen Sätzen, Challenges, Events oder Mini-Spielen. Keine Gegenleistung für Geschenke („Geschenk = X“). Ein Geschenk darf **nur Dank** auslösen (Animation, Satz, Namens-Streifen ohne Geschenk-Name und ohne Wert) und höchstens einen kleinen **festen** Spielgeld-Bonus (Config `giftsGiveMoney`, Standard an, und `giftMessages`: false ignoriert Geschenke komplett). Dank-Sätze dürfen nichts versprechen und keinen Betrag nennen.
2. **Regel-Check als Test:** ein Skript `npm run lint:rules` (auch in `npm test`), das **alle** Texte, die im Bild landen können (Overlay-HTML und -Skripte, Event-/Challenge-/Mini-Spiel-/Ziel-/Entscheidungs-Dateien, aktive Sprachzeilen, Panel), nach verbotenen Mustern durchsucht (geschenk, schenk, rose, diamant, münze, coin, gift, spende/spendier, donat, löwe, universum, „echtes Geld“ außer verneint, „unterstützen“ im Zusammenhang mit Geld) und bei Treffern **fehlschlägt**. Ausnahmen nur über eine **dokumentierte Whitelist** (Dank-Kategorien, technische Schlüssel). Sprachzeilen, die gegen die Regeln verstoßen, bekommen ein Flag `"off": true` und werden nie gespielt (MP3 nicht löschen).
3. **Sicherer Modus** im Panel (Standard **an**, wird gespeichert): sperrt Wörter der Sperrliste hart, auch wenn jemand sie einträgt (neue Ziele, Sätze, Definitionen). Im Panel eine **Regel-Check-Liste** (grün/rot) aus dem Lint-Ergebnis.
4. **Spielgeld und KI klar kennzeichnen:** dauerhaft sichtbar „SPIELGELD · KEIN ECHTES GELD“ (z. B. als Stempel am Kassenbon), Einheit „Spiel-€“ bei allen Beträgen, eine **rotierende Hinweisleiste** (Comic-Spiel · alle Beträge Spielgeld · keine Gewinne, keine Auszahlung · Stimmen KI-generiert · niemand muss etwas tun). Begriffe wie „Spendendose“ gibt es nicht.
5. **Keine Zufalls-/Glücksspiel-Mechaniken** (Lotto, Lucky Spin, Verlosung, Rubbellos, Gewinnspiel, „Glücks-Event“, Prozent-Chance für Zuschauer-Einsätze). Nichts, wofür Zuschauer etwas bezahlen oder liken müssen, um zu „gewinnen“. Mini-Spiele kosten nichts und zahlen nur Spielgeld.
6. **Interaktiv statt mechanisch:** Figuren reagieren auf **echte Ereignisse** (neue Zuschauer, Wiederkehrer, Follower, Likes-Marken, Challenges, Mini-Spiele, Abstimmungen), nicht in Dauerschleife. Aufforderungen selten, mit Abwechslung, nur bei aktivem Chat. Verlauf gegen Wiederholungen.
7. **Ehrlich zu mir:** Schreibe mir eine kurze Datei `REGELN-TIKTOK.md` (Was ist laut deiner Recherche riskant? Was hast du geändert? Was bleibt Restrisiko?) und weise darauf hin, dass Recherche-Ergebnisse oft **nicht** der Originaltext von TikTok sind und ich im TikTok-Hilfecenter gegenprüfen soll. Vorgefertigte Stimmen, Wiederholungen und Spielgeld-Optik bleiben ein Restrisiko, das du nicht wegtesten kannst. Rate mir, im Live selbst zu sprechen und zu antworten, den Live-Titel ehrlich zu beschriften (KI-Stimme, Spielgeld) und das Programm nicht stumm in Dauerschleife laufen zu lassen.
8. Prüfe zusätzlich per Skript (Playwright), dass im **gerenderten DOM** über einen simulierten Durchlauf kein verbotenes Wort auftaucht (Dank-Sätze nach Geschenken ausgenommen), und zeige mir Screenshots.
