# Arbeitsregeln (mit dem Nutzer abgesprochen, 2026-11-10)

1. **Erst fragen, dann bauen.** Vor jeder neuen Folge fragt Claude nach: A/B-Ergebnis, Zahlen, Top-Kommentar, Richtung der Story.
2. **Nichts vorher erzeugen.** Keine Stimmen (ElevenLabs), keine Standbilder, kein Render, bevor Skript und Story vom Nutzer freigegeben sind. Erlaubt vorher: Plan, Sprechtexte, Gliederung.
3. **Erst ganz am Ende:** Stimmen selbst über den ElevenLabs-Connector erzeugen (Max = Stimme „DEUTSCHLAND AN DIE FRONT", Nebenrollen: neue Stimmen per Voice Design, vorher Vorschau-Zeile und Beschreibung mit dem Nutzer abstimmen), dann rendern.
4. **Zahlen** (Likes, Kommentare, Teilen, Follower) kommen vom Nutzer, optional später per Apify-Anbindung.
5. Credits sparen: keine Generierung wiederholen, vorher `estimate_only`.

## Ablauf pro Folge (vom Nutzer festgelegt)
1. Story mit dem Nutzer absprechen.
2. **Nur auf Kommando des Nutzers:** Zahlen abrufen (Apify-Task „Streamer obdachlos", Daten daraus nutzen: Likes, Kommentare, Teilen, Follower, A/B-Umfrage, Top-Kommentar).
3. Stimmen mit ElevenLabs erzeugen (Max-Stimme des Nutzers, Nebenrollen per Voice Design).
4. Alles rendern, fertiges Video an den Nutzer zum Hochladen.
Nichts davon läuft automatisch, immer erst auf „los" des Nutzers.
