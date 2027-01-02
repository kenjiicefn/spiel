# Tag 16 Plan (Mein Vater, der Polizist, 2027-01-02)

## Entscheidungen (Nutzer)
- Abstimmung Tag 15: **A gewinnt** (Mama muss alles erzählen), keine Prozente genannt.
- Abrechnung nur Tag 15: 34 Likes = 34, 12 Shares = 24, 513 Aufrufe = 1.026, zusammen **+1.084 €**. Konto 182.034,47 → **183.118,47 €**, Rauswurf 0 %. Follower 7.241 → 7.228, im Video nicht erwähnt.
- Handlung: **Brandt ist Max' Vater.** Er war junger Polizist, jagte eine Bande und verschwand vor 19 Jahren, um Mama und Max zu schützen. Zettel unter der Tür: 100.000 € bis morgen, sonst erfahren alle das Geheimnis. Die Bande hat sie gefunden.
- Endkarte Folge 17: **A 100.000 € zahlen / B Falle stellen**. Bei A muss Tag 17 die 100.000 € abziehen.

## Technik
- Szenen in `src/look16.py` (IDs pa bis pl). Neues Mama-Gesicht "sad", `young_mama(sad=True)`.
- Tonspur beim Einsetzen begrenzt: `volume=2.8dB, alimiter=limit=0.66, lowpass=16000`, AAC 256k.
