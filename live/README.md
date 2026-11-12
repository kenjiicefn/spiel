# Max LIVE – Live-Programm für TikTok (Windows + OBS)

Max geht live: Er redet automatisch mit vorgefertigten Sätzen (Stimme aus ElevenLabs, 122 Clips),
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
- Rose = 100 €, Folgen = 1 €, Teilen = 10 € (Spielgeld), Ziele, Abstimmungszeiten, Reden-Pausen.
- Entscheidungen stehen in `decisions.json` (12 Stück, beliebig erweiterbar).

## Wichtig / ehrlich
- **Die TikTok-Verbindung konnte hier nicht getestet werden** (kein Zugriff auf TikTok aus meiner Umgebung).
  Spiellogik, Sätze und Overlay sind getestet (`npm test`, Simulation, Screenshot).
  Beim ersten Live bitte kurz beobachten, ob Chat/Geschenke im Overlay ankommen.
- Verwendet die inoffizielle Bibliothek `tiktok-live-connector`; TikTok kann sie jederzeit brechen (dann `npm update`).
- Max' Stimme ist KI-erzeugt: in TikTok "KI-generierter Inhalt" kennzeichnen.
- Es werden keine neuen Sätze live generiert; nur die Clips in `public/clips` werden abgespielt (keine laufenden Kosten).
- Neue Sätze: `tools/lines.src.json` ergänzen, aufnehmen, `tools/build_bank.py` laufen lassen.

## Schnellstart (Windows)
- `START-TEST.bat` doppelklicken: Simulation ohne TikTok (zum Ausprobieren).
- `START-LIVE.bat` doppelklicken: echt, mit TikTok (vorher live gehen). Öffnet das Overlay im Browser, beim ersten Mal wird `npm install` automatisch ausgeführt.
