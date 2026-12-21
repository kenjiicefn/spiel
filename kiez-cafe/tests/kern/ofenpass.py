"""From projekt: blender -b -t 3 -P ../tests/kern/ofenpass.py
godot --headless --script ../tests/kern/ofenpass_import.gd
Blender 4.3, mm, local Y up in Godot."""
import os,sys
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"../produkte"))
from formen import *
# Front edge along +Z, bolted into the oven carcass below its glass.
box(0,-24,0,1770,48,310,steel,8)
box(0,-29,154,1760,13,7,gold,2)
for i in range(6):
    x=(i-2.5)*288
    box(x,-2,0,278,5,280,'5c6969',2)
    for j in range(6):
        box(x,-1,(j-2.5)*44,249,4,4,steel,1)
box(0,-37,-262,1770,22,244,steel,4)
for x in [-744,0,744]:
    box(x,-220,-402,61,321,42,steel,4)
    rod((x,-318,-383),(x,-49,119),16,steel,16)
    for y in [-100,-340]:rod((x,y,-388),(x,y,-374),9,ink,8)
save('Ofenpass')
