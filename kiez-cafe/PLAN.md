# Übergabe Kiezkaffee Atelier 0.9.0

Branch cafe-weiterentwicklung, Godot 4.7.2, Einstieg in kiez-cafe/projekt. Auf Wunsch des Spielers allein arbeiten. Basis 34889af. Der alte Branch kiez-cafe ist überholt.

## Umgesetzt

- Die geschlossene rechte Caféhälfte hat einen Rollladen. Tischgruppen und Produktionsgeräte werden erst nach dem Kauf sichtbar.
- Büro → Ausbau → Maschinen & Gebäude bietet sechs Produktionsstationen mit je zwei Rezepten und sechs Investitionen. Die Maschinen brauchen den Nebenraum und feste Stellplätze. Die Galerie hat einen Aufzug, frei platzierbare Zusatzmöbel und bewirtete Tische.
- Regallager mit bestandsabhängigen Kisten und Lieferbonus. Wohnstudio mit zweiter Kollektion, sieben neuen Modellen und Stücklimits.
- Level 75, Meisterränge ab 51. 20 Produkte im Bestellpool bei Vollausbau. Rezepte, Zutaten und Standorte siehe ausbau.gd und betrieb.gd.
- main.gd steuert Eingabe und Koop, city.gd und wing.gd die Geometrie, bauen.gd den Scanner, wohnstudio.gd die Modelle, screens.gd die Menüs, service.gd die Migration. Oben werden X-Koordinaten um 100 versetzt gespeichert. Ausbau.world liefert die Weltposition.
- Regression aus projekt mit godot --headless --script ../tests/ausbau.gd. Weitere Tests solo, atelier, geraete, sortiment, buero, neu. Auch auf SCRIPT ERROR im Log achten.

## Offene Punkte

1. Windows-Start, Update aus 0.8.8 mit gesichertem echtem Spielstand und LAN mit zwei Rechnern testen. Bei Koop dieselbe Version nutzen.
2. Wege von Gästen und Personal bei dichter Einrichtung prüfen. Aktuell feste Wegpunkte, noch keine dynamische Umgehung aller Möbel. Lift wechselt die Etage direkt.
3. Maschinen frei umstellbar machen, mit Stellflächen und Anschlüssen. Derzeit sind zusätzliche Möbel frei platzierbar. Bestandsmöbel bleiben im Erdgeschoss.
4. Langzeittest der Einnahmen und XP bis Level 75. Vier Grundzutaten werden für die neuen Rezepte wiederverwendet. Eigene Lieferketten für Mehl, Hefe und Obst prüfen.
5. Modelle und Materialien weiter verfeinern, Beleuchtung bei Nacht und auf schwächeren GPUs prüfen. Noch kein fotorealistisches 4K-Artwork.

## Prüfergebnisse der Testversion

Alle sieben Testskripte bestanden mit Godot 4.7.2 unter Linux. Der Ausbau-Test fährt beide Etagen an, prüft Laufwege und alle zwölf neuen Rezepte, bedient einen Gast oben und prüft das Abräumen. Die Außenansicht vor und nach Kauf wurde gerendert und verglichen. Die Screenshots unter downloads/0.9.0 zeigen eine eingerichtete Testszene.

Der Migrationstest hat in einem isolierten Datenordner mit dem archivierten 0.8.8-Projekt gespeichert und mit 0.9.0 geladen. Geld, Freischaltungen, Bestand und Tisch blieben erhalten. Zur Wiederholung unbedingt temporäres XDG_DATA_HOME verwenden, zuerst tests/migration90.gd mit LEGACY=yes unter 0.8.8, dann ohne LEGACY unter 0.9.0 im gleichen Datenordner.

Beide ZIP-Archive geprüft. Windows-Export mit eingebettetem PCK erstellt, PCK extrahiert und unter Linux headless gestartet. Nativer Windows-Test und LAN bleiben offen. Ein externes Screenshot-Skript meldete beim Beenden noch belegte Ressourcen. Der Paketstart und die sieben Spieltests liefen ohne diese Meldung.
