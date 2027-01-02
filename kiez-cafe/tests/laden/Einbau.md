# Einbauten des Cafés

Raumhülle, Theken, Vitrine, Tische, Leuchten, Regale, Waschräume, Milchbar, Hinterküche und Kleinteile sind Blender-Modelle (Blender 4.3, Meter). `einbau.py` baut sie mit den Helfern aus `../stadt/bausatz.py`, `einbau_import.gd` legt sie unter `laden/modelle/` ab. Im Verzeichnis `kiez-cafe/projekt` ausführen:

    KIEZ_OUT=/tmp/barista python ../tests/laden/einbau.py [Name ...]
    KIEZ_OUT=/tmp/barista godot --headless -s ../tests/laden/einbau_import.gd -- Name ...

`laden/einbau.gd` stellt sie auf: `put` für ein Teil, `rows` für viele gleiche, `pane` für Glas. Die Oberfläche steht im Alphawert der Eckpunktfarbe und wird von `sight.gdshader` (Bereich kern) gelesen. Teile der Raumhülle bekommen den Stil des Cafés (Wandfarbe, Tapete, Boden, Lokalstil), Möbel nicht.

`einbau.gd` im Testordner wacht darüber, dass keine Grundform in den Code zurückkehrt. Vergleich (oben vorher, unten nachher): `vorschau/einbau.jpg`.

`drehsinn.gd` prüft, dass alle Flächen der Modelle nach außen zeigen.

Die Spiegel im Gäste-WC (`laden/waschspiegel.gd`) nutzen die Scheibe `ausbau/modelle/Spiegelglas.res` und teilen sich eine Spiegelung, die nur beim Blick zur Wand gezeichnet wird. Test: `waschspiegel.gd`.

Im linken Schaufenster steht ein Bord mit den Ausbauten der gewählten Café-Richtung (`laden/schaufenster.gd`, Modelle aus `schaufenster.py`, Test `schaufenster.gd`). Jeder gekaufte Ausbau bringt ein Stück, das von innen und von der Straße aus gut aussieht.

## Der heruntergekommene Laden

`altbau.py` baut, was der Imbiss „Grill Stube 88“ hinterlassen hat: sechs Arbeiten (`AltFenster`, `AltWand`, `AltBoden`, `AltDecke`, `AltTheke`, `AltSchild`) mit je drei Stücken. Aufruf wie bei `einbau.py`, Import mit `einbau_import.gd`. Regeln in `spielsystem/renovierung.gd`, Anzeige in `laden/altbau.gd`, Test `laden/altbau.gd`.
