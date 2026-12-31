# Tag 14 Plan (Comeback, 2026-12-31)

## Entscheidungen (Nutzer)
- Pause ansprechen, dann Rückblick, Regeln, Handlung. Abstimmung Tag 13 wurde nie ausgewertet: Max hat sie "verschlafen" und sucht selbst.
- Keine Abrechnung: keine Zahlen zu Tag 13. Konto bleibt **179.902,47 €**, Rauswurf 0 %. Zahlen von Tag 13 und 14 kommen in Tag 15 dazu.
- Apify am 31.12.: nur Follower gesamt (7.237), der gespeicherte Task liefert nur Videos der letzten 24 Stunden.
- Handlung: hohle Wand, Tresor, Mama um 3 Uhr nachts, Foto "Damals, Nr. 7" mit Brandt, Brandt klopft.
- Endkarte Folge 15: **A Brandt zur Rede stellen / B Tresor heimlich öffnen**.

## Technik
- Look 2: `src/art2.py` (Kunst, Cel-Shading, Mama als Figur), `src/look2.py` (Regie je Szene, HUD, Untertitel). Aktiv über `"look": 2` in story.py; alte Folgen bleiben unverändert.
- Stimmen: neues ElevenLabs-Konto, Max neu geklont. Mama und Brandt am 31.12. ebenfalls neu geklont (ab Tag 15). ElevenLabs-Zeitstempel liegen bis 0,25 s daneben: `src/cutfix.py` legt Schnitte und Wortzeiten an die echten Sprechpausen (läuft in `src/tts_ts.py` automatisch).
- Das Wort "Spielgeld" kommt auf Wunsch des Nutzers in den Videos nicht mehr vor.
- Untertitel nie tiefer als y = 1560 (TikTok-Leiste).
