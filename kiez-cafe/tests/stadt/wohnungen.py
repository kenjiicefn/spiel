"""The five homes of the player from inside, from the cellar hole to the penthouse, and what
lies outside their windows. Rooms like filialraeume.py: metres, origin on the floor in the
middle, entrance towards +z. The plan keeps the places of the eight pieces of furniture,
of the three extras and of the mess.
Run from kiez-cafe: KIEZ_OUT=/tmp/barista python tests/stadt/wohnungen.py [Wohnung0 Aussicht1 ...]
then from projekt: KIEZ_DEST=res://stadt/wohnungen/ godot --headless -s ../tests/laden/einbau_import.gd -- Wohnung0 ...
and KIEZ_OUT=... godot --headless -s ../tests/stadt/wohnungen_import.gd"""
import sys, os
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
import bausatz as kit
from aussichten import *
from wohnmoebel import pillow
# Ground taken by a piece, seen from its back in the middle: middle x, middle z, width, depth.
FOOT=[[(0,1.08,1.9,2.16)],[(0,.33,2.55,.68)],[(0,.47,2.35,.95)],[(0,.5,2.35,1.),(0,1.65,1.1,.6),(0,3.,2.1,.45)],[(0,.36,1.45,.74),(0,.98,.5,.5)],[(0,.3,1.7,.62)],[(0,0,.4,.4)],[]]
def place(x,z,t,rects):
    for a,c,w,d in rects:
        s,k=round(m.sin(t)),round(m.cos(t)); X,Z=x+a*k+c*s,z-a*s+c*k; block(X,Z,*((w,d) if k else (d,w)))
def slots(*rows):
    """Places for bed, kitchen, bath, sofa, desk, wardrobe, lamp, rug."""
    plan["slots"]=[list(r) for r in rows]
    for r,f in zip(rows,FOOT): place(*r,f)
def extras(*rows):
    """x, y, z, turn and the ground it needs."""
    plan["extras"]=[list(r[:4]) for r in rows]; plan["foot"]=[[] for _ in rows]
    for i,r in enumerate(rows):
        n=len(plan["block"]); place(r[0],r[2],r[3],r[4]); plan["foot"][i]=plan["block"][n:]; del plan["block"][n:]
def zock(x,z,turn): plan["zock"]=[x,z,turn]  # the gaming corner, its size depends on what the player owns
def mess(*rows): plan["mess"]=[list(r) for r in rows]
def crack(pts,z=.003): tube([(x,y,z) for x,y in pts],.0035,"4a443b/plain",3)
def stain(x,y,r,c,seed=1):
    Q=random.Random(seed)
    for i in range(9): a=i*2.4; q=r*.5*(i/9)**.5; lathe_f(x+q*m.cos(a),y+q*m.sin(a),.0005+.0003*i,r*Q.uniform(.3,.62),.0006,tint(c,i,5,.18)+"/plain",20)
def door(tone,metal=GOLD,w=1.,side="front",x=0,inset=None):
    with at(*frame(side)[0]):
        for s in(-1,1): box(x+s*(w/2+.05),1.07,-.04,.1,2.14,.26,tone,.012)
        box(x,2.18,-.04,w+.2,.1,.26,tone,.012); box(x,1.05,-.07,w,2.1,.05,inset or tone,.008); [box(x+s*w*.24,h,-.04,w*.38,l,.02,shade((inset or tone)[:6],.9)+"/"+(inset or tone)[7:],.008) for s in(-1,1) for h,l in((.52,.78),(1.5,.92))]
        rod((x+w*.4,1.02,-.04),(x+w*.4,1.02,.03),.02,metal); rod((x+w*.4,1.02,.03),(x+w*.28,1.02,.03),.022,metal)
def sashes(side,x,y,w,h,tone,cross=.68):
    """Old double window with a transom."""
    with at(*frame(side)[0]):
        for s in(-1,1): box(x+s*(w/2-.03),y+h/2,-.06,.09,h,.18,tone,.01)
        for q in(.03,h*cross,h-.03): box(x,y+q,-.06,w,.07,.14,tone,.01)
        box(x,y+h*cross/2,-.05,.09,h*cross,.12,tone,.01); box(x,y-.03,.08,w+.2,.05,.3,tone,.014); [knob(x+s*.03,y+h*cross/2,.02,.018,GOLD) for s in(-1,1)]
    plan["glass"].append([0,0,0,0,0,0]); plan["glass"].pop()
def drape(side,x,y,h,c,w=.4,n=6):
    with at(*frame(side)[0]): [tube([(x-w/2+w*i/(n-1),y+h,.14+.03*(i%2)),(x-w/2+w*i/(n-1)*.96,y+h*.5,.15+.035*(i%2)),(x-w/2+w*i/(n-1),y,.14+.03*(i%2))],.045,tint(c,i,3,.08)+"/cloth",7) for i in range(n)]
def radiator(side,x,w=1.,c="e9e4d6",y=.1):
    with at(*frame(side)[0]): [box(x-w/2+.04+i*.085,y+.32,.09,.07,.6,.13,c+"/enamel",.028) for i in range(int(w/.085))]; [rod((x-w/2,y+h,.09),(x+w/2,y+h,.09),.03,c+"/enamel") for h in(.07,.56)]; rod((x+w/2,y+.07,.09),(x+w/2,0,.09),.022,c+"/enamel")
def spotlights(pts,y,metal=GOLD,tone="ffe7c2",power=.9):
    for i,(x,z) in enumerate(pts): lathe(x,y-.03,z,[(0,0),(.05,0),(.06,.03),(0,.03)],metal,18); lathe(x,y-.032,z,[(0,0),(.042,.001)],WARM,16)

def stool(x,z,c,leg,h=.62):
    [tube([(x+a*.17,0,z+e*.17),(x+a*.11,h,z+e*.11)],.013,leg,7) for a in(-1,1) for e in(-1,1)]; [rod((x+a*.155,.2,z-.155),(x+a*.155,.2,z+.155),.016,leg,6) for a in(-1,1)]; lathe(x,h,z,[(0,0),(.17,0),(.18,.02),(.17,.05),(0,.055)],c,24)
def esstisch(x,z):
    """Round table with three bentwood chairs, set for breakfast."""
    with at(x,0,z):
        lathe(0,0,0,[(.26,0),(.27,.02),(.07,.07),(.045,.12),(.045,.66),(.09,.71),(0,.71)],"6e4630/wood",28); lathe(0,.71,0,[(.5,0),(.52,.012),(.52,.03),(.5,.04),(0,.04)],"b9854f/wood",48)
        for i in range(3):
            a=m.tau*(i+.35)/3
            with at(.72*m.sin(a),0,.72*m.cos(a),a+PI):
                [tube([(q*.17,0,e*.17),(q*.15,.44,e*.15)],.014,"3a2a20/wood",7) for q in(-1,1) for e in(-1,1)]; lathe(0,.44,0,[(.19,0),(.2,.015),(.19,.035),(0,.03)],"c9975e/wood",26)
                tube([(-.17,.46,-.14),(-.19,.75,-.19),(-.1,.92,-.22),(.1,.92,-.22),(.19,.75,-.19),(.17,.46,-.14)],.014,"3a2a20/wood",8); tube([(-.09,.46,-.16),(-.1,.72,-.2),(0,.83,-.215),(.1,.72,-.2),(.09,.46,-.16)],.009,"3a2a20/wood",7)
        lathe(0,.75,0,[(.055,0),(.075,.06),(.05,.14),(.035,.17),(.045,.19),(.038,.19),(.0,.15)],"2f5a4f/enamel",24); [tube([(0,.9,0),(.07*m.cos(q*1.3),1.05,.07*m.sin(q*1.3)),(.12*m.cos(q*1.3),1.12+.03*(q%2),.12*m.sin(q*1.3))],.005,"5f8a4f/plain",5,.003) or ball(.12*m.cos(q*1.3),1.13+.03*(q%2),.12*m.sin(q*1.3),.035,.03,.035,["f0b45f","fff8ee","e08a6a"][q%3]+"/plain",10,6) for q in range(5)]
        for a in(.7,2.9): turn(.3*m.sin(a),.75,.3*m.cos(a),[(0,0),(70,0),(88,9),(86,12),(0,6)],"fffdf8/enamel",28); turn(.3*m.sin(a+.6),.75,.3*m.cos(a+.6),[(0,0),(26,0),(38,58),(35,58),(24,8),(0,8)],["d9a05f","7fa3a0"][a>1]+"/enamel",20)
    block(x,z,1.55,1.55)
def werktisch(x,z):
    """Old workbench of the printers as a high table with four stools."""
    with at(x,0,z):
        box(0,.88,0,2.1,.08,.78,"8a5f3c/wood",.012); [box(0,.922,-.29+i*.145,2.08,.004,.136,tint("9a6c46",i,4,.16)+"/wood",.001) for i in range(5)]
        for s in(-1,1):
            [rod((s*.9,0,e*.32),(s*.9,.84,e*.32),.055,"2b3335/metal",10) for e in(-1,1)]; box(s*.9,.12,0,.05,.05,.64,"2b3335/metal",.008); tube([(s*.9,.15,-.3),(s*.9,.8,.3)],.014,"2b3335/metal",8)
        box(0,.3,0,1.8,.03,.5,"6e4a30/wood",.006); [box(-.6+i*.42,.39,0,.34,.15,.4,["b5623f","2f4f47","d9a05f","efe3cb"][i]+"/enamel",.014) for i in range(4)]
        for i,c in enumerate(("b5623f","2f4f47","b5623f","2f4f47")): stool(-.55+(i%2)*1.1,(-.68 if i<2 else .68),c+"/cloth","2b3335/metal")
        for i,ch in enumerate("KAFFEE"): box(-.72+i*.115,.965,.14,.1,.08,.1,["6e4630","b5623f","2f4f47"][i%3]+"/wood",.006); say(ch,-.72+i*.115,.93,.193,.065,0,"fff3dc/plain",.004)
        lathe(.55,.924,-.05,[(0,0),(.17,0),(.2,.05),(.19,.055),(.15,.014),(0,.012)],"efe9dc/enamel",32); [ball(.55+.08*m.cos(q*2.1),.985,-.05+.08*m.sin(q*2.1),.042,.04,.042,["d9822b","c8452f","e9b93c"][q%3]+"/plain",14,9) for q in range(4)]
    block(x,z,2.2,1.75)
def laeufer(x,z,w,d,c,edge,lines):
    box(x,.006,z,w,.012,d,c,.004); [box(x+s*(w/2-.09),.0135,z,.025,.003,d-.16,edge,.001) for s in(-1,1)]; [box(x,.0135,z+s*(d/2-.09),w-.16,.003,.025,edge,.001) for s in(-1,1)]
    for i in range(lines):
        q=z-d/2+d*(i+.5)/lines; tube([(x-w*.28,.0135,q),(x,.0135,q-d/lines*.34),(x+w*.28,.0135,q),(x,.0135,q+d/lines*.34),(x-w*.28,.0135,q)],.006,edge,4)
def feuerrund(x,z):
    """Sunken looking lounge: curved sofa around a bowl of fire, open to the middle of the room."""
    with at(x,0,z):
        lathe(0,.0,0,[(1.62,0),(1.62,.012),(0,.013)],"d8cdb8/cloth",64); [tube([(r*m.cos(m.tau*i/60),.0135,r*m.sin(m.tau*i/60)) for i in range(61)],.007,GOLD,4,caps=False) for r in(1.5,.72)]
        n=9
        for i in range(n):   # Seats from a quarter past the front round to the back
            a=PI*.3+PI*1.4*(i+.5)/n
            with at(1.16*m.cos(a),0,1.16*m.sin(a),PI/2-a):
                w=.56; box(0,.07,.0,w,.1,.56,"3a2c22/wood",.006); box(0,.27,-.03,w-.008,.3,.64,tint("e9e0cf",i,3,.05)+"/cloth",.06); box(0,.56,.27,w+.06,.42,.17,tint("dfd4bf",i,4,.05)+"/cloth",.07)
                if i in(1,4,7): pillow(.02,.55,.13,.38,.13,.38,["2b3d5c","c8452f","2b3d5c"][i//3]+"/cloth",.1,1.2)
        lathe(0,0,0,[(.3,0),(.31,.02),(.2,.12),(.24,.2),(.44,.34),(.46,.37),(.42,.37),(.36,.33),(0,.31)],"2b3236/stone",48); lathe(0,.345,0,[(.445,0),(.47,.012),(.445,.024)],GOLD,48)
        Q=random.Random(4)
        for i in range(26): a=i*2.4; r=.34*(i/26)**.5; ball(r*m.cos(a),.33,r*m.sin(a),.045,.035,.045,tint("4a4643",i,5,.2)+"/stone",8,5)
        for i in range(11):
            a=i*2.4; r=.22*(i/11)**.5; h=.34-.5*r+Q.uniform(-.05,.05); X,Z=r*m.cos(a),r*m.sin(a); lathe(X,.34,Z,[(0,0),(.05,.05),(.055,.1),(.03,h*.7),(0,h)],["ff9a3c","ffc45e","ffe2a0"][i%3]+"/lamp",10)
    for i in range(9): a=PI*.3+PI*1.4*(i+.5)/9; block(x+1.24*m.cos(a),z+1.24*m.sin(a),.62,.62)
    block(x,z,.8,.8)
# ------------------------------------------------------------ 0 the cellar hole
def keller():
    begin(6.4,7.4,2.35); w,d=6.4,7.4; P="b3a684/plain"
    box(0,-.1,0,w+.4,.12,d+.4,"4a443b/stone",0)
    for i in range(33):
        z=-d/2-(i*.73)%1.6; j=0
        while z<d/2:
            a,e=max(-d/2,z),min(d/2,z+1.6)
            if e-a>.05 and not(i in(6,7) and j==2): slab(-w/2+w*(i+.5)/33,-.02,(a+e)/2,w/33-.007,.04,e-a-.006,tint("83694a",i*3+j,6,.34)+"/wood",.004)
            z+=1.6; j+=1
    # Lino that gave up, a patch of bare concrete.
    box(-1.9,.004,-2.6,2.4,.008,2.0,"8c8a72/plain",.002,.03); [box(-2.9+i*.4,.0085,-3.4+j*.4,.19,.001,.19,"a39f82/plain",0,.03) for i in range(6) for j in range(5) if (i+j)%2==0]
    wall("front",P,[(1.6,0,1.0,2.1)],"5b4a38/wood"); wall("back",P,[(1.5,1.42,1.15,.55)],"5b4a38/wood"); wall("left",P,(),"5b4a38/wood"); wall("right",P,(),"5b4a38/wood"); door("6b5a44/wood","8d8f86/metal",1.,"front",1.6)
    with at(*frame("front")[0]): [box(1.6+.0,1.5+i*.14,-.035,.0,.0,.0,K,0) for i in range(0)]; box(1.96,1.3,-.035,.1,.16,.02,"8d8f86/metal",.004); box(1.3,1.36,-.03,.2,.28,.004,"f3eee0/plain",0,0,0,.06); box(1.3,1.44,-.027,.16,.04,.002,"c8452f/plain",0,0,0,.06); [box(1.3,1.38-i*.03,-.027,.14,.008,.002,"8c877a/plain",0,0,0,.06) for i in range(4)]
    # Window at the height of the pavement, one pane is cardboard.
    with at(*frame("back")[0]):
        for s in(-1,0,1): box(1.5+s*.56,1.695,-.07,.05,.55,.08,"8d8266/wood",.008)
        for h in(1.44,1.95): box(1.5,h,-.07,1.16,.05,.08,"8d8266/wood",.008)
        box(1.78,1.695,-.05,.52,.46,.01,"b98f5c/plain",.002); [box(1.78+s*.2,1.695,-.042,.05,.5,.003,"8f9a98/plain",0,0,0,.1*s) for s in(-1,1)]
        box(1.5,1.38,.03,1.35,.04,.18,"8d8266/wood",.01); [rod((1.0+i*.17,1.42,-.17),(1.0+i*.17,1.98,-.17),.016,"4a4440/metal",6) for i in range(7)]
    # Peeling paper, damp and the bricks behind it.
    with at(*frame("left")[0]):
        for i in range(15):
            x=-3.45+i*.49
            if i in(4,5,9): continue
            box(x,1.22,.003,.47,2.2,.005,tint("a8a878",i,4,.07)+"/plain",.001); [lathe_f(x+.1*(-1)**j,.35+j*.36,.0055,.06,.001,"8f9468/plain",10) for j in range(6)]
            if i in(3,10): tube([(x,2.3,.01),(x+.05,2.0,.09),(x+.1,1.75,.05)],.05,"c9c3a0/plain",7,.02)
        for r in range(8):
            for q in range(6):
                X=-1.5+q*.19+.09*(r%2); Y=.75+r*.082
                if abs(X+1.)/.62+abs(Y-1.05)/.42<1.1: box(X,Y,.004,.18,.07,.02,tint("8f4a34",r*3+q,6,.3)+"/stone",.005)
    for side,x,y,r,c,q in(("back",-2.5,1.95,.5,"7c7a5c",2),("back",-1.3,2.1,.32,"86805f",3),("right",-2.7,.45,.5,"7c7a5c",4),("right",1.1,2.05,.4,"8a7a52",5),("front",-2.3,.5,.45,"7c7a5c",6),("left",2.7,.4,.4,"7c7a5c",7)):
        with at(*frame(side)[0]): stain(x,y,r,c,q)
    with at(*frame("right")[0]): crack([(-.4,2.35),(-.25,2.0),(-.34,1.7),(-.1,1.4),(-.16,1.15)]); crack([(-.25,2.),(.05,1.85),(.12,1.65)])
    with at(*frame("back")[0]): crack([(.3,2.35),(.42,2.05),(.34,1.8),(.5,1.5),(.44,1.2),(.6,.9)]); crack([(.34,1.8),(.1,1.62)])
    ceiling("9a9178/plain")
    # Pipes under the ceiling, one drips into a bucket.
    for x,c,r in((-2.95,"9c5a34/metal",.05),(-2.78,"8d8f86/metal",.035),(-2.6,"b9b2a0/enamel",.06)): rod((x,2.2,-3.7),(x,2.2,3.7),r*2,c,12); [box(x,2.27,z,r*2.4,.12,.03,"4a4440/metal",.004) for z in(-2.6,0,2.4)]
    tube([(-2.6,2.2,1.9),(-1.,2.2,1.9),(1.2,2.2,1.9),(3.2,2.2,1.9)],.045,"b9b2a0/enamel",10); [lathe(-2.6,2.14,z,[(.075,0),(.075,.12)],"a5482f/metal",14) for z in(1.9,-1.)]
    turn(-2.35,.0,2.75,[(0,0),(105,0),(140,230),(146,236),(136,232),(102,10),(0,10)],"8fa3a0/metal",26); lathe(-2.35,.12,2.75,[(.118,0),(0,.002)],"6f8f98/enamel",24); tube([(-2.48,.23,2.75),(-2.35,.12,2.9),(-2.22,.23,2.75)],.005,CH_,5) ; knob(-2.35,2.1,2.75,.012,"a9cbd4/enamel",8); rod((-2.6,2.2,2.75),(-2.35,2.17,2.75),.05,"b9b2a0/enamel",8)
    # The bulb on its wire, a fuse box, a broken heater, boxes from the last move.
    rod((0,2.35,0),(0,1.98,0),.008,K,5); lathe(0,1.92,0,[(.018,0),(.018,.07),(0,.08)],K,10); ball(0,1.87,0,.035,.05,.035,WARM,14,9); lampe(0,1.72,.1,.95,"ffd28a")
    with at(*frame("right")[0]): box(-2.9,1.55,.06,.36,.5,.12,"8c9a94/enamel",.01); box(-2.9,1.62,.124,.24,.16,.006,K,.002); [box(-2.97+i*.07,1.62,.13,.03,.07,.02,["f3eee0/enamel","c8452f/enamel"][i==1],.004) for i in range(3)]; tube([(-2.9,1.8,.06),(-2.9,2.3,.06)],.014,"b9b2a0/enamel",6)
    radiator("back",1.5,.9,"b8ad8f",.12); 
    for x,z,s,t in((2.86,-3.38,.5,.1),(2.84,-3.4,.38,-.25),(-.2,3.35,.42,.2)):
        y=.5 if s==.38 else 0; box(x,y+s*.42,z,s,s*.84,s*.8,"b98f5c/wood",.006,t); box(x,y+s*.845,z,s*.12,.004,s*.8,"d9c79c/plain",0,t)
    block(2.86,-3.38,.55,.5); block(-.2,3.35,.5,.4); block(-2.35,2.75,.3,.3); block(1.5,-3.6,1.,.2)
    with at(2.885,.2,-3.155,.1): say("UMZUG",0,0,0,.1,0,"4a443b/plain",.003)
    slots([-2.1,-3.6,0],[3.1,-1.9,-PI/2],[3.1,1.1,-PI/2],[-3.15,.55,PI/2],[-2.0,3.6,PI],[.1,-3.6,0],[-2.85,-1.15,0],[-1.,.55,PI/2])
    extras([1.5,0,-3.1,0,[(0,.16,.55,.3)]],[0,2.18,-3.62,0,[]],[-2.05,1.6,-3.67,0,[]],[-3.2,1.5,2.42,PI/2,[]],[.48,0,3.66,PI,[(0,.3,.66,.62)]]); mess([.55,0,.9,.4],[1.2,0,-1.9,0],[2.78,.9,-2.55,-PI/2])
    lampe(2.3,1.9,-1.4,.5,"ffd9a0"); lampe(-2.,1.75,-2.3,.42,"ffcf8a"); zock(3.14,2.98,-PI/2); plan["out"]=[1.6,3.6]; plan["start"]=[-.55,-1.3,.0]
CH_="8d8f86/metal"; RAW="a98258/wood"
# ------------------------------------------------------------ 1 a room in an old tenement
def altbau():
    begin(8.4,8.2,3.3); w,d=8.4,8.2; C="dfe3cf/plain"; T="fbf7ec/wood"
    box(0,-.1,0,w+.4,.12,d+.4,"4a2f20/base",0)
    # Herringbone.
    l,q=.6,.1
    for i in range(-2,int(w/(l*.7071))+3):
        for j in range(-4,int(d/(q*1.4142))+4):
            s=1 if i%2 else -1; x=-w/2+i*l*.7071; z=-d/2+j*q*1.4142
            if abs(x)<w/2 and abs(z)<d/2:
                with at(x,-.02,z,s*PI/4): box(0,0,0,l-.004,.04,q-.004,tint("b9854f",i*5+j*3,6,.22)+"/wood",0)
    for s in(-1,1): box(s*(w/2-.13),.001,0,.26,.006,d,"8a5a34/wood",.001); box(0,.0015,s*(d/2-.13),w,.006,.26,"8a5a34/wood",.001)
    win=[(-1.9,.7,1.35,2.05),(1.9,.7,1.35,2.05)]; wall("back",C,win,T); wall("front",C,[(0,0,1.,2.1)],T); wall("left",C,(),T); wall("right",C,(),T); door(T,GOLD,1.,inset="8a5a34/wood")
    for g in win: sashes("back",g[0],g[1],g[2],g[3],T); glass(g[0],g[1]+g[3]/2,-d/2-.06,g[2]-.1,g[3]-.1); radiator("back",g[0],1.1,"f4f0e4",.06); drape("back",g[0]-.82,.1,2.85,"b5623f",.3,5); drape("back",g[0]+.82,.1,2.85,"b5623f",.3,5)
    with at(*frame("back")[0]): [rod((g[0]-1.05,2.98,.15),(g[0]+1.05,2.98,.15),.03,GOLD) for g in win]
    ceiling("fbf8ee/plain")
    # Stucco: cornice, rose, panels.
    for side in("front","back","left","right"):
        with at(*frame(side)[0]):
            L=frame(side)[1]; [box(0,3.3-h,.03+z,L,t,.06+2*z,"fbf8ee/plain",.014) for h,z,t in((.05,.06,.1),(.14,.03,.08),(.24,.005,.05))]; [box(-L/2+.1+i*.2,3.12,.075,.09,.05,.05,"fbf8ee/plain",.008) for i in range(int(L/.2))]; box(0,2.62,.01,L,.03,.02,"fbf8ee/plain",.006)
    for r,h in((.62,.025),(.5,.045),(.34,.06),(.16,.08)): lathe(0,3.3-h,0,[(r-.05,0),(r,.012),(r,h)],"fbf8ee/plain",44)
    for i in range(16): a=m.tau*i/16; ball(.43*m.cos(a),3.26,.43*m.sin(a),.07,.03,.045,"fbf8ee/plain",10,6)
    rod((0,3.25,0),(0,2.55,0),.014,GOLD); [tube([(0,2.55,0),(.2*m.cos(a),2.45,.2*m.sin(a)),(.36*m.cos(a),2.55,.36*m.sin(a))],.012,GOLD,7) for a in[m.tau*i/5 for i in range(5)]]; [lathe(.36*m.cos(a),2.54,.36*m.sin(a),[(.035,0),(.08,.12),(.075,.12),(0,.03)],"fff3d8/lamp",16) for a in[m.tau*i/5 for i in range(5)]]; lampe(0,2.35,0,1.25,"ffe2b4")
    # Tiled stove in the corner.
    with at(-3.72,0,-3.62):
        box(0,.12,0,.84,.24,.84,"2f5a4f/enamel",.02)
        for j in range(8):
            for i in range(4):
                for s in(0,1):
                    with at(0,0,0,PI/2 if s else 0): box(-.285+i*.19,.34+j*.19,.375,.18,.18,.05,tint("3f7566",i*3+j+s,5,.2)+"/enamel",.016)
        box(0,1.0,0,.74,1.55,.74,"2c5448/enamel",.01); box(0,1.82,0,.88,.1,.88,"2f5a4f/enamel",.02); box(0,1.95,0,.7,.18,.7,"3f7566/enamel",.03); box(0,2.07,0,.78,.05,.78,"2f5a4f/enamel",.014); box(.0,.62,.41,.32,.3,.03,"b08a4a/metal",.01); [box(0,.54+i*.05,.428,.24,.016,.008,"3a2c18/metal",.002) for i in range(4)]
    block(-3.72,-3.62,.95,.95)
    with at(*frame("right")[0]): picture(.2,1.75,.8,1.05,"efe3cb/plain",lambda a,c_:(ball(0,.05,0,.2,.26,.003,"5f8a63/plain",18,9),tube([(0,-.4,.002),(.02,0,.002),(0,.3,.002)],.008,"2f5a4f/plain",5)),GOLD)
    with at(*frame("front")[0]): box(1.3,1.55,.04,.9,.1,.06,T,.012); [tube([(1.+i*.2,1.55,.06),(1.+i*.2,1.5,.12),(1.+i*.2,1.55,.14)],.01,GOLD,6) for i in range(4)]; box(1.2,1.15,.12,.34,.75,.08,"5f6f63/cloth",.03); box(-1.5,1.7,.02,.7,1.1,.03,GOLD,.014); box(-1.5,1.7,.037,.6,1.,.006,"c8d6d8/metal",.001)
    slots([-4.1,-1.45,PI/2],[4.1,-1.6,-PI/2],[4.1,2.6,-PI/2],[-1.9,4.0,PI],[1.9,-3.85,0],[-4.1,1.15,PI/2],[-3.55,3.65,0],[-1.9,2.35,PI])
    extras([4.1,0,.45,-PI/2,[(0,.16,1.9,.32)]],[-.0,0,-3.95,0,[(0,.2,1.1,.4)]],[3.3,0,-3.75,0,[(.1,.25,1.5,.6)]],[-3.48,0,2.45,PI/2,[(0,0,.96,1.)]],[2.25,0,4.02,PI,[(0,.72,.78,1.4)]]); mess([.7,0,1.6,.4],[-.2,0,-1.,.7],[3.74,.9,-2.35,-PI/2])
    lampe(3.,2.3,-1.6,.6); lampe(3.,2.3,2.6,.55); lampe(-2.6,2.2,-1.2,.5); lampe(-2.,2.2,2.6,.5); plan["out"]=[0,4.1]; plan["start"]=[-1.5,-1.4,0]; zock(-2.2,-3.9,0); esstisch(1.35,-.75)
# ------------------------------------------------------------ 2 loft in the printing works
def loft():
    begin(12,10.4,4.3); w,d=12,10.4; BR="8d4a36"; ST="2b3335/metal"
    box(0,-.1,0,w+.4,.12,d+.4,"77746d/stone",0)
    for i in range(6):
        for j in range(5): slab(-5+i*2,-.02,-4.16+j*2.08,1.994,.04,2.074,tint("9a978f",i*3+j,5,.07)+"/stone",.002)
    win=[(-3.6,.55,3.2,3.1),(0,.55,3.2,3.1),(3.6,.55,3.2,3.1)]; B_=BR+"/stone"
    wall("back",B_,win,"2b3335/enamel"); wall("left",B_,(),"2b3335/enamel"); wall("right",B_,(),"2b3335/enamel"); wall("front","d9d3c4/plain",[(0,0,1.9,2.4)],"2b3335/enamel"); entrance(ST,GOLD)
    for side in("left","right","back"):
        with at(*frame(side)[0]):
            L=frame(side)[1]; R.seed(5)
            for r in range(int(4.3/.24)):
                for q in range(int(L/.5)):
                    X=-L/2+.25+q*.5+.25*(r%2); Y=.2+r*.24
                    if side=="back" and any(abs(X-g[0])<g[2]/2+.26 and g[1]-.14<Y<g[1]+g[3]+.14 for g in win): continue
                    if X<L/2-.2 and (q*7+r*5)%3: tile(X,Y,.006,.47,.21,.02,tint(BR,q*5+r*3,7,.34)+"/stone",.006)
    for g in win:
        with at(*frame("back")[0]):
            for i in range(6): box(g[0]-1.6+i*.64,2.1,-.08,.055,3.1,.09,ST,.006)
            for i in range(6): box(g[0],.55+i*.62,-.08,3.2,.05,.08,ST,.006)
            box(g[0],3.76,.0,3.5,.2,.24,"b9b2a4/stone",.014); box(g[0],.5,.04,3.5,.1,.34,"b9b2a4/stone",.014)
        glass(g[0],2.1,-d/2-.08,3.1,3.)
    ceiling("c9c2b2/plain"); 
    for i in range(4):   # Steel beams and duct
        x=-4.5+i*3; box(x,4.1,0,.05,.34,d,ST,.004); [box(x,4.1+s*.17,0,.22,.03,d,ST,.004) for s in(-1,1)]
    rod((-5.2,3.55,-4.6),(-5.2,3.55,4.8),.42,"b9c0c0/metal",24); [lathe(0,0,0,[(0,0)],ST) for _ in range(0)]
    for z in(-3,-.5,2,4):
        with at(-5.2,3.55,z,0,PI/2): lathe(0,-.02,0,[(.212,0),(.235,.01),(.235,.03),(.212,.04)],"9aa2a2/metal",24)
        box(-5.2,3.98,z,.04,.5,.04,ST,.004)
    for x in(-1.5,):
        z=.6; rod((x,0,z),(x,4.,z),.2,ST,22); turn(x,0,z,[(0,0),(200,0),(200,40),(110,90),(0,90)],ST,24); [knob(x+.16*m.cos(a),.05,z+.16*m.sin(a),.02,GOLD) for a in(.8,2.4,3.9,5.5)]; block(x,z,.36,.36)
    # Gallery of old type and a neon line.
    with at(*frame("front")[0]):
        for i,ch in enumerate("KIEZ"): box(3.0+i*.62,2.5,.04,.54,.68,.08,["6e4630","b5623f","2f4f47","d9a05f"][i]+"/wood",.012); say(ch,3.0+i*.62,2.5,.085,.5,0,"fff3dc/plain",.012)
        picture(-3.3,2.1,1.9,1.3,"efe3cb/plain",lambda a,c_:([box(-.6+i*.3,-.1+.06*i,.0,.2,.4+.13*i,.004,["2f5a63","c8452f","d9a05f","2f4f47","6b3f54"][i]+"/plain",0) for i in range(5)]),"23292c/enamel")
        tube([(-4.6,3.1,.06),(-3.9,3.32,.06),(-3.2,3.1,.06),(-2.5,3.32,.06),(-1.9,3.1,.06)],.014,"ff8a5a/lamp",8)
    for x,z in((-2.6,-1.6),(2.6,-1.6),(-3.4,2.6),(2.8,2.6)): pend(x,2.9,z,"2b3335/enamel",4.3,.24); lampe(x,2.75,z,1.1,"ffdcae")
    lampe(0,2.9,.4,.8,"ffdcae"); plant(-5.5,-4.7,1.25); plant(5.5,-4.7,1.2)
    slots([-5.8,-2.55,PI/2],[5.8,-.6,-PI/2],[5.8,3.7,-PI/2],[2.5,-2.5,-PI/2],[-3.9,-4.95,0],[-5.8,.9,PI/2],[2.2,-4.0,0],[.8,-2.5,-PI/2])
    extras([-3.4,0,1.9,0,[(0,.42,1.7,1.5)]],[3.9,0,-4.1,0,[(.1,.4,.9,.7)]],[-5.96,0,3.6,PI/2,[(0,.2,2.5,.42)]],[-3.2,0,-.2,0,[(0,0,2.42,1.36)]],[-2.55,0,4.55,PI,[(0,0,2.1,.8)]]); mess([1.6,0,2.1,.5],[3.9,0,-2.4,.3],[5.44,.9,-1.35,-PI/2]); plan["out"]=[0,5.2]; plan["start"]=[-3.0,-2.5,0]; zock(3.15,5.12,PI); werktisch(3.0,1.0); laeufer(0,3.3,1.9,2.9,"2f4f47/cloth","d9a05f/cloth",4)
# ------------------------------------------------------------ 3 house with a garden
def stadthaus():
    begin(13,10.6,3.); w,d=13,10.6; T="fbf8f0/wood"; C="f3ecdc/plain"; S_="c9d3c2/plain"
    boards("c49a68",.24); win=[(-3.4,0,4.4,2.5),(3.4,.55,2.6,1.85)]
    wall("back",C,win,T); wall("left",S_,[(2.6,.85,1.6,1.5)],T,"fbf8f0/wood"); wall("right",C,(),T); wall("front",S_,[(0,0,1.9,2.4)],T,"fbf8f0/wood"); entrance("3f6b50/wood",GOLD)
    with at(*frame("back")[0]):   # Folding doors to the garden
        for i in range(6): box(-5.6+i*.88,1.25,-.08,.09,2.5,.1,"3b4a42/enamel",.01)
        for h in(.05,2.45): box(-3.4,h,-.08,4.4,.1,.1,"3b4a42/enamel",.01)
        box(-3.4,.012,.1,4.4,.024,.3,"b9b2a4/stone",.006)
    glass(-3.4,1.25,-d/2-.08,4.3,2.35); pane("back",3.4,.55,2.6,1.85,T,3,1); glass(3.4,1.475,-d/2-.08,2.5,1.75); pane("left",2.6,.85,1.6,1.5,T,2,1); glass(-w/2-.08,1.6,-2.6,1.5,1.4,PI/2)
    with at(*frame("back")[0]):   # Window seat
        box(3.4,.24,.28,2.7,.48,.56,T,.012); [box(2.55+i*.85,.24,.566,.8,.38,.014,"efe8d8/wood",.008) for i in range(3)]; box(3.4,.52,.28,2.6,.09,.5,"5f7f6a/cloth",.035)
    block(3.4,-5.02,2.75,.6)
    drape("back",-5.75,.05,2.6,"e6dcc4",.3,5); drape("back",-1.05,.05,2.6,"e6dcc4",.3,5); ceiling("fdfaf2/plain",9,"d9b98a/wood")
    # Stair to the upper floor along the front wall.
    with at(3.55,0,4.55):
        for i in range(12): x=-1.25+i*.27; h=(i+1)*.235; box(x,h/2,0,.27,h,1.1,"fbf8f0/plain",0); box(x-.01,h+.015,0,.3,.035,1.12,"b9854f/wood",.008); rod((x,h,-.5),(x,h+.85,-.5),.028,T,6)
        tube([(-1.3,1.05,-.5),(.9,2.96,-.5)],.03,"b9854f/wood",10); pole(-1.38,.56,-.5,.1,1.12,"b9854f/wood",14); ball(-1.38,1.18,-.5,.075,.075,.075,"b9854f/wood",16,9)
    block(3.9,4.6,4.0,1.25)
    with at(*frame("left")[0]): [picture(-3.2+i*.72,1.85,.56,.72,["e9dfc8","dce4dc","efd9c4","dfe3ea"][i]+"/plain",[lambda a,c_:lathe_f(0,0,0,.14,.003,"c8452f/plain",24),lambda a,c_:[box(0,-.15+i*.1,0,.3,.05,.003,"3f6b50/plain",0) for i in range(4)],lambda a,c_:ball(0,0,0,.13,.2,.003,"d9a05f/plain",18,9),lambda a,c_:prism([(-.16,-.18),(.16,-.18),(0,.2)],0,.003,"2f5a63/plain")][i],T) for i in range(4)]
    for x,z in((-3.6,-1.4),(-3.6,2.2),(3.2,-1.9),(3.2,1.4)): pend(x,2.15,z,"f3e7cf/cloth",3.,.26); lampe(x,2.0,z,1.0,"ffe6c0")
    lampe(0,2.5,0,.7,"ffe6c0"); plant(-6.05,-4.85,1.15); plant(1.55,-4.85,1.)
    slots([-6.3,-2.6,PI/2],[6.3,-.9,-PI/2],[6.3,2.55,-PI/2],[.3,1.5,PI],[-2.4,5.1,PI],[-6.3,-.1,PI/2],[1.85,1.0,0],[.3,-.15,PI])
    extras([6.3,0,-3.3,-PI/2,[(0,.35,1.8,.75)]],[-3.3,0,-.9,PI/2,[(0,1.2,1.6,2.4)]],[-5.45,0,5.2,PI,[(0,.75,1.95,1.55)]],[.15,0,-5.24,0,[(0,.24,1.72,.5)]],[3.75,0,2.35,0,[(0,0,2.26,1.38)]]); mess([2.6,0,.6,.5],[-1.6,0,-3.3,.3],[5.94,.9,-1.65,-PI/2]); plan["out"]=[0,5.3]; plan["start"]=[-3.6,-3.9,0]; zock(-6.42,2.1,PI/2)
# ------------------------------------------------------------ 4 penthouse
def penthouse():
    begin(17,13,3.9); w,d=17,13; BK="1f2426/enamel"; MA="efe9dd"
    box(0,-.1,0,w+.4,.12,d+.4,"c9c0ae/stone",0)
    for i in range(14):
        for j in range(11): slab(-w/2+w*(i+.5)/14,-.02,-d/2+d*(j+.5)/11,w/14-.008,.04,d/11-.008,tint(MA,i*5+j*3,6,.06)+"/stone",.002)
    Q=random.Random(12)
    for i in range(26):   # Veins
        x,z=Q.uniform(-8,8),Q.uniform(-6,6); p=[(x,.0006,z)]; a=Q.uniform(0,6.28)
        for _ in range(4): a+=Q.uniform(-.6,.6); q=p[-1]; n=(max(-8.3,min(8.3,q[0]+.4*m.cos(a))),.0006,max(-6.3,min(6.3,q[2]+.4*m.sin(a)))); p.append(n)
        tube(p,.0022,["c9b48c/plain","bfb6a6/plain"][i%2],3)
    # Glass on three sides, slender bronze posts.
    wall("back","efe9dd/plain",[(0,.02,16.4,3.5)],BK); wall("left","efe9dd/plain",[(-1.2,.02,9.6,3.5)],BK); wall("right","efe9dd/plain",[(3.,.02,6.4,3.5)],BK); wall("front","2b3236/plain",[(0,0,1.9,2.4)],"d6ae6e/metal"); entrance(BK,GOLD)
    for side,x0,L in(("back",0,16.4),("left",-1.2,9.6),("right",3.,6.4)):
        n=round(L/2.05)
        with at(*frame(side)[0]): [box(x0-L/2+L*i/n,1.77,-.08,.07,3.5,.1,"8a6a3c/metal",.008) for i in range(n+1)]; [box(x0,h,-.08,L,.07,.1,"8a6a3c/metal",.008) for h in(.055,3.485)]; tube([(x0-L/2,1.02,-.02),(x0+L/2,1.02,-.02)],.016,GOLD,8)
    for i in range(8): glass(-7.175+i*2.05,1.77,-d/2-.08,2.,3.4)
    for i in range(5): glass(-w/2-.08,1.77,1.2+3.84-i*1.92,1.87,3.4,PI/2)
    for i in range(3): glass(w/2+.08,1.77,3.-2.13+i*2.13,2.08,3.4,PI/2)
    ceiling("f7f3ea/plain")
    # Floating ceiling with a warm edge, ring of light above the lounge.
    box(0,3.78,0,13.6,.1,9.8,"2b3236/plain",.01); [box(0,3.74,s*4.93,13.6,.03,.05,LED,.004) for s in(-1,1)]; [box(s*6.83,3.74,0,.05,.03,9.8,LED,.004) for s in(-1,1)]
    for r,h,x in((1.15,3.0,0),(.8,2.72,.15),(.5,2.48,-.1)):
        tube([(x+r*m.cos(m.tau*i/48),h,-1.2+r*m.sin(m.tau*i/48)) for i in range(49)],.028,GOLD,8,caps=False); tube([(x+r*m.cos(m.tau*i/48),h-.03,-1.2+r*m.sin(m.tau*i/48)) for i in range(49)],.016,LED,6,caps=False); [rod((x+r*m.cos(a),h,-1.2+r*m.sin(a)),(x*.3,3.75,-1.2),.005,GOLD,4) for a in(.5,2.6,4.7)]
    for x,z in((-5.6,-3.6),(-5.6,3.4),(5.8,-3.),(5.8,3.2)): spotlights([(x+a*.6,z+e*.5) for a in(-1,1) for e in(-1,1)],3.73); lampe(x,3.,z,1.25,"ffe7c8")
    lampe(0,2.4,-1.2,1.35,"ffe2b4"); lampe(0,3.,4.6,1.0,"ffe2b4")
    # Dark stone wall with gold inlay beside the lift.
    with at(*frame("front")[0]):
        for s in(-1,1):
            for i in range(5): x=s*(1.75+i*1.42); box(x,1.95,.03,1.4,3.86,.05,tint("2b3236",i+(s>0),4,.14)+"/stone",.006); box(x+s*.71,1.95,.058,.012,3.86,.006,GOLD,.001)
        for k in range(3): a=[(.0,0),(0,0)]; tube([(-7.8+.35*k,.3+.2*k,.06),(-6.2+.2*k,1.6+.25*k,.06),(-4.6,1.1+.35*k,.06),(-2.6+.1*k,2.8+.2*k,.06)],.006,GOLD,5)
        box(4.6,1.95,.1,2.2,1.5,.06,GOLD,.012); box(4.6,1.95,.132,2.08,1.38,.006,"f4efe4/plain",.001); ball(4.25,2.05,.135,.42,.42,.006,"2b3d5c/plain",32,16); ball(4.95,1.8,.137,.34,.5,.006,"c8452f/plain",28,14); tube([(3.7,1.5,.142),(4.3,2.3,.142),(5.1,1.6,.142),(5.5,2.4,.142)],.014,GOLD,6)
    with at(*frame("right")[0]):   # Walnut slats behind the bed
        box(-3.35,1.8,.02,6.1,3.5,.03,"4a3022/wood",.004); [box(-6.33+i*.152,1.8,.05,.1,3.5,.04,tint("6e4630",i,4,.12)+"/wood",.008) for i in range(40)]
        for s in(-1,1): box(-2.2+s*1.7,1.5,.1,.06,1.1,.05,GOLD,.008); box(-2.2+s*1.7,1.5,.13,.03,1.0,.01,LED,.002)
        box(-5.3,1.9,.1,1.5,1.9,.05,GOLD,.01); box(-5.3,1.9,.128,1.4,1.8,.006,"2b3d5c/plain",.001); lathe_f(-5.3,2.2,.132,.42,.004,"d6ae6e/plain",36); [box(-5.3,1.5-i*.16,.134,1.1-.16*i,.035,.004,"f4efe4/plain",0) for i in range(4)]
    # Plinths with sculptures, olive trees.
    for x,z in((-2.1,5.95),(2.1,5.95)): box(x,.45,z,.42,.9,.42,"f4f0e8/stone",.01); block(x,z,.46,.46)
    with at(-2.1,.9,5.95): tube([(.0,.0,0),(.12,.15,0),(-.1,.32,.03),(.1,.48,0),(0,.62,0)],.05,GOLD,12,.02)
    with at(2.1,.9,5.95): ball(0,.15,0,.13,.15,.13,"2b3236/stone",22,12); ball(.03,.4,0,.1,.11,.1,GOLD,20,11)
    for x,z in((-7.9,-5.9),(7.9,-5.9),(7.9,5.9)): plant(x,z,1.5)
    with at(5.0,0,2.0):   # Long table under a line of light
        box(0,.745,0,2.7,.05,1.1,"f4f0e8/stone",.012); tube([(-1.3,.772,-.3),(-.5,.772,.1),(.4,.772,-.1),(1.3,.772,.35)],.003,GOLD,4); [box(s*.85,.36,0,.06,.72,.8,GOLD,.01) for s in(-1,1)]; box(0,.3,0,1.7,.05,.06,GOLD,.01)
        for i in range(3):
            for s in(-1,1):
                with at(-.85+i*.85,0,s*.72,PI if s>0 else 0): box(0,.46,0,.5,.1,.48,"2b3d5c/cloth",.04); box(0,.74,-.21,.48,.5,.09,"2b3d5c/cloth",.04,0,-.12); [rod((a*.2,0,e*.19),(a*.17,.42,e*.16),.022,GOLD) for a in(-1,1) for e in(-1,1)]
                turn(-.85+i*.85,.77,s*.34,[(0,0),(120,0),(140,10),(138,14),(0,8)],"fffdf8/enamel",28); turn(-.64+i*.85,.77,s*.26,[(0,0),(28,0),(4,8),(4,80),(32,110),(36,170),(33,170),(28,112),(0,100)],"dcecee/enamel",16)
        turn(0,.77,0,[(0,0),(70,0),(90,60),(60,170),(40,200),(0,200)],"2b3236/enamel",24); [tube([(0,.95,0),(.1*m.cos(a),1.15,.1*m.sin(a)),(.2*m.cos(a),1.25+.05*(i%2),.2*m.sin(a))],.008,"5f8a4f/plain",5,.004) or ball(.2*m.cos(a),1.27+.05*(i%2),.2*m.sin(a),.05,.04,.05,["fff8ee","f0c9b8"][i%2]+"/plain",10,6) for i,a in enumerate([m.tau*q/7 for q in range(7)])]
        box(0,2.15,0,2.3,.05,.07,GOLD,.01); box(0,2.12,0,2.24,.014,.05,LED,.002); [rod((s*.9,2.15,0),(s*.9,3.74,0),.006,GOLD,4) for s in(-1,1)]
    block(5.0,2.0,2.8,2.1)
    slots([8.3,-2.2,-PI/2],[-8.3,4.7,PI/2],[3.9,6.25,PI],[-1.75,-1.2,PI/2],[-7.3,-6.2,0],[6.6,6.25,PI],[-1.4,-2.85,0],[0,-1.2,PI/2])
    extras([5.2,0,-6.2,0,[(0,1.05,2.2,2.5)]],[-5.3,0,6.3,PI,[(0,.3,2.3,.6)]],[-8.35,0,0,PI/2,[(0,.9,2.1,1.85)]],[3.32,0,-1.7,0,[(0,0,3.7,2.),(0,0,2.,3.7),(0,0,3.,3.)]],[-4.4,0,-6.15,0,[(0,.38,3.2,.7)]]); mess([1.9,0,1.9,.4],[-1.6,0,3.2,.2],[-7.94,.92,5.4,PI/2]); plan["out"]=[0,6.5]; plan["start"]=[5.68,-2.2,0]; zock(.9,-6.1,0); feuerrund(-4.3,2.6); laeufer(0,3.4,1.9,5.2,"2b3d5c/cloth","d6ae6e/metal",6)
HOMES=[keller,altbau,loft,stadthaus,penthouse]

# ------------------------------------------------------------ outside
def schacht():
    """Light well: pavement at the height of the window, wheels and shoes pass by."""
    with side("back"):
        flat(-4,7,-5,-.2,1.4,"a9a396/stone"); [box(-3.5+i*.7,1.402,-2.6,.02,.006,4.6,"8f897c/plain",0) for i in range(15)]; box(1.5,1.38,-2.9,11,.14,.2,"cfc7b6/stone",.01); flat(-4,7,-9,-3.,1.3,"54585b/plain")
        [haus(-4.4+i*5.6,-9.5,i+1) for i in range(3)]
        with at(.2,1.3,-4.4): auto(0,0,"c8452f")
        for x,c in((.95,"2b3335"),(2.35,"6b3f2a")):
            for s in(-1,1): box(x+s*.1,1.46,-1.1-.12*s,.1,.11,.28,c+"/plain",.03); rod((x+s*.1,1.5,-1.16-.12*s),(x+s*.06,2.3,-1.2),.13,["3d5a63","c9b48c"][x>2]+"/plain",10)
def stadtgarten():
    with side("back"):
        flat(-26,26,-26,0,-.12,"86a852/plain"); flat(-6.4,-.4,-2.8,0,-.05,"b9b2a4/stone"); [box(-6.2+i*.6,-.045,-1.4,.02,.006,2.8,"99927f/plain",0) for i in range(11)]
        for x,z,s in((-9,-6,1.25),(4.5,-8,1.3),(9.5,-5,1.1),(-3.2,-11,1.35),(14,-10,1.3),(-14.5,-10,1.2)): tree(x,z,s,-.1,leaves=900)
        hedge(-16,-1.5,-13,1.3); hedge(1.5,16,-13,1.3); [haus(-14+i*5.8,-20,i+2,6,2) for i in range(6)]
        # Table on the terrace, flower beds, a swing.
        box(-3.4,.68,-1.5,1.6,.05,.85,"a5663c/plain",.01); [rod((-3.4+a*.7,-.05,-1.5+e*.34),(-3.4+a*.7,.66,-1.5+e*.34),.05,"8a5230/plain") for a in(-1,1) for e in(-1,1)]; [(box(-3.4+a*.45,.4,-1.5+e*.75,.45,.04,.42,"a5663c/plain",.01),box(-3.4+a*.45,.68,-1.5+e*.95,.45,.5,.04,"a5663c/plain",.01),box(-3.4+a*.45,.16,-1.5+e*.75,.4,.44,.38,"8a5230/plain",.02)) for a in(-1,1) for e in(-1,1)]
        Q=random.Random(8)
        for i in range(230): x=Q.uniform(.6,7); z=-1.1-Q.uniform(0,1.1); h=Q.uniform(.25,.6); rod((x,-.1,z),(x,h,z),.016,"4f7d37/plain",3); ball(x,h,z,.06,.05,.06,["e8796f","f6ecd4","c89ad0","f0c24b","d9485a"][i%5]+"/plain",7,5)
        for s in(-1,1): tube([(6.5+s*1.1,-.1,-6.3),(6.5+s*1.1,2.4,-6.8),(6.5+s*1.1,-.1,-7.3)],.045,"a5663c/plain",7)
        rod((5.4,2.4,-6.8),(7.6,2.4,-6.8),.08,"a5663c/plain"); [rod((6.5+s*.25,2.4,-6.8),(6.5+s*.25,.45,-6.75),.015,"efe6d2/plain",4) for s in(-1,1)]; box(6.5,.44,-6.75,.6,.04,.25,"c8452f/plain",.01)
    with side("left"):
        flat(-26,26,-26,0,-.13,"86a852/plain"); hedge(-3,8,-4.2,1.7); [haus(-5+i*6,-10,i+4,6,2) for i in range(4)]
def himmel():
    """High above everything: the roofs of the quarter far below, towers around."""
    skyline()
def strasse_hoch():
    with side("back"):
        with at(0,-7.4,0): strasse(2)
def viewloft():
    with side("back"):
        with at(0,-4.6,0): strasse(1)
def leerstand():
    """The own café before it is bought: papered windows, boards across the door, a banner
    over the old name. City coordinates, the glass stands at z=6."""
    Q=random.Random(17); Z=6.112
    for i in range(17):   # Newspaper and wrapping paper behind each other, one corner hangs down
        for j in range(6):
            x=-5.72+i*.655; y=.42+j*.56
            if x>5.2: continue
            c=["a48f63","aca48e","9d947b","947f56"][(i*3+j*5)%4]; a=Q.uniform(-.05,.05)
            box(x,y,Z+.004*((i+j)%3),.7,.6,.003,tint(c,i+j*2,4,.1)+"/plain",0,0,0,a)
            if (i*3+j*5)%4==1: box(x,y+.2,Z+.0125,.52,.07,.001,"6b6558/plain",0,0,0,a); [box(x-.14+.28*(q%2),y+.1-.05*(q//2),Z+.0125,.24,.012,.001,"8f897a/plain",0,0,0,a) for q in range(10)]
            if (i+j)%3==0: box(x+.3,y+.27,Z+.0135,.16,.05,.002,"b08a52/plain",0,0,0,a+.7)
    for y,a in((.85,.1),(1.55,-.13),(2.2,.06)): box(0,y,6.19,2.35,.17,.035,tint("9a7448",int(y*9),4,.2)+"/wood",.008,0,0,a); [knob(s*1.05,y+s*1.05*a,6.21,.012,IRON,6) for s in(-1,1)]
    # Banner over the sign, tied at the corners.
    n=24;L=5.0
    for back in(0,1):
        vs=[(u*L/2,3.72+h*.74-.05*(1-u*u)*h,6.66-.006*back+.03*m.sin(i*1.3)) for i in range(n+1) for u in[i/n*2-1] for h in(0,1)]
        add(vs,[(2*i,2*i+2,2*i+3,2*i+1)[::-1 if back else 1] for i in range(n)],"b0a389/cloth")
    say("ZU VERKAUFEN",0,4.06,6.71,.44,0,"b2382a/plain",.006); [rod((s*2.5,y,6.66),(s*2.85,y+.12*(1 if y>4 else -1),6.5),.012,"8a7a5c/cloth",5) for s in(-1,1) for y in(3.75,4.42)]
    # Board of the agent, the price stuck on.
    with at(2.75,0,6.95,-.12):
        for s in(-1,1): box(s*.42,1.0,0,.06,2.0,.06,RAW,.008)
        box(0,1.5,.045,1.0,.95,.03,"2f4f47/enamel",.01); box(0,1.5,.062,.94,.89,.004,"c9bfa6/plain",0); say("LADENLOKAL",0,1.8,.066,.115,0,"2f4f47/plain",.003); say("84 m²",0,1.62,.066,.1,0,"4a443b/plain",.003); box(0,1.4,.068,.7,.2,.006,"e0a13a/plain",.002,0,0,.04); say("12.000 €",0,1.4,.073,.135,0,"8a2f26/plain",.003); say("Immobilien Brandt",0,1.17,.066,.075,0,"4a443b/plain",.003); [box(s*.42,.05,.0,.1,.1,.5,IRON,.01) for s in(-1,1)]
    # Old mail, weeds in the joints, a chair nobody wanted.
    for i in range(9): box(-.5+Q.uniform(-.45,.45),.125+i*.004,6.5+Q.uniform(-.14,.2),.22,.003,.14,["f3eee0","e0c9a0","c9d6d8","e9b8a8"][i%4]+"/plain",0,Q.uniform(-1.5,1.5))
    for x in(-4.1,-2.6,1.3,3.9):
        for q in range(7): a=q*.9; tube([(x,.11,6.24),(x+.07*m.cos(a),.24,6.24+.05*abs(m.sin(a))),(x+.15*m.cos(a),.28+.03*(q%3),6.26+.1*abs(m.sin(a)))],.008,["5f8a3f","7a9a4a"][q%2]+"/plain",4,.002)
    with at(-3.2,.1,6.62,.5,0,0): [rod((a*.18,0,e*.18),(a*.16,.44,e*.16),.03,RAW) for a in(-1,1) for e in(-1,1) if (a,e)!=(1,1)]; rod((.1,.02,.3),(.34,.03,.5),.03,RAW); box(0,.45,0,.4,.04,.4,"8a5a34/wood",.014); [rod((a*.17,.46,-.18),(a*.19,.86,-.24),.03,RAW) for a in(-1,1)]; box(0,.8,-.23,.38,.07,.025,RAW,.006,0,-.1,.12)
VIEW=[schacht,strasse_hoch,viewloft,stadtgarten,himmel]
if __name__=="__main__":
    import json
    for n in sys.argv[1:] or ["Wohnung%d"%i for i in range(5)]+["Aussicht%d"%i for i in range(5)]+["Leerstand"]:
        if n=="Leerstand": kit.verts.clear(); kit.faces.clear(); kit.tones.clear(); R.seed(3); leerstand(); save(n); continue
        i=int(n[-1]); plan.clear(); R.seed(i); HOMES[i]()
        if n[0]=="W":
            save(n); json.dump(plan,open(os.path.join(out,n+".json"),"w"))
        else: kit.verts.clear(); kit.faces.clear(); kit.tones.clear(); R.seed(40+i); sky(30 if i==4 else 26); VIEW[i](); save(n)
