# STREAMER ODER OBDACHLOS? (neuer TikTok-Kanal)

Max (19) hat die Schule geschmissen, 47,50 € übrig, ein Mini-Setup und 7 Tage bis zur Kaution. Die Community entscheidet per A/B – und zahlt per Like (1 €), Kommentar (2 €), Teilen (5 €), Follower (10 €). Ziel: **2.000.000 € in 100 Tagen**.

| Datei | Inhalt |
|---|---|
| `konzept.md` | Serien-Bibel: Pitch, Geld-Regeln, Figuren, Leitern, Look, Folgenaufbau, Ton |
| `folgenplan.md` | Tag 1–10 im Detail mit A/B, Akt 2–4 als Bogen |
| `tag-01/` | `script.md`, `elevenlabs/*.txt`, `sfx.txt`, `caption.txt`, `stills/` (12 Standbilder + `_uebersicht.png`) |
| `design/` | Charakterbogen, Farbpalette, Profilbild |
| `src/` | `story.py` (eine Quelle), `gen_docs.py` (Texte), `stills.py` (Standbilder), `gfx.py` (Max & Zeichen-Grundlagen) |
| `community.json` | Zahlen pro Folge (Likes, Kommentare, Teilen, Follower, Spende) |

```
pip install pillow
python src/gen_docs.py 1      # Texte neu schreiben
python src/stills.py 1        # Standbilder Tag 1
python src/stills.py design   # Charakterbogen, Farben, Profilbild
```
Stand: Plan + Tag-1-Texte + Standbilder fertig. **Noch nicht gerendert** (wartet auf dein Go und die ElevenLabs-MP3s in `tag-01/audio/`).
