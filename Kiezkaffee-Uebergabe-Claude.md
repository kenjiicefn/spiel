# Kiezkaffee | Übergabe an Claude

## Startauftrag zum Kopieren

> Übernimm die Kiezkaffee-Übergabe für Kilian. Lies zuerst die aktuellen Regeln und Issue #14 einschließlich aller Kommentare. Prüfe die Reservierungen und die sechs offenen PRs. Kläre vor Schreibzugriff einmal die Übernahme der betroffenen belegten Kategorien mit Kilian. Beginne dann mit dem Bestellterminal und der verformten NPC-Pose aus Bild 1 und 2. Stelle die Fehler im kombinierten Spiel nach. Bearbeite danach die übrige Bildliste und die offenen Punkte im eigenen Bereich. Belege die Korrekturen im laufenden Spiel. Halte den Admin-Vollausbau und normale Spielstände getrennt. Kein Merge und keine Freigabe ohne ausdrücklichen Auftrag.

## Wo weiterarbeiten

- [Repository und gemeinsame Basis](https://github.com/kenjiicefn/spiel/tree/cafe-weiterentwicklung) · `cafe-weiterentwicklung` bei `0b2ff18d`. Der voreingestellte Branch ist für andere Projekte.
- [Issue #14 mit aktuellen Kommentaren](https://github.com/kenjiicefn/spiel/issues/14) · [Bildliste](https://github.com/kenjiicefn/spiel/issues/14#issuecomment-7995791514) · [Entwicklungsplan](https://github.com/kenjiicefn/spiel/issues/14#issuecomment-7904219856)
- [Dashboard](https://kenjiicefn.github.io/spiel/) · [Gemeinsames Windows-Spiel 0.9.671, Lauf 1076](https://github.com/kenjiicefn/spiel/actions/runs/51348598932/artifacts/17668248197) · [Buildprotokoll](https://github.com/kenjiicefn/spiel/actions/runs/51348598932). Erfolgreich bei Übergabe. Bei abgelaufenem Artefakt über das Dashboard den aktuellen gemeinsamen Build wählen.
- [Blender-Übergabebranch](https://github.com/kenjiicefn/spiel/tree/uebergabe/blender-kiezkaffee) mit früherem Modellbestand. Neuere Änderungen in den jeweiligen Kategorie-Branches vergleichen. Lokale GLB-Zwischenexporte aus ausbau und laden wurden nicht eingecheckt.
- Die sieben Originalbilder sind im vorherigen Chat sichtbar und liegen hier als sechs schriftliche Befunde vor. Die verwendete Spielversion der Bilder ist unbekannt. Die Nummern folgen der Upload-Reihenfolge.

## Sechs offene PRs bei Übergabe

Alle sechs Branch-Spitzen waren auf GitHub mit den lokalen Commits identisch. 17 ältere lokale Branch-Spitzen waren bereits in der Historie der gemeinsamen Basis enthalten. Das sagt nichts über unveröffentlichte Arbeit auf anderen Rechnern aus. Die aktuelle Basis allein enthält die folgenden PRs noch nicht. Für die gemeinsame Sichtprüfung den kombinierten Build verwenden.

| PR | Branch | Commit | Schwerpunkt |
|---|---|---|---|
| [#282](https://github.com/kenjiicefn/spiel/pull/282) | `team/kern` | `8aedd4f5` | WC, Sitzen und Shader für Kopfbewegung |
| [#283](https://github.com/kenjiicefn/spiel/pull/283) | `team/ausbau` | `35e0cf30` | Galerielift, Sofa, Scanner und Regal |
| [#284](https://github.com/kenjiicefn/spiel/pull/284) | `team/spielsystem` | `0679356b` | Admin-Einrichtung und Nachfrage |
| [#285](https://github.com/kenjiicefn/spiel/pull/285) | `team/laden` | `0f0833c0` | Aufzug und Ausrichtung des Regals |
| [#286](https://github.com/kenjiicefn/spiel/pull/286) | `team/interface` | `e5b08d6c` | Nachfragevorschau im Viertel |
| [#287](https://github.com/kenjiicefn/spiel/pull/287) | `team/npc` | `ddaa2b21` | Terrassenwege, Rückwege und Figuren |

Die Kopfbewegung in #287 nutzt den Shader aus #282. Beim Regal gehören die Scannerlogik in #283 und die Darstellung in #285 zusammen. Vor Änderungen den aktuellen GitHub-Stand erneut feststellen. Andere Accounts oder ältere PRs nicht überschreiben.

## Verbindliche Wünsche von Kilian

1. Vor Arbeitsbeginn AGENTS.md, kiez-cafe/TEAM.md sowie Issue #14 samt Kommentaren lesen. Vor Abschluss die Liste erneut prüfen.
2. Aktive Kategorien und Reservierungen zuerst prüfen. Nur eigene reservierte Kategorien bearbeiten. Fremde Reservierungen nicht übernehmen. Ein Wechsel zu Claude gibt keine Kategorie automatisch frei.
3. Passende Aufgaben und Ideen aus #14 selbstständig mitbearbeiten, einschließlich Ideen von Lukas. Neue blockierte Ideen direkt in #14 dokumentieren.
4. Erst nach erfolgreichem Merge nachweislich erledigte Schritte mit PR, Testergebnis und nächstem offenen Punkt abhaken.
5. Bei jedem Update die 3D-Qualität steigern. Alle sichtbaren Modelle und Details in Blender bearbeiten, Quelle oder reproduzierbares Skript und Importanleitung mitliefern. Realistische Materialien, Licht, Animationen und funktionale Interaktionen. Keine Platzhalter.
6. Im Admin-Modus sämtliche neuen Funktionen maximal freischalten und vollständig ausbauen. Durchgänge freihalten. Im normalen Spiel bleiben Fortschritt, Motivation und sinnvolle Freischaltungen erhalten.
7. Spielstände, Singleplayer, Multiplayer und fremde Funktionen erhalten. Perspektive beibehalten, andere Figuren im Koop aus der Nähe prüfen.
8. Regelmäßig eigene Änderungen committen und auf den eigenen Branch pushen. PR gegen cafe-weiterentwicklung, Checks kontrollieren, erst nach Freigabe zusammenführen.
9. Gemeinsamen Windows-Build aller Team-Branches prüfen und Eintrag im Live-Dashboard bestätigen. Einzelbuild und gemeinsamen Download auseinanderhalten.
10. Zum Abschluss kurz Änderungen, offene Aufgaben, GitHub-Status und den aktuellen gemeinsamen Windows-Download nennen. Ressourcen sparsam einsetzen.
11. Kategorien bis zur ausdrücklichen Fertigmeldung reserviert lassen. Keine Branches ungefragt löschen.

## Übergabe an Claude · Sichtprüfung der sieben Nutzerbilder

Sechs unterschiedliche Ansichten, Bild 6 wiederholt Bild 4. Die Bilder zeigen Symptome. Build und Ursachen sind noch zu ermitteln. Bitte zuerst im kombinierten Admin-Café nachstellen, dann mit einem normalen Spielstand und im Koop vergleichen.

- [ ] **Bild 1 · NPC am Bestellterminal** — Oberkörper und Schulter sind stark verformt, die Hand greift ins Leere und ein dunkler Streifen durchquert die Taille. Seitenansicht filmen. Handziel, Gelenkgrenzen, Abstand zum Gerät und Überschneidungen prüfen. Beim Antippen muss ein Finger das Display erreichen, danach soll der Arm entspannt zurückkehren.
- [ ] **Bild 2 · Touch-Terminal** — Die Stütze verdeckt den unteren Bedienbereich. Standfuß hinter das Display setzen und Kartenleser sowie Belegdrucker frei zugänglich halten. Alle vier Kategorien und die untere Aktion aus Spielerhöhe testen. Den linken Rand des E-Hinweises im vollständigen Fenster und bei schmaler Auflösung prüfen.
- [ ] **Bild 3 · Monitore von der Seite** — Mehrere eng gestaffelte Gehäuse, Halter und ein loses Kabel sind sichtbar. Prüfen, ob alte und neue Modelle gleichzeitig geladen werden. Pro vorgesehener Blickrichtung genau ein Display, gleich große Kunden- und Kassiereransicht auf gleicher Höhe, Kabel sauber zum Sockel führen.
- [ ] **Bilder 4 und 6 · Büro** — Tisch, Sessel, Laptop und Leuchte von vorne und seitlich prüfen. Der Sessel verdeckt den Arbeitsplatz aus dieser Perspektive. Bodenkontakt, Sitzhöhe, Beinfreiheit, Laptop-Zugriff, Hinsetzen und Aufstehen testen. Ein Schweben ist anhand des Bildes allein nicht belegt.
- [ ] **Bild 5 · Kasse 01** — Auf Kundenseite ist eine Gehäuserückwand sichtbar. Prüfen, ob dort die Bestellanzeige fehlt oder falsch ausgerichtet ist. Kundenansicht mit Positionen, Summe und Bezahlstatus herstellen. Beide Geräte auf dem Tresen auf Funktion und mögliche Doppelung prüfen.
- [ ] **Bild 7 · Obsthof** — Der große Kassenbildschirm verdeckt die Bedienperson bis auf den Kopf. Monitor seitlich versetzen oder absenken. Blickkontakt, Kartenleser, Warenablage und Bezahlvorgang prüfen. Den Hinweis „Terminal“ am Obsthof auf den tatsächlichen Interaktionspartner abstimmen.

Zu jedem Punkt Vorher/Nachher aus derselben Perspektive, Buildnummer und Testresultat dokumentieren. Sichtbare Modellkorrekturen in Blender ausführen. Die fünf offenen Hauptaufgaben bleiben bestehen. PRs #282 bis #287 sind offen, die Reservierungen bleiben erhalten.

## Technischer Einstieg

Alle Pfade beziehen sich auf kiez-cafe/projekt. Die folgenden Stellen sind Ansatzpunkte für die Fehlersuche.

- **NPC und Terminal** — npc/person.gd, npc/guests.gd, tailor.gdshader, spielsystem/lounge.gd. Zielpunkt am sichtbaren Display messen. Lokale und globale Koordinaten, Skalierung der Figur und Armreichweite vergleichen. Erst danach Rig oder Shader ändern. In Front- und Seitenansicht testen.
- **Geräte, Möbel und Interaktion** — ausbau/bauen.gd, laden/city.gd, main.gd, interface/screens.gd. Geladene Szenen und alte Ersatzmodelle vergleichen. Auch Galerie, Speiseaufzug, freie Treppe mit Sofaecke, WC-Tür, Sitzen, Spülen und Aufstehen erneut prüfen.
- **Obsthof** — stadt/strassenraum.gd, stadt/strasse.gd und main.gd durchsuchen. Für stadt gab es bei Übergabe keinen aktiven team-Branch. Vor Änderungen die aktuelle Lage erneut prüfen und reservieren.
- **Admin** — interface/screens.gd ruft nach Eingabe des Testcodes die Funktion Service.admin in spielsystem/service.gd auf. Testcafé ohne Speichern, Stufe 100, alle Maschinen, Personal, volle Akademie, 900 Einheiten je getesteter Lagersorte. Der Vollausbautest belegt die geprüften Werte. Jede neue Funktion auch manuell bedienen.
- **Nachfrage und Wege** — spielsystem/viertel.gd, interface/kiez.gd und npc/wege.gd. Die bisherige Vorschau zeigt eine relative Änderung bei aktueller Last. Prüfen, wie sich die tatsächliche Gästezahl über eine volle Schicht entwickelt.

### Reproduzierbare Kontrolle

Bisherige Umgebung mit Godot 4.7.2 und Blender 4.3.2. Unter Linux in einer separaten Testkopie mit den relevanten Branch-Ständen ausführen. Für jedes Spielprofil ein frisches Datenverzeichnis nutzen.

```bash
cd kiez-cafe/projekt
XDG_DATA_HOME="$(mktemp -d)" godot --headless -s ../tests/spielsystem/vollausbau.gd
XDG_DATA_HOME="$(mktemp -d)" godot --headless -s ../tests/spielsystem/nachfrage.gd
XDG_DATA_HOME="$(mktemp -d)" godot --headless -s ../tests/npc/terrasse.gd
XDG_DATA_HOME="$(mktemp -d)" godot --headless -s ../tests/npc/gangbild.gd
XDG_DATA_HOME="$(mktemp -d)" godot --headless -s ../tests/ausbau/umstellen.gd
cd ..
bash tests/kern/sechs.sh
```

Diese Tests liefen im bisherigen Arbeitsverlauf erfolgreich. Zusätzlich bestanden unter anderem Lieferweg, Umbau, Gehwege, Solo und Lieferlift. Der Gangbildtest prüft 26 Figuren bei 30, 60 und 120 FPS. Die sechs LAN-Teilnehmer konnten einsteigen und aussteigen. Die neuen Bildbefunde sind noch nicht behoben. Headless-Tests erfassen Verformungen und verdeckte Anzeigen nur eingeschränkt.

## Fünf offene Hauptpunkte aus #14

- [ ] **ausbau / laden / kern · Alle Möbel frei umstellen** – Aktuell lassen sich von den festen Tischgruppen nur vier verschieben. Im Café, auf der Terrasse, in der Galerie, im Lager und im Regallager soll jedes Möbelstück einzeln mit dem Scanner aufgenommen, gedreht, versetzt und wieder abgestellt werden können. Auch fest eingebaute Regale, Theken, Geräte und Stationen einbeziehen. Inhalte und Funktionen mitnehmen, Laufwege und Interaktionspunkte anpassen und die Einrichtung beim Speichern, Laden und im Koop erhalten.

- [ ] **stadt / spielsystem · Attraktivität und Nachfrage** – Sitzkomfort, Deko, Sauberkeit, Erreichbarkeit, Bewertungen und Werbung beeinflussen die Ankunftsrate. Vor dem Kauf Wirkung und Unterhalt zeigen. Nachfrage durch Öffnungszeit, freie Plätze, Warteschlange und Bedienkapazität begrenzen. Mehr Laufkundschaft soll auch den Ausbau von Kassen und Personal sinnvoll machen.

- [ ] **npc / kern · Natürliche Anreise und Rückwege** – Gäste kommen zu Fuß aus Seitenstraßen, von Parkplätzen, aus anderen Läden oder vom Bus. Keine sichtbaren Spawns oder Teleports vor dem Café. Durchgehend bis zum Eingang, zur Schlange, zur Kasse und zum Sitzplatz laufen. Nach dem Besuch zurück zur Straße, zum Auto oder zur Haltestelle. Bei vollem Café draußen warten oder weitergehen.

- [ ] **kern / npc / laden · Fenster und Wände sperren** – Für Spieler, Gäste und Personal dieselben begehbaren Flächen verwenden. Jede Pfadabkürzung mit Körperradius prüfen. Glas, Wände und geschlossene Türen bleiben gesperrt. Durchgänge nach Möbelumbau neu berechnen. Bei Blockade warten oder neuen Weg suchen. Testfälle an beiden Fensterecken, im Lieferweg und bei Gegenverkehr im Koop.

- [ ] **npc · Menschliche 3D-Animationen** – Ganggeschwindigkeit und Schrittlänge koppeln, Füße beim Auftreten verankern, Gewicht verlagern, Knie beugen, Arme gegengleich schwingen. Vor Kurven abbremsen, Kopf vor dem Körper drehen, sanft anhalten. Eigene Übergänge für Busstufe, Einsteigen, Tragen, Sitzen und Aufstehen. In Godot mit Skelett, AnimationTree und Fuß-IK erproben. Blender ist optional. Bei 30, 60 und 120 FPS aus der Nähe und im Koop auf Rutschen, Sprünge und Durchdringungen prüfen.

## Anhang für die Offline-Übergabe

Die folgenden Originaltexte sind Momentaufnahmen. Bei Änderungen gelten die aktuellen Fassungen auf GitHub. Die Bildliste oben ergänzt den Issue-Haupttext.



## Original AGENTS.md


# Zusammenarbeit an Kiezkaffee

Diese Regeln betreffen nur Kiezkaffee. Gemeinsamer Stand ist der Branch `cafe-weiterentwicklung`. Vor Arbeiten an diesem Spiel die aktuelle Fassung von `kiez-cafe/TEAM.md` lesen. Es gibt keine festen Personenrollen.

- Die Person bestimmt für jede Aufgabe eine Kategorie. Wenn sie fehlt oder nicht eindeutig ist, einmal nach der Kategorie fragen. Sie gilt für die laufende Aufgabe bis zum Wechsel.
- Vor Änderungen aus dem gemeinsamen Stand mit `bash kiez-cafe/team/start.sh KATEGORIE` reservieren. Wenn der Chat die Reservierung für diese Aufgabe bereits selbst angelegt hat, auf dem eigenen Branch fortsetzen. Einen belegten Branch nie ungefragt übernehmen. Bei Konflikten stoppen und die belegte Kategorie nennen.
- Lesen ist in allen Bereichen erlaubt. Nur in `kiez-cafe/projekt/KATEGORIE/` und `kiez-cafe/tests/KATEGORIE/` schreiben. Für gemeinsame Dateien gilt die Sonderregel für kern in TEAM.md. Keine Fremdänderungen zurücksetzen, keine fremden Dateien verschieben, keine erzeugten Builds einchecken.
- Bei nötigen Änderungen in einem anderen Bereich eine konkrete Übergabe formulieren. Nicht still in einen anderen Bereich wechseln. Schnittstellen kompatibel halten.
- Vor dem Push nur eigene Änderungen stagen, `bash kiez-cafe/team/check.sh` ausführen und einen passenden kurzen Test starten. Bei Upload-Auftrag nur den eigenen Branch pushen und einen Pull Request gegen `cafe-weiterentwicklung` öffnen. Keine direkten Pushes auf den gemeinsamen Branch. Zusammenführen und Löschen des eigenen Branches nur bei entsprechendem Auftrag.

## Original kiez-cafe/TEAM.md


# Zusammen an Kiezkaffee arbeiten

Beide Chats öffnen **kenjiicefn/spiel** auf **cafe-weiterentwicklung**. Der voreingestellte GitHub-Branch enthält andere Projekte. Pro Aufgabe wählt ihr frei eine der folgenden Kategorien. Eine Kategorie ist jeweils für einen Chat reserviert.

| Kategorie | Hier gehört die Änderung hin |
|---|---|
| `laden` | Innenraum, Licht, Theke, Kasse als 3D-Objekt, Waschraum, Lager, Abholmonitore |
| `stadt` | Außenwelt, Straßen, Autos, Supermärkte, Brunnen, Stadtteile |
| `interface` | Startmenü, HUD, Cafébüro, Wegweiser, Probeschicht |
| `produkte` | Produktnamen und Grundpreise in karte.gd, Speisen, Geräte und Getränke als 3D-Modelle |
| `ausbau` | Freischaltungen, Punkte, Bauwerkzeuge, Galerie, Erweiterung, Wohnstudio |
| `npc` | Menschen, Laufwege, Gäste, Personal und deren Animationen |
| `spielsystem` | Wirtschaft, Rezepte und Vorrat, Bestellungen, Terminalverhalten, Personalregeln |
| `kern` | Startszene, main.gd, Netzwerk, Speichern, gemeinsame Technik, Build, Teamregeln |

## So startet ihr

Kopiert in jeden Chat z. B. „Ich übernehme heute die Kategorie **stadt**. Lies AGENTS.md und kiez-cafe/TEAM.md. Reserviere den Bereich. Ergänze einen Park. Lade die Änderung als Pull Request hoch.“ Der andere Chat kann gleichzeitig z. B. **interface** übernehmen. Kein Austausch von Konten oder Zugangsdaten nötig. Beide brauchen Schreibzugriff auf dasselbe Repo für Reservierungen.

1. Im Repository auf dem aktuellen gemeinsamen Stand starten. `git ls-remote --heads origin 'team/*'` zeigt belegte Kategorien. `bash kiez-cafe/team/start.sh stadt` erstellt den Branch **team/stadt** ausschließlich, wenn er noch frei ist. Ein lokaler alter Branch muss zuerst geprüft werden. Einen eigenen bereits zusammengeführten lokalen Branch kann man auf dem gemeinsamen Stand mit `git branch -d team/stadt` entfernen.
2. Nur im gewählten Unterordner von `kiez-cafe/projekt/` arbeiten. Eigene Tests stehen im gleichnamigen Unterordner von `kiez-cafe/tests/`. Gemeinsame Dateien direkt im Projekt, gemeinsame Assets, alte Tests und die Teamtechnik sind **kern**. Auch kern darf keine anderen Kategorien bearbeiten.
3. Eigene Dateien gezielt mit `git add` vormerken. `bash kiez-cafe/team/check.sh` prüft die Änderungen einschließlich vorgemerkter neuer Dateien gegen die Basis. Anschließend committen, den eigenen Branch pushen und auf GitHub einen Pull Request mit Ziel **cafe-weiterentwicklung** öffnen.
4. GitHub prüft den Bereich und testet den kombinierten Stand. Vor dem Zusammenführen den grünen Check abwarten. Bei neuen Änderungen am gemeinsamen Branch die Basis aktualisieren und erneut prüfen. Nach dem Merge **Delete branch** für den eigenen Branch anklicken. Erst das gibt die Kategorie frei. Bei Abbruch zuerst klären, welche Arbeit gesichert werden soll.
5. Für einen Bereichswechsel einen neuen Branch vom aktualisierten gemeinsamen Stand anlegen. Bei großen Aufgaben zuerst die gemeinsam benötigte Schnittstelle unter **kern** abstimmen und getrennt integrieren.

Die Kategorie wird aus dem Branchnamen gelesen. Das ist eine Teamabsprache mit automatischer Kontrolle im Pull Request. GitHub-Schreibrechte gelten weiterhin für das ganze Repo. Für verbindliche Prüfungen kann der Repo-Admin unter Settings → Rules → Rulesets für `cafe-weiterentwicklung` Pull Requests und den Statuscheck `windows` verpflichtend machen.

## Windows herunterladen

Für den gemeinsamen Teststand im aktuellen [Windows-Lauf](https://github.com/kenjiicefn/spiel/actions/workflows/kiezkaffee.yml) das Artefakt **Kiezkaffee-GEMEINSAM-Windows-…** wählen, komplett entpacken und die EXE starten. Der Download ist auch in der Zusammenfassung des Laufs verlinkt. In `Teamstand.txt` stehen die verwendeten Commits aller Team-Branches. Der gemeinsame Teststand enthält auch noch ungeprüfte Änderungen vor dem Merge.

Der Job kombiniert `cafe-weiterentwicklung` und alle vorhandenen `team/*`-Branches in einer temporären Kopie. Kein Branch wird dabei verändert. Bei Konflikten, falscher Zuständigkeit oder fehlgeschlagenen Tests gibt es keinen neuen gemeinsamen Download. Der letzte erfolgreiche Stand bleibt 30 Tage verfügbar.

Der Workflow läuft bei Pushes auf den gemeinsamen Branch, bei Pushes auf Team-Branches mit dieser Workflow-Version und bei neuen oder aktualisierten Pull Requests gegen den gemeinsamen Branch. Ältere Team-Branches nach der Integration aktualisieren. Die bisherigen Einzelstände bleiben separat verfügbar.

[GitHub Actions](https://github.com/kenjiicefn/spiel/actions?query=workflow%3A%22Kiezkaffee+Windows%22) → erfolgreicher Lauf → **Artifacts** → **Kiezkaffee-Windows-…**. Entpacken und die EXE öffnen. Pull Requests liefern einen Teststand, Pushes nach dem Merge die gemeinsame Version. Der Commit steht in Commit.txt. Artefakte bleiben 30 Tage verfügbar. Zum Download bei GitHub anmelden. Bei unveränderter Versionsnummer die neue ZIP separat entpacken.

Lokal mit Bash, Python 3, ZIP, Godot 4.7.2 und passenden Windows-Exportvorlagen genügt `bash kiez-cafe/team/windows.sh`. Das Ergebnis liegt unter `kiez-cafe/build/Kiezkaffee-Windows.zip`.

## Blender und Entwicklungsplan

Für alle Kategorien gilt der [Entwicklungsplan 0.10 bis 1.0 in Issue #14](https://github.com/kenjiicefn/spiel/issues/14#issuecomment-7904219856). Vor der Arbeit auch die neuesten Übergaben und offenen Teilaufgaben lesen. Nach erfolgreichem Merge nur nachweislich erledigte Schritte mit PR und Testergebnis abhaken und den nächsten offenen Schritt nennen.

- Jedes neue oder überarbeitete sichtbare 3D-Objekt im selben Update in Blender ausarbeiten. Das gilt auch für kleine Teile, Waren, Hände, Fahrzeuge und Hintergrundobjekte. Die Blender-Quelle oder ein reproduzierbares Skript samt Importanleitung unter `kiez-cafe/tests/<Kategorie>/` mitliefern.
- Maßstab, Kanten, Materialien, UVs, Beschriftungen, Gelenke, Griffe, Kontaktflächen und passende Kollisionen prüfen. Wiederholte Objekte als Instanzen mit geeigneten Detailstufen verwenden.
- Im Spiel aus der Nähe und der Entfernung, bei Tag und am Abend sowie bei Benutzung kontrollieren. Bestehende Spielstände, Einzelspieler und Koop prüfen. Im Admin-Modus alle neuen Ausbaustufen vollständig aktivieren.

## Original Issue #14

# Kiezkaffee · Gemeinsame Aufgaben
Vor jeder Aufgabe AGENTS.md und kiez-cafe/TEAM.md auf cafe-weiterentwicklung lesen. Aktuelle Reservierungen prüfen. Zu Arbeitsbeginn und vor Abschluss diese Liste inklusive Kommentaren lesen. Passende offene Aufgaben für die eigenen reservierten Kategorien direkt mitbearbeiten, unabhängig davon, wer die Idee eingetragen hat. Teilfortschritte und Blocker festhalten. Nur die vom Nutzer gewählte Kategorie bearbeiten. Diese Liste reserviert keine Bereiche. Bei Übernahme Kommentar mit Kategorie, Name und PR hinterlassen. Nach erfolgreichem Merge abhaken. Neue Ideen unten ergänzen.

## Dauerregel für jedes Update
Bei neuen oder geänderten sichtbaren Spielobjekten die 3D-Qualität direkt mitbearbeiten. Auf realistische Proportionen, abgerundete Kanten, Materialien, Bedienelemente, Licht und nachvollziehbare Animationen achten. Nahansicht und normale Spielentfernung prüfen, Bedienbarkeit und Performance erhalten.

## Küche und Milchbar
- [x] **produkte** · #16 integriert. 3D-Details an Kaffeemaschinen, Milchpackungen und Tassen, durchgehender Kaffeefluss und Crema. Bezug und Bedienplätze in Godot getestet.
- [x] **produkte** · #12 integriert. Modelle für Vollmilch, Hafer, Mandel, Cortado, Haferlatte und Mandelmokka sowie Doppel-Dampflanze. Noch keine verkaufbaren Rezepte.
- [x] **laden** · #13 integriert. Küchenpass, Fliesen und Abzug im hinteren Nebenraum. Zusammen mit #12 in Godot geprüft. Milchbar im ausgebauten Nebenraum sichtbar, alle sechs Bedienpositionen begehbar.
- [x] **ausbau** · #17 und #18 integriert. Hinterküche ab Level 14 für 950 € mit Nebenraum. Sechs Maschinen, Stellplan und Milchbar ziehen um. Alte Stellplätze, Zugang, laufender Auftrag und Spielstand getestet.
- [x] **laden / kern / spielsystem** · Restlichen Umzug der fest verbauten Küchengeräte und ihrer Interaktionspunkte abstimmen. Bis zum Kauf bleibt die Küche vorne. Beim Ausbau ziehen Geräte und Arbeitsstationen nach hinten. Vorne verschwinden Küchenmöbel, Geräte, Kollisionen und Interaktionspunkte vollständig. Keine doppelten Stationen. Verkaufstheke und Kasse bleiben vorne. Besitz, Vorräte und laufende Aufträge erhalten, auch nach erneutem Laden. Zugang und Maschinenplätze auch bei bestehenden Spielständen erhalten. Schnittstelle für laden und spielsystem vorher abstimmen.
- [x] **spielsystem** · Milchsorten getrennt einkaufen und verbrauchen, Cortado, Haferlatte und Mandelmokka bestellbar und verkaufbar machen. Fehlende Zutaten anzeigen. Alte Bestände als Vollmilch übernehmen. Gemeinsam mit produkte IDs ab 20 und Preise abstimmen, mit kern Speichern und LAN prüfen.
- [x] **interface** · Milchauswahl am Gerät, Zutaten im Einkauf und Sorten auf Kassenbon und Terminal anzeigen. Erst nach Abstimmung mit spielsystem.
- [x] **ausbau** · #18 integriert. F für beide Türseiten und E für den Etagenwechsel lokal getestet. Keller-WC in ausbau/bad.gd nach Kauf offen starten lassen. Tür beidseitig öffnen und schließen, getrennt vom Kellerwechsel. Niemanden einschließen. Eingabe und Sperre bei geschlossener Tür umgesetzt.
- [x] **kern / ausbau** · Türzustand in einer echten LAN-Sitzung mit zwei Clients prüfen. Die vier vorhandenen WC-Türen im Gastraum bleiben unverändert.
- [x] **kern** · Gemeinsamen Status als status.json bei Branch-Erstellung, Löschung und Windows-Läufen automatisch veröffentlichen. Standardbranch und Berechtigungen prüfen. Nur öffentliche Daten, keine Tokens. Letzten erfolgreichen gemeinsamen Download während eines Builds behalten.
- [x] **kern** · Automatische Zusammenführung freigegebener Team-PRs nach erfolgreichen Checks und anschließend gemeinsamer Windows-Build. Konflikte und fehlgeschlagene Checks sichtbar lassen. Mit Lukas abstimmen.






## Personal und Sauberkeit
- [x] **ausbau** · #21 Admin-Testcafé mit Hinterküche, aktivem Personal, Premiumpreisen und maximalem Möbelbestand.
- [x] **spielsystem** · Neue Reinigungskraft zusätzlich zu Lea einstellen. Tische abräumen und Boden reinigen, Aufgaben untereinander aufteilen, Lohn und Pausen berücksichtigen. Keine Doppelabrechnung.
- [x] **spielsystem** · Bewerber mit 1–5 Sternen und individuellen Stärken für Service, Küche, Einkauf und Reinigung. Mehr Sterne bringen mehr Tempo und Zuverlässigkeit bei höheren Löhnen. Admin-Start mit besten Kräften.
- [x] **npc** · Reinigungskraft als eigene Figur mit Laufwegen zu benutzten Tischen und Schmutzstellen sowie 3D-Animationen für Abräumen, Fegen und Saugen.
- [x] **interface** · Personal-App mit Sternen, Stärken, Lohn und Status. Sauberkeit und Reinigung in der Einführung erklären.
- [x] **ausbau** · #22 Gäste hinterlassen Bodenschmutz. Besen, Staubsauger und automatischer Saugroboter als aufeinanderfolgende Upgrades, im Admin-Start maximal.

## Cafébetrieb · integriert in 8b42f07
- [x] #25 #29 #31 · Versteckte Schiebetür hinten links zur gekauften Küche, Kellertreppe zum Team-WC, Badtür, Möbelscanner und weniger Schmutz.
- [x] #26 #27 #28 #30 · Jule, Personal-App, stiller Sprung und Automatik, flache Terminalanzeige, Tippen, Essen und Trinken.
- [x] **npc** · Separate Saugbewegung ergänzen. Jule wischt bereits und räumt ab.
- [x] **kern** · Größe der LAN-Pakete prüfen. Beide Türen waren lokal mit Host und zwei ENet-Clients synchron, Godot warnt vor Überschreitung der MTU.
- [x] #32 #33 · 6378c01 · Hinterküche direkt hinter der linken Schiebetür. Umweg entfernt, alte Maschinenplätze übernommen, Durchgang frei. Sieben Spieltests und LAN mit zwei Clients bestanden.

## Ideen aus dem Spieltest · umgesetzt in #96 bis #100

- [x] **npc · Schürzen der Mitarbeitenden** – Die Schürzen wirken wie lose Blöcke vor dem Körper. Sie sollen der Körperform folgen, mit sichtbaren Trägern und Bändern befestigt sein und bei Bewegungen am Körper bleiben.
- [x] **npc / kern · Gesichter** – In der Nahansicht verläuft bei manchen Figuren der Schnurrbart durch den Mund. Bart, Lippen und Mimik bei verschiedenen Gesichtern und beim Sprechen prüfen, damit sie sich nicht überschneiden.
- [x] **kern / ausbau · Treppe hinunterspringen** – Vom oberen Treppenlauf über das Geländer nach unten springen können, ohne an einer unsichtbaren Kante hängen zu bleiben. Die Landung auf den unteren Stufen soll flüssig sein.
- [x] **ausbau / interface · Regale und Möbel platzieren** – Das Platzieren am Beispiel von Regalen von Grund auf prüfen. Beim Ausrichten und Verschieben soll die Vorschau genau zeigen, wo das Möbelstück nach dem Absetzen steht und warum ein Platz gegebenenfalls blockiert ist. Die Verbesserungen auf das gesamte Platzierungssystem übertragen.

## Neue Ideen · Spielstart, Einkauf und Baumodus

- [x] **interface / ausbau · Einführung beim Spielstart** – Beim ersten Betreten des Cafés führt ein kurzes Tutorial durch die ersten Schritte. Dabei lernen Spieler direkt am ersten Regal, wie sie Möbel aufstellen und drehen.
- [x] **ausbau / laden · Mit ein bis zwei Regalen starten** – Im neuen Café stehen anfangs nur ein oder zwei Startregale zur Verfügung. Alle weiteren Regale einzeln erwerben und selbst aufstellen. So entscheiden die Spieler, wie viele Regale sie brauchen und wo diese stehen.
- [x] **stadt / spielsystem · Selbst abholen oder liefern lassen** – In der Stadt gibt es einzelne Fachgeschäfte, in denen Spieler Waren vor Ort kaufen und direkt mitnehmen können. Wer lieber bestellt, zahlt eine Liefergebühr. Bei Selbstabholung entfällt sie.
- [x] **stadt / ausbau / spielsystem · Möbelladen** – Stühle, Regale, Deko und weitere Einrichtung im Laden aussuchen, kaufen und ins Café mitnehmen. Bequeme Sitzplätze und eine ansprechende Einrichtung sollen die Zufriedenheit der Gäste verbessern.
- [x] **ausbau / interface · Grüne Möbelvorschau im Baumodus** – Als Ergänzung zur bisherigen Platzierung erscheint das ausgewählte Möbelstück vor dem Aufstellen als grünes, halbtransparentes Modell in Originalgröße. Die Vorschau folgt der anvisierten Stelle. Mit **R** lässt sich das Möbelstück vor dem Bestätigen drehen. Regale, Stühle und andere Möbel sollen genau dort und in der Ausrichtung stehen, die die Vorschau zeigt. Blockierte Stellen deutlich kennzeichnen.
- [x] **kern · Erneuter Sprung nach der Landung blockiert** – Auf einen Tisch springen, landen und erneut die Leertaste drücken. Der zweite Sprung bleibt manchmal aus. Sobald die Figur sicher steht, soll sie von Tischen, anderen Möbeln und allen begehbaren Flächen genauso direkt wieder abspringen können wie vom Boden. Auch mehrere Sprünge hintereinander im Stand und in Bewegung testen.
- [x] **npc / kern / spielsystem · Gäste ärgern sich über Spieler auf ihrem Tisch** – Steigt oder springt der Spieler auf einen Tisch, an dem gerade ein Gast sitzt, reagiert dieser sichtbar wütend. Er unterbricht zum Beispiel das Essen, schaut den Spieler verärgert an und beschwert sich. Der Vorfall senkt die allgemeine Gästezufriedenheit des Cafés. Bei einem leeren Tisch gibt es keinen Abzug.


- [ ] **ausbau / laden / kern · Alle Möbel frei umstellen** – Aktuell lassen sich von den festen Tischgruppen nur vier verschieben. Im Café, auf der Terrasse, in der Galerie, im Lager und im Regallager soll jedes Möbelstück einzeln mit dem Scanner aufgenommen, gedreht, versetzt und wieder abgestellt werden können. Auch fest eingebaute Regale, Theken, Geräte und Stationen einbeziehen. Inhalte und Funktionen mitnehmen, Laufwege und Interaktionspunkte anpassen und die Einrichtung beim Speichern, Laden und im Koop erhalten.

## Neue Ideen · Vom Stadtviertel ins Café

Ziel ist ein sichtbarer Weg von der Investition bis zum Besuch. Im Büro zeigt „Reichweite“, woher Gäste kommen, wie lange sie warten und welche Einnahmen jede Maßnahme gebracht hat. Die folgenden Stufen und Preise sind Vorschläge für den ersten Spieltest.

- [x] **stadt / ausbau · Parkplätze kaufen** – Ab Level 6 zwei markierte Stellplätze für 240 €, später Fahrradständer, Beleuchtung, Begrünung und weitere Plätze. Vor dem Kauf in 3D zeigen, wie sich die Straße verändert. Autos fahren an, blinken, parken und lassen Gäste aussteigen. Ein voller Parkplatz erzeugt keine weiteren Autogäste. Zugänge und Gehwege freihalten. (Integriert mit #132–#135.)
- [x] **interface / spielsystem · Werbung im Spiel** – Ab Level 8 im Cafébüro fiktive Social-Media-Beiträge mit Fotos tatsächlich freigeschalteter 3D-Produkte erstellen. Tagesbudget, Laufzeit, Zielgruppe und Vorschau. Kleine Kampagne für 30 €, Viertelaktion für 90 €. Nur Spielgeld, keine echten Posts. Zusätzliche Besucher, Bestellungen, Werbekosten und Nettoertrag im Tagesbericht ausweisen. Wiederholte Werbung hat abnehmende Wirkung. (Integriert mit #132–#135.)
- [ ] **stadt / spielsystem · Attraktivität und Nachfrage** – Sitzkomfort, Deko, Sauberkeit, Erreichbarkeit, Bewertungen und Werbung beeinflussen die Ankunftsrate. Vor dem Kauf Wirkung und Unterhalt zeigen. Nachfrage durch Öffnungszeit, freie Plätze, Warteschlange und Bedienkapazität begrenzen. Mehr Laufkundschaft soll auch den Ausbau von Kassen und Personal sinnvoll machen.
- [x] **stadt / npc · Bushaltestelle als Stadtprojekt** – Ab Level 18 für 1.200 € eine Haltestelle mit Schild, Fahrplan und Bank finanzieren. Später Dach, Licht und kürzere Taktzeiten. Modellierter Linienbus mit Rädern, Blinkern und Türen bremst am Bordstein, Fahrgäste steigen nacheinander aus. Ein Teil geht ins Café, andere laufen weiter. Bus fährt erst bei geschlossenen Türen und freier Fahrbahn ab. Leise Fahrzeuggeräusche nur draußen. (Integriert mit #132–#135.)
- [ ] **npc / kern · Natürliche Anreise und Rückwege** – Gäste kommen zu Fuß aus Seitenstraßen, von Parkplätzen, aus anderen Läden oder vom Bus. Keine sichtbaren Spawns oder Teleports vor dem Café. Durchgehend bis zum Eingang, zur Schlange, zur Kasse und zum Sitzplatz laufen. Nach dem Besuch zurück zur Straße, zum Auto oder zur Haltestelle. Bei vollem Café draußen warten oder weitergehen.
- [ ] **kern / npc / laden · Fenster und Wände sperren** – Für Spieler, Gäste und Personal dieselben begehbaren Flächen verwenden. Jede Pfadabkürzung mit Körperradius prüfen. Glas, Wände und geschlossene Türen bleiben gesperrt. Durchgänge nach Möbelumbau neu berechnen. Bei Blockade warten oder neuen Weg suchen. Testfälle an beiden Fensterecken, im Lieferweg und bei Gegenverkehr im Koop.
- [ ] **npc · Menschliche 3D-Animationen** – Ganggeschwindigkeit und Schrittlänge koppeln, Füße beim Auftreten verankern, Gewicht verlagern, Knie beugen, Arme gegengleich schwingen. Vor Kurven abbremsen, Kopf vor dem Körper drehen, sanft anhalten. Eigene Übergänge für Busstufe, Einsteigen, Tragen, Sitzen und Aufstehen. In Godot mit Skelett, AnimationTree und Fuß-IK erproben. Blender ist optional. Bei 30, 60 und 120 FPS aus der Nähe und im Koop auf Rutschen, Sprünge und Durchdringungen prüfen.

Für alle Punkte gelten abwärtskompatible Spielstände, vom Host gesteuerte Nachfrage, synchronisierte Ankünfte ohne doppelte Verkäufe und maximaler Admin-Ausbau. Im Admin-Café Busankunft, volle Parkplätze und Kampagnen gezielt demonstrierbar machen.


- [x] **interface · Café-PC neu gestalten** · #171 (Kilian). Alle Innenansichten inklusive Vorräte, Warenkorb, Schichtplan, Personalprofile, Rezepte, Ausbau, Kassen, Sicherheit, Finanzen und Stadtplan überarbeiten. Einheitliche Navigation mit sichtbarem aktivem Bereich und Zurückweg. Ruhige helle Arbeitsfläche, klare Typohierarchie, mehr Abstand, kompakte Aktionen, konsistente Icons und 3D-Vorschauen. Keine Wand aus gleich großen grünen Buttons. Bei Vorräten Bestand, freie und reservierte Plätze, Stückpreis und Gesamtpreis nebeneinander zeigen. Geldmangel und volle Lager verständlich erklären. Prototyp zuerst an Vorräten und Personal darstellen, dann alle Unterseiten umstellen. Mit alten Saves, Admin-Maximalbestand, Gastrechten, Tastatur und Maus in 1280×720 und 1920×1080 prüfen. Vorher-/Nachher-Bilder für jede Ansicht anhängen.

## Entwicklungsplan 0.10 bis 1.0 · Kilian
**Dauerregel für alle Kategorien und jeden einzelnen Punkt**  
Jedes neue oder überarbeitete sichtbare 3D-Objekt direkt im selben Update in Blender ausarbeiten. Das gilt auch für Kleinteile, Waren, Hände, Fahrzeuge, Geräte und Hintergrundobjekte. Maßstab, Kanten, Materialien, UVs, Beschriftungen, Gelenke, Griffe, Kontaktflächen und passende Kollisionen prüfen. Blender-Quelle oder reproduzierbares Blender-Skript mitliefern. Im Spiel aus der Nähe und aus der Entfernung, bei Tag und Nacht sowie bei Benutzung kontrollieren. Für wiederholte Objekte Instanzen und passende Detailstufen verwenden. Bei Menüs und Ton die Darstellung bzw. den Klang im tatsächlichen Spielablauf prüfen.

**Arbeitsweise für beide Chats**  
Vor Start vorhandene Funktionen und offene Ideen prüfen. Jeden Punkt als vollständigen Ablauf vom ersten Kontakt bis zur Folgeentscheidung ausbauen. Kosten, Freischaltung, Feedback, Fehlerfälle, Speicherstand, Rollen und Koop berücksichtigen. Keine Platzhalter als fertig verbuchen. Nach Merge nur geprüfte Teilziele mit PR und Test abhaken. Versionsnummern und Spielzeiten sind Ziele. Vorhandene separate Aufgaben bleiben gültig.

### 0.10 · Technik, Fehler und Animationen · kern, npc, interface
- [x] #208 · Die drei Fensterplätze auf der Terrasse haben einen seitlichen Zugang. Alle sechs Wege von der Kasse bzw. zum Ausgang geprüft, viertel92 grün.
- [x] #187 · Abgebrochene Schreibvorgänge, Sicherungen je Slot, Wiederherstellung samt Hinweis und bewusstes Löschen im aktuellen Format getestet.
- [x] #187 · F3 zeigt FPS sowie mittlere und längste Bildzeit über ein Messfenster von mindestens einer halben Sekunde. Im Menü pausiert die Messung. Sieben stationäre Marktfiguren benötigen keine laufende Schrittanimation mehr.
- [ ] Historische Spielstände aus mehreren Versionen und fehlerhafte Datenträger auf Windows separat prüfen.
- [x] #188 und #190 · Niedrig, Mittel, Hoch und Ultra, 3D-Auflösung, Kantenglättung, Schattenweite und FPS-Limit im Menü. Profilwechsel und gespeicherte Einstellungen getestet. [Menübild](https://github.com/kenjiicefn/spiel/blob/79acd3659/kiez-cafe/tests/interface/grafik.jpg)
- [x] #191 · Wegprüfung bei Tischposition, Drehung und verschachtelten Möbeländerungen. Die Prüfung verwendet einen gespeicherten Vergleichsstand. Tests für Umbau, Gehwege, Lieferweg und Gangbild.
- [ ] Entfernung und Raum-Sichtbarkeit, NPC-Last, Ladeanzeige, frei belegbare Eingaben und Controller. Auf dokumentiertem Windows-PC Café, Markt und Vollausbau mit 1 und 6 Spielern vergleichen. Ziel 60 FPS, auch langsame Einzelbilder auswerten.
- [ ] Fenster, Wände, Treppen, Türen, Stühle und umgestellte Möbel mit Spielern, Personal und Gästen in beide Richtungen prüfen. Anreise, Umwege, blockierte Ziele und Heimwege testen.
- [ ] Schrittlänge und Tempo, Blickrichtung, Finger und Griffpunkte, Sitzen, Aufstehen, Essen in Bissen und Gegenstandsübergabe. Keine gleitenden Füße oder schwebenden Produkte.

### 0.11 · Handel · stadt, produkte, spielsystem
- [x] #228 #229 #231 · [Spezialitäten in der Obstkarte](https://github.com/kenjiicefn/spiel/blob/cafe-weiterentwicklung/kiez-cafe/tests/interface/vorschau/spezialobst.jpg). 35 Gerichte mit je vier Optionen, Haltbarkeit, Verbrauch ältester Ware zuerst, Kühlbonus, heute fällige Menge und Verluste der letzten Nacht. Bruch und Verderb weiterer Waren bleiben offen.
- [x] #224 #225 · Beilagenlogik für 15 Spezialitäten an allen drei Kassen. 45 Verkäufe mit jeweils einer letzten Birne geprüft. Zwei lokale ENet-Instanzen haben die Änderung der Hauskarte mit und ohne Einkaufsrecht getestet.
- [x] #221 #222 #223 · [Obstkarte](https://github.com/kenjiicefn/spiel/blob/cafe-weiterentwicklung/kiez-cafe/tests/interface/vorschau/obstkarte.jpg) unter Einkauf → Vorräte für 20 Produkte. Bestand, Warnungen und Zuschlag an beiden Kassen. Bestehende Spielstände nutzen die bisherigen Beilagen.
- [x] #220 · [SB-Kasse im Depot](https://github.com/kenjiicefn/spiel/blob/cafe-weiterentwicklung/kiez-cafe/tests/stadt/vorschau/sbkasse.jpg) im ersten Stock rechts an der Rückwand. Blender-Terminal mit Kartenleser, Rabatt und Zahlungsbestätigung. Truhe und Kasse räumlich getrennt.
- [x] #219 · Probesitzen mit F an sieben Plätzen im Wohnwerk, E zum Aufstehen. Belegung und Zugriff von der Gangseite getestet. Sechs lokale ENet-Prozesse synchronisiert und gleichzeitig getrennt, ohne Sendefehler. Test auf getrennten PCs bleibt offen.
- [x] #215 #216 #217 · Stofffarben an 14 Möbelmustern, Farbauswahl im Wohnwerk, Warenkorb, Inventar und Tagesrabatt gemeinsam geprüft.
- [x] #189 · Depot, zwölf Blender-Schiebetüren im Mittelgang mit Temperaturanzeige, Rahmen und Griff. E öffnet, E nimmt die Ware. Schließautomatik und Fachwechsel geprüft. Unbegehbare Bereiche zwischen den oberen Verkaufsetagen gesperrt. [Spielbild](https://github.com/kenjiicefn/spiel/blob/6be425bd5/kiez-cafe/tests/stadt/vorschau/kuehlfach.jpg)
- [x] #192 · Sechs getrennte Schiebetürpaare im Depot, Host synchronisiert die Zustände und prüft Entfernung und Einkaufsrecht. 48 schräge Fachwahlen und gemeinsames Öffnen mit sechs lokalen Instanzen geprüft.
- [x] #192 · Erste Blender-Tiefkühltruhe im Obergeschoss mit beweglichem Glasdeckel, Beerenkauf und Bestandsprüfung. [Spielbild](https://github.com/kenjiicefn/spiel/blob/d31e52abd/kiez-cafe/tests/stadt/vorschau/tiefkuehlung.jpg)
- [ ] kern / stadt · Gleichzeitigen Ausstieg von sechs Instanzen untersuchen. Nach erfolgreicher Synchronisierung vier ENet-Sendefehler auf Kanal 0 am Host. Zeitversetzter Ausstieg blieb fehlerfrei. Zusätzlich auf getrennten PCs testen.
- [x] #193 · Zwei Waldbeerschalen mit einzeln modellierten Früchten und Detailstufen in Truhe, Regal und Korb. [Nahaufnahme](https://github.com/kenjiicefn/spiel/blob/4baac2b9f/kiez-cafe/tests/stadt/vorschau/beeren.jpg)
- [x] #194 · Äpfel, Birnen und Orangen in den Obstkisten aus Blender. [Spielbild](https://github.com/kenjiicefn/spiel/blob/05b1e41c7/kiez-cafe/tests/stadt/vorschau/obst.jpg)
- [x] #209 #210 #211 #212 · Äpfel, Orangen und Birnen einzeln direkt an sechs Kisten kaufen. Vorhandene Blender-Früchte im Korb und im [PC unter Einkauf → Vorräte → Obst](https://github.com/kenjiicefn/spiel/blob/aa70cf88/kiez-cafe/tests/interface/vorschau/obst.jpg). Neue Blender-Preisschilder, Teller und Fruchtstücke. Eine Frucht pro passendem Hauptgericht, +3 € bei erfolgreichem Verkauf. Sechs Kombinationen, voller Bestand, abgelehnte Bestellung, zwei Bissen und Abräumen geprüft.
- [ ] Fruchtsorten im Rezepteditor frei zuordnen, Bestandswarnungen, Bruch und Verderb ergänzen. Sonderkassen und Galerie separat anbinden.
- [x] #213 · Zweite Blender-Truhe im Obergeschoss mit eigener Schiebetür, Thermoglas an beiden Truhen und 16 Portionen Backteig für 11 €. Beide Deckel, Rückweg und Lagergrenze getestet. [Blender-Waren](https://github.com/kenjiicefn/spiel/blob/83e64ea4/kiez-cafe/tests/stadt/vorschau/einkauf.png)
- [x] #213 · Alle zwölf Korbplätze sichtbar. Zweite Lage richtet sich nach der Höhe der ersten. Gemischter Einkauf, Möbelpakete und Leeren geprüft.
- [ ] Weiteres Tiefkühlsortiment und Kühlkette mit eigener Lagerung ergänzen.
- [ ] Supermarkt mit beweglichen Kühl- und Tiefkühltüren, Obst, Gemüse, Getränken, Bäckerei, Marken, Großpackungen, Angeboten, Einkaufswagen, Selbstbedienung, Kundschaft und Nachfüllpersonal.
- [ ] Bauhof mit Werkzeug, Farben, Tapeten, Fliesen, Böden, Licht, Türen, Fenstern, Sanitär, Küche, Garten, Baustoffen und Transporterverleih.
- [ ] Möbelhaus mit Stilzimmern, Luxusserie, Farbauswahl und Probesitzen. Vom ausgestellten Modell bis zur Abholung, Lieferung und Platzierung dieselbe Variante behalten. Bei vollem Lager und paralleler Zahlung keine Doppelbuchung.

### 0.12 · Grafik, Atmosphäre und Klang · laden, produkte, npc, stadt, kern
- [x] #230 · [Marktbrunnen aus Blender](https://github.com/kenjiicefn/spiel/blob/cafe-weiterentwicklung/kiez-cafe/tests/stadt/vorschau/marktbrunnen.jpg). 14 separat bewegte Wassertropfen durch GPU-Animation in einem MultiMesh ersetzt. Das Depot zeigt aktuelle Rezeptzahl und Haltbarkeit beim Obstkauf.
- [x] #226 #227 · [Servierbrett aus Blender](https://github.com/kenjiicefn/spiel/blob/cafe-weiterentwicklung/kiez-cafe/tests/ausbau/servierbrett.jpg) mit Obstteller für beide Galeriekassen. Armreichweite begrenzt, Hand löst sich beim Abstellen. Preis und Fruchtsorte bleiben je Bon gespeichert.
- [x] #218 · [Acht Blender-Gerichte](https://github.com/kenjiicefn/spiel/blob/cafe-weiterentwicklung/kiez-cafe/tests/produkte/vorschau/Kuechenkarte.jpg) an den Stationen für Waffeln, Eis, Shakes und Panini. Bräunung im Grill getestet.
- [x] #208 · Benutztes Geschirr aus Blender für Gebäck, Kaffee, Shakes und Eis. Sieben Zuordnungen und Abräumen geprüft. [Vorschau](https://github.com/kenjiicefn/spiel/blob/7d9508e8/kiez-cafe/tests/npc/geschirr.png)
- [ ] Blender-Bestand Raum für Raum prüfen, auch Galerie, Kassen, Torten, Lager und WC. Geräte mit Tasten, Displays, Siebträger, Kaffee, Schaum, Dampf, Grillvorgang, Schmutz, Reinigung und Gebrauchsspuren. Köpfe, Hände, Körperformen, Haare und Kleidung variieren.
- [ ] Materialien, Spiegel, weiche Schatten, Fensterlicht, dynamische Beleuchtung, Wind, nasse Straßen und Regentropfen prüfen. Vergleichsbilder pro Raum.
- [ ] Mahlwerk, Geschirr, Kühlung, Kasse, Schritte je Boden, Verkehr, Gespräche, Regen und Türglocke räumlich mischen. Tür öffnen und schließen muss hörbar sein.

### 0.13 · Gäste und Team · npc, spielsystem, interface
- [ ] Gruppen, Familien, Gespräche, Zeitung und Laptop, Stammgäste mit Lieblingsbestellungen, Beschwerden, Trinkgeld, Geschirr, WC, Wartende draußen und Schirme bei Regen. Gruppen belegen und räumen Plätze zuverlässig.
- [ ] Bewerbungen, Interviews, Persönlichkeiten, Sterne, Fähigkeiten, Gehalt, Sondertalente, Fortbildung, Beförderung, Schichten, Urlaub, Krankheit, Motivation, Kündigung, Kleidung und Mitarbeiter des Monats. Unterschiede im Arbeitsalltag und in der Abrechnung sichtbar machen.

### 0.14 · Wirtschaft, Karriere und Ereignisse · spielsystem, ausbau, interface
- [ ] Miete, Energie, Wasser, Steuern, Kredit und Zinsen, Marktpreise, Lieferverträge, Haltbarkeit, Abfall, Verschleiß, Konkurrenz, Versicherungen und Insolvenz. Vorschau, Warnung und Ausweg vor Zahlungsunfähigkeit. Tagesabschluss mit Einzelbelegen abgleichen.
- [ ] Karriere testen und nachjustieren. 0–3 h selbst bedienen, 3–10 h erstes Team, 10–25 h Hinterküche und Fläche, 25–45 h Galerie und eigene Produkte, 45–70 h zweite Filiale, 70–100 h Produktion und Flotte, danach Franchise. Alternative Spezialisierungen statt bloßer Wartezeit.
- [ ] Stromausfall, Defekt, Kontrolle, Promi, Influencer, Straßenfest, Lieferverzug, Personalausfall, Wasserschaden, Hochzeit, Weihnachtsmarkt und Hitzewelle. Vorzeichen, mehrere Reaktionen, erkennbare Folgen und Abklingzeiten vorsehen.

### 0.15 · Bauen und Immobilien · ausbau, laden, kern
- [x] #205 #206 #207 · Sechs Küchenstationen per Scanner (X) oder Maschinenpark einlagern, mit [Blender-Kiste im Maschinenpark](https://github.com/kenjiicefn/spiel/blob/aa70cf88/kiez-cafe/tests/interface/vorschau/maschinenpark.jpg) anzeigen und kostenlos wieder anschließen. Ein Gast konnte das Waffeleisen in zwei lokalen ENet-Instanzen einlagern und zurückholen. Alle sechs im isolierten Spielstand vor und nach dem Laden geprüft. Offene Produktion und belegte Anschlüsse blockieren den Vorgang.
- [ ] Maschinen, Theken, Lampen, Lager und Galerie bewegen, Räume und Wände setzen, Böden, Tapeten, Fassade, Logo, Speisekarte, Steckdosen und verbundene Möbel gestalten. Vorschau, Rückgängig, Wegprüfung und persistente Einrichtung je Immobilie.

### 0.16 · Eigene Produkte · produkte, spielsystem, interface
- [ ] Mengen und Zutaten, Milchsorten, Rezeptname, Bild, Preis, Kosten, Marge, Bewertungen und Nachfrage. Eigenes Getränk gemeinsam entwickeln, verkaufen, nachladen und durch Mitarbeiter identisch zubereiten lassen.

### 0.17 · Smartphone und Logistik · interface, stadt, spielsystem
- [ ] Apps für Nachrichten, Banking, Einkauf, Sendungen, Navigation, Bewertungen, Statistiken, Personal, Social Media, Immobilien, Fahrzeuge und Kalender mit echten Spieldaten und direkten Aktionen.
- [ ] Fahrzeughandel, gebrauchte Lieferwagen, Miete, Beladen, Kraftstoff, Parkplatz, Fahrer, Lieferaufträge und eigene Transporte. Ware bei Abbruch, Speichern und Wiederbeitritt eindeutig zuordnen.

### 0.18 · Filialen und Franchise · ausbau, spielsystem, stadt
- [ ] Weitere Viertel, zweite Filiale, eigene Produktion und Lieferflotte, Franchise mit eigener Marke. Personal, Bestand, Attraktivität, Nachfrage und Bilanz pro Standort. Abwesende Standorte fair simulieren.

### 0.19 · Koop und Steam · kern, npc, interface
- [x] #207 · Für die Bewegungsprüfung im Kaufhaus-Obergeschoss wird die Spielerposition in denselben Koordinaten wie der begehbare Boden geprüft.
- [ ] Steam-Einladungen und Freundesliste, gemeinsamer Spielstand, Charaktereditor, räumlicher Sprachchat, sichtbare Gegenstände, Übergaben, gemeinsames Tragen, Wiederbeitritt, synchrone Animationen, optionale Gehälter und Erfolge. Rechte, Host-Speicherung und Verbindungsabbrüche auf getrennten PCs testen.

### 1.0 · Veröffentlichung
- [ ] Tutorial, Langzeittest, Migration, Controller, Barrierefreiheit, Absturz- und Leistungstests, Rechte an Assets und Musik, echte Shopbilder, Windows-Paket, Steam-Konfiguration und Freigabe prüfen. Erst nach Freigabe veröffentlichen.

**Messung zu #191** · Kilian · kern, interface, stadt, npc · [Gemeinsamer Windows-Build](https://github.com/kenjiicefn/spiel/actions/runs/50772635018/artifacts/17425770887). Godot 4.7.2, lokale Messung vor #191 ohne Rendering, 120 Aufrufe von main._process pro Standort. Median im Startcafé 0,80 ms und im Depot 0,83 ms, mit Vollausbau 2,27 bzw. 2,35 ms. Keine Windows-FPS-Messung. Nächste Schritte sind Lasttests mit mehreren Spielern, Sichtbarkeit nicht einsehbarer Räume und weitere Engstellen nach Umbauten.


**Stand nach #192** · Kilian · stadt · [Windows 0.9.327](https://github.com/kenjiicefn/spiel/actions/runs/50775756878/artifacts/17426263296) · Godot 4.7.2, Tests für Kühlgang, Warenwahl, Kasse und lokalen Koop. Blender-Quelle und Konverter unter tests/stadt/tiefkuehlung.*.


**Stand nach #194** · Kilian · stadt · [Windows 0.9.333](https://github.com/kenjiicefn/spiel/actions/runs/50779695732/artifacts/17428836088). Godot 4.7.2, Beeren, Kühlware, Obstfarben, Marktwege und Einkauf geprüft.

