# Kiezkaffee · Modellstudie

Figuren.blend und Fahrzeuge.blend sind eigenständige Blender-Szenen für Blender 4.3.2. Im Outliner ist jedes Modell eine eigene Sammlung. Für Einzelansichten die Sammlung auswählen und die anderen ausblenden. Die Studio-Sammlung enthält Kamera, Licht und Boden. Die Vorschaubilder zeigen die Modelle mit Studiolicht.

## Besetzung von links nach rechts

- Gruppe0 zeigt Benno, Frida, Cem und Yara.
- Gruppe1 zeigt Hannes, Malin, Ravi und Ida.
- Gruppe2 zeigt Theo, Esra, Anton und Vera.
- Team zeigt Mika, Noa, Sam und Jule.
- Gruppe4 zeigt Fahrer, Spielerin und Spieler.

Die beiden Grundkörper stammen aus Kiezkaffee und basieren laut Projektlizenz auf MakeHuman (CC0 1.0, https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data). Haare, Kleidung und Accessoires sind Varianten dieser zwei Grundtypen. Die Figuren stehen in Ruhepose. Vor der Übernahme die Anbindung der Accessoires an Kopf und Körper sowie Bewegung, Sitzen und Blinzeln einrichten. Die bisherigen Godot-Shaderdaten werden beim Neuaufbau nicht übernommen.

## Fahrzeuge

Aue, Hafen und Komet sind drei Karosserievarianten mit acht Lackierungen insgesamt. Vorne liegt auf +X. Die vier Radgruppen haben ihre Drehpunkte jeweils an der Achse. Vor dem Einsatz Materialanzahl und Geometrie optimieren, Kollision und Radbewegung einrichten und Abstände im Straßenverkehr testen.

## Wiederaufbau

Im entpackten Verzeichnis in einer Kopie ausführen. Die Befehle überschreiben die jeweiligen Modelle und Vorschauen.

    blender -b -t 2 -P atelier.py -- menschen
    blender -b -t 2 -P atelier.py -- autos

Die hier beschriebenen GLB-Dateien enthalten je ein Modell ohne Studio. Kein Spieleinbau, keine Änderung an Spielständen oder im gemeinsamen Build.

Die vier Gruppenübersichten zeigen den Stand vor der Kragenkorrektur. Team und Portrait zeigen die aktuelle Fassung.
