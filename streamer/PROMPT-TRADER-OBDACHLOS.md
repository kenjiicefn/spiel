# Prompt: „Trader oder Obdachlos?“ (TikTok-Comic-Serie + Live-Overlay)

Kopiere alles unter der Linie in den Chat deines Kollegen (Claude Code mit Zugriff auf das Repo).

---

Baue für mein TikTok-Projekt **„Trader oder Obdachlos?“** zwei Dinge, nach dem Vorbild meiner bestehenden Serie **„Streamer oder Obdachlos?“**: (1) die **Skripte** für die Comic-Folgen und (2) das **Live-Programm** (Node.js-Overlay für OBS, 1080×1920, Spielgeld, A/B-Abstimmung, Sprachclips). **Gleiches System, gleiche Technik, nur mit Trading-Thema, Trading-Optik und einer neuen Hauptfigur.**

## Vorlage im Repo
Repo `kenjiicefn/spiel`, Branch `claude/peaceful-ritchie-vdes0q`:
- Live-Programm: Ordner `streamer/live/` (Version 2.0.0). Kopiere ihn nach `streamer/trader-live/` und passe ihn an. Lies zuerst `README.md`, `lib/game.js`, `lib/sayings.js`, `lib/panel.js`, `lib/safe.js`, `config/*.json`, `public/overlay.*`, `public/panel.*` und `test/`.
- Serie/Skripte: `streamer/konzept.md`, `folgenplan.md`, `README.md`, `ARBEITSREGELN.md`, `src/story.py` (Skript-Daten je Folge, z. B. `tag1()` bis `tag5()`), `src/gen_docs.py` (schreibt `tag-XX/script.md`).
- **Kopiere keine Figuren, Namen oder Bilder von Max, Kowalski, Pixel, Chad, Goat.** Nur die Technik. Das Design muss eigenständig sein und sich vom Streamer-Format unterscheiden (andere Farben, anderer Wohnort).

## Die Serie
- **Hauptfigur:** 19 Jahre alt, **kein Geld, fast obdachlos**. Name und Aussehen schlägst du vor (Vorschlag: „Nico“, dunkler Hoodie, Kopfhörer, Handy mit Trading-App). Ich bestätige.
- **Story:** Er hat sein letztes Geld und tradet damit per Handy in der Trading-App. Die Community entscheidet jeden Trade per **A/B-Abstimmung** (TikTok-Kommentar-Umfrage am Ende jeder Folge). Verluste erhöhen das **Rauswurf-Risiko** (Vermieterin, Mahnung, Räumung). Ziel: von fast nichts zu **Multimillionär in 100 Tagen**.
- **Zuschauer-Interaktion in den Videos:** Like = 1 €, Kommentar = 2 €, Teilen = 5 €, Follower = 10 € (Story-Geld für die Folge). Jede Folge beginnt mit der Abrechnung der Vorfolge und endet mit A/B. Du bekommst die Zahlen von mir („los“), du rufst nichts selbst ab.
- **Folgenplan:** Schreibe `folgenplan.md` für 100 Tage grob (Akt 1 Überleben, Akt 2 Aufstieg, Akt 3 Absturz/Margin-Call, Akt 4 Finale) und danach **Tag 1 komplett als Skript** (Szenen, Zeilen mit Sprecher, Untertitel-Text, Sound-Hinweise, Caption, angepinnter Kommentar, A/B am Ende). Videos höchstens **150 Sekunden**.
- Nebenfiguren schlägst du vor (z. B. Vermieterin, Trading-Kumpel, ein Guru-Gegenspieler). Keine Kopien der Figuren aus meiner anderen Serie.

## Das Live-Programm (Anpassungen gegenüber der Vorlage)
- **Thema:** alle Texte, Ziele und Entscheidungen auf Trading gebogen. Name im Overlay „TRADER oder OBDACHLOS?“, Kontoauszug „SPIELGELD-KONTO · [Name]“.
- **Ziele (`goals.json`):** 20–25 Ziele mit Symbol aus `public/icons.js` (kleine Schritte wie Kaffee/Pizza bis zu Trading-Setup, Büro, Wohnung, Villa; Endziel Hedgefonds-Chef oder Multimillionär). Frage mich kurz nach Namen und Preisen.
- **Entscheidungen (`decisions.json`, mindestens 17):** Trades mit **erfundenen** Werten (z. B. Meme-Coin „BONKI“, Trading-Bot, Kredit, Insider-Tipp, Trading-Guru, Hebel, Crash), jeweils A/B mit Gewinn, Verlust, Chance, Rauswurf-Wirkung. **Keine echten Aktien, Coins, Tickersymbole oder Marken.**
- **Optik:** Overlay in anderen Farben (z. B. Dunkelblau/Lila statt Orange), Trading-Details (Kurslinien, Monitore). Die Figur als eigene Variante (der vorhandene Sprite `public/img/max_*.png` kann als Grundlage umgefärbt werden, aber mit neuer Frisur/Outfit, kein 1:1-Abbild).
- **Port 3005**, `tiktokUsername` auf `traderoderobdachlos` (ich passe es bei Bedarf an). Version bei 1.0.0 beginnen (`CLIENT_VER`/`OVERLAY_VERSION` und `package.json` gemeinsam hochzählen).

## Pflicht: TikTok-sicher (das hat mich schon mehrfach den Kanal gekostet)
Mein Streamer-Kanal wurde mehrfach eingeschränkt wegen **„mechanisches, automatisches oder nicht interaktives Auffordern zum Senden von Geschenken“** (Geschenke gesperrt, LIVE-Sichtbarkeit eingeschränkt). Daraus folgt für dieses Projekt **von Anfang an**:
1. **Keine Aufforderungen zu Geschenken** (weder gesprochen noch im Banner), keine Wörter wie „Rose“, „Geschenk“, „Spende“ in Dauer-Sprüchen oder Bannern. Nur ein **Danke nach einem Geschenk** (Reaktion).
2. **Geschenke geben standardmäßig kein Spielgeld** (`giftsGiveMoney: false`), keine Rangliste/Top-Spender sichtbar, Dankes-Sätze versprechen kein Geld. Likes, Folgen und Teilen dürfen Spielgeld geben. Schalter im Panel, Standard sicher.
3. **Kein Glücksrad oder anderes Zufallsspiel für Geschenke**; Zufallsspiele standardmäßig aus oder nur per Knopf.
4. **Aufforderungen (Liken/Folgen/Teilen/Abstimmen) nur auf Knopfdruck** (`ctaMode: manual`), nicht in Dauerschleife.
5. **Alles Geld als „Spielgeld“ kennzeichnen** (Stempel „SPIELGELD · KEIN ECHTES GELD“ im Overlay, in Danke-Meldungen, Kauf-Animation).
6. **Trading-Hinweise:** Kein Finanzrat und kein Gewinnversprechen. Im Overlay und in der Video-Caption: „Comic · Spielgeld · kein Finanzrat“. Keine Aufrufe, echtes Geld zu traden, keine Links zu Brokern.
7. KI-Stimme in TikTok als KI-generiert kennzeichnen (Hinweis „KI-STIMME“ in der Sprechblase ist in der Vorlage schon drin).
8. Mach zusätzlich einen **„Maximal sicher“-Knopf** im Panel (stellt alles Riskante aus) wie in der Vorlage (`preset.safe`).
Ich konnte TikToks offizielle Seiten nicht selbst lesen und nur Suchergebnisse prüfen. **Sage mir ehrlich, dass keine Garantie gegen Einschränkungen möglich ist.**

## Interaktionen
Übernimm aus der Vorlage: A/B-Entscheidungen, Wunschlisten-Abstimmung, Kowalski-/Vermieter-Alarm (Chat schreibt A), Zahlenraten, Herzchen-Welle, Doppel-Minute, Danke-Streifen mit Namen, Follow-Serie, „Max sagt“-Textfeld im Panel (Figur sagt einen getippten Satz). Das Glücksrad nur als Schalter, Standard aus. Denke dir **2 bis 3 neue Chat-Spiele mit Trading-Bezug** aus (z. B. „Kurs erraten: steigt oder fällt?“ per A/B, „Kaufen-Verkaufen-Duell“, „Chart-Wort“), **ohne** Geschenke und ohne Geld-Tausch.

## Stimme (erst nur der Prompt, keine Aufnahmen)
Standard: **`voice: false`** (nur Sprechblasen-Text, im Overlay „KI-STIMME“-Beschriftung nur wenn Audio läuft). **Erzeuge keine Sprachclips und gib keine Credits aus.** Schreibe stattdessen eine Datei `PROMPT-STIMME.md`, die ich später einem Kollegen mit ElevenLabs gebe:
- **Voice-Design-Beschreibung** der Hauptfigur (Alter, Tonfall, Tempo; 19-jähriger Mann, schnell, panisch-ironisch, direkt in die Kamera) und der Nebenfiguren. Voice Design lehnt Kinderstimmen ab, Figuren sind mindestens 19.
- **Satzliste** je Kategorie mit **Dateinamen, Kategorie, Text, Zeichenzahl** (1 Zeichen = 1 Credit), Gesamtsumme. Kategorien wie in `public/audio/lines.json` der Vorlage (join, follow, rose/gift-Danke ohne Geldversprechen, idle, vote_*, decision_*, result_*, outcome_*, cta_* mit Like/Folgen/Teilen/Abstimmen, quiet, greet_*, mood_*, milestone_*, wish_*, rush_*, alarm_*, guess_*, hearts_*, buy_<ziel> für jedes Ziel, game_over, new_round, win). Pro Kategorie 3–6 Sätze, Zahlen ausgeschrieben, keine Wiederholung zu anderen Sätzen, **keine Geschenk-Aufforderung**.
- **Anweisungen für die Aufnahme:** Modell `eleven_v4`, **nur eine Variante** (Variante 1), pro Aufnahme höchstens ca. 950 Zeichen, jeden Clip mit Spracherkennung gegen den Text prüfen, Dateien nach dem Schema der Vorlage benennen, in `public/audio/` ablegen und in `lines.json` eintragen (`quelle`, `dur`). Gib in `lines.json` für noch nicht aufgenommene Sätze `file: null` an, damit das Programm sie schon als **Text** zeigt und später nur die Datei eintragen muss.
- **Nenne mir vor dem Erzeugen die Satzliste mit Zeichenzahl und warte auf mein Ja.**

## Qualität und Arbeitsweise
- **Tests** (`npm test`) für alles Neue: Ziele, Kauf, Wunschliste, Danke-Meldungen, Verlauf, Panel-Befehle mit ungültigen Eingaben, Zugriffsschutz nur localhost, Geschenke ohne Spielgeld, Strikt-Modus. Alle Tests müssen grün sein.
- **Panel** (Reiter STEUERUNG am rechten Rand im Browser, `/panel.html`, nie im OBS-Format) wie in der Vorlage, nur localhost.
- Zeige mir **Screenshots** (Overlay, Regal, Banner, Kauf-Animation, Wunschliste, Panel) **bevor** du die ZIP baust. Baue die ZIP **ohne `node_modules` und ohne `data/`**, mit README für Windows/OBS und `START-LIVE.bat`, `START-TEST.bat`, `CHECK-TIKTOK.bat`.
- Sage ehrlich, was **nicht** getestet ist (die echte TikTok-Verbindung kannst du in der Cloud nicht testen) und frage mich beim ersten Live nach einem Foto vom Overlay und vom schwarzen Fenster.
- Antworte auf Deutsch, locker, kurz. Keine Passwörter oder Schlüssel in Chats oder Dateien.

## So arbeitest du mit mir
**Frage mich zuerst kurz, in einer Nachricht (mit Klick-Optionen):** Name/Aussehen der Hauptfigur, Ziele und Preise, Folgen-Länge, wie viel Spielgeld pro Like/Folgen/Teilen, und ob du zuerst das Skript oder das Live-Programm bauen sollst. Dann Folgenplan und Tag 1 zeigen und auf mein Ja warten, bevor du etwas erzeugst (Bilder, Stimmen, Video). Schreibe nach jedem abgeschlossenen Schritt einen kurzen Stand.
