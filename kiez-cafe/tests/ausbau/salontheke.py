"""Salon service counter. Origin on floor at register centre."""
import os,sys
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"../produkte"))
from formen import *
box(0,55,0,2080,110,756,ink,8)
box(0,112,0,2146,14,814,gold,3)
box(0,565,0,2170,890,840,green,12)
for i in range(34):
    box((i-16.5)*62,556,-436,49,854,36,["79452f","985d38","824a30","9f623f"][i%4],5)
for side in [-1,1]:
    box(side*1060,563,-430,26,880,42,gold,3)
    for i in range(3):
        y=271+i*285
        box(side*520,y,421,1019,267,21,"1b463f",6)
        for dx in [-93,93]:rod((side*520+dx,y+74,430),(side*520+dx,y+74,458),6,gold)
        rod((side*520-110,y+74,458),(side*520+110,y+74,458),7,gold)
box(0,1015,0,2240,21,946,gold,4)
box(0,1054,0,2290,57,990,ivory,12)
# Back of the display; keyboard and screen are shared with the main till.
box(0,1381,-197,77,85,180,ink,7)
box(0,1381,-264,104,108,33,gold,5)
box(0,1417,-290,698,293,21,ink,9)
box(0,1417,-303,672,263,7,"103637",4)
for x in [-335,335]:
    for y in [1287,1547]: rod((x,y,-304),(x,y,-301),3,gold,12)
for y in [1296,1538]: box(0,y,-308,645,5,3,gold,1)
save("Salontheke")
