# Blender-Quellen

Die Modelle sind in Metern angelegt. Den Ursprung beim Bearbeiten beibehalten. In Blender 4.3 jede Datei einzeln als GLB mit Y nach oben, angewandten Modifikatoren und demselben Namen in den Unterordner GLB exportieren. Die Arbeitskopien der GLBs bleiben lokal.

Im Verzeichnis kiez-cafe/projekt ausführen.

    godot --headless -s ../tests/stadt/modellimport.gd

Der Import bündelt die Geometrie nach Material, erhält die lokale Ausrichtung und speichert eigenständige Godot-Szenen. Die Sichtweite ist auf 65 Meter begrenzt.

## Eigene Einbauten der Marktläden
`marktladen.py` erzeugt Obstbank, Brotregal, Röst-Bar und Kaffeelager in Blender 4.3, `marktladen_import.gd` legt sie mit LODs unter `stadt/markt/` ab. Alle vier bleiben auf der alten Stellfläche von 0,77 × 5,17 m, Laufwege und Kollision sind unverändert. Vergleich (oben vorher, unten nachher): `vorschau/marktladen.jpg`.

## Brunnenwasser
`strahl.gdshader` biegt 21 durchscheinende Strahlen entlang ihrer Wurfbahn, `becken.gdshader` zeichnet Ringe an der Auftrefflinie. Vergleich (links vorher, rechts nachher): `vorschau/brunnen.jpg`.

## Kaufhäuser
Wohnwerk und Bauhof haben helle Decken, Eichenvertäfelung und je Podestreihe ein Abteilungsschild. Der Raumputz kommt aus `sight.gdshader` (kern). Vergleich (oben vorher, unten nachher): `vorschau/kaufhaus.jpg`.
