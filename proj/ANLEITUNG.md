# So geht's weiter (Phase B: Ton)

## Was du jetzt hast
| Datei | Inhalt |
|---|---|
| `series-bible.md` | Konzept, Figuren, Geld-Regeln (Like 1 €, Follower 5 €), 100-Tage-Bogen |
| `tag-01/ … tag-03/` | pro Folge: `script.md`, `elevenlabs/*.txt`, `sfx.txt`, `caption.txt` |
| `tag-0X/tag-0X[-A/-B]_vorschau.mp4` | Fertig animierte Videos **ohne Ton**, 1080×1920, 30 fps |

Tag 2 und Tag 3 gibt es je in **Variante A und B**, passend zur Wahl am Ende der Vorfolge.
Lade immer die Variante hoch, die in den Kommentaren gewonnen hat.
Die Umfrage-Prozente am Anfang von Tag 2/3 sind Platzhalter. Sag mir die echten Zahlen, dann rendere ich neu.

## Ton erzeugen (ElevenLabs)
1. **Max:** Modell *Eleven v3*, Datei `elevenlabs/max.txt` komplett einfügen. Die Zeilen sind durch Leerzeilen getrennt. Die Tags in `[eckigen Klammern]` sind Regieanweisungen.
2. **Mama:** `elevenlabs/mama.txt`, andere Stimme (Frau, streng).
3. **Nebenrollen:** `elevenlabs/neben*.txt`, jede Zeile einzeln, jeweils eine passende Stimme. Zeilen mit `#` dienen nur als Beschreibung und werden nicht mitgesprochen.
4. **SFX:** `sfx.txt`. Jede Zeile ist ein Prompt für *Sound Effects* in ElevenLabs. Der Zeitstempel zeigt, wann der Effekt im Video startet.
5. **Musik:** Der Musik-Prompt steht am Ende von `sfx.txt`.

## Dateien ablegen
```
tag-01/audio/max.mp3   mama.mp3   neben_01.mp3 …   (nur wenn es die Rolle in der Folge gibt)
tag-01/audio/sfx/<zeitstempel>.mp3   (z. B. 00-08.6.mp3)
tag-01/audio/musik.mp3
```
Dann sag mir einfach: **"Ton für Tag 1 liegt bereit."** Ich schneide die Stimmen auf die Zeilen, synchronisiere Untertitel, Mund und Zahlen und rendere die finale Folge mit Ton.

## Upload-Tipps
- Caption, Hashtags und angepinnter Kommentar stehen in `caption*.txt`.
- Poste jeden Tag zur selben Uhrzeit. Die Serie lebt vom Rhythmus.
