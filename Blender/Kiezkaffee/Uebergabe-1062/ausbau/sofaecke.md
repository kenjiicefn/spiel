# Sitzecke am Galerieaufgang

Im Projektordner mit Blender 4.3 und Godot 4.7.2 ausführen. Die Messinglampe verwendet die Kontaktfläche für Modell 1. Die GLB-Dateien sind lokale Zwischenschritte.

    blender -b -t 2 -P ../tests/ausbau/teppich.py
    godot --headless -s ../tests/ausbau/teppich_import.gd
    blender -b -t 2 -P ../tests/ausbau/kontakt.py
    godot --headless -s ../tests/ausbau/kontakt_import.gd -- 1
    godot --headless -s ../tests/ausbau/sofaecke.gd

Der Teppich folgt dem Ecksofa, wenn er vollständig in die Sitznische passt. Er hat keine Kollision und benötigt keinen eigenen Speicherplatz im Spielstand.
