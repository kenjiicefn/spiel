# -*- coding: utf-8 -*-
"""Alles in einem: aktuelle TikTok-Zahlen holen -> Texte neu erzeugen -> Vorschau-Videos rendern.

  python src/auto.py 2            Tag 2 (A und B) mit den aktuellen Zahlen
  python src/auto.py 2 --no-render   nur Zahlen + Texte (ElevenLabs-Dateien)
"""
import os
import subprocess
import sys

SRC = os.path.dirname(os.path.abspath(__file__))
PY = sys.executable


def run(*args):
    print(">", " ".join(args))
    subprocess.run([PY, *args], cwd=os.path.dirname(SRC), check=True)


def main():
    tag = int(sys.argv[1])
    try:
        run(os.path.join(SRC, "track.py"))
    except subprocess.CalledProcessError:
        print("! Tracking fehlgeschlagen - nehme die zuletzt gespeicherten Zahlen aus community.json")
    run(os.path.join(SRC, "gen_docs.py"))
    if "--no-render" in sys.argv:
        return
    for (t, v) in ((tag, "A"), (tag, "B")):
        run(os.path.join(SRC, "render.py"), str(t), v)


if __name__ == "__main__":
    main()
