import os,sys
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"../produkte"))
from formen import *

# All fixed hardware stays outside the 1.316 m opening or above 2.29 m.
for finish_name,trim in [('Stahl',steel),('Messing',gold)]:
    for side in (-1,1):
        x=707*side
        box(x,1150,80,90,2300,67,ink,7)
        box(x,1150,115,74,2298,6,trim,2)
        box(x,1150,44,74,2298,6,trim,2)
        for h in (90,1150,2200):
            rod((x,h,117),(x,h,122),6,ink,12)
        box(x,91,79,96,180,75,trim,4)
    box(0,2430,134,1520,265,140,'193537',9)
    box(0,2544,205,1490,8,6,trim,2)
    for z in (155,241):
        box(0,2310,z,1990,36,68,ink,4)
        for side in (-1,1):
            box(0,2308,z+side*30,1988,37,8,trim,2)
    save('Zarge'+finish_name)
    for h in (870,1260):
        rod((0,h,23),(0,h,42),31,trim)
        rod((0,h,42),(0,h,102),12,ink)
        rod((0,h,92),(0,h,114),20,trim)
    rod((0,833,102),(0,1297,102),16,trim)
    rod((0,907,102),(0,1223,102),17,'613D2D')
    for h in (906,1224):
        rod((0,h-4,102),(0,h+4,102),19,trim)
    save('WCGriff'+finish_name)
