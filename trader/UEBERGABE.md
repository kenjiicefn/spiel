# TRADER oder OBDACHLOS? – Übergabe (Comic-Serie, Tag 1 fertig)

Alles Spielgeld, alle Werte erfunden, **kein Finanzrat**. Footer im Bild: „COMIC · SPIELGELD · KEIN FINANZRAT · KI-STIMME“. Keine Geschenk-Aufforderungen, keine echten Coins/Marken/Broker.

## Serie
Nico (19, dunkler Hoodie, Kopfhörer, Handy mit App „KursRakete“) hat 47,30 € Spielgeld, Vermieterin Frau Kessler gibt 100 Tage für 1.260 € Rückstand. Ziel: 2.000.000 € (Multimillionär). Community entscheidet jeden Trade per A/B in den Kommentaren.
Story-Geld je Folge: Like 1 €, Kommentar 2 €, Teilen 5 €, Follower 10 €. Jede Folge beginnt mit Abrechnung der Vorfolge, endet mit A/B. Max. 150 s. Plan: `folgenplan.md` (4 Akte). Nebenfiguren: Frau Kessler, Deniz (Kumpel, ab Tag 2), Marco Moon (Guru).
Stimmen (ElevenLabs, Modell `eleven_v4`): Nico = „Max“, Kessler = „Mama“, Guru = „Harry Prime“ (IDs in `src/voices.py`).

## Tag 1 sofort neu bauen (ohne Credits, Stimmen liegen bei)
```bash
pip install -r requirements.txt     # plus ffmpeg im PATH
cd src && python render.py --video  # -> tag-01/tag-01.mp4 (ca. 4 Min, 4 Kerne)
```
Schriften: Inter (Linux `/usr/share/fonts/opentype/inter/`) und DejaVu Mono. Auf Windows/Mac Pfade in `src/art.py` (`_FONTS`) anpassen.

## Ordner
```
src/art.py        Figuren (Nico, Kessler, Guru) und Kulissen (room, hall, plain)
src/render.py     Overlays, HUD, Untertitel, Ton-Mix, Video   (--frame 12.5 | --sheet | --video)
src/voice.py      ElevenLabs-Aufnahme mit Zeitstempeln (nur fehlende Zeilen)
src/voices.py     Stimmen-IDs
src/daymod.py     Tag wählen:  TAG=2 python render.py ...
src/days/d01.py   Tag 1: LINES (Sprechtexte), SHOTS (Szenen), OPTS (A/B-Karten), START/GOAL
tag-01/           script.md, audio/ (mp3 + Zeitstempel je Zeile), tag-01.mp4
folgenplan.md     100-Tage-Plan
```

## Neue Folge (Tag N) – Ablauf
1. Vom Nutzer holen: Zahlen der Vorfolge (Likes, Kommentare, Teilen, neue Follower), Abstimmungsergebnis A/B (Prozent, Stimmen). Nichts selbst abrufen.
2. `src/days/dNN.py` aus `d01.py` kopieren, `TAG = N`. Anpassen: `START` (Konto/Rauswurf vom Ende der Vorfolge), `LINES`, `SHOTS`, `OPTS`.
   - Folge beginnt mit Abrechnung (Rechenkarte als neues Overlay in `render.py`), dann Szenen, am Ende A/B-Karte (`poll`) + `endcard`.
   - Zahlen in den Sprechtexten **ausgeschrieben** („siebenundvierzig Euro dreißig“), Untertitel (`cap`) mit Ziffern, `*Wort*` = Hervorhebung. Regie-Tags wie `[nervous]`, `[whispers]`, `[excited]`, `[fast]`, `[sighs]`.
   - Shot-Felder: `bg` (room|hall|plain), `lines`, `actors` (nico|kessler: x, y in Bildkoordinaten, pose, face, scale, crop), `ov` (Overlays, Zeit = Sekunden ab Shot-Start oder `("zeile", offset)` bzw. `("zeile", "@Wort")` = Zeitpunkt des Wortes), `hud` (Änderungen `{"konto":..,"rw":..}`), `sfx`, `cam`, `shake`.
   - Neue Overlay-Arten: Bild-Funktion `img_xyz()` in `render.py` schreiben und in `draw_overlays` einhängen. Neue Kulissen in `art.py` (`BGS`). Figuren-Posen: nico `idle|phone|head|up`, kessler `hold|point`; Gesichter `neutral|worry|shock|joy|smirk|angry`.
3. **Vor dem Aufnehmen dem Nutzer die Sprechtexte mit Zeichenzahl zeigen und auf Ja warten** (1 Zeichen = 1 Credit, nur eine Variante).
4. Stimmen: `TAG=N python voice.py` (Schlüssel für api.elevenlabs.io nie in Dateien/Chats; vorhanden = wird übersprungen). Einzelne Zeile neu: mp3+json löschen, `python voice.py ID`.
5. Prüfen: `TAG=N python render.py --sheet` (Standbilder aller Szenen), dann `--video`. Länge ≤ 150 s, `python render.py` ohne Argument zeigt Zeitplan.
6. Caption, Hashtags, angepinnter Kommentar in `tag-NN/script.md`, TikTok-Hinweis „Comic · Spielgeld · kein Finanzrat · KI-Stimme“ (KI-Stimme in TikTok zusätzlich kennzeichnen).
7. Nach jedem Schritt kurzer Stand, Antworten auf Deutsch, locker, kurz. Der Nutzer duzt und diktiert.

## Ehrliche Grenzen
Keine Garantie gegen TikTok-Einschränkungen. Video wurde nur über Standbilder geprüft; Klang/Lippensync vor dem Upload anhören. Keine Spracherkennungs-Kontrolle der Clips (kein Whisper installiert).

## Startprompt für den Kollegen (Claude Code)
> Entpacke die ZIP. Lies `UEBERGABE.md` und `folgenplan.md`. Baue zuerst Tag 1 neu (`python src/render.py --video`) und zeig mir ein Standbild. Dann machen wir Tag 2: Ich gebe dir gleich Abstimmungsergebnis und Zahlen. Schreib mir erst Skript und Sprechtexte mit Zeichenzahl und warte auf mein Ja, bevor du Stimmen aufnimmst oder renderst.
