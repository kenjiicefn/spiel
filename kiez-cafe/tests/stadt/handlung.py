"""From projekt: blender -b -t 3 -P ../tests/stadt/handlung.py
godot --headless --script ../tests/stadt/handlung_import.gd
Blender 4.3, mm, local Y up in Godot."""
import os,sys
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"../produkte"))
from formen import *
# Stock is displayed separately, avoid burying cartons in solid backing.
for depot in [False,True]:
    length=5620 if depot else 4640
    box(0,876,0,85,1720,length-50,'885b41',6)
    for side in [-1,1]:
        for end in [-1,1]:
            box(side*390,905,end*(length/2-36),48,1810,68,steel,5)
            box(side*390,43,end*(length/2-36),68,86,86,ink,6)
        for i in range(4):
            y=(112+i*449) if depot else (210+i*453)
            box(side*425,y,0,17,54,length,ink,4)
            box(side*434,y+20,0,3,7,length-48,gold,1)
            if not depot:
                for j in range(5):box(side*435,y,-1800+j*900,6,32,144,ivory,2)
    for i in range(4):
        box(0,(112+i*449) if depot else (210+i*453),0,850,53 if depot else 47,length,'c4ac87',4)
    save('Depotregal' if depot else 'Ladenregal')
for side in [-1,1]:
    for j in [-1,0,1]:box(side*3000+j*1790,1500,0,74,3000,103,ink,6)
    for y in [120,2910]:box(side*3000,y,0,3670,170,130,ink,6)
    for i in range(12):box(side*(2450+i*208),3480,-150,106,875,124,['a97a4e','b38354','c29162'][i%3],7)
    box(side*3000,3040,-218,3540,16,20,gold,3)
box(0,3480,-140,4620,730,110,'203633',15)
for y in [3146,3814]:box(0,y,-198,4550,9,10,gold,3)
save('Schaufenster')
# Counter equipment with paper roll, thermal cutter and scanner.
box(0,38,0,173,76,179,ink,13)
rod((-72,81,18),(72,81,18),43,ivory,24)
for side in [-1,1]:
    rod((side*72,81,18),(side*76,81,18),14,'84674c',16)
box(0,79,63,160,20,47,steel,6)
box(0,90,64,126,4,8,ink,1)
box(0,148,64,111,113,2,ivory,.6)
for j in range(8):box(0,105+j*11,66,88-(j%3)*15,2,1,ink,.2)
box(0,17,-201,145,34,132,ink,9)
rod((0,20,-202),(0,128,-247),22,ink,20)
box(0,147,-235,113,56,138,ink,12)
box(0,147,-165,91,36,6,'442326',3)
box(0,147,-161,77,5,3,'ff7956',1)
save('Bonstation')
