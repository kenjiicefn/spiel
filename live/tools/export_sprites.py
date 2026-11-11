# -*- coding: utf-8 -*-
"""Exportiert Max-Sprites (Stimmungen x Mund zu/auf) und Mama-Tuer aus der Serien-Pipeline (proj/src) als PNG fuer das Overlay.
  python tools/export_sprites.py
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.abspath(os.path.join(HERE, "..", "..", "proj", "src"))
sys.path.insert(0, SRC)
import gfx, overlays  # noqa: E402
from PIL import Image  # noqa: E402

OUT = os.path.abspath(os.path.join(HERE, "..", "public", "sprites"))
os.makedirs(OUT, exist_ok=True)
MOODS = {"idle": ("idle", "smug"), "joy": ("armsup", "joy"), "shock": ("handshead", "shock"),
         "worry": ("shrug", "worry"), "think": ("pointcam", "smug"), "scream": ("handshead", "scream")}
for mood, (pose, face) in MOODS.items():
    for mouth, mo in (("closed", None), ("open", "open")):
        sp = gfx.sprite(pose, face, mo, False, None)
        sp = sp.resize((sp.width // 2, sp.height // 2), Image.LANCZOS)
        sp.save(os.path.join(OUT, f"max_{mood}_{mouth}.png"))
d = overlays.door_mama(0)
d = d.resize((d.width // 2, d.height // 2), Image.LANCZOS)
d.save(os.path.join(OUT, "mama.png"))
print("Sprites:", sorted(os.listdir(OUT)))
