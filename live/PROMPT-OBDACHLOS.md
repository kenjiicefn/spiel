# Prompt: Max LIVE für „Obdachlos oder Millionär?“ nachbauen

Du arbeitest an meinem TikTok-Projekt **„Obdachlos oder Millionär?“** (Account @obdachlosodermillion). Max (19) hat 100 Tage, aus 3,47 € eine Million zu machen. Die Zuschauer entscheiden per A/B im Kommentarbereich. Ich habe dazu ein **Live-Programm „Max LIVE“** bauen lassen, das ich jetzt in einem neuen Chat nachbauen oder weiterentwickeln will.

## Wo der fertige Stand liegt
- GitHub-Repo `kenjiicefn/spiel`, Branch `claude/charming-turing-0mwk6f`, Ordner **`live/`** (Version 1.8.0). Wenn du Zugriff hast, lies dort zuerst `README.md`, `game.js`, `speech.js`, `tiktok.js`, `server.js`, `config.json`, `decisions.json`, `public/overlay.*` und `test/game.test.js`. Die Datei `PROMPT-FUER-KOLLEGE.md` beschreibt das Konzept allgemein.
- Hast du keinen Zugriff, baue es nach der Beschreibung unten neu.

## Was Max LIVE ist
Max geht live (über OBS oder TikTok LIVE Studio am Windows-PC) und redet mit **vorab erzeugten Sätzen** (ElevenLabs-Stimme, ein Clip pro Satz). Er reagiert automatisch auf Follower, Geschenke, Teilen, Likes, neue Zuschauer und Chat-Stichwörter, lässt per **A/B im Chat** über Entscheidungen abstimmen und zeigt Top-Spender. **Alles im Live ist Spielgeld und geht nicht in die Story ein.** Die Story-Regeln (1 Like = 1 €, 1 Follower = 5 €, 1 Share = 2 €) gelten NICHT im Live.

## Spielregeln im Live (in `config.json`)
Start 3,47 €, Rose = 100 €, Folgen = 1 €, Teilen = 10 €, Likes-Glücks-Event alle 1000 Likes (+500 €). Rauswurf-Balken (Start 40 %), Game Over bei 100 %. Ziele nacheinander: Miete bezahlen (500 €), Neues Mikro (1.500 €), Eigenes Studio (5.000 €), Die Million. 12 A/B-Entscheidungen in `decisions.json` (Gewinn, Verlust, Erfolgschance, Wirkung auf den Rauswurf). Ablauf: 5 s Pause → 6 s Ansage → 35 s Abstimmung → 12 s Ergebnis.

## Abstimmung
Jede Chat-Nachricht wird im Hintergrund gezählt und geprüft, ob sie eine Stimme ist (A, B, „b!“, „Option a“, 1/2, Emojis, unsichtbare Zeichen). **Chat-Texte werden nicht im Bild angezeigt.** Eine Stimme pro Zuschauer, die letzte zählt; Stimmen in der Pause gelten für die nächste Entscheidung.

## Sätze (aktuell 200 Clips, Max und Mama)
Kategorien: Start, Dauerreden, Beitritt, Follow, Rose/Geschenke klein/groß/riesig, Top-Spender, Teilen, Likes, **Frage vorlesen je Entscheidung (dq1–dq12)**, **Ergebnis je Option (dr1A … dr12B)**, Abstimmung (erste Stimme, wenige Stimmen, knapp, klar, letzte Sekunden), Ziel erreicht, Game Over, Rauswurf hoch/niedrig, Mama (Rauswurf, Sieg, Geschenke). Stimmen laut `proj/voices.json` bzw. ElevenLabs-Workspace (Max, Mama = Workspace-Stimme „MAMA“). Neue Sätze: Text in `tools/lines2.src.json`, Aufnahme mit eleven_v4 in **einer** Variante, Zuordnung mit `tools/build_bank2.py`. **Vor dem Erzeugen immer erst Liste, Anzahl und Kosten (ca. 1 Credit/Zeichen) nennen und mein Ja abwarten.**

## Technik und bekannte Fallen
- Node.js, Express, `ws`, `tiktok-live-connector` (inoffiziell). Overlay `public/overlay.html`, 1080×1920, OBS-Browserquelle `http://localhost:3002/overlay.html`.
- **Feldnamen der Bibliothek prüfen:** Chat-Text heißt `content` (nicht `comment`), Nutzer-ID `user.id`, Geschenk `gift.name`/`gift.diamondCount`, Zuschauer `totalUser`. Beide Schreibweisen einlesen, Chat zusätzlich über `decodedData` (`WebcastChatMessage`) abfangen, Doppelte filtern.
- **Altes Programm:** Neue ZIP in alten Ordner entpacken, während das alte Fenster läuft, ergibt neue Seite mit altem Server. Deshalb Versionsprüfung (roter Balken im Overlay) und `START-LIVE.bat` beendet alte Läufe auf Port 3002.
- Start per Doppelklick: `START-LIVE.bat`, `START-TEST.bat` (Simulator), `CHECK-TIKTOK.bat` (60 s Ereignis-Diagnose). Debug im Overlay: `overlay.html?debug`. Status: `/api/status`. Testlinks: `/api/test?type=A&u=Name` (auch B, gift, follow, share, decision).
- Kennzeichne die Stimme in TikTok als KI-generierten Inhalt.

## Stand und Regeln für unsere Zusammenarbeit
- Verbindung zu TikTok, Chat-Zählung und Abstimmung funktionieren bei mir seit Version 1.6 im echten Live. In einer Cloud-Umgebung ohne TikTok-Zugang kannst du die Verbindung selbst nicht testen; sage das ehrlich und teste mit Simulator und nachgebauten Ereignissen im echten Format.
- **Zeige mir Screenshots, bevor du eine neue ZIP baust.** Sage ehrlich, was nicht getestet ist.
- Antworte auf Deutsch, locker, kurz. Keine Passwörter oder Schlüssel in Chats oder Dateien; Schlüssel nur auf meinem PC.
- Nicht anfassen, ohne zu fragen: die Story-Videos in `proj/` und die Regeln für Videos (max. 150 s, Rückblick am Anfang, Untertitel exakt an die Stimmen angepasst).

Frage mich zuerst kurz, was du konkret tun sollst (nachbauen, ändern, erweitern), bevor du anfängst.
