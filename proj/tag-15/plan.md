# Tag 15 Plan (Das Foto im Tresor, 2027-01-01)

## Entscheidungen (Nutzer)
- Abstimmung Tag 14: **B gewinnt (69 %, A 31 %, 16 Stimmen)**: Tresor heimlich öffnen.
- Abrechnung nur Comeback-Video: 94 Likes = 94, 4 neue Follower (7.237 → 7.241) = 20, 21 Shares = 42, 988 Aufrufe = 1.976, zusammen **+2.132 €**. Konto 179.902,47 → **182.034,47 €**, Rauswurf 0 %. Tag 13 ist nicht enthalten.
- Handlung: Brandt um 3 Uhr nachts an der Tür, Max wimmelt ihn ab. Mama knackt den Tresor mit dem Kochtopf. Foto von vor 19 Jahren: Mama, Brandt, Baby Max. Rückseite: "Für meinen Sohn. B."
- Endkarte Folge 16: **A Mama muss alles erzählen / B Sofort rüber zu Brandt**.

## Technik
- Szenen in `src/look15.py` (IDs oa bis om), Grundlage bleibt `src/look2.py`. `konto_to` lässt das Konto im HUD hochzählen.
- Untertitel ab Tag 15 schmaler und weiter links: rechts liegen die TikTok-Knöpfe.
- `src/sync.py`: ab Tag 15 werden leise Zeilen angehoben (`level`), Mama ohne Nebenraum-Klang.
- Tonspur beim Einsetzen per ffmpeg begrenzt: `volume=1.8dB, alimiter=limit=0.66, lowpass=16000`, AAC 256k (-15,4 LUFS, Spitze -2,9 dB).
