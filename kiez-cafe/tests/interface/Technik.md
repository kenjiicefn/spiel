# Technik im Team-PC

Im Verzeichnis kiez-cafe/projekt mit Blender 4.3 und Godot 4.7.2 ausführen.

    blender -b -t 2 -P ../tests/interface/technik.py
    godot --headless -s ../tests/interface/technik_import.gd
    godot --headless -s ../tests/interface/technik.gd

Die drei GLB-Zwischendateien bleiben im Testverzeichnis. Nur die gebündelten Szenen unter interface/blender gehören ins Spiel. Maßstab in Metern. Die lokale Blickachse verläuft in Godot nach −Z. Montagehöhe, Drehung und Neigung sowie die LEDs am Tor und die belegten Anschlüsse bleiben dynamisch. Die vorhandenen Montage- und Scannerprüfungen verwenden dieselben Positionen.
