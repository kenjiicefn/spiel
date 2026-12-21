"""From projekt: blender -b -t 3 -P ../tests/laden/karte.py
godot --headless --script ../tests/laden/karte_import.gd
Blender 4.3, mm, local Y up in Godot."""
import os,sys
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"../produkte"))
from formen import *
for tv in [False,True]:
    box(0,0,0,4620,1610,140,'14191f' if tv else '784128',49)
    box(0,0,71,4520,1510,23,'112336' if tv else '133931',10)
    if tv:
        for side in [-1,1]:
            for k in range(16):
                box(side*(1540+33*k),-776,72,16,6,7,'455562',2)
        for x in [-2080,2080]:
            box(x,0,-94,154,906,52,ink,8)
    else:
        for sign in [-1,1]:
            box(0,sign*742,85,4460,13,12,gold,2)
            for x in [-2260,2260]:
                rod((x,sign*755,67),(x,sign*755,91),16,gold,24)
                box(x,sign*755,91,16,3,2,ink,.5)
    save('MenueTV' if tv else 'MenueHolz')
box(0,0,0,299,50,7,ink,3)
for y in [-22,22]:box(0,y,4,295,2,2,gold,.5)
save('Tortenpreis')
