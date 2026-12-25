# Blender-Quellen

Die Modelle sind in Metern angelegt. Den Ursprung beim Bearbeiten beibehalten. In Blender 4.3 jede Datei einzeln als GLB mit Y nach oben, angewandten Modifikatoren und demselben Namen in den Unterordner GLB exportieren. Die Arbeitskopien der GLBs bleiben lokal.

Im Verzeichnis kiez-cafe/projekt ausführen.

    godot --headless -s ../tests/laden/modellimport.gd

Der Import bündelt die Geometrie nach Material, erhält die lokale Ausrichtung und speichert eigenständige Godot-Szenen. Die Sichtweite ist auf 32 Meter begrenzt.

## Hinterküche
`kuechenwand.py` baut Pfannenwand und Vorratswand, `kuechenwand_import.gd` legt sie unter `laden/blender/` ab. Hängeschilder je Reihe nennen Teig, Backen, Kaltes und Grill nach den Geräten, die dort stehen. Ansicht: `kuechenwand.jpg`.
