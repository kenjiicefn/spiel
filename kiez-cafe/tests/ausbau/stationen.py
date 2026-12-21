"""From projekt, use Blender 4.3:
blender -b -t 4 --python-exit-code 1 -P ../tests/ausbau/stationen.py
godot --headless --script ../tests/ausbau/stationen_import.gd
Appliances are centered at the worktop, Y up. Dimensions in millimetres.
"""
import os,sys
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"../produkte"))
from formen import *

def front(x,y,z,r,d,c):
    rod((x,y,z),(x,y,z+d),r,c,32)

def cabinet():
    box(0,-544,0,1240,805,810,ink,18)
    box(0,-105,0,1260,108,820,wood,12)
    box(0,-58,0,1380,85,940,steel,19)
    for j in range(17):
        box((j-8)*70,-520,-415,55,764,31,"91522f",7)
    for y in [-905,-138]:
        box(0,y,-434,1250,19,27,gold)
    for s in [-1,1]:
        for z in [-270,270]:
            rod((530*s,-1000,z),(530*s,-941,z),42,steel)
        box(s*635,-520,0,28,830,816,green,12)
        for k in range(7):
            box(s*649,-720+k*39,0,6,13,480,ink)
        x=s*305
        box(x,-520,420,590,780,40,green,12)
        box(x,-520,440,548,738,5,"19463f",4)
        for a in [-1,1]:
            front(x+a*140,-210,442,16,30,gold)
        rod((x-166,-210,472),(x+166,-210,472),15,steel)
        for k in range(6):
            box(s*(140+k*66),-730,443,42,13,8,ink)
        for y in [-790,-260]:
            front(s*560,y,442,9,5,steel)
            box(s*560,y,447,9,2,1,black)
    box(0,-424,448,978,171,15,ink,7)
    for y in [-498,-350]:
        box(0,y,457,917,3,3,gold)
    box(0,86,0,1140,205,745,ink,29)
    box(0,94,372,1092,148,17,green,8)
    box(0,98,387,510,119,26,black,12)
    for x in [-430,-290]:
        for z,r,d,c in [(379,47,15,steel),(394,41,26,ink),(420,37,5,gold),(425,32,8,ink)]:
            front(x,90,z,r,d,c)
        box(x,107,434,5,22,3,ivory)
        for k in range(-4,5):
            a=k*.46
            rod((x+52*m.sin(a),90+52*m.cos(a),382),(x+61*m.sin(a),90+61*m.cos(a),382),2,ivory,8)
    for j in range(5):
        box(286+j*24,96,382,9,76,5,black)
    front(440,100,380,43,9,gold)
    front(440,100,389,38,5,black)
    save("Werkbank")

def oven():
    box(0,579,-36,1210,852,690,"913d2b",41)
    box(0,570,318,1080,554,26,black)
    for y in [340,580]:
        box(0,y,417,980,22,150,"b59573")
        box(0,y,492,984,16,6,steel)
    for s in [-1,1]:
        box(s*528,570,407,27,585,200,steel)
        box(s*462,893,444,42,45,230,ink)
    rod((-521,893,561),(521,893,561),23,steel)
    rod((-358,893,561),(358,893,561),25,ink)
    for y in [272,862]:
        box(0,y,406,1100,24,201,steel)
    for k in range(14):
        box(-455+k*70,953,309,47,14,7,ink)
    save("Steinofen")

def press(waffle):
    kind="Waffel" if waffle else "Panini"
    for upper in [False,True]:
        y=0 if upper else 210
        z=330 if upper else 20
        s=-1 if upper else 1
        box(0,y,z,1000,80,660,ink,22)
        box(0,y+42*s,z,974,8,638,"383d40")
        for j in range(14):
            box(-455+j*70,y+s*54,z,19,20,620,steel,5)
        if waffle:
            for j in range(10):
                box(0,y+s*54,z-297+j*66,970,18,18,steel,4)
        if upper:
            box(0,39,330,963,33,600,green if waffle else "315265",15)
            for k in range(18):
                box((k-8.5)*45,56,233,18,4,126,ink)
            for d in [-1,1]:
                tube([(390*d,12,580),(390*d,84,740),(320*d,84,740)],16,steel)
                rod((320*d,84,740),(254*d,84,740),32,gold)
                rod((430*d,-70,0),(490*d,-70,0),80,steel)
                rod((490*d,-70,0),(498*d,-70,0),52,ink)
            rod((-260,84,740),(260,84,740),33,ink)
        else:
            rod((-481,360,-310),(481,360,-310),31,steel)
            for d in [-1,1]:
                box(453*d,275,-310,55,153,79,ink)
        save(kind+("Deckel" if upper else "Platte"))

def ice():
    box(0,620,-160,1040,940,410,steel,36)
    box(0,870,150,990,330,360,"527e8a",32)
    box(0,1028,131,1018,49,428,ink,17)
    for k in range(15):
        box(-420+k*60,425,48,28,220,10,ink)
    for x,c in zip([-270,0,270],[ivory,"c68550",wood]):
        rod((x,565,230),(x,730,230),47,ink)
        rod((x,580,230),(x,612,230),59,gold)
        rod((x,550,230),(x,570,230),26,steel)
        front(x,850,318,70,37,steel)
        front(x,850,355,55,14,c)
        rod((x,879,362),(x,1086,410),14,steel)
        rod((x,1017,394),(x,1098,413),28,ink)
        for j in range(7):
            box(x+(j-3)*29,190,224,13,5,233,steel)
    save("Milcheis")

def roller():
    box(0,184,210,854,18,390,"955636")
    for x in [-470,470]:
        box(x,440,-130,110,540,420,"a66c36",31)
        for y in [340,550]:
            front(x,y,78,32,9,steel)
            front(x,y,87,16,5,gold)
    for y in [340,550]:
        rod((-437,y,-90),(437,y,-90),100,steel,48)
    rod((507,550,-90),(599,550,-90),102,ink)
    rod((590,550,-90),(590,420,130),20,steel)
    rod((590,420,130),(680,420,130),26,gold)
    for k in range(13):
        rod((-390+65*k,705,-280),(-390+65*k,705,70),6,steel)
    for z in [-280,70]:
        rod((-457,705,z),(457,705,z),12,ink)
    save("Walze")

def mixer():
    for x in [-270,270]:
        rod((x,164,-200),(x,998,-200),45,steel)
        rod((x,189,120),(x,208,120),140,steel)
        rod((x,208,120),(x,212,120),117,ink)
        box(x,1000,-24,390,248,606,"973f4a",105)
        box(x,906,0,373,38,519,steel,16)
        rod((x,686,120),(x,894,120),15,steel)
        rod((x,671,120),(x,690,120),30,ink)
        front(x,980,278,34,32,ink)
        front(x,980,310,24,11,gold)
        for k in range(6):
            box(x+(k-2.5)*34,1055,276,12,36,6,ink)
    save("Mixer")

cabinet()
oven()
press(True)
ice()
roller()
mixer()
press(False)
