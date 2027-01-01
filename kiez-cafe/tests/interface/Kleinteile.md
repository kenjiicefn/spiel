# Kleinteile der Oberfläche

`kleinteile.py` baut die Modelle mit den Helfern aus `../laden/einbau.py` und `../stadt/bausatz.py` (Blender 4.3, Meter). Der gemeinsame Import legt sie unter `interface/modelle/` ab. Im Verzeichnis `kiez-cafe/projekt` ausführen:

    KIEZ_OUT=/tmp/teile python ../tests/interface/kleinteile.py [Name ...]
    KIEZ_OUT=/tmp/teile KIEZ_DEST=res://interface/modelle/ godot --headless -s ../tests/laden/einbau_import.gd -- Name ...

`interface/modell.gd` stellt sie auf. `modelle.gd` wacht darüber, dass keine Grundform in den Code zurückkehrt.

`drehsinn.gd` prüft, dass alle Flächen der Modelle nach außen zeigen.

`handbuchmodelle.py` baut die neun Gegenstände neben den Themen im Handbuch (`interface/modelle/Hb*.res`).
