# OBDACHLOS ODER MILLIONÄR? – Übergabe für einen neuen Chat

Stand: 2026-11-08 (abends). Diese Datei enthält alles, was ein neuer Chat (oder ein Claude Code in der Cloud) braucht, um ohne den Original-PC weiterzumachen.

## 1. Worum es geht
TikTok-Comic-Serie **„Obdachlos oder Millionär?"** (@obdachlosodermillion) im Stil von „Million oder Knast". Max (19, gelbe Beanie, lila Hoodie) hat 100 Tage, um aus 3,47 € eine Million zu machen, sonst wirft Mama ihn raus. Jede Folge endet mit einer **A/B-Abstimmung in den Kommentaren**; die Mehrheit bestimmt die nächste Folge.

**Geld-Regel:** 1 Like = 1 €, 1 Follower = 5 €. Bonus für Folge N = Likes des Videos N−1 + 5 × neue Follower seit der letzten Abrechnung. Die Folge beginnt mit einer Abrechnungskarte.
**Spendenbox (ab Tag 2):** Zuschauer schreiben in die Kommentare, was sie Max spenden (Geld, Gegenstände, Jobangebote). Der **Top-Kommentar** wird in der nächsten Folge gespendet. Kein echtes Geld, reines Kommentar-Spiel.
Details, Figuren, Leitern (Setup-Level, Job-Leiter) und der 100-Tage-Bogen stehen in `series-bible.md`.

## 2. Bisheriger Verlauf
| Tag | Inhalt | Ergebnis der Abstimmung |
|---|---|---|
| 1 | Zettel, Miete 400 €, Sneaker verkauft, Regel verkündet | **A** (Opas Uhr verkaufen), 67 Stimmen, 67 % |
| 2 | Opas Uhr für 30 € verkauft, Mama verlangt sie zurück, Abrechnung (145 Likes + 60 Follower = +445 €), Spendenbox, Rückkauf der Uhr (95 €), Lücke 4,53 € | **A** (Mama anflehen), 648 Stimmen, 73 % |
| 3 | Mama anflehen (Hausarbeit), Inflation, Abrechnung (731 Likes + 259 Follower = +2.026 €), Dank für 14.000 Aufrufe, Mama schaut hin, **HxrryPrime spendet 2 Bitcoin (ca. 136.200 €), aber die Wallet ist heiß** | läuft gerade; **B (Alles behalten)** liegt vorn, endgültiges Ergebnis kommt vom Nutzer |

**Stand am Ende von Tag 3:** Konto **2.026,00 €**, Rauswurf-Balken **50 %**.
**Bitcoin-Entscheidung:** A = Melden & Finderlohn (ca. 4.100 €, Rauswurf −10 %), B = Alles behalten (+136.000 € sofort, Polizei-Risiko, Rauswurf +30 %, also 80 %).

## 3. Plan für Tag 4 (B gewinnt; vom Nutzer noch nicht bestätigt)
1. Rückblick: „Ihr habt abgestimmt: Alles behalten." + echte Zahlen + Abrechnungskarte (Likes/Follower von Tag 3).
2. Der Bitcoin kommt an: Konto springt auf ca. 138.000 € + Abrechnung. Max rechnet vor, was er bezahlen könnte.
3. Euphorie: Max wechselt einen kleinen Teil in Euro, kauft Mikro und Ringlicht (Setup-Level 2–3). Mama: „Woher kommt das Geld?"
4. Schwarzer Lieferwagen, Herr Brandt meldet ihn, es klingelt: zwei Beamte („Wir müssen über die Wallet reden."). Rauswurf 80 %.
5. Der Rest der Bitcoin wird beschlagnahmt, das Konto gesperrt. Ein Beamter: „Hätten Sie gemeldet, wären es 4.100 € Finderlohn gewesen." Max behält nur das gekaufte Setup.
6. Mama: „Freitag ist Miete. 500 Euro." (Konto gesperrt, Rauswurf bleibt 80 %.)
7. A/B am Ende: Wie kommt Max an die 500 €? **A: erstes Jobangebot annehmen (Lieferdienst)** oder **B: das neue Setup wieder verkaufen**.
Danach Tag 5: Minijob-Entscheidung und erster viraler Moment (Pizza-Lieferung geht schief).
**Offen (Nutzer entscheidet):** Soll die Polizei alles beschlagnahmen oder darf Max etwas behalten? Passt das Ende mit Job gegen Setup-Verkauf?

## 4. Was der Nutzer pro Folge liefert
1. Link zum letzten TikTok-Video (für Likes, Aufrufe)
2. Abstimmungsergebnis (Stimmenzahl und Prozent)
3. Top-Kommentar der Spendenbox (Name und Wortlaut)
4. Dann nimmt er die ElevenLabs-Stimmen auf und schickt die MP3s.

## 5. Arbeitsregeln (wichtig)
- **Erst schreiben, spät rendern.** Der Nutzer will Nutzungslimit sparen: Texte und Standbilder zuerst, Video erst, wenn die Stimmen-MP3s da sind.
- **Nicht kürzen**, wenn der Nutzer es nicht verlangt (Tag 3 ist ca. 2 Minuten lang).
- Der Nutzer duzt, schreibt umgangssprachlich und per Sprachdiktat (Tippfehler wie „Dings"). Antworten auf Deutsch, direkt, ohne Floskeln.
- Voice-Casting (ElevenLabs): **Max** = Stimme „DEUTSCHLAND AN DIE FRONT", **Mama** = „MANDY MIT DIE GUTE GÖT" (Nebenraum-Effekt wird beim Rendern drübergelegt), **Hakan/Nebenrollen** = „mandy der geile mann".
- Die Zahlen immer in Wörtern für die Sprechtexte (`numwords.py`), Untertitel mit Ziffern.

## 6. Projektstruktur
```
story.py        eine Quelle für Skripte, ElevenLabs-Texte, SFX und Render (tag1(), tag2(), tag3() …)
timeline.py     Zeiten pro Szene, Wort-Anker "l{i}#{k}"
render.py       Bilder (Pillow) -> MP4 (ffmpeg); --frame/--sheet für Standbilder
sync.py         Stimmen-MP3 + align-A.json -> Whisper -> Audio-Spur -> fertiges Video
sfx.py          Soundeffekte (synthetisch)
track.py        Likes/Follower/Bitcoin-Kurs holen -> community.json
auto.py         Tracking + Texte + Render in einem Schritt
gen_docs.py     schreibt tag-0X/script, elevenlabs/*.txt, caption
community.json  echte Zahlen (Likes, Follower, eingefrorene Auszahlungen, Bitcoin)
tag-0X/audio/   Stimmen-MP3s, align-A.json (Zeilen-Zeiten), timing-A.json
```
**Befehle** (im Projektordner):
```
python src/track.py                      Zahlen holen (Kurs, Likes, Follower)
python src/track.py --set <tag> <likes> <follower_gesamt>   von Hand setzen
python src/track.py --lock <tag>         Auszahlung einfrieren
python src/gen_docs.py                   Texte neu schreiben
python src/render.py 4 B --sheet         Standbilder aller Szenen
python src/render.py 4 B --frame 25.0    ein Standbild
python src/sync.py 4 B                   fertiges Video mit Stimmen
```
Ein neuer Tag = neue Funktion `tag4(variant)` in `story.py` (Vorlage: `tag3`) + Eintrag in `JOBS`.

## 7. Was wo geht
| Umgebung | Texte, Plan, Zahlen | Standbilder | fertiges Video | TikTok-Zahlen holen |
|---|---|---|---|---|
| Normaler Chat (Handy) | ja | nur mit Code-Ausführung | meist nein (kein ffmpeg/Whisper, langsam) | nein (Nutzer nennt die Zahlen) |
| Claude Code in der Cloud (mit GitHub-Repo) | ja | ja | ja | meist ja |
| Original-PC | ja | ja | ja | ja |
Das fertige Video (Whisper + ffmpeg, ca. 120 s Material) ist die rechenintensive Stelle; im Zweifel am PC rendern.

## 8. Startprompt für den neuen Chat
Kopiere das in einen neuen Claude-Chat und hänge die ZIP-Datei an:

> Ich mache die TikTok-Serie „Obdachlos oder Millionär?". Lies `UEBERGABE.md` und `series-bible.md` aus der ZIP-Datei und mach dort weiter, wo wir waren. Bau mir Tag 4 nach dem Plan in der Übergabe. Ich gebe dir gleich Link, Abstimmungsergebnis und Top-Kommentar. Erst schreiben, nicht rendern, nur Standbilder und ElevenLabs-Texte, bis ich die Stimmen schicke.
