# Blender-Quellen

Die Modelle sind in Metern angelegt. Den Ursprung beim Bearbeiten beibehalten. In Blender 4.3 jede Datei einzeln als GLB mit Y nach oben, angewandten Modifikatoren und demselben Namen in den Unterordner GLB exportieren. Die Arbeitskopien der GLBs bleiben lokal.

Im Verzeichnis kiez-cafe/projekt ausführen.

    godot --headless -s ../tests/npc/modellimport.gd

Der Import bündelt die Geometrie nach Material, erhält die lokale Ausrichtung und speichert eigenständige Godot-Szenen. Die Sichtweite ist auf 12 Meter begrenzt.

Der Mokkalöffel lässt sich unabhängig von den Bissen aus dem Projektverzeichnis neu erzeugen.

    blender -b -t 2 -P ../tests/npc/loeffel.py
    godot --headless -s ../tests/npc/modellimport.gd -- Loeffel

## Hinsetzen und Regen
Hüfte, Knie, Knöchel und Ellbogen beugen sich beim Setzen (`tailor.gdshader`), die Figur tritt vor den Stuhl und lehnt sich vor. Vergleich oben vorher, unten nachher: `Sitzen.jpg`. `schirm.py` baut den Regenschirm, `schirm_import.gd` legt ihn unter `npc/blender/` ab. Ansicht im Spiel: `Regen.jpg`. Tests: `sitzen.gd`, `regen.gd`.

## Hände ohne Sprünge

Gäste greifen an der Theke zu, bevor sie losgehen, und lassen die Hand nach dem Abstellen am Teller. Am Terminal drehen sie sich zu Ende, bevor sie tippen. Mitarbeiter wechseln ihre Handgriffe über `Person.ease_hand`. `haende.gd` misst 50 Sekunden Betrieb: höchstens 0,15 m je Bild bei 30 FPS, vorher bis 0,88 m.

## Zum Mitnehmen

Ist kein Tisch frei, tragen Gäste ihre Bestellung im Pappbecher oder in der Papiertüte aus dem Café bis nach Hause. Wer zu lange gewartet hat und geht, trägt nichts. Quelle: `mitnehmen.py`, Import: `mitnehmen_import.gd`, Test: `mitnehmen.gd`.

## Ein- und Aussteigen

Gäste fahren sichtbar im Auto mit, steigen zum Gehweg hin aus und nach dem Besuch wieder ein. Am Bus gehen sie über Boden und Klappstufe. Der Weg und die Zeiten stehen in `guests.gd` (`alight`, `board`, `car_door`), Höhe und Größe in der Kabine setzt `person.gd` (`riding`). Test: `einsteigen.gd` bei 30, 60 und 120 Bildern pro Sekunde. Bild: `vorschau_einsteigen.jpg`.

## Haare, Kragen und Saum
- `Haare.blend` hält die acht Grundformen, `haare.py` legt sie in Blender an den Kopf an (Seitenscheitel, Strähnen, höchstens 4900 Dreiecke) und modelliert dazu Augenbrauen und Strähnentextur, `haare_import.gd` setzt sie in alle 19 Figuren.
- `halsrand_import.gd` schiebt den Pulloverrand unter den Rollkragen, `saum_import.gd` spannt den Rücken glatt und begradigt die Bündchen der kleinen Figuren, `vorderseite_import.gd` nimmt der Vorderseite die durchgedrückten Muskeln, `normalen_import.gd` richtet einzelne falsch beleuchtete Punkte.
- Reihenfolge nach `kleidung_import.gd`: aermel, kragen, halsrand, saum, vorderseite, normalen, haare, pony (`pony_import.gd` holt die Innenseite des Ponys hinter die Stirn). Test: `haare.gd`.
