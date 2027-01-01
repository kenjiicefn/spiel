"""Building site in front of a future branch: sign and fence, plans and tools, delivered furniture.
One model for each payment. Metres, stands on y=0, the front looks towards +z.
Run from kiez-cafe: KIEZ_OUT=/tmp/barista python tests/stadt/baustelle.py
then from projekt: KIEZ_DEST=res://stadt/filialen/ godot --headless -s ../tests/laden/einbau_import.gd -- Bau1 Bau2 Bau3"""
import sys, os
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
from wohnmoebel import *
RED="c8452f/enamel"; WHT="f4efe2/enamel"; STEEL="8d999b/metal"; PLY="c79a66/wood"; CARD="b98a56/cloth"
def zaun(x,w=1.5):
    """Barrier: two posts on feet, two striped boards."""
    with at(x,0,0):
        for s in(-1,1):
            tube([(s*w*.42,0,0),(s*w*.42,1.02,0)],.02,STEEL,8); box(s*w*.42,.03,0,.1,.06,.5,"2b3132/enamel",.02)
        for y in(.45,.88):
            box(0,y,.03,w,.17,.03,WHT,.008)
            for i in range(5): box(-w/2+w*(i+.5)/5,y,.0465,w/11,.17,.003,RED,0,roll=.35)
        lathe(w*.42,1.02,0,[(.05,0),(.055,.02),(.05,.12),(.02,.15),(0,.15)],"ffb347/lamp",14)
def bau1():
    for x in(-1.9,1.9): zaun(x)
    # The sign on two timbers: a cup and two lines.
    for s in(-1,1): box(s*.5,.95,0,.09,1.9,.09,PLY,.01)
    box(0,1.45,.06,1.35,.92,.04,"2f6a50/enamel",.02); box(0,1.45,.0815,1.25,.82,.004,"f6f0e1/enamel",.01)
    lathe(-.33,1.3,.1,[(.1,0),(.13,.02),(.17,.2),(.16,.2),(.12,.03),(0,.03)],"2f6a50/enamel",20,); tube([(-.17,1.46,.1),(-.09,1.45,.1),(-.1,1.37,.1),(-.2,1.35,.1)],.014,"2f6a50/enamel",8)
    for i,w in enumerate((.56,.56,.36)): box(.03+w/2,1.64-i*.15,.086,w,.07,.006,["c8452f","3c4446","8a9a90"][i]+"/enamel",.006)
def bau2():
    # Trestle table with the plans, helmet, sand with a spade, a bucket.
    for s in(-1,1):
        for e in(-1,1): tube([(s*.55,.78,0),(s*.55+e*.16,0,e*.26)],.022,PLY,6)
    box(0,.8,0,1.5,.04,.8,PLY,.006); box(-.1,.823,0,.95,.004,.62,"dfe9f0/plain",0,.06)
    for a in((-.45,-.2,.5,.01),(-.45,.1,.5,.01),(-.45,-.05,.01,.31),(.05,-.05,.01,.31),(-.2,-.05,.01,.31)): box(a[0]+a[2]/2 if a[2]>.1 else a[0],.8262,a[1],a[2],.001,a[3],"2f5f8a/plain",0)
    tube([(.5,.85,-.3),(.62,.85,.3)],.03,"f2ecdc/plain",12)
    lathe(.42,.82,.12,[(.16,0),(.165,.01),(.13,.02),(.125,.06),(.1,.11),(.05,.135),(0,.14)],"e9b93c/enamel",24)
    with at(1.75,0,.1): crumple(0,0,0,1.5,1.2,"d2b27a",22,4,.5); tube([(.1,.25,.1),(.42,1.25,-.1)],.018,PLY,8); box(.07,.2,.11,.2,.02,.28,STEEL,.008,pitch=1.1)
    lathe(-1.25,0,.25,[(.12,0),(.16,.3),(.17,.31),(.155,.31),(.115,.02),(0,.02)],"2b3132/enamel",20); tube([(-1.41,.3,.25),(-1.4,.42,.25),(-1.25,.48,.25),(-1.1,.42,.25),(-1.09,.3,.25)],.006,STEEL,6)
def karton(x,y,z,w,h,d,t=0):
    with at(x,y,z,t): box(0,h/2,0,w,h,d,CARD,.008); box(0,h+.001,0,.06,.002,d,"e6d3a8/cloth",0); box(0,h*.75,d/2+.001,.06,h*.5,.002,"e6d3a8/cloth",0); box(w*.25,h*.35,d/2+.001,w*.28,h*.22,.002,"f6f0e1/plain",0)
def stuhl(x,z,t):
    with at(x,0,z,t):
        for a in(-1,1):
            for e in(-1,1): tube([(a*.19,0,e*.19),(a*.165,.45,e*.165)],.014,"2b3132/metal",7)
        box(0,.47,0,.42,.04,.42,"c8452f/cloth",.018); [tube([(a*.17,.47,-.18),(a*.17,.86,-.23)],.012,"2b3132/metal",7) for a in(-1,1)]; box(0,.78,-.215,.4,.2,.03,PLY,.012,pitch=-.1)
def bau3():
    # A pallet of boxes, a wrapped coffee machine and the first chairs.
    with at(-1.05,0,0):
        for i in range(5): box(-.5+i*.25,.12,0,.18,.02,.95,PLY,.003)
        for z in(-.42,0,.42): box(0,.055,z,1.2,.11,.1,"a98258/wood",.004)
        karton(-.28,.13,-.1,.55,.5,.6); karton(.32,.13,-.05,.5,.4,.55,.06); karton(.25,.53,-.08,.42,.3,.4,-.12); karton(-.27,.63,-.1,.4,.25,.35,.1)
    with at(.35,0,-.05):
        box(0,.06,0,.95,.12,.7,"a98258/wood",.006); box(0,.38,0,.85,.5,.55,"c9d2d2/metal",.06); box(0,.66,-.05,.8,.06,.42,"2f5a63/enamel",.02)
        for s in(-1,1): tube([(s*.22,.3,.28),(s*.22,.3,.42)],.022,"2b3132/enamel",8); lathe(s*.22,.32,.27,[(.045,0),(.045,.05),(0,.05)],CH,16)
        for y in(.24,.52): box(0,y,0,.865,.03,.565,"c8452f/cloth",.004)
    stuhl(1.35,.1,-.35); stuhl(1.9,-.15,.4); stuhl(1.75,.45,-2.5)
if __name__=="__main__":
    for n,f in(("Bau1",bau1),("Bau2",bau2),("Bau3",bau3)): R.seed(5); f(); save(n)
