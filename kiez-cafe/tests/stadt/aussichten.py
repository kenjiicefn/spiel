"""What lies outside the windows of the branches and the shops next door, one model per room.
Room coordinates like filialraeume.py, the wall frames face inwards, so the street lies at -z.
The finish steers stadt/ausblick.gdshader: base is sky, lamp a pane that may light up in the
evening, cloth a leaf, wood a twig or trunk, everything else plain paint.
Run from kiez-cafe: KIEZ_OUT=/tmp/barista python tests/stadt/aussichten.py [Blick0 ...]
then from projekt: KIEZ_DEST=res://stadt/filialen/ godot --headless -s ../tests/laden/einbau_import.gd -- Blick0 ..."""
import sys, os
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
import bausatz as kit
from filialraeume import *
SKY="ffffff/base"; LIT="ffdf9c/lamp"; DARK="86a0ac/lamp"
def quad(a,c,d,e,tone): add([a,c,d,e],[(0,1,2,3)],tone)
def flat(x0,x1,z0,z1,y,tone): quad((x0,y,z1),(x1,y,z1),(x1,y,z0),(x0,y,z0),tone)
def sky(r=26,low=-9,high=26):
    """Ring of sky around the whole room."""
    n=32
    for i in range(n):
        p=[(r*m.sin(m.tau*k/n),r*m.cos(m.tau*k/n)) for k in(i,i+1)]; quad((p[0][0],low,p[0][1]),(p[1][0],low,p[1][1]),(p[1][0],high,p[1][1]),(p[0][0],high,p[0][1]),SKY)
    fan=[(r*m.sin(m.tau*k/n),high,r*m.cos(m.tau*k/n)) for k in range(n)]; add(fan,[tuple(range(n))],SKY)
def clouds(count=6):
    """Fair weather clouds for the rooms with a glass roof: a flat base with towers of different height."""
    Q=random.Random(8)
    for i in range(count):
        a=i*2.4+.6; d=4+3.2*i; x,z,y=d*.9*m.sin(a),d*.9*m.cos(a),18+1.2*(i%3); w=3.2+1.3*(i%2)
        for j in range(15):
            u,v=Q.gauss(0,.42),Q.gauss(0,.34); k=max(.25,1-(u*u+v*v)); r=(.5+.75*Q.random())*k
            ball(x+u*w,y+.35*r,z+v*w*.6,1.5*r,.62*r,1.15*r,"ffffff/enamel",16,9)
def side(name): return at(*frame(name)[0])

def tree(x,z,s=1.,y=0,tones=("4f7d37","6d9244","3f6a2c"),leaves=620):
    """Lime with a forked crown, the leaves go in winter."""
    with at(x,y,z,R.uniform(0,6),size=s):
        tube([(0,-.1,0),(.03,1.,0),(0,1.9,.04),(.05,3.4,0)],.12,"5b4737/wood",8,end=.03); tips=[]
        for i in range(13):
            u=i/12; a=i*2.4; l=1.55*(1-u)**.6*min(1,.6+2*u)+.45; q=(0,1.65+1.75*u,0); e=(l*m.cos(a),q[1]+l*(.35+.6*u),l*m.sin(a)); mid=tuple((q[k]+e[k])/2-(.07 if k==1 else 0) for k in range(3))
            tube([q,mid,e],.042*(1-.5*u),"5b4737/wood",5,end=.01); tips+=[(mid,.55),(e,.6),(tuple((mid[k]+e[k])/2 for k in range(3)),.6)]
            for j in range(3): b=a+(j-1)*.8; f=(e[0]-.3*l*m.cos(a)+.5*m.cos(b),e[1]+.15+.15*j,e[2]-.3*l*m.sin(a)+.5*m.sin(b)); tube([mid,f],.013,"5b4737/wood",3,end=.004); tips.append((f,.45))
        for i in range(leaves):
            p,r=tips[i%len(tips)]; d=Vector((R.gauss(0,1),R.gauss(0,1),R.gauss(0,1))).normalized(); p=Vector(p)+d*r*R.uniform(.25,1)
            n=(d+Vector((0,.5,0))).normalized(); u=n.orthogonal().normalized(); v=n.cross(u); w=R.uniform(.12,.19); k=R.uniform(0,6); u,v=u*m.cos(k)+v*m.sin(k),v*m.cos(k)-u*m.sin(k)
            quad(tuple(p-u*w*1.5),tuple(p-v*w*.8),tuple(p+u*w*1.5),tuple(p+v*w*.8),tones[min(2,max(0,int(1.1+d.y*1.3+R.uniform(-.5,.5))))]+"/cloth")
def hedge(x0,x1,z,h=.9,d=.5,y=0):
    box((x0+x1)/2,y+h/2,z,x1-x0,h-.08,d-.1,"3a5c2c/plain",.05)
    for i in range(int((x1-x0)*70)):
        u=R.uniform(x0,x1); f=R.random()<.45; p=(u,y+h+R.uniform(-.04,.03),z+R.uniform(-d/2,d/2)) if f else (u,y+R.uniform(.03,h),z+d/2+R.uniform(-.03,.05)); w=R.uniform(.03,.055); a=R.uniform(0,6); c,s=w*m.cos(a),w*m.sin(a)
        quad((p[0]-c*1.5,p[1]-s*1.5*(not f),p[2]-s*1.5*f),(p[0]+s*.8,p[1]-c*.8*(not f),p[2]-c*.8*f),(p[0]+c*1.5,p[1]+s*1.5*(not f),p[2]+s*1.5*f),(p[0]-s*.8,p[1]+c*.8*(not f),p[2]+c*.8*f),["4f7d37","6d9244","44702f"][i%3]+"/plain")
def lantern(x,z,y=0):
    lathe(x,y,z,[(.14,0),(.14,.1),(.07,.25),(.045,.5),(.04,2.9),(.07,2.95),(0,3.)],"2b3335/enamel",12)
    lathe(x,y+3,z,[(.06,0),(.13,.34)],LIT,6); lathe(x,y+3.34,z,[(.16,0),(.06,.12),(.02,.16),(0,.22)],"2b3335/enamel",6)
def fenster(x,y,z,w,h,i,tone="f0e7d4",cross=2):
    """Window with frame, sill and lintel. Every third one stays dark."""
    box(x,y,z+.02,w+.2,h+.2,.08,tone+"/plain",.012); box(x,y-h/2-.13,z+.07,w+.3,.07,.2,tone+"/plain",.01); box(x,y+h/2+.17,z+.05,w+.28,.12,.14,tone+"/plain",.01)
    box(x,y,z+.07,w,h,.02,LIT if (i*5+2)%7 in(0,2,5) else DARK,0)
    for k in range(1,cross): box(x-w/2+w*k/cross,y,z+.085,.05,h,.03,tone+"/plain",0)
    box(x,y+h*.18,z+.085,w,.045,.03,tone+"/plain",0)
HOUSES=[("d9a06c","2f5a63"),("e6d3ac","8f3a32"),("b46a4e","3f6b50"),("9fb0a2","a5662f"),("d8b67e","34474f"),("c98f78","6b3f54"),("c9c6b8","2f6a5a")]
def haus(x,z,i,w=5.6,floors=3):
    """Town house with a shop on the ground floor, front towards +z."""
    c,k=HOUSES[i%7]; base=3.3; H=base+floors*2.75
    box(x,H/2,z-1.5,w-.02,H,3,c+"/plain",0); box(x,base-.28,z+.06,w,.5,.16,k+"/plain",.015); box(x,base+.04,z+.1,w,.1,.3,"f0e7d4/plain",.015)
    for q in range(8): box(x-w/2+.55+q*(w-1.1)/7,base-.28,z+.15,.28 if q%3 else .16,.14,.02,"f6ecd4/plain",0) if 1<q<6 else None
    box(x,.22,z+.05,w,.44,.16,shade(k,.75)+"/plain",.015)
    for q in(-1,1):
        u=x+q*w*.3; box(u,1.62,z+.05,w*.36,2.3,.1,k+"/plain",.015); box(u,1.62,z+.11,w*.36-.16,2.14,.02,LIT,0); box(u,1.75,z+.13,w*.36-.1,.05,.04,k+"/plain",0)
        for r in range(2):   # Goods in the window
            for g in range(5): v=u-w*.13+g*w*.065; hh=.16+.1*((g*3+i+r)%3); box(v,.62+r*1.18+hh/2,z+.14,w*.045,hh,.03,["c8452f","f0c24b","3f7566","efe6d2","6b3f54"][(g+i*2+r)%5]+"/plain",.006)
    box(x,1.3,z+.06,w*.2,2.5,.1,shade(k,.85)+"/plain",.015); box(x,1.6,z+.12,w*.14,1.5,.02,LIT if i%2 else DARK,0); knob(x+w*.055,1.1,z+.16,.03,"d09b54/plain",8)
    if i%2==0:   # Striped awning
        for g in range(12):
            a=x-w/2+.1+g*(w-.2)/12; e=a+(w-.2)/12; quad((a,2.42,z+1.0),(e,2.42,z+1.0),(e,2.82,z+.16),(a,2.82,z+.16),("f4ead6" if g%2 else ["c8452f","3f7566","d9902e","6b3f54"][i//2%4])+"/plain"); quad((a,2.24,z+1.0),(e,2.24,z+1.0),(e,2.42,z+1.0),(a,2.42,z+1.0),("e4d9c2" if g%2 else ["ac3a28","33604f","bb7b26","593346"][i//2%4])+"/plain")
    for r in range(floors):
        y=base+1.45+r*2.75
        for q in range(3): fenster(x+(q-1)*w*.3,y,z,.95,1.55,i*11+r*3+q)
        if r<floors-1: box(x,y+1.34,z+.05,w,.1,.12,shade(c,.9)+"/plain",.01)
        if r==0 and i%3==1:
            box(x,y-.95,z+.4,1.9,.08,.8,"c9c0ae/plain",.01); [rod((x-.9+.15*g,y-.9,z+.76),(x-.9+.15*g,y-.1,z+.76),.025,"2b3335/plain",4) for g in range(13)]; box(x,y-.08,z+.76,1.9,.05,.05,"2b3335/plain",0)
        elif r==1:
            for q in(-1,1):
                u=x+q*w*.3; box(u,y-.92,z+.24,1.05,.16,.2,"a5552f/plain",.01)
                for g in range(9): knob(u-.45+g*.11,y-.78+.03*(g%3),z+.26,.07,["d9485a","6d9244","f2b7c0"][g%3]+"/plain",6)
    box(x,H+.05,z+.16,w+.1,.3,.5,"f0e7d4/plain",.03); prism([(x-w/2,H+.2),(x+w/2,H+.2),(x+w/2-.9,H+2.),(x-w/2+.9,H+2.)],z-2.6,z-.1,"7a4438/plain")
    for q in(-1,1): box(x+q*w*.22,H+.95,z+.05,1.,1.1,.5,"f0e7d4/plain",.02); box(x+q*w*.22,H+.95,z+.31,.66,.8,.02,DARK if q*i%2 else LIT,0)
def auto(x,z,c,turn=0):
    with at(x,0,z,turn):
        sec=[(-1.95,.35),(1.95,.35),(2.0,.72),(1.9,.86),(1.1,.95),(.62,1.42),(-.85,1.45),(-1.5,.98),(-1.95,.88)]; prism(sec,-.78,.78,c+"/plain")
        for s in(-1,1):
            prism([(-1.22,.98),(-.78,1.37),(-.14,1.37),(-.14,.98)],s*.785-.005,s*.785+.005,DARK); prism([(-.05,.98),(-.05,1.37),(.56,1.35),(.94,.98)],s*.785-.005,s*.785+.005,DARK)
            for q in(-1.2,1.2):
                with at(q,.33,s*.72,0,PI/2): lathe(0,-.1,0,[(0,0),(.33,0),(.33,.2),(0,.2)],"23282a/plain",18); lathe(0,-.115,0,[(0,0),(.18,0),(.18,.23),(0,.23)],"c3c9c8/plain",12)
            box(1.96,.7,s*.55,.06,.13,.24,"fff3cf/plain",.01); box(-1.96,.75,s*.58,.05,.12,.2,"b3322b/plain",.01)
        box(0,.42,0,4.02,.1,1.6,"2b3335/plain",.02)
def strasse(k=0):
    """Pavement, road, parked cars, trees and the shops across the street."""
    flat(-26,26,-3.1,0,-.02,"b3aa9b/stone")
    for i in range(40): box(-25.4+i*1.3,-.012,-1.5,.02,.006,3.,"958c7e/plain",0)
    box(0,-.05,-3.2,52,.16,.2,"d5cebf/stone",.01); flat(-26,26,-8.4,-3.3,-.12,"54585b/plain")
    for i in range(13): box(-25+i*4.2,-.112,-5.9,1.9,.01,.13,"ded9ca/plain",0)
    box(0,-.05,-8.5,52,.16,.2,"d5cebf/stone",.01); flat(-26,26,-11,-8.6,-.02,"b3aa9b/stone")
    for i in range(9): haus(-22.4+i*5.6,-11,i+k)
    for i in range(7): x=-19.5+i*6.5+(k%3); tree(x,-9.1,1.05,0,leaves=520); box(x,-.01,-9.1,1.,.03,.9,"5a4636/plain",0)
    for i in range(3): lantern(-9+i*9-k%2*2,-2.75)
    for i,(x,c) in enumerate(((-11,"c8452f"),(-4.6,"3f6f86"),(4.2,"e6c15a"),(11.4,"dfe3dc"))): auto(x+.8*(k%3),-7.5,["c8452f","3f6f86","e6c15a","dfe3dc","5f8a63"][(i+k)%5],0 if (i+k)%2 else PI)
def garten():
    """Yard beside the house: fence, shed, washing line."""
    flat(-20,4.5,-16,0,-.04,"8a9a5a/plain"); flat(-2,2,-9,0,-.03,"b3aa9b/stone")
    for i in range(120): box(-15+i*.25,.75,-9,.2,1.5+.06*(i%2),.04,tint("a97b52",i)+"/plain",.008)
    for y in(.4,1.2): box(0,y,-8.96,30,.1,.05,"8a6140/plain",0)
    for x,z,s in((-4.4,-6.4,.95),(4.9,-7.2,1.1),(-9,-7.5,1.1),(9.6,-6,1.)): tree(x,z,s)
    hedge(-8,-1.6,-8.5,.8); hedge(1.6,8,-8.5,.8)
    for i in range(4): haus(1.45-i*6,-16,i+3,6,2)
    for s in(-1,1): rod((s*1.7+.3,0,-4.6),(s*1.7+.3,1.9,-4.6),.06,"6b4a30/wood"); 
    tube([(-1.4,1.85,-4.6),(.3,1.7,-4.6),(2.,1.85,-4.6)],.008,"efe6d2/plain",4)
    for i in range(5): x=-1.1+i*.62; box(x,1.47,-4.6,.46,.5-.1*(i%2),.015,["e8796f","f6ecd4","3f6f86","f0c24b","efe6d2"][i]+"/plain",.005)

def bahnsteig():
    """Tracks, the opposite platform with its iron roof, the wall of the hall behind it."""
    flat(-26,26,-2.4,0,-.05,"a9a396/stone"); box(0,-.05,-2.35,52,.02,.14,"f0c84a/plain",0); box(0,-.4,-2.5,52,.66,.2,"8f897c/plain",.01); flat(-26,26,-6.3,-2.5,-.72,"6f675c/plain")
    for i in range(70): box(-24.5+i*.7,-.69,-4.1,.24,.08,2.5,"4d3c30/plain",0)
    for z in(-3.4,-4.8): box(0,-.6,z,52,.12,.07,"9aa3a4/plain",0)
    box(0,-.38,-6.4,52,.68,.2,"8f897c/plain",.01); flat(-26,26,-11,-6.3,-.04,"a9a396/stone"); box(0,-.03,-6.5,52,.02,.14,"f0c84a/plain",0)
    for i in range(11):
        x=-22.5+i*4.5; lathe(x,-.04,-8,[(.16,0),(.16,.12),(.09,.25),(.075,2.9),(.14,3.0),(.14,3.08),(0,3.1)],"2f4750/plain",12)
        for s in(-1,1): tube([(x+s*.07,2.1,-8),(x+s*.5,2.75,-8),(x+s*1.1,3.05,-8)],.035,"2f4750/plain",6); tube([(x,2.1,-8+s*.07),(x,2.75,-8+s*.5),(x,3.05,-8+s*1.1)],.035,"2f4750/plain",6)
        if i%2: box(x,2.5,-7.1,1.5,.42,.07,"2f6a78/plain",.02); box(x,2.5,-7.06,1.36,.3,.01,"f3f0e4/plain",0); box(x+.1,2.5,-7.052,.8,.08,.01,"2f6a78/plain",0)
        else:
            box(x+2.2,.42,-8.3,1.8,.06,.42,"a5663c/plain",.01); box(x+2.2,.78,-8.5,1.8,.34,.05,"a5663c/plain",.01); [box(x+2.2+q*.7,.2,-8.3,.06,.42,.4,"2b3335/plain",0) for q in(-1,1)]
    box(0,3.12,-8,52,.12,3.4,"3e5b64/plain",0); 
    for i in range(52): box(-25.5+i,3.0,-6.32,.9,.26,.03,"f3f0e4/plain" if i%2 else "2f6a78/plain",.01)
    for i in range(16): box(-22.5+i*3,3.04,-7.4,1.5,.05,.12,LIT,0)
    box(0,3.5,-11.2,52,7.6,.3,"a5563d/plain",0); box(0,.55,-11,52,1.2,.1,"cbb592/plain",.01); box(0,5.9,-11,52,.2,.2,"cbb592/plain",.02)
    for i in range(10):
        x=-22.5+i*5; w=2.9
        for q in range(13): a=PI*q/12; box(x+(w/2+.12)*m.cos(a),3.1+(w/2+.12)*m.sin(a),-11,.24,.4,.14,"cbb592/plain",.01,0,0,a)
        quad_arch(x,1.25,w,1.85,-11.02,LIT if i%3 else DARK)
        for q in(-.5,0,.5): box(x+q*w*.5,2.5,-10.98,.06,3.2 if q==0 else 2.9,.05,"2f4750/plain",0)
        for y in(1.9,3.1): box(x,y,-10.98,w,.07,.05,"2f4750/plain",0)
    for x in(-5,5):
        box(x,4.3,-6.9,.05,1.3,.05,"2b3335/plain",0)
        with at(x,3.5,-6.9): lathe_f(0,0,0,.42,.16,"2b3335/plain",28); lathe_f(0,0,.15,.37,.02,"fff6df/plain",28); box(.0,.12,.178,.03,.24,.01,"2b3335/plain",0); box(.08,-.03,.178,.18,.03,.01,"2b3335/plain",0,0,0,-.5); [box(.31*m.sin(PI*q/6),.31*m.cos(PI*q/6),.175,.025,.05,.01,"2b3335/plain",0,0,0,-PI*q/6) for q in range(12)]
def quad_arch(x,y,w,h,z,tone):
    vs=[(x-w/2,y,z),(x+w/2,y,z)]+[(x+w/2*m.cos(PI*q/14),y+h+w/2*m.sin(PI*q/14),z) for q in range(15)]; add(vs,[tuple(range(len(vs)))],tone)

def campus():
    """Lawn with paths, the old main building with its portico, autumn limes."""
    flat(-26,26,-26,0,-.05,"86a852/plain"); flat(-26,26,-2.2,0,-.03,"c9c0ae/stone"); flat(-1.6,1.6,-12,-2.2,-.03,"c9c0ae/stone")
    quad((-1.6,-.028,-6.5),(-16,-.028,-3),(-16,-.028,-4.4),(-1.6,-.028,-8),"c9c0ae/stone"); quad((1.6,-.028,-8),(16,-.028,-4.4),(16,-.028,-3),(1.6,-.028,-6.5),"c9c0ae/stone")
    z=-15; box(0,3.6,z-1.5,34,7.2,3,"d8c8a4/plain",0); box(0,.5,z+.08,34,1.,.2,"b9a986/plain",.01); box(0,7.2,z+.14,34.4,.36,.5,"efe6d2/plain",.03); box(0,3.75,z+.06,34,.16,.16,"efe6d2/plain",.01); prism([(-17,7.38),(17,7.38),(15.6,9.),(-15.6,9.)],z-2.8,z-.2,"6f4a40/plain")
    for s in(-1,1):
        for i in range(6):
            for r in range(2): fenster(s*(5.1+i*2.1),2.25+r*3.25,z,1.05,1.9,i*3+r+(s>0)*5)
    for i in range(6): box(0,.1+i*.16,z+3.3-i*.36,9.2-i*.2,.17,.5,"cfc4ab/plain",.01)
    box(0,.5,z+1.,8.6,1.,2.4,"cfc4ab/plain",0)
    for i in range(6):
        x=-3.9+i*1.56; lathe(x,1,z+1.8,[(.34,0),(.34,.12),(.27,.2),(.25,2.2),(.22,4.4),(.3,4.5),(.34,4.62),(.34,4.72),(0,4.72)],"efe6d2/plain",16)
    box(0,5.95,z+1.,8.9,.5,2.3,"efe6d2/plain",.03); prism([(-4.6,6.2),(4.6,6.2),(0,8.1)],z-.2,z+2.2,"efe6d2/plain"); prism([(-3.7,6.38),(3.7,6.38),(0,7.85)],z+2.2,z+2.22,"c9b88f/plain")
    with at(0,6.95,z+2.24): lathe_f(0,0,0,.42,.04,"fff6df/plain",26); box(0,.1,.03,.04,.24,.01,INK.split("/")[0]+"/plain",0); box(.08,0,.03,.18,.04,.01,INK.split("/")[0]+"/plain",0)
    box(0,2.3,z+.1,1.7,2.7,.1,"5b3826/plain",.02); box(0,4.0,z+.12,1.7,.5,.04,LIT,0)
    for s in(-1,1): fenster(s*2.6,2.9,z,1.,2.3,1+s)
    for x,zz,s in((-5.2,-6.2,1.05),(5.6,-5.9,1.),(-10.5,-8,1.2),(10.8,-8.4,1.15),(-15,-6.5,1.1),(15.5,-6.8,1.),(-7.4,-11,1.),(7.6,-11.2,1.05)): tree(x,zz,s,tones=("5f8636","86a040","49702c"))
    for s in(-1,1):
        lantern(s*2.,-4.6); box(s*3.6,.42,-2.75,1.9,.06,.42,"a5663c/plain",.01); box(s*3.6,.75,-2.95,1.9,.34,.05,"a5663c/plain",.01); [box(s*3.6+q*.75,.2,-2.8,.06,.42,.42,"2b3335/plain",0) for q in(-1,1)]
        hedge(s*8.5-4.6,s*8.5+4.6,-13.2,.9)
    for i in range(6):   # Bicycles leaning in a row
        with at(-7.4+i*.62,0,-2.4,1.2):
            for q in(-.5,.5): tube([(q+.32*m.cos(m.tau*k/18),.33+.32*m.sin(m.tau*k/18),0) for k in range(19)],.02,"2b3335/plain",4,caps=False)
            c=["c8452f","2f6a78","e0a13a","3f7566"][i%4]+"/plain"; tube([(-.5,.33,0),(-.15,.34,0),(.36,.78,0),(-.28,.78,0),(-.15,.34,0)],.018,c,5); tube([(.5,.33,0),(.34,.9,0),(.28,.95,.2)],.016,c,5); box(-.3,.86,0,.24,.05,.1,"2b3335/plain",.01)

def skyline():
    """The city from the twelfth floor: roofs close by, towers behind them, a river."""
    G=-9.; flat(-26,26,-26,26,G,"7f8478/plain")
    Q=random.Random(5); glass_=["7fa0b0","96b2be","688898","aebfc4","5b7a89"]; stone_=["c9b596","b98a6c","d6c8ac","a7a294"]
    def tower(x,z,w,d,h,i,kind):
        c=(glass_ if kind else stone_)[i%(5 if kind else 4)]; box(x,G+h/2,z,w,h,d,c+"/plain",0)
        n=int(h/.62); nx=max(2,int(w/.62)); nz=max(2,int(d/.62))
        for r in range(n):
            y=G+.45+r*.62
            if kind:
                for s,a in((1,0),(-1,0),(1,1),(-1,1)):
                    for k in range(2):
                        l=(w if a==0 else d); u=-l/4+k*l/2; t=LIT if Q.random()<.42 else DARK
                        box(x+(u if a==0 else s*(w/2+.01)),y,z+(s*(d/2+.01) if a==0 else u),l/2-.12 if a==0 else .02,.36,.02 if a==0 else l/2-.12,t,0)
            else:
                for s in(-1,1):
                    for k in range(nx): box(x-w/2+(k+.5)*w/nx,y,z+s*(d/2+.01),w/nx*.52,.36,.02,LIT if Q.random()<.36 else DARK,0)
                    for k in range(nz): box(x+s*(w/2+.01),y,z-d/2+(k+.5)*d/nz,.02,.36,d/nz*.52,LIT if Q.random()<.36 else DARK,0)
        box(x,G+h+.06,z,w+.1,.12,d+.1,shade(c,.84)+"/plain",0); box(x+w*.15,G+h+.35,z-d*.1,w*.34,.5,d*.34,"8f9694/plain",.02)
        if i%3==0: lathe(x-w*.22,G+h+.1,z+d*.2,[(.3,0),(.3,.55),(.05,.8),(0,.82)],"7a4438/plain",12)
        if i%4==1: rod((x,G+h+.5,z),(x,G+h+2.,z),.05,"c8452f/plain",5)
    i=0
    for ring,(r,n) in enumerate(((11.5,12),(15.,15),(19.5,19))):
        for k in range(n):
            a=m.tau*(k+.35*ring)/n; x,z=r*m.sin(a),r*m.cos(a)
            if z<-3 and x>-4: continue   # No windows look that way
            w=Q.uniform(2.,3.1); d=Q.uniform(2.,3.); h=[Q.uniform(4.5,8.6),Q.uniform(7,12.5),Q.uniform(9,19)][ring]; tower(x,z,w,d,h,i,(i+ring)%3>0); i+=1
def park():
    """Meadow all round with a pond, a path, benches and old trees."""
    flat(-26,26,-26,26,-.3,"7fa64e/plain")
    path=[(-13,10.5),(-4,8.3),(0,7.2),(4,8.3),(9,7),(11,0),(10,-6),(14,-12)]
    for (a,c),(d,e) in zip(path,path[1:]):
        v=Vector((d-a,0,e-c)).normalized(); n=Vector((-v.z,0,v.x))*.75; p,q=Vector((a,-.285,c))-v*.3,Vector((d,-.285,e))+v*.3; quad(tuple(p+n),tuple(q+n),tuple(q-n),tuple(p-n),"d9c79c/stone"); lathe(d,-.29,e,[(.78,0),(0,.005)],"d9c79c/stone",18)
    for r,y,c in((3.9,-.295,"c2b48e/stone"),(3.5,-.285,"6fa7b8/enamel"),(2.6,-.28,"82b6c4/enamel")): lathe(-11.5,y,1.5,[(r,0),(0,.003)],c,36)
    for i in range(26): a=m.tau*i/26; x,z=-11.5+3.7*m.cos(a),1.5+3.7*m.sin(a); ball(x,-.25,z,.24+.08*(i%3),.14,.2,["b9b2a4","a39c8e","cbc4b4"][i%3]+"/stone",8,5); i%3==0 and [tube([(x,-.25,z),(x+.06*q,.5+.1*q,z+.05)],.012,"6d8a3c/plain",4,end=.004) for q in(-2,-1,0,1,2)]
    for i,(x,z) in enumerate(((-11.5,2.6),(-12.4,.7))):   # Ducks
        ball(x,-.19,z,.22,.11,.12,"f3efe2/plain" if i else "8a6a4a/plain",12,7); ball(x+.2,-.03,z,.08,.08,.07,"2f6a4a/plain" if not i else "f3efe2/plain",10,6); box(x+.3,-.04,z,.09,.02,.05,"e0962f/plain",.005)
    for x,z,s in((-9,7.6,1.25),(-3.4,11.5,1.3),(4.6,11.4,1.2),(9.6,10.,1.35),(13.5,3.5,1.3),(8.6,-2.6,1.1),(13,-5.,1.35),(-8.2,-3.6,1.15),(-15.5,7,1.35),(-16.5,-3.5,1.3),(-10.5,-8,1.25),(0.,15,1.4),(16,11,1.4)): tree(x,z,s,-.3,leaves=900)
    for x,z,t in((3.2,9.6,PI),(-5.6,9.8,PI-.25),(12,-1.6,-PI/2)):
        with at(x,-.3,z,t): [box(0,.45,-.18+k*.12,1.7,.04,.1,"a5663c/plain",.008) for k in range(4)]; [box(0,.66+k*.15,-.26-.03*k,1.7,.11,.035,"a5663c/plain",.008) for k in range(3)]; [(box(q*.7,.22,0,.06,.44,.44,"2b3335/plain",.01),box(q*.7,.7,-.29,.05,.6,.05,"2b3335/plain",.01)) for q in(-1,1)]
    Q=random.Random(3)
    for i in range(260):
        a,r=Q.uniform(0,6.283),Q.uniform(7.6,17); x,z=r*m.sin(a),r*m.cos(a)
        if m.hypot(x+11.5,z-1.5)<4.1: continue
        h=Q.uniform(.1,.24); rod((x,-.3,z),(x,-.3+h,z),.014,"5f8636/plain",3); lathe(x,-.3+h,z,[(0,-.01),(.055,.012),(0,.02)],["f6ecd4","f0c75a","e87f6a","c89ad0"][i%4]+"/plain",7)
    for i in range(420):
        a,r=Q.uniform(0,6.283),Q.uniform(6.6,16); x,z=r*m.sin(a),r*m.cos(a); b=Q.uniform(0,3); m.hypot(x+11.5,z-1.5)>4.1 and quad((x-.07*m.cos(b),-.3,z-.07*m.sin(b)),(x+.07*m.cos(b),-.3,z+.07*m.sin(b)),(x+.1*m.cos(b),-.1,z+.1*m.sin(b)),(x-.02,-.12,z),["6d9244","8fb25c"][i%2]+"/plain")
    for i in range(30): a=m.tau*i/30; ball(23*m.sin(a),.5,23*m.cos(a),3.2,1.9+.9*(i%3),1.4,["5f8a48","6f9a55","547d40"][i%3]+"/plain",12,7)

def front(k): 
    with side("front"): strasse(k)
def westend_():
    # The yard ends where the street begins.
    with side("right"): garten()
    keep=[i for i,f in enumerate(kit.faces) if max(kit.verts[v].z for v in f)<4.6 or kit.tones[i]==SKY]
    kit.faces[:]=[kit.faces[i] for i in keep]; kit.tones[:]=[kit.tones[i] for i in keep]
    front(1)
def gleis_():
    with side("front"): bahnsteig()
def campus_():
    with side("front"): campus()
VIEWS={0:westend_,1:gleis_,2:campus_,3:skyline,4:park,6:lambda:front(0),7:lambda:front(2),8:lambda:front(4),9:lambda:front(5)}
if __name__=="__main__":
    for n in sys.argv[1:] or ["Blick%d"%i for i in VIEWS]:
        i=int(n[5:]); plan.clear(); R.seed(i); rooms["Raum%d"%i](); kit.verts.clear(); kit.faces.clear(); kit.tones.clear(); R.seed(40+i); sky(); i in(1,4,6) and clouds(); VIEWS[i](); save(n)
