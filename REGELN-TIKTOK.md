# TikTok-LIVE-Regeln und was Max LIVE 1.13 daraus macht

Stand: Version 1.13.0. Geschrieben, nachdem der Account wiederholt LIVE-Einschränkungen wegen „mechanischem, automatischem oder nicht interaktivem Auffordern zum Senden von Geschenken“ bekommen hat und schon einmal wegen eines LIVE-Verstoßes gesperrt war.

## 0. Wichtig: woher das Wissen kommt (bitte selbst gegenprüfen)

- Die Regeln unten stammen aus einer **Websuche in Sekundärquellen** (Ratgeber, Foren, Hilfeartikel Dritter). **Das ist nicht der Originaltext von TikTok.** TikTok ändert Regeln und Formulierungen oft, und die Auslegung im Einzelfall kenne ich nicht.
- **Bitte lies selbst nach**, bevor du dich auf etwas verlässt: im TikTok-**Hilfecenter**, in den **Community-Richtlinien** (Abschnitt LIVE, Betrug/Spam, irreführende Inhalte, KI-generierte Inhalte) und in den **LIVE-Regeln / Monetarisierungs-Richtlinien**. Schau außerdem in der App unter dem **Konto-Status / Hinweis zum LIVE-Verstoß**, welche Regel TikTok bei dir genau genannt hat. Diese Begründung ist wichtiger als alles, was hier steht.
- Kein Programm kann garantieren, dass ein Account nicht eingeschränkt wird. Max LIVE 1.13 senkt das Risiko durch seine Bauweise, mehr nicht.

## 1. Was laut Recherche verboten oder riskant ist

| Thema | Stand der Recherche (Sekundärquellen) |
|---|---|
| Geschenke erbetteln („exploitative begging“) | Verboten. Wiederholt um Geschenke, Diamanten, Münzen oder Spenden bitten kann als Betteln gelten. |
| Mechanische / automatische / in Schleife wiederholte Aufforderungen | Genau das war dein Hinweis. Wiederholte, gleichförmige Aufrufe (auch per Audio-Schleife oder Bot) sind riskant. |
| Gegenleistung für ein Geschenk als Deal („Geschenk = X“) | Riskant bis verboten, vor allem wenn es wie ein Kauf wirkt (Geschenk gegen Geld, Preis, Belohnung). |
| Inhalte ohne echte Interaktion | „Nicht interaktiver“ Live (Dauerschleife, vorab aufgenommen, Streamer reagiert nicht auf Zuschauer) kann LIVE-Funktionen kosten. |
| Vorab aufgenommenes oder wiederholtes Material | Kann als „nicht originale / reproduzierte Inhalte“ gewertet werden (dein früherer Hinweis). |
| Zufalls-/Glücksspiel-Mechaniken (Lucky Spins, Verlosungen, Lotto) | In TikToks Shop-Regeln verboten, im LIVE sehr heikel. Hier konservativ ganz vermieden. |
| Gewinnspiele mit Einsatz oder echter Gegenleistung | Riskant (Glücksspiel-/Lotterie-Nähe). |
| KI-generierte Inhalte | Sollen als KI **gekennzeichnet** sein (Stimmen, Figuren). |
| Irreführung über Geld | Nichts darf nach echter Zahlung, Auszahlung oder Gewinn aussehen, wenn es das nicht ist. |
| Folgen der Verstöße | LIVE beenden, LIVE-Funktionen einschränken (z. B. Geschenke/Monetarisierung), Account-Sperre/-Bann. |
| Was erlaubt bleibt | Geschenke selbst, Dankesagen, Follow-/Like-/Teilen-Hinweise in Maßen, Fragen an den Chat, Umfragen, Spiele **ohne** Einsatz. |

## 2. Was in 1.13 daraufhin geändert wurde (Regel → Maßnahme)

| Regel / Risiko | Maßnahme in 1.13 |
|---|---|
| Aufrufe zu Geschenken | **Entfernt, nicht nur ausgeblendet.** Im Overlay gibt es keinen Geschenk-Text mehr (kein „GESCHENK = GELD“, kein „1 Diamant = …“, kein „Auch nur ein Geschenk zählt“). Die Symbole „Rose“ und „Geschenk“ sind aus `icons.js` gelöscht. |
| Gesprochene Aufrufe | **64 Sprachzeilen deaktiviert** (`"off": true` in `public/clips/lines.json`, MP3-Dateien bleiben liegen): alle `cta_gift`, `mama_gift`, `topdonor_new`, Sätze mit Rose/Geschenk/Top-Spender/Glücks-Event, Sätze mit Gehalt oder Euro-Betrag nach Follow/Rose, drängende Like-/Teilen-Sätze, Entscheidungen zu Gewinnspiel/Rubbellos/Fan-Foto gegen Geld. Zentrale Sperrliste zusätzlich in `rules.js` (`BLOCKED_CATS`). |
| Dank bleibt, Versprechen nicht | Dank-Sätze nach einem Geschenk (`rose`, `gift_small|big|huge`) bleiben, aber nur ohne Betrag, Wert oder Gegenleistung. Der Regel-Check prüft das (`DANK_BAD`). |
| Geschenk als Spielmechanik | Ein Geschenk löst nur **Dank** aus (Namens-Streifen „DANKE @Name ♥“, Animation, Satz). Kein Geschenk-Name, kein Wert, kein Kurs im Bild. Kein Umrechnungskurs mehr (`euroPerDiamond` und `roseDiamonds` sind weg). Optional ein **fester, kleiner Spielgeld-Bonus** (`giftsGiveMoney`, `giftBonusEuro`, Standard 5, unabhängig von Wert und Menge, ohne Eintrag im Kontoauszug). `giftMessages:false` ignoriert Geschenke ganz. Geschenke zählen nicht in der Fan-Wand und nicht in der Bonus-Minute. |
| Rangliste als Anreiz („Top-Spender“, „Spendendose“) | Ersetzt durch die **FAN-WAND · HEUTE**: Punkte nur fürs Mitmachen (Abstimmen, Mini-Spiele, Folgen, Teilen). Der Begriff „Spende“ kommt nirgends mehr vor. |
| Mechanische Dauerschleife | „So hilfst du“ ist kein Dauerbanner mehr: nur ein **Fenster alle 4 bis 7 Minuten**, nur **wenn im Chat etwas los ist**, 24 Sekunden lang, drei verschiedene freundliche Hinweise aus fünf Arten (Liken, Folgen, Teilen, Chatten, Abstimmen) mit Textvarianten. Gesprochene Aufforderungen ebenfalls nur bei aktivem Chat, Abstand 4 bis 7 Minuten, nie zweimal dasselbe hintereinander, Verlauf gegen Wiederholungen. |
| Nicht interaktiv | Max reagiert auf **echte Ereignisse**: neue Zuschauer, Wiederkehrer, Stammchatter (nur Namen), Like-Marken, Tagesziel, Challenges, vier neue Mini-Spiele (Wort-Quiz, Ja/Nein-Umfrage „Sollte Max …?“, Ratespiel zum Kontostand, Würfel-Tipp), 15 neue Zufalls-Events, Wunschliste per Chat-Abstimmung, Fan-Wand. Kein Chat-Text im Bild. |
| Zufall / Glücksspiel | „Lottoschein“ → „Fund auf der Straße“, „Glückspilz“ → „Fund im Gebüsch“, „Glücks-Event“ → „Like-Meilenstein“. Keine Prozent-Chance mehr im Bild (Risiko-Wort statt „60 % Chance“). Entscheidungen zu Gewinnspiel/Rubbellos abgeschaltet. Nichts, wofür Zuschauer zahlen, liken oder etwas einsetzen müssen, um zu „gewinnen“. Mini-Spiele kosten nichts und zahlen nur Spielgeld aus. |
| Spielgeld nicht erkennbar | Dauerhaft sichtbar: Kassenbon-Stempel **„SPIELGELD · KEIN ECHTES GELD“**, Einheit **„Spiel-€“** bei Konto, Ziel, Regal, Kontoauszug und Beträgen, Hinweisleiste unten (rotiert alle 7 s: Comic-Spiel · alle Beträge Spielgeld · kein echtes Geld, keine Gewinne, keine Auszahlung · Stimme KI-generiert · niemand muss etwas tun). Max sagt selten (alle 7 bis 12 Minuten) einen Spielgeld- oder KI-Hinweis, sobald die Clips dazu erzeugt sind (`SATZLISTE-NEU.md`). |
| KI-Kennzeichnung | Hinweisleiste im Bild plus gesprochene Hinweise (nach Freigabe der Sätze). Zusätzlich bitte in TikTok kennzeichnen (siehe 4.). |
| Texte, die jemand später einträgt | **Regel-Check** `npm run lint:rules` (läuft in `npm test`) und im Panel als grün/rot-Liste; **Sicherer Modus** (Standard an, Panel): sperrt Wörter der Sperrliste hart in Sprachzeilen, neuen Zielen und Definitionen, auch wenn jemand sie einträgt. |
| Echtgeld-Anmutung | Nur Story-Sprache. Zeilen mit „Gehalt“, Euro-Beträgen nach Follow/Rose und „ihr habt mir das gekauft“ sind abgeschaltet. Die Wörter „echtes Geld“ erscheinen nur verneint. |

Die Sperrliste und die Whitelist stehen in `live/rules.js`; die Dokumentation dazu in `live/README.md`.

## 3. Restrisiko (ehrlich)

1. **Max redet mit vorab aufgenommenen Stimmen.** Auch ohne Geschenk-Aufrufe können wiederholte, gleichförmige Audio-Clips als „nicht interaktiv“ oder „reproduziert“ gewertet werden. 1.13 mischt mit Ereignis-Reaktionen, Verlauf gegen Wiederholungen und seltenen Hinweisen. Das **ersetzt nicht**, dass du selbst im Live sprichst.
2. **Die Sätze sind vorgefertigt und wiederholen sich** nach einigen Stunden. Je mehr Sätze (`SATZLISTE-NEU.md`), desto weniger fällt es auf. Bis zu deiner Freigabe laufen die alten Clips (jetzt ohne die abgeschalteten).
3. **Spielgeld-Optik bleibt ein Risiko.** Ein Konto mit Euro-Beträgen und Kassenbon kann auf einen schnellen Blick nach Geld aussehen. Die Kennzeichnung ist deutlich, aber TikTok-Prüfer (oder Automatik) schauen nicht immer lange hin.
4. **Zuschauer können selbst Geschenke schicken** und das ist erlaubt. Dank ist erlaubt. Die Kombination „Geschenk → sichtbarer Bonus und große Animation“ könnte als Anreiz gesehen werden: darum nur kleiner fester Bonus, nicht im Kontoauszug, mit `giftsGiveMoney:false` ganz abschaltbar, und die Dank-Stufen (Animation je nach Menge) lassen sich über `giftFx` / Panel „Dank-Effekte“ abstellen. **Wenn du maximale Vorsicht willst: Bonus aus, Effekte aus.**
5. **Die Regel-Check-Wörter sind eine Liste, kein Verständnis.** Neue Formulierungen („Schickt Max ein kleines Dankeschön“) würde der Lint nicht erkennen. Wer Texte ergänzt, muss selbst mitdenken.
6. **Zuschauernamen und Zuschauer-Chat** sind nicht kontrollierbar: Heißt jemand „Rose“ oder schreibt es in den Chat, erscheint der Name im Streifen (Chat-Text selbst wird nie angezeigt, auch nicht versteckt).
7. **Die TikTok-Anbindung ist inoffiziell** (`tiktok-live-connector`) und wurde hier nicht gegen TikTok getestet.
8. **Interpretationsspielraum:** „Folge uns“/„Like“-Hinweise sind erlaubt, können aber ebenfalls als mechanisch gelten, wenn sie sich zu oft wiederholen. Darum die lange Pause und der Chat-aktiv-Zwang.

## 4. Tipps für dich (vor und während des Lives)

- **Live-Titel / Beschreibung ehrlich:** z. B. „Comic-Spiel mit KI-Stimme · alles Spielgeld · keine Gewinne“. Das senkt auch das Risiko, dass jemand das Spielgeld für echt hält.
- **KI-Kennzeichnung in TikTok** einschalten (KI-generierter Inhalt), wo die App es anbietet.
- **Selbst live kommentieren:** begrüße Leute mit Namen, antworte im Chat, erkläre, was passiert. Das ist der stärkste Schutz gegen „nicht interaktiv“. Das Overlay ersetzt dich nicht.
- **Nicht stumm in Dauerschleife laufen lassen.** Mach Pausen, geh offline, wenn niemand schreibt, und lass das Programm nicht stundenlang allein laufen.
- **Selbst keine Geschenke erbitten** (auch nicht mündlich oder im Titel). Danke sagen ist okay.
- Teste vor dem Live: `npm test` (inkl. Regel-Check), Panel öffnen, **Regel-Check muss grün sein**, **Sicherer Modus AN**.
- Kein Preis, keine Verlosung, keine „Gewinne“: sag und schreibe das auch nicht nebenbei.
- Wenn TikTok wieder einschränkt: Begründung abspeichern (Foto), ggf. Einspruch in der App, und mir den Wortlaut schicken, damit die Sperrliste angepasst wird.

## 5. Was ich nicht prüfen konnte

- Den Originaltext von TikTok (nur Sekundärquellen).
- Das Verhalten der echten TikTok-Anbindung und wie TikTok dieses Overlay tatsächlich bewertet.
- Ob die gewählte Menge an Hinweisen und Pausen für TikTok „genug“ ist. Das ist eine Schätzung, kein Wissen.
