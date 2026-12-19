# Übergabe Kiezkaffee Atelier 0.9.0

Basis ist Commit 34889af auf cafe-weiterentwicklung, Godot 4.7.2. Allein arbeiten. Projekt in kiez-cafe/projekt. Der alte Branch kiez-cafe ist überholt.

## Geplant

- Fenster des gesperrten Nebenraums verdecken. Obergeschoss mit Aufzug und einrichtbarer Fläche.
- Maschinenpark im Nebenraum, Brot und zusätzliche Rezepte. Verkauf und Lager an vorhandene Systeme anbinden.
- Wohnstudio erweitern, Lager ausbauen, mehr Level und kaufbare Verbesserungen.
- Alte Spielstände, Interaktionen und Windows-Paket prüfen. ZIP für den Update-Import von 0.8.8 und Projekt mit Prüfsummen ablegen.

## Einstieg

main.gd steuert Eingabe und Koop, betrieb.gd die Wirtschaft, city.gd die Geometrie, bauen.gd den Scanner, screens.gd die Menüs, service.gd die Migration. Tests unter tests mit godot --headless --script ../tests/neu.gd aus dem Projektordner. Die bisherige Windows-Version ist unter downloads/0.8.8 verfügbar.
