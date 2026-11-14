# Streamer oder Obdachlos? – LIVE (v2.0.1)

Spielgeld-Overlay für TikTok LIVE. Der Chat entscheidet (A/B), Geschenke/Follows/Teilen/Likes füllen Max' **Spielgeld-Konto**. Hat nichts mit dem Geld aus den Videos zu tun. Sprachclips sind **KI-Stimmen (ElevenLabs)** – bitte im Live kennzeichnen ("KI-generierte Stimmen").

## Einrichten (Windows)
1. **Node.js LTS** installieren: https://nodejs.org (Standard-Optionen).
2. ZIP entpacken, z. B. nach `C:\streamer-live`.
3. **START-TEST.bat** doppelklicken: Simulator, ohne TikTok. Browser öffnet das Overlay mit Debug-Ansicht. (Erster Start installiert Pakete, braucht Internet.)
4. Wenn alles gut aussieht: Fenster schließen.

## Live gehen
1. TikTok LIVE Studio / OBS: Live starten.
2. **START-LIVE.bat** doppelklicken (schwarzes Fenster offen lassen!). Es beendet alte Läufe auf Port 3004 selbst.
3. OBS / LIVE Studio: **Browser-Quelle** `http://localhost:3004/overlay.html`, Größe **1080 × 1920**. Audio der Browser-Quelle über OBS ausgeben ("Audio über OBS steuern" an).
4. Nach ~10 s steht im schwarzen Fenster "Verbunden mit @streameroderobdachlos". Sonst: "Ist der Live gestartet?" – es versucht alle 15–20 s neu.

## Stimmen prüfen (wenn du glaubst, es zählt zu wenig)
- Öffne auf dem PC `http://localhost:3004/overlay.html?debug` (Browser, nicht OBS). Dort stehen die **letzten 8 Chat-Nachrichten** (Name, Text, ob eine Stimme erkannt wurde) und die Zähler `chat` (alle Nachrichten) und `voteMsgs` (erkannte Stimmen). Dasselbe steht unter `http://localhost:3004/api/status`. Nur auf diesem Rechner sichtbar.
- Jede einzelne Nachricht wird geprüft, auch in Zierschrift. Pro Zuschauer zählt die letzte Stimme. Stimmen in der Pause und in der Ansage (erste Sekunden) zählen mit.

## Prüfen ohne Risiko
- **CHECK-TIKTOK.bat**: 60 s Diagnose während du live bist. Schreib im Chat "A", gib ein Like. Zeigt, was ankommt (Chat/Geschenke/Follows …).
- `http://localhost:3004/api/status` – Zähler und Verbindungsstatus.
- `http://localhost:3004/overlay.html?debug` – Debug-Ansicht (Stimmen, Warteschlange, Log).
- Test-Ereignisse im Browser: `/api/test?type=A&u=Name`, `type=B`, `gift&u=Name&gift=Rose&repeat=3`, `follow`, `share`, `like&count=1000`, `decision`, `rent`, `gameover`, `reset`, `konto&v=5000` (setzt das Konto, ohne Ziele abzubuchen), `event` (Doppel-Minute), `risk&v=80`.
- `npm test` (80 automatische Tests; 471 Sprachclips), `npm run sim` (Schnelllauf mit Simulator).
- Rot-Balken oben im Overlay = Overlay und Programm haben verschiedene Versionen → Browser-Quelle in OBS neu laden (Cache leeren), Programm neu starten.

## Spielregeln (alles in `config/` und im Steuer-Panel)
- **Ziele** (`config/goals.json`, 25 Stück): von Kaffee (20 €) bis Villa, Endziel 2.000.000 €. Beim Erreichen wird der Preis **abgebucht**, das Rauswurf-Risiko ändert sich, es gibt die Kauf-Animation und einen Kauf-Satz. Das Endziel wird nie abgebucht. Das **Regal** zeigt Gekauftes farbig, Offenes als Silhouette, das nächste Ziel blinkt.
- **Wunschliste:** alle 4 Entscheidungen (`wishEvery`) stimmt der Chat per A/B ab, welches von zwei offenen Zielen als Nächstes gekauft wird.
- **Geld:** Folgen, Teilen, Rose, Diamanten und Likes (1 € je 10 Likes, `likeEuro`/`likePer`). Alle 1.000 Likes gibt es ein Glücks-Event. Zufällig alle 10 bis 15 Minuten läuft eine **Doppel-Minute** (alles zählt ×2).
- **„So hilfst du“-Banner** zeigt rotierend Like, Folgen, Teilen, Rose und Geschenk. Die Werte kommen aus `config.json`.
- **Danke-Streifen** für Geschenke, Follower und Teilen mit Namen (lange Namen werden gekürzt). Chat-Texte werden nie angezeigt.
- **Abstimmung:** im Chat A oder B in jeder Schrift (auch in längeren Nachrichten), pro Person zählt die letzte Stimme. Stimmen in der Pause zählen für die nächste Abstimmung.
- **Sprechen:** Max redet bei Ereignissen und zwischendurch (Aufforderungen alle 90–150 s, Tageszeit-Begrüßung, Live-Dauer, Konto-Meilensteine, Stille, **Tagesform** pro Live). `data/history.json` merkt sich gespielte Sätze, 12 Stunden lang kommt kein Satz doppelt, auch nach einem Neustart. **Ruhiger Modus** (Panel: „Ruhig“): Max spricht nur bei Ereignissen.
- **KI-Stimme:** Das Overlay beschriftet die Sprechblase mit „KI-STIMME“. Bitte den Live in TikTok ebenfalls als KI-generiert kennzeichnen.

## Spielgeld
Alles Geld im Overlay ist **Spielgeld** und hat nichts mit echtem Geld oder den Videos zu tun. Das steht sichtbar im Overlay: Stempel „SPIELGELD · KEIN ECHTES GELD“ auf dem Kontoauszug, „Spielgeld“ im Banner, bei Danke-Meldungen, Kauf-Animation und Glücksrad.

## Geschenke (Standard: Maximal sicher)
TikTok schränkt den Kanal immer wieder wegen Geschenken ein. Darum zählen Geschenke jetzt **standardmäßig kein Spielgeld mehr** (`giftsGiveMoney: false`): Wer etwas schenkt, bekommt nur einen **Danke-Streifen und ein Danke von Max**, ohne Betrag, ohne Rangliste, ohne Top-Spender, und Max verspricht dafür kein Geld. Likes, Folgen und Teilen geben weiter Spielgeld. Wenn du Geschenke wieder zählen willst, schalte im Panel unter „GESCHENKE UND STIMME“ **Geschenke geben Spielgeld** an, aber das ist das Riskante. Der Knopf **MAXIMAL SICHER** stellt alles Riskante mit einem Klick aus.
Ich habe nur Suchergebnisse zu TikToks Regeln lesen können, nicht die offiziellen Seiten selbst. Eine Garantie, dass keine Einschränkung kommt, kann ich nicht geben.

## Neue Chat-Spiele (ohne Geschenke, ohne Geld-Tausch)
- **Zahlenraten:** Alle 15–20 Minuten in der Pause. Max denkt an eine Zahl 1–10, wer sie im Chat richtig schreibt, bekommt Spielgeld und seinen Namen auf dem Danke-Streifen. Pro Person ein Versuch.
- **Herzchen-Welle:** Alle 15–20 Minuten: 20 Herzen im Chat in 30 Sekunden (höchstens 3 je Person) = Bonus.
- **Max sagt (du tippst):** Im Panel tippst du einen Satz, Max sagt ihn in der Sprechblase, in Echtzeit von dir.
- Alle Chat-Spiele sind im Panel einzeln schaltbar und per Knopf startbar. Like-Rush startet nicht mehr von allein (`rush.auto`).

## Strikt-Modus (Standard: AN) und TikTok-sicherer Modus
Nach der zweiten Einschränkung gilt standardmäßig der **Strikt-Modus** (`strictMode`, im Panel „TIKTOK-SICHER“): keine automatischen Aufforderungen (`ctaMode: manual`, Max fordert nur auf Knopfdruck zum Liken, Folgen, Teilen oder Abstimmen auf), kein Geschenk-Hinweis, kein Rad durch Geschenke, Banner ohne Rose/Geschenk, die Liste der Top-Spender ist ausgeblendet. Das **Glücksrad ist aus** (`mini.wheel.enabled: false`), es lässt sich nur noch per Knopf im Panel auslösen oder im Panel unter „Mini-Spiele automatisch“ wieder einschalten. Max bedankt sich nur nach einem Geschenk. TikTok hat den Kanal wegen „mechanisches, automatisches oder nicht interaktives Auffordern zum Senden von Geschenken“ eingeschränkt. Darum gilt im sicheren Modus (`safeMode` in `config.json`, im Panel unter Geld-Werte umschaltbar):
- Max fordert **nicht dauernd** zu Geschenken auf: Die normalen Aufforderungen und alle Dauer-Sprüche mit Geschenk/Rose/Spende/Pizza sind gesperrt. Nur **selten** (`giftMention`, Standard alle 15 bis 25 Minuten) kommt **ein weicher Hinweis** (vier harmlose Sätze), und das Banner zeigt dann 20 Sekunden lang Rose und Geschenk. Nach einem Geschenk bedankt sich Max immer.
- Das Banner „So hilfst du“ zeigt sonst nur Likes, Folgen und Teilen. Der Satz „Auch nur ein Geschenk zählt“ ist weg.
- Das **Glücksrad** startet standardmäßig durch **Teilen**. Wer es auch bei Geschenken (Rose ab 100 €, größere Geschenke) will, schaltet im Panel „Glücksrad bei Geschenken“ an (`wheelGifts`). Das ist die riskantere Variante, bei der nächsten Einschränkung zuerst ausschalten.
- Aufforderungen (Liken, Folgen, Teilen, Abstimmen) kommen seltener (alle 4 bis 7 Minuten) und abwechselnd.
- Dazu: Sag selbst im Live, in der Beschreibung und im Titel nie „schenkt“ oder „schickt Rosen“. Im Panel gibt es den **Ruhig-Modus**, dann spricht Max nur bei Ereignissen.

## Mini-Spiele (Interaktion mit den Zuschauern)
- **Like-Rush:** alle 8–12 Minuten: 120 Likes in 30 Sekunden = Bonus (500 €). Fortschrittsbalken im Banner.
- **Kowalski-Alarm:** alle 12–18 Minuten in der Pause: Kowalski klopft, mindestens 5 verschiedene Zuschauer schreiben **A** (zählt nicht als Stimme). Geschafft: Risiko −8 %, Miete 5 Minuten später. Verpasst: Risiko +12 %.
- **Glücksrad:** jedes Teilen (im sicheren Modus), höchstens alle 90 Sekunden: +100 €, +250 €, +500 €, Jackpot +2.000 €, Risiko −10 %, 30 Sekunden Doppel-Minute oder Niete.
- **Follow-Serie:** alle 5 neuen Follower gibt es einen Bonus (50 €).
- Alles in `config/config.json` unter `mini` und `followStreak` einstellbar, im Panel einzeln ein- und ausschaltbar und per Knopf sofort startbar. Testlinks: `/api/test?type=rush`, `alarm`, `wheel`.

## Steuerung (Panel)
- Im normalen Browserfenster (`http://localhost:3004/overlay.html`) erscheint am rechten Rand der Reiter **STEUERUNG**, wenn neben der Bühne Platz ist. Die eigene Seite ist `http://localhost:3004/panel.html`. Im OBS-Format 1080×1920 erscheint der Reiter nie (`?panel=1` erzwingt ihn, `?panel=0` blendet ihn immer aus).
- Funktionen: Ziele hinzufügen, bearbeiten, löschen, umsortieren, als Ziel wählen, sofort erreichen, überspringen, zurücksetzen. Kontostand und Risiko setzen, Schnell-Buttons, Entscheidung starten oder überspringen, Abstimmungsdauer, Doppel-Minute, neue Runde, Game Over, Dauerreden (Ruhig/Leise/Normal/Viel), Tagesstimmung, einen Satz sofort sagen lassen, Geld-Werte ändern, Banner an/aus. Änderungen bleiben gespeichert (`config/goals.json`, `data/settings.json`).
- **Sicherheit:** Panel und Testlinks (`/api/panel/...`, `/api/test`) funktionieren nur von diesem Rechner (localhost), sonst Fehler 403.

## Optional: TikTok-Signatur-Schlüssel
Falls die Verbindung mit einem Sign-Fehler scheitert: `set TIKTOK_SIGN_API_KEY=dein_key` vor dem Start (in einer eigenen Eingabeaufforderung). Niemals in Dateien oder Chats schreiben.

## Ehrlich: Teststand
Getestet (Cloud): Spielogik, Stimmen-Erkennung, Ereignis-Formate (alte/neue Feldnamen), Sprecher-Warteschlange, Overlay im Simulator. **Nicht testbar in der Cloud: die echte TikTok-Verbindung.** Beim ersten Live bitte ein Foto/Screenshot vom Overlay und vom schwarzen Fenster schicken, dann justiere ich nach.
