# Blender-Modelle für den Speiseaufzug

Im Ordner `kiez-cafe/projekt` mit Blender 4.3 und Godot 4.7.2 ausführen. Maßstab in Metern. Die GLB-Dateien sind lokale Zwischenschritte. Der Import bündelt die Teile nach Material und speichert die Szenen in `ausbau/blender`.

    blender -b -t 2 -P ../tests/ausbau/galerielift.py
    godot --headless -s ../tests/ausbau/galerielift_import.gd

## Sitzmöbel

Die Kontaktflächen für Lesesessel, Samtsofa und Ecksofa haben separate Blender-UVs für den vorhandenen Schattenshader. Der zweite Schritt entfernt die alten weißen Bodenflächen und ersetzt die Kontaktflächen der drei Spielszenen. Die ursprünglichen Sitzpunkte bleiben erhalten.

    blender -b -t 2 -P ../tests/ausbau/kontakt.py
    godot --headless -s ../tests/ausbau/kontakt_import.gd
