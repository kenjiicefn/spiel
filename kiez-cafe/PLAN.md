# Übergabe Kiezkaffee Atelier 0.9.7 · Testversion

Branch `cafe-weiterentwicklung`, Godot 4.7.2, Einstieg über `kiez-cafe/projekt/project.godot`. Kategorien nach TEAM.md reservieren. Downloads und Spielszenen unter `downloads/0.9.7/`.

- 0.9.7 ergänzt die isolierte Probeschicht in einfuehrung.gd. Bei aktiver Übung alle Schreibzugriffe auf den Spielstand überspringen. Die Reihenfolge in leave() ist dafür wichtig.
- wc_tueren.gd synchronisiert vier Schiebetüren über wc_open. lounge.gd verteilt maximal vier Gäste auf Vorder- und Rückseiten. abholung.gd zeigt die Aufträge und zeitlich begrenzten Abholnummern. Monitoraufnahme mit Beispielaufträgen aus --blick.
- Kurztests solo, atelier97, viertel92, lounge und koop92. Für LAN alle Clients auf 0.9.7 aktualisieren.

- 0.9.6 ergänzt waschraum.gd, Erweiterungsbeleuchtung, Terminalansicht und Grillkamera. Test mit godot --headless --script ../tests/atelier96.gd im Projektordner.
- `sanitaer.gd` modelliert die drei WC-Stufen aus geschlossenen Querschnitten. `bad.gd` baut den Raum bei einer Änderung der sechs gespeicherten Werte neu auf. Wandrisse hängen von der Fliesenstufe ab. WC und Spültasten sind dekorativ.
- `display.gd` behält die ersten drei Produkte und wechselt bei mehr als sieben Artikeln die restlichen vier Teller samt Preisetiketten. `lounge.gd` und `speisekarte.gd` enthalten Details für Kartenleser, Beleg und TV.
- `bash tests/run.sh` enthält jetzt auch `atelier95.gd` für unabhängige WC-Käufe, Levelgrenzen, Modellwechsel und Auslagen. LAN über `bash tests/koop92.sh`. Ein nativer Test der Windows-EXE steht aus.

# Übergabe Kiezkaffee Atelier 0.9.4 · Testversion

Branch `cafe-weiterentwicklung`, Godot 4.7.2, Einstieg über `kiez-cafe/projekt/project.godot`. Kategorien nach TEAM.md reservieren. Downloads und Spielszenen unter `downloads/0.9.4/`.

- `service.gd` ergänzt das Feld `bath` bei alten Spielständen. Der Admin-Code startet die eingerichtete Demo. Für isolierte Tests ohne Extras gibt es `admin_base`.
- `bad.gd` verwaltet Grundpaket und zwölf Folgekäufe. Der Host kauft. Die niedrigste der sechs Stufen bestimmt das zusätzliche Tischtrinkgeld in `guests.gd`. Der Zugang im Regallager wechselt mit E in den Keller. Spielerpositionen verwenden dort x um −100, in `Ausbau.world` auf y = −5 abgebildet. Der Spiegel rendert nur im Keller. Die Ausstattung ist dekorativ.
- `galerie.gd` ergänzt Fenster, Türen und Einrichtung. Die alte Fassadenfüllung gehört zu `wing.infill` und muss nach Freischaltung verschwinden. `genuss.gd` erzeugt acht Spezialitäten für Maschinen und Teller, `lager.gd` die Lieferkisten.
- `tests/klang.py` erzeugt nur Motoren. Keine Schritte. `tests/verkehr93.gd` benötigt grafischen Start. Unter Linux mit Dummy-Audio wurden draußen ein Spitzenwert von 0,065 und stumm 0 gemessen.
- Für Regressionen `bash tests/run.sh` und `bash tests/koop92.sh` verwenden. Der Windows-Export wird per ZIP-Test, Prüfsummen und Start des eingebetteten Godot-Pakets unter Linux geprüft. Ein nativer Windows-Test steht aus.

# Übergabe Kiezkaffee Atelier 0.9.3 · Testversion

Branch `cafe-weiterentwicklung`, Godot 4.7.2, Einstieg über `kiez-cafe/projekt/project.godot`. Kategorien nach TEAM.md reservieren. ZIPs, SHA256SUMS und gerenderte Beispiele liegen unter `downloads/0.9.3/`.

- `treppe.gd` steuert zwei Treppenläufe mit je 13 Stufen. Die physische Höhe variiert stufenlos. Die Etagenkoordinate wechselt am Podest. Beim Einrichten den Zugang freihalten. `wing.gd` blendet die geschlossene Außenwand beim Ausbau aus.
- `speisekarte.gd` setzt begrenzte Textbreiten, Seiten und TV-Anzeige um. `menu_tv` wird beim Laden älterer Spielstände ergänzt. `display.gd` aktualisiert die Vitrine, `lager.gd` gestaltet Wareneingang und Regale, `backkunst.gd` erzeugt Backwaren für Maschine und Teller.
- `sound.gd` platziert räumliche Motor- und Reifengeräusche an den Autos. Die WAV-Dateien sind im Projekt. Bei Bedarf mit Python und NumPy über `tests/klang.py` reproduzieren.
- Unter Linux bestanden elf Tests mit `bash tests/run.sh` sowie Host und Client mit `bash tests/koop92.sh`. `tests/verkehr93.gd` erfordert einen grafischen Start und prüft das gemischte Audiosignal. `tests/migration93.gd` mit gemeinsamem temporärem XDG_DATA_HOME prüft MIGRATION_STEP=old in 0.9.2, dann update und reload in 0.9.3. Menü-TV und Guthaben wurden übernommen. Grafik unter Mesa mit OpenGL geprüft.
- Native Windows-Abnahme, LAN auf zwei Geräten, hörbare Abstimmung auf Lautsprechern und Leistung auf echter Grafikhardware stehen aus. Der Windows-Export wurde über das extrahierte PCK unter Linux geprüft. Die 3D-Überarbeitung betrifft ausgewählte Bereiche. Personalwege, Sitzplätze auf Sofas und weitere Innenraumdetails bleiben offen.

## Archiv

# Übergabe Kiezkaffee Atelier 0.9.2 · Testversion

Weiter auf `cafe-weiterentwicklung` unter `kiez-cafe` mit Godot 4.7.2. Keine weiteren Agenten einsetzen. Die Pakete und Beispielbilder liegen in `downloads/0.9.2/`. Beim nächsten Export auch die Grenze in update.gd erhöhen.

- strasse.gd erzeugt Portale, Fahrräder und Radachsen. city.gd animiert sie. person.gd und tailor.gdshader ergänzen Gesichter, Accessoires und Gang. Die Straßenszene nutzt eine für die Aufnahme gesetzte Fahrzeugposition.
- wege.gd verwendet city.allowed und ein Raster von 20 cm. Gäste suchen Wege zu Terminals, Stühlen und Ausgang. Bei unzugänglichen Zielen bleibt die alte Route als Rückfall. Personal nutzt weiterhin feste Wege.
- ausbau.gd verwaltet sechs reservierte Stellflächen in s.sites. Stellplan, Maschinenmodelle, Interaktion, LAN und Arbeitsziele verwenden dieselben Positionen. Nur im Nebenraum verschiebbar.
- Zwei Terminals nehmen zeitversetzt parallele Bestellungen an. Die zweite bleibt bis zur ersten Abrechnung in s.parallel_item. Host und Mitspieler haben getrennte Laufboni. Der Host prüft Budget, Vorrat und Nähe. Mitspieler können pro 90 Sekunden eine Portion kaufen.
- Unter Linux zehn Tests mit `bash tests/run.sh` und ENet-Test mit `bash tests/koop92.sh` bestanden. Für migration92.gd ein gemeinsames temporäres XDG_DATA_HOME verwenden. MIGRATION_STEP=old im importierten 0.9.1-Projekt, dann update und reload in 0.9.2. Jeweils godot --headless --script mit absolutem Skriptpfad. Alle drei Schritte bestanden.
- Windows-Archiv und Projekt-ZIP geprüft, eingebettetes PCK unter Linux gestartet, Screenshots mit OpenGL über Mesa llvmpipe gerendert.

## Als Nächstes

1. Windows x64 nativ, Update und LAN auf zwei Geräten mit Sicherung prüfen. Tageswechsel und Scanner mit mehreren Spielern testen.
2. Personalwege, vollständig zugestellte Ziele und Sitzplätze auf Sofas ergänzen. Unabhängige Warteschlangen mit eigener Abrechnung und Langzeitbalance prüfen.
3. Hände und ältere Innenräume weiter ausarbeiten, Nachtbeleuchtung und Bildrate auf echter Hardware prüfen. Lieferketten und Langzeittest bis Level 75 stehen aus.

## Archiv

# Übergabe Kiezkaffee Atelier 0.9.1 · Testversion

**Aktiver Branch** `cafe-weiterentwicklung` im Repository `kenjiicefn/spiel`. Basis der Änderungen ist `032261b` (0.9.0). Das Spiel liegt komplett unter `kiez-cafe`. Der Nutzer möchte alleine mit einem Assistenten weiterarbeiten, ohne zusätzliche Agenten.

## Auf einem anderen Account starten

Der Account braucht Zugriff auf das Repository. Für eine neue Arbeitskopie mit den Spieldateien genügen diese Befehle.

```bash
git clone --branch cafe-weiterentwicklung --single-branch --filter=blob:none --sparse https://github.com/kenjiicefn/spiel.git
cd spiel
git sparse-checkout set kiez-cafe
git log -1 --oneline
cd kiez-cafe
godot --editor --path projekt
```

Godot 4.7.2 Standard verwenden. Alternativ `projekt/project.godot` im Projektmanager importieren, dann F5. Im Hauptmenü öffnet Admin mit `KIEZ-088` das ungespeicherte Testcafé. Zusatzmöbel und Terminals im Wohnstudio kaufen und selbst aufstellen. Die Screenshots zeigen eingerichtete Testszenen.

**Spielstände sind lokal.** Unter Windows liegen sie normalerweise in `%APPDATA%/Godot/app_userdata/Kiezkaffee Atelier/`. Bei einem Rechnerwechsel das Verzeichnis separat sichern. Der GitHub-Stand enthält Code und Downloads, keine privaten Spielstände.

## Was 0.9.1 ergänzt

- `arbeitsplatz.gd` baut Büro und Kasse. Monitor mit Guthaben, Schichtumsatz, Vorräten und Uhrzeit, QWERTZ-Tasten mit Beschriftung, Maus und Kabel. Die bisherigen Interaktionen bleiben erhalten.
- `kanten.gd`, `crafts.gd`, `sight.gdshader` und `tailor.gdshader` übernehmen gemeinsam genutzte Geometrie, Materialklassen und Kleidung. Die Kantengeometrie greift bei kompakten Bauteilen. Die drei alten Themen sollen weiter funktionieren.
- `manufaktur.gd` und `wing.gd` ergänzen Maschinen, Backwaren, animierte Pressen, Aufzug, Galerie und Lager. `city.gd` enthält auch die neue Supermarktkasse. `teller.gd` und `guests.gd` zeigen am Tisch das Hauptprodukt aus 20 Modellen. Nach dem Essen bleibt Geschirr.
- `wohnstudio.gd`, `lounge.gd`, `bauen.gd` und `screens.gd` enthalten die zweite Designkollektion und die Lounge. Unter M → Wohnstudio → Möbel kaufen → Design → Lounge gibt es ID 14 Touch-Terminal, 15 Sofa, 16 Ecksofa, 17 Couchtisch und 18 Hocker. B aktiviert den Scanner, R dreht, E platziert, X lagert ein.
- Terminals kosten 2.400 € ab Level 30. Im Erdgeschoss Platz vor dem Display lassen. Zwei von drei Bestellungen laufen nach mindestens 2,5 Sekunden automatisch über die Karte, sobald alle Bestandteile fertig sind. Mehrere Terminals wechseln sich ab. Es gibt weiterhin eine gemeinsame Bestellwarteschlange. Die Küche braucht Zutaten und aktive Produktion. Die automatische Zahlung läuft in `betrieb.gd` ohne Sam-Lohn und ohne manuellen Bonus.
- E am Terminal öffnet eine eigene Bestellung für den Host. Sie verbraucht eine fertige Portion und den angezeigten Preis aus dem Cafébudget. Dafür gibt es 90 Sekunden lang 20 % mehr Lauftempo. `service.gd` ergänzt ältere Spielstände um `snack_until` und `kiosk_sales`.

## Prüfung und Auslieferung

Alle neun Linux-Headless-Tests bestanden. Wiederholen mit `bash tests/run.sh`. `modelle.gd` prüft die beiden Pressen, zwölf Maschinenrezepte, sieben Designmöbel und zwanzig Tischgerichte. `lounge.gd` prüft unter anderem die Levelsperre, Kauf, Platzierung, automatische Kartenzahlung, Eigenbestellung und Einlagerung. Sichtprüfung unter Linux mit Godot OpenGL-Kompatibilitätsrenderer. Die Windows-EXE wurde exportiert, das eingebettete PCK extrahiert und unter Linux gestartet. Archivintegrität und Projektdateien wurden geprüft. Windows und LAN stehen noch aus.

Die aktuellen Pakete liegen in `downloads/0.9.1/`. Das frühere Verzeichnis `windows/` enthält 0.6. Unter 0.9.0 im Hauptmenü **Update-ZIP öffnen** und die neue Windows-ZIP auswählen. Der Import braucht Schreibrechte. Nur vertrauenswürdige Pakete verwenden.

Für den nächsten Export passende Godot-Templates installieren. Versionsnummer in `project.godot`, `screens.gd`, `Anleitung.txt` und Versionsgrenze in `update.gd` gemeinsam anpassen. Aus `projekt` mit `godot --headless --export-release Windows /absoluter/Pfad/Atelier-0.9.2.exe` exportieren. Die ZIP enthält auf oberster Ebene die EXE mit eingebettetem PCK, `Version.txt` mit 0.9.2, `Atelier.sha256` mit dem SHA-256-Hexwert der EXE, Anleitung und beide Lizenztexte. Projektarchiv ohne .godot-Cache separat erstellen.

## Nächste Aufgaben in Reihenfolge

1. Windows x64 auf einem zweiten Rechner testen, inklusive Update 0.9.0 → 0.9.1, Sicherung und Laden eines echten Spielstands. LAN mit zwei gleichen Builds prüfen, besonders gleichzeitige Zahlung, Tageswechsel und Scanner.
2. Wege zu frei platzierten Terminals, Sofas und Tischen dynamisch planen. Feste Wegpunkte können bei dichter Einrichtung durch Möbel laufen. Ecksofas reservieren momentan ein Rechteck. Die Sofas sind platzierbare Deko, Gäste setzen sich bisher nur an Tische.
3. Terminal-Balance testen. Preis, Level 30, Quote und Laufbonus sind erste Designentscheidungen. Getrennte Warteschlangen, mehrere parallele Bestellungen und eigene Bestellung für LAN-Gäste sind offen.
4. 3D-Arbeit fortsetzen. Noch nicht jedes Einzelobjekt ist separat neu modelliert. Ältere Fassaden, Fahrzeuge, Gesichter, Hände, Laufanimationen und Materialübergänge prüfen. Performance auf schwächeren Grafikkarten messen. Bisher keine native 4K- oder FPS-Abnahme.
5. Maschinen frei verschiebbar machen und Zugang für Personal berücksichtigen. Langzeitbalance und eigenständige Lieferketten für die Bäckerei testen.

---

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
