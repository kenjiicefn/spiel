# STAND FÜR DEN NEUEN CHAT – Obdachlos oder Millionär?

**Anweisung an Claude:** Lies diese ganze Datei. Mach genau dort weiter, wo die Serie steht (Tag 4). Antworte auf Deutsch, locker und direkt, der Nutzer duzt und diktiert. Erst schreiben (Plan, Sprechtexte, TikTok-Text), nicht rendern. Wenn der Nutzer zusätzlich die ZIP-Datei `tiktok-story-uebergabe.zip` anhängt und du Code ausführen kannst, kannst du damit auch Standbilder und Videos bauen (Anleitung in Teil 1).

---

# TEIL 1: ÜBERGABE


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
---

# TEIL 2: SERIENPLAN (series-bible.md)


## Pitch
Max (19) hat 3,47 € auf dem Konto, einen Minijob (538 €) und eine Mutter, die ihm gerade einen Zettel aufs Bett gelegt hat:
**Ab dem 1. zahlst du 400 € Miete. Sonst stehen deine Koffer vor der Tür.**
Max hat **100 Tage**, um aus fast nichts **eine Million Euro** zu machen. Schafft er es nicht, ist er obdachlos.
Jede Folge: ein Geld-Problem, absurde Lösungen, Cliffhanger, **A oder B**. Die Zuschauer entscheiden.

## Das Wichtigste: die Geld-Regeln
| Phase | Einnahmen |
|---|---|
| **ab Tag 1 (in Folge 1 verkündet)** | **1 Like = 1 €** und **1 Follower = 5 €**, dazu Max' echte Deals (Verkäufe, Flips, Jobs) |
| Buchung | Die Likes und Follower einer Folge landen zu Beginn der nächsten auf Max' Konto ("Ihr habt mir 1.267 € gegeben") |
| Rechnung für die Million | 200.000 Follower = 1.000.000 €, oder 1 Mio. Likes, oder eine Mischung |

Die End-Card jeder Folge trägt die Regel als Fußzeile ("1 LIKE = 1 € · 1 FOLLOWER = 5 €"). In Tag 3 kommt sie als Erinnerung noch einmal groß.

**Echte Zahlen, automatisch:** `python src/track.py` liest Likes (Video der Vorfolge) und Follower (Account) von TikTok und schreibt sie in `community.json`. Jede Folge beginnt mit der **Abrechnungskarte** ("18 Likes × 1 € + 10 Follower × 5 € = +68 €") und zählt das Konto hoch. Alle Beträge und Sprechtexte der Folge rechnen sich daraus neu. Der Rückkauf-Preis von Opas Uhr (Tag 2, Hakan) gleicht den Bonus aus, damit die Folge weiter bei 395,47 € endet (Lücke 4,53 €). Bereits ausgezahlte Follower werden mit `track.py --lock <tag>` eingefroren, damit sie nicht doppelt zählen.

## Die Spendenbox (ab Tag 2)
Ab Tag 2 kann die Community Max auf **drei Wegen** helfen. Ablauf immer gleich: Zuschauer schreiben in die Kommentare, Max reagiert zu Beginn der nächsten Folge ("Ihr habt gespendet: …").

| Spende | Was passiert | Wirkung in der Story |
|---|---|---|
| 💸 **Geld** | Kommentar wie „Ich spende Max 1.000 €"; der Top-Kommentar wird gespendet (eigene Zeile in der Abrechnungskarte) | Konto steigt sofort |
| 🎁 **Gegenstände** | Max packt aus (Unboxing-Moment, Sticker "SETUP LEVEL ↑") | Setup wird besser = bessere Videos = mehr Likes/Follower (siehe Upgrade-Leiter) |
| 💼 **Jobangebote** | Kommentar "JOB: …" bzw. Angebote von Nebenfiguren; Max entscheidet per A/B, ob er annimmt | Mehr Gehalt pro Monat, wächst mit dem Kontostand (siehe Job-Leiter) |

**So funktioniert die Spende (Kommentar-Spiel, kein echtes Geld):** Zuschauer schreiben in die Kommentare, was sie Max spenden, z. B. „Ich spende Max 1.000 €", „Ich schenke dir ein Mikro" oder „Job als Lagerhelfer, 1.400 €". **Der Top-Kommentar** (du sagst mir Bescheid, welcher es ist) wird in der nächsten Folge gespendet: Max liest ihn vor, die Abrechnungskarte bekommt eine Spendenzeile, das Konto steigt, das Gerät steht im Zimmer oder das Jobangebot wird zum A/B-Moment.

**Danach in der Folge:** 1) Max liest den Top-Kommentar mit Namen vor. 2) Kasse/Setup/Job wird umgesetzt. 3) Die Folge wird mit dem neuen Kontostand zusammengeführt, damit A/B weiter konvergiert (große Spenden wie 1.000 € verändern den Rest der Folge, das plane ich dann passend).

### Upgrade-Leiter (Gegenstands-Spenden)
| Level | Setup | Sichtbar im Video |
|---|---|---|
| 1 | Pappkarton, Handy (Start) | wie jetzt |
| 2 | Mikrofon | Mikro vor dem Mund, Ton-Gag "endlich kein Karton-Hall" |
| 3 | Ringlicht + Greenscreen | Hintergrund wird heller |
| 4 | Gaming-Laptop | Schnitt-Gag "Rendern in 5 statt 50 Stunden" |
| 5 | Kamera + Stativ | Max' Zimmer sieht aus wie ein echtes Studio |
| 6 | Studio im Keller (Mama gibt den Raum frei) | Finale-Setup |

### Job-Leiter (Jobangebote, abhängig vom Konto)
| Ab Konto | Angebot | Gehalt / Monat |
|---|---|---|
| Start | Pizza-Minijob | 538 € |
| ab ca. 1.000 € | Lieferdienst-Fahrer (Teilzeit) | ~900 € |
| ab ca. 5.000 € | Verkäufer im Elektromarkt | ~1.400 € |
| ab ca. 20.000 € | Social-Media-Praktikum bei einer Agentur | ~1.800 € |
| ab ca. 50.000 € | Junior-Creator-Manager | ~2.800 € |
| ab ca. 200.000 € | Eigene Firma "MAX MEDIA" | offen |

Jedes Angebot ist ein A/B-Moment ("Annehmen" gegen "Weiter streamen") und verschiebt den Rauswurf-Balken: ein sicherer Job beruhigt Mama, kostet aber Zeit für Videos.

## HUD (immer sichtbar, oben)
- **Gold-Karte links:** TAG X VON 100 · KONTO (große Zahl) · Fortschrittsbalken "ZIEL 1.000.000 €"
- **Magenta-Karte rechts:** RAUSWURF % (0 % = Mama entspannt, 100 % = Koffer vor der Tür, Game over)
- **Ab Tag 2:** Abrechnungskarte am Folgenanfang (Likes, Follower, Spenden). Optional später: Mini-Anzeige **SETUP LEVEL 1–6** im HUD

## Figuren
- **Max (19):** Gelbe Beanie mit Bommel, Hoodie in Lila, Ausbildung abgebrochen, Minijob Pizza-Lieferant. Ich-Erzähler, redet direkt in die Kamera. Panisch, schlagfertig, dramatisch.
- **Mama:** nie sichtbar. Nur Stimme aus dem Off, Silhouette in der Tür, Post-its. Streng, trocken, liebt Max heimlich. (Schlüsselsatz für das Finale.)
- **Nebenfiguren (nur Stimme):** Hakan (Pfandleiher), Marvin Millionär (Online-Coach/Scam), Gerda 74 (kauft Sofas), Oma (schenkt und petzt), Dieter_89 (Kleinanzeigen-Feilscher), Karl (Zimmerpflanze, Running Gag).
- **Running Gags:** Mamas Zettel · Koffer an der Tür · Dieter_89 feilscht bei allem · Karl die Zimmerpflanze · "Mathe war nie mein Fach" · Die Zahl "4,53 €".

## Stimmen-Casting (ElevenLabs)
- **Max:** Stimme "jung, männlich, energetisch, deutsch". v3-Tags [nervous] [sighs] [whispers] [laughs] [shouting] [sarcastic] [deadpan].
- **Mama:** "Frau, 45–50, streng, laut, deutsch". Immer aus dem Off. Nur [shouting] und trocken.
- **Nebenrollen:** je eine Zeile, jeweils eigene Stimme (siehe `elevenlabs/neben*.txt`).

## Ton & Sound
- **Musikbett:** Comedy-Lo-Fi, 100 BPM, leise (−22 dB).
- **SFX pro Beat:** Kassen-Cha-Ching bei Gewinn, Posaunen-Wah-wah bei Verlust, Whoosh bei Karten, Bass-Drop beim Titel. Siehe `sfx*.txt` pro Folge mit Zeitstempeln.
- **Untertitel:** immer an, große Outline-Schrift, Schlüsselwörter in Gold/Pink.

## Konvergenz-Regel (damit die Story nie auseinanderläuft)
- Jede Wahl ändert nur den Start der nächsten Folge (ca. 20 s).
- Danach greifen beide Pfade in denselben Fixpunkt: **Konto und Rauswurf werden im Verlauf der Folge zusammengeführt** (z. B. Tag 2: beide Intros enden beim gleichen Kontostand, aktuell 113,47 €; das ist 15,47 € + Community-Bonus + 30 €).
- Für jede Folge gibt es zwei fertig gerenderte Varianten (A / B). Du lädst die der Mehrheits-Antwort hoch. Die Umfrage-Prozentzahlen am Anfang sind Platzhalter und werden vor dem Upload mit den echten Zahlen aus den Kommentaren ersetzt.

## Der 100-Tage-Bogen
1. **Akt 1 – Überleben (Tag 1–10):** Miete bezahlen, Flipping, erste Verkäufe, der Deal mit der Community, **Spendenbox startet (Tag 2)**, erste Gegenstands-Spende (Mikrofon, Level 2). Mama-Level pendelt zwischen 40 und 70 %.
2. **Akt 2 – Die Community zahlt (Tag 11–40):** Likes, Follower und Spenden werden Gehalt. Erster Viral-Clip (Mama-Stimme als Meme). Erste 10.000 €. **Setup-Level 3–4**, erste Jobangebote (Lieferdienst, Elektromarkt). Neider, Fake-Manager, Abmahnung.
3. **Midpoint (Tag 50):** 100.000 € auf dem Konto. Mama erkennt, dass es echt ist, und will plötzlich Prozente. **Setup-Level 5**, Agentur-Angebote.
4. **Akt 3 – Absturz (Tag 51–85):** Konto-Sperre, Finanzamt, Streit mit Mama, eine Nacht im Auto ("Obdachlos-Test"), Rivale kopiert das Format. Eine "Spende" entpuppt sich als Falle (Fake-Spender will Gegenleistung). Jobangebote werden zur Versuchung: sicherer Job gegen Traum.
5. **Finale (Tag 86–100):** Der große Livestream-Tag. Letzte Hürde: Wetten, Verträge, Mamas Geheimnis (sie hat Max' Konto die ganze Zeit heimlich aufgefüllt, als "Miete" für sich beiseite gelegt, und gibt alles zurück).
   - **Ende A:** Max knackt die Million. Mama gesteht und umarmt ihn. Die Koffer bleiben im Flur.
   - **Ende B:** Max verfehlt die Million knapp. Mama wirft ihn "raus" und eröffnet ihm ein Büro im Keller.


## Die Bitcoin-Spende (Ende Tag 3, Auftakt Tag 4)
Der Top-Kommentar der Spendenbox: **jemand spendet Max 2 Bitcoin** (zum aktuellen Kurs ca. 136.000 €; der Kurs wird bei jedem `track.py`-Lauf aktualisiert, Daten in `community.json`, Eintrag `bitcoin`). Das wäre fast ein Siebtel der Million auf einmal, deshalb gibt es einen Haken: **Die Wallet ist "heiß"**. Das Geld stammt aus einem Verbrechen, die Polizei (BKA) beobachtet die Wallet.

**Ankündigung:** am Ende von Tag 3 (Karte "TOP-KOMMENTAR: KRYPTO_KEVIN, ICH SPENDE MAX 2 BITCOIN", dann "≈ 136.202 €", dann rote Warnung "WALLET WIRD VON DER POLIZEI BEOBACHTET"). Der Spendername ist ein Platzhalter und wird durch den echten Namen aus den Kommentaren ersetzt (`community.json` → `bitcoin.spender_cap` / `spender_sprech`).

**A/B am Ende von Tag 3:**
| | A: Melden & Finderlohn (legal) | B: Alles behalten (riskant) |
|---|---|---|
| Geld | Finderlohn nach dem Muster 5 % bis 500 €, 3 % darüber (ca. 4.100 €) | +136.000 € sofort |
| Risiko | keins, Mama ist stolz (Rauswurf 50 % → 40 %) | Polizei beobachtet Max (Rauswurf 50 % → 80 %, bleibt unter 100 %) |

**Rauswurf-Verlauf Tag 3 (beide Varianten enden bei 50 %):** Start 50 % (A, Mama anflehen) bzw. 75 % (B, Oma) → Mamas Inflation: 70 % (Sticker +20 % bzw. −5 %) → Mama schaut sich die Zahlen an: 50 % (Sticker −20 %). So ist bei Option B (+30 %) noch Luft nach oben.

**Konvergenz in Tag 4:** Beide Wege müssen im selben Kontostand zusammenlaufen.
- **A:** Polizei lobt Max, Finderlohn +4.100 €. Mama sprachlos.
- **B:** Max gibt kurz Geld aus (Gag), dann klingelt die Polizei, das Geld wird beschlagnahmt. Max behält als "Gnadenfrist" nur denselben Betrag wie in A, Rauswurf-Balken bleibt höher (+30 %).
Danach läuft Tag 4 in beiden Varianten gleich weiter (Minijob-Entscheidung, die bisher am Ende von Tag 3 stand, rutscht auf Tag 5).

## Wie es weitergeht (Folgenplan Tag 2–10)
| Tag | Inhalt | Spenden / Community |
|---|---|---|
| **2** (A hat gewonnen: 67 Stimmen, 67 %) | Abstimmung (echt), Opas Uhr für 30 € verkauft, Mama verlangt sie zurück, **Abrechnung Tag 1: 145 Likes + 60 Follower = +445 €**, Spendenbox, Rückkauf der Uhr (95 €), Lücke 4,53 € | Spendenbox: Geld, Gegenstände, Jobangebote (Top-Kommentar wird gespendet) |
| **3** (A hat gewonnen: 648 Stimmen, 73 %) | Mama anflehen (Hausarbeit, Konto 0 €), Inflation (Miete 500 €), **Abrechnung Tag 2: 731 Likes + 259 Follower = +2.026 €**, Dank für 14.000 Aufrufe, Regel-Erinnerung, Mama schaut hin (Rauswurf 50 %), **Bitcoin-Spende von HxrryPrime** und A/B (melden oder behalten). Ende: Konto 2.026 €, Rauswurf 50 % |
| **4** | Folge der Bitcoin-Entscheidung (siehe oben, A und B laufen zusammen); erstes Paket: **Mikrofon-Spende (Setup Level 2)**, Unboxing | Gegenstände werden Teil der Handlung |
| **5** | Minijob-Entscheidung (kündigen oder behalten) und Max' erster viraler Moment (Pizza-Lieferung geht schief, Kunde filmt) | Likes-Welle, Konto-Sprung |
| **6** | **Kevin Management** (Scam-Vertrag, 90 % Anteil) | Erstes Jobangebot per Kommentar, Max zögert |
| **7** | Wochenbilanz: Konto, Follower, Setup-Level; Mama will Zahlen sehen | Community-Wahl: was soll als Nächstes gespendet werden? |
| **8** | Erstes echtes Jobangebot (Lieferdienst) als A/B | Job-Leiter beginnt |
| **9** | Neider-Kommentare und Hater, Dieter_89 feilscht um Max' Setup | Spende von Dieter (aus Versehen großzügig) |
| **10** | Zwischenfinale Akt 1: Max schafft die Miete aus eigener Kraft, Rauswurf-Balken fällt | Meilenstein-Karte: "10 Tage, X Likes, Y Follower, Z Spenden" |

**Regeln für jede neue Folge:** 1) `python src/auto.py <tag>` holt die echten Zahlen. 2) Abrechnungskarte am Anfang. 3) Spenden aus den Kommentaren nennt der Nutzer, ich trage sie ein. 4) A/B-Ergebnis nennt der Nutzer. 5) Konvergenz: beide Varianten enden im selben Kontostand.
---

# TEIL 3: ZAHLEN (community.json)

```json
{
  "account": "obdachlosodermillion",
  "videos": {
    "1": {
      "url": "https://www.tiktok.com/@obdachlosodermillion/video/7705528725600800032",
      "likes": 177,
      "plays": 1254
    },
    "2": {
      "url": "",
      "likes": 731,
      "plays": 14000
    }
  },
  "followers_total": 319,
  "locked": {
    "2": {
      "likes": 145,
      "followers": 60
    },
    "3": {
      "likes": 731,
      "followers": 259
    }
  },
  "stand": "von Hand gesetzt 2026-11-08 18:07",
  "bitcoin": {
    "anzahl": 2,
    "kurs_eur": 68101,
    "spender_cap": "HXRRYPRIMEE",
    "spender_sprech": "Harry Prime",
    "stand": "gemessen 2026-11-08 15:44",
    "spender_name": "HxrryPrime"
  }
}
```

---

# TEIL 4: TAG 3 (zuletzt veröffentlicht), Sprechtexte und TikTok-Text

## Max (21 Zeilen)

```
[sarcastic] Ihr habt entschieden. Mal wieder.

Tag drei von hundert. Ich hab noch genau einen Plan. [whispers] Und der hat mit euch zu tun.

[desperate] Mama, bitte. Ich mach alles. Ich zahl den Rest nächsten Monat.

Deal. Konto: null Euro.

[deadpan] Inflation. In meiner Küche.

Hundert Euro mehr. Für dasselbe Zimmer. Mit demselben Schimmel.

Gehalt: fünfhundertachtunddreißig. Miete: fünfhundert. Übrig: achtunddreißig Euro. Ich brauche keinen Plan B.

[whispers] Ich brauche euch.

[excited] Zum Glück hab ich euch! Gestern habt ihr geliefert: siebenhunderteinunddreißig Likes und zweihundertneunundfünfzig Follower.

Das sind zweitausendsechsundzwanzig Euro. Konto: zweitausendsechsundzwanzig Euro.

Und vierzehntausend Aufrufe! [warmly] Danke für euren Support. Ihr seid verrückt.

Ihr schaut mir gerade zu. Ihr seid mein Gehalt. Zur Erinnerung: [excited] Ein Like ist ein Euro. Ein Follower sind fünf Euro.

[whispers] Mama, das ist mein Beruf.

Ihr bezahlt meine Miete. Mit Daumen und Herzchen.

Zweihunderttausend Follower. Das ist eine Million. [sighs] Wir fangen bei null an.

Eine Million Likes gehen auch. Oder eine Mischung. Hauptsache, ihr bleibt dran.

[nervous] Moment. Ich habe den Top-Kommentar gelesen. Harry Prime schreibt: Ich spende Max zwei Bitcoin.

Zwei Bitcoin. Das sind etwa einhundertsechsunddreißigtausend Euro.

[whispers] Aber die Wallet ist heiß. Das Geld stammt aus einem Verbrechen, und die Polizei beobachtet sie.

Nehme ich es, steht bald die Polizei vor unserer Tür. [nervous] Und Mama schmeißt mich endgültig raus.

Melden und Finderlohn kassieren. Oder alles nehmen und beten. Ihr entscheidet.
```

## Mama (4 Zeilen)

```
Drei Wochen Hausarbeit. Bad, Fenster, Keller.

Nächsten Monat sind es fünfhundert Euro. Inflation.

[firm] Das ist doch kein Beruf!

[firm] Na gut. Zeig mir die Zahlen.
```

## TikTok-Text und angepinnter Kommentar

```
CAPTION:
Tag 3: HxrryPrime spendet Max 2 Bitcoin (ca. 136.202 €), aber die Wallet ist heiß. Melden oder behalten? Danke für 14.000 Aufrufe! 👇 A oder B

HASHTAGS:
#storytime #comic #deutsch #duentscheidest #millionär #obdachlos #bitcoin #fyp

ANGEPINNTER KOMMENTAR:
A = Melden & Finderlohn 👮  |  B = Alles behalten 💰 — schreib A oder B!  |  Spendenbox: Top-Kommentar wird gespendet!
```

---

# TEIL 5: DAS MUSS DER NUTZER IM NEUEN CHAT SAGEN

1. Link zum Tag-3-Video
2. Endergebnis der Abstimmung von Tag 3 (Stimmen und Prozent; zuletzt führte B = Alles behalten)
3. Top-Kommentar der Spendenbox von Tag 3 (Name und Wortlaut)
4. Neue Likes und Follower seit Tag 3
5. Antworten auf die zwei offenen Fragen zu Tag 4 (siehe Abschnitt 3 in Teil 1)

Daraus baust du: Rechnung (Bonus = Likes + 5 × neue Follower), Tag-4-Sprechtexte für Max und Mama (Zahlen in Wörtern ausgeschrieben, ElevenLabs-Audio-Tags in eckigen Klammern wie [excited], [whispers], [nervous]), TikTok-Text mit Hashtags, angepinnten Kommentar.

---
## Nachtrag (Tag 4 Teil 2 gerendert, Tag 5 in Planung)
- Teil 2 (`tag-04/tag-04-T2.mp4`, 208 s) kam schwach an. **Neue Regel: Maximallänge 150 s, jede Folge beginnt mit kurzem Rückblick.**
- Plan für Tag 5: `tag-05/plan.md`.
- Teil 2 ist im Code `story.tag4_t2()` (Variante `T2`), Audio in `tag-04/audio/T2/`, Ausrichtung `align-T2.json`. Untertitel-Timing kommt aus der Stimme (`sync.energy_wt`), nicht aus Whisper.
- Voices: max, beamter (Brandt), mama, leitstelle, harry.
- Vorgabe: Untertitel werden aus dem Sound getaktet (sync.energy_wt), nicht nur nach Wortlänge.

---
## Nachtrag: Stimmen jetzt automatisch (ElevenLabs-MCP-Konnektor)
- Die 5 Stimmen wurden neu angelegt (`voices.json`): Max, Mama, Brandt (Datei-Key `beamter`), Harry Prime, Leitstelle. Die Stimme heißt im Workspace bewusst einfach **Max**, weil der Nutzer sie auch anderswo nutzt.
- **Ablauf ab jetzt ohne Zutun des Nutzers:** Texte pro Stimme (eine Datei pro Stimme, Zeilen durch Leerzeilen getrennt, ElevenLabs-Tags in eckigen Klammern) mit `creative_generate_speech` (Modell `eleven_v4`, `voice_id` aus `voices.json`) erzeugen, mit `creative_get_flow_run_status` abwarten, MP3 von `elevenlabsusercontent.com` laden (Host ist im Environment freigegeben), nach `tag-XX/audio/<datei>.mp3` legen, mit Whisper (sherpa-onnx) gegenprüfen, dann `align-*.json` bauen und rendern.
- Nur bei Story-Fragen (Abstimmung, Zahlen, Entscheidungen) beim Nutzer nachfragen.

## Nachtrag: Zahlen automatisch holen (Apify)
- `python src/apify_stats.py` holt Follower, Aufrufe, Likes, Shares und Kommentare aller letzten Videos per Apify (Actor clockworks/tiktok-scraper) und schreibt sie in `community.json` (`followers_total`, `stats`). Der Apify-Token liegt als Netzwerk-Secret im Cloud-Environment, nicht im Code. Kosten pro Abruf sind gering.
- Workflow ab jetzt: erst Story mit dem Nutzer planen (Nutzer wird kurz abgefragt), dann Zahlen per Apify holen, ganz am Ende Stimmen selbst per ElevenLabs erzeugen (`voices.json`, Modell eleven_v4, **eine Variante** `generations_count=1`) und rendern. Alle ElevenLabs-Modelle kosten pro Zeichen gleich viel (ca. 1 Credit), die Ersparnis kommt von nur einer Variante.
- Tag 5 ist online (nicht neu vertonen). Tag 6 wird gemeinsam geplant.
- Apify ist verbunden (Netzwerk-Secret im Environment). Nutzungslimit schonen: **pro Session einmal abrufen** (am Planungsanfang), `apify_stats.py` bricht ohne `--force` ab, wenn der letzte Abruf unter 6 h her ist.
- Apify-Task des Nutzers: **obdachlosodermillion** (ID eObRk61acrWHiF172, nur Videos der letzten 24 h, 100 Ergebnisse). Ein zweiter Task "streamerobdachlos" (zwei Accounts) existiert, wird nicht genutzt. Die anderen Tasks im Account (affenland, fcgraetsche) gehoeren zu anderen Projekten: nicht anfassen.
- **Der Abruf läuft nur auf ausdrückliches Kommando des Nutzers** ("Ja, hol die Zahlen"). Reihenfolge jeder Folge: 1. Story mit dem Nutzer absprechen, 2. Nutzer fragen, ob die Zahlen geholt werden duerfen, 3. Apify-Abruf, 4. Stimmen per ElevenLabs, 5. Video rendern.

## IMMER (Nutzer-Regel)
Untertitel muessen IMMER exakt an die Stimmen angepasst sein (Timing nach dem Sound, sync.energy_wt / Whisper-Check). Vor jedem Export pruefen, dass Text und Sprechzeit zusammenpassen.
