"""Wohnwerk 10. Separate frame and glazing so cakes draw behind the glass."""
import os,sys
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"../produkte"))
from formen import *
box(0,58,0,894,116,752,ink,8)
box(0,419,0,940,660,813,green,14)
for side in [-1,1]:
    box(228*side,421,412,448,601,19,"20544b",8)
    box(228*side,421,422,403,557,6,green,3)
    for x in (74,165): rod((side*x,637,425),(side*x,637,438),6,gold)
    rod((side*65,637,438),(side*174,637,438),6,gold)
    for z in (-300,300): box(451*side,1090,z,24,600,24,gold,4)
    for i in range(10): box(side*470,211,-182+i*38,4,91,13,ink,2)
box(0,761,0,974,44,872,ivory,10)
box(0,742,0,971,9,870,gold,4)
box(0,1090,-312,918,604,13,green,3)
for y in (796,1085,1390):
    box(0,y,0,940,26,647,ink,6)
    box(0,y,324,931,9,3,gold,1)
    if y<1390: box(0,y+14,0,897,2,588,ivory,1)
    if y>796: box(0,y-15,228,842,5,21,"ffdda2",2)
box(0,1410,0,946,15,654,green,6)
save("Konditorei")
for side in (-1,1): box(side*451,1090,0,4,573,581,glass,1)
box(0,1090,312,893,570,3,glass,1)
save("Sicherheitsglas")
