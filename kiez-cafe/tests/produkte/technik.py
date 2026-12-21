"""Blender 4.3. From projekt:
blender -b -t 4 --python-exit-code 1 -P ../tests/produkte/technik.py
godot --headless --script ../tests/produkte/import.gd -- --technik
Y up, mm. Moving parts use the hinge, drawer and grip origins from the game.
"""
import os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from formen import *

rubber,iron,orange,ice="273236","424b4d","e68b32","c7dee1"

def button(x,y,z,r,d,c):
    rod((x,y,z),(x,y,z+d),r,c,32)

def screw(x,y,z):
    button(x,y,z,4,2,steel)
    box(x,y,z+2,5,1,1,black)

def ribs(y,z):
    for j in range(-17,18):
        box(j*16,y,z,9,10,430,iron,3)

# Grill shell. Top of ribs at 159 mm, bottom of toast at 159 mm.
box(0,79,0,634,121,537,steel,17)
box(0,137,0,600,26,478,ink,9)
ribs(154,0)
box(0,79,270,594,87,16,green,7)
box(0,78,278,236,64,5,black)
for y in [40,118]:
    box(0,y,279,571,2,2,gold)
for s in [-1,1]:
    for z in [-190,190]:
        rod((s*257,0,z),(s*257,23,z),23,rubber)
    box(s*274,167,-224,38,112,46,ink)
    x=s*202
    for z,d,r,c in [(278,8,31,steel),(286,5,28,gold),(291,24,24,ink),(315,2,17,rubber)]:
        button(x,79,z,r,d,c)
    box(x,92,318,3,17,2,ivory)
    for j in range(11):
        a=(j-5)*.45
        rod((x+33*m.sin(a),79+33*m.cos(a),279),(x+39*m.sin(a),79+39*m.cos(a),279),1.2,gold if j%5==0 else ivory,8)
    for k in range(9):
        box(317*s,81,-127+k*34,3,44,9,black)
    for y in [54,103]:
        screw(s*282,y,278)
    button(s*137,79,278,13,4,steel)
    button(s*137,79,282,10,2,black)
    for x in [235,303]:
        rod((x*s,202,-224),((x+11)*s,202,-224),31,steel)
rod((-304,202,-224),(304,202,-224),26,ink)
save("Presse")
# Moving lid in hinge space.
box(0,40,226,581,78,453,steel,23)
box(0,-6,226,554,21,434,ink,9)
ribs(-20,226)
box(0,79,237,490,7,231,green,3)
for j in range(15):
    box((j-7)*30,83,195,11,3,98,black)
box(0,83,303,185,3,3,gold)
for s in [-1,1]:
    tube([(s*265,42,321),(s*265,94,399),(s*265,127,506),(s*225,127,506)],11,steel)
    rod((s*195,127,506),(s*238,127,506),24,gold)
    for x in [208,216,224]:
        rod((s*x,127,506),(s*(x+3),127,506),24.5,ink)
    box(315*s,0,0,3,5,33,ink,1,.65)
    rod((s*288,27,105),(s*295,27,105),9,ink)
rod((-200,127,506),(200,127,506),22,rubber)
save("Deckel")

# One shared lens mesh, emissive colour assigned per lamp at runtime.
button(0,0,0,9,5,ivory)
save("Linse")

# Two independently browned faces and a folded cheddar edge.
for h in [168,190]:
    box(0,h,24,168,18,153,"bd702b",8)
    box(0,h+(9 if h==190 else -9),24,155,2,141,"ffe7b0",1)
    for x in [-42,42]:
        box(x,h,-46,82,16,26,"bd702b",7)
box(0,179,24,171,5,158,"ffb131",2)
b.context.object.rotation_euler.z=.12
for x in [-57,16,63]:
    box(x,176,101,21,9,6,"ffb131",3)
save("Kaesetoast")
for j in range(-4,5):
    box(j*16,200,24,6,1,137,"864321")
save("Grillspuren")

# Cabinet, drawer and a reusable stack of frozen bread.
box(0,494,-66,660,895,114,rubber,9)
box(0,610,-6,625,371,15,black,7)
box(0,277,1,594,239,23,steel,11)
for j in range(6):
    box(0,202+29*j,14,484,12,8,ink)
for s in [-1,1]:
    for y in [187,367]:
        screw(s*270,y,13)
box(0,849,0,226,36,9,green,4)
save("Kuehlfach")
box(0,610,6,598,344,46,steel,22)
box(0,620,34,550,264,18,green,9)
box(0,472,-187,564,50,391,ice)
for s in [-1,1]:
    box(s*274,565,-192,17,167,382,ice)
    box(s*84,529,-182,6,72,363,steel)
    button(s*180,706,40,12,49,steel)
    button(s*180,706,43,20,6,gold)
rod((-200,706,90),(200,706,90),15,steel)
for i in range(9):
    box(-216+i*25,549,46,11,54,5,black)
box(151,551,47,158,68,11,black)
for x in [28,48]:
    button(x,551,43,7,4,gold)
save("Auszug")
for j in range(3):
    box(0,510+j*26,-175,145,25,166,"cb8738",10)
    box(0,522+j*26,-175,134,2,155,"f6d998",1)
save("Brotstapel")

# Charging contacts and shoulder stops stay on the wall.
box(0,-36,-60,810,72,460,wood,17)
box(0,35,0,261,70,217,ink,19)
box(0,68,0,208,8,176,green,4)
box(0,538,-256,960,240,55,green,23)
for s in [-1,1]:
    box(0,538+s*94,-228,875,3,3,gold)
    box(s*63,84,0,17,36,95,rubber,8)
    box(s*24,73,0,10,4,47,gold)
    for z in [-137,68]:
        box(s*311,-91,z,23,120,23,ink)
    tube([(s*311,-148,-222),(s*311,-148,78),(s*311,-70,88)],12,ink)
box(0,35,108,120,20,4,black)
for i in range(5):
    box(-40+i*20,35,111,14,8,2,"89e7aa")
save("Ladeschale")

box(0,172,0,84,253,86,rubber,24,.17)
box(0,317,0,190,168,251,orange,35)
box(0,317,123,168,140,26,ink,12)
box(0,317,-123,163,112,24,ink,11)
box(0,226,-53,58,75,38,"dc6125",14)
box(0,317,-136,130,68,5,black)
box(0,317,-140,126,9,4,"ef3322")
for s in [-1,1]:
    for j in range(6):
        box(s*95,300+j*9,-52,4,4,87,rubber)
    for y in [270,363]:
        screw(s*68,y,136)
    box(s*60,301,-140,19,46,8,steel)
    box(s*95,338,52,5,55,47,ink)
for k in range(7):
    box(0,99+k*14,32,76,7,24,"465351")
box(0,317,137,124,91,4,"0d3432")
box(0,368,138,101,4,4,gold)
save("Handscanner")
