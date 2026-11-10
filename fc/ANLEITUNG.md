# FC GRÄTSCHE – So geht's weiter

## Was du jetzt hast
| Datei | Inhalt |
|---|---|
| `profilbild/` | 2 Profilbilder (Max im Trikot / Vereinswappen), je quadratisch + runde Vorschau |
| `series-bible.md` | Konzept, Regeln, Figuren, Folgenplan Tag 1–10 |
| `tag-01/`, `tag-02/` (Variante A, B, C) | pro Folge: `script.md`, `elevenlabs/max.txt`, `sfx.txt`, `caption.txt` |
| `tag-0X/tag-0X_vorschau.mp4` | Fertig animiertes Video **ohne Ton**, 1080×1920, 30 fps |
| `ELEVENLABS_ALLE_TEXTE.md` | Alle Sprechtexte in einer Datei |

## Die Stimme (nur eine!)
**Max** – dieselbe Stimme wie bei „Obdachlos oder Millionär?“: junger Mann (19), schnell, begeistert, trocken-ironisch, spricht direkt in die Kamera.
Modell **Eleven v3**, `tag-01/elevenlabs/max.txt` komplett einfügen. Die Zeilen sind durch Leerzeilen getrennt, die Tags in `[eckigen Klammern]` sind Regieanweisungen.
Alle anderen Figuren (Sabine, Ömer, Kalle, Manni …) sprechen **nicht**, Max erzählt über sie.

## Ton ablegen
```
tag-01/audio/max.mp3
tag-01/audio/sfx/<zeitstempel>.mp3     (optional, Prompts stehen in tag-01/sfx.txt)
tag-01/audio/musik.mp3                 (optional)
```
Dann sag mir: **„Ton für Tag 1 liegt bereit.“** Ich schneide die Zeilen, synchronisiere Untertitel und Zahlen und rendere die fertige Folge mit Ton. Ohne eigene Effekte baue ich Platzhalter-Sounds (Pfiffe, Jubel, Kassen-Klingeln).

## Echte Zahlen für Tag 2
Tag 2 startet mit deiner **echten Follower-Zahl = Fan-Zahl** und deinen **echten Likes**. Trage sie in `community.json` ein (`"fans": {"2": 2500}`, `"likes": {"2": 7500}`) oder sag mir einfach: *„Tag 2: 3.412 Follower, 9.800 Likes, Top-Kommentar war …“*. Alle Texte, die Kasse (Likes × 1 € + Follower × 5 € + Fans × 3 € Eintritt) und die Tribüne passen sich an, dann rendere ich neu. **Tag 2 gibt es in 3 Varianten**: A = Trikots, B = Flutlicht, C = Stürmer, je nachdem, was in Tag 1 gewonnen hat. Lade immer die Variante hoch, die in den Kommentaren vorne lag. Das Abstimmungsergebnis in Prozent steht in `community.json` unter `vote1`. Die Bewerbungen (Trainer, Maskottchen, Kapitän) sind als Platzhalter besetzt (Manni, Spud, Kalle). Sag mir die echten Gewinner-Bewerbungen aus den Kommentaren, dann baue ich sie ein.

## Upload-Tipps
- Caption, Hashtags und angepinnter Kommentar stehen in `caption.txt`.
- **Poste jeden Tag zur selben Uhrzeit.** Die Serie lebt vom Rhythmus.
- Antworte auf die ersten Kommentare (gibt Reichweite) und pinne die Frage.
- Das Ergebnis der Abstimmung (A/B/C in Prozent) und den Top-Kommentar sagst du mir. Ich baue Tag 3 (3 Varianten).

## Befehle (falls du selbst rendern willst)
```
python fc/src/gen_docs.py        # Texte, SFX, Captions neu erzeugen
python fc/src/render.py 1        # Tag 1 Vorschau
python fc/src/render.py 2 A      # Tag 2 Variante A (B oder C analog)
python fc/src/render.py 2 --sheet   # Kontaktbogen zum Prüfen
python fc/src/profilbild.py      # Profilbilder neu
```

## Neue Regel ab Tag 3 (vom Nutzer)
Videos sollen wie ein echtes Stadion wirken: eine feste Stadion-Welt (Spielfeld, Tribuene, eigener Ultra-Block, Sprecherbank, Bank, Vereinsheim) mit Kamerabewegungen (Schwenk, Zoom, Totale), damit man sieht, wo alles liegt. Wenn dafuer neue Sprechtexte noetig sind, die Texte vorab liefern (nicht rendern, bis freigegeben). Gilt fuer alle kommenden Folgen. Plan: tag-03/plan-kamera.md

## Arbeitsablauf mit Apify und ElevenLabs (vom Nutzer, ab Tag 3)
Apify-Tasks (vom Nutzer angelegt):
- "FC Grätsche": holt Likes, Follower, Teilungen aus dem Video.
- "FC Grätsche All": holt die Kommentare (wer kommt ins Team, wer macht was, was wird neu aus den Kommentaren, Top-Kommentar).
ElevenLabs ist verbunden: Stimme Max ist schon da, nur Text einfuegen, Stimme erzeugen, Video rendern und dem Nutzer geben.
STRIKTE REGEL: Apify abfragen, Stimme erzeugen (Credits!) und rendern NUR auf Zeichen des Nutzers. Reihenfolge: 1) Daten holen (auf Zeichen), 2) Story mit dem Nutzer absprechen, 3) Stimme in ElevenLabs erzeugen (auf Zeichen), 4) ein Video rendern, 5) Video dem Nutzer geben. Alles nur nach Absprache.
