"""Im Projektordner mit Blender 4.3 und anschließend Godot ausführen.
blender -b --python-exit-code 1 -P ../tests/laden/servicewand.py
godot --headless --script ../tests/laden/servicewand_import.gd
"""
import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"produkte"))
from formen import box,rod,lathe,tube,save,gold,green,ivory,m

# One repeatable wall bay, dimensions in mm. Recessed rails, porcelain,
# hand pulls, knurled lids and brass retaining bars.
for x in [-556,556]:
    box(x,0,24,52,1010,38,green,7)
    for y in [-460,0,460]:
        rod((x,y,43),(x,y,51),9,gold,16)
for y in [-394,43]:
    box(0,y,130,1194,40,248,"82442b",6)
    box(0,y,253,1188,6,6,gold)
    for x in [-556,556]:
        rod((x,y-93,44),(x,y-22,211),10,gold)
        rod((x,y+20,239),(x,y+100,239),6,gold)
    rod((-562,y+98,239),(562,y+98,239),6,gold)
for i in range(5):
    x=210*(i-2)
    col=[green,"b76a43",ivory][i%3]
    height=225+32*(i%2)
    lathe(x,63,131,[(0,0),(68,0),(77,6),(78,16),(78,height-6),(72,height),(0,height)],col,32)
    lathe(x,63+height,131,[(0,0),(77,0),(80,4),(80,16),(74,20),(17,20),(14,34),(0,34)],gold,32)
    box(x,180,210,90,66,4,"f1c784",2)
    for j in [-1,0,1]: box(x,180+12*j,213,52 if j else 34,4,2,green,1)
    if i<2:
        for j in range(7):
            lathe(x,-374+15*j,130,[(0,0),(51,0),(57,6),(95,17),(95,21),(88,21),(54,10),(0,10)],ivory,32)
    else:
        for j in range(2):
            h=-374+91*j
            lathe(x,h,130,[(0,0),(33,0),(41,5),(54,82),(55,100),(51,100),(47,85),(37,13),(0,13)],col,32)
            tube([(x+48+34*m.sin(a*m.pi/10),h+57+29*m.cos(a*m.pi/10),130) for a in range(11)],7,col)
            lathe(x,h,130,[(55,89),(56,90),(56,95),(55,96)],gold,32)
save("Servicewand")

from formen import steel,ink
box(0,2620,0,1390,248,820,steel,38)
box(0,3250,-60,552,1300,419,steel,24)
for h in [2810,3800]: box(0,h,-60,568,32,435,ink,8)
box(0,2497,0,1330,18,737,ink,8)
for x in range(-560,561,56):
    box(x,2483,-34,36,26,550,steel,8,.035)
box(0,2478,314,1170,14,47,ivory,6)
box(0,2600,406,1350,83,13,green,5)
for x in range(400,601,50):
    rod((x,2600,412),(x,2600,424),14,gold,16)
save("Abzug")
