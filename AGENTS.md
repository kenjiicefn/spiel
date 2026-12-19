# Zusammenarbeit an Kiezkaffee

Diese Regeln betreffen nur Kiezkaffee. Gemeinsamer Stand ist der Branch `cafe-weiterentwicklung`. Vor Arbeiten an diesem Spiel die aktuelle Fassung von `kiez-cafe/TEAM.md` lesen. Es gibt keine festen Personenrollen.

- Die Person bestimmt für jede Aufgabe eine Kategorie. Wenn sie fehlt oder nicht eindeutig ist, einmal nach der Kategorie fragen. Sie gilt für die laufende Aufgabe bis zum Wechsel.
- Vor Änderungen aus dem gemeinsamen Stand mit `bash kiez-cafe/team/start.sh KATEGORIE` reservieren. Wenn der Chat die Reservierung für diese Aufgabe bereits selbst angelegt hat, auf dem eigenen Branch fortsetzen. Einen belegten Branch nie ungefragt übernehmen. Bei Konflikten stoppen und die belegte Kategorie nennen.
- Lesen ist in allen Bereichen erlaubt. Nur in `kiez-cafe/projekt/KATEGORIE/` und `kiez-cafe/tests/KATEGORIE/` schreiben. Für gemeinsame Dateien gilt die Sonderregel für kern in TEAM.md. Keine Fremdänderungen zurücksetzen, keine fremden Dateien verschieben, keine erzeugten Builds einchecken.
- Bei jeder Übernahme und vor Abschluss die [Live-Seite](https://kenjiicefn.github.io/spiel/) und [Aufgaben und Ideen samt Kommentaren](https://github.com/kenjiicefn/spiel/issues/14) prüfen. Passende kleine Verbesserungen in der eigenen reservierten Kategorie mitbearbeiten. Bei fehlender Abstimmung oder Abhängigkeiten die offene Frage festhalten. Die Liste ersetzt keine Reservierung.
- Bei nötigen Änderungen in einem anderen Bereich eine konkrete Übergabe formulieren. Nicht still in einen anderen Bereich wechseln. Schnittstellen kompatibel halten.
- Vor dem Push nur eigene Änderungen stagen, `bash kiez-cafe/team/check.sh` ausführen und einen passenden kurzen Test starten. Bei Upload-Auftrag nur den eigenen Branch pushen und einen Pull Request gegen `cafe-weiterentwicklung` öffnen. Keine direkten Pushes auf den gemeinsamen Branch. Zusammenführen und Löschen des eigenen Branches nur bei entsprechendem Auftrag.
