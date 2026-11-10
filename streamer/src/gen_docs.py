# -*- coding: utf-8 -*-
"""Schreibt tag-XX/script.md, elevenlabs/*.txt, sfx.txt, caption.txt aus story.py.  Aufruf: python src/gen_docs.py 1"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
import story
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))


def main(n):
    ep = story.get(n); d = os.path.join(ROOT, f"tag-{n:02d}"); os.makedirs(os.path.join(d, "elevenlabs"), exist_ok=True)
    md = [f"# {story.SERIES} · Tag {n}: {ep['title']}", f"**Hook:** {ep['hook']}", ""]
    per = {}
    nlines = 0
    for i, sh in enumerate(ep["shots"], 1):
        md.append(f"## Szene {i} · `stills/{sh['still']}.png` · Konto {sh['konto']:.2f} € · Rauswurf in {sh['tage']} Tagen")
        md.append(f"*Bild:* {sh['what']}")
        for ln in sh["lines"]:
            nlines += 1
            md.append(f"- **{ln['who'].upper()}** ({nlines:02d}): {ln['say']}  \n  Untertitel: `{ln['cap']}`")
            per.setdefault(story.VOICES[ln["who"]][0], []).append((nlines, ln["who"], ln["say"]))
        md.append("")
    open(os.path.join(d, "script.md"), "w", encoding="utf-8").write("\n".join(md))
    for f, rows in per.items():
        with open(os.path.join(d, "elevenlabs", f + ".txt"), "w", encoding="utf-8") as fh:
            fh.write(f"# {story.SERIES} Tag {n} · Stimme: {f} · jede Zeile einzeln erzeugen, Datei-Nummer = Zeilen-Nr.\n\n")
            for k, who, say in rows:
                fh.write(f"# Zeile {k:02d} ({who})\n{say}\n\n")
    sfx = ["# Soundeffekte (ElevenLabs Sound Effects). Zeit = Beginn in der Szene; 'lX' = ab Zeile X der Szene.\n"]
    for i, sh in enumerate(ep["shots"], 1):
        for t, p in sh["sfx"]:
            sfx.append(f"Szene {i:02d} @ {t}: {p}")
    sfx.append("\nMUSIK: " + ep["musik"])
    open(os.path.join(d, "sfx.txt"), "w", encoding="utf-8").write("\n".join(sfx))
    open(os.path.join(d, "caption.txt"), "w", encoding="utf-8").write(ep["caption"] + "\n\nANGEPINNTER KOMMENTAR:\n" + ep["pinned"] + "\n")
    words = sum(len(l["say"].split()) for s in ep["shots"] for l in s["lines"])
    print(f"Tag {n}: {len(ep['shots'])} Szenen, {nlines} Zeilen, ca. {words} Wörter (~{words/2.6:.0f} s Sprechzeit)")


if __name__ == "__main__":
    main(int(sys.argv[1]) if len(sys.argv) > 1 else 1)
