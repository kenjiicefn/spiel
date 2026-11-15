# Max LIVE – Live-Programm für TikTok (Windows + OBS)

Max geht live: Er redet automatisch mit vorgefertigten Sätzen (Stimme aus ElevenLabs, rund 590 Clips),
reagiert auf neue Zuschauer, Follower, Teilen, Likes und Chat-Stichwörter, lässt per Chat über **A/B**
abstimmen und zeigt die Fan-Wand. Alles ist **Spielgeld** und geht nicht in die Story ein.
**Seit 1.13 gibt es keine Aufforderungen zu Geschenken mehr** (TikTok-Regeln, siehe `../REGELN-TIKTOK.md`); ein Geschenk löst nur Dank aus.

## Neu in 1.16: mehr Sätze und 30 neue Entscheidungen

- **99 neue Max-Sätze** (Priorität A aus `SATZLISTE-NEU.md`: Spielgeld-/KI-Hinweise, neue und wiederkehrende Zuschauer, Challenges, Mini-Spiele, Abschied, Dauerreden) sind jetzt aufgenommen und in der Sprachbank (`public/clips/lines.json`, Dateien `max_<kategorie>_n1xx.mp3`).
- **30 neue Entscheidungen** (Nr. 43 bis 72 in `decisions.json`) mit je einer gesprochenen Frage (`dq<n>`) und zwei Ergebnis-Sätzen (`dr<n>A`, `dr<n>B`), also 90 weitere Clips. Alltag von Max, ohne Geschenk-, Spenden-, Gewinnspiel- oder Echtgeld-Bezug.
- Werkzeuge: `tools/make_lines6.py` (Texte, Entscheidungen, Aufnahmetexte `raw6_max*.txt`), `tools/build_bank6.py` (schneidet, prüft per Spracherkennung, trägt Dauer ein). `npm test` inkl. Regel-Check bleibt grün.

## Neu in 1.15: aufgeräumtes Layout (weniger Elemente)
- Zurück zum übersichtlichen älteren Layout: Kopf „MAX LIVE“ + kleine Zeile Runde/Rekord/Ziel; links Kassenbon „KONTOSTAND“ (Spiel-€, Stempel „SPIELGELD · KEIN ECHTES GELD“), rechts Rauswurf-Risiko (Warnband) und Ziel-Karte **nur mit dem aktuellen Wunschobjekt**; darunter Likes-Balken (zeigt kurz den Dank-Streifen mit Namen), Klebezettel mit Timer, zwei Pappschilder A/B, Max mit Sprechblase „MAX · KI-STIMME“, Abstimmer-Pillen, unten FAN-WAND und Kontoauszug (ohne Geschenk-Zeilen), Fußzeile mit rotierendem Hinweis und Regel-Zeile „Folgen = +x Spiel-€ · Teilen = +y Spiel-€ · Likes = +z Spiel-€ · Spielgeld, nicht Teil der Story“ (Werte aus `config.json`, kein Geschenk-Eintrag).
- Entfallen im Standard: Wunschleiste mit allen Chips (nur noch mit `overlay.html?regal=1`), Tür, Fensterbild, grüne Regel-Leiste, Tagesziel-Feld, Spendendose-/Dank-Kasten. Die Wunschlisten-Abstimmung bleibt eine normale A/B-Entscheidung.
- Bleibt (dezent): Like-Rush-Balken, Zufalls-Events/Challenges, seltene Mitmach-Hinweise, Dank-Streifen (nur Name), Töne, Panel. Mini-Spiele bleiben aus.
- Screenshots: `../overlay-vorschau/v1.15/`.

## Neu in 1.14: neues Layout, Regel-Leiste, Like-Rush, Töne
- **Layout wie beim Schwesterformat, im Max-Look:** Kopf mit Fenster-Bild und Titel „MAX LIVE · OBDACHLOS oder MILLIONÄR?“ (Tagesform-Pille rechts), Kassenbon „SPIELGELD-KONTO“ mit großem Betrag, rotem Stempel, Miete-Fortschritt (echter Stand des Wunschobjekts „Miete bezahlen“, kein erfundener Countdown) und den letzten Buchungen; daneben eine **Tür mit Zettel „RAUSWURF x %“** (ab `rauswurfHigh` rot); Ziel-Karte „ZIEL n / 37“ mit Fortschritt; **Wunschleiste** mit allen 37 Zielen als Chips (abgehakt = gekauft, hervorgehoben = aktuelles Ziel, A/B bei der Wunschlisten-Abstimmung, 2 Seiten à 20, wechselt alle 9 s); **große grüne Regel-Leiste**; Pinnwand mit A/B-Klebezetteln; Mitmach-Feld / Challenge / Like-Rush (ein Feld); Max mit Sprechblase „MAX · KI-STIMME“; Hinweisleiste; Dank-Streifen „DANKE AN DIE ZUSCHAUER · ALLES SPIELGELD“ (Fan-Wand-Namen, Dank-Meldungen, nur Namen); Likes-Balken „alle 1000 Likes: Like-Meilenstein“.
- **Regel-Leiste:** wechselt alle 4,5 s zwischen LIKE, FOLGEN, TEILEN (+ „SPIELGELD“ und „Chat: A oder B“). Die Werte kommen aus `config.json` (`likeEuro`/`likePer`, `followEuro`, `shareEuro`, im Zustand als `rules`), also genau die Beträge, die die Spiellogik gibt. Aktuell: Like +1, Folgen +1, Teilen +10 (nicht 5 und 2). Bei Bonus-Minute und Like-Rush zeigt die Leiste die vervielfachten Werte.
- **Like-Rush** (`likeRush` in `config.json`): 60 s (`durSec`), Ziel 300 Likes (`target`), jeder Like zählt doppelt Spiel-€ (`mult`); Erfolg = Bonus `rewardEuro` und Rauswurf `rewardRw` (nur senkend, nie über 99 %), Konfetti, Max reagiert mit vorhandenen Challenge-Clips. Verfehlt = keine Strafe. Startet von selbst alle 4 bis 8 Minuten, nur bei aktivem Chat, nie während einer Challenge; im Panel jederzeit auslösbar; Test-Link `/api/test?type=rush`.
- **Töne** (WebAudio im Overlay-Fenster, keine neuen Sprachclips): eigener Jingle für neue Follower, dezenter Klick für Likes (gedrosselt), Teilen, Meilenstein, Kauf/Ziel erreicht; Events/Challenge/Rush wie bisher. Panel „Töne“: an/aus und Lautstärke 0 bis 1 je Gruppe (`sounds` in `config.json`). Ton in OBS: Browserquelle „Audio über OBS steuern“.
- **Mini-Spiele sind standardmäßig aus** (`miniSpiele.enabled: false`): starten nicht von selbst und erscheinen nicht im Bild. Der Code bleibt, im Panel gibt es nur noch die Option „Mini-Spiele (aus)“. Challenges und Zufalls-Events laufen weiter.
- Screenshots: `../overlay-vorschau/v1.14/`.

## Neu in 1.13: TikTok-Regeln, Spielgeld, mehr Mitmachen
- **Keine Aufforderung zu Geschenken, nirgends.** Entfernt: alle Geschenk-Texte im Overlay, 64 Sprachzeilen deaktiviert (`"off": true` in `public/clips/lines.json`, MP3 bleiben liegen), 7 Entscheidungen zu Gewinnspiel/Geschenk/Zahlung aus (`"off": true` in `decisions.json`), Top-Spender/Spendendose → **FAN-WAND · HEUTE** (Punkte nur fürs Mitmachen), Umrechnungskurs (`euroPerDiamond`, `roseDiamonds`) gestrichen. Zum Wiederherstellen einer Zeile `off` in der JSON-Datei löschen (auf eigene Verantwortung). Das Skript `node tools/apply_off.js` zeigt, wie sie gesetzt wurden.
- **Ein Geschenk = nur Dank.** Namens-Streifen „DANKE @Name ♥“, Animation in vier Stufen, Max' Dank-Satz. Nie Geschenk-Name, Wert oder Kurs im Bild. Optional ein stiller Spielgeld-Bonus (`giftsGiveMoney`: true): `dankProEinheit` Spiel-€ je Einheit (Standard 100, Deckel `dankMax` 100000 je Geschenk; bei 0 gilt der feste `giftBonusEuro`: 5), der nirgends beworben wird und nicht im Kontoauszug steht. `giftMessages: false` ignoriert Geschenke komplett. Panel: „Dank bei Geschenken“ / „Bonus“ / „Dank-Effekte“.
- **Sicherer Modus** (Panel, `safeMode`, Standard **an**, in `data/settings.json` gespeichert): sperrt Wörter der Sperrliste hart in Sprachzeilen (auch wenn jemand `off` entfernt), neuen Zielnamen und Definitionen. Ausnahme sind nur die Dank-Sätze (Kategorien `rose`, `gift_small`, `gift_big`, `gift_huge`), die nichts versprechen dürfen.
- **Regel-Check (Lint):** `npm run lint:rules` (läuft auch in `npm test`) prüft alle Texte, die im Bild landen können (`overlay.html`, Zeichenketten in `overlay.js`/`fx.js`/`panel.*`/Servermodulen, `events/challenges/minigames/goals/decisions/texts.json`, aktive Sprachzeilen) auf `geschenk, schenk, rose, diamant, münze, coin, gift, spende/spendier, donat, löwe, universum, echtes Geld, trinkgeld, paypal, "unterstütz" im Zusammenhang mit Geld` sowie Glücksspiel-Wörter (`lotto, lotterie, verlos, jackpot, rubbel, gewinnspiel, Glücks-Event, Glückspilz, Prozent-Chance`) und scheitert bei Treffern. „kein echtes Geld“ ist als Verneinung erlaubt. Zusätzlich: Dank-Sätze dürfen kein Euro/Spielgeld/„dafür“/„bekommst“/„hilft“ enthalten, und Spielgeld-/KI-Kennzeichnung und Hinweisleiste müssen vorhanden sein. Im **Panel** steht dasselbe als grün/rote Liste („Regel-Check“).
  **Whitelist** (`rules.js`, `TECH_WHITELIST`; technische Schlüssel, kein sichtbarer Text): `gift_small|gift_big|gift_huge|rose` (Namen der Dank-Kategorien in `game.js`/`speech.js`), `coin|coins` (Animations-/Ton-Schlüssel in `fx.js` und `events.js`), `giftFx|giftsGiveMoney|giftMessages|giftBonusEuro` (Config-Schlüssel in `store.js`). Dank-Kategorien dürfen Geschenk-Wörter enthalten (nur Dank). Neue Ausnahmen bitte nur dort eintragen.
- **Spielgeld und KI klar gekennzeichnet:** Kassenbon-Stempel „SPIELGELD · KEIN ECHTES GELD“, Einheit „Spiel-€“ überall (Konto, Ziel, Regal, Kontoauszug), Hinweisleiste unten (rotiert, `texts.json`: Comic-Spiel · alle Beträge Spielgeld · keine Gewinne · Stimme KI-generiert · niemand muss etwas tun), Max sagt selten Hinweise (Kategorien `hint_spielgeld`, `hint_ki`, sobald Clips da sind). Bei Entscheidungen steht ein Risiko-Wort statt „60 % Chance“.
- **Zufall/Glücksspiel entschärft:** „Lottoschein“ → „Fund auf der Straße“, „Glückspilz“ → „Fund im Gebüsch“, „Glücks-Event“ → „Like-Meilenstein“, Doppel-Minute → „Bonus-Minute“ (zählt nur Likes, Folgen, Teilen; nie Geschenke).
- **Mitmach-Feld statt Dauerbanner:** „So kannst du mitmachen“ erscheint nur alle 4 bis 7 Minuten (`helpEverySec`), 24 s lang (`helpShowSec`), nur wenn im Chat etwas los ist (`helpMinChat` Nachrichten in 2 min), mit drei freundlichen, freiwilligen Hinweisen aus Liken, Folgen, Teilen, Chatten, Abstimmen (Texte in `texts.json`, mehrere Varianten, mit Abwechslung). Sonst zeigt das Feld das **Tagesziel** (`dailyGoal`: Chat-Nachrichten) oder bei Challenge/Mini-Spiel die Leiste. Gesprochene Aufforderungen (`ctaEverySec`: 4 bis 7 min) nur bei aktivem Chat, nie Geschenke.
- **Mehr Interaktion:** 17 neue Wunschobjekte (37 Ziele, Regal mit 2 Seiten à 20, wechselt alle 9 s, bei Abstimmung/Kauf auf der passenden Seite), 15 neue Events (32), 11 neue Challenges (19; nur Likes, Chat, Follower, Teilen, Chatter), 4 neue Mini-Spiele (Wort-Quiz, Ja/Nein-Umfrage „Sollte Max …?“, Ratespiel zum Kontostand, Würfel-Tipp), Zuschauer-Gedächtnis (`audience.js`, `data/audience.json`: nur Name und Zähler, kein Chattext): Max und der Streifen begrüßen neue Zuschauer, Wiederkehrer und Stammchatter, Reaktionen auf Like-Marken (`likeMilestones`), Fan-Wand (Platz nach Mini-Spiel-Siegen).
- **Neue Sätze:** `SATZLISTE-NEU.md` und `tools/lines5.src.json` (236 Sätze, 12.896 Zeichen = Credits, nur Text, **nichts erzeugt**). Das Overlay läuft ohne die Clips über Rückfall-Kategorien (`challenge_ok` → `outcome_good` usw.) oder Max schweigt.
- **DOM-Prüfung im Browser:** `tools/dom-check.js` (Playwright) läuft gegen `node server.js --sim` und prüft das gerenderte Bild über mehrere Minuten auf Sperrwörter und Geschenk-Namen (Dank-Sätze ausgenommen). Letzter Lauf: 7 Minuten, 688 Stichproben, 2.046 verschiedene Texte, 0 Treffer (`tools/dom-check.result.json`).
- Neue Test-Links (nur vom eigenen Rechner): `/api/test?type=help` (Mitmach-Fenster jetzt), `type=wish` (Wunschlisten-Abstimmung jetzt), `type=join&u=Name`. `node server.js --idle` startet ohne TikTok und ohne Simulator.
- Screenshots: `../overlay-vorschau/v1.13/`.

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
- Geld-Regeln (alles Spiel-€, werden in der Regel-Leiste angezeigt): Folgen `followEuro` (1), Teilen `shareEuro` (10), Likes `likeEuro` je `likePer` Likes (1 je Like), Like-Meilenstein alle `likeEventEvery` Likes (Bonus `likeEventBonus`). Geschenke: nur `giftsGiveMoney` / `giftBonusEuro` / `giftMessages` (siehe oben). Abstimmungszeiten, Reden-Pausen (`idleEverySec`, `ctaEverySec`), `quietSec` (Stille), `wishEvery` (alle wie viele Entscheidungen eine Wunschlisten-Abstimmung kommt), `miniEvent` (Doppel-Minute), `repeatBlockHours` (Wiederholungssperre).
  Das Mitmach-Feld im Overlay liest diese Werte und die Texte aus `texts.json`, es steht nichts fest im Bild.
- Entscheidungen stehen in `decisions.json` (72 Stück, davon 7 mit `"off": true`, beliebig erweiterbar; `off` lässt die Nummer der Sprach-Clips unverändert).
- **Ziele** stehen in `goals.json` (37 Stück, von Kaffee 20 bis Multimillionär 1,5 Mio. Spiel-€). Je Ziel: `id` (Kleinbuchstaben, eindeutig), `name`, `cost` (Preis), `icon` (Symbol, siehe unten), `rauswurfDelta` (Wirkung beim Kauf in Prozentpunkten, minus = besser). Das letzte Ziel (`"final": true`) wird nie abgebucht. Die Reihenfolge ist die Reihenfolge der Wunschliste.
  Neues Ziel: Eintrag in `goals.json` (oder bequem im Steuer-Panel) und einen Kauf-Satz `buy_<id>` aufnehmen (ohne Satz spricht Max einen allgemeinen "Weiter geht's"-Satz).
  Symbole: `public/icons.js` (selbst gezeichnetes SVG) und `ICON_KEYS` in `store.js`.

## Was im Overlay neu ist (1.11)
- **Regal / Wunschliste** unter Max: gekaufte Ziele stehen farbig im Regal, offene als Silhouette, das nächste Ziel blinkt. Kauf = Animation ("GEKAUFT!", Konfetti) und ein eigener Satz je Ziel.
- **Mitmach-Feld** (seit 1.13, zwischen Abstimmung und Max): nur gelegentlich Hinweise zu Liken / Folgen / Teilen / Chatten / Abstimmen, sonst Tagesziel (früher: "So hilfst du" mit Geschenk-Texten, entfernt).
- **Wunschlisten-Abstimmung**: alle `wishEvery` Entscheidungen fragt Max "Was soll ich als Nächstes kaufen?" (A/B zwischen zwei offenen Zielen, kostet nichts, der Gewinner wird das nächste Ziel).
- **Danke-Streifen** für Dank, Follower, Teilen, Willkommen und Like-Marken (mit Namen, ohne Chat-Text) statt der Like-Leiste.
- **Bonus-Minute** (früher Doppel-Minute): zufällig alle 10 bis 15 Minuten zählen Likes, Folgen und Teilen eine Minute lang doppelt (Overlay zeigt es groß; Geschenke zählen nie).
- Max begrüßt je nach Tageszeit, würdigt Live-Dauer (30/60/120 min) und Konto-Meilensteine (100 / 1.000 / 10.000 / 100.000 / 1 Mio.), reagiert auf lange Stille und fordert (seit 1.13 nur bei aktivem Chat, alle 4 bis 7 Minuten) abwechselnd zum Liken, Folgen, Teilen und Abstimmen auf (nie zweimal dasselbe hintereinander, nie zu Geschenken).
- **Tagesform**: pro Live wird zufällig eine Stimmung gewählt (gut / müde / hungrig / nervös, nie dieselbe wie beim letzten Live), die Max' Dauerreden färbt. Steht oben rechts im Overlay.
- **Wiederholungssperre**: `data/history.json` merkt sich, welche Sätze wann gespielt wurden. Zuletzt gespielte Sätze werden `repeatBlockHours` (12 h) lang ausgelassen, nie gespielte zuerst. Die Datei darf gelöscht werden.

## Events, Challenges, Mini-Spiele (neu in 1.12)
Alles Spielgeld, alles ohne neue Sprachaufnahmen: Max spricht vorhandene Clips (Kategorien mit Rückfall), die Töne sind synthetisch (WebAudio, keine Dateien). Die Spiellogik steht in `events.js`, getestet in `test/events.test.js`.
- **Zufalls-Events** (`events.json`, 17 Stück): alle 3 bis 6 Minuten (Panel: an/aus und Abstand in Minuten, `zufallsEvents` in `config.json`) erscheint eine Vollbild-Karte mit Animation und Ton, z. B. Polizeistreife, Platzregen, Gewitter, Glückspilz, Pfand, Taube klaut Brot, Straßenmusiker, Mama ruft an. Je Event: `id`, `title`, `text`, `icon` (Emoji oder `image`), `durSec`, `weight` (Gewichtung, 0 = nur per Hand), `tone` (good/bad/neutral), `anim` (siren, rain, lightning, coins, birds, notes, phone, sparkle, shake), `sound` (siren, rain, thunder, coin, cash, coo, guitar, phone, fanfare, fail, ding, whoosh, win, pop), `effect` und `say`.
  `effect`: `konto` (Zahl oder `[von, bis]`), `kontoPct` mit `min`/`max` (Prozent vom Kontostand, minus = Verlust), `rauswurf` (Prozentpunkte). Events lassen den Rauswurf nie über 99 % steigen, nur Entscheidungen können Game Over auslösen.
  `say`: `category` und `fallback` sind Kategorien der Satzbank, `who` max oder mama. Max versucht zuerst `ev_<id>` (falls später ein eigener Satz aufgenommen wird), dann `category`, dann `fallback`. Es werden nie neue Sätze erzeugt.
  Neues Event: Eintrag in `events.json` ergänzen und neu starten.
- **Chat-Challenges** (`challenges.json`, 8 Stück, Abstand `challenges` in `config.json`): Fortschrittsbalken mit Countdown. Arten (`type`): `likes`, `chat` (Nachrichten, je Person höchstens eine alle 2 s), `chatters` (verschiedene Personen), `follows`, `shares`. Geschafft: `reward` (Geld, Rauswurf runter), verpasst: `penalty` (kleine Strafe). Geschenke zählen nie, und es gibt keine Art "Geschenke". Beim Laden werden Einträge mit Wörtern der zentralen Sperrliste (`rules.js`, siehe oben) verworfen (Warnung im schwarzen Fenster), damit nie eine Aufforderung zu Geschenken entsteht (TikTok hat den Account schon einmal gesperrt).
- **Mini-Spiele** (`minigames.json`, Abstand `miniSpiele`): Münzwurf (KOPF/ZAHL tippen), Zahlenraten (1 bis 10; "1" und "2" sind dabei Tipps, keine Stimmen), Schnelltipp (wer das Wort zuerst schreibt). Im Bild steht nur der Name des Gewinners (durch `cleanName` bereinigt), nie Chattext. Gewinner bekommt Spielgeld; wer die meisten Siege hat, steht als Ehrenplatz (Pokal) auf der Fan-Wand. Seit 1.13 zusätzlich: `riddle` (Wort-Quiz mit Fragenliste `items`), `poll` (Ja/Nein-Umfrage, kein Sieger, kleine Belohnung ab 3 Teilnehmern), `guess` (Ratespiel: wer dem Kontostand am nächsten kommt). **Während einer Abstimmung (Ansage/Stimmabgabe) pausieren Mini-Spiele** (Uhr steht still, Tipps werden nicht gezählt), starten nicht von selbst und die A/B-Erkennung (`parseVote`) ist unverändert. Challenge und Mini-Spiel laufen nie gleichzeitig; sie ersetzen kurz das "So hilfst du"-Feld.
- **Dank-Reaktionen**: jedes Geschenk bekommt eine Danke-Animation nach Menge (`giftFx.tiers`, Standard 1 / 10 / 100 / 500): klein (Punkteregen, Ton), mittel (Banner mit Name), groß (Konfetti, Leuchten, leichtes Wackeln), riesig (Sonnenstrahlen, Konfetti-Wellen, starkes Wackeln, Name groß). `giftFx.scale` (0,25 bis 3) skaliert Menge und Stärke, `giftFx.enabled` schaltet alles aus. Seit 1.13 steht nur der Name der Person im Bild, nie das Geschenk oder ein Wert.
- **Während der Abstimmung** (Ansage und Stimmabgabe) erscheinen Events, Sieger und Geschenke nur als kleines Banner oben (anstelle der Kopfzeile), die Abstimmung wird nie abgedeckt. Automatische Events starten nur in der Pause/beim Ergebnis; die nächste Abstimmung wartet höchstens 20 s, bis eine große Einblendung vorbei ist.
- **Ruhiger Modus** (Panel oder `"calm": true`): nur Grundfunktionen, keine Events, Challenges, Mini-Spiele und Dank-Effekte (Danke-Streifen, Max' Sätze und Geld bleiben).
- Testen: Panel (Auswahllisten, "Auslösen/Starten") oder per Link vom eigenen Rechner: `/api/test?type=event&id=polizei`, `type=challenge&id=likes300`, `type=minigame&id=muenzwurf`, `type=chat&u=Anna&text=Kopf`, `type=like&n=100`, Dank-Test `type=gift&d=150`. Ohne `id` wird zufällig gewählt. `npm run sim` löst die neuen Dinge ebenfalls aus (Event ca. alle 70 s, Challenge alle 110 s, Mini-Spiel alle 160 s, falsche Mitspieler und Zuschauer; die simulierten Geschenke zeigen im Bild nur Dank).
- Screenshots der Vorschau: `../overlay-vorschau/v1.12/`.

## Steuer-Panel (Buttons im Browserfenster)
- Öffne http://localhost:3002/overlay.html im normalen Browser-Fenster: ist neben der Bühne Platz, klappt rechts das Panel "STEUERUNG" aus (Reiter am rechten Rand). Oder separat: http://localhost:3002/panel.html (zweites Fenster). Mit `?panel=1` immer, mit `?panel=0` nie.
- **In OBS erscheint es nie**: die Quelle ist genau 1080x1920, dort ist kein Platz daneben (und `?panel=0` ist sicher).
- Neu in 1.12 (Abschnitt "Events & Mitmach-Spiele"): Event jetzt auslösen (Liste), Challenge starten, Mini-Spiel starten, Events/Challenges/Mini-Spiele/Dank-Effekte an/aus, Event-Abstand, Effekt-Stärke, ruhiger Modus. Neu in 1.13: **Regel-Check** (grün/rot) und **Sicherer Modus** oben, Dank-/Bonus-Schalter, Tagesziel, Stammgast-Erkennung.
- Funktionen: Ziele hinzufügen / bearbeiten / löschen / umsortieren / als nächstes wählen / sofort erreichen / überspringen / zurücksetzen; Kontostand setzen und +/- Schnellbuttons; Rauswurf setzen; Entscheidung starten/überspringen; Abstimmungsdauer; Dauerreden aus/leise/normal/viel; Tagesstimmung; Max einen Satz sagen lassen (inkl. „Abschied“); Geld-Werte; Mitmach-Feld an/aus; Bonus-Minute; neue Runde / Game Over.
- Änderungen werden gespeichert: Ziele in `goals.json`, Einstellungen in `data/settings.json` (überschreibt `config.json`, kaputte Werte werden ignoriert).
- Sicherheit: `/api/panel/...` antwortet nur auf Anfragen vom eigenen Rechner (127.0.0.1 / ::1, passender Host-Kopf, keine fremde Webseite als Herkunft); alles andere bekommt 403. Eingaben werden geprüft (Zahlenbereiche, Textlänge, keine HTML-Zeichen).

## Wichtig / ehrlich
- **Die TikTok-Verbindung konnte hier nicht getestet werden** (kein Zugriff auf TikTok aus meiner Umgebung).
  Spiellogik, Sätze und Overlay sind getestet (`npm test`, Simulation, Screenshot).
  Beim ersten Live bitte kurz beobachten, ob Chat, Zuschauer-Beitritte und der Dank für Geschenke im Overlay ankommen.
- Verwendet die inoffizielle Bibliothek `tiktok-live-connector`; TikTok kann sie jederzeit brechen (dann `npm update`).
- Max' Stimme ist KI-erzeugt: in TikTok "KI-generierter Inhalt" kennzeichnen. Das Overlay weist selbst darauf hin (Hinweisleiste).
- **Kein Programm kann garantieren, dass TikTok nichts einschränkt.** Was 1.13 tut und was als Restrisiko bleibt, steht ehrlich in `../REGELN-TIKTOK.md` (die Regeln dort stammen aus Sekundärquellen, bitte im TikTok-Hilfecenter gegenprüfen). Wichtig: selbst im Live sprechen und mit dem Chat reden, das Programm nicht stumm in Dauerschleife laufen lassen.
- Es werden keine neuen Sätze live generiert; nur die Clips in `public/clips` werden abgespielt (keine laufenden Kosten).
- Neue Sätze: Liste in `tools/make_lines4.py` ergänzen (erzeugt `lines4.src.json` und die Aufnahmetexte `raw4_max*.txt` mit Zeichenzahl), jede Aufnahme (höchstens ca. 950 Zeichen, sonst bricht die API nach 30 s ab) mit ElevenLabs erzeugen und als `tools/raw/raw4_max<n>.mp3` ablegen, dann `python3 tools/build_bank4.py` (schneidet per Sprechblöcken + Whisper und hängt an `lines.json` an, meldet unsichere Clips).
- Neue Kategorien in 1.11: `buy_<ziel-id>`, `goal_next`, `regal_hint`, `cta_like|follow|share|gift|vote`, `greet_morning|day|evening|night`, `live_30|60|120`, `mood_gut|muede|hungrig|nervoes`, `milestone_100 ... milestone_1000000`, `quiet`, `wish_start`, `wish_result`, `event_start`, `event_end`; `topdonor_new` hat mehr Varianten.
- Hinweis: Die Doppel-Minute-Sätze nennen "doppelt". Wer `miniEvent.mult` ändert, sollte die Sätze neu aufnehmen.

## Schnellstart (Windows)
- `START-TEST.bat` doppelklicken: Simulation ohne TikTok (zum Ausprobieren).
- `START-LIVE.bat` doppelklicken: echt, mit TikTok (vorher live gehen). Öffnet das Overlay im Browser, beim ersten Mal wird `npm install` automatisch ausgeführt.

## Kontostand setzen
- **Sofort per Link** (Programm läuft): `http://localhost:3002/api/test?type=konto&v=1000000` setzt das Konto auf eine Million. Andere Zahl: `v=...` ändern.
- **Dauerhaft als Start** (nach Neustart): in `config.json` bei `startKonto` die Zahl eintragen, z. B. `"startKonto": 1000000`. Gilt auch nach einem Game Over.
- Ziele, die unter dem gesetzten Kontostand liegen, gelten als erledigt, **ohne dass etwas abgebucht wird**. Der Betrag bleibt also genau so, wie du ihn setzt. Das letzte Ziel (Multimillionär, 1,5 Mio.) bleibt offen.

## Änderungen

- **1.16.0**: 99 neue Max-Sätze (Priorität A) und 30 neue Entscheidungen (43 bis 72) mit gesprochenen Sätzen.
- **1.13.0**: Regel-Umbau nach den TikTok-Einschränkungen: keine Aufforderungen zu Geschenken (Overlay, 64 Sprachzeilen, 7 Entscheidungen, Fan-Wand statt Top-Spender), Geschenk = nur Dank, `giftsGiveMoney`/`giftMessages`, Sicherer Modus, Regel-Check (`npm run lint:rules`, Panel), Spielgeld-/KI-Kennzeichnung (Bon-Stempel, Spiel-€, Hinweisleiste), Glücksspiel-Begriffe entfernt, Mitmach-Feld nur gelegentlich bei aktivem Chat plus Tagesziel, 17 neue Wunschobjekte (Regal mit Seiten), 15 neue Events, 11 neue Challenges, 4 neue Mini-Spiele, Zuschauer-Gedächtnis, Like-Marken, `SATZLISTE-NEU.md` (236 neue Sätze, nur Text), `REGELN-TIKTOK.md`.
- **1.12.0**: Zufalls-Events (17, `events.json`), gemeinsame Chat-Challenges (`challenges.json`), Mini-Spiele im Chat (`minigames.json`), Geschenk-Reaktionen in vier Stufen, ruhiger Modus, neue Panel-Buttons, Test-Links `/api/test?type=event|challenge|minigame`, Simulator löst alles aus; neues Modul `events.js` und `public/fx.js`, 60+ neue Tests.
- **1.11.0**: 20 Ziele mit Regal, Wunschlisten-Abstimmung, Aufforderungen, Tagesform, Wiederholungssperre, Steuer-Panel.
