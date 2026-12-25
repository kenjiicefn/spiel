"""From projekt: blender -b -t 3 -P ../tests/ausbau/innenraum.py
godot --headless --script ../tests/ausbau/innenraum_import.gd
Blender 4.3, mm, local Y up in Godot."""
import os,sys
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"../produkte"))
from formen import *
# Stiles and kick plates are part of each telescoping leaf.
for t in range(1,4):
    box(0,1150,0,323,2280,46,ink,5)
    if t>1:
        for i,c in enumerate(["945d3d","925936","9c6647","965e40"]):
            box(-118.5+i*79,1150,27,74,2225,17,c,3)
    trim=gold if t==3 else steel
    box(0,122,38,303,185,5,trim)
    for x in [-134,134]:
        for y in [46,199]:rod((x,y,40),(x,y,43),4,ink,10)
    for y in [274,291]:box(0,y,37,310,5,3,trim,1)
    save('WCBlatt'+str(t))
# Stair soffit: upper face below office slab, clear height >2.10 m.
box(0,0,0,2110,110,9110,'ede1cd',4)
for x in [-966,966]:box(x,-57,0,28,6,9080,gold)
for z in range(-4000,4001,1000):box(0,-56,z,1900,3,8,'9e907e',1)
save('Untersicht')
box(0,-94,0,5000,168,4500,'563727')
for j in range(20):
    box((j-9.5)*250,-5,0,249,10,4500,["986a4c","926343","9a6948","956643","9b7052"][j%5],.65)
save("Buerodielen")
for c,name in [('883a2e','SesselRost'),('235c56','SesselMoos')]:
    for x in [-307,307]:
        for z in [-245,245]:
            rod((x,8,z),(x*.91,305,z*.92),27,wood)
            rod((x,0,z),(x*.99,34,z*.99),29,gold)
    box(0,295,0,788,101,665,wood,34)
    box(0,419,-34,656,178,623,c,75)
    # Back ends at 960 mm so the desk stays visible from behind.
    box(0,640,296,805,640,150,c,66,.124)
    for i in range(-2,3):
        box(i*127,672,200,128,470,112,c,48,.124)
        rod((i*127,690,143),(i*127,690,136),11,wood)
    for s in [-1,1]:
        box(s*368,509,-9,115,399,693,c,55)
        box(s*368,717,-9,115,39,693,wood,17)
        rod((s*318,439,-315),(s*318,439,218),3,'be9867')
    rod((-302,431,-345),(302,431,-345),3,'be9867')
    leather=materials[c].node_tree.nodes['Principled BSDF'].inputs
    leather['Roughness'].default_value=.6
    leather['Metallic'].default_value=0
    save(name)
# One repeatable shelf with brass book stops and foil spine lettering.
box(0,0,0,3640,77,467,wood,7)
box(0,0,234,3630,7,3,gold,1)
for x in [-1730,1730]:
    box(x,117,-34,14,177,279,gold)
    box(x,-99,-167,38,130,38,ink)
for i in range(31):
    x=(i-15)*108
    h=230+(7*i%9)*19
    box(x,39+h*.5,34,102,h,286,['8d4030','284a45','b38354','315265','633b4c'][i%5],6)
    for y in [64,h+5]:box(x,y,178,83,6,3,gold,1)
    box(x,36+h*.6,178,67,24,3,ivory,1)
save('Buecherbord')
# Recessed lettering rail, local front +Z, text supplied by live inventory.
box(0,0,0,1260,114,27,ink,6)
for s in [-1,1]:
    box(0,s*51,14,1240,7,5,gold)
    rod((s*593,0,13),(s*593,0,18),7,steel,12)
save("Fachleiste")
