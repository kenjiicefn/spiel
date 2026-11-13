# Max LIVE – Live-Programm für TikTok (Windows + OBS)

Max geht live: Er redet automatisch mit vorgefertigten Sätzen (Stimme aus ElevenLabs, rund 400 Clips),
reagiert auf Follower, Geschenke, Teilen, Likes und Chat-Stichwörter, lässt per Chat über **A/B**
abstimmen und zeigt die Top-Spender. Alles ist **Spielgeld** und geht nicht in die Story ein.

## Einmalig einrichten
1. Node.js 20 oder neuer installieren (https://nodejs.org, LTS).
2. ZIP entpacken, Eingabeaufforderung im Ordner `live` öffnen:
   `npm install`

## Testen ohne TikTok (Simulation)
`npm run sim` – falsche Zuschauer, Chat und Geschenke laufen automatisch.
Dann im Browser http://localhost:3002/overlay.html öffnen (einmal klicken, damit der Ton starten darf).
Manuell auslösen: http://localhost:3002/api/test?type=gift (auch follow, share, A, B, decision).

## Echt live gehen
1. Erst in der TikTok-App live starten (Account `obdachlosodermillion`, Name in `config.json`).
2. `npm start`
3. **OBS**: Quelle "Browser" hinzufügen
   - URL: `http://localhost:3002/overlay.html`
   - Breite 1080, Höhe 1920
   - Häkchen "Audio über OBS steuern", damit Max' Stimme im Stream zu hören ist.
4. Optional bei Verbindungsproblemen: Umgebungsvariable `SIGN_API_KEY` setzen (Euler-Stream-Key).

## Einstellungen (`config.json`)
- Geld-Regeln: Rose = `euroPerDiamond` x `roseDiamonds` (100 €), Folgen `followEuro` (1 €), Teilen `shareEuro` (10 €), Likes `likeEuro` je `likePer` Likes (1 € je Like), Glücks-Event alle `likeEventEvery` Likes. Abstimmungszeiten, Reden-Pausen (`idleEverySec`, `ctaEverySec`), `quietSec` (Stille), `wishEvery` (alle wie viele Entscheidungen eine Wunschlisten-Abstimmung kommt), `miniEvent` (Doppel-Minute), `repeatBlockHours` (Wiederholungssperre).
  Das "So hilfst du"-Panel im Overlay liest diese Werte, es steht nichts fest im Bild.
- Entscheidungen stehen in `decisions.json` (42 Stück, beliebig erweiterbar).
- **Ziele** stehen in `goals.json` (20 Stück, von Kaffee 20 € bis Multimillionär 1,5 Mio.). Je Ziel: `id` (Kleinbuchstaben, eindeutig), `name`, `cost` (Preis), `icon` (Symbol, siehe unten), `rauswurfDelta` (Wirkung beim Kauf in Prozentpunkten, minus = besser). Das letzte Ziel (`"final": true`) wird nie abgebucht. Die Reihenfolge ist die Reihenfolge der Wunschliste.
  Neues Ziel: Eintrag in `goals.json` (oder bequem im Steuer-Panel) und einen Kauf-Satz `buy_<id>` aufnehmen (ohne Satz spricht Max einen allgemeinen "Weiter geht's"-Satz).
  Symbole: `public/icons.js` (selbst gezeichnetes SVG) und `ICON_KEYS` in `store.js`.

## Was im Overlay neu ist (1.11)
- **Regal / Wunschliste** unter Max: gekaufte Ziele stehen farbig im Regal, offene als Silhouette, das nächste Ziel blinkt. Kauf = Animation ("GEKAUFT!", Konfetti) und ein eigener Satz je Ziel.
- **"So hilfst du"** (gut sichtbar zwischen Abstimmung und Max): wechselt alle paar Sekunden Like / Folgen / Teilen / Rose / Geschenk. Dauerhaft darunter: "Auch nur ein Geschenk zählt".
- **Wunschlisten-Abstimmung**: alle `wishEvery` Entscheidungen fragt Max "Was soll ich als Nächstes kaufen?" (A/B zwischen zwei offenen Zielen, kostet nichts, der Gewinner wird das nächste Ziel).
- **Danke-Streifen** für Geschenke, Follower und Teilen (mit Namen, ohne Chat-Text) statt der Like-Leiste.
- **Doppel-Minute**: zufällig alle 10 bis 15 Minuten zählt eine Minute lang alles Geld doppelt (Overlay zeigt es groß).
- Max begrüßt je nach Tageszeit, würdigt Live-Dauer (30/60/120 min) und Konto-Meilensteine (100 / 1.000 / 10.000 / 100.000 / 1 Mio.), reagiert auf Top-Spender-Wechsel und lange Stille und fordert abwechselnd zum Liken, Folgen, Teilen, Schenken und Abstimmen auf (selten, nie zweimal dasselbe hintereinander).
- **Tagesform**: pro Live wird zufällig eine Stimmung gewählt (gut / müde / hungrig / nervös, nie dieselbe wie beim letzten Live), die Max' Dauerreden färbt. Steht oben rechts im Overlay.
- **Wiederholungssperre**: `data/history.json` merkt sich, welche Sätze wann gespielt wurden. Zuletzt gespielte Sätze werden `repeatBlockHours` (12 h) lang ausgelassen, nie gespielte zuerst. Die Datei darf gelöscht werden.

## Steuer-Panel (Buttons im Browserfenster)
- Öffne http://localhost:3002/overlay.html im normalen Browser-Fenster: ist neben der Bühne Platz, klappt rechts das Panel "STEUERUNG" aus (Reiter am rechten Rand). Oder separat: http://localhost:3002/panel.html (zweites Fenster). Mit `?panel=1` immer, mit `?panel=0` nie.
- **In OBS erscheint es nie**: die Quelle ist genau 1080x1920, dort ist kein Platz daneben (und `?panel=0` ist sicher).
- Funktionen: Ziele hinzufügen / bearbeiten / löschen / umsortieren / als nächstes wählen / sofort erreichen / überspringen / zurücksetzen; Kontostand setzen und +/- Schnellbuttons; Rauswurf setzen; Entscheidung starten/überspringen; Abstimmungsdauer; Dauerreden aus/leise/normal/viel; Tagesstimmung; Max einen Satz sagen lassen; Geld-Werte; "So hilfst du" an/aus; Doppel-Minute; neue Runde / Game Over.
- Änderungen werden gespeichert: Ziele in `goals.json`, Einstellungen in `data/settings.json` (überschreibt `config.json`, kaputte Werte werden ignoriert).
- Sicherheit: `/api/panel/...` antwortet nur auf Anfragen vom eigenen Rechner (127.0.0.1 / ::1, passender Host-Kopf, keine fremde Webseite als Herkunft); alles andere bekommt 403. Eingaben werden geprüft (Zahlenbereiche, Textlänge, keine HTML-Zeichen).

## Wichtig / ehrlich
- **Die TikTok-Verbindung konnte hier nicht getestet werden** (kein Zugriff auf TikTok aus meiner Umgebung).
  Spiellogik, Sätze und Overlay sind getestet (`npm test`, Simulation, Screenshot).
  Beim ersten Live bitte kurz beobachten, ob Chat/Geschenke im Overlay ankommen.
- Verwendet die inoffizielle Bibliothek `tiktok-live-connector`; TikTok kann sie jederzeit brechen (dann `npm update`).
- Max' Stimme ist KI-erzeugt: in TikTok "KI-generierter Inhalt" kennzeichnen.
- Es werden keine neuen Sätze live generiert; nur die Clips in `public/clips` werden abgespielt (keine laufenden Kosten).
- Neue Sätze: Liste in `tools/make_lines4.py` ergänzen (erzeugt `lines4.src.json` und die Aufnahmetexte `raw4_max*.txt` mit Zeichenzahl), jede Aufnahme (höchstens ca. 950 Zeichen, sonst bricht die API nach 30 s ab) mit ElevenLabs erzeugen und als `tools/raw/raw4_max<n>.mp3` ablegen, dann `python3 tools/build_bank4.py` (schneidet per Sprechblöcken + Whisper und hängt an `lines.json` an, meldet unsichere Clips).
- Neue Kategorien dieser Version: `buy_<ziel-id>`, `goal_next`, `regal_hint`, `cta_like|follow|share|gift|vote`, `greet_morning|day|evening|night`, `live_30|60|120`, `mood_gut|muede|hungrig|nervoes`, `milestone_100 ... milestone_1000000`, `quiet`, `wish_start`, `wish_result`, `event_start`, `event_end`; `topdonor_new` hat mehr Varianten.
- Hinweis: Die Doppel-Minute-Sätze nennen "doppelt". Wer `miniEvent.mult` ändert, sollte die Sätze neu aufnehmen.

## Schnellstart (Windows)
- `START-TEST.bat` doppelklicken: Simulation ohne TikTok (zum Ausprobieren).
- `START-LIVE.bat` doppelklicken: echt, mit TikTok (vorher live gehen). Öffnet das Overlay im Browser, beim ersten Mal wird `npm install` automatisch ausgeführt.

## Kontostand setzen
- **Sofort per Link** (Programm läuft): `http://localhost:3002/api/test?type=konto&v=1000000` setzt das Konto auf eine Million. Andere Zahl: `v=...` ändern.
- **Dauerhaft als Start** (nach Neustart): in `config.json` bei `startKonto` die Zahl eintragen, z. B. `"startKonto": 1000000`. Gilt auch nach einem Game Over.
- Ziele, die unter dem gesetzten Kontostand liegen, gelten als erledigt, **ohne dass etwas abgebucht wird**. Der Betrag bleibt also genau so, wie du ihn setzt. Das letzte Ziel (Multimillionär, 1,5 Mio.) bleibt offen.
