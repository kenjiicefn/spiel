# Tag 3 v2: Stadion mit Kamerafahrt (Entwurf, wartet auf Freigabe)

## Idee
Statt fester Einzelbilder gibt es EIN Stadion (breite Weltkarte, ca. 3x Bildbreite + Tiefe). Die Kamera faehrt per Schwenk/Zoom von Ort zu Ort,
man sieht dauerhaft, wo alles liegt. Figuren, Bank, Block usw. stehen fest an ihrem Platz in der Welt.

## Orte im Stadion (Weltkarte)
- Mitte: Spielfeld mit Mittelkreis, Toren, Kartoffelacker-Look (spaeter Rasen)
- Hauptribuene (hinten, 3 Reihen, 110 Fans, 1. Reihe Mitte Sabines Schwiegermutter)
- Ultra-Block: EIGENER Block links hinter dem Tor, abgegrenzt, FCG-ULTRAS-Fahnen, Trommel, Toni, Max, Jonas
- Sprecherbank mit Mikro: seitlich an der Linie, Liam
- Spielerbank/Trainerzone: Ben, Ersatzbank, Bobby + Ahmad an der Leine
- Vereinsheim (Wellblech) rechts, davor freie Flaeche fuer die spaeteren Upgrades (Pommesbude, Flutlichter, Rasen als Markierungen)

## Kamerafahrt pro Szene
1. Totale (Drohne von oben rein): ganzes Stadion, Fans 67 -> 110, Zahlenkarten
2. Fahrt zum Vereinsheim/Kasse: Abrechnung, neue Teilen-Regel
3. Zoom auf Rob an der Linie: Trikot-Enthuellung (Karte bleibt als Einblendung), Kapitaenbinde
4. Schwenk zur Sprecherbank: Liam
5. Langer Schwenk nach links zum Ultra-Block: Toni, Max, Jonas mit Trommel, Fahnen, Block deutlich abgegrenzt
6. Schwenk ueber die Bank: Bobby, Ahmad
7. Hochziehen zur Totale mit Markierungen: Pommesbude / Rasen / Flutlichter stehen als Pfeile im Stadion, dann A/B/C-Abstimmung

## Audio
Vorhandene Stimme passt weitgehend (Reihenfolge bleibt). Neu aufnehmen (Texte kommen vorab):
- kurzer Einstieg "Willkommen im Stadion"-Satz zur Totale
- Satz beim Block: "Hier links: der Ultra-Block." / Sprecherbank: "Rechts an der Linie"
- Schluss-Satz zu den Markierungen im Stadion
Wenn du nichts neu aufnehmen willst, bleibt der Text wie er ist.

## Technik
- render.py: Welt-Canvas + Kamera-Keyframes (x, y, Zoom, Easing) pro Shot; Overlays/HUD/Untertitel bleiben im Bildschirmraum
- neue Weltkulisse in fcart.py (Stadion-Panorama), Block/Bank/Heim als feste Objekte
- Wird ab jetzt Standard fuer alle Folgen (siehe ANLEITUNG.md)
