"""Wall fittings for the rear kitchen. Blender 4.3, millimetres.
From projekt: KIEZ_OUT=<folder> blender -b -P ../tests/laden/kuechenwand.py
then KIEZ_OUT=<folder> godot --headless -s ../tests/laden/kuechenwand_import.gd
Origin on the floor at the wall, +Z points into the room."""
import os,sys
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"../produkte"))
from formen import *
copper,dough,linen="c47a4a","efe0bf","e9e2d2"
def shelf(y,w,d=250):
    box(0,y,d/2+4,w,22,d,"a8703f",5)
    for x in [-w/2+140,0,w/2-140]:
        box(x,y-62,18,26,130,22,ink,5)
        rod((x,y-112,24),(x,y-14,d-30),7,ink,12)
def pan(x,y,r,c):
    # Hangs from its handle, inside toward the room.
    rod((x,y+4,60),(x,y-150,52),9,ink,12)
    rod((x,y+2,28),(x,y+2,72),5,gold,10)
    o=len(b.data.objects)
    rod((x,y-150-r,46),(x,y-150-r,86),r,c,40)
    rod((x,y-150-r,84),(x,y-150-r,87),r-7,"2b2f30",40)
def jar(x,y,z,h,fill):
    lathe(x,y,z,[(0,0),(50,0),(54,8),(54,h),(46,h+12),(0,h+12)],glass,24)
    lathe(x,y+4,z,[(0,0),(49,2),(49,h*.72),(0,h*.76)],fill,24)
    lathe(x,y+h+10,z,[(0,28),(42,26),(48,16),(48,0),(0,0)],"a8703f",24)
# Hot side: copper pans, knives on a magnetic rail and a shelf with pots.
rod((-1900,1990,62),(420,1990,62),13,steel,16)
for x in [-1860,-740,380]:rod((x,1990,4),(x,1990,62),9,steel,12)
for i in range(7):pan(-1720+i*320,1960,[128,112,142,104,132,116,96][i],copper if i%2 else "50575a")
box(1240,1560,14,980,46,24,ink,8)
box(1240,1560,28,940,18,4,steel,2)
for i in range(7):
    x=830+i*136
    h=[250,220,290,200,260,180,230][i]
    box(x,1560-h/2+90,34,[46,34,58,30,40,26,36][i],h,4,steel,1.5)
    box(x,1560+150,36,28,122,22,"3a2a22",8)
    for k in [-1,1]:rod((x,1710+k*34,46),(x,1710+k*34,49),5,gold,10)
shelf(1840,1180)
for i in range(4):
    x=-420+i*270
for i in range(3):
    x=-360+i*330+0
    lathe(x,1852,128,[(0,0),(104,0),(112,10),(112,120),(116,126),(108,126),(104,14),(0,14)],[steel,copper,steel][i],36)
    for s in [-1,1]:rod((x+s*112,1948,104),(x+s*112,1948,152),8,ink,10)
save("Pfannenwand")
# Dough and cold side: steel shelves with labelled bins, jars and flour.
for level in range(2):
    y=1330+level*420
    box(0,y,150,3800,18,290,steel,4)
    box(0,y+26,296,3800,44,6,steel,2)
    for x in [-1840,-620,620,1840]:
        box(x,y-60,16,34,150,22,ink,5)
        rod((x,y-120,22),(x,y-8,250),8,ink,12)
    for i in range(9):
        x=-1690+i*422
        kind=(i+level*2)%3
        if kind==0:
            box(x,y+118,150,330,212,240,"f2eee4",18)
            box(x,y+228,150,342,18,252,"326b60",8)
            box(x,y+118,272,170,74,3,"fff8e8",2)
            for k in range(2):box(x,y+134-k*26,274.5,[118,78][k],9,1,ink,0)
        elif kind==1:
            for k in range(3):jar(x-118+k*118,y+10,150,[170,140,190][(k+i)%3],["d9b27c","7a4a2b","efe0bf","b5542f"][(k+i)%4])
        else:
            for k in range(2):
                xx=x-86+k*172
                box(xx,y+126,150,150,232,120,linen if k else dough,26)
                box(xx,y+250,150,120,26,84,linen if k else dough,12)
                box(xx,y+126,212,96,96,3,["8a3f2c","2f5b51"][k],4)
                box(xx,y+134,214.5,64,10,1,"fff8e8",0)
save("Vorratswand")
