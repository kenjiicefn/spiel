# Kiezkaffee · Modellbibliothek

[Alle Modelle mit Maßen](Katalog.md) · [CSV](Katalog.csv) · [Vorschau](Vorschau) · [Hinweise zu Figuren und Fahrzeugen](Hinweise.md)

![Arbeitsplatz](Vorschau/Monitore.png)

## Übergabe an die Entwicklung

Der Branch `uebergabe/blender-kiezkaffee` ist ein Austauschordner. Auf dem aktuellen Stand von `cafe-weiterentwicklung` AGENTS.md, kiez-cafe/TEAM.md, Issue #14 und Reservierungen prüfen. Nur die benötigten Dateien aus `Blender/Kiezkaffee/GLB` auf dem eigenen reservierten Branch übernehmen. Keine Komplettübernahme des Übergabe-Branches ins Spiel. Quelldateien und Render bleiben außerhalb des Godot-Projekts.

Die 3D-Modelle sind bearbeitbare Entwürfe. Der Katalog enthält auch Baugruppen, Einzelteile und Alternativen. Die Maße stehen in Metern. Mehrere zusammengehörige Referenzen können dieselben Teile enthalten. Bei der Übernahme lokale Drehpunkte, Kollisionen, Licht, Kamerasicht, Materialkosten und Skalierung prüfen.

### Büro und Technik

- **Leitungsbüro.blend** und **GLB/Leitungsbüro.glb** enthalten das eingerichtete Büro mit neuen Displays und Tresor. **Teambüro** ist die ursprüngliche Raumreferenz aus dem Spiel. Beide belegen denselben Bereich.
- **Monitore.blend** enthält die drei Anzeigen und zwei vollständige Arbeitsplätze samt Eingabegeräten. Für PC und Kasse die Exporte Computer.glb und Kasse.glb aus dieser Datei verwenden. Die Geräte in Einrichtung.blend und den aus dem Spiel extrahierten Theken sind ältere Referenzen.
- Die 16:9-Anzeigen verwenden eingebettete 1920 × 1080 Texturen. Alle Umsätze, Uhrzeiten und Bestände sind Beispieldaten. In Godot das Material des Meshs namens LCD Verkauf, LCD Lager oder LCD Kasse mit dem jeweiligen SubViewport verbinden. Die Spielwerte aus dem bestehenden System beziehen. Niemals aus den Bildschirmgrafiken auslesen.
- **Tresor.blend** enthält Fächer, Geldbündel, Mappen, Riegel, eine Tür mit Scharnier und das Drehrad. Der Türanschlag ist bei geschlossener Tür auf 0, zum Öffnen in Blender um etwa −106° um die lokale Z-Achse drehen. Die Zugriffskontrolle, Geldverwaltung und Synchronisation bleiben beim Spiel. Die Bauteile sind separat beweglich, ohne fertige Spielanimation.

![Tresor](Vorschau/Kassenfach.png)

### Küche, Ausstattung und Stadt

- Speisekarte enthält die IDs 00–19, Spezialitäten die IDs 20–34. Zutaten enthält acht neue Einzelmodelle.
- Einrichtung enthält u. a. Maschinen, Möbel, Tafeln und Küchenmodule. Wohnstudio enthält die 19 Kaufobjekte. Bauteile ergänzt Holz, Eichenboden, Fliesen, Sprossenfenster, Wand und Licht.
- Teamräume enthält Büro, Lagererweiterung, Lesesalon, Kassen, Speiseaufzug und Busreferenz. Lager, Anbau, Nebenräume und Straßenmöbel enthalten weitere Räume, WC-Varianten und Außenobjekte. Geschäfte, Supermarkt und Obsthof sind separate Gebäudedateien.
- Viertel.blend ist eine große Referenz der ursprünglichen Szene aus aec51058. Die Felder im Outliner sind nach X und Z des Spiels in 10-Meter-Schritten sortiert. Einige Gruppen sind absichtlich unsichtbar wie beim Start im Spiel. Wiederholte Objekte verwenden gemeinsame Meshes. Vor einer einzelnen Geometrieänderung bei Bedarf eine Einzelbenutzerkopie erstellen.
- Die aktuelleren Raum- und Geräteauszüge wurden u. a. mit dem Projektstand 681110fc abgeglichen. In der Gesamtansicht sind spätere Ergänzungen aus separaten Dateien noch nicht montiert. Skriptgenerierte Texte, Effekte, wechselnde Spielzustände und nicht erzeugte Varianten sind nicht vollständig in der statischen Geometrie abgebildet.

![Speisen](Vorschau/Speisekarte.png)
![Spezialitäten](Vorschau/Spezialitäten.png)

### Materialien und Technik

Die Bibliothek kombiniert vorhandene Projektgeometrie mit neuen Modellen. Ein Teil der Formen wurde direkt aus der laufenden Godot-Szene rekonstruiert. Die Oberflächen wurden nach Materialfarben gruppiert. Die Zuordnung ist eine Näherung. Die Holztextur stammt aus ware/oak.png des Projekts. Blender verwendet zusätzliche prozedurale Strukturen für Holz, Stoff, Metall, Gehäuse und Putz. GLB enthält vereinfachte PBR-Materialien und eingebettete Holztexturen. Frühere Übersichtsrender können den Stand vor der Materialbearbeitung zeigen.

Die Skripte für einzelne Neubauten setzen Blender 4.3.2 und das Arbeitsverzeichnis dieser README voraus. Anzeigen lassen sich mit Displays/anzeigen.py und Inkscape erstellen. GLB_Finish.py ergänzt die Materialwerte der Exporte. In einer Kopie arbeiten, da die Skripte Dateien überschreiben. Die vollständige Szenenextraktion ist in den Blender-Dateien gespeichert. Sie lässt sich nicht allein mit den beigefügten Python-Skripten reproduzieren.

Vor dem Einbau insbesondere große Raumgruppen vereinfachen und statische Meshes sinnvoll zusammenfassen. Die Bibliothek ersetzt keine Lasttests auf Zielgeräten. Vor dem Merge alte Spielstände, Admin, Einzel- und Mehrspieler prüfen. Nur eigene Änderungen je Kategorie per PR einreichen. Nach Freigabe und Merge den gemeinsamen Windows-Build auf dem Dashboard kontrollieren.
