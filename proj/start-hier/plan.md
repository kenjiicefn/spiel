# "Start hier" – Video für Neue (Plan, 2026-11-11, nichts gerendert)

Ziel: Neue Zuschauer verstehen die Serie in ca. 2:30 min (Maximallänge 150 s) und können bei Tag 7 einsteigen.

## Aufbau (ca. 330 gesprochene Wörter)
1. 0-10 s Hook: "Neu hier? 100 Tage, 3,47 Euro, eine Million. Und ihr entscheidet, was Max tut."
2. 10-30 s Spielregeln: Mamas Zettel (Rauswurf nach 100 Tagen), A/B in den Kommentaren, 1 Like = 1 €, 1 Follower = 5 €, 1 Share = 2 €, Spendenbox (Top-Kommentar wird gespendet).
3. 30-90 s Recap Tag 1 bis 6, je 8-10 s mit kurzem Clip:
   - Tag 1 Der Zettel (A: Opas Uhr)
   - Tag 2 Der Pfandleiher Hakan, Spendenbox startet (A: Mama anflehen)
   - Tag 3 Inflation, Harry Prime spendet 2 Bitcoin (B: Alles behalten)
   - Tag 4 Teil 1 Share-Regel, +136.202 €, Polizei, Wache, Harry droht (A: Namen sagen)
   - Tag 4 Teil 2 Bitcoin beschlagnahmt, Mama im Verhör, Hotel
   - Tag 5 Schaden im Haus 41.000 €, Köder-Chat, Maulwurf (A: Live-Falle)
   - Tag 6 Fangfrage, Voss ist der Maulwurf, Follower-Ziel
4. 90-130 s Rollen (je eine Zeile in der eigenen Stimme): Max, Mama, Hauptkommissar Brandt, Harry Prime, Voss, Leitstelle; Nebenfiguren Hakan, Oma, Marvin Millionär, Dieter, Karl die Zimmerpflanze; Spender (Rafufu674, Tim, Luca).
5. 130-150 s Stand heute (Konto, Follower 3.701/4.000) und Aufruf: Tag 7 = Live-Stream, A/B in die Kommentare, folgen, teilen.

## Umsetzung
- Clips Tag 1-3: aus dem Code als Bilderfolgen gerendert (Gewinner-Varianten: Tag 1 A, Tag 2 A, Tag 3 mit Intro "Mama anflehen"). Clips Tag 4-6: aus den fertigen Videos (tag-04-B, tag-04-T2c, tag-05-A, tag-06-A).
- Neue Rollen-Karte (Raster mit Namen und Einzeiler). Stimmen: Max erzählt, die Rollen sprechen je eine Zeile selbst.
- Untertitel nach dem Sound. Stimmen werden erst am Ende bei ElevenLabs erzeugt.

## UMGESETZT (2026-11-11) - Aenderungen gegenueber dem Plan
- Video: proj/tag-00/tag-00-S.mp4 (Kopie: start-hier.mp4 im Repo-Root), 133,1 s, 1080x1920. Befehl: python3 proj/src/sync.py 0 S (Skript: story.tag0, Stimmen/Ausrichtung in proj/tag-00/audio/S/).
- Spoiler-frei: kein Voss/Maulwurf, keine Drohung, kein Live-Stream, kein Follower-Ziel, keine aktuellen Zahlen (Punkt 5 "Stand heute" entfaellt, Voss aus den Rollen gestrichen).
- Rueckblick-Clips sind aus dem Code gerendert (render.prepare_clips, Clip-Feld rt=(tag, variante, timing)), ohne HUD und Untertitel. Nur Szenen ohne Spoiler-Inhalt.
- Neues Overlay "cast" (Rollen-Karte, overlays.card_cast/_icon), Shot-Flags "nohud" und "head" (Tag-Ueberschrift).
- Stimmen: Max erzaehlt, Mama/Brandt/Harry Prime/Leitstelle je eine kurze Zeile. Hakan, Oma, Marvin, Dieter, Karl und Spender nur von Max beschrieben (keine Stimmen vorhanden).
