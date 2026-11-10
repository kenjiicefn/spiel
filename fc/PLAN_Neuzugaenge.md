# PLAN: Neuzugänge, Maskottchen Bobby, Namens-Regel (nur Plan, nichts gerendert)

Stand: Es wurde **nichts gerendert und nichts am Video-Code geändert**. Das hier ist der Plan. Offene Punkte stehen unten.

## 1. Was du mir gesagt hast
| Wer / Was | Rolle | Details |
|---|---|---|
| **Bobby** | Maskottchen | Eine **richtig fette Katze**. Name wird **ohne @** eingeblendet. |
| **@Ahmad** | Aufpasser von Bobby | **Nur auf Probe**, es wird getestet, wie er sich anstellt. |
| **@Rob** | Neuer Spieler, **rechter Flügel, Nr. 10** | Blonde Locken, **Tape an der rechten Hand**, **hohe Socken** (Stil wie ein junger Flügelstar). |
| **@Jeremy_MGD** | Neuer **Stürmer** | Aussehen und Nummer noch offen. |
| Dauerkarten-Liste | Neue Follower mit Dauerkarte | **Kommt noch von dir.** |
| Weitere Rollen | Trainer, Kapitän, … | **Kommt noch von dir.** Bis dahin bleiben Platzhalter (Manni, Kalle). |

## 2. Namens-Regel (gilt ab jetzt für alle Folgen)
- **Kommentierende Personen** (Spieler, Trainer, Aufpasser, Dauerkarten-Fans) werden mit **@ + Username** eingeblendet, genau so geschrieben wie bei dir: `@Rob`, `@Ahmad`, `@Jeremy_MGD`.
- **Tiere und Dinge** (Bobby, Spud …) bekommen **kein @**: nur `Bobby`.
- **Gesprochen** wird das @ nicht. Max sagt „Rob“, „Ahmad“ und bei Unterstrich-Namen buchstabiert: „Jeremy M G D“. In den Untertiteln steht es mit @.
- Das @ steht auf den **Namensschildern**, in den **Neuzugangs-Karten** und in der **Dauerkarten-Liste**.

## 3. Neue Grafiken
| Figur / Element | Aussehen (Vorschlag, sag Bescheid, wenn etwas anders sein soll) |
|---|---|
| **Bobby** | Kugelrunde **orange getigerte Katze**, Bauch breiter als sie hoch ist, winzige Beinchen, Schnurrhaare, lila-goldenes Vereinshalstuch mit Glöckchen. Etwa 1,5× so breit wie Kalle. Sitzt oder liegt, der Bauch wackelt beim Atmen. Namensschild: `Bobby · MASKOTTCHEN`. |
| **@Ahmad** | Erwachsener Mann mit Bart und Vereinsschal, hält Bobbys Leine (oder eine zu kleine Transportbox). Anstecker und Stempel **„PROBEZEIT“** beim Einblenden. Namensschild: `@Ahmad · KATZEN-AUFPASSER (AUF PROBE)`. |
| **@Rob** | Trikot **Nr. 10**, **platinblonde Locken**, **weißes Tape um die rechte Hand**, **Stutzen bis zum Knie hochgezogen**, rechts außen aufgestellt. Namensschild: `@Rob · RECHTER FLÜGEL · 10`. Das reale Vorbild wird im Video **nicht genannt**. |
| **@Jeremy_MGD** | Neuer Stürmer. Vorschlag: **Nr. 11**, kurze schwarze Haare, Stirnband. Namensschild: `@Jeremy_MGD · STÜRMER · 11`. |
| **Neuzugangs-Karte** | Die vorhandene Karte „NEUZUGANG“ mit @Name, Position, Nummer. Bei Bobby: Karte „MASKOTTCHEN · Bobby“ ohne @. |
| **Dauerkarten-Liste** | Neues Overlay: Eintrittskarten mit `@Name · Dauerkarte Nr. 00X` fahren nacheinander ein (maximal 8 Namen sichtbar, danach „+ X weitere“). Kommt, sobald deine Liste da ist. |

## 4. Wo das in die Serie kommt (Vorschlag)
Die Bewerbungs-Gewinner gehören in **Tag 2** (Antwort auf den Aufruf aus Tag 1). Tag 2 wird dafür **überarbeitet**, die Platzhalter (Manni, Spud) werden ersetzt. Ablauf mit Zielzeit **ca. 90 Sekunden**:

| # | Szene | Dauer | Status |
|---|---|---|---|
| 1 | Fan-Zahl springt hoch, Hilfstribünen | 10 s | bleibt |
| 2 | **Dauerkarten-Fans** (Liste) | 6 s | **wartet auf deine Liste** |
| 3 | Trainer-Bewerbung | 6 s | Platzhalter Manni, **wartet auf dich** |
| 4 | **Neuzugänge `@Rob` (rechter Flügel, 10) und `@Jeremy_MGD` (Stürmer)** | 10 s | **neu** |
| 5 | **Maskottchen Bobby + `@Ahmad` auf Probe** | 9 s | **neu** |
| 6 | Spiel gegen SV Pfützenbach, gestrafft auf 2 Szenen | 20 s | geändert |
| 7 | Abrechnung (Likes, Follower, Eintritt) + Kauf des Gewinners (A/B/C) | 18 s | bleibt |
| 8 | Stadion-Abstimmung A/B/C, kompakter | 12 s | gekürzt |

**Entwurf der neuen Sprechzeilen** (Max, noch nicht final):
- „Eure Bewerbungen sind da. Rechtsaußen mit der Nummer zehn: Rob. Blonde Locken, Tape an der Hand, Stutzen bis zum Knie.“
- „Im Sturm verstärkt uns Jeremy M G D.“
- „Und das Maskottchen ist: Bobby. Eine Katze. Eine sehr, sehr dicke Katze.“
- „Auf Bobby passt Ahmad auf. Erstmal nur auf Probe. Mal sehen, wie er sich anstellt.“
- Im Spiel: Gags mit Bobby (liegt auf der Mittellinie, der Schiedsrichter muss drumherum laufen; Ahmad rennt hinterher). Rob flankt von rechts, Jeremy M G D macht das Tor.

## 5. Technische Umsetzung (wenn du „los“ sagst)
1. `fcart.py`: neue Sprites Bobby und Ahmad, Erweiterungen für Rob (Tape, hohe Socken, Locken), Jeremy_MGD.
2. `fcov.py`: Namensschilder mit @ (ohne Rückenzahl für Bobby), „PROBEZEIT“-Stempel, Dauerkarten-Liste.
3. `story.py`: Tag 2 mit den neuen Szenen, Namen kommen aus `community.json` (`neuzugaenge`, `dauerkarten`). Die Sprechtexte und Untertitel erzeugt `gen_docs.py` neu.
4. **Zuerst nur Standbilder/Kontaktbogen zur Abnahme**, dann erst **ein** Video rendern. Weitere Varianten nur nach Auftrag.

## 6. Stand nach deiner Antwort (2026-11-08)
- **@Jeremy_MGD** ist **nicht gekauft** (kostenloser Bewerbungs-Gewinner).
- **Abstimmung**: Du erwartest Sieg von **A (Trikots)**, die echten Zahlen schickst du später.
- **Trainer und Kapitän**: schickst du später. Ein **neuer Kapitän** kommt noch dazu.
- **Bobby** liegt als Bild vor: `fc/bilder/bobby.png`.

## 7. Bobby und Ahmad (fertig als Bild)
- **Bobby** nach deinen Fotos: weiß mit dunkelgrauen Tigerflecken, weiße Blesse im Gesicht, olivgrüne Augen, weiße Pfoten, getigerter Schwanz, lila-goldenes Halstuch mit Glocke. Sehr fett.
- **@Ahmad** hält Bobby an der **Leine** und ist **kleiner als Bobby** (Absicht). Stempel **PROBEZEIT**. Bild: `fc/bilder/bobby_ahmad.png`.

## 8. Für später (nicht jetzt): Liga mit deinem Kollegen
Gemeinsame Liga mit dem Verein deines Kollegen, Spiele gegeneinander, Beef und Derby. Ich frage dich **heute Abend** danach.

## 8b. Neu (2026-11-08)
- **@Ben wird Trainer.** Er ersetzt den Platzhalter Manni, Einblendung `@Ben · TRAINER`. Wie er aussieht und was er mitbringt (Gehalt-Gag, Spruch), sag mir bei Gelegenheit, sonst denke ich mir etwas aus.
- **Kapitän:** wird **zuerst festgelegt**, **danach** machen wir das Video.
- **Neue Trikots (Variante A):** Die Trikots werden **nicht einfach gekauft**, sondern die Zuschauer entscheiden das **Design**. Max sagt sinngemäß: „Die Trikots gewinnen! Aber wie sehen sie aus? Schreibt eure Ideen in die Kommentare. Der Top-Kommentar wird das neue Trikot.“ Dazu eine Einblendung „TRIKOT-IDEEN“ mit Kommentar-Beispiel. Das Ergebnis (Top-Kommentar) zeige ich in der **nächsten Folge**; die 250 € werden dann vom Konto abgebucht.
- Bei **B (Flutlicht)** und **C (Stürmer)** bleibt es beim normalen Kauf, außer du willst dort auch Ideen abfragen.

## 8c. Echte Zahlen Tag 1 (2026-11-08) und was daraus folgt
- **63 neue Follower = 63 Fans, 83 Likes.** Eingetragen in `fc/community.json`.
- **Abstimmung:** **A (Trikots) gewinnt mit 32 Stimmen = 75 %.** Es wird also nur **Tag 2 Variante A** gebaut.
- **Kasse:** 250 € + 83 Likes × 1 € + 63 Follower × 5 € (315 €) + 63 Fans × 3 € Eintritt (189 €) = **837 €**. Die Trikots kosten 250 €, reicht.
- **Tribüne:** Mit 63 Fans ist sie nicht voll. Der Text „Ihr seid so viele, dass wir Hilfstribünen bauen mussten“ wäre falsch und wurde ersetzt durch: „Die Tribüne ist nicht mehr leer. In der ersten Reihe: Sabines Schwiegermutter.“ (Das wird später im Spiel zum Gag, wenn Sabine ihr zuwinkt.) Die Zuschauer-Anzahl im Bild passt sich an die echte Zahl an.
- **Stadion-Abstimmung am Ende:** „Hier passt ihr nicht mehr rein“ passt bei 63 Fans nicht, ersetzt durch „Ein Kartoffelacker ist keine Zukunft. Wir brauchen ein Stadion.“

## 8d. Dauerkarten und Ultras (2026-11-08)
**Dauerkarten-Besitzer (8):** `@Eugen.xclose`, `@Yannis`, `@Verox`, `@Alexander`, `@DerDari`, `@Malik`, `@Gulian`, `@Ben`. (Ben ist zusätzlich Trainer.) Gespeichert in `fc/community.json` mit Nummern 001 bis 008 in deiner Reihenfolge.
**Ultra-Leiter:** `@ToniJaeger`.

Szene „Dauerkarten-Fans“ (Tag 2, ca. 8 s): Acht Eintrittskarten fahren nacheinander ein (`@Name · Dauerkarte Nr. 00X`), die Namen stehen auch über den Fans in der vorderen Reihe. Max liest nicht alle acht vor, damit es nicht zäh wird. Vorschlag: „Unsere ersten acht Dauerkarten gehen an: Eugen x close, Yannis, Verox, Alexander, Der Dari, Malik, Gulian und Ben.“ (ElevenLabs: Eugen.xclose wird als „Eugen x close“ gesprochen, DerDari als „Der Dari“.)

Szene „Ultras“ (ca. 6 s): Hinter dem Tor eine eigene Gruppe mit Fahne **FCG ULTRAS** (schwarze Kapuzenpullis in Lila-Gold, Trommel, Megafon). Davor `@ToniJaeger · ULTRA-LEITER`. Vorschlag für die Zeile: „Und die Ultras bekommen einen Anführer: Toni Jaeger.“

## 9. Noch offen
1. Gehört das in **Tag 2** (Annahme) oder erst in eine spätere Folge? (Das Video kommt erst, wenn der Kapitän feststeht.)
2. **@Jeremy_MGD**: Ist er ein **kostenloser Bewerbungs-Gewinner** (Annahme) oder der **gekaufte Stürmer** aus Variante C (1.500 €)? Welche Nummer, wie sieht er aus?
3. Fellfarbe von **Bobby**: orange getigert (Annahme)? Soll Ahmad ein **Handy** oder **Futter** in der Hand haben?
4. **Trainer und Kapitän**: Bleiben Manni (Trainer) und Kalle (Kapitän), oder gibt es echte Gewinner? Bekommen sie auch ein **@**?
5. **Dauerkarten-Liste**: Wie viele Namen ungefähr? Soll die Nummerierung 001, 002, … bei deiner Reihenfolge bleiben?


## 10. Tag 3: Was die Zuschauer entscheiden (FESTGELEGT 2026-11-08)
Kasse nach den Trikots: **837 € − 250 € = 587 €** (plus alles, was bis Tag 3 an Likes und Followern dazukommt).

1. **Was kaufen wir? A/B/C mit Preisen:** A **Flutlicht 500 €** (reicht schon), B **Rasen** statt Kartoffelacker ca. **1.200 €**, C **Tribüne** mit Sitzbänken ca. **2.000 €**. B und C sind Sparziele, Max zeigt, wie viel noch fehlt. (Preise für B und C sind geschätzt.)
2. **Kapitän:** **einfacher Aufruf**, kein A/B/C. Bewerbung in den Kommentaren, die meisten Likes gewinnen. Wer es ist, kommt danach.
3. **Trikot-Design:** Enthüllung des Top-Kommentars aus Tag 2 (keine neue Abstimmung).

**Nicht in Tag 3:** Die Entscheidung über **Ahmads Probezeit** entfällt. Ahmad bleibt noch eine Weile auf Probe mit Bobby (Gag läuft weiter, ohne Abstimmung).

**Euro-Erinnerung** (1 Like = 1 €, 1 Follower = 5 €): in Tag 2 am Ende als eigene Karte (eingebaut), in Tag 3 und jeder weiteren Folge mindestens einmal, dazu dauerhaft im HUD oben rechts.
