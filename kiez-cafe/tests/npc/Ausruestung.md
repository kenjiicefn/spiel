# Ausrüstung des Teams

`ausruestung.py` baut die Modelle mit den Helfern aus `../laden/einbau.py` und `../stadt/bausatz.py` (Blender 4.3, Meter). Der gemeinsame Import legt sie unter `npc/modelle/` ab. Im Verzeichnis `kiez-cafe/projekt` ausführen:

    KIEZ_OUT=/tmp/teile python ../tests/npc/ausruestung.py [Name ...]
    KIEZ_OUT=/tmp/teile KIEZ_DEST=res://npc/modelle/ godot --headless -s ../tests/laden/einbau_import.gd -- Name ...

`npc/modell.gd` stellt sie auf. `modelle.gd` wacht darüber, dass keine Grundform in den Code zurückkehrt.

`drehsinn.gd` prüft, dass alle Flächen der Modelle nach außen zeigen.

Im Winter tragen Gäste und Passanten `Schal0`/`Schal1` und `Strickmuetze0`/`Strickmuetze1` (0 große, 1 kleine Figur). Die Modelle sind weiß, `person.gd` färbt sie je Person (`KNITS`). Test: `winterkleidung.gd`.

Die `Uniformschuerze` liegt weich an: `npc/schuerze.gdshader` legt sie beim Gehen über den vorderen Oberschenkel, die Formel für das Bein steht so auch in `tailor.gdshader`. `uniform_import.gd` hat die frühere starre Schürze aus den Figuren 12 bis 16 genommen. Test: `uniform.gd`.

`gepaeck.py` baut `Rucksack`, `Tasche` und `Kopfhoerer` (0 große, 1 kleine Figur). `rumpf.gd` schreibt dafür die Maße des Oberkörpers in den Zielordner, damit die Gurte anliegen. `person.gd` verteilt die Stücke (`pack`) und legt sie im Sitzen ab. Die Steppweste ist Stil 4 in `tailor.gdshader`. Test: `gepaeck.gd`.

`garderobe.py` baut `Mantel0`/`Mantel1`, `Rock1` und `Kleid1`, `garderobe_import.gd` legt sie ab (UV.x nennt die Farbe der Figur). Die Stücke tragen den Stoff des Körpers, `tailor.gdshader` hängt sie im Gehen und Sitzen über die Beine. `npc/garderobe.gd` zieht Gäste und Passanten nach Jahreszeit an, im Sommer mit kurzen Ärmeln. Test: `garderobe.gd`.
