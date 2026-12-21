"""From projekt: blender -b -t 3 -P ../tests/ausbau/leseplatz.py
godot --headless --script ../tests/ausbau/leseplatz_import.gd
Blender 4.3, mm, local Y up in Godot."""
import os,sys
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"../produkte"))
from formen import *
# Double desk, measured in mm. Users sit on +Z.
for x in [-1700,1700]:
    for z in [-353,353]:
        box(x,370,z,70,736,65,ink,6)
        box(x,27,z,76,45,71,gold,5)
    box(x,667,0,66,61,753,ink,4)
box(0,689,-335,3410,76,49,ink,4)
for j in range(7):
    box(0,744,(j-3)*130,3780,86,129,['b68a62','bf936a','b88f64'][j%3],3)
for sign in [-1,1]:
    x=sign*350
    box(x,788,-286,218,6,104,ink,3)
    for dx in [-52,52]:
        rod((x+dx,790,-286),(x+dx,795,-286),36,steel,24)
        for k in [-9,9]:rod((x+dx+k,795,-286),(x+dx+k,797,-286),4,ink,10)
rod((0,787,-230),(0,810,-230),113,ink,36)
rod((0,810,-230),(0,816,-230),101,gold,36)
rod((0,816,-230),(0,1331,-230),13,gold,20)
rod((0,1331,-230),(0,1331,21),14,gold,20)
box(0,1290,21,459,86,154,ink,17)
box(0,1248,21,436,9,142,gold,4)
box(0,1242,21,412,6,126,'ffedc5',2)
save('Lesetisch')
box(0,6,0,349,12,227,steel,5)
box(0,13,65,123,2,68,'586469',1)
for row in range(5):
    for col in range(14):
        box((col-6.5)*22,14,-85+row*23,20,4,20,ink,1)
box(0,124,-106,349,228,11,ink,5)
box(0,126,-100,331,202,3,'263b48',1)
box(-114,126,-98,88,197,2,'295651',.5)
for j in range(6):
    box(-114,198-j*26,-96,63,6,2,gold if j==0 else ivory,.5)
    box(41,193-j*24,-96,184 if j%2 else 148,7,2,ivory,.5)
save('Leselaptop')
