"""Low market till and shop counter, Blender 4.3, millimetres, local Y up in Godot.
From projekt: KIEZ_OUT=<folder> blender -b -P ../tests/stadt/marktkasse.py
then KIEZ_OUT=<folder> godot --headless -s ../tests/stadt/marktkasse_import.gd
-Z faces the guest. The till stands beside the clerk and stays below eye level."""
import os,sys
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"../produkte"))
from formen import *
case,rim,key,paper="262d30","101416","aeb6b5","fff8e8"
# Till: origin on the counter surface below the column.
box(0,8,0,236,16,176,case,6)
box(0,17,0,204,3,144,gold,1)
box(0,92,0,66,150,40,case,9)
box(0,262,8,366,232,30,case,11,-.12)
box(0,264,23,344,206,5,rim,2,-.12)
for i in range(4):
    for j in range(3):
        box(-105+i*70,330-j*52,31.5-j*-6.2,60,42,3,["315c55","8e5a3b","435760"][j],2,-.12)
# Guest panel on the same housing, lettering added in Godot.
box(0,268,-22,292,146,14,case,6)
box(0,268,-29,276,130,3,"10292b",1.5)
# Card reader in a tilted cradle next to the till, toward the guest.
box(262,9,-196,118,18,150,case,6)
box(262,46,-190,84,24,152,rim,8,.32)
box(262,71,-164,66,3,58,"6bbab1",1,.32)
for row in range(4):
    for col in range(3):
        box(262+(col-1)*21,53-row*6.6,-206-row*18.5,16,5,13,["b34732","efb440","39996b"][col] if row==3 else key,1,.32)
# Receipt printer behind the reader line.
box(-262,76,-20,164,152,190,case,14)
box(-262,152,-46,122,4,16,rim,1)
box(-262,196,-42,98,92,1.4,paper,0,.14)
for i in range(6):box(-262,166+i*13,-42.4+i*1.9,74-(i%3)*14,3,1.6,rim,0,.14)
box(-262,60,-116,92,3,2,"65ead0",.4)
save("Marktkasse")
# Counter with an oiled slat front, stone top and brass footrail.
box(0,60,0,3860,120,770,ink,8)
box(0,540,0,3930,860,850,"3a2a22",10)
for i in range(48):
    box((i-23.5)*81.5,540,-430,68,838,26,["8a5836","93613c","7d4e30","9a6843"][i*7%4],4)
# The ends show a frame with slats as well, a little basket shelf and a hook rail.
for s in [-1,1]:
    for i in range(10): box(s*1968,540,-352+i*78,16,838,66,["8a5836","93613c","7d4e30","9a6843"][i*7%4],4)
    for y in [130,952]: box(s*1974,y,0,22,9,862,gold,2)
    for z in [-424,424]: box(s*1970,540,z,22,850,24,"6b4128",4)
    rod((s*2000,800,-260),(s*2000,800,260),8,gold,12)
    for z in [-250,250]: rod((s*1972,800,z),(s*2000,800,z),7,gold,10)
    # Shop towel over the rail.
    box(s*2012,690,90,6,224,210,"f0e4cc",3); box(s*2016,620,90,4,26,212,"b5533a",1); box(s*2016,660,90,4,12,212,"b5533a",1); rod((s*2000,802,-15),(s*2000,802,195),13,"f0e4cc",12)
for y in [130,952]:box(0,y,-436,3936,9,20,gold,2)
box(0,1008,0,4060,56,1010,"e9e1d1",12)
for x in [-1700,-570,570,1700]:rod((x,170,-440),(x,170,-530),12,gold,16)
rod((-1850,170,-530),(1850,170,-530),19,gold,20)
for s in [-1,1]:
    for i in range(3):
        box(s*980,240+i*270,427,1880,252,18,"4b382d",4)
        rod((s*980-120,312+i*270,446),(s*980+120,312+i*270,446),6,gold,12)
save("Markttheke")
