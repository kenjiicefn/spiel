# OBDACHLOS ODER MILLIONÄR? – Serien-Bibel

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
