"""Kiezkurier, the game on the player's computer: a night ride through a neon quarter with
coffee on the back. Simple shapes and strong colours, stadt/spiel.gdshader bends the road.
The road runs along -z, three lanes at x -2, 0 and 2.
Run from kiez-cafe: KIEZ_OUT=/tmp/barista python tests/stadt/kiezkurier.py [Name ...]
then from projekt: KIEZ_DEST=res://stadt/zocker/ godot --headless -s ../tests/laden/einbau_import.gd -- Name ..."""
import sys, os
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
from wohnmoebel import *
P="ff4fa3/lamp"; C="3fe0ff/lamp"; Y="ffd257/lamp"; G="5cf2a0/lamp"; ROAD="2a2340/plain"; NAVY="1b1733/plain"
def strasse():      # 20 m, can be repeated
    box(0,-.05,0,7.2,.1,20,ROAD,0)
    for s in(-1,1):
        box(s*3.62,.03,0,.07,.07,20,P if s<0 else C,0); box(s*5.1,.06,0,2.9,.16,20,"463a66/plain",0); [box(s*5.1,.142,-9+i*2,2.9,.004,.05,"352b52/plain",0) for i in range(10)]
        [box(s*1.,.004,-8.75+i*2.5,.11,.006,1.3,"e9def7/plain",0) for i in range(8)]
        for z in(-6.,4.):
            q=z+(2.5 if s>0 else 0); rod((s*4.05,.1,q),(s*4.05,4.2,q),.1,"5b4d86/plain",8); tube([(s*4.05,4.1,q),(s*3.9,4.5,q),(s*3.2,4.6,q)],.045,"5b4d86/plain",8); box(s*3.1,4.53,q,.5,.07,.2,Y,.01)
        for z in(-1.,9.-2.5):
            q=z if s>0 else z-3; box(s*4.5,.35,q,.7,.5,.7,"8f5a8a/plain",.03); rod((s*4.5,.5,q),(s*4.5,1.6,q),.12,"6b4a5f/plain",7); [ball(s*4.5+a,h,q+e,r,r*.85,r,t,9,6) for a,h,e,r,t in((0,2.1,0,.8,"2f9a8a/plain"),(.35,1.8,.3,.5,"27857c/plain"),(-.35,2.45,-.2,.5,"43b79a/plain"))]
def haus(k):        # 10 m of street, faces -x, stands on the right
    tone,trim,sign=[("7a3f8c","c86bb8",C),("2f5a94","5fa6d8",P),("a04a62","f08a7a",Y),("3a7a7c","7fd6c0",P),("5a468f","a88be0",G)][k]; h=[9,13,7.5,11,16][k]
    box(3,h/2,0,6,h,9.8,tone+"/plain",.05); box(-.1,h+.1,0,.5,.3,10,trim+"/plain",.03); box(-.06,3.5,0,.2,.22,10,trim+"/plain",.02)
    Q=random.Random(k+3); n=int((h-4)/2.3)
    for j in range(n):
        for i in range(4):
            z=-3.6+i*2.4; y=5+j*2.3; lit=Q.random()<.55; box(-.03,y,z,.12,1.5,1.25,trim+"/plain",.02); box(-.1,y,z,.03,1.3,1.05,[Y,"ffb36b/lamp","fff0b8/lamp"][Q.randrange(3)] if lit else "241d42/plain",0); box(-.13,y,z,.02,1.3,.06,trim+"/plain",0); lit and Q.random()<.5 and box(-.125,y-.35,z+.2,.01,.6,.4,"7a4a3a/plain",0)
    # Shop: lit window, door, awning and a neon sign.
    box(-.04,1.75,-1.2,.1,2.5,5.6,"ffdf9c/lamp",0); [box(-.1,1.75,-4+i*1.4,.08,2.5,.09,NAVY,0) for i in range(5)]; box(-.1,.45,-1.2,.1,.7,5.7,trim+"/plain",.02); box(-.06,1.5,3.1,.1,2.8,1.3,"3a2f5c/plain",.02); box(-.12,1.8,3.1,.02,1.6,.8,"ffb36b/lamp",0)
    for i in range(10): box(-.75,3.15,-4.1+i*.64,1.5,.05,.62,[trim,"f6ecff"][i%2]+"/plain",0,0,0,.28)
    word=["KAFFEE","ARCADE","PIZZA","VINYL","KINO"][k]
    with at(-.2,3.95,-1.2,-PI/2): text(word,0,0,0,.85,sign,.08)
    with at(-.9,6.4,4.1): box(0,0,0,1.3,2.,.14,NAVY,.03); [(box(0,s*.96,a*.08,1.26,.05,.02,sign,0),box(s*.62,0,a*.08,.05,1.9,.02,sign,0)) for s in(-1,1) for a in(-1,1)]; [[lathe_ring2(0,.1,a*.08,.36,.06,sign)] for a in(-1,1)]
def lathe_ring2(x,y,z,r,w,c):
    with at(x,y,z,0,PI/2): lathe(0,-.015,0,[(r-w,0),(r,0),(r,.03),(r-w,.03),(r-w,0)],c,20)
def kurier():       # The rider, seen from behind
    for z,r in((.55,.34),(-.68,.34)):
        with at(0,.36,z,0,0,PI/2): lathe(0,-.03,0,[(r-.05,0),(r,.01),(r,.05),(r-.05,.06),(r-.05,0)],"16122b/plain",22); lathe(0,-.035,0,[(r-.085,0),(r-.06,0),(r-.06,.07),(r-.085,.07),(r-.085,0)],C,22); lathe(0,-.05,0,[(0,0),(.05,0),(.05,.1),(0,.1)],"e9def7/plain",10)
    tube([(0,.36,.55),(0,.5,.12),(0,.95,.2)],.035,P,7); tube([(0,.5,.12),(0,.95,-.5),(0,.36,-.68)],.035,P,7); tube([(0,.9,.18),(0,.95,-.5)],.035,P,7); tube([(-.3,1.12,-.42),(0,1.1,-.55),(.3,1.12,-.42)],.025,"e9def7/plain",7); box(0,.98,.24,.17,.07,.28,"16122b/plain",.03); box(0,.66,.62,.12,.1,.04,"ff3b3b/lamp",.01)
    for s,k in((-1,.0),(1,.16)):
        tube([(s*.11,1.0,.18),(s*.15,.78+k,-.22),(s*.14,.36+k,-.02)],.085,"2c4a8a/plain",9,.055); box(s*.14,.31+k,-.06,.1,.09,.27,"f6ecff/plain",.03); tube([(s*.2,1.48,-.02),(s*.33,1.26,-.2),(s*.28,1.13,-.42)],.06,"ffb040/plain",8)
    with at(0,1.25,.06,0,-.35): box(0,.02,0,.42,.6,.26,"ffb040/plain",.09)
    with at(0,1.3,.34,0,-.2):
        box(0,.05,0,.56,.56,.42,"12a594/plain",.03); box(0,.05,.215,.5,.5,.01,"0e8578/plain",.01); [box(s*.275,.05,.222,.02,.52,.01,Y,0) for s in(-1,1)]; [box(0,.05+s*.265,.222,.56,.02,.01,Y,0) for s in(-1,1)]
        prism([(-.13,.14),(-.1,-.1),(.08,-.1),(.11,.14)],.222,.236,"fff6e6/lamp"); tube([(.1,.09,.23),(.18,.08,.23),(.17,0,.23),(.08,-.02,.23)],.015,"fff6e6/lamp",6); [tube([(-.06+i*.05,.18,.23),(-.045+i*.05,.215,.23),(-.06+i*.05,.25,.23)],.009,"fff6e6/lamp",5) for i in range(3)]
    ball(0,1.72,-.14,.13,.15,.14,"c98f6b/plain",12,8); ball(0,1.79,-.13,.17,.14,.2,P.replace("lamp","plain"),14,8); box(0,1.8,.06,.14,.03,.02,"ff3b3b/lamp",.005)
def taxi():
    box(0,.55,0,1.7,.5,3.9,"ffc53d/plain",.12); box(0,1.02,.15,1.45,.55,2.,"ffc53d/plain",.16); box(0,1.05,1.14,1.2,.36,.06,"2b2450/plain",.02,0,-.3); [box(s*.73,1.05,.15,.02,.32,1.6,"2b2450/plain",.01) for s in(-1,1)]; [box(s*.6,.66,1.96,.34,.13,.03,"ff3b3b/lamp",.01) for s in(-1,1)]; box(0,.45,1.96,.5,.14,.02,"f6ecff/plain",.01); box(0,.33,1.95,1.6,.14,.08,"3a2f5c/plain",.02); box(0,1.4,.1,.6,.2,.24,"fff0b8/lamp",.03)
    [wheel(s*.8,z) for s in(-1,1) for z in(-1.2,1.2)]; [box(-.72+i*.16,.8,1.97,.08,.06,.01,K,0) for i in range(10)]
def wheel(x,z,r=.33):
    with at(x,r,z,0,0,PI/2): lathe(0,-.1,0,[(0,0),(r,0),(r,.2),(0,.2)],"16122b/plain",16); lathe(0,-.11,0,[(0,0),(r*.5,0),(r*.5,.22),(0,.22)],"8f83b8/plain",10)
def laster():
    box(0,1.75,.4,2.0,2.6,4.6,"7d5bd0/plain",.06); box(0,1.75,2.71,1.8,2.3,.03,"6a49bb/plain",.02); box(0,1.75,2.73,.03,2.3,.02,NAVY,0); [box(s*.92,.6,2.72,.14,.3,.03,"ff3b3b/lamp",.01) for s in(-1,1)]; box(0,.42,.2,1.9,.2,5,"2b2450/plain",.02); box(0,1.3,-2.6,1.9,1.8,1.3,"f6ecff/plain",.1); [box(-.8+i*.32,.42,2.76,.16,.16,.02,[Y,"ff3b3b/lamp"][i%2],0) for i in range(6)]; [wheel(s*.9,z,.42) for s in(-1,1) for z in(-2.5,1.6)]
    with at(0,2.1,2.74): text("EILIG",0,0,0,.5,Y,.02)
    [box(0,3.0,2.74,1.7,.04,.02,P,0)]
def sperre():       # Low enough to jump
    [rod((s*.75,0,e*.2),(s*.75,.75,0),.07,"f6ecff/plain",7) for s in(-1,1) for e in(-1,1)]; box(0,.58,0,1.85,.26,.07,"f6ecff/plain",.02); [box(-.72+i*.36,.58,.037,.17,.25,.01,"ff5a3c/lamp",0,0,0,-.5) for i in range(5)]; [ball(s*.78,.84,0,.085,.085,.085,Y,10,6) for s in(-1,1)]
def tonnen():
    for x,c in((-.48,"2f9a8a"),(.48,"d9618c")):
        prism([(x-.3,.1),(x+.3,.1),(x+.38,1.05),(x-.38,1.05)],-.36,.36,c+"/plain"); box(x,1.1,0,.84,.1,.84,shade(c,1.25)+"/plain",.03); box(x,.65,.37,.3,.3,.01,"f6ecff/plain",.01); rod((x-.36,.1,-.25),(x+.36,.1,-.25),.2,"16122b/plain",10)
    ball(0,1.35,0,.3,.26,.3,"3a2f5c/plain",12,7)
def becher():
    turn(0,0,0,[(0,0),(200,0),(290,560),(280,560),(0,540)],"fff6e6/lamp",18); lathe(0,.18,0,[(.235,0),(.28,.22)],"ff9d3c/lamp",18); lathe(0,.56,0,[(.3,0),(.3,.05),(.25,.1),(0,.1)],P,18)
def bohne():
    with at(0,.35,0,0,0,.5): ball(0,0,0,.25,.36,.2,Y,18,12); tube([(0,.36,.0),(.05,.18,.17),(-.05,0,.205),(.05,-.18,.17),(0,-.36,0)],.03,"b8741a/plain",7)
def himmel():       # Far behind everything: striped sun and the roofs of the city
    n=40; r=17
    for i in range(13):
        a=-PI*.03+i*.083*PI/2*1.0; y0=r*m.sin(-.5+i*.16); y1=y0+1.35*(1.9 if i>7 else .55+i*.14)
        if y1>r: continue
        w0=m.sqrt(max(0,r*r-y0*y0)); w1=m.sqrt(max(0,r*r-min(y1,r)**2)); c=["ff3f8e","ff4f88","ff6080","ff7078","ff8270","ff9468","ffa662","ffb85e","ffc95c","ffd65c","ffe066","ffe873","fff08a"][i]; add([(-w0,y0+10,0),(w0,y0+10,0),(w1,y1+10,0),(-w1,y1+10,0)],[(0,1,2,3)],c+"/lamp")
    Q=random.Random(8); x=-90
    while x<90:
        w=Q.uniform(4,9); h=Q.uniform(5,17)*(1 if abs(x)>14 else .4); box(x+w/2,h/2-4,2,w,h+8,1,"3b2465/lamp",0); [box(x+1+i*1.3,1.5+j*1.6,2.52,.5,.7,.02,["ffb86b/lamp","ff7ab8/lamp"][(i+j)%2],0) for i in range(int(w/1.4)) for j in range(int(h/1.9)) if Q.random()<.4]; x+=w+.3
things=dict(SpielStrasse=strasse,SpielKurier=kurier,SpielTaxi=taxi,SpielLaster=laster,SpielSperre=sperre,SpielTonnen=tonnen,SpielBecher=becher,SpielBohne=bohne,SpielHimmel=himmel); things.update({"SpielHaus%d"%k:(lambda k=k:haus(k)) for k in range(5)})
if __name__=="__main__":
    for n in sys.argv[1:] or list(things): R.seed(sum(map(ord,n))); things[n](); save(n)
