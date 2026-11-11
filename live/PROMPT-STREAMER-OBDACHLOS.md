# Prompt: Live-Programm für „Streamer oder Obdachlos“

Du baust für mein TikTok-Projekt **„Streamer oder Obdachlos“** ein **Live-Programm** (Windows-PC, Overlay in OBS oder TikTok LIVE Studio). Die Zuschauer spielen mit: Sie stimmen im Live-Chat per A/B ab, schicken Geschenke und folgen. Das Spielgeld ist reine Show und hat nichts mit echtem Geld zu tun.

## Die Geschichte
Ein kleiner Streamer ist mit seinem allerletzten Geld in eine Wohnung gezogen. Er will Streamer-Millionär werden. Wenn er die Miete nicht zahlen kann, ist er wieder obdachlos. In der Wohnung gibt es eine **Vermieterin** und weitere Figuren (Nachbarn, Mitbewohner, Fans, Hater, Sponsoren …). Die genauen Namen, Charaktere und Stimmen kenne ich, du kennst sie noch nicht: **Frage mich danach, erfinde nichts.**

## Spielprinzip (so wie bei meinem anderen Live-Programm „Max LIVE“)
- **Spielgeld-Konto**, **Obdachlos-Risiko** (Balken, bei 100 % fliegt er raus, Game Over, neue Runde), **Ziele** nacheinander (z. B. Miete bezahlen, besseres Mikro, Gaming-PC, Studio, Die Million).
- Regelmäßig kommt eine **Entscheidung mit zwei Optionen, A oder B**, z. B. Sponsor-Deal annehmen oder ablehnen, mit der Vermieterin streiten oder zahlen, Hater ignorieren oder kontern, Zusatzjob oder Streamen. Jede Option hat Gewinn, Verlust, Erfolgschance und Wirkung auf das Risiko. Die Mehrheit im Chat entscheidet, danach gibt es ein Ergebnis mit Folgen. Baue mindestens 12 Entscheidungen in einer Datei `decisions.json`, damit ich leicht neue ergänzen kann.
- **Geschenke und Follower** füllen das Konto (Werte in `config.json`, frage mich danach), dazu Top-Spender-Liste, Kontoauszug und Likes-Ziel (alle 1000 Likes ein Glücks-Event).
- Die Figuren **reden von selbst** und **reagieren** auf Ereignisse: Follow, Beitritt, Geschenke, neuer Top-Spender, Teilen, Likes, Beginn/Halbzeit/Ende der Abstimmung, Ergebnis je Option, Ziel erreicht, Game Over. Die Vermieterin meldet sich bei hohem Risiko oder wenn Miete fällig ist.

## Chat: im Hintergrund auswerten, nicht anzeigen
Jede Chat-Nachricht wird gezählt und geprüft, ob sie eine Stimme ist (A, B, „b!“, „Option a“, 1/2, mit Emojis oder unsichtbaren Zeichen). Die Texte selbst erscheinen **nicht** im Bild. Eine Stimme pro Zuschauer (die letzte zählt), Stimmen aus der Pause gelten für die nächste Abstimmung. Debug-Ansicht: `overlay.html?debug`.

## Technik (bewährt, bitte so)
- Node.js, Express, `ws`, Paket `tiktok-live-connector` (inoffiziell, liest den Chat per Benutzername ohne Login). Overlay `public/overlay.html` in **1080×1920**, skaliert sich auf Fenstergröße. Server hält den Zustand (Pause → Ansage → Abstimmung → Ergebnis) und schickt ihn jede Sekunde per WebSocket.
- Spiellogik mit **automatischen Tests** (`npm test`). **Simulator** (`npm run sim`) und Testlinks `/api/test?type=A&u=Name` (auch B, gift, follow, share, decision). `/api/status` zeigt Version, Verbindung und Stimmenstand.
- **Sätze:** vorab erzeugte Audio-Clips (ElevenLabs, Modell eleven_v4, nur **eine** Variante pro Satz), je Satz eine MP3 plus `lines.json` (Kategorie, Text, Sprecher, Dauer). Zufall aus einer „Tüte“ ohne Wiederholung, nur ein Satz gleichzeitig, Prioritäten, Warteschlange, Ausweich-Kategorien. Jeden Clip nach dem Erzeugen mit Spracherkennung gegen den Text prüfen. Die Figur bewegt den Mund passend zur Lautstärke.
- Start per Doppelklick: `START-LIVE.bat` (beendet alte Läufe auf Port 3000, installiert beim ersten Mal), `START-TEST.bat`, `CHECK-TIKTOK.bat` (60 s Diagnose). Lieferung als **ZIP ohne node_modules** mit README für Windows und OBS (Browserquelle `http://localhost:3000/overlay.html`, 1080×1920).
- **Versionsprüfung:** Overlay und Server melden ihre Version; stimmen sie nicht überein (altes Programm läuft noch), zeigt das Overlay einen roten Balken.

## Fallen, die uns Stunden gekostet haben
1. **Feldnamen der TikTok-Bibliothek prüfen, nicht raten:** Chat-Text heißt `content` (nicht `comment`), Nutzer-ID `user.id`, Geschenk `gift.name` und `gift.diamondCount`, Zuschauer `totalUser`. Lies die Typen im installierten Paket (`node_modules/tiktok-live-proto`), lies beide Schreibweisen ein, fange Chat zusätzlich über `decodedData` (`WebcastChatMessage`) ab und filtere Doppelte.
2. Neue ZIP in den alten Ordner entpacken, während das alte Fenster läuft, ergibt neue Seite mit altem Server. Deshalb Versionsprüfung und Port-Aufräumen.
3. Die TikTok-Verbindung kannst du in einer Cloud-Umgebung **nicht selbst testen**. Sage das ehrlich, teste mit Simulator und nachgebauten Ereignissen im echten Format, und bitte mich beim ersten Live um ein Foto vom Overlay und vom schwarzen Fenster.
4. Die Bibliothek ist inoffiziell und kann ausfallen: Wiederverbindung nach 15–20 s, klare Fehlermeldung („Ist der Live gestartet?“).
5. Lange Namen, Emojis und große Beträge brechen Layouts: Betrag automatisch verkleinern, Namen abschneiden.
6. Stimme in TikTok als **KI-generierten Inhalt** kennzeichnen.

## Optik
Eigenständig und passend zu **Streamer-Wohnung**, nicht wie ein Standard-Dashboard und nicht wie Overlays anderer Streamer. Idee: kleines Zimmer mit Schreibtisch, Setup, Mietmahnung als Zettel, Kontoauszug als Bon, Entscheidungen als zwei Haftzettel oder Schilder, große Figur des Sprechenden mit Sprechblase. Frage mich nach Stil und Farben, bevor du baust. Schrift groß genug fürs Handy, Windows-Schriften mit Rückfall (Bahnschrift, Segoe UI).

## So arbeitest du mit mir
1. **Frage zuerst, kurz in einer Nachricht:** Name des Streamers, Name und Charakter der Vermieterin, weitere Figuren, Stimmen (habe ich ElevenLabs?), Ziele, Geschenk-Werte, Ton (lustig, frech, ernst).
2. Zeige mir **Screenshots**, bevor du eine ZIP baust.
3. Nenne mir **vor dem Erzeugen der Stimmen** eine Liste der Sätze mit Anzahl und geschätzten Kosten (ca. 1 Credit pro Zeichen) und warte auf mein Ja.
4. Teste, was sich testen lässt, und sage mir ehrlich, was **nicht** getestet ist.
5. Antworte auf Deutsch, locker, kurz. Keine Passwörter oder Schlüssel in Chats oder Dateien.

Starte jetzt mit den Fragen aus Schritt 1.
