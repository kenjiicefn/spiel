# Streamer oder Obdachlos? – LIVE (v1.0.0)

Spielgeld-Overlay für TikTok LIVE. Der Chat entscheidet (A/B), Geschenke/Follows/Teilen/Likes füllen Max' **Spielgeld-Konto**. Hat nichts mit dem Geld aus den Videos zu tun. Sprachclips sind **KI-Stimmen (ElevenLabs)** – bitte im Live kennzeichnen ("KI-generierte Stimmen").

## Einrichten (Windows)
1. **Node.js LTS** installieren: https://nodejs.org (Standard-Optionen).
2. ZIP entpacken, z. B. nach `C:\streamer-live`.
3. **START-TEST.bat** doppelklicken: Simulator, ohne TikTok. Browser öffnet das Overlay mit Debug-Ansicht. (Erster Start installiert Pakete, braucht Internet.)
4. Wenn alles gut aussieht: Fenster schließen.

## Live gehen
1. TikTok LIVE Studio / OBS: Live starten.
2. **START-LIVE.bat** doppelklicken (schwarzes Fenster offen lassen!). Es beendet alte Läufe auf Port 3001 selbst.
3. OBS / LIVE Studio: **Browser-Quelle** `http://localhost:3001/overlay.html`, Größe **1080 × 1920**. Audio der Browser-Quelle über OBS ausgeben ("Audio über OBS steuern" an).
4. Nach ~10 s steht im schwarzen Fenster "Verbunden mit @streameroderobdachlos". Sonst: "Ist der Live gestartet?" – es versucht alle 15–20 s neu.

## Prüfen ohne Risiko
- **CHECK-TIKTOK.bat**: 60 s Diagnose während du live bist. Schreib im Chat "A", gib ein Like. Zeigt, was ankommt (Chat/Geschenke/Follows …).
- `http://localhost:3001/api/status` – Zähler und Verbindungsstatus.
- `http://localhost:3001/overlay.html?debug` – Debug-Ansicht (Stimmen, Warteschlange, Log).
- Test-Ereignisse im Browser: `/api/test?type=A&u=Name`, `type=B`, `gift&u=Name&gift=Rose&repeat=3`, `follow`, `share`, `like&count=1000`, `decision`, `rent`, `gameover`, `reset`, `konto&v=5000`, `risk&v=80`.
- `npm test` (29 automatische Tests; 186 Sprachclips), `npm run sim` (Schnelllauf mit Simulator).
- Rot-Balken oben im Overlay = Overlay und Programm haben verschiedene Versionen → Browser-Quelle in OBS neu laden (Cache leeren), Programm neu starten.

## Spielregeln (alles in `config/`)
- **config.json**: Startgeld, Werte (Follow 10 €, Teilen 5 €, Rose 100 €, 1 Diamant = 10 €), Zeiten, Miete, Risiko, Likes (alle 1000 Glücks-Event).
- **decisions.json**: 17 A/B-Entscheidungen (win/lose/chance/Risiko). Mehr einfach dazuschreiben.
- **goals.json**: 27 Ziele nacheinander. Ziele werden freigeschaltet, nicht abgezogen.
- Abstimmung: im Chat **A** oder **B** (auch 1/2, "Option A", mit Emojis). Pro Person zählt die letzte Stimme. Stimmen in der Pause zählen für die nächste Abstimmung. Chat-Text wird nie angezeigt.
- Rauswurf-Risiko 100 % = Game Over, neue Runde.

## Optional: TikTok-Signatur-Schlüssel
Falls die Verbindung mit einem Sign-Fehler scheitert: `set TIKTOK_SIGN_API_KEY=dein_key` vor dem Start (in einer eigenen Eingabeaufforderung). Niemals in Dateien oder Chats schreiben.

## Ehrlich: Teststand
Getestet (Cloud): Spielogik, Stimmen-Erkennung, Ereignis-Formate (alte/neue Feldnamen), Sprecher-Warteschlange, Overlay im Simulator. **Nicht testbar in der Cloud: die echte TikTok-Verbindung.** Beim ersten Live bitte ein Foto/Screenshot vom Overlay und vom schwarzen Fenster schicken, dann justiere ich nach.
