# Blender-Quellen

Die Modelle sind in Metern angelegt. Den Ursprung beim Bearbeiten beibehalten. In Blender 4.3 jede Datei einzeln als GLB mit Y nach oben, angewandten Modifikatoren und demselben Namen in den Unterordner GLB exportieren. Die Arbeitskopien der GLBs bleiben lokal.

Im Verzeichnis kiez-cafe/projekt ausführen.

    godot --headless -s ../tests/stadt/modellimport.gd

Der Import bündelt die Geometrie nach Material, erhält die lokale Ausrichtung und speichert eigenständige Godot-Szenen. Die Sichtweite ist auf 65 Meter begrenzt.

## Eigene Einbauten der Marktläden
`marktladen.py` erzeugt Obstbank, Brotregal, Röst-Bar und Kaffeelager in Blender 4.3, `marktladen_import.gd` legt sie mit LODs unter `stadt/markt/` ab. Alle vier bleiben auf der alten Stellfläche von 0,77 × 5,17 m, Laufwege und Kollision sind unverändert. Vergleich (oben vorher, unten nachher): `vorschau/marktladen.jpg`.

## Brunnenwasser
`strahl.gdshader` biegt 21 durchscheinende Strahlen entlang ihrer Wurfbahn, `becken.gdshader` zeichnet Ringe an der Auftrefflinie. Vergleich (links vorher, rechts nachher): `vorschau/brunnen.jpg`.

## Kaufhäuser
Wohnwerk und Bauhof haben helle Decken, Eichenvertäfelung und je Podestreihe ein Abteilungsschild. Der Raumputz kommt aus `sight.gdshader` (kern). Vergleich (oben vorher, unten nachher): `vorschau/kaufhaus.jpg`.

## Bausatz der Stadt
Straße, Häuser, Bäume, Straßenmöbel, Marktläden, Depot, Kaufhäuser, Bus-Einbauten, Glas, Wasser und Niederschlag sind Blender-Modelle ohne Code-Grundformen. `strasse.py`, `laeden.py` und `fahrzeuge.py` bauen sie mit den Helfern aus `bausatz.py` (Meter, Farbe und Material als `hex/material`, `T/` und `S/` nehmen die Farbe der einzelnen Aufstellung an).

    KIEZ_OUT=/tmp/barista python ../tests/stadt/strasse.py [Name ...]
    KIEZ_OUT=/tmp/barista python ../tests/stadt/laeden.py [Name ...]
    KIEZ_OUT=/tmp/barista godot --headless -s ../tests/stadt/bausatz_import.gd -- Name ...
    KIEZ_OUT=/tmp/barista python ../tests/stadt/fahrzeuge.py
    KIEZ_OUT=/tmp/barista godot --headless -s ../tests/stadt/fahrzeuge_import.gd

`stadt/bausatz.gd` stellt die Modelle gebündelt auf, `bausatz.gd` im Testordner wacht darüber, dass keine Grundform in den Code zurückkehrt. Vergleich (oben vorher, unten nachher): `vorschau/bausatz.jpg`.

`drehsinn.gd` prüft, dass alle Flächen der Modelle nach außen zeigen.

## Depotgasse, Mosaik und Abteilungsbilder

`gasse.py` baut die Gassenseite der beiden äußeren Marktläden (`Hofseite`), den vereisten Marktbrunnen (`Eisbrunnen`) und die Tannen in den Kübeln (`Tannentopf`), beide nur im Winter zu sehen, dazu `Tulpenkiste`, `Sonnenblumen` und `Kuerbisecke` für die übrigen Jahreszeiten, die `Bluetengirlande` und die `Laubgirlande` am Café, Wimpelkette, Gassenlicht, Lastenrad, Kistenstapel, Klappschilder, das Dachgepäck des Kiezkuriers (`Kurierdach`) und das Mosaik um den Brunnen. Import wie die übrigen Baukastenmodelle:

    KIEZ_OUT=/tmp/barista python ../tests/stadt/gasse.py [Name ...]
    KIEZ_OUT=/tmp/barista godot --headless -s ../tests/stadt/bausatz_import.gd -- Name ...

Die zwölf Wandbilder der Möbelhäuser entstehen mit `relief` in `laeden.py`. Ein Modell darf höchstens 256 Farbtöne haben, sonst bricht der Import ab. Vergleich (oben vorher, unten nachher): `vorschau/gasse.jpg`.

## Westend, Laternen, Marktbilder

`gasse.py` baut zusätzlich Westschild (Bahnhofsschild mit Uhr und Blumenkästen an der Hochbahn) und Ampelkorb (Blumenkörbe an den Laternen). `laeden.py` setzt in Markttitel0 bis 2 je sechs Reliefbilder zum Angebot über die Regale (`marktbild`). `strasse.py` baut die Linden mit Ästen, Zweigen und Blättern am Zweig. `fahrzeuge.py` baut Doppelscheinwerfer, Stoßfänger, Scheibengummis und durchgehende Fugen.

Die Lieferkästen stehen 1,8 m neben den Ladentüren. `main.gd` (FRONT) und `interface/guide.gd` (GOALS) führen dieselben Punkte.

Links vorher, rechts nachher: `vorschau/runde_westend.jpg`.

## Ladenräume, Filiale, Kiezkurier, Gassenlicht

`auslagen.py` baut hinter je zwei Schaufenstern einen 1,85 m tiefen Ladenraum (Raum0 bis Raum2) mit Regalwand, Theke, Tür und Lampen. Offene Auslagen haben nur noch einen niedrigen Schirm. `Leer` steht in Häusern ohne Gewerbe, `Rueck` verdeckt die zwei Fenster vor dem echten Caféraum. `Miete` und `Filiale` gehören zum Laden im Westen, `stadt/filiale.gd` wechselt zwischen beiden. Erdgeschosskörper (`Blockganz`, `Blockhalb`) lassen vorn zwei Meter frei.

    KIEZ_OUT=/tmp/barista python ../tests/stadt/auslagen.py [Raum0 ...]
    KIEZ_OUT=/tmp/barista godot --headless -s ../tests/stadt/auslagen_import.gd -- Raum0 ...

`auslagen_zwei.py` baut zu jedem Gewerbe eine zweite Auslage (`Mode2`, `Buch2` …). Beide wechseln sich in den vier Fenstern eines Hauses ab. Gleicher Import.

`strasse.py` baut zu jeder Linde eine Fernfassung (`Baum0_fern` bis `Baum2_fern`, 8358 statt rund 24000 Dreiecke, ab 21 m) und eine Weitfassung (`Baum0_weit` bis `Baum2_weit`, 2168 Dreiecke, ab 48 m). `gasse.py` baut die Wandlaterne der Depotgasse. `fahrzeuge.py` rundet die Autodächer über der Regenrinne ab.

`stadt/kurier.gd` fährt den eigenen Lieferwagen aus der Depotgasse in den Verkehr und zurück. Tests: `kurier.gd` (Startzeit über `VERSATZ`), `fernbaum.gd`.

Links vorher, rechts nachher, unterste Reihe Filiale und Kiezkurier neu: `vorschau/runde_laeden.jpg`.

## Parkende Autos

`fahrzeuge.py` baut für die vier Stellplätze zusätzlich `Park1`, `Park2`, `Park3` und `Park5` mit eigener Vordertür auf der Gehwegseite (`front_door`), Sitz, Fußraum und Türverkleidung. `fahrzeuge_import.gd` speichert sie als `stadt/fahrzeuge/parkN.scn`. Am Steuer sitzt ein Fahrer, das Auto wartet auf seinen Gast.

`driver(k)` baut vier Personen (`Fahrer0` bis `Fahrer3`), `seat_of` verteilt sie auf die Autos. Nur die Personen neu bauen:

    KIEZ_OUT=/tmp/barista python ../tests/stadt/fahrzeuge.py Fahrer
    KIEZ_OUT=/tmp/barista godot --headless -s ../tests/stadt/fahrzeuge_import.gd -- Fahrer

## Jahreszeiten

`stadt/witterung.gd` meldet Jahreszeit und Schneefall an `Kit.season()`. `bausatz.gdshader` lässt damit im Frühling einen Teil der Bäume blühen, färbt die Kronen im Herbst, blendet das Laub im Winter aus und legt Schnee auf Flächen unter freiem Himmel; auf der Fahrbahn bleiben die Fahrspuren frei. Kronen erkennt der Shader am halben Alphawert der Farbe (`TREE` in `strassenraum.gd`), alle anderen Pflanzen bleiben unverändert.

`Blatt` ist das einzelne fallende Blatt (`blatt.gdshader`, `witterung.gd`). `strasse.py` baut dazu `Bluetenblatt0`, `Bluetenblatt1`, `Herbstlaub0`, `Herbstlaub1` (Laub um die Baumscheibe) und `Schneehaufen0`, `Schneehaufen1` (geräumter Schnee am Bordstein). Test: `jahreszeiten.gd`.

## Filialen von innen

`filialraeume.py` baut die sechs begehbaren Filialräume (`stadt/filialen/Raum0.res` bis `Raum5.res`), die Läden nebenan (`Raum6` Blumen Mira, `Raum7` Buchhaus, `Raum8` Plattenladen, `Raum9` Kino Nova), die Vase `Tischstrauss.res` und den Zug hinter den Fenstern des Bahnhofs (`Zug.res`) und den Film im Kino (`Filmtasse.res`, `Filmflamme.res`, Ablauf in `filialraum.gd`). Was vor den Fenstern liegt, baut `aussichten.py` (`Blick0` bis `Blick9`, Anleitung im Kopf der Datei), gezeichnet wird es mit `stadt/ausblick.gdshader`, das Tageszeit, Wetter und Jahreszeit übernimmt. Laufwege, Sitzplätze, Lampen und Arbeitsplätze schreibt das Skript als JSON neben das Modell; der Import legt sie als `plan` im Modell ab. Im Verzeichnis `kiez-cafe/projekt`:

    KIEZ_OUT=/tmp/barista python ../tests/stadt/filialraeume.py
    KIEZ_OUT=/tmp/barista KIEZ_DEST=res://stadt/filialen/ godot --headless -s ../tests/laden/einbau_import.gd -- Zug Raum0 Raum1 Raum2 Raum3 Raum4 Raum5 Raum6 Raum7 Raum8 Raum9 Hinweis Hinweisspitze Filmtasse Filmflamme Tischstrauss
    KIEZ_OUT=/tmp/barista godot --headless -s ../tests/stadt/filialraeume_import.gd

Vor der Theke jeder Filiale steht ihr eigenes Hausprodukt auf einem gedrechselten Ständer, sobald es gekauft ist (`Hausprodukt0` bis `Hausprodukt5`, Quelle `hausprodukte.py`, Plätze in `SHOW` von `stadt/filialraum.gd`).

An vollen Tagen baut eine eigene Filiale auf, wofür sie bezahlt hat: Kasperletheater, Schnellausgabe, Lernnacht, Konferenzservice, Picknickdecken oder Treffpunkt der Stadtführung (`Aktion0` bis `Aktion5`, Quelle `aktionen.py`, Plätze in `BUSY_SPOT` von `stadt/filialraum.gd`, Test `aktionen.gd`).

`Kette1` bis `Kette4` sind die Banner in der Farbe der eigenen Kette (`kettenbanner.py`, Plätze in `BANNER` von `stadt/filialraum.gd`).

Franchise-Partner bringen auf denselben Platz ein eigenes Stück mit (`Partner0` bis `Partner5`: Backstand der Familie Yildiz, Ladenwand von Gastro Hansen, Blumenkarren von Pia Sommer, Wachstumskurve von Lars Kern, Roller des Duos Ferrara, Schichtplan von Awa Diallo). Quelle `partnerstuecke.py`, Auswahl in `extra()` von `stadt/filialraum.gd`, Test `aktionen.gd`.

Eine Filiale mit zweiter Theke zeigt sie im Raum (`Theke0` bis `Theke5`: Waffeln, Brötchen, Suppen, Tee, Limonade, Torten), das große Café bekommt einen Tisch mehr (`Tisch0` bis `Tisch5`). Quelle `erweiterung.py`, Plätze in `GROWN` von `stadt/filialraum.gd`, Test `erweiterung.gd`.

`filialraum.gd` im Testordner prüft Wege, Aufgaben und die Fahrt hin und zurück.

`laeden.py` baut die drei Marktläden `Marktladen0` (Obsthof, Scheune), `Marktladen1` (Rösterei mit Trommelröster) und `Marktladen2` (Backstube mit Steinofen) sowie `Palette` für den Bauhof. `Marmeladenglas0` bis `2` und `Backglas` stehen dort auf den Wandregalen.

`laeden.py` baut mit `Markthalle` die Ausstattung des Feinkostgeschosses: Balken, Blattfries, hängende Schinken und Kräuter, Fliesenfeld unter der Probierinsel und das Käsefass. Der Standplatz des Fasses ist in `stadt/feinkost.gd` als Hindernis eingetragen.

## Zuhause

`wohnungen.py` baut die fünf Wohnungen (`stadt/wohnungen/Wohnung0.res` Kellerbude, `Wohnung1` Altbauzimmer, `Wohnung2` Loft, `Wohnung3` Stadthaus, `Wohnung4` Penthouse), den Blick aus ihren Fenstern (`Aussicht0` bis `Aussicht4`) und die Front des leerstehenden Ladens aus der Vorgeschichte (`Leerstand.res`). `wohnmoebel.py` baut die acht Möbelplätze in je vier Stufen (`Bett0` bis `Teppich3`), die 15 Extras, die drei Unordnungen (`Kleiderhaufen`, `Pizzastapel`, `Abwasch`), die Zeitung und die Keksdose. Ein Möbelstück steht mit dem Rücken auf z=0 und schaut nach +z. Der `plan` im Modell der Wohnung nennt die Plätze der acht Möbel (`slots`: x, z, Drehung), der Extras (`extras`: x, y, z, Drehung, mit Grundfläche in `foot`), der Unordnung (`mess`), der Tür (`out`) und die Stelle neben dem Bett (`start`). Eingerichtet wird in `stadt/wohnung.gd`, die Regeln stehen in `spielsystem/zuhause.gd`. Im Verzeichnis `kiez-cafe/projekt`:

    KIEZ_OUT=/tmp/barista python ../tests/stadt/wohnungen.py
    KIEZ_OUT=/tmp/barista python ../tests/stadt/wohnmoebel.py
    KIEZ_OUT=/tmp/barista KIEZ_DEST=res://stadt/wohnungen/ godot --headless -s ../tests/laden/einbau_import.gd -- Wohnung0 Bett0 ...
    KIEZ_OUT=/tmp/barista godot --headless -s ../tests/stadt/wohnungen_import.gd
    godot --headless -s ../tests/kern/schattennetz.gd -- res://stadt/wohnungen/Wohnung0.res ...
    godot --headless -s ../tests/kern/rueckseiten.gd -- res://stadt/wohnungen/Wohnung0.res ...

Auf der Matte an der Wohnungstür liegt ein Brief (`wohnmoebel.py Brief`), sobald `spielsystem/post.gd` einen bereithält.

`baustelle.py` baut die drei Stufen der Baustelle vor einer künftigen Filiale (`filialen/Bau1` bis `Bau3`), eine je bezahlter Etappe.

Angekündigte Ereignisse stehen wirklich auf der Straße: Buden zum Straßenfest und Weihnachtsmarkt, Filmteam, Reisebus, Baustelle, Jury und mehr. `stadt/schauplatz.gd` baut die Szene zur passenden Uhrzeit auf und wieder ab, je nach Entscheidung sieht sie anders aus. Modelle in `stadt/ereignisse/`, Quelle `ereignisse.py` (Aufruf im Kopf der Datei), Test `schauplatz.gd`.

Läuft eine Kampagne, hängt das beworbene Produkt in den Plakatrahmen an der Hauptstraße: `stadt/werbung.gd`, Quelle `werbung.py`, Test `werbung.gd`.

Erfolge stehen zu Hause als kleine Pokale in Bronze, Silber und Gold: `stadt/pokalwand.gd`, Quelle `pokale.py`, Test `pokalwand.gd`. Für jede Wohnung steht der Platz an der Wand in `PLACE`.

In der Depotgasse verkauft jeder kleine Laden etwas anderes: `Ladenbucht` aus `stadtrand.py`, Spielzeug, Uhren, Hüte, Seifen und Instrumente (`Ladenbucht1` bis `Ladenbucht5`) aus `ladenbuchten.py`. Einlesen mit `stadtrand_import.gd -- Name …`, Test `ladenzeile.gd`.
