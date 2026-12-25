# Blender-Quellen

Die Modelle sind in Metern angelegt. Den Ursprung beim Bearbeiten beibehalten. In Blender 4.3 jede Datei einzeln als GLB mit Y nach oben, angewandten Modifikatoren und demselben Namen in den Unterordner GLB exportieren. Die Arbeitskopien der GLBs bleiben lokal.

Im Verzeichnis kiez-cafe/projekt ausführen.

    godot --headless -s ../tests/ausbau/modellimport.gd

Der Import bündelt die Geometrie nach Material, erhält die lokale Ausrichtung und speichert eigenständige Godot-Szenen. Die Sichtweite ist auf 14 Meter begrenzt.

## Küchengeräte frei aufstellen

In der Hinterküche ist der ganze Boden freigegeben, nicht mehr nur sechs Anschlüsse. Im Baumodus Gerät aufnehmen, die Vorschau folgt dem Blick, Grün passt, Rot nennt den Grund. Nahe am Nachbarn rastet die Reihe ein, auf einem anderen Gerät tauschen beide. Der Stellplan am PC zeigt denselben Raum. `Ausbau.kitchen_error` hält Bedienseiten, Tür, Ofen, Grill und Laufwege frei. Tests: `geraete_frei.gd` (80 zufällige Umstellungen, jedes Gerät bleibt für Mitarbeiter erreichbar), `anschluss.gd`.

Bild: `vorschau/geraete_frei.jpg` (Vorschau in Rot mit Grund, Stellplan, neue Aufstellung).

## Regallager umstellen

Die sechs Regalfächer und vier Paletten der großen Halle (`regale.gd`) lassen sich einzeln aufnehmen, drehen und abstellen. Kartons, Beschriftung und Sperrfläche wandern mit. Wand und Nachbar ziehen das Regal bündig an. Depottür, Büro, Kellerausgang und Rampe bleiben erreichbar. Test: `regale.gd`. Bild: `vorschau/regale_frei.jpg`.
