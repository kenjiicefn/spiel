"""Aus projekt: blender -b --python-exit-code 1 -P ../tests/ausbau/depot.py
Dann godot --headless --script ../tests/ausbau/depot_import.gd mit gleichem KIEZ_OUT.
"""
import sys
sys.dont_write_bytecode=True
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"produkte"))
from formen import box, rod, save, steel, gold, green, ivory, black
ink="1c3939"
wood="a86a41"

for d in (-1,1):
    for z in (-667,667):
        box(d*390,1430,z,64,2860,59,ink,6)
        box(d*390,75,z,114,150,103,gold,5)
        for k in range(19):
            box(d*423,240+135*k,z,5,41,18,black,0)
    for h in (0,1330):
        rod((-390,140+h,d*667),(390,1470+h,d*667),24,steel,12)
for level in range(4):
    y=160+690*level
    box(0,y,0,870,77,1360,wood,5)
    for d in (-1,1):
        box(d*426,y,0,60,99,1320,ink,5)
        box(d*456,y-33,0,8,12,1240,gold)
        for k in (-570,570):
            rod((d*454,y,k),(d*469,y,k),18,steel,6)
save("Fach")
box(0,2880,0,890,76,1360,wood,5)
for d in (-1,1):
    for k in (-620,620):
        box(d*390,3090,k,64,550,60,ink,5)
        box(d*390,3360,k,69,14,66,gold)
    for h in (2940,3250):
        box(d*420,h,0,35,44,1320,gold)
save("Aufsatz")

for d in (-1,1):
    for z in (-340,390):
        box(d*640,1460,z,74,2920,74,ink,6)
        box(d*640,137,z,127,274,127,gold,6)
        for k in range(16):
            box(d*640,340+k*154,z+38,19,52,6,black,0)
    rod((d*640,330,-340),(d*640,1690,390),29,steel,12)
    rod((d*640,1690,390),(d*640,2730,-340),29,steel,12)
box(0,2870,-10,1340,310,890,ink,10)
box(0,2731,450,1260,25,37,gold)
for j in range(3):
    y=230+j*820
    box(0,y,0,1350,90,850,wood,6)
    box(0,y,435,1270,102,49,ink,5)
    for d in (-1,1):
        rod((d*550,y,457),(d*550,y,470),18,steel,6)
save("Rueckwand")

for k in (-430,0,430):
    box(k,15,0,124,30,1290,wood,4)
    for z in (-540,0,540):
        box(k,74,z,120,88,157,"865232",6)
for k in range(7):
    z=(k-3)*188
    box(0,134,z,1190,32,151,"bd976a" if k%2 else "c59e71",4)
    for x in (-430,0,430):
        rod((x,149,z),(x,152,z),7,steel,8)
save("Europalette")
box(0,14,0,2180,25,1480,"535e61",4)
for k in range(12):
    box(0,32,650-115*k,2100,9,23,steel)
for d in (-1,1):
    box(1100*d,49,0,87,77,1480,gold,6)
    for k in range(6):
        box(d*1100,88,600-240*k,82,4,91,ink)
save("Rampe")

box(0,0,0,560,480,670,"b77e4b",9)
for d in (-1,1):
    box(d*139,242,0,275,6,661,"c69a68")
    box(d*245,0,0,18,486,677,"885531")
    box(d*131,0,336,169,152,7,ivory)
    for j in range(12):
        box(131*d-63+j*11,-11,341,3+2*(j%3),79,4,black,0)
    box(d*131,51,341,142,15,5,ink)
box(0,246,0,85,5,670,"dbb97b")
box(0,0,336,85,483,7,"dbb97b")
save("Versand")
for j,color in enumerate(["563121","367c86","ae6e25","e3a442","d9bf74","c69872","66833d","ad3759"]):
    box(-131,0,346,175,154,6,color)
    for x in (-165,-97):
        box(x,0,351,10,85,4,ivory)
        for d in (-1,1):
            rod((x,45,351),(x+d*20,17,351),6,ivory,8)
    save("Marke"+str(j))
