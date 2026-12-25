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
# The two-sided till stands on top, see tests/laden/doppelkasse.py.
save("Salontheke")
