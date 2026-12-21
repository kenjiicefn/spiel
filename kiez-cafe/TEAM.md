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
