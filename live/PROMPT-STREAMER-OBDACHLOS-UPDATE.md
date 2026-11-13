# Update-Prompt: Overlay von „Streamer oder Obdachlos“ um Ziele, Regal und Steuer-Panel erweitern

Kopiere alles unter der Linie in den Chat, in dem das Live-Programm für „Streamer oder Obdachlos“ gebaut wurde.

---

Du hast für mein TikTok-Projekt „Streamer oder Obdachlos“ ein Live-Programm gebaut (Node.js, Overlay 1080×1920 für OBS, Spielgeld-Konto, A/B-Abstimmung, vorab erzeugte Sprach-Clips). Bitte **erweitere es** um die folgenden Funktionen. Alles, was es schon gibt, bleibt. Das Design bleibt **eigenständig und passend zu meiner Streamer-Wohnung**, es soll nicht wie das Overlay eines anderen Formats aussehen. Falls du Zugriff auf das Repo `kenjiicefn/spiel` (Branch `claude/charming-turing-0mwk6f`, Ordner `live/`, Version 1.11.0) hast, lies dort `game.js`, `speech.js`, `server.js`, `goals.json`, `public/icons.js`, `public/overlay.*`, `public/panel.html` und `test/game.test.js` als Vorlage für die Logik. **Kopiere keine Figuren, Namen oder Bilder von Max**, nur die Technik.

## 1. Ziele zum „Kaufen“ mit Bildern und Regal
- 15 bis 25 Ziele in einer Datei `goals.json`: Name, Preis, Symbol, Wirkung auf das Risiko (Obdachlos-Risiko). Viele **kleine Schritte** (ca. 20 bis 150 €: Kaffee, Pizza, Handy-Stativ, Ringlicht, Kopfhörer), dann mittlere (Webcam, Mikro, Tastatur, Monitor, Schreibtisch, Gaming-Stuhl, Kamera, Gaming-PC), dann große (Studio, Auto, eigene Wohnung …) bis zum **Endziel** (wird nie abgebucht). Passe Namen und Preise an meine Geschichte an und **frage mich dazu kurz**.
- Symbole als **selbst gezeichnetes SVG** in einer Datei `public/icons.js` (keine fremden Bilder). Ein **Regal** im Overlay zeigt gekaufte Dinge farbig, offene als Silhouette, das nächste blinkt. Die Ziel-Karte zeigt das aktuelle Ziel mit Symbol.
- Beim Erreichen: Betrag wird abgebucht, Risiko ändert sich, kurze Kauf-Animation („GEKAUFT!“, Konfetti, ca. 4 s), und die Figur sagt einen eigenen Kauf-Satz.
- **Wunschlisten-Abstimmung:** Alle paar Entscheidungen (`wishEvery` in der config) fragt die Figur per A/B im Chat, welches von zwei offenen Zielen als Nächstes gekauft wird.

## 2. „So hilfst du“-Banner (gut sichtbar, nicht nur im Footer)
- Deutlich sichtbares Banner im Overlay, das rotierend zeigt: Like = +x €, Folgen = +x €, Teilen = +x €, Rose = +x €, Geschenk = Geld. Die Werte kommen aus `config.json`, nicht fest eingebaut.
- Dauerhaft dabei: „Auch nur ein Geschenk zählt! Like und Folgen sind nicht nötig.“ Im Panel ein- und ausschaltbar.
- Likes können Geld geben (`likeEuro`, `likePer` in der config).

## 3. Mehr Abwechslung und mehr Zuschauer-Interaktion
- **Danke-Streifen** für Geschenk, Follower und Teilen **mit Namen** (lange Namen mit „…“ kürzen, Zierschriften per NFKC normalisieren, nie leer). Chat-Texte werden **nicht** angezeigt, nur im Hintergrund auf A/B geprüft.
- **Mini-Event „Doppel-Minute“** (zufällig alle 10 bis 15 Minuten eine Minute lang doppeltes Geld).
- **Aufforderungen** (Liken, Folgen, Teilen, Schenken, Abstimmen) alle 90 bis 150 Sekunden, abwechslungsreich, nie zweimal dieselbe hintereinander, „Abstimmen“ nie während einer Abstimmung.
- **Tageszeit-Begrüßung** (Morgen, Tag, Abend, Nacht), Sätze zur Live-Dauer (30, 60, 120 Minuten), Konto-Meilensteine (100, 1.000, 10.000 …), Top-Spender-Wechsel, lange Stille.
- **Tagesform:** Pro Live wird eine Stimmung gewählt (z. B. gut, müde, hungrig, nervös; nie dieselbe wie beim letzten Mal), sie färbt die Dauerreden und steht im Overlay.
- **Wiederholungssperre:** `data/history.json` merkt sich gespielte Sätze (letzte 12 Stunden werden ausgelassen), auch über Neustarts hinweg. `data/` in `.gitignore`.

## 4. Steuer-Panel („Slide-Modul“)
- Ein **ausklappbarer Reiter „STEUERUNG“ am rechten Rand** der Overlay-Seite und eine eigene Seite `/panel.html`. Das Panel erscheint **nur im normalen Browserfenster**, wenn neben der Bühne Platz ist (ab ca. 330 px). **Nie im OBS-Format 1080×1920** (`?panel=1` erzwingt es, `?panel=0` verhindert es immer).
- Funktionen als große Buttons (Deutsch): neues Ziel hinzufügen (mit Symbol-Auswahl), Ziele bearbeiten, löschen, umsortieren, als aktuelles Ziel wählen, sofort erreichen, überspringen, zurücksetzen; Kontostand setzen und +/- Schnellbuttons (+100, +1.000, +10.000, −100, −1.000), Risiko setzen; Entscheidung starten oder überspringen, Abstimmungsdauer ändern; Doppel-Minute starten; neue Runde, Game Over; Dauerreden aus, leise, normal, viel; Tagesstimmung wählen; die Figur einen Satz einer gewählten Kategorie **sofort sagen lassen**; Geld-Werte (Rose, Folgen, Teilen, Likes, Likes-Event) ändern; „So hilfst du“ an/aus. Der aktuelle Zustand wird live angezeigt.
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

Frage mich zuerst kurz (in einer Nachricht): Ziele und Preise, Name und Charakter der Figur, welche Stimme, wie viel Geld pro Like/Folgen/Teilen/Rose, und ob du zuerst Screenshots oder gleich alles bauen sollst.
