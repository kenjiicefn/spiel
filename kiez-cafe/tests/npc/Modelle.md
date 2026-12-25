# Blender-Quellen

Die Modelle sind in Metern angelegt. Den Ursprung beim Bearbeiten beibehalten. In Blender 4.3 jede Datei einzeln als GLB mit Y nach oben, angewandten Modifikatoren und demselben Namen in den Unterordner GLB exportieren. Die Arbeitskopien der GLBs bleiben lokal.

Im Verzeichnis kiez-cafe/projekt ausführen.

    godot --headless -s ../tests/npc/modellimport.gd

Der Import bündelt die Geometrie nach Material, erhält die lokale Ausrichtung und speichert eigenständige Godot-Szenen. Die Sichtweite ist auf 12 Meter begrenzt.

Der Mokkalöffel lässt sich unabhängig von den Bissen aus dem Projektverzeichnis neu erzeugen.

    blender -b -t 2 -P ../tests/npc/loeffel.py
    godot --headless -s ../tests/npc/modellimport.gd -- Loeffel

## Hinsetzen und Regen
Hüfte, Knie, Knöchel und Ellbogen beugen sich beim Setzen (`tailor.gdshader`), die Figur tritt vor den Stuhl und lehnt sich vor. Vergleich oben vorher, unten nachher: `Sitzen.jpg`. `schirm.py` baut den Regenschirm, `schirm_import.gd` legt ihn unter `npc/blender/` ab. Ansicht im Spiel: `Regen.jpg`. Tests: `sitzen.gd`, `regen.gd`.
