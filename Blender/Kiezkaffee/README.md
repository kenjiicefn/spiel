# Kiezkaffee · Blender-Übergabe

![Linie 14](Vorschau/Bus.png)

28 statische Modelle für die Weiterarbeit mit Blender 4.3.2 und Godot. Die Dateien in GLB sind einzeln importierbar. Der Branch dient dem Austausch. Bitte nur die benötigten Modelle in die jeweiligen Arbeitsbranches übernehmen.

1. Auf dem aktuellen gemeinsamen Stand AGENTS.md, kiez-cafe/TEAM.md, Issue #14 und Reservierungen prüfen. Nur im eigenen reservierten Bereich arbeiten.
2. Für **npc** die 19 Figuren aus Figuren.blend zuordnen. [Namen, Vorschauen und Hinweise zur Animation](Hinweise.md). Die Körper stammen aus dem Projekt. Keine bestehenden Animationen oder Spieleranpassungen überschreiben.
3. Für **stadt** die acht Autos aus Fahrzeuge.blend und den Bus aus Bus.blend prüfen. Für die Linie 14 GLB/Kiezbus14.glb mit stadt/anfahrt.gd abgleichen. Front in Richtung −X, Einstieg auf −Z. Die Vorderachse liegt bei −3,49 m, damit der Einstieg frei bleibt. Hinterachse bei +2,86 m. Vier Radgruppen und zwei Türflügel separat ansteuern. Türmitten bei −2,32 ± 0,29 m, Öffnung jeweils 0,61 m nach außen entlang X. Geschlossene Außenhülle mit getönten Scheiben, kein begehbarer Innenraum. Für einen sichtbaren Durchgang die Karosserie hinter den Türen öffnen. Die Türbewegung und das Einsteigen im Spiel testen.
4. GLB-Import, Leistung, Kollisionen, alte Spielstände, Admin, Einzel- und Mehrspieler prüfen. Nur eigene Änderungen je Kategorie per PR einreichen. Nach Freigabe und Merge den gemeinsamen Windows-Build auf dem Dashboard kontrollieren.

Bus neu erzeugen mit `blender -b -t 2 -P bus.py` aus diesem Ordner in einer Arbeitskopie. Der Befehl überschreibt Bus.blend, GLB/Kiezbus14.glb und Vorschau/Bus.png.

![Team](Vorschau/Team.png)
![Autos](Vorschau/Autos0.png)
