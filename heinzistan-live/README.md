# Heinzistan LIVE – Anleitung (Windows + OBS)

TikTok-Live-Overlay für **@unser.land47**: Wer folgt, bekommt sofort ein Haus im Dorf, wer mitmacht (abstimmen, liken, teilen), dessen Haus wächst. Der Chat stimmt mit **A** oder **B** ab, der Präsident (KI-Stimme DiMario) kommentiert alles. **Alles ist Spielgeld, kein echtes Geld.**

**Seit Version 1.6.0:** Die **Staatskasse** steht als Konto in der Mitte (Einnahmen aus Likes, Follower, Teilen, Geschenken). Die **Abstimmung** läuft unten. Wer „ich will ein Militärhaus“ schreibt, bekommt ein Militärhaus (6 Stile), wer „wo ist mein Haus?“ schreibt, dem fliegt die Kamera zum Haus. Warum Geschenke nur mit festem Betrag zählen: siehe `REGELN-TIKTOK.md`.

## 1. Einmalig einrichten
1. **Node.js LTS** installieren: https://nodejs.org (einfach „Weiter, Weiter, Fertig“).
2. ZIP in einen **neuen** Ordner entpacken (z. B. `C:\Heinzistan`).
3. In `config.json` prüfen: `"tiktokUser": "unser.land47"`.

## 2. Starten
| Datei | Wofür |
|---|---|
| **START-TEST.bat** | Probelauf ohne TikTok: erfundene Zuschauer (Simulator). Zum Ausprobieren. |
| **START-LIVE.bat** | Echter Live. Erst den TikTok-Live starten, dann doppelklicken. |
| **CHECK-TIKTOK.bat** | Zeigt 60 Sekunden lang alles, was von TikTok ankommt (Fehlersuche). |

Alle Pakete sind schon in der ZIP enthalten – es muss nichts installiert werden außer Node.js. Das **schwarze Fenster offen lassen** – das ist das Programm. Schließen = Programm aus.

## 3. OBS einrichten
1. Szene → **+** → **Browser** (Browserquelle).
2. URL: `http://localhost:3000/overlay.html`
3. Breite **1080**, Höhe **1920**.
4. Haken bei **„Audio über OBS steuern“** – dann kommt die Stimme über OBS in den Stream.
5. „Seite aktualisieren, wenn Szene aktiv wird“ kann an bleiben.

Für TikTok LIVE Studio: gleiche Adresse als „Link/Browser“-Quelle hinzufügen.

**Wichtig in TikTok:** Den Live als **„KI-generierter Inhalt“** kennzeichnen (die Stimme ist KI).

## 4. Control Panel
Im Overlay-Fenster, das sich beim Start im Browser öffnet: **Maus bewegen → rechts erscheint der Knopf „⚙ Steuerung“** → Klick klappt das Panel auf. Der Knopf erscheint nur bei echter Mausbewegung und ist in OBS ganz abgeschaltet, im Stream ist er also nie zu sehen. (Direkt geht auch `http://localhost:3000/panel.html`.)
- **Live-Stand:** Verbindung, Phase, Stimmen-Balken, wie viele Chat-Nachrichten geprüft und als Stimme gezählt wurden, letzte Nachricht.
- **Steuerung:** Abstimmung sofort starten (zufällig oder eine bestimmte Frage), nächste Phase, Begrüßung/Abschied sagen, Namen ausblenden, Test-Ereignisse.
- **Einstellungen** (gelten sofort nach „Speichern & anwenden“, bleiben in `data/settings.json` erhalten): Zeiten des Ablaufs, automatische Abstimmungen an/aus, erste/letzte Stimme zählt, Lautstärke und Redepausen des Präsidenten, Laufband-Texte.
- **Geschenke:** großes Dank-Banner, Name des Geschenks zeigen, Geschenk-Hinweis alle X Minuten (mindestens 3) mit eigenem Text, fester Spielgeld-Bonus und Baupunkte je Dank. Alles im Standard **aus**. Das Panel zeigt als Ampel (niedrig/mittel/hoch), wie sehr die aktuelle Einstellung nach Geschenk-Werbung aussieht. Mehr dazu in `REGELN-TIKTOK.md`.
- „Alles auf Standard“ setzt alles auf die vorsichtigen Werte zurück.

## 4b. Testen ohne Live
Im Browser aufrufen (während START-TEST oder START-LIVE läuft):
- `http://localhost:3000/api/test?type=A&u=Lena` – Stimme A (auch `B`)
- `…?type=chat&u=Lena&text=ich nehme B` – beliebige Chat-Nachricht
- `…?type=votes&n=200` – 200 Zuschauer stimmen in verschiedenen Schreibweisen ab (Zähl-Test)
- `…?type=follow&u=Lena` · `…?type=gift&u=Lena` · `…?type=share&u=Lena` · `…?type=like&n=200`
- `…?type=decision` – sofort neue Abstimmung · `…?type=next` – nächste Phase
- `…?type=say&cat=abschied` – Abschieds-Satz am Ende des Lives
- `http://localhost:3000/api/status` – Version, Modus, Verbindung, Zähler, Stimmen, „chatGeprueft“ / „chatAlsStimme“, letzte Nachricht
- `http://localhost:3000/overlay.html?debug` – Overlay mit Debug-Kasten (Verbindung, Zähler, letzte Nachricht)
- `http://localhost:3000/api/admin/hide?u=Name` – unpassenden Namen aus dem Dorf entfernen

Die Adressen funktionieren nur auf diesem PC (`"host": "127.0.0.1"` in `config.json`).

## 5. So läuft ein Live
Pause (≈75 s, Dorf + Infos) → **Ansage** einer Entscheidung → **Abstimmung** (60 s) → **Ergebnis** (Geld + Stimmung) → Pause …
- **Abstimmung:** Jede einzelne Chat-Nachricht wird geprüft. Es zählt „a“, „B!“, „aaa“, „1“/„2“, „Option b“, 🅰️/🅱️, ein einzelnes A oder B irgendwo im Satz („ich nehme A“, „definitiv b!!“) und das Stichwort der Option („verhandeln“). Nennt jemand beide („a oder b?“), zählt es nicht. Pro Zuschauer zählt die letzte Stimme. Stimmen während der Ansage werden vorgemerkt; außerhalb von Ansage und Abstimmung wird nichts gezählt.
- Chat-Nachrichten werden **nicht angezeigt**, nur gezählt.
- **Häuser (10 Stufen):** Zelt → Holzhütte (Folgen) → Kleine Hütte → … → Schloss. Das Haus wächst durch **Baupunkte fürs Mitmachen**: Abstimmen +2, Teilen +3 (höchstens alle 5 Minuten), 25 Likes +1. Schwellen in `config.json` → `haus.punkteFuerStufe`. Stufen sinken nie, die Position bleibt fest.
- **Geschenke:** „Danke, Name!“ plus ein **fester** Spielgeld-Betrag im Konto (Standard 10 €, im Panel einstellbar, 0 = aus), egal wie groß das Geschenk ist. Kein Hauswachstum, keine Rangliste, kein Geschenk-Name im Bild.
- **Konto (Mitte):** große Staatskasse, darunter was woher kam (❤ Likes, ➕ Follower, 📣 Teilen, 🎁 Geschenke) und die letzten Buchungen. Likes werden im Kontoauszug je 50 gebündelt.
- **Abstimmung (unten):** Frage, A/B-Balken, Zeit, Stimmenzahl und die letzten Stimmen („Lena → A“). In der Pause steht dort „Nächste Abstimmung“.
- **Immer sichtbar:** Leiste „Folgen = dein Haus · Abstimmen = Haus ausbauen“ und die Chat-Befehle.
- **Haus-Stile (Chat):** „ich will ein Militärhaus / einen Bauernhof / einen Dönerladen / eine Burg / ein Piratenhaus / ein Iglu“. Gilt ab Stufe 1, bleibt gespeichert, höchstens alle 15 Sekunden. Wer noch kein Haus hat, bekommt den Stil beim Einzug.
- **„Wo ist mein Haus?“** (auch „zeig mir mein Haus“): Die Kamera fliegt 7 Sekunden zum Haus des Schreibers. Ohne Haus kommt ein Hinweis.
- Test: `…?type=chat&u=Lena&text=ich will ein Militärhaus` oder im Panel „Haus-Stil testen“.
- **Hausbau im Dorf (seit 1.8.0):** Bei Follow und neuer Hausstufe fliegt die Kamera zum Grundstück, und dort wird direkt im Dorf gebaut: Gerüst und Kran, das alte Haus fällt zusammen, das neue wächst von unten nach oben (Hammer, Staub, Wackeln), dann Gerüst weg, „FERTIG!“ und Konfetti, etwa 7 Sekunden. Oben steht nur ein schmales Band mit Name und Stufen („Holzhütte → Backsteinhaus“). Das Dorf zeigt bis dahin noch das alte Haus. Während einer Abstimmung gibt es nur einen kleinen Hinweis; nach jeder Abstimmung meldet ein Hinweis, wie viele Häuser neu gebaut und ausgebaut wurden, und bis zu zwei davon werden in der Pause groß gezeigt.
- **Hausbesichtigung:** In der Pause besucht die Kamera ab und zu ein Haus.
- **Laufband** (wechselt alle 8 s) mit neutralen Infos: Spielgeld-Hinweis, Stand der Ziele, KI-Hinweis. Texte in `config.json` → `laufband`. Dazu steht unten dauerhaft „Comic-Spiel · Spielgeld, kein echtes Geld · keine Gewinne · KI-Stimme“.
- **Zwei Gemeinschaftsziele:** KASSE FÜR (Mauer, Marktplatz, …) und LIKES FÜR (Hühnerstall, Spielplatz, …).
- **Kasse (Spielgeld):** Follow +5 €, Like +1 €, Teilen +10 €, dazu Gewinne/Verluste aus Entscheidungen. Ziele werden automatisch gebaut, wenn genug in der Kasse ist.
- **Stimmung:** Dönerhunger, Chaos, Don-Sero-Macht. Abstimmen senkt den Hunger. Erreicht eine 100 % (oder die Kasse ist nach einer Entscheidung leer) → **Game Over** → neuer Tag, Häuser bleiben.
- Alle 1000 Likes ein **Like-Meilenstein**.
- Tag/Nacht wechselt automatisch (11 Min Tag, 5 Min Nacht).

## 6. Stimmen
- 15 Sätze sind wegen der TikTok-Regeln abgeschaltet (Liste `AUS` in `tools/saetze.js`, in `lines.json` mit `"off": true`); die MP3-Dateien bleiben liegen.
- **Seit 1.7.0: 196 Sätze** (94 neue: Dank, Haus-Stile, „Wo ist mein Haus?“, Abstimmung, Follow, Idle, Don Sero …). Alle Clips sind aufgenommen; neue Sätze eintragen in `tools/saetze.js` (Block „Neue Sätze“), dann `npm run lines` und `node tools/generate-voices.js`. Die Stimme „DiMario – Energetic and Fun“ liegt in der ElevenLabs-Bibliothek (ID `DQ4rTqXxHr077oQgsA9D`), ein Schlüssel `ELEVENLABS_API_KEY` genügt.
- Frühere Angabe: 100 Sätze des Präsidenten liegen als MP3 in `public/voices/` (Stimme „DiMario – Energetic and Fun“, Multilingual v2, Stability 40 %, Similarity 75 %, Style 35 %, Speed 1,1 – wie in den Videos).
- `ansage-don-job-01` und `ansage-partei-01` sind seit 1.7.0 ebenfalls aufgenommen.
- Das Ergebnis einer Abstimmung spricht der Präsident allgemein („Hat geklappt!“ / „Oh nein…“); der genaue Text steht auf der Ergebnis-Karte.

## 7. Anpassen
- Werte, Ziele, Zeiten, Sperrliste: `config.json`
- Entscheidungen: `data/decisions.json` (einfach einen Block kopieren und ändern)
- Sätze: `tools/saetze.js`, danach `npm run lines`; neue MP3s mit `tools/generate-voices.js` (braucht ElevenLabs-Schlüssel)
- Spielstand: `data/village.json` (Backups in `data/backups/`). Löschen = Neustart von vorne.

## 8. Wenn etwas nicht geht
- **„Cannot find module …“ / „Modul nicht gefunden“:** Die ZIP wurde meist nicht entpackt (Doppelklick öffnet nur die Vorschau). Rechtsklick auf die ZIP → **„Alle extrahieren…“** → in den entpackten Ordner gehen → dort die .bat starten. Die .bat erkennt das inzwischen selbst und sagt Bescheid.
- **„Node.js fehlt“:** nodejs.org → LTS installieren → **PC neu starten**.

- **Roter Balken „Altes Programm läuft noch“:** alle schwarzen Fenster schließen, START-LIVE.bat neu starten.
- **„This endpoint requires a Business plan“ (Euler Stream):** Das kam in 1.8.1 und früher von der Geschenkliste. Seit 1.8.2 wird sie nicht mehr abgefragt, die Verbindung braucht keinen Bezahl-Tarif mehr. Falls die Meldung trotzdem wieder kommt, Foto schicken.
- **„Signatur-Server überlastet / Limit erreicht“:** TikTok verlangt für die Verbindung eine Signatur. Die holt sich die Bibliothek bei einem kostenlosen Fremddienst (Euler Stream, eulerstream.com), und der begrenzt anonyme Anfragen. Das Programm wartet dann automatisch länger (18 s, 36 s, 72 s … bis 5 Minuten) und beachtet die Wartezeit des Dienstes. Dauerhaft hilft ein eigener Schlüssel: Konto auf eulerstream.com anlegen, dort einen API-Schlüssel erzeugen (welche Tarife es aktuell gibt, steht dort; ich konnte das nicht prüfen) und in `config.json` bei `"tiktok"` → `"signApiKey"` eintragen (oder Umgebungsvariable `SIGN_API_KEY`). Dann Programm neu starten. Wichtig: den Schlüssel niemandem zeigen und nicht in Screenshots lassen. Im Panel gibt es außerdem „TikTok neu verbinden“; zu oft gedrückt verschlimmert es das Limit.
- **„Ist der Live gestartet?“** im schwarzen Fenster: erst TikTok-Live starten. Das Programm versucht es alle 18 s neu.
- **Keine Stimme im Stream:** in OBS „Audio über OBS steuern“ an? Im normalen Browser einmal auf „Klick hier für Ton“ klicken.
- **Abstimmung zählt nicht:** `http://localhost:3000/api/status` öffnen: steigt „chatGeprueft“, wenn jemand schreibt? Wenn nein, kommt von TikTok nichts an → CHECK-TIKTOK.bat starten (zeigt bei jeder Chat-Nachricht, ob sie als Stimme zählt) und ein **Foto vom schwarzen Fenster** schicken.
- Die TikTok-Verbindung läuft über eine **inoffizielle** Bibliothek (tiktok-live-connector 2.5.0). TikTok kann sie jederzeit stören – dann hilft meist ein Update der Bibliothek.

## Für Entwickler
`npm test` (Spiellogik + Regel-Check), `npm run sim` (Simulator), `node server.js --quiet --fresh` (nur Test-API).
