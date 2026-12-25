# Ausrüstung des Teams

`ausruestung.py` baut die Modelle mit den Helfern aus `../laden/einbau.py` und `../stadt/bausatz.py` (Blender 4.3, Meter). Der gemeinsame Import legt sie unter `npc/modelle/` ab. Im Verzeichnis `kiez-cafe/projekt` ausführen:

    KIEZ_OUT=/tmp/teile python ../tests/npc/ausruestung.py [Name ...]
    KIEZ_OUT=/tmp/teile KIEZ_DEST=res://npc/modelle/ godot --headless -s ../tests/laden/einbau_import.gd -- Name ...

`npc/modell.gd` stellt sie auf. `modelle.gd` wacht darüber, dass keine Grundform in den Code zurückkehrt.

`drehsinn.gd` prüft, dass alle Flächen der Modelle nach außen zeigen.
