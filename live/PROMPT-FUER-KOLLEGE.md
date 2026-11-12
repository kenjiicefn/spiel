# Prompt: TikTok-Live-Programm für ein eigenes „Land“ mit Bewohnern

Kopiere alles unter der Linie in dein Claude (am besten Claude Code oder ein Chat mit Dateizugriff).

---

Du bist mein Entwickler. Baue mir ein **Live-Programm für TikTok LIVE**, das auf meinem Windows-PC läuft und als **Overlay in OBS** (oder TikTok LIVE Studio) eingeblendet wird. Die Zuschauer spielen mit: Sie schreiben in den Live-Chat, schicken Geschenke und folgen, und davon hängt ab, was in meinem „Land“ passiert. Das Spielgeld ist reine Show und hat nichts mit echtem Geld zu tun.

## 1. Die Spielidee (passe die Namen an mein Land an, frag mich nach Details)
- Mein Land hat **Bewohner mit eigenen Jobs** (z. B. Bäckerin, Polizist, Bürgermeister, Fischer …). Jeder Bewohner hat Namen, Charakter, Stimme und Lieblingssprüche.
- Das Land hat eine **Staatskasse** (Spielgeld), mehrere **Stimmungs-Anzeigen** (z. B. Zufriedenheit, Sicherheit, Hunger) und **Ziele** (z. B. Brücke bauen, Rathaus, Hafen), die nacheinander freigeschaltet werden.
- Regelmäßig kommt eine **Entscheidung mit zwei Optionen, A oder B**. Die Zuschauer stimmen im Chat ab (Mehrheit gewinnt). Jede Option hat Gewinn, Verlust, Erfolgschance und Wirkung auf die Stimmungsanzeigen. Danach kommt ein Ergebnis mit Folgen. Baue mindestens 12 Entscheidungen und mache es einfach, neue in einer Datei (`decisions.json`) zu ergänzen.
- **Geschenke und Follower** füllen die Staatskasse (zum Beispiel Rose = 100, Folgen = 1, Teilen = 10; die Werte stehen in einer `config.json`).
- Es gibt eine **Top-Spender-Liste**, einen **Kontoauszug** der letzten Ereignisse und ein **Likes-Ziel** („alle 1000 Likes ein Glücks-Event“).
- Wenn eine Stimmungsanzeige bei 100 % ist (oder die Kasse leer), gibt es ein **Game Over** mit neuer Runde.
- Bewohner **reden von selbst** (Dauerreden mit Pausen) und **reagieren** auf Ereignisse: Follow, Beitritt, Geschenk (klein, groß, riesig), neuer Top-Spender, Teilen, Likes-Meilenstein, Beginn/Halbzeit/Ende der Abstimmung, Ergebnis je Option, Ziel erreicht, Game Over und ausgewählte Stichwörter im Chat.

## 2. Wichtig: Chat-Texte NICHT anzeigen, aber auswerten
Jede Chat-Nachricht wird im Hintergrund gezählt und geprüft, ob sie eine Stimme ist (A oder B, auch „a“, „B!“, „Option b“, „1“/„2“, mit Emojis und unsichtbaren Zeichen davor/dahinter). Die Nachrichten selbst erscheinen **nicht** im Bild. Pro Zuschauer zählt eine Stimme (die letzte). Stimmen, die vor der nächsten Abstimmung kommen, werden für die nächste Abstimmung gemerkt. Ein Debug-Modus (`overlay.html?debug`) zeigt Verbindungsstatus, Ereigniszähler und die letzte Nachricht.

## 3. Technik (bitte genau so, das hat sich bewährt)
- **Node.js**, Express, WebSocket (`ws`), Paket **`tiktok-live-connector`** (inoffiziell, liest den Live-Chat anhand des Benutzernamens, ohne Login).
- Ein Server (`server.js`) hält Spielzustand und Zeitablauf (Zustandsmaschine: Pause → Ansage → Abstimmung → Ergebnis), schickt den Zustand jede Sekunde per WebSocket an die Overlay-Seite (`public/overlay.html`, **1080×1920**, skaliert sich auf Fenstergröße).
- Spiellogik in einer eigenen Datei mit **automatischen Tests** (`npm test`), damit Abstimmung, Geld, Ziele und Game Over geprüft sind.
- **Sätze und Stimmen:** Nutze **vorab erzeugte Audio-Clips** (z. B. mit ElevenLabs), keine Echtzeit-Sprachausgabe. Pro Satz eine MP3 plus eine `lines.json` mit Kategorie, Text, Sprecher und Dauer. Der Sprech-Planer wählt zufällig aus einer „Tüte“ (kein Satz wiederholt sich, bevor alle dran waren), spielt immer nur **einen** Satz gleichzeitig, hat Prioritäten (Geschenk vor Follower vor Begrüßung vor Dauerreden), eine Warteschlange, Abklingzeiten und Ausweich-Kategorien, falls eine fehlt. Im Overlay bewegt sich der Mund der Figur passend zur Lautstärke (Web Audio Analyser).
- **Simulator** (`npm run sim` bzw. `--sim`): erfundene Zuschauer, Chat, Geschenke, Follows. Dazu `/api/test?type=A&u=Name` (auch B, gift, follow, share, decision) zum manuellen Testen ohne Live.
- `/api/status` liefert Version, Modus, Verbindungsstatus, Ereigniszähler und Stimmenstand als JSON.
- **Start per Doppelklick:** `START-LIVE.bat` (echt, beendet vorher alte Läufe auf Port 3002, macht beim ersten Mal `npm install`, öffnet das Overlay) und `START-TEST.bat` (Simulator). Dazu `CHECK-TIKTOK.bat`, das 60 Sekunden lang alle ankommenden Ereignisse mit Typ-Zähler zeigt.
- **Versionsprüfung:** Die Overlay-Seite kennt ihre Version, der Server meldet seine. Wenn sie nicht übereinstimmen (altes Programm läuft noch im schwarzen Fenster), zeigt das Overlay einen roten Balken „Altes Programm läuft noch“.
- Alles wird als **ZIP ohne `node_modules`** geliefert, mit einer README für Windows und OBS (Browser-Quelle `http://localhost:3002/overlay.html`, 1080×1920, Ton über OBS aufnehmen).

## 4. Fallen, die du vermeiden musst (haben uns Stunden gekostet)
1. **Feldnamen der TikTok-Bibliothek prüfen**, nicht raten. In der Version, die wir hatten, heißt der Chat-Text `content` (nicht `comment`), die Nutzer-ID `user.id`, bei Geschenken `gift.name` und `gift.diamondCount`, Zuschauerzahl `totalUser`. Lies die Typdefinitionen im installierten Paket (`node_modules/tiktok-live-proto`) und lies **beide** Schreibweisen ein. Gib bei Fehlersuche ein Ereignis komplett aus, statt Felder zu vermuten.
2. Chat-Ereignisse zusätzlich über den Rohdaten-Strom (`decodedData`, Typ `WebcastChatMessage`) abfangen und doppelte filtern (gleicher Nutzer + gleicher Text innerhalb weniger Sekunden).
3. **Alte Programme:** Wer eine neue ZIP in den alten Ordner entpackt, während das alte Fenster noch läuft, bekommt eine neue Seite mit altem Server. Deshalb Versionsprüfung und Port-Aufräumen (siehe oben).
4. Die Verbindung zu TikTok kannst du **nicht selbst testen**, wenn du in einer Cloud-Umgebung ohne TikTok-Zugang arbeitest. Sage das ehrlich, teste alles andere mit dem Simulator und mit nachgebauten Ereignissen im echten Format, und lass mich beim ersten Live ein Foto vom Overlay und vom schwarzen Fenster schicken.
5. Die Bibliothek ist inoffiziell und kann jederzeit ausfallen. Baue Wiederverbindung nach 15–20 Sekunden ein und gib verständliche Fehlermeldungen aus („Ist der Live gestartet?“).
6. Lange Namen, Emojis und lange Gesamtbeträge brechen Layouts: Betrag automatisch verkleinern, Namen abschneiden, nichts umbrechen lassen.
7. Kennzeichne die Stimmen in TikTok als **KI-generierter Inhalt**.

## 5. Optik
Gestalte das Overlay **eigenständig und passend zu meinem Land**, nicht wie ein Standard-Dashboard und nicht wie die Overlays anderer Streamer. Frag mich nach Stil, Farben und Figuren. Ein Hintergrund mit Atmosphäre, Karten im Stil meines Landes (z. B. Pergament, Holzschilder, Zeitungsausschnitte), eine große Figur des gerade sprechenden Bewohners mit Sprechblase, Abstimmung gut lesbar, Schrift groß genug für das Handy. Nutze auf Windows vorhandene Schriften mit Rückfall (z. B. Bahnschrift, Segoe UI).

## 6. So arbeitest du mit mir
1. **Frage zuerst** (kurz, in einer Nachricht): Name und Charakter meines Landes, Liste der Bewohner mit Jobs und Persönlichkeit, welche Stimmungs-Anzeigen und Ziele, Geschenk-Werte, Tonfall (lustig, ernst, frech), ob ich ElevenLabs habe.
2. Zeige mir **Screenshots** des Overlays (Abstimmung, Ergebnis, Pause), bevor du eine ZIP baust.
3. Schreibe mir **vor dem Erzeugen der Stimmen** eine Liste, welche Sätze du erzeugen willst, mit Anzahl und geschätzten Kosten (ca. 1 Credit pro Zeichen), und warte auf mein Ja. Erzeuge Aufnahmen immer in **einer** Variante und prüfe jeden Clip mit einer Spracherkennung gegen den Text.
4. Teste alles, was sich testen lässt (Spiellogik-Tests, Simulator, Screenshots) und sage mir ehrlich, was **nicht** getestet ist.
5. Liefere am Ende die ZIP, eine kurze README für Windows/OBS und halte dich an **diese Reihenfolge der Ausgabe**: was funktioniert, was ungetestet ist, was ich als Nächstes tun muss.

Starte jetzt mit den Fragen aus Schritt 1.
