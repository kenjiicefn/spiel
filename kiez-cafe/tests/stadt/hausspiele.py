"""Everything that moves while dart, pinball and pool are played at home, see spieltisch.gd.
The pinball field takes its rails, cups and targets from PLAN in stadt/flipperspiel.gd.
...Ruhe, Pfeile and Kugelsatz are what lies there as long as nobody plays.
Run from kiez-cafe: KIEZ_OUT=/tmp/barista python tests/stadt/hausspiele.py [Name ...]
then from projekt: KIEZ_DEST=res://stadt/wohnungen/ godot --headless -s ../tests/laden/einbau_import.gd -- Name ..."""
import sys, os, re, json
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
from zockerecke import *
PLAN=json.loads(re.search(r"const PLAN=(\{.*\})",open(os.path.join(HERE,"..","..","projekt","stadt","flipperspiel.gd")).read()).group(1))
F=.101; RED="c8452f/enamel"; IVO="f3eee0/enamel"
TONES=["f0c23c","2f5aa8","c8402f","6b3f8c","e08a2f","2f8a5a","8a2f2f","1a1c1f"]
def flat(x0,z0,x1,z1,w,h,c,y=F,r=.002):
    n=m.hypot(x1-x0,z1-z0); box((x0+x1)/2,y+h/2,(z0+z1)/2,n,h,w,c,r,-m.atan2(z1-z0,x1-x0))
def ring(x,y,z,r0,r1,h,c,n=32): lathe(x,y,z,[(r0,0),(r1,0),(r1,h),(r0,h),(r0,0)],c,n)
# ------------------------------------------------------------ pinball
def becher(x,z,t):      # A cup full of coffee is the bumper
    lathe(x,F,z,[(.03,0),(.05,.004),(.05,.01),(.028,.014),(.032,.03),(.045,.056),(.046,.06),(.041,.06),(.039,.05),(0,.05)],t,28); ring(x,F+.012,z,.03,.047,.01,K); lathe(x,F+.05,z,[(.04,0),(0,.001)],"4a2c1a/enamel",24)
    tube([(x+.04,F+.05,z),(x+.06,F+.048,z),(x+.058,F+.03,z),(x+.038,F+.028,z)],.005,t,8)
def arm():
    with at(0,0,0): prism_y([(0,.014),(-.01,.01),(-.014,0),(-.01,-.01),(0,-.014),(.103,-.008),(.109,-.005),(.111,0),(.109,.005),(.103,.008)],.006,.026,IVO); prism_y([(0,.0155),(-.012,.011),(-.0155,0),(-.012,-.011),(0,-.0155),(.103,-.0095),(.1105,-.006),(.1125,0),(.1105,.006),(.103,.0095)],.012,.02,RED)
    lathe(0,.004,0,[(.009,0),(.009,.026),(0,.028)],CH,14)
def prism_y(p,y0,y1,c):
    with at(0,0,0,0,-PI/2): prism([(x,-z) for x,z in p][::-1],y0,y1,c)
def spielfeld():        # Painted ground, rails, posts, targets
    N="17303f/plain"
    flat(-.02,-.6,-.02,.6,.64,.0012,"1c4657/plain",F-.0005,0)
    # A cup in the middle with steam, painted rings below the bumpers, rays towards the drain.
    with at(-.024,F+.001,.1,0,-PI/2):
        for i in range(24):
            a=m.tau*i/24; prism([(.045*m.cos(a-.05),.045*m.sin(a-.05)),(.15*m.cos(a-.05),.15*m.sin(a-.05)),(.15*m.cos(a+.05),.15*m.sin(a+.05)),(.045*m.cos(a+.05),.045*m.sin(a+.05))],0,.0006,["f0a63c/plain","e0603a/plain"][i%2])
        prism([(-.036,.02),(-.026,-.035),(.026,-.035),(.036,.02)],0,.0016,"fff0d8/plain"); tube([(.034,.012,.001),(.056,.008,.001),(.05,-.018,.001),(.03,-.02,.001)],.003,"fff0d8/plain",6)
    for i,(x,z) in enumerate(PLAN["cups"]): ring(x,F,z,.052,.066,.0012,"f0d264/plain",36); ring(x,F,z,.07,.074,.0012,"e88b76/plain",36)
    for i in range(9): flat(-.06+i*.009,.5+.012*abs(i-4),-.06+i*.009,.56,.005,.0012,"e88b76/plain",F,0)
    for x0,z0,x1,z1 in PLAN["rails"]: flat(x0,z0,x1,z1,.01,.03,CH if x0==x1 else "d9a441/metal")
    for s in(0,1):
        k=PLAN["kickers"][s]; d=PLAN["backs"][s*2]; p=[(k[0],k[1]),(k[2],k[3]),(d[2],d[3])]; mid=(sum(q[0] for q in p)/3,sum(q[1] for q in p)/3)
        prism_y(p if s else p[::-1],F,F+.02,"c8452f/enamel"); prism_y([((q[0]-mid[0])*.6+mid[0],(q[1]-mid[1])*.6+mid[1]) for q in (p if s else p[::-1])],F+.02,F+.0215,"f0d264/plain"); flat(*k,.01,.012,IVO,F+.016); [lathe(q[0],F,q[1],[(.006,0),(.006,.03),(.008,.032),(.005,.036),(0,.037)],CH,12) for q in p]
    flat(.262,-.34,.262,-.335,.014,.034,CH); [lathe(x,F,z,[(.006,0),(.006,.032),(0,.035)],"e8b23c/enamel",12) for x,z in((-.31+.02,.345),(.242,.345))]
    # The arch on top closes the corners.
    for s in(-1,1):
        p=[(s*.325,-.3)]+[(s*.313*m.cos(PI/2*i/14),-.3-.313*m.sin(PI/2*i/14)) for i in range(15)]+[(0,-.625),(s*.325,-.625)]
        prism_y(p if s>0 else p[::-1],F,F+.034,"7a2433/enamel"); tube([(s*.313*m.cos(PI/2*i/18),F+.03,-.3-.313*m.sin(PI/2*i/18)) for i in range(19)],.005,CH,8)
    # Four targets with the letters of the quarter in front of them.
    for i,(x,z) in enumerate(PLAN["targets"]):
        s=-1 if x>0 else 1; box(x+s*.007,F+.017,z,.012,.032,.07,["c8452f","f0d264","3b6ea5","2f8a5a"][i]+"/enamel",.003); box(x+s*.0135,F+.017,z,.002,.016,.05,IVO,0); buchstabe(i,N,"8fa3ad/plain",0)
def buchstabe(i,c,t,up):
    x,z=PLAN["targets"][i]; s=-1 if x>0 else 1; lathe(x+s*.048,F+up,z,[(.026,0),(.026,.0018),(0,.0018)],c,26)
    with at(x+s*.048,F+.0022+up,z,0,-PI/2): text("KIEZ"[i],0,0,0,.042,t,.0012)
def zug(): rod((.286,F+.012,.585),(.286,F+.012,.75),.007,CH); knob(.286,F+.012,.755,.02,K,12); [ring_z(.286,F+.012,.592+i*.011,.012) for i in range(5)]
def ring_z(x,y,z,r): lathe_ring(x,y,z,r,.004,"b8bec2/metal",.004)
def flipperruhe():
    with at(0,.84,.74,0,.105):
        for (x,z),t in zip(PLAN["cups"],BECHER): becher(x,z,t)
        for k,(x,z) in enumerate(PLAN["pivots"]):
            with at(x,F,z,-.5 if k==0 else -(PI-.5)): arm()
        ball(.286,F+.015,.565,.015,.015,.015,CH,14,9); zug()
BECHER=["f3eee0/enamel"]*3
# ------------------------------------------------------------ pool
def kugel(k,x=0,y=0,z=0,r=.03):
    c="f7f2e6" if k==0 else TONES[(k-1)%8]
    if k>8:             # A stripe between two white caps
        rows=12
        for a,d,t in((0,4,"f7f2e6"),(4,8,c),(8,12,"f7f2e6")): lathe(x,y,z,[(r*m.sin(PI*i/rows),-r*m.cos(PI*i/rows)) for i in range(a,d+1)],t+"/enamel",18)
    else: ball(x,y,z,r,r,r,c+"/enamel",18,12)
    if k:
        for s in(0,1):
            with at(x,y,z,s*PI):
                lathe_f(0,0,r*.9,r*.44,r*.085,"f7f2e6/enamel",16); text(str(k),0,0,r*.99,r*.6,"1a1c1f/plain",.0008)
    else: lathe_f(0+x,y,z+r*.97,r*.12,r*.035,"c8452f/enamel",10)
def queue(): tube([(0,0,0),(-.012,0,0)],.0055,"3b6ea5/plain",10); tube([(-.012,0,0),(-.03,0,0)],.006,IVO,12); tube([(-.03,.0,0),(-.7,.05,0),(-1.0,.072,0)],.006,"c79a66/wood",12,.012); tube([(-1.0,.072,0),(-1.36,.098,0)],.0125,"2b1d16/wood",12,.0145); tube([(-.995,.0716,0),(-1.01,.0727,0)],.0132,GOLD,12)
def kugelsatz():
    r=.03; i=0; order=[1,9,2,10,8,3,11,4,12,5,13,6,14,7,15]
    for j in range(5):
        for k in range(j+1): kugel(order[i],.45+j*r*1.76,.81,(k-j/2)*r*2.04); i+=1
    kugel(0,-.5,.81,.05)
    with at(-.56,.83,.055,.1): queue()
# ------------------------------------------------------------ darts, the point in the origin, flying to -z
def pfeil(c="c8452f"):
    lathe_f2=lambda z0,z1,r0,r1,t: tube([(0,0,z0),(0,0,z1)],r0,t,10,r1)
    lathe_f2(-.012,.03,.0008,.0016,CH); lathe_f2(.03,.036,.003,.0045,GOLD); lathe_f2(.036,.085,.0045,.0045,GOLD); [lathe_f2(.042+i*.007,.045+i*.007,.0052,.0052,GR) for i in range(6)]; lathe_f2(.085,.09,.0045,.002,GOLD); lathe_f2(.09,.14,.002,.0022,K)
    for q in(0,PI/2,PI,3*PI/2):
        with at(0,0,0,0,0,q):
            with at(0,0,0,PI/2): prism([(-.125,.001),(-.172,.001),(-.172,.018),(-.158,.022),(-.145,.02)],-.0006,.0006,c+"/plain")
def pfeile():
    for x,y,c,q in((.02,.05,"d9a441",.1),(.05,.165,"3f7d8a",-.06),(-.09,-.02,"c8452f",.04)):
        with at(x,y,.074,q,-.08): pfeil(c)
# ------------------------------------------------------------ marks while aiming, no furniture
def zielring(): lathe_ring(0,0,0,.017,.0022,"ffd257/lamp",.001); [box(s*.0225*a,s*.0225*(1-a),0,.009 if a else .002,.002 if a else .009,.001,"ffd257/lamp",0) for s in(-1,1) for a in(0,1)]; lathe_f(0,0,0,.0022,.001,"ffd257/lamp",8)
def ziellinie(): box(.5,0,0,1,.0006,.0028,"fff6dc/lamp",0)
def zielkugel(): ring(0,0,0,.027,.03,.0006,"fff6dc/lamp",36)
things=dict(FlipperArm=arm,FlipperBecher=lambda:becher_frei(),FlipperKugel=lambda:ball(0,0,0,.015,.015,.015,CH,16,10),FlipperZug=zug,FlipperRuhe=flipperruhe,Queue=queue,Kugelsatz=kugelsatz,Pfeil=pfeil,Pfeile=pfeile,Zielring=zielring,Ziellinie=ziellinie,Zielkugel=zielkugel,
    **{"FlipperLicht%d"%i:(lambda i=i:buchstabe(i,"ffb03a/lamp","3a1a10/plain",.002)) for i in range(4)},**{"Billardkugel%d"%k:(lambda k=k:kugel(k)) for k in range(16)})
def becher_frei():
    with at(0,-F,0): becher(0,0,BECHER[0])
if __name__=="__main__":
    for n in sys.argv[1:] or list(things): R.seed(sum(map(ord,n))); things[n](); save(n)
