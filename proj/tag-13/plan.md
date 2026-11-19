# Tag 13 Plan (Nachts in der Wohnung, 2026-11-19)

## Entscheidungen (Nutzer)
- Abstimmung Tag 12: **A (Einweihungsfest geben) gewinnt**; Karte nur "A hat gewonnen", keine Stimmenzahl.
- Nur Variante A (tag-13-A.mp4). Spielgeld/Comic, keine Aufrufe zu Geschenken/Spenden, keine Top-Kommentar-Spende, gewaltfrei.
- Stimmen: ElevenLabs eleven_v4 (max, mama, beamter = Brandt), eine Variante, keine Neugenerierung, ca. 1.250 Zeichen. Der Einbrecher hat keine Stimme (Geraeusche, Zettel).
- Spannung: Cold Open nachts (Herzklopfen, Taschenlampenkegel, Schatten), hartes Cut auf Hook-Karte "SO SPIELST DU MIT" (4 Regeln, Max erklaert sie), kurze Mitte-Erklaerung (Weg zur Million, A/B im Kommentar).

## Zahlen (Nutzer, abgetippt aus TikTok; nur Tag-12-Video, Apify nicht aufgerufen)
- 579 Aufrufe x 2 = 1.158; 69 Likes = 69; 32 Shares x 2 = 64; 0 neue Follower (Gesamtzahl gesunken 7.623 -> 7.589): keine Follower-Zeile
- Abrechnung gesamt **+1.291**; Konto 178.611,47 -> **179.902,47**; keine Ausgaben in dieser Folge
- Rauswurf-Risiko 0 %.

## Ablauf (Ziel ca. 120 s, Ergebnis 91,3 s; ElevenLabs verbraucht: 1.246 Zeichen, eine Fassung; weitere Dialogzeilen wurden nicht erzeugt)
1. Cold Open Nacht (9,4 s): Max liegt wach, Knarren, Lichtkegel, Einbrecher-Schatten; Cut.
2. Hook-Karte "SO SPIELST DU MIT": 1 Like = 1 EUR, 1 Follower = 5 EUR, 1 Share = 2 EUR, 1 Aufruf = 2 EUR (Max spricht sie).
3. Rueckblick (rt-Clips Tag 12: Moebelhaus, Abend, Brandt), ca. 7 s.
4. Abrechnungskarte +1.291 (Likes, Shares, Aufrufe), Konto 179.902.
5. Mitte-Erklaerung (Weg zur Million, liken/folgen/teilen/ansehen, A/B per Kommentar).
6. Einbruch: Max schleicht, Mama schlaeft, Brandt klopft und fluestert, Taschenlampe, Einbrecher (ohne Stimme) flieht ueber den Balkon.
7. Zettel "Ich weiss, was in der Wohnung ist." (Brandt: "Der kommt wieder, Max."), Mama wacht auf, Cliffhanger.
8. Endkarte Folge 14: **A: Die Polizei rufen / B: Selbst nachsehen, was er gesucht hat**.

## Technik
- Neue Kulisse `nacht` (gfx.py), neue Karten `rules4`, `weg`, Szenen-Overlays `nacht_cold`, `nacht_stellen`, `zzz` (overlays.py, Figuren in nacht.py), neue SFX (sfx.py), `tag13()` in story.py, get() um 13 erweitert, next=14.
