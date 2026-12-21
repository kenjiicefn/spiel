"""From projekt: blender -b -t 4 -P ../tests/laden/backofen.py
godot --headless --script ../tests/laden/backofen_import.gd
Origin at the bottom of the oven. Glass, heat and readout remain live in Godot.
"""
import os,sys
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"../produkte"))
from formen import *

box(0,440,-330,1520,880,710,ink,35)
box(-50,440,18,1370,862,68,steel,28)
for y in [225,634]:
    # Recessed cavity and tray rails.
    box(-100,y,52,1110,286,23,black,10)
    box(-100,y-123,186,1090,14,249,steel)
    for i in range(12):
        box(-600+i*90,y-113,190,8,12,220,steel)
    for s in (-1,1):
        x=-100+s*566
        box(x,y,190,39,315,267,ink,9)
        box(x,y,319,38,314,16,green,5)
        box(-100,y+s*138,190,1120,47,269,ink,12)
        box(-100,y+s*138,321,1120,45,15,green,5)
        box(-100,y+s*153,329,1070,3,3,gold)
        for h in [-73,-34,5,44]:
            box(x-s*22,y+h,181,9,7,210,steel)
        rod((-100+480*s,y+101,321),(-100+480*s,y+101,374),12,gold)
        rod((-100+480*s,y-134,321),(-100+480*s,y-134,340),8,steel)
    rod((-614,y+101,374),(414,y+101,374),15,steel)
    rod((-441,y+101,374),(241,y+101,374),16,ink)
    box(565,y,185,159,316,262,green,18)
    for n in [-1,1]:
        h=y+n*68
        for z,d,r,c in [(311,324,49,ink),(324,330,43,gold),(330,356,38,steel),(356,359,30,ink)]:
            rod((565,h,z),(565,h,d),r,c,36)
        box(565,h+18,360,4,19,3,ivory)
        for j in range(11):
            a=(j-5)*.44
            rod((565+52*m.sin(a),h+52*m.cos(a),317),(565+58*m.sin(a),h+58*m.cos(a),317),1.6,ivory,8)
    for i in range(22):
        box(-600+i*47,y-183,55,31,9,10,black)
box(-100,907,201,1260,137,255,ink,16)
box(-100,907,328,1190,109,8,gold,4)
box(-100,907,332,1182,101,6,black)
save("Etagenofen")
