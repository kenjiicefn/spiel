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

## Bausatz der Stadt
Straße, Häuser, Bäume, Straßenmöbel, Marktläden, Depot, Kaufhäuser, Bus-Einbauten, Glas, Wasser und Niederschlag sind Blender-Modelle ohne Code-Grundformen. `strasse.py`, `laeden.py` und `fahrzeuge.py` bauen sie mit den Helfern aus `bausatz.py` (Meter, Farbe und Material als `hex/material`, `T/` und `S/` nehmen die Farbe der einzelnen Aufstellung an).

    KIEZ_OUT=/tmp/barista python ../tests/stadt/strasse.py [Name ...]
    KIEZ_OUT=/tmp/barista python ../tests/stadt/laeden.py [Name ...]
    KIEZ_OUT=/tmp/barista godot --headless -s ../tests/stadt/bausatz_import.gd -- Name ...
    KIEZ_OUT=/tmp/barista python ../tests/stadt/fahrzeuge.py
    KIEZ_OUT=/tmp/barista godot --headless -s ../tests/stadt/fahrzeuge_import.gd

`stadt/bausatz.gd` stellt die Modelle gebündelt auf, `bausatz.gd` im Testordner wacht darüber, dass keine Grundform in den Code zurückkehrt. Vergleich (oben vorher, unten nachher): `vorschau/bausatz.jpg`.

`drehsinn.gd` prüft, dass alle Flächen der Modelle nach außen zeigen.

## Depotgasse, Mosaik und Abteilungsbilder

`gasse.py` baut Wimpelkette, Gassenlicht, Lastenrad, Kistenstapel, Klappschilder und das Mosaik um den Brunnen. Import wie die übrigen Baukastenmodelle:

    KIEZ_OUT=/tmp/barista python ../tests/stadt/gasse.py [Name ...]
    KIEZ_OUT=/tmp/barista godot --headless -s ../tests/stadt/bausatz_import.gd -- Name ...

Die zwölf Wandbilder der Möbelhäuser entstehen mit `relief` in `laeden.py`. Ein Modell darf höchstens 256 Farbtöne haben, sonst bricht der Import ab. Vergleich (oben vorher, unten nachher): `vorschau/gasse.jpg`.
