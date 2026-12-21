"""Aus projekt: blender -b --python-exit-code 1 -P ../tests/npc/paket.py
Danach godot --headless --script ../tests/npc/paket_import.gd mit gleichem KIEZ_OUT.
"""
import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"produkte"))
from formen import box, rod, save, green, ivory, black, gold
box(0,288,0,736,576,536,"aa6f40",10)
for d in (-1,1):
    box(d*183,577,0,362,7,528,"bd8855")
    box(0,288,d*269,102,575,5,"dfb478")
    box(d*301,291,0,24,582,546,green,5)
    box(0,293,d*272,109,91,4,green)
    for k in range(3):
        box((k-1)*21,290,d*276,12,30+17*k,5,gold)
    box(-177,344,d*271,192,132,5,ivory)
    for i in range(15):
        box(-256+i*11,333,d*275,3+(i*3)%7,71,4,black,0)
    box(-180,388,d*275,158,12,4,green)
    for x in (145,213):
        box(x,307,d*271,13,121,5,green)
        for k in (-1,1):
            rod((x,368,d*271),(x+31*k,326,d*271),7,green,10)
    box(d*368,300,0,6,78,215,"7f4e2f",3)
    box(d*371,306,0,5,56,187,black,2)
box(0,582,0,102,6,540,"dfb478")
box(170,582,24,175,5,242,ivory)
for i in range(6):
    box(167,586,-61+i*24,137 if i%2 else 114,3,7,black,0)
save("Paket")
