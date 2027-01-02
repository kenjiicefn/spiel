# Räume des Ausbaus

Flügelwand, Lagerhalle mit Werkzeugwand und Packtisch, Galerie, Treppenhaus, Kellerabgang, Kellerbad (drei Stufen), Büro, Lesesalon, Putzroboter, Besen und die Hand im Umbaumodus sind Blender-Modelle (Blender 4.3, Meter). `raeume.py` baut sie mit den Helfern aus `../laden/einbau.py` und `../stadt/bausatz.py`, `raeume_import.gd` legt sie unter `ausbau/modelle/` ab. Im Verzeichnis `kiez-cafe/projekt` ausführen:

    KIEZ_OUT=/tmp/ausbau python ../tests/ausbau/raeume.py [Name ...]
    KIEZ_OUT=/tmp/ausbau godot --headless -s ../tests/ausbau/raeume_import.gd -- Name ...

`ausbau/einbau.gd` stellt sie auf (`put`, `rows`, `pane`). Die Oberfläche steht im Alphawert der Eckpunktfarbe, gelesen von `sight.gdshader` (Bereich kern).

`kontakt.py` und `kontakt_import.gd` erzeugen die weichen Bodenschatten der Möbel. Sie entfernen auch die weißen Vorschauplatten, die unter Regal, Vitrine, Olivenbaum, Schallplattenbar und Podest lagen.

`raeume.gd` wacht darüber, dass keine Grundform in den Code zurückkehrt. Vergleich (oben vorher, unten nachher): `vorschau/raeume.jpg`.

`drehsinn.gd` prüft, dass alle Flächen der Modelle nach außen zeigen.

Die Landkarte über dem Schreibtisch (`ausbau/landkarte.gd`, Rahmen `Landkartenrahmen` aus `raeume.py`) nutzt dieselben Kartenmodelle wie die Seite „Andere Städte“ und zeigt jede Stadt mit einem Lizenzgebiet. Test: `landkarte.gd`. Neben der Tür hängt je gekauftem Firmenschritt ein Relief (`ausbau/firmenwand.gd`, Modelle `Firma0` bis `Firma7`).
