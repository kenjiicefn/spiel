"""Aus kiez-cafe/projekt: blender -b --python-exit-code 1 -P ../tests/laden/lager.py
Danach godot --headless --script ../tests/laden/lager_import.gd (gleicher KIEZ_OUT).
"""
import sys
sys.dont_write_bytecode=True
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"produkte"))
from formen import box, lathe, rod, save, steel, gold, green, ivory, black, ink

colors=["ab5533","388399","d2944a","e9b22b"]
goods=["Bohnen","Milch","Teig","Kaese"]
dark="1c3939"

def label(x,y,z,side,color):
    box(x,y,z,6,104,181,ivory)
    box(x+side*4,y,z-62,3,95,43,color,0)
    for k in range(12):
        box(x+side*4,y,z-28+k*9,3,65,2+(k*7)%6,black,0)

def fill(i,x,y,z,s):
    def layer(profile,c):
        lathe(x,y,z,[(r*s,h*s) for r,h in profile],c,20)
    if i==1:
        layer([(0,0),(59,0),(66,9),(66,205),(61,230),(35,263),(32,277),(0,277)],ivory)
        layer([(67,50),(67,146)],colors[i])
        layer([(68,59),(68,66)],gold)
        layer([(0,275),(38,275),(38,299),(34,302),(0,302)],colors[i])
    elif i==3:
        for h in (0,99,198):
            layer([(0,h),(94,h),(103,h+7),(103,h+90),(94,h+98),(0,h+98)],"efb14a")
            layer([(104,h+60),(104,h+76)],"b75529")
        layer([(0,297),(60,297),(60,299),(0,299)],ivory)
    else:
        bag="613421" if i==0 else "eed2a1"
        box(x,y+131*s,z,148*s,262*s,142*s,bag,23*s)
        box(x,y+269*s,z,136*s,43*s,51*s,bag,13*s)
        box(x,y+290*s,z,151*s,18*s,29*s,gold,5*s)
        box(x,y+143*s,z,150*s,99*s,144*s,colors[i],15*s)
        for side in (-1,1):
            rod((x,y+144*s,z+side*71*s),(x,y+144*s,z+side*74*s),33*s,ivory,16)
            rod((x,y+144*s,z+side*74*s),(x,y+144*s,z+side*76*s),19*s,bag,16)

for i,color in enumerate(colors):
    frame=["704432","265364","796044","496353"][i]
    box(0,-230,0,570,30,570,frame,10)
    for d in (-1,1):
        for y in (-186,-101,-16,129):
            box(d*273,y,0,28,49,566,frame,6)
            box(0,y,d*273,566,49,28,frame,6)
        for k in (-257,-115,115,257):
            box(d*273,-39,k,32,355,30,frame,5)
            box(k,-39,d*273,30,355,32,frame,5)
        box(d*275,151,0,46,26,594,color,6)
        box(0,151,d*275,594,26,46,color,6)
        box(d*278,109,0,40,25,196,ink,10)
        label(d*292,-88,0,d,color)
    if i==3:
        fill(i,0,-215,0,1.35)
    else:
        for x in (-164,0,164):
            for z in (-164,0,164):
                fill(i,x,-215,z,1.07)
    save(goods[i])
    for x in (-365,0,365):
        for z in (-148,148):
            fill(i,x,105,z,1.6 if i!=3 else 1.37)
    save("Fracht"+goods[i])

box(0,75,0,1150,60,690,"774326",7)
for d in (-1,1):
    for x in (-530,530):
        box(x,293,d*308,63,505,62,dark,7)
        box(x,530,d*308,74,28,74,steel,4)
    for j,c in enumerate(["93502b","b97849","cb8f57"]):
        y=168+j*143
        box(0,y,d*343,1160,111,39,c,6)
        box(d*562,y,0,41,111,644,c,6)
        for x in (-530,530):
            rod((x,y,d*362),(x,y,d*371),14,gold,8)
    box(d*435,313,365,45,437,13,dark,3)
box(0,311,370,628,180,31,green,12)
save("Palette")

for d in (-1,1):
    for z in (-1670,0,1670):
        box(d*367,1350,z,60,2700,66,dark,6)
        box(d*367,80,z,111,160,119,gold,7)
        for j in range(21):
            box(d*398,210+j*115,z,4,43,14,black,0)
    rod((d*330,180,-1715),(-d*330,2650,-1715),16,steel,12)
    box(d*367,2660,0,75,85,3460,dark,6)
for i,color in enumerate(colors):
    y=140+i*650
    box(0,y,0,730,60,3400,steel,4)
    box(0,y,1704,760,106,64,dark,6)
    box(-306,y,1740,67,70,12,color)
    for d in (-1,1):
        box(d*367,y,0,49,88,3380,dark,4)
        box(d*367,y+43,0,51,11,3380,gold)
        for z in (-1670,0,1670):
            rod((d*397,y,z),(d*408,y,z),23,steel,6)
        for z in (-1250,-626,622,1246):
            box(d*395,y,z,10,57,90,color)
box(0,2510,1710,740,254,66,green,9)
save("Hochregal")
for d in (-1,1):
    box(d*600,1240,0,58,2480,760,dark,8)
    box(d*600,1240,377,63,2470,16,gold)
for j in range(6):
    y=131+j*460
    box(0,y,0,1142,55,780,"ad7545",5)
    box(0,y,406,1220,103,41,dark,5)
    if j<4:
        box(-460,y,430,150,62,12,colors[j])
        for x in (-570,570):
            rod((x,y,426),(x,y,435),14,steel,8)
box(0,2270,435,1240,280,50,green,10)
box(1454,1680,640,83,320,1200,dark,10)
save("Annahme")
for d in (-1,1):
    box(d*790,1570,0,112,3140,136,dark,7)
    box(d*790,589,74,107,1040,24,ink)
    for k in range(5):
        box(d*790,230+181*k,89,102,70,12,gold)
box(0,3140,0,1710,365,130,dark,9)
save("Tor")
box(0,0,0,570,480,550,"ad764a",7)
for d in (-1,1):
    box(d*143,244,0,282,9,546,"bd885b")
    box(d*286,0,0,6,485,86,"dbc09a")
    label(d*288,26,-142,d,green)
box(0,250,0,570,6,86,"dbc09a")
save("Karton")
