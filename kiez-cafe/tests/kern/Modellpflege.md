# Modelle schnell halten

Nach dem Import eines neuen Modells diese drei Werkzeuge in dieser Reihenfolge
aus `projekt/` starten, jeweils mit den Pfaden der neuen Dateien:

    godot --headless -s ../tests/kern/buendeln.gd -- res://produkte/bar/Muehle.scn
    godot --headless -s ../tests/kern/schattennetz.gd -- res://produkte/bar/Muehle.scn
    godot --headless -s ../tests/kern/rueckseiten.gd -- res://produkte/bar/Muehle.scn

- `buendeln` fasst alle einfarbigen Flächen eines Modells zu einer zusammen.
  Farbe und Rauheit liegen dann im Eckpunkt, gezeichnet wird mit `kern/lack.gdshader`.
- `schattennetz` legt ein einfaches Netz nur für Sonnenschatten bei.
- `rueckseiten` prüft mit Strahlen, ob man irgendwo die Rückseite einer Fläche
  sieht. Nur solche Modelle werden beidseitig gezeichnet.

`modellpflege.gd` prüft den Zustand aller Modelle.
