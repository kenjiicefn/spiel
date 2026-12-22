"""From projekt: blender -b -t 3 -P ../tests/stadt/linie.py
godot --headless --script ../tests/stadt/linie_import.gd
Blender 4.3, mm, local Y up in Godot."""
import os,sys
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"../produkte"))
from formen import *
green='154740'
cream='f8edd6'
box(0,840,0,8420,970,2120,green,112)
box(0,2880,0,8360,186,2140,cream,74)
box(500,3050,0,3700,224,1530,'667474',63)
for i in range(18):box(100+i*110,3168,0,43,14,1180,green,5)
for side in [-1,1]:
    for j in range(7):
        if side<0 and j==1:continue
        x=-3480+j*1160
        box(x-540,2020,1067*side,76,1570,87,green,12)
        box(x,2350,1068*side,1120,31,11,'839891',3)
        box(x,1140,1070*side,1160,144,34,gold,6)
        box(x,2719,1101*side,1130,52,26,steel,4)
        if j in [2,3,4]:
            box(x,506,1071*side,1144,41,13,gold,4)
            box(x+561,833,1071*side,12,563,15,ink,3)
            box(x+390,988,1084*side,162,31,26,steel,8)
    for j in range(8):box(3834,587+60*j,1074*side,446,29,18,ink,6)
    for x in [-3490,-2110,2110,3490]:
        box(x,495,1065*side,123,48,18,'fdb126',8)
    for j in range(2):
        rod((4208*side,1270,870*(2*j-1)),(4208*side,2760,870*(2*j-1)),55,ink,16)
    box(4208*side,510,0,190,235,2100,ink,72)
    box(4288*side,720,0,36,160,590,cream,14)
    for j in range(6):box(4208*side,870+48*j,0,55,27,1340,ink,6)
save("Linienbus")
box(0,1588,-1115,579,2390,60,green,17)
box(0,1749,-1151,502,1970,26,ink,10)
rod((0,864,-1190),(0,1990,-1190),22,gold,20)
for y in [864,1990]:rod((0,y,-1190),(0,y,-1155),22,gold,16)
for y in [445,504,563]:box(0,y,-1147,493,9,8,steel,2)
save("Bustuer")
box(0,0,0,1140,74,460,steel,8)
for i in range(6):box(0,39,-165+i*62,1090,9,20,ink,3)
box(0,27,-224,1140,39,22,gold,3)
save("Tritt")
for x in [-1340,1350]:
    box(x,1240,-350,81,2480,82,green,11)
    box(x,44,-350,165,88,165,steel,9)
    for y in [410,2090]:box(x,y,-350,116,54,104,gold,5)
box(0,2500,0,3120,126,1360,green,45)
for z in [-650,650]:box(0,2510,z,3080,22,63,gold,8)
for j in range(14):box((j-6.5)*214,2566,0,32,14,1230,steel,5)
for y in [1060,1160]:box(0,y,-350,2650,22,12,cream,3)
save("Wartehaus")
