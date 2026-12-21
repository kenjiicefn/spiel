"""From projekt: blender -b -t 3 -P ../tests/stadt/verkauf.py
godot --headless --script ../tests/stadt/verkauf_import.gd
Blender 4.3, mm, local Y up in Godot."""
import os,sys
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"../produkte"))
from formen import *
box(0,39,0,1240,78,1200,ink,12)
box(0,72,0,1316,8,1276,gold,3)
for i in range(8):
    box((i-3.5)*165,86,0,164,22,1280,['906143','976749','946545'][i%3],2)
save('Sockel')
box(0,0,0,1230,190,42,ink,8)
for x in [-590,590]:
    rod((x,0,-20),(x,0,-24),7,gold,12)
    box(x,-79,0,22,90,25,steel,3)
save('Preistafel')
box(0,0,0,3720,76,143,ink,6)
box(0,-42,0,3630,24,128,ivory,4)
for x in [-1800,1800]: box(x,96,0,31,124,80,steel,3)
save('Lichtband')
for x in [-1000,1000]:
    box(x,35,0,185,66,536,steel,10)
    box(x,248,0,105,407,470,ink,13)
    box(x,725,-285,68,634,68,ink,7)
for j in range(5):
    wood=['9f6844','a17553','976144'][j%3]
    box(0,480,j*108-216,2490,67,100,wood,8)
    box(0,606+j*103,-241,2490,90,62,wood,7)
    for x in [-1000,1000]:
        rod((x,512,j*108-216),(x,516,j*108-216),9,steel,12)
save('Busbank')
