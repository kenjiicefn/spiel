# Steam vorbereiten

Stand Januar 2027. Diese Datei sammelt alles, was ohne Steam-Konto vorbereitet werden kann. Es ist nichts eingereicht, bezahlt oder veröffentlicht. Vor dem Einreichen die Angaben bei Valve nachlesen, Gebühren und Fristen können sich ändern.

## Ablauf

1. Steamworks-Konto anlegen, Identität, Bank und Steuerangaben prüfen lassen. Das muss eine volljährige Person tun.
2. Gebühr von 100 US-Dollar je Spiel zahlen. Sie kommt ab 1.000 US-Dollar Umsatz zurück.
3. Shopseite ausfüllen und prüfen lassen, das dauert 1 bis 5 Werktage.
4. „Demnächst“-Seite mindestens zwei Wochen zeigen. Zwischen Zahlung und Veröffentlichung liegt eine Wartezeit von rund 30 Tagen.
5. Spieldateien hochladen, prüfen lassen, Preis festlegen, veröffentlichen.

## Shoptext Deutsch

**Kurzbeschreibung (höchstens 300 Zeichen)**
Du wohnst im Keller und steckst dein letztes Geld in einen leeren Laden im Berliner Kiez. Brüh Espresso, back Croissants, bediene Gäste und richte jeden Winkel selbst ein. Mach daraus eine eigene Kette und zieh bis ins Penthouse. Allein oder mit Freunden.

**Beschreibung**
Morgens um acht steht der erste Gast vor der Tür. Du mahlst Bohnen, triffst die perfekte Extraktion und kassierst. Danach entscheidest du, wie es weitergeht.

- **Selbst Hand anlegen:** Brühen, backen, grillen, kassieren, abräumen und wischen aus der Ich-Perspektive.
- **Dein Café:** Möbel, Geräte und Regale frei aufstellen. Wandfarben, Böden, Tapeten und Logo wählen.
- **Ein lebendiger Kiez:** Gäste kommen zu Fuß, mit dem Bus, mit dem Auto oder aus dem Laden nebenan. Supermarkt, Möbelhaus und Wochenmarkt liegen um die Ecke.
- **Ein Team, das mitdenkt:** Personal einstellen, schulen und im Schichtplan einteilen.
- **Jeden Tag etwas anderes:** Stromausfall, Straßenfest, Lebensmittelkontrolle oder Hochzeitsbestellung.
- **Vom Keller ins Penthouse:** Fünf Wohnungen kaufen und einrichten, mit Zockerecke, Dartscheibe und Flipper.
- **Eine eigene Kette:** Filialen in sechs Vierteln eröffnen, Partner aufnehmen und gegen die Konkurrenz bestehen.
- **Zusammen spielen:** Gemeinsames Café im lokalen Netz oder über einen privaten Server.

## Shoptext Englisch

**Short description**
You live in a basement and put your last savings into an empty shop in Berlin. Brew espresso, bake croissants, serve guests and furnish every corner yourself. Turn it into your own chain and move up to the penthouse. Play alone or with friends.

**Description**
At eight in the morning the first guest is at the door. You grind the beans, hit the perfect extraction and take the money. What happens next is up to you.

- **Hands on:** Brew, bake, grill, charge, clear tables and mop in first person.
- **Your café:** Place furniture, machines and shelves freely. Choose wall colours, floors, wallpaper and logo.
- **A living neighbourhood:** Guests arrive on foot, by bus, by car or from the shop next door. Supermarket, furniture store and weekly market are around the corner.
- **A team with a mind of its own:** Hire staff, train them and plan their shifts.
- **Something new every day:** Power cuts, street parties, food inspections or a wedding order.
- **From basement to penthouse:** Buy and furnish five homes, with a gaming corner, a dartboard and a pinball machine.
- **A chain of your own:** Open branches in six districts, take on partners and stand up to the competition.
- **Play together:** Share one café on the local network or through a private server.

## Angaben zu KI-Inhalten

Valve fragt im Formular, ob Inhalte mit KI erzeugt wurden. Das muss vollständig angegeben werden, der Text steht später auf der Shopseite.

- **Vorab erzeugt:** Programmcode, 3D-Modelle (per Blender-Skript), Texte, Übersetzung, Musik und Klänge sind mit KI-Werkzeugen entstanden.
- **Im laufenden Spiel erzeugt:** nichts.

Entwurf Englisch: *Program code, 3D models (built with Blender scripts), texts, the English translation, music and sound effects were created with the help of AI tools. The game does not generate any content while it is running.*

Vor dem Verkauf prüfen: Der ElevenLabs-Tarif, mit dem Musik und Klänge entstanden sind, muss die gewerbliche Nutzung erlauben.

## Altersfreigabe

Antworten für den Fragebogen: keine Gewalt, kein Blut, keine Schimpfwörter, keine sexuellen Inhalte, kein Glücksspiel, kein Alkohol, keine Drogen, keine Käufe im Spiel. Ladendiebe werden angesprochen, niemand wird verletzt. Mehrspieler nur mit Einladung, ohne Text- oder Sprachchat.

## Technik

| Punkt | Stand |
| --- | --- |
| Sprachen | Deutsch und Englisch, Umschalter im Hauptmenü und in den Einstellungen |
| System | Windows 64 Bit, OpenGL 3.3. Linux lässt sich exportieren, ist aber nicht getestet |
| Eingabe | Tastatur und Maus, Gamepad-Belegung vorhanden |
| Mindestanforderungen | Offen. Braucht Messwerte von echten Rechnern (F3 im Spiel) |
| Lizenzen | `projekt/Lizenzen.txt` und `projekt/Holz-Lizenz.txt` liegen jedem Paket bei |
| Steam-Fassung | Exportvorgabe „Steam“: ohne Admin-Zugang und ohne Update-Knopf, weil Steam selbst aktualisiert |

## Bilder und Trailer

Alle Bilder stammen aus dem Spiel. Das Logo ist ein Blender-Modell, die Quelle liegt in `tests/interface/steam_logo.py`. Die fertigen Dateien sind zu groß für das Repository und liegen beim Besitzer.

| Bild | Maße |
| --- | --- |
| Header | 920 × 430 |
| Kleine Kapsel | 462 × 174 |
| Hauptkapsel | 1232 × 706 |
| Hochkant | 748 × 896 |
| Bibliothek Kapsel und Header | 600 × 900 und 920 × 430 |
| Bibliothek Hero, ohne Text | 3840 × 1240 |
| Bibliothek Logo, durchsichtig | 1280 × 720 |
| Seitenhintergrund | 1438 × 810 |
| Symbole | 512 × 512 und 184 × 184 |
| Bildschirmfotos | 1920 × 1080 |
| Trailer deutsch und englisch | 1920 × 1080, 30 Bilder je Sekunde, H.264 |

Valve erlaubt auf den Kapseln nur Bild und Spielname, keine Zitate, Preise oder Werbesprüche.

## Noch offen

- Firmen- oder Künstlername für das Konto.
- Preis.
- Bilder und Trailer beim Einreichen noch einmal mit den Maßen im Steam-Formular vergleichen.
- Das Repository ist öffentlich und hat keine Lizenz. Vor einem Verkauf entscheiden, ob es privat wird.
- Der Onlinemodus braucht einen eigenen Server. Für Steam entweder dauerhaft betreiben oder auf Steam-Lobbys umstellen.
- Erfolge gibt es im Spiel bereits, die Verbindung zu Steam-Erfolgen erst mit Konto.
