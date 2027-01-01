"""The six branch cafes from inside, metres, origin on the floor in the middle,
entrance towards +z. Every room writes its walking plan next to the mesh.
Run from kiez-cafe: KIEZ_OUT=/tmp/barista python tests/stadt/filialraeume.py [Name ...]
then from projekt: godot --headless -s ../tests/stadt/filialraeume_import.gd"""
import sys, os, json
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path[:0]=[os.path.join(HERE,"..","laden"),HERE]
from einbau import *
from bausatz import out
plan={}
def begin(w,d,h): plan.clear(); plan.update(size=[w,d],height=h,block=[],seats=[],stand=[],staff=[],lead=[],spots=[],lamps=[],glass=[],way=[])
def block(x,z,w,d): plan["block"].append([x-w/2,z-d/2,w,d])
def seat(x,z,turn,up=0): plan["seats"].append([x,z,turn,up])
def stand(x,z,turn): plan["stand"].append([x,z,turn])
def lampe(x,y,z,power=1.,tone="ffe2b4"): plan["lamps"].append([x,y,z,power,tone])
def tint(c,i,k=4,span=.14): return shade(c,1-span/2+span*((i*7919)%k)/(k-1))
def glass(x,y,z,w,h,turn=0): plan["glass"].append([x,y,z,w,h,turn])

# ------------------------------------------------------------ shell
def frame(side):
    w,d=plan["size"]
    return {"back":(0,0,-d/2,0),"front":(0,0,d/2,PI),"left":(-w/2,0,0,PI/2),"right":(w/2,0,0,-PI/2)}[side],(w if side in("back","front") else d)
def wall(side,tone,gaps=(),skirt="5a3a28/wood",dado=None):
    """Inner face on the local plane z=0. Gaps are (middle, sill, width, height)."""
    place,l=frame(side); h=plan["height"]
    with at(*place):
        x=-l/2
        for g in sorted(gaps):
            a,e=g[0]-g[2]/2,g[0]+g[2]/2
            box((x+a)/2,h/2,-.1,a-x,h,.2,tone,0)
            if g[1]>0: box(g[0],g[1]/2,-.1,g[2],g[1],.2,tone,0)
            t=g[1]+g[3]; box(g[0],(t+h)/2,-.1,g[2],h-t,.2,tone,0); x=e
        box((x+l/2)/2,h/2,-.1,l/2-x,h,.2,tone,0)
        x=-l/2
        for g in [g for g in sorted(gaps) if g[1]<.2]+[(l/2+1,0,2,0)]:
            e=min(l/2,g[0]-g[2]/2); box((x+e)/2,.06,.012,e-x,.12,.024,skirt,.006)
            if dado: box((x+e)/2,.56,.01,e-x,.88,.02,dado,.004); box((x+e)/2,1.01,.018,e-x,.04,.036,skirt,.008)
            x=g[0]+g[2]/2
def pane(side,x,y,w,h,tone,bars=2,cross=1):
    """Window in a gap. What lies outside comes from aussichten.py."""
    place,_=frame(side)
    with at(*place):
        for s in(-1,1): box(x+s*(w/2-.035),y+h/2,-.08,.07,h,.16,tone,.01); box(x,y+h/2+s*(h/2-.035),-.08,w,.07,.16,tone,.01)
        for i in range(1,bars): box(x-w/2+w*i/bars,y+h/2,-.08,.045,h,.07,tone,.008)
        for i in range(1,cross+1): box(x,y+h*i/(cross+1),-.08,w,.04,.07,tone,.008)
        box(x,y-.02,.05,w+.16,.045,.24,tone,.012)
def boards(tone,wide=.19):
    w,d=plan["size"]; box(0,-.1,0,w+.4,.12,d+.4,"4a2f20/base",0)
    n=int(w/wide); q=w/n
    for i in range(n):
        z=-d/2-(i*.73)%1.9; j=0
        while z<d/2:
            a,e=max(-d/2,z),min(d/2,z+1.9); 
            if e-a>.04: slab(-w/2+q*(i+.5),-.02,(a+e)/2,q-.004,.04,e-a-.004,tint(tone,i*3+j,6,.24)+"/wood",.0025)
            z+=1.9; j+=1
def tiles(a,c,s=.6,mat="stone",rule=lambda i,j:(i+j)%2):
    w,d=plan["size"]; box(0,-.1,0,w+.4,.12,d+.4,"6a665f/stone",0); n,k=round(w/s),round(d/s)
    for i in range(n):
        for j in range(k): slab(-w/2+w*(i+.5)/n,-.02,-d/2+d*(j+.5)/k,w/n-.005,.04,d/k-.005,tint(c if rule(i,j) else a,i*5+j*3,4,.07)+"/"+mat,.003)
def ceiling(tone,beams=0,c=W):
    w,d=plan["size"]; h=plan["height"]; box(0,h+.08,0,w+.4,.16,d+.4,tone,0)
    for i in range(beams): box(-w/2+w*(i+.5)/beams,h-.07,0,.13,.15,d,c,.014)
def entrance(tone,metal=GOLD,lit=None):
    """Double door in a 1.9 m gap of the front wall, glazed or with a lit pane."""
    with at(*frame("front")[0]):
        for s in(-1,1):
            box(s*.95,1.2,-.06,.1,2.4,.24,tone,.014); box(s*.45,.25,-.08,.82,.42,.05,tone,.01)
            for k in(-1,1): box(s*.45+k*.39,1.17,-.08,.07,2.24,.06,tone,.01)
            box(s*.45,2.27,-.08,.82,.09,.06,tone,.01); lit and box(s*.45,1.34,-.1,.74,1.76,.01,lit,0)
            tube([(s*.13,.95,-.05),(s*.13,.98,.03),(s*.13,1.42,.03),(s*.13,1.45,-.05)],.013,metal,10)
        box(0,2.38,-.06,2.,.09,.24,tone,.014); box(0,.008,.55,1.7,.016,.9,"3b3a37/cloth",.006); box(0,.0165,.55,1.56,.002,.76,"6d6558/cloth",.001)

# ------------------------------------------------------------ fittings
def cup(x,y,z,c="fff5de/enamel",s=1.,saucer=True):
    if saucer: turn(x,y,z,[(0,0),(45*s,0),(64*s,9*s),(62*s,12*s),(40*s,5*s),(0,5*s)],c,20)
    turn(x,y+.005*s,z,[(0,0),(24*s,0),(38*s,52*s),(35*s,52*s),(24*s,8*s),(0,6*s)],c,18); lathe(x,y+.047*s,z,[(.0355*s,0),(0,.001)],"7a4a28/plain",14)
def machine(x,y,z,body,trim="d9ded9/metal",groups=2):
    w=.34*groups+.1
    with at(x,y,z):
        box(0,.24,-.06,w,.3,.42,body,.03); box(0,.07,.03,w,.06,.5,trim,.012); box(0,.405,-.06,w-.04,.03,.4,trim,.008)
        for s in(-1,1): box(s*w/2,.22,-.02,.03,.4,.5,trim,.02); tube([(s*(w/2-.05),.3,.16),(s*(w/2-.05),.26,.22),(s*(w/2-.05),.1,.23)],.007,trim,8)
        for g in range(groups):
            a=(g-(groups-1)/2)*.34; lathe(a,.2,.17,[(0,0),(.04,0),(.044,.05),(0,.05)],trim,20); tube([(a,.2,.19),(a,.195,.34)],.014,"2b1d16/wood",10); cup(a,.101,.17,saucer=False); knob(a,.33,.155,.02,trim,12)
        for i in range(groups*6): cup(-w/2+.09+(i%(groups*3))*.115,.42,-.15+.12*(i//(groups*3)),saucer=False)
def grinder(x,y,z,c):
    with at(x,y,z): box(0,.13,0,.15,.26,.22,c,.03); lathe(0,.26,0,[(.05,0),(.09,.15),(.09,.2),(0,.2)],"c9a472/plain",20); lathe(0,.3,0,[(.066,0),(.083,.11),(0,.11)],"4a2b1a/plain",18); box(0,.07,.13,.07,.02,.09,"d9ded9/metal",.006)
def pastry(x,y,z,i,s=1.):
    with at(x,y,z,i*1.7,0,0,s):
        k=i%5
        if k==0: [ball(.032*q,.022,.012*abs(q),.028-.005*abs(q),.024,.03,tint("c9813c",q+4)+"/plain",10,6) for q in(-2,-1,0,1,2)]
        elif k==1: lathe(0,0,0,[(0,0),(.033,0),(.045,.045),(.05,.05),(.04,.078),(0,.088)],"7b4526/plain",16); [knob(.024*m.cos(q*1.3),.08,.024*m.sin(q*1.3),.006,"f0d9a8/plain",6) for q in range(5)]
        elif k==2: box(0,.03,0,.11,.06,.075,"e8c27a/plain",.008); box(0,.066,0,.11,.014,.075,"fbf1dc/plain",.005); knob(0,.082,0,.014,"b3343a/plain",10)
        elif k==3: lathe(0,0,0,[(.016,.0),(.05,.0),(.06,.018),(.05,.038),(.018,.036)],"c98a4a/plain",20); lathe(0,.03,0,[(.02,.004),(.05,.006),(.052,.01),(.036,.016),(.018,.01)],"d98fa0/enamel",20)
        else: ball(0,.03,0,.062,.034,.044,"b87338/plain",14,7); [box(0,.06,-.02+q*.02,.07,.006,.005,"f4d9a0/plain",.002,.5) for q in range(3)]
def case(x,z,w,body,top="eee4d0/stone",trim=GOLD,n=3,h=1.28):
    """Glass case for cakes, front towards +z."""
    with at(x,0,z):
        box(0,.36,0,w,.68,.62,body,.02); box(0,.72,0,w+.03,.05,.66,top,.01); box(0,h,0,w+.03,.04,.5,top,.01)
        for s in(-1,1):
            for k in(-1,1): rod((s*(w/2-.02),.74,k*.24),(s*(w/2-.02),h,k*.24),.022,trim)
        for j in range(n-1):
            y=.745+j*(h-.78)/(n-1)
            if j: box(0,y,0,w-.05,.014,.44,"dce9e6/enamel",.003)
            box(0,y+.008,.235,w-.05,.02,.012,trim,.003)
            for i in range(int(w/.17)):
                for k in(0,1): pastry(-w/2+.12+i*.17,y+.01,-.1+k*.19,i+j*2+(k if j else 0),.95)
        box(0,h-.03,.1,w-.1,.012,.03,LED,.003)
    glass(x,(.76+h)/2,z+.25,w-.03,h-.78); block(x,z,w+.1,.72)
def counter(x,z,w,panel,top,trim=BRASS,d=.72,rib=.1,lit=True):
    """Bar with a ribbed front towards +z."""
    with at(x,0,z):
        box(0,.5,0,w-.06,.96,d-.08,shade(panel[:6],.55)+"/"+panel[7:],.01)
        for i in range(int(w/rib)): box(-w/2+(w%rib)/2+rib*(i+.5),.52,d/2-.03,rib*.8,.84,.05,tint(panel[:6],i,4,.1)+"/"+panel[7:],.012)
        for s in(-1,1): box(s*(w/2-.02),.5,0,.05,.96,d-.04,panel,.01)
        box(0,1.0,0,w+.06,.06,d+.06,top,.014); box(0,.06,d/2-.05,w-.06,.1,.05,INK,.01); box(0,.965,d/2,w,.014,.016,trim,.003)
        if lit: box(0,.945,d/2-.004,w-.04,.014,.014,"ffc98a/lamp",.003)
    block(x,z,w+.1,d+.12)
def till(x,y,z):
    with at(x,y,z): box(0,.01,0,.2,.02,.17,INK,.006); rod((0,.02,0),(0,.16,-.02),.03,STEEL); box(0,.24,0,.3,.2,.022,INK,.01,0,-.25); box(0,.24,-.013,.27,.17,.004,"8fd0bd/lamp",.002,0,-.25)
def jars(x,y,z,n,step,cs):
    for i in range(n):
        c=cs[i%len(cs)]; turn(x+i*step,y,z,[(0,0),(48,0),(52,8),(52,120),(42,138),(0,138)],c,18); turn(x+i*step,y+.138,z,[(0,0),(46,0),(46,20),(0,22)],"ac7046/wood",18)
def shelf(x,y,z,w,c=W,bracket=IRON):
    box(x,y,z,w,.035,.24,c,.008)
    for s in(-1,1): tube([(x+s*(w/2-.15),y-.15,z-.11),(x+s*(w/2-.15),y-.02,z+.08)],.008,bracket,6)
def table4(x,z,cloth,turned=0):
    with at(x,0,z,turned): tisch(cloth); cup(-.2,.776,.2); cup(.1,.776,-.25); pastry(-.28,.79,-.1,int(abs(x*7+z*3)))
    c,s=m.cos(turned),m.sin(turned)
    for k in(-1,1): seat(x+s*.81*k,z+c*.81*k,turned+(PI if k>0 else 0))
    block(x,z,1.25,2.2) if abs(c)>.7 else block(x,z,2.2,1.25)
def stool(x,z,h,c,leg=IRON):
    turn(x,0,z,[(0,0),(190,0),(195,12),(40,26),(26,60),(26,h*1000-60),(60,h*1000-40),(0,h*1000-40)],leg,26); turn(x,h-.04,z,[(0,0),(170,0),(182,14),(182,42),(160,60),(0,62)],c,28); turn(x,h*.36,z,[(150,0),(158,8),(150,16),(142,8),(150,0)],BRASS,26)
    for a in(0,PI/2): rod((x-.15*m.cos(a),h*.36+.008,z-.15*m.sin(a)),(x+.15*m.cos(a),h*.36+.008,z+.15*m.sin(a)),.014,leg)
def high(x,z,top,leg=IRON,r=.34):
    turn(x,0,z,[(0,0),(250,0),(258,14),(60,40),(34,90),(34,1020),(110,1060),(0,1060)],leg,28); turn(x,1.06,z,[(0,0),(r*1000-10,0),(r*1000,12),(r*1000,34),(r*1000-10,44),(0,44)],top,40); block(x,z,r*1.7,r*1.7)
def pend(x,y,z,c,h,r=.17,light=True):
    rod((x,y+.14,z),(x,h,z),.012,K,6); lathe(x,y,z,[(r,0),(r*.94,.05),(r*.45,.14),(.03,.18),(0,.18)],c,28); lathe(x,y+.002,z,[(r*.92,.0),(0,.012)],shade(c[:6],.7)+"/enamel",24); ball(x,y+.03,z,.05,.05,.05,WARM,14,8)
def plant(x,z,s=1.,base=0,b=True):
    with at(x,base,z,x*3,0,0,s): pflanze()
    if b: block(x,z,.5*s,.5*s)
def picture(x,y,w,h,ground,draw,c=W):
    """Framed print on the local wall plane."""
    box(x,y,.015,w,h,.03,c,.008); box(x,y,.032,w-.07,h-.07,.006,ground,.001)
    with at(x,y,.037): draw(w-.09,h-.09)
def book_row(x,y,z,w,seed,edge=.004):
    Q=random.Random(seed); a=0
    while a<w-.03:
        t=Q.uniform(.022,.05); hh=Q.uniform(.19,.28); box(x+a+t/2,y+hh/2,z,t-.002,hh,.17,Q.choice(["2f5a63","a5482f","d9a441","ece0c8","40573b","6b3f54","243845"])+"/cloth",edge); a+=t
def crown(x,y,z,r,c,n=16):
    for i in range(n):
        a=i*2.39996; t=1-2*(i+.5)/n; q=(1-t*t)**.5; s=r*R.uniform(.4,.52); ball(x+q*r*.72*m.cos(a),y+t*r*.62,z+q*r*.5*m.sin(a),s,s*.85,s,tint(c,i,4,.3)+"/plain",9,6)
def spot(x,z): plan["spots"].append([x,z])
def way(*p): plan["way"]=[list(q) for q in p]
def staff(x,z): plan["staff"].append([x,z,0])

# ------------------------------------------------------------ the six shops
def westend():
    """Family cafe: wallpaper, play corner, mixed chairs."""
    begin(11,9,3.2); boards("c99a63"); ceiling("f6efe0/plain",7,"d9b98a/wood")
    win=[(-3.2,.85,2.3,1.75),(3.2,.85,2.3,1.75)]
    wall("front","efd9a6/plain",win+[(0,0,1.9,2.4)],"f4ead2/wood","fbf3e0/wood"); [pane("front",g[0],g[1],g[2],g[3],"f7efdc/wood",3,1) for g in win]; entrance("3f7566/wood")
    wall("back","e3b567/plain",(),"f4ead2/wood","fbf3e0/wood"); wall("left","efd9a6/plain",(),"f4ead2/wood","fbf3e0/wood"); wall("right","efd9a6/plain",[(1.6,.85,2.3,1.75)],"f4ead2/wood","fbf3e0/wood"); pane("right",1.6,.85,2.3,1.75,"f7efdc/wood",3,1)
    # Wallpaper: little printed twigs above the panelling.
    for side in("left","right"):
        with at(*frame(side)[0]):
            for i in range(20):
                for j in range(4):
                    x=-4.3+i*.45+.22*(j%2); y=1.35+j*.48
                    if side=="right" and .3<x<2.9 and y<2.7: continue
                    ball(x,y,.002,.035,.07,.003,"8fae86/cloth",8,5); ball(x+.06,y+.05,.002,.05,.025,.003,"d98a5a/cloth",8,5)
    counter(1.6,-2.75,4.6,"3f7566/wood","f3e7cf/stone"); case(-1.55,-2.75,1.5,"3f7566/wood"); machine(2.4,1.03,-2.8,"d9573f/enamel"); grinder(3.25,1.03,-2.8,"d9573f/enamel"); till(.3,1.03,-2.62); jars(1.0,1.03,-2.9,4,.13,["f0c75a/enamel","d98a5a/enamel","8fae86/enamel"])
    with at(0,0,-4.5):
        for j in(0,1): shelf(1.6,1.55+j*.5,.13,4.4,"d9b98a/wood"); jars(-.3+j*.3,1.57+j*.5,.13,14-j*2,.27,["f0c75a/enamel","fff5de/enamel","d98a5a/enamel","8fae86/enamel","6fa3b5/enamel"])
        box(-2.9,2.05,.02,1.9,1.15,.04,"35483f/plain",.01); box(-2.9,2.05,.01,2.02,1.27,.03,"d9b98a/wood",.01); say("KAKAO   3",-2.9,2.35,.045,.17,0,"fff5de/plain",.003); say("WAFFEL   5",-2.9,2.05,.045,.17,0,"f0c75a/plain",.003); say("KUCHEN   4",-2.9,1.75,.045,.17,0,"fff5de/plain",.003)
    staff(1.2,-3.6); staff(2.6,-3.6); plan["lead"]=[-3.3,-3.2,.5]; way((0,4.1),(-1.2,2.4),(-1.2,-1.2),(.3,-1.75))
    table4(.2,.8,"d9573f"); table4(3.7,.2,"3f7566"); table4(3.5,2.9,"d9a441",PI/2); table4(.0,-9,"d9a441") if 0 else None
    # Play corner with rug, rocking horse, toy kitchen and blocks.
    turn(-3.5,.0,1.9,[(0,0),(1480,0),(1480,10),(1400,14),(0,14)],"6fa3b5/cloth",48); turn(-3.5,.013,1.9,[(0,0),(1060,0),(1050,4),(0,4)],"f3e7cf/cloth",44); turn(-3.5,.016,1.9,[(0,0),(620,0),(610,4),(0,4)],"f0c75a/cloth",40)
    for i in range(10): a=i*m.tau/10; box(-3.5+1.24*m.cos(a),.018,1.9+1.24*m.sin(a),.16,.006,.16,"fff5de/cloth",.002,-a)
    with at(-3.6,.02,2.35,.7):
        for s in(-1,1): tube([(-.45,.1,s*.14),(-.25,.025,s*.14),(0,.0,s*.14),(.25,.025,s*.14),(.48,.12,s*.14)],.022,"a5482f/wood",8); [rod((q*.2,.03,s*.14),(q*.15,.38,s*.1),.035,"d9b98a/wood") for q in(-1,1)]
        ball(0,.45,0,.28,.13,.13,"d9b98a/wood",18,10); tube([(.2,.5,0),(.32,.68,0),(.36,.76,0)],.075,"d9b98a/wood",12,.06); ball(.43,.76,0,.12,.06,.055,"d9b98a/wood",14,8); [knob(.1+.045*q,.57+.05*q,0,.045,"a5482f/cloth",8) for q in range(6)]; tube([(-.27,.48,0),(-.38,.4,0),(-.4,.25,0)],.03,"a5482f/cloth",8,.015); [knob(.47,.79,s*.048,.01,INK,8) for s in(-1,1)]; box(0,.575,0,.2,.03,.22,"d9573f/cloth",.012); rod((.3,.66,-.13),(.3,.66,.13),.022,"a5482f/wood")
    for i in range(13): c=["d9573f","f0c75a","3f7566","6fa3b5"][i%4]; a=i*1.9; r=.45+.05*(i%7); box(-3.1+r*m.cos(a),.065,1.35+.6*r*m.sin(a),.09,.09,.09,c+"/wood",.01,a)
    for i,c in enumerate(["d9573f","f0c75a","3f7566"]): box(-2.75,.065+i*.09,2.6,.088,.088,.088,c+"/wood",.01,i*.3)
    with at(-5.24,0,2.9,PI/2):
        box(0,.3,0,1.1,.56,.38,"f7efdc/wood",.02); box(0,.6,0,1.14,.04,.42,"d9b98a/wood",.01); box(0,.95,-.17,1.1,.66,.05,"f7efdc/wood",.02); [lathe(-.3+q*.24,.62,.03,[(.08,0),(.08,.008),(0,.01)],INK,18) for q in(0,1)]; box(-.18,.3,.2,.5,.34,.02,"6fa3b5/wood",.01); box(.32,.3,.2,.34,.4,.02,"f0c75a/wood",.01); [knob(-.38+q*.13,.52,.2,.022,"d9573f/wood",10) for q in range(4)]; turn(.3,.62,0,[(0,0),(80,0),(95,90),(88,90),(0,20)],"d9573f/enamel",18)
    block(-3.5,2.35,1.1,.8); block(-5.2,2.9,.6,1.3)
    with at(-5.3,0,.2,PI/2):
        for j in range(4): box(0,.04+j*.42,0,1.3,.03,.28,"d9b98a/wood",.008); j<3 and book_row(-.58,.055+j*.42,0,1.1,40+j)
        for s in(-1,1): box(s*.65,.66,0,.04,1.3,.3,"d9b98a/wood",.01)
    block(-5.25,.2,.5,1.5)
    # Bunting and lamps.
    for z in(-.6,2.2):
        p=[(-5.5+i*.55,3.05-.35*m.sin(PI*i/20),z) for i in range(21)]; tube(p,.006,"fff5de/cloth",5)
        for i in range(20): a=((p[i][0]+p[i+1][0])/2,(p[i][1]+p[i+1][1])/2); prism([(a[0]-.1,a[1]),(a[0],a[1]-.24),(a[0]+.1,a[1])],z-.004,z+.004,["d9573f","f0c75a","3f7566","6fa3b5","fff5de"][i%5]+"/cloth")
    for x,z in((.2,.8),(3.7,.2),(3.5,2.9),(-3.5,1.9)): pend(x,2.0,z,"d9573f/enamel" if x>0 else "f0c75a/enamel",3.2,.2); lampe(x,1.95,z)
    lampe(1.2,2.6,-2.9,1.1); lampe(-3.,2.6,-2.6,.8); plant(5.05,-1.3,.95); plant(-1.5,4.05,.8)
    spot(-3.1,1.0); spot(3.7,.2); spot(-1.55,-2.2)
def prism_roof(x,y,z,w,h): prism([(x-w/2,y),(x+w/2,y),(x,y+h)],z-.2,z+.2,"a5482f/plain")

def bahnhof():
    """Long narrow kiosk under an iron arch, only standing tables."""
    begin(14,6,3.3); tiles("cfd3cf","3e4f57",.5,rule=lambda i,j:(i%4==0 or j%4==0))
    w=14
    wall("front","2f4750/enamel",[(0,0,1.9,2.4),(-4.2,.9,4.2,1.9),(4.2,.9,4.2,1.9)],INK)
    for x in(-4.2,4.2): pane("front",x,.9,4.2,1.9,IRON,4,1)
    entrance(IRON,"d9b04a/metal")
    wall("back","d9d2c0/plain",(),INK); wall("left","a5563d/plain",(),INK); wall("right","a5563d/plain",(),INK)
    with at(0,0,-3):
        for i in range(56):
            for j in range(9): (j<4 or abs(-6.87+i*.25)>3.4) and tile(-6.87+i*.25,.2+j*.13,.012,.242,.122,.024,tint("f1eee2" if j not in(3,8) else "2f6a78",i*3+j,4,.06)+"/enamel",.006)
    for side in(-1,1):
        for j in range(20):
            for i in range(24):
                x=-2.94+i*.25+.125*(j%2)
                if abs(x)<2.95: 
                    with at(*frame("left" if side<0 else "right")[0]): tile(x,.1+j*.16,.01,.238,.148,.02,tint("a5563d",i*7+j*3,5,.28)+"/stone",.005)
    # Iron arches with rivets carry a glass roof, the sky above comes from aussichten.py.
    for k in range(8):
        x=-7+k*2; p=[(x,3.0+.8*m.sin(PI*i/14),-3+6*i/14) for i in range(15)]; tube(p,.06,"2f4750/enamel",8); tube([(x,3.0,-3),(x,3.0,3)],.025,"2f4750/enamel",8)
        for i in range(2,13,2): rod((x,3.0,p[i][2]),p[i],.03,"2f4750/enamel"); knob(x,p[i][1]-.07,p[i][2],.022,BRASS,8)
    for i in range(1,14): z=-3+6*i/14; rod((-7,3.0+.8*m.sin(PI*i/14)+.05,z),(7,3.0+.8*m.sin(PI*i/14)+.05,z),.035,"2f4750/enamel")
    counter(0,-1.75,7.4,"2f6a78/enamel","d8dcd8/metal",STEEL,.66,.2); case(-4.5,-1.75,1.3,"2f6a78/enamel","d8dcd8/metal",STEEL); case(4.5,-1.75,1.3,"2f6a78/enamel","d8dcd8/metal",STEEL)
    for x in(-2.2,1.6): machine(x,1.03,-1.85,"e9ece8/enamel",STEEL,3)
    grinder(-1.3,1.03,-1.85,INK); grinder(2.5,1.03,-1.85,INK); till(-.5,1.03,-1.6); till(.45,1.03,-1.6)
    for s in range(3):
        for i in range(9): turn(-3.5+s*.12,1.03+i*.02,-1.6,[(0,0),(30,0),(42,95),(39,95),(28,4),(0,4)],"f1eee2/plain",16)
    # Departure board, clock and platform sign.
    box(0,2.45,-2.9,5.4,1.15,.14,INK,.02)
    for j in range(4): box(0,2.85-j*.25,-2.825,5.2,.22,.012,"26323a/enamel",.003)   # The game writes the trains
    for s in(-1,1): rod((s*2.2,3.0,-2.85),(s*2.2,3.3,-2.85),.03,K)
    with at(-6.98,2.2,0,PI/2):
        with at(0,0,.08,0,PI/2): turn(0,0,0,[(0,-60),(430,-60),(440,0),(440,30),(405,34),(400,10),(0,10)],"2f4750/enamel",44); turn(0,.011,0,[(0,0),(398,0),(398,2),(0,2)],"fff8ea/lamp",40)
        for i in range(12): a=i*PI/6; box(.34*m.sin(a),.34*m.cos(a),.105,.022,.07,.008,INK,.002,0,0,-a)
    for x,z in((-4.8,.6),(-2.6,1.1),(2.6,1.1),(4.9,.6),(-5.9,1.9),(5.9,1.9)): high(x,z,"2f6a78/enamel",IRON,.36); cup(x-.1,1.105,z+.08,"f1eee2/plain",1.,False); stand(x+.62,z,-PI/2); stand(x-.62,z,PI/2); pastry(x+.12,1.11,z-.1,int(abs(x*3)))
    # Luggage and a pick-up shelf.
    for x,z,c,h in((-6.45,-.2,"a5482f",.62),(-6.45,-.75,"3e6a58",.5),(6.45,-.4,"d9a441",.56)):
        box(x,.06+h/2,z,.4,h,.26,c+"/enamel",.05); [box(x+q*.1,.06+h/2,z+.132,.02,h-.1,.01,shade(c,.8)+"/enamel",.004) for q in(-1,0,1)]; tube([(x-.1,.06+h,z-.08),(x-.1,.35+h,z-.08),(x+.1,.35+h,z-.08),(x+.1,.06+h,z-.08)],.011,STEEL,8); [lathe_f(x+q*.15,.035,z+.1,.035,.03,INK,12) for q in(-1,1)]; block(x,z,.5,.4)
    for k in range(7): pend(-6+k*2,2.45,-1.3,"2f4750/enamel",3.05,.16)
    for x in(-5,-1.7,1.7,5): lampe(x,2.4,-.2,1.1,"fff0d8")
    for x in(-1.5,1.5): staff(x,-2.45)
    way((0,2.6),(-.5,.2),(-.5,-.95)); stand(.5,-.75,PI); stand(.55,-.1,PI); plan["lead"]=[-5.6,-2.3,.4]
    spot(-4.5,-1.2); spot(0,-1.2); spot(4.9,.6)

def universitaet():
    """Study hall: long tables, book walls, blackboard, bean bags."""
    begin(12,10,3.6); tiles("b9b6ad","aeaba2",1.,"stone"); ceiling("b5b2a9/plain")
    for i in range(5): box(-5+i*2.5,3.5,0,.28,.2,10,"a19e95/stone",.02)
    for z in(-3.2,-.1,3.): tube([(-6,3.32,z),(6,3.32,z)],.09,"d9702e/enamel",14); [turn(-5+q*2,3.32,z,[(96,-20),(104,-20),(104,20),(96,20)],STEEL,18) for q in range(6)]
    win=[(-3.7,.7,2.9,2.3),(3.7,.7,2.9,2.3)]
    wall("front","c6c3ba/plain",win+[(0,0,1.9,2.4)],"6f6d66/stone"); [pane("front",g[0],g[1],g[2],g[3],INK,3,1) for g in win]; entrance("d9702e/enamel",STEEL)
    wall("back","c6c3ba/plain",(),"6f6d66/stone"); wall("left","c6c3ba/plain",(),"6f6d66/stone"); wall("right","2f5a63/plain",(),"6f6d66/stone")
    # Wall of books, with a ladder on a rail.
    with at(*frame("left")[0]):
        for j in range(8):
            box(0,.04+j*.38,.17,8.6,.035,.32,"c99a63/wood",.006)
            if j<7: [book_row(-4.22+k*1.07+(.25 if (k+j)%4==0 else 0),.058+j*.38,.18,.99-(.25 if (k+j)%4==0 else 0),j*13+k) for k in range(8)]
        for k in range(9): box(-4.3+k*1.075,1.4,.17,.035,2.75,.33,"c99a63/wood",.006)
        rod((-4.3,2.35,.4),(4.3,2.35,.4),.03,STEEL)
        for s in(-1,1): rod((1.6+s*.22,.02,.85),(1.6+s*.22,2.42,.42),.04,"8a5a34/wood")
        for i in range(8): rod((1.38,.25+i*.28,.81-i*.05),(1.82,.25+i*.28,.81-i*.05),.03,"8a5a34/wood")
    block(-5.8,0,.5,8.7); block(-5.35,-1.6,.9,.6)
    # Notice board and blackboard.
    with at(*frame("right")[0]):
        box(1.6,1.75,.02,2.9,1.5,.04,"8a5a34/wood",.01); box(1.6,1.75,.03,2.78,1.38,.03,"c49a6a/cloth",.002)
        for i in range(17):
            x=.45+(i%6)*.45+.06*(i%3); y=1.28+(i//6)*.45+.04*(i%2); box(x,y,.05,.24+.04*(i%3),.3,.004,["fff8ea","f0c75a","bfe0d8","f3b0a0","fff8ea"][i%5]+"/plain",.001,0,0,.06*((i%5)-2)); knob(x,y+.12,.054,.012,["c0392f","2f6a78"][i%2]+"/enamel",8); [box(x,y+.04-q*.045,.053,.15,.008,.001,"6f6d66/plain",0) for q in range(3)]
    with at(0,0,-5):
        box(0,2.35,.02,6.2,1.55,.04,"c99a63/wood",.01); box(0,2.35,.03,6.04,1.4,.04,"2c4038/plain",.002)
        for i,t in enumerate([("KAFFEE","2"),("TEE","2"),("SUPPE","4")]): y=2.75-i*.4; say(t[0],-1.6,y,.052,.24,0,"f4f1e6/plain",.002); say(t[1],.2,y,.052,.24,0,"f0c75a/plain",.002)
        tube([(1.2+.9*i/24,2.3+.35*m.sin(i*.8),.054) for i in range(25)],.008,"f4f1e6/plain",5); tube([(1.1,1.85,.054),(1.1,2.85,.054)],.008,"f4f1e6/plain",5); tube([(1.05,1.9,.054),(2.4,1.9,.054)],.008,"f4f1e6/plain",5); box(0,1.53,.08,6.1,.03,.1,"c99a63/wood",.006)
    counter(-.6,-3.1,5.,"c99a63/wood","4b4a46/stone",IRON); case(2.75,-3.1,1.4,"c99a63/wood","4b4a46/stone",IRON); machine(-1.6,1.03,-3.15,"d9702e/enamel"); grinder(-.8,1.03,-3.15,INK); till(.9,1.03,-2.95); jars(-2.9,1.03,-3.2,5,.13,["d9702e/enamel","f4f1e6/enamel","2f5a63/enamel"])
    for x,z in((-2.4,-.1),(2.0,-.1)):
        box(x,.755,z,3.3,.05,1.05,"c99a63/wood",.014)
        for s in(-1,1): box(x+s*1.4,.37,z,.07,.72,.86,IRON,.01); box(x+s*1.4,.04,z,.09,.04,1.0,IRON,.01)
        box(x,.25,z,2.8,.05,.05,IRON,.008)
        for s in(-1,1):
            X=x+s*.8; turn(X,.78,z,[(0,0),(80,0),(84,12),(12,20),(12,330),(0,330)],BRASS,18); tube([(X-.17,1.1,z),(X+.17,1.1,z)],.075,"2c6a50/enamel",16); tube([(X-.15,1.062,z),(X+.15,1.062,z)],.045,WARM,10)
            for k in(-1,1):
                box(X-.02,.79,z+k*.3,.34,.014,.24,"6f7674/metal",.004); box(X-.02,.9,z+k*.19,.34,.22,.012,"6f7674/metal",.004,0,-.2*k); box(X-.02,.9,z+k*.2,.31,.19,.004,"bfe4f0/lamp",.001,0,-.2*k); cup(X+.3,.78,z+k*.32); box(X-.36,.8,z+k*.28,.2,.04,.27,["a5482f","2f5a63","d9a441"][int(X*3)%3]+"/cloth",.006,.2*k)
                stuhl_at(X,z+k*.86,k,"2f5a63" if s>0 else "d9702e"); seat(X,z+k*.86,PI if k>0 else 0)
        block(x,z,3.4,2.3)
    for x,z,c in((-3.6,3.3,"d9702e"),(-2.2,3.9,"2f5a63"),(3.4,3.6,"d9a441")): ball(x,.27,z,.48,.28,.5,c+"/cloth",24,12); ball(x,.52,z+.24,.38,.3,.24,c+"/cloth",22,12); block(x,z,1.,1.05); seat(x,z-.08,PI,-.12)
    high(1.8,3.4,"c99a63/wood"); stand(2.35,3.4,-PI/2); cup(1.75,1.105,3.45)
    for x in(-2.4,2.): 
        for q in(-1,0,1): rod((x+q*1.1,2.35,-.1),(x+q*1.1,3.3,-.1),.012,K,6)
        box(x,2.32,-.1,3.1,.07,.14,INK,.014); box(x,2.28,-.1,3.0,.012,.1,WARM,.003); lampe(x-.8,2.2,-.1); lampe(x+.8,2.2,-.1)
    lampe(-.5,2.7,-3.2,1.1); lampe(-3,2.6,3.4,.9); lampe(3.,2.6,3.4,.9); plant(5.4,-4.3,1.1); plant(5.4,3.9,.9)
    staff(-1.4,-4.); staff(.6,-4.); way((0,4.6),(-.2,2),(-.2,-1.6),(.9,-2.1)); plan["lead"]=[4.5,-3.3,-.4]; spot(5.1,1.4); spot(-4.9,2.2); spot(2.75,-2.5)
def stuhl_at(x,z,s,c):
    with at(x,0,z): stuhl(0,s,c)

def buero():
    """Glass and marble bar below the towers."""
    begin(13,9,3.8); tiles("e9e6df","dedad1",1.,"stone"); ceiling("26343a/plain")
    left=[(-2.95,.06,2.75,3.3),(0,.06,2.75,3.3),(2.95,.06,2.75,3.3)]; fr=[(-4,.06,3.6,3.3),(4,.06,3.6,3.3)]
    wall("left","3a474c/enamel",left,IRON); wall("front","3a474c/enamel",fr+[(0,0,1.9,2.4)],IRON)
    for g in left: pane("left",*g,IRON,2,0)
    for g in fr: pane("front",*g,IRON,3,0)
    entrance(IRON,GOLD); wall("right","efece5/stone",(),GOLD); wall("back","26343a/plain",(),GOLD)
    # Marble slabs with veins, brass joints.
    with at(*frame("right")[0]):
        for i in range(6):
            x=-3.75+i*1.5; box(x,1.9,.012,1.48,3.7,.024,tint("efece5",i,3,.05)+"/stone",.004); box(x+.75,1.9,.014,.014,3.7,.03,GOLD,.002)
            for q in range(3): tube([(x-.7+.35*k*(1 if (i+q)%2 else .8),.5+q*1.05+.22*k+.12*m.sin(k*2+i+q),.0235) for k in range(5)],.006,"b8b4aa/stone",5,.002)
    with at(0,0,-4.5):
        for i in range(44): abs(-6.4+i*.298)<6.5 and box(-6.4+i*.298,1.9,.03,.09,3.7,.06,"6b4630/wood",.01)
        for j in(0,1): box(0,1.75+j*.6,.2,6.4,.03,.3,GOLD,.004); box(0,1.73+j*.6,.3,6.3,.008,.02,LED,.002); [cup(-3.+i*.3,1.765+j*.6,.2,"fffaf0/enamel",1.1) if (i+j)%5 else jars(-3.+i*.3,1.765+j*.6,.2,1,.1,["26343a/enamel"]) for i in range(21)]
    counter(0,-2.7,7.2,"efece5/stone","26343a/stone",GOLD,.8,1.2); case(4.55,-2.7,1.5,"26343a/enamel","efece5/stone",GOLD); machine(-1.5,1.03,-2.85,"26343a/enamel",GOLD,3); grinder(-.5,1.03,-2.85,GOLD); grinder(-.28,1.03,-2.85,GOLD); till(1.2,1.03,-2.6)
    for i in range(5): x=-3.0+i*.85+(2.1 if i>3 else 0); stool(x,-1.85,.72,"26343a/cloth",GOLD); seat(x,-1.85,PI,.26); block(x,-1.85,.4,.4)
    # Glass meeting box with a long table and a screen.
    for z in(.4,): box(4.3,1.3,z,4.3,.05,.05,IRON,.006); box(4.3,2.6,z,4.3,.06,.06,IRON,.006); box(4.3,.03,z,4.3,.06,.06,IRON,.006); [box(x,1.3,z,.05,2.6,.05,IRON,.006) for x in(2.2,3.6,5.0,6.4)]; glass(4.3,1.3,z,4.2,2.5); block(4.3,z,4.4,.2)
    box(4.4,.74,2.3,2.9,.045,1.05,"6b4630/wood",.012); [box(4.4+s*1.1,.36,2.3,.1,.72,.7,IRON,.02) for s in(-1,1)]; block(4.4,2.3,3.,2.5)
    for x in(3.6,4.4,5.2):
        for k in(-1,1): stuhl_at(x,2.3+k*.84,k,"26343a"); seat(x,2.3+k*.84,PI if k>0 else 0); box(x,.768,2.3+k*.3,.21,.006,.29,"fffaf0/plain",.001,.1*k); rod((x+.14,.772,2.3+k*.25),(x+.15,.772,2.3+k*.37),.009,GOLD)
    with at(6.44,0,2.3,-PI/2): box(0,1.75,0,1.9,1.1,.05,INK,.012); box(0,1.75,.028,1.82,1.02,.004,"dff0f2/lamp",.001); [box(-.6+q*.3,1.4+.12*q*.5+.05,.032,.18,.2+.14*q,.004,["2f6a78","d9a441","2f6a78","3f8a6a","d9573f"][q]+"/lamp",.001) for q in range(5)]
    # Low lounge by the windows.
    for z in(-.6,2.3):
        for s in(-1,1): X=-4.6+s*.95; box(X,.25,z,.72,.26,.74,"3a5a60/cloth",.06); box(X+s*.32,.52,z,.14,.56,.74,"3a5a60/cloth",.05); [box(X,.44,z+k*.34,.7,.3,.1,"3a5a60/cloth",.04) for k in(-1,1)]; [box(X+a*.28,.06,z+k*.28,.03,.12,.03,GOLD,.004) for a in(-1,1) for k in(-1,1)]; seat(X,z,-PI/2 if s>0 else PI/2,-.08)
        turn(-4.6,0,z,[(0,0),(220,0),(225,10),(30,16),(30,400),(0,400)],GOLD,28); turn(-4.6,.4,z,[(0,0),(360,0),(366,14),(360,28),(0,28)],"efece5/stone",40); cup(-4.7,.43,z+.1,"fffaf0/enamel"); cup(-4.45,.43,z-.1,"fffaf0/enamel"); block(-4.6,z,2.7,.95)
    for x in(-2.4,0,2.4):
        rod((x,2.5,-2.7),(x,3.8,-2.7),.01,GOLD,6); tube([(x,2.28,-2.7),(x,2.5,-2.7)],.03,GOLD,14); ball(x,2.18,-2.7,.13,.13,.13,WARM,20,12); lampe(x,2.1,-2.5,1.1,"fff0d8")
    for z in(-.6,2.3): a=[(-4.6+.6*m.cos(i*m.tau/36),2.75,z+.6*m.sin(i*m.tau/36)) for i in range(37)]; tube(a,.022,GOLD,8); tube([(p[0],p[1]-.02,p[2]) for p in a],.014,WARM,6); [rod((-4.6+.6*m.cos(q*2.094),2.77,z+.6*m.sin(q*2.094)),(-4.6,3.8,z),.008,GOLD,5) for q in range(3)]; lampe(-4.6,2.5,z,1.,"fff0d8")
    box(4.4,2.75,2.3,2.5,.05,.09,GOLD,.008); box(4.4,2.72,2.3,2.4,.01,.07,WARM,.002); [rod((4.4+s,2.77,2.3),(4.4+s,3.8,2.3),.008,GOLD,5) for s in(-1,1)]; lampe(4.4,2.6,2.3,1.1,"fff0d8")
    plant(-5.9,-3.9,1.3); plant(1.4,4.,1.1); staff(-1.3,-3.6); staff(1.,-3.6); way((0,4.1),(0,0),(1.2,-1.55)); plan["lead"]=[1.4,.8,2.6]; spot(4.55,-2.1); spot(2.5,-.1); spot(-4.6,-.6)

def stadtpark():
    """Timber pavilion, open to the meadow on three sides."""
    begin(11,10,2.7); boards("b58a5c",.24)
    T="f3f0e4/wood"; G="4f8a5c/wood"
    side=[(-3.25,.55,2.9,2.0),(0,.55,2.9,2.0),(3.25,.55,2.9,2.0)]; fr=[(-3.3,.55,3.6,2.),(3.3,.55,3.6,2.)]
    for q in("left","right"): wall(q,T,side,G,None); [pane(q,*g,T,3,0) for g in side]
    wall("front",T,fr+[(0,0,1.9,2.4)],G); [pane("front",*g,T,4,0) for g in fr]; entrance(G); wall("back","dfe8cf/plain",(),G,T)
    # Open tent roof: rafters to a lantern in the middle.
    for a,c in(((-5.6,-5.1),(5.6,-5.1)),((5.6,-5.1),(5.6,5.1)),((5.6,5.1),(-5.6,5.1)),((-5.6,5.1),(-5.6,-5.1))):
        vs=[(a[0],2.7,a[1]),(c[0],2.7,c[1]),(c[0]*.14,4.3,c[1]*.14),(a[0]*.14,4.3,a[1]*.14)]; up=[(x,y+.1,z) for x,y,z in vs]; add(vs+up,[(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)],"d9b98a/wood")
        for i in range(7): t=i/6; p=(a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t); tube([(p[0],2.64,p[1]),(p[0]*.14,4.22,p[1]*.14)],.05,"a87848/wood",8)
    for q in(-1,0,1): box(q*.38,4.68,0,.04,.05,1.42,T,.01); box(0,4.68,q*.36,1.5,.05,.04,T,.01)
    [box(s*.78,4.48,0,.07,.5,1.5,T,.01) for s in(-1,1)]; [box(0,4.48,s*.73,1.6,.5,.07,T,.01) for s in(-1,1)]
    for x in(-5.3,5.3): rod((x,2.66,-5),(x,2.66,5),.16,"a87848/wood")
    for z in(-1.8,1.8): rod((-5.5,2.72,z),(5.5,2.72,z),.13,"a87848/wood")
    counter(0,-3.0,4.6,"4f8a5c/wood","e9d9b4/wood",BRASS,.7,.16); case(-3.2,-3.0,1.4,"4f8a5c/wood","e9d9b4/wood"); machine(1.,1.03,-3.05,"f3f0e4/enamel",BRASS); grinder(1.8,1.03,-3.05,"f3f0e4/enamel"); till(-.6,1.03,-2.85)
    with at(3.4,0,-4.45):   # Ice cream chest with scoops
        box(0,.5,0,1.7,.96,.7,"f3b9a8/enamel",.05); box(0,1.0,0,1.76,.05,.76,STEEL,.012); [ (box(-.58+i*.39,1.01,0,.34,.05,.56,"dfe5e0/metal",.008),[ball(-.58+i*.39+.07*q,1.04,-.14+.14*k,.085,.06,.085,["f6ead0","7b4526","e88f9a","a9cfa0"][i]+"/plain",12,7) for q in(-1,1) for k in(0,1,2)]) for i in range(4)]
        [lathe(-.5+i*.34,.3,.36,[(0,0),(.012,0),(.06,.18),(0,.18)],"c98a4a/wood",14) or knob(-.5+i*.34,.52,.37,.07,["f6ead0","e88f9a","7b4526","a9cfa0"][i]+"/plain",12) for i in range(4)]
    block(3.4,-4.45,1.8,.8); stand(3.3,-3.5,PI)
    with at(0,0,-5):
        for j in(0,1): shelf(-.2,1.45+j*.45,.13,4.,"d9b98a/wood"); jars(-1.95+j*.2,1.47+j*.45,.13,13,.28,["f3b9a8/enamel","f3f0e4/enamel","4f8a5c/enamel","f0c75a/enamel"])
        picture(-3.6,1.85,1.2,.9,"fff8ea/plain",lambda w,h:(ball(0,-.1,0,.3,.2,.004,"86b25a/plain",20,8),ball(.2,.2,0,.1,.1,.004,"f0c75a/plain",16,8),box(-.15,.03,.002,.05,.3,.004,"6b4a30/plain",.001),ball(-.15,.2,.003,.16,.14,.004,"5f9440/plain",16,8)),"4f8a5c/wood")
        # Ice cream board over the chest.
        box(3.4,1.98,.03,2.1,1.12,.05,"4f8a5c/wood",.014); box(3.4,1.98,.058,1.94,.96,.01,"27443a/plain",.003)
        for q,(what,price) in enumerate((("EIS","2"),("WAFFEL","4"),("LIMO","3"))): say(what,2.95+.16*(q==1)+.03*(q==2),2.27-q*.3,.066,.17,0,"fff5de/plain",.003); say(price,4.15,2.27-q*.3,.066,.17,0,"f0c75a/plain",.003); [ball(3.45+.1*w+.05*(q==1),2.235-q*.3,.066,.009,.009,.003,"7fa890/plain",8,5) for w in range(5)]
        for q in(-1,1): tube([(3.4+q*.9,2.54,.05),(3.4+q*.9,2.66,.03)],.008,BRASS,6)
    # Picnic tables with benches.
    for x,z in((-3.,-.2),(3.,-.2),(-3.,3.),(3.,3.)):
        for i in range(5): box(x,.74,z-.34+i*.17,1.9,.045,.155,tint("c99a63",i,3,.12)+"/wood",.01)
        for s in(-1,1):
            [box(x,.44,z+s*(.72+k*.15),1.9,.045,.135,tint("c99a63",k+s+1,3,.12)+"/wood",.01) for k in(0,1)]
            tube([(x+s*.7,.72,z-.1),(x+s*.7,.0,z-.72)],.035,"8a5a34/wood",8); tube([(x+s*.7,.72,z+.1),(x+s*.7,.0,z+.72)],.035,"8a5a34/wood",8); box(x+s*.7,.4,z,.05,.07,1.8,"8a5a34/wood",.01)
            [seat(x+q*.45,z+s*.8,PI if s>0 else 0) for q in(-1,1)]
        for i in range(8):
            for k in range(3): box(x-.35+i*.1,.766,z-.1+k*.1,.1,.003,.1,["d9573f","fff5de"][(i+k)%2]+"/cloth",0)
        turn(x+.05,.768,z,[(0,0),(50,0),(56,10),(40,120),(34,120),(46,12),(0,8)],"6fa3b5/enamel",18); [(rod((x+.05,.8,z),(x+.05+.07*m.cos(q*1.26),1.02,z+.07*m.sin(q*1.26)),.006,"5f9440/plain",5),knob(x+.05+.07*m.cos(q*1.26),1.03,z+.07*m.sin(q*1.26),.028,["f0c75a","e87f6a","fff5de"][q%3]+"/plain",8)) for q in range(5)]; cup(x-.6,.765,z+.15); cup(x+.6,.765,z-.15); block(x,z,2.,1.95)
    for x,z in((-3,-.2),(3,-.2),(-3,3),(3,3),(0,1.4)):
        n=13 if x==0 else 1; rod((x,2.35,z),(x,2.7+.0 if x else 4.1,z),.012,K,6); ball(x,2.25,z,.19,.15,.19,"fff0cf/lamp",18,10); [turn(x,2.13+q*.06,z,[((110+70*m.sin(PI*(q+.5)/5)),0),((114+70*m.sin(PI*(q+.5)/5)),5),((110+70*m.sin(PI*(q+.5)/5)),10)],"d9b98a/wood",20) for q in range(5)]; lampe(x,2.15,z,.9)
    lampe(0,2.5,-3.2,1.)
    for x in(-4.9,4.9): plant(x,-2.1,1.); 
    for x,z in((-1.35,4.5),(1.35,4.5)): plant(x,z,.7)
    for x in(-4,-1.3,1.3,4): rod((x,2.1,1.8),(x,2.66,1.8),.01,"d9b98a/cloth",5); turn(x,1.95,1.8,[(0,0),(80,10),(120,90),(125,150),(110,150),(0,120)],"a65332/stone",20); [blade((x+.06*m.sin(q*1.1),2.1,1.8+.06*m.cos(q*1.1)),q*1.1,-.2+.2*(q%3),.34,.05,["4f8a3c","6ba24a"][q%2]) for q in range(12)]
    staff(-.4,-3.9); staff(1.,-3.9); way((0,4.6),(0,-1.5),(-.6,-2.05)); plan["lead"]=[-4.5,-3.7,.5]; spot(0,1.4); spot(3.4,-3.7); spot(-4.9,-2.1)

def wandkerze(x,y,z,turn_):
    """Wrought iron candle bracket, the wall lies behind its local z=0."""
    with at(x,y,z,turn_):
        prism([(-.045,-.16),(0,-.2),(.045,-.16),(.045,.14),(0,.19),(-.045,.14)],0,.014,IRON); [knob(0,q,.016,.012,GOLD,8) for q in(-.13,.11)]
        tube([(0,-.1,.012),(0,-.15,.07),(0,-.12,.14),(0,-.05,.15)],.011,IRON,8); tube([(0,.03,.012),(0,.01,.05),(0,-.04,.055),(0,-.06,.03),(0,-.035,.02)],.007,IRON,7)
        turn(0,-.05,.15,[(0,0),(40,2),(64,16),(66,26),(58,20),(0,10)],IRON,20); rod((0,-.04,.15),(0,.1,.15),.042,"fff5de/plain"); ball(0,.1,.15,.022,.007,.022,"fff5de/plain",12,5)
        for q in range(3): a=q*2.1+.5; tube([(.02*m.cos(a),.1,.15+.02*m.sin(a)),(.023*m.cos(a),.05-.02*q,.15+.023*m.sin(a))],.006,"fff5de/plain",6,.004)
        rod((0,.1,.15),(0,.12,.15),.004,INK,5); ball(0,.145,.15,.012,.03,.012,"ffc86a/lamp",12,8); ball(0,.136,.15,.014,.016,.014,"ff9a3c/lamp",12,7)
def altstadt():
    """Vaulted cellar with a chocolate counter."""
    begin(12,9,3.5); tiles("9a8a74","8a7a66",.75,"stone",lambda i,j:(i*3+j)%4==0)
    B1="9c5f45"
    gap=[(0,0,1.9,2.4)]
    wall("front","8a5440/stone",gap,"5a4636/stone"); entrance("4a2c1c/wood",GOLD,"ffe0a8/lamp")
    for q in("back","left","right"): wall(q,"8a5440/stone",(),"5a4636/stone")
    def bricks(side,l,skip):
        with at(*frame(side)[0]):
            for j in range(21):
                for i in range(int(l/.3)+1):
                    x=-l/2+i*.3+.15*(j%2)
                    if abs(x)>l/2-.1 or skip(x,.1+j*.165): continue
                    tile(x,.1+j*.165,.014,.288,.152,.028,tint(B1,i*11+j*7,6,.36)+"/stone",.008)
    bricks("back",12,lambda x,y:abs(x)<3.3 and 1.2<y<2.7); bricks("left",9,lambda x,y:abs(x-1.5)<1.3 and y<2.3 or abs(x+2)<1.3 and y<2.3); bricks("right",9,lambda x,y:abs(x)<1.5 and y<2.4); bricks("front",12,lambda x,y:abs(x)<1.1 and y<2.55)
    # Three barrel vaults across the room, on two rows of pillars.
    for b in range(3):
        x0=-4+b*4; n=12
        for i in range(n):
            a,e=PI*i/n,PI*(i+1)/n; p=[(x0-2*m.cos(a),2.15+1.3*m.sin(a)),(x0-2*m.cos(e),2.15+1.3*m.sin(e))]
            for k in range(9): z=-4.5+k; add([(p[0][0],p[0][1],z+.004),(p[1][0],p[1][1],z+.004),(p[1][0],p[1][1],z+.996),(p[0][0],p[0][1],z+.996)],[(0,1,2,3)],tint("b0745a",i*5+k*3+b,5,.24)+"/stone"); 
        box(x0,3.75,0,4.1,.2,9.4,"6b4636/stone",0)
        for z in(-2.0,1.9):
            for i in range(n): a,e=PI*i/n,PI*(i+1)/n; prism([(x0-2*m.cos(a),2.15+1.3*m.sin(a)),(x0-1.82*m.cos(a),2.15+1.12*m.sin(a)),(x0-1.82*m.cos(e),2.15+1.12*m.sin(e)),(x0-2*m.cos(e),2.15+1.3*m.sin(e))][::-1],z-.2,z+.2,tint("c9b08a",i,3,.14)+"/stone")
    for x in(-2,2):
        for z in(-2.0,1.9): box(x,1.0,z,.46,2.0,.46,"c9b08a/stone",.03); box(x,.12,z,.6,.24,.6,"b59c78/stone",.03); box(x,2.07,z,.6,.16,.6,"b59c78/stone",.03); block(x,z,.62,.62); [wandkerze(x+s*.23,1.62,z,s*PI/2) for s in(-1,1)]
    # Niches with wine barrels on the left, candles on the right.
    with at(*frame("left")[0]):
        for x in(1.5,-2): box(x,1.1,.02,2.5,2.2,.02,"4a3226/stone",0); [box(x+s*1.28,1.1,.05,.16,2.3,.12,"c9b08a/stone",.02) for s in(-1,1)]; box(x,2.3,.05,2.8,.18,.14,"c9b08a/stone",.02); [ (barrel(x+q*.6,.42 if r==0 else 1.24,.42),) for r in(0,1) for q in((-1,1) if r==0 else (0,))]
    for z in(-1.5,2): block(-5.6,z,1.1,2.6)
    with at(*frame("right")[0]):
        box(0,1.2,.01,2.9,2.3,.02,"4a3226/stone",0); [box(s*1.5,1.2,.05,.16,2.4,.12,"c9b08a/stone",.02) for s in(-1,1)]; box(0,2.42,.05,3.2,.18,.14,"c9b08a/stone",.02)
        for j in range(4): box(0,.45+j*.5,.16,2.8,.04,.3,"6b4630/wood",.008); [bottle(-1.25+i*.18,.47+j*.5,.16,["3f5a34","5a2430","8a6a34"][(i+j)%3]) for i in range(15)]
    block(5.75,0,.6,3.2)
    counter(-.2,-2.95,4.8,"4a2c1c/wood","c9b08a/stone",GOLD,.74,.4); case(3.15,-2.95,1.7,"4a2c1c/wood","c9b08a/stone",GOLD,3,1.36); case(-3.55,-2.95,1.6,"4a2c1c/wood","c9b08a/stone",GOLD,3,1.36); machine(-1.1,1.03,-3.05,"b5793a/metal",GOLD); grinder(-.25,1.03,-3.05,"b5793a/metal"); till(.9,1.03,-2.75)
    for i in range(4): x=1.35+(i%2)*.22; z=-3.12+(i//2)*.2; turn(x,1.03,z,[(0,0),(20,0),(8,10),(8,90+40*(i//2)),(95,100+40*(i//2)),(95,106+40*(i//2)),(0,106+40*(i//2))],GOLD,20); [knob(x+.055*m.cos(q*1.05),1.15+.04*(i//2),z+.055*m.sin(q*1.05),.02,["4a2818","7b4526","efe0c4"][q%3]+"/plain",8) for q in range(6)]
    with at(0,0,-4.5):
        box(0,1.95,.05,6.3,1.4,.06,"4a2c1c/wood",.02); [box(0,1.45+j*.55,.18,6.1,.035,.24,"6b4630/wood",.006) for j in(0,1)]
        for j in(0,1): [ (box(-2.85+i*.38,1.54+j*.55,.18,.26,.14,.17,["7a2f34","c9a24a","2f4f4a","efe0c4"][(i+j)%4]+"/cloth",.008),box(-2.85+i*.38,1.54+j*.55,.18,.265,.145,.03,GOLD,.003),ball(-2.85+i*.38,1.63+j*.55,.18,.04,.02,.03,GOLD,10,5)) for i in range(16)]
    for x,z,t in((-3.9,.1,0),(0,.0,0),(3.9,.0,0),(-3.7,3.,PI/2),(3.7,3.1,PI/2)):
        table4(x,z,"7a2f34",t); turn(x-.05,.776,z+.05,[(0,0),(45,0),(48,6),(12,12),(12,22),(0,22)],GOLD,16); rod((x-.05,.79,z+.05),(x-.05,.94,z+.05),.03,"fff5de/plain"); ball(x-.05,.965,z+.05,.011,.024,.011,"ffb04a/lamp",8,6); lampe(x,1.85,z,.95,"ffc98a")
        if t==0: ring=[(x+.34*m.cos(i*m.tau/24),2.25,z+.34*m.sin(i*m.tau/24)) for i in range(25)]; tube(ring,.02,IRON,8); [rod((x+.34*m.cos(q*1.571),2.25,z+.34*m.sin(q*1.571)),(x,3.3,z),.012,IRON,5) for q in range(4)]; [(rod((x+.34*m.cos(q*1.047),2.26,z+.34*m.sin(q*1.047)),(x+.34*m.cos(q*1.047),2.36,z+.34*m.sin(q*1.047)),.03,"fff5de/plain"),ball(x+.34*m.cos(q*1.047),2.39,z+.34*m.sin(q*1.047),.014,.03,.014,"ffb04a/lamp",8,6)) for q in range(6)]
    lampe(-2.6,2.1,-3.1,1.,"ffcf98"); lampe(1.,2.1,-3.1,1.1,"ffcf98"); staff(-.9,-3.85); staff(1.,-3.85); way((0,4.1),(1.2,2.5),(1.2,-1.),(.9,-1.5)); plan["lead"]=[4.9,-3.6,-.6]; spot(3.15,-2.35); spot(5.2,0); spot(-4.8,-1.5)
def barrel(x,y,z,l=.72):
    with at(x,y,z,0,PI/2):
        q=[(0,-l/2),(.3,-l/2),(.345,-l/4),(.36,0),(.345,l/4),(.3,l/2),(.27,l/2-.03),(0,l/2-.03)]; lathe(0,0,0,q,"8a5a34/wood",22)
        for h,r in((-.26,.345),(-.12,.36),(.12,.36),(.26,.345)): lathe(0,h,0,[(r-.004,-.02),(r+.006,-.02),(r+.006,.02),(r-.004,.02)],IRON,22)
        lathe(0,l/2-.03,-.12,[(.03,0),(.022,.06),(0,.06)],GOLD,12)
def bottle(x,y,z,c): turn(x,y,z,[(0,0),(38,0),(40,6),(40,190),(14,235),(14,300),(0,300)],c+"/enamel",14); turn(x,y+.06,z,[(40.6,0),(41,2),(41,85),(40.6,87)],"efe0c4/plain",14)

# ------------------------------------------------------------ the three neighbours
LEAF=["4f7f45/plain","6b9a4a/plain","3f6a48/plain"]
def bloom(x,y,z,r,c,k=0):
    """Open flower: petals around a centre."""
    for i in range(6): a=i*PI/3+k; ball(x+r*.62*m.cos(a),y,z+r*.62*m.sin(a),r*.52,r*.26,r*.52,c,6,3)
    knob(x,y+r*.15,z,r*.34,"e9b64a/plain",6)
def bunch(x,y,z,h,r,cs,n=9,seed=0):
    """Stems with blossoms out of a pot or vase whose rim is at y."""
    for i in range(n):
        a=i*2.39996+seed; q=r*m.sqrt((i+.4)/n); H=h*(1.05-.35*q/r+.06*((i*5)%3)); p=(x+q*m.cos(a),y+H,z+q*m.sin(a))
        rod((x+q*.25*m.cos(a),y-.02,z+q*.25*m.sin(a)),p,.007,LEAF[i%3],3)
        if i%3==2: lathe(p[0],p[1]-.03,p[2],[(0,0),(.022,.01),(.028,.04),(.015,.05),(0,.035)],cs[i%len(cs)],7)
        else: bloom(p[0],p[1],p[2],.045+.012*(i%2),cs[i%len(cs)],i)
        if i%2: tube([(x,y,z),(x+q*1.1*m.cos(a+.6),y+H*.55,z+q*1.1*m.sin(a+.6)),(x+(q+.07)*m.cos(a+.6),y+H*.6,z+(q+.07)*m.sin(a+.6))],.012,LEAF[(i+1)%3],4,.003)
def bucket(x,y,z,cs,c="8fa3a0/metal",s=1.,seed=0):
    turn(x,y,z,[(0,0),(95*s,0),(135*s,270*s),(142*s,275*s),(128*s,275*s),(120*s,240*s),(0,240*s)],c,22); bunch(x,y+.26*s,z,.36*s,.17*s,cs,11,seed)
RED,YEL,CRE,PNK,ORA,VIO=[c+"/plain" for c in("c9405a","f0c24b","f6ebd6","e58fa6","e8833a","9a6bb5")]

def blumen():
    """Blumen Mira: greenhouse roof, zinc buckets on steps, a binding table."""
    begin(9,8,3.2); tiles("c98f6c","b87f5e",.4,"stone"); w,d=9,8
    wall("back","dfe6d3/plain",(),"5d7a58/wood","cfdcc2/wood"); wall("left","dfe6d3/plain",(),"5d7a58/wood","cfdcc2/wood"); wall("right","dfe6d3/plain",(),"5d7a58/wood","cfdcc2/wood")
    win=[(-2.8,.5,2.6,2.3),(2.8,.5,2.6,2.3)]; wall("front","dfe6d3/plain",win+[(0,0,1.9,2.4)],"5d7a58/wood"); [pane("front",*g,"5d7a58/wood",3,1) for g in win]; entrance("5d7a58/wood")
    # Glass ridge on white rafters, vines climb along them.
    for k in range(9):
        z=-4+k; [rod((s*4.5,3.2,z),(0,4.62,z),.06,"f4f3ea/enamel") for s in(-1,1)]; k%2 or rod((-4.5,3.2,z),(4.5,3.2,z),.045,"f4f3ea/enamel")
    rod((0,4.62,-4),(0,4.62,4),.09,"f4f3ea/enamel")
    for s in(-1,1):
        rod((s*4.47,3.2,-4),(s*4.47,3.2,4),.12,"f4f3ea/enamel")
        # Creeper: a stem wound round the beam, side shoots that hang down, a leaf every few centimetres.
        stem=[(s*(4.47+.075*m.cos(i*.9)),3.2+.075*m.sin(i*.9),-3.95+i*.1) for i in range(80)]; tube(stem,.012,"6a7a42/plain",5)
        for i in range(160):
            x,y,z=stem[i//2]; blade((x-s*.02,y,z+.05*(i%2)),-s*(.9+1.3*((i*7)%10)/10),-.9+.13*((i*3)%11),.15+.02*(i%4),.1,LEAF[(i*5)%3])
        for i in range(15):
            z=-3.75+i*.535; l=.22+.5*((i*7)%6)/6; X=s*4.36; shoot=[(s*4.42,3.22,z),(X,3.12,z+.03),(X-s*.03*m.sin(i),3.1-l*.5,z+.05*m.cos(i)),(X,3.1-l,z+.03*m.sin(i*2))]; tube(shoot,.007,"6a7a42/plain",5,.003)
            for q in range(int(l/.045)):
                t=(q+1)*.045/l; w=2.4*q+i; blade((X-s*.02*m.sin(i)*t,3.12-l*t,z+.04*m.cos(i)*t),w,-.75-.2*(q%2),.13*(1.15-.5*t),.085*(1.15-.5*t),LEAF[(q+i)%3])
            i%2==0 and [bloom(X-s*.05,3.02-l*.6*q,z+.05*(q-.5),.05,[PNK,VIO,CRE][(i//2+q)%3],i+q) for q in(0,1)]
    for z in(-4.,4.): prism([(-4.5,3.2),(4.5,3.2),(0,4.62)],z-.02,z+.02,"dfe6d3/plain")
    # Botanical prints over the stands.
    def print_(k):
        def draw(w,h):
            tube([(0,-h*.38,.002),(.02*(k%2*2-1),-h*.1,.002),(0,h*.16,.002)],.006,"5f7f45/plain",5)
            for q in range(4): blade((0,-h*.3+q*h*.11,.004),PI/2 if q%2 else -PI/2,.7,.13,.07,LEAF[q%3])
            n=[6,9,5,7][k]; [ball(.075*m.cos(q*m.tau/n),h*.2+.075*m.sin(q*m.tau/n),.002,.045,.045,.003,[RED,YEL,VIO,PNK][k],12,7) for q in range(n)]; ball(0,h*.2,.004,.036,.036,.004,[YEL,"7a4a2c/plain",YEL,CRE][k],12,7)
        return draw
    for k,q in enumerate(("left","left","right","right")):
        with at(*frame(q)[0]): picture([-1.1,1.4][k%2],2.1,.66,.9,"f7efdc/plain",print_(k),"b08a5c/wood")
    # Stepped stands with buckets on both sides.
    sets=[[RED,PNK],[YEL,ORA],[CRE,YEL],[VIO,PNK],[ORA,RED],[CRE,PNK]]
    for s in(-1,1):
        for j in range(3):
            X=s*(3.35+j*.4); H=.12+j*.3; box(X,H/2,-.3,.4,H,4.4,"b08a5c/wood",.01)
            for i in range(9): bucket(X,H,-2.25+i*.49,sets[(i+j*2+(s>0))%6],["8fa3a0/metal","5d7a58/enamel","e9e2cf/enamel"][(i+j)%3],.78,i+j)
        block(s*3.85,-.3,1.35,4.6)
    # Binding table with ribbons and paper.
    counter(0,-2.5,3.2,"5d7a58/wood","b08a5c/wood",BRASS,.8); till(1.25,1.03,-2.4)
    for i,c in enumerate(["c9405a","f0c24b","5d8f86","f6ebd6"]):
        with at(-1.35+i*.16,1.1,-2.72,PI/2): lathe_f(0,0,0,.07,.07,c+"/cloth",20); lathe_f(0,0,.01,.02,.1,"b08a5c/wood",12)
    with at(-.2,1.04,-2.45,.5): box(0,.004,0,.5,.008,.36,"d9b98a/plain",.002); tube([(-.3,.05,.1),(.1,.07,0)],.022,LEAF[0],8); [bloom(-.3-.06*i,.07+.03*(i%2),.1+.05*(i-1),.05,[RED,CRE,PNK][i],i) for i in range(3)]
    turn(.65,1.03,-2.62,[(0,0),(60,0),(85,90),(50,190),(66,240),(58,240),(42,190),(0,170)],"5d8f86/enamel",26); bunch(.65,1.26,-2.62,.34,.2,[RED,PNK,CRE,YEL],15,2)
    with at(0,0,-4):
        for j in(0,1):
            shelf(0,1.5+j*.62,.15,5.2,"b08a5c/wood")
            for i in range(9): x=-2.35+i*.59; c=["b85d3f","e9e2cf","5d8f86"][(i+j)%3]; turn(x,1.52+j*.62,.15,[(0,0),(62,0),(86,120),(78,120),(0,100)],c+"/stone",18); [tube([(x,1.62+j*.62,.15),(x+.07*m.cos(q*1.05),1.72+j*.62,.15+.05*m.sin(q*1.05)),(x+.13*m.cos(q*1.05),1.68+j*.62+.03*(q%3),.15+.07*m.sin(q*1.05))],.013,LEAF[(q+i)%3],5,.002) for q in range(6)]; i%2 and bloom(x,1.76+j*.62,.15,.05,[PNK,YEL,VIO][i%3],i)
        box(0,2.95,.03,2.4,.36,.05,"5d7a58/wood",.02); say("BLUMEN MIRA",0,2.95,.062,.22,0,"fff5de/plain",.004)
    # Trees by the door and a big display in the middle.
    plant(-4.,3.3,1.05); plant(4.,3.3,1.05)
    with at(0,0,.7):
        turn(0,0,0,[(0,0),(430,0),(430,30),(60,60),(50,560),(520,600),(530,640),(0,640)],"b08a5c/wood",40)
        for i in range(6): a=i*PI/3; bucket(.34*m.cos(a),.64,.34*m.sin(a),sets[i],"e9e2cf/enamel",.62,i)
        turn(0,.64,0,[(0,0),(90,0),(120,300),(108,300),(0,280)],"5d8f86/enamel",24); bunch(0,.93,0,.46,.24,[PNK,CRE,VIO,RED],18,1)
    block(0,.7,1.15,1.15)
    for x,z in((-1.6,-2.2),(1.6,-2.2),(-2.,1.7),(2.,1.7)): pend(x,2.35,z,"5d7a58/enamel",3.2,.2); lampe(x,2.3,z,1.05,"fff0d2")
    plan["lead"]=[.1,-3.3,0]; way((0,3.6),(1.5,1.7),(1.5,-.6),(.6,-1.6)); spot(-.2,-2.1); spot(0,.7); spot(3.1,-.3)

def buecher():
    """Buchhaus: two storeys of shelves, gallery rail, reading chairs, a lectern."""
    begin(11,9,4.4); boards("8a5a38",.14); ceiling("efe3cb/plain",5,"5b3826/wood")
    O="6b432b/wood"
    win=[(-3.3,.5,2.8,2.5),(3.3,.5,2.8,2.5)]; wall("front","2f4a46/plain",win+[(0,0,1.9,2.4)],O); [pane("front",*g,O,4,2) for g in win]; entrance(O)
    for side in("back","left","right"): wall(side,"2f4a46/plain",(),O)
    def cases(l,seed,cut=None):
        n=int(l/1.1); q=l/n
        for k in range(n+1): box(-l/2+k*q,2.05,.17,.05,4.1,.34,O,.008)
        for j in range(11):
            y=.1+j*.37; box(0,y,.17,l,.03,.33,O,.005)
            if j<10:
                for k in range(n):
                    if cut and cut(k,j): continue
                    g=.3 if (k*3+j*5+seed)%7==0 else 0; book_row(-l/2+k*q+.04,y+.016,.18,q-.08-g,seed*50+j*9+k,0)
                    if g: turn(-l/2+(k+1)*q-.17,y+.016,.18,[(0,0),(50,0),(70,80),(40,160),(48,180),(0,180)],["b85d3f","5d8f86","e9e2cf"][(j+k)%3]+"/enamel",16)
        box(0,4.12,.19,l+.1,.1,.42,O,.02)
    for side,l in(("back",10.9),("left",8.1),("right",8.1)):
        with at(*frame(side)[0]): cases(l,["back","left","right"].index(side)+1)
    block(0,-4.3,11,.5); block(-5.3,0,.5,9); block(5.3,0,.5,9)
    # Narrow gallery along the back with a spiral of steps drawn up by a ladder.
    for z,w0,x in((-3.75,9.9,0),): 
        box(x,2.28,z,w0,.07,.8,O,.01); tube([(-4.9,3.2,z+.38),(4.9,3.2,z+.38)],.025,BRASS,10)
        for i in range(34): rod((-4.9+i*.297,2.3,z+.38),(-4.9+i*.297,3.2,z+.38),.014,IRON,6)
        for i in range(6): X=-4.6+i*1.84; tube([(X,1.75,z-.3),(X,2.05,z+.1),(X,2.24,z+.3)],.022,IRON,8)
    for s in(-1,1): rod((-3.6+s*.22,.02,-2.55),(-3.6+s*.22,2.9,-3.33),.045,BRASS)
    for i in range(9): rod((-3.82,.28+i*.29,-2.62-i*.078),(-3.38,.28+i*.29,-2.62-i*.078),.03,O)
    block(-3.6,-2.8,.6,.7)
    counter(2.2,-2.55,2.8,"2f4a46/wood","6b432b/wood",BRASS,.7); till(3.1,1.03,-2.45); [box(1.3+.01*(i%3),1.05+i*.035,-2.55,.26,.033,.19,["a5482f","d9a441","2f5a63","ece0c8","6b3f54"][i]+"/cloth",.004,.1*i) for i in range(5)]
    turn(2.1,1.03,-2.65,[(0,0),(90,0),(95,14),(16,26),(12,300),(0,300)],BRASS,20); lathe(2.1,1.3,-2.65,[(.15,0),(.12,.1),(.06,.15),(0,.15)],"2c6a50/enamel",26); ball(2.1,1.32,-2.65,.04,.04,.04,WARM,10,6)
    # Tables with new books, two arm chairs, lectern with rows of chairs.
    for x,z in((-1.3,-.9),(1.5,-.3)):
        box(x,.72,z,1.5,.06,.85,O,.014); [box(x+a*.66,.35,z+c*.34,.07,.7,.07,O,.01) for a in(-1,1) for c in(-1,1)]; block(x,z,1.6,.95)
        for i in range(5):
            for j in(0,1):
                n=1+(i*3+j*5)%4
                for q in range(n): box(x-.56+i*.28,.765+q*.03,z-.19+j*.38,.2,.028,.28,["a5482f","d9a441","2f5a63","ece0c8","6b3f54","40573b"][(i*2+j+q//2)%6]+"/cloth",.004,.05*((q*3)%3-1))
    for x,z,a in((-3.9,1.5,.9),(-3.7,3.1,2.2)):
        with at(x,0,z,a):
            box(0,.25,0,.8,.2,.75,"a5482f/cloth",.07); box(0,.4,.05,.6,.14,.6,"b8573b/cloth",.06); box(0,.68,-.33,.78,.75,.18,"a5482f/cloth",.08,0,-.14); [box(s0*.38,.47,0,.16,.38,.7,"a5482f/cloth",.07) for s0 in(-1,1)]; [rod((a0*.32,0,c0*.28),(a0*.32,.16,c0*.28),.045,O) for a0 in(-1,1) for c0 in(-1,1)]
        seat(x,z,a,.0); block(x,z,.85,.85)
    turn(-4.3,0,2.3,[(0,0),(200,0),(210,14),(30,40),(22,480),(240,500),(240,530),(0,530)],O,30); cup(-4.3,.53,2.3)
    with at(3.9,0,1.1,-PI/2):
        box(0,.55,0,.12,1.1,.12,O,.01); box(0,.03,0,.6,.06,.5,O,.014); box(0,1.16,.03,.62,.04,.46,O,.01,0,.35); [box(q*.13,1.2,.04,.25,.02,.3,"fff8ea/plain",.004,0,.35,q*.08) for q in(-1,1)]; tube([(.27,1.2,-.1),(.3,1.5,-.05),(.2,1.55,.1)],.01,BRASS,8)
    block(3.9,1.1,.6,.7)
    for i in range(2):
        for j in range(3): stuhl_at(1.15+i*.85,1.0+j*.8+.35,1,["2f4a46","a5482f"][(i+j)%2]) if 0 else None
    for i in(0,1):
        for j in(0,1): 
            with at(2.3-i*.95,0,2.0+j*.8,PI/2): stuhl(0,1,["2f5a63","a5482f"][(i+j)%2])
            seat(2.3-i*.95,2.0+j*.8,PI/2); block(2.3-i*.95,2.0+j*.8,.5,.5)
    turn(-3.,0,2.2,[(0,0),(1250,0),(1250,8),(0,10)],"7a3b32/cloth",48); turn(-3.,.011,2.2,[(0,0),(1000,0),(0,3)],"d9b98a/cloth",44); turn(-3.,.014,2.2,[(0,0),(900,0),(0,3)],"7a3b32/cloth",44)
    for x,z in((-1.3,-.9),(1.5,-.3),(-3.5,2.3),(3.,2.)): pend(x,2.5,z,"2c6a50/enamel",4.3,.24); lampe(x,2.4,z,1.1,"ffdca6")
    lampe(2.,2.,-2.9,.7,"ffdca6"); plan["lead"]=[2.1,-3.3,0]; way((0,4.1),(-.2,1.),(.1,-1.6),(1.2,-1.8)); spot(3.9,1.1); spot(-1.3,-.9); spot(1.3,-2.1)

def platten():
    """Record shop: crates of vinyl, sleeves on the wall, a listening bench."""
    begin(9,8,3.3); tiles("2b2f36","e2dccd",.5,"stone"); ceiling("23272e/plain")
    win=[(-2.8,.6,2.6,2.1),(2.8,.6,2.6,2.1)]; wall("front","e0a13a/plain",win+[(0,0,1.9,2.4)],INK); [pane("front",*g,INK,2,0) for g in win]; entrance("c8452f/enamel",STEEL)
    for side in("back","left","right"): wall(side,{"back":"2f5a63","left":"e0a13a","right":"c8603a"}[side]+"/plain",(),INK)
    P6=["c8452f","e0a13a","2f5a63","efe6d2","6b3f54","3f7566"]
    def sleeve(x,y,z,k,s=.32):
        a,c,e=P6[k%6],P6[(k*5+2)%6],P6[(k*3+4)%6]; c=P6[(k+3)%6] if c==a else c
        box(x,y,z,s,s,.012,"f4ead6/plain",.002); box(x,y,z+.0055,s-.02,s-.02,.004,a+"/plain",0); q=k%4
        with at(x,y,z+.0085):
            if q==0: lathe_f(0,0,0,s*.32,.004,c+"/plain",26); lathe_f(0,0,.003,s*.16,.004,e+"/plain",22)
            elif q==1: [box(0,-s*.28+i*s*.14,0,s*.72,s*.06,.003,(c if i%2 else e)+"/plain",0) for i in range(5)]
            elif q==2: prism([(-s*.36,-s*.3),(s*.36,-s*.3),(0,s*.34)],0,.003,c+"/plain"); lathe_f(s*.14,s*.2,.003,s*.09,.004,e+"/plain",18)
            else: [box(-s*.27+i*s*.18,-s*.3+(.1+.12*((i*3+k)%5))*s/2,0,s*.1,(.1+.12*((i*3+k)%5))*s,.003,(c if i%2 else e)+"/plain",0) for i in range(4)]
    for side in("left","right"):
        with at(*frame(side)[0]):
            for j in range(4):
                box(0,1.16+j*.42,.05,7,.022,.09,INK,.004)
                for i in range(17): sleeve(-3.28+i*.41,1.335+j*.42,.05,i*5+j*7+(side=="left")*3)
    with at(0,0,-4):
        # A neon record over the counter.
        for r in(.52,.36,.2): tube([(r*m.cos(i*PI/20),2.45+r*m.sin(i*PI/20),.08) for i in range(41)],.014,"ff8a5a/lamp" if r>.5 else "ffe0a0/lamp",6)
        say("VINYL",-1.75,2.45,.07,.5,0,"ffe0a0/lamp",.02); say("KIEZ",1.7,2.45,.07,.5,0,"ffe0a0/lamp",.02)
        for s in(-1,1): box(s*3.4,1.25,.25,1.,2.3,.42,INK,.03); [(lathe_f(s*3.4,y,.47,r,.02,"5a5f66/plain",30),lathe_f(s*3.4,y,.485,r*.4,.02,"b8bdbf/metal",22)) for y,r in((.55,.34),(1.35,.34),(2.05,.16))]; block(s*3.4,-3.75,1.1,.6)
    # Crates in two rows, browsed from both sides.
    for x in(-2.5,.0,2.5):
        box(x,.42,.4,1.05,.76,2.5,"8a5a38/wood",.02); box(x,.04,.4,.95,.08,2.4,INK,.01); block(x,.4,1.15,2.6)
        for i in range(5):
            z=-.6+i*.5; 
            for s in(-1,1): box(x+s*.5,.9,z,.03,.2,.48,"8a5a38/wood",.006)
            box(x,.9,z+.235,1.,.2,.02,"8a5a38/wood",.005)
            for q in range(11):
                for s in(-1,1): box(x+s*.245,.95+.012*((q*7)%3),z-.19+q*.036,.31,.31,.008,P6[(q*5+i*3+(s>0))%6]+"/plain",.001,0,-.14)
            box(x,1.16,z-.215,.2,.07,.006,"fff8ea/plain",.002)
    counter(0,-2.35,3.6,"c8452f/enamel","2b2f36/stone",STEEL,.8,.3); till(1.45,1.03,-2.25)
    for x in(-1.1,-.3):
        box(x,1.08,-2.4,.48,.09,.38,"b8bdbf/metal",.012); turn(x-.05,1.125,-2.4,[(0,0),(155,0),(158,8),(150,12),(0,12)],INK,40); lathe(x-.05,1.1375,-2.4,[(.05,0),(0,.001)],["c8452f","e0a13a"][x>-1]+"/plain",22); tube([(x+.19,1.13,-2.52),(x+.19,1.18,-2.52),(x+.16,1.17,-2.35),(x+.05,1.15,-2.3)],.008,STEEL,8)
    box(-.7,1.09,-2.4,.2,.1,.34,INK,.01); [knob(-.7+q*.05,1.145,-2.5+r*.08,.012,STEEL,8) for q in(-1,0,1) for r in range(3)]
    # Listening bench with headphones.
    with at(-4.05,0,2.55,PI/2):
        box(0,.24,0,1.9,.44,.6,"2f5a63/cloth",.07); box(0,.72,-.24,1.9,.62,.16,"2f5a63/cloth",.07)
        for s in(-1,1): tube([(s*.45+.1*m.cos(PI*i/10),1.28+.13*m.sin(PI*i/10),-.28) for i in range(11)],.012,INK,7); [ball(s*.45+q*.1,1.26,-.28,.03,.05,.045,"c8452f/cloth",12,7) for q in(-1,1)]
    seat(-3.95,2.1,PI/2); seat(-3.95,3.,PI/2); block(-4.05,2.55,.7,2.)
    plant(4.,3.3,1.)
    for x in(-2.5,0,2.5):
        rod((x,3.0,-1.4),(x,3.0,2.4),.04,INK); [rod((x,3.,z),(x,3.3,z),.02,INK) for z in(-1.2,2.2)]; [(lathe(x,2.78,z,[(.07,0),(.07,.16),(.03,.2),(0,.2)],"c8452f/enamel",20),lathe(x,2.782,z,[(.06,0),(0,.003)],LED,18)) for z in(-1,.5,2)]; lampe(x,2.6,.4,1.15,"ffe6c0")
    lampe(0,2.3,-2.9,.9,"ffc9a0"); plan["lead"]=[.3,-3.2,0]; way((0,3.6),(1.25,2.4),(1.25,-1.3),(.6,-1.5)); spot(-.7,-1.95); spot(2.5,.4); spot(-2.5,.4)
def kino():
    """Kino Nova: foyer with popcorn bar, arch with a curtain, hall and screen."""
    begin(11,13,4.6); w,d=11,13; RD,WN,CR="8f2432/cloth","5e1a26/plain","ead9b8/plain"
    # Carpet with fans in the foyer, dark boards in the hall.
    box(0,-.02,-2.6,11,.04,7.8,"3a2420/wood",0); [box(0,.002,-6.3+i*.39,10.9,.004,.012,"2a1815/wood",0) for i in range(20)]
    box(0,-.02,3.9,11,.04,5.2,"6d1f2c/cloth",0)
    for i in range(10):
        for j in range(5):
            X=-4.95+i*1.1; Z=1.75+j*1.02
            for r,c in((.46,"c79a4a"),(.36,"6d1f2c"),(.26,"c79a4a"),(.16,"243f46")): prism_fan(X,Z,r,c+"/cloth",.003+.0012*(.5-r)*10)
    ceiling("2a2030/plain")
    win=[(-3.3,.7,2.8,2.2),(3.3,.7,2.8,2.2)]; wall("front",WN,win+[(0,0,1.9,2.4)],"3a2018/wood",CR); [pane("front",*g,"3a2018/wood",3,0) for g in win]; entrance("3a2018/wood")
    for side in("left","right"): wall(side,WN,(),"3a2018/wood")
    wall("back","201a26/plain",(),"1b1519/wood")
    # Screen: a cup lands on the moon, seen over the roofs of the city.
    with at(0,0,-6.5):
        box(0,2.55,.1,7.3,3.5,.1,"14121a/plain",.02); box(0,2.55,.16,7.,3.2,.02,"1e3a5c/lamp",0)
        box(0,1.55,.172,7.,1.2,.004,"3d5f7d/lamp",0)
        lathe_f(1.55,2.95,.176,.86,.01,"fff0c4/lamp",48); [lathe_f(1.55+x,2.95+y,.188,r,.004,"e8d29a/lamp",20) for x,y,r in((-.4,.25,.15),(.3,-.35,.2),(.35,.4,.1),(-.2,-.4,.09),(-.55,-.15,.07))]
        rng=random.Random(4)
        for i in range(34):
            X,Y=rng.uniform(-3.4,3.4),rng.uniform(2.1,4.1)
            if (X-1.55)**2+(Y-2.95)**2>1.05: lathe_f(X,Y,.176,.014+.01*(i%3),.004,"f4f8ff/lamp",8)
        # The roofs stand a little in front, the cup of the film takes off behind them.
        with at(0,0,.022):
            for i in range(15):
                X=-3.27+i*.467; H=.35+.16*((i*5)%4); box(X,.95+H/2,.184,.45,H,.006,["10202f","162a3b","0c1926"][i%3]+"/plain",0)
                i%3==1 and prism([(X-.22,.95+H),(X+.22,.95+H),(X,1.15+H)],.182,.187,"10202f/plain")
                [box(X-.1+q*.2,1.1+r*.16,.19,.07,.07,.004,"ffd27a/lamp",0) for q in(0,1) for r in(0,1,2) if (i+q*2+r)%3 and r*.16<H-.2]
            rod((-1.35,1.3,.186),(-1.35,2.7,.186),.03,"10202f/plain",8); lathe_f(-1.35,2.38,.184,.13,.008,"10202f/plain",20)
        # Pleated curtains, valance and stage edge.
        for s in(-1,1): curtain(s*3.72 if s>0 else -5.2,.125,13,2.15,.28,.15,4.2,.16,RD,.05)
        for i in range(28): box(-5.06+i*.375,4.2-.06*(i%2),.34,.36,.62,.1,RD,.05)
        tube([(-5.3+i*.2,3.88-.05*m.sin(i*PI/2)**2,.42) for i in range(54)],.02,GOLD,6)
        box(0,.16,.42,10.9,.32,.84,"2f1d1b/wood",.02); [ball(-4.5+i*1.,.34,.8,.05,.03,.05,"ffdca0/lamp",10,5) for i in range(10)]
    block(0,-6.05,11,.95)
    # Rows of folding seats, an aisle in the middle and along both walls.
    for r in range(4):
        Z=-4.25+r*1.12
        for s in(-1,1):
            for k in range(6):
                X=s*(.95+k*.62)
                box(X,.42,Z,.5,.12,.46,RD,.05); box(X,.72,Z+.25,.52,.72,.13,RD,.06,0,.13); box(X,.18,Z+.1,.06,.36,.3,IRON,.01); (r+k)%3 or seat(X,Z-.03,PI,-.02)
            for k in range(7): box(s*(.64+k*.62),.58,Z+.02,.07,.07,.48,"6b3a24/wood",.02); box(s*(.64+k*.62),.3,Z+.1,.05,.5,.34,IRON,.01)
            block(s*2.5,Z+.06,3.9,.72)
    for s in(-1,1):
        # Wall lights with fans of brass and padded panels.
        for k in range(4):
            Z=-4.6+k*1.5; box(s*5.44,1.6,Z,.08,2.2,1.3,"6d1f2c/cloth",.05)
            lathe(s*5.4,2.95,Z,[(0,0),(.05,.02),(.13,.22),(.12,.22),(.04,.05),(0,.05)],GOLD,18); ball(s*5.38,3.06,Z,.06,.08,.06,"ffe2ae/lamp",10,7)
    # Arch between hall and foyer.
    for s in(-1,1):
        box(s*3.75,2.3,1.,3.5,4.6,.24,WN,0); box(s*3.75,.5,1.14,3.5,1.,.04,CR,.01); box(s*3.75,1.03,1.15,3.5,.05,.06,GOLD,.01); block(s*3.75,1.,3.5,.3)
        pole(s*1.92,1.6,1.,.3,3.2,"ead9b8/stone",26); turn(s*1.92,3.15,1.,[(0,0),(160,0),(210,110),(210,150),(0,150)],GOLD,26); turn(s*1.92,0,1.,[(0,0),(210,0),(210,80),(160,130),(0,130)],"ead9b8/stone",26)
        for k in range(5): box(s*(1.66-k*.09),1.65,.9+.03*(k%2),.1,3.1,.12,RD,.05)
        tube([(s*1.78,1.25,.98),(s*1.5,1.18,1.06),(s*1.26,1.3,.96)],.03,GOLD,8)
    box(0,3.95,1.,4.1,1.3,.26,WN,0); say("SAAL 1",0,3.62,1.16,.3,0,"ffdf9c/lamp",.02)
    for i in range(23): ball(-2.2+i*.2,3.34,1.15,.03,.03,.03,"ffe6b0/lamp",8,5)
    # Popcorn bar with a brass machine, cones and a ticket till.
    counter(-3.45,2.75,3.3,"8f2432/enamel","ead9b8/stone",GOLD,.72); till(-2.25,1.03,2.85)
    with at(-4.3,1.03,2.7):
        box(0,.05,0,.72,.1,.52,"b3202f/enamel",.02); box(0,.98,0,.78,.14,.58,"b3202f/enamel",.03); prism([(-.39,1.05),(.39,1.05),(0,1.27)],-.29,.29,"b3202f/enamel"); say("POPCORN",0,.98,.295,.1,0,"fff0c4/lamp",.006)
        for a in(-1,1):
            for c in(-1,1): rod((a*.34,.1,c*.24),(a*.34,.92,c*.24),.03,GOLD)
        rng=random.Random(9); box(0,.22,0,.64,.24,.44,"f6dd8e/plain",.06)
        for i in range(90): ball(rng.uniform(-.3,.3),.34+rng.uniform(0,.05),rng.uniform(-.2,.2),.028,.024,.028,["fff3cf/plain","f8df93/plain"][i%2],6,4)
        turn(.0,.62,0,[(0,0),(90,0),(110,90),(100,90),(0,70)],STEEL,20); rod((0,.7,0),(0,.92,0),.02,STEEL)
    for i in range(6):
        x=-3.5+i%3*.24; z=2.62+i//3*.24; lathe(x,1.03,z,[(.055,0),(.085,.2),(0,.19)],"fff3e0/plain",14); [box(x+.071*m.cos(a*PI/3),1.13,z+.071*m.sin(a*PI/3),.022,.19,.022,"c9303f/plain",0,-a*PI/3) for a in range(6)]; [ball(x+.045*m.cos(q*1.25),1.235+.02*(q%2),z+.045*m.sin(q*1.25),.032,.028,.032,"fbe6a4/plain",6,4) for q in range(6)]
    for i in range(3): bottle(-5.2+.0*i,1.03,2.45+i*.22,["a63a3a","d98a2b","3f7566"][i])
    with at(-3.6,0,1.14): shelf(0,1.75,.1,3.1,"3a2018/wood"); [turn(-1.3+i*.37,1.765,.14,[(0,0),(55,0),(62,150),(48,160),(48,175),(0,178)],["c9303f","e9c46a","2f5a63","efe3c8"][i%4]+"/enamel",18) for i in range(8)]
    # Posters, light boxes and a bench on the other side.
    DR=[lambda a:(lathe_f(0,.15,a,.3,.004,"f2c14e/plain",30),prism([(-.42,-.5),(.42,-.5),(0,.1)],a+.002,a+.006,"243f46/plain")),
        lambda a:([box(-.3+i*.2,-.1,a,.1,.9-.18*(i%2),.004,"ead9b8/plain",0) for i in range(4)],lathe_f(0,.2,a+.004,.16,.004,"c9303f/plain",24)),
        lambda a:(prism([(-.3,.3),(.3,.3),(.2,-.25),(-.2,-.25)],a,a+.004,"fff3e0/plain"),tube([(.28,.2,a),(.44,.16,a),(.4,-.08,a),(.23,-.14,a)],.025,"fff3e0/plain",6),lathe_f(-.3,.5,a,.1,.004,"f2c14e/plain",18))]
    with at(5.5,0,3.75,-PI/2):
        for i in range(3):
            x=-1.55+i*1.55; box(x,1.95,.04,1.16,1.62,.08,GOLD,.02); box(x,1.95,.085,1.04,1.5,.012,["8f2432","2f5a63","3b2a4a"][i]+"/plain",0)
            with at(x,1.95,.092): DR[i](0); box(0,-.66,0,.7,.07,.004,"ead9b8/plain",0)
            [ball(x-.5+q*.2,2.84,.07,.03,.03,.03,"ffe6b0/lamp",8,5) for q in range(6)]
        box(0,.25,.42,2.4,.16,.5,RD,.06); [box(q*1.,.09,.42,.1,.18,.4,IRON,.01) for q in(-1,1)]
    block(5.05,3.75,.75,2.5); seat(5.,3.1,-PI/2,-.1); seat(5.,4.3,-PI/2,-.1)
    # Velvet ropes lead to the arch.
    for s in(-1,1):
        for Z in(1.9,3.1): turn(s*1.35,0,Z,[(0,0),(150,0),(150,18),(20,34),(20,920),(42,940),(42,985),(0,1000)],GOLD,20)
        tube([(s*1.35,.86,1.9),(s*1.35,.66,2.2),(s*1.35,.6,2.5),(s*1.35,.66,2.8),(s*1.35,.86,3.1)],.032,RD,10); block(s*1.35,2.5,.3,1.5)
    plant(-4.9,5.7,1.05); plant(4.9,5.8,1.05)
    for x,z in((-2.6,3.9),(2.6,3.9)): turn(x,3.3,z,[(0,0),(160,40),(330,160),(340,190),(320,190),(0,120)],GOLD,32); turn(x,3.33,z,[(0,0),(140,40),(300,150),(0,130)],"ffe6b8/lamp",28); rod((x,3.45,z),(x,4.6,z),.03,GOLD); lampe(x,3.1,z,1.25,"ffd9a0")
    lampe(-4.6,2.8,-2.4,.55,"ffc890"); lampe(4.6,2.8,-2.4,.55,"ffc890"); lampe(0,2.6,-5.,1.05,"a8c8ee"); lampe(-3.6,2.3,2.,.7,"ffd9a0")
    plan["lead"]=[-3.3,1.9,0]; way((0,6.1),(.2,4.4),(-1.9,4.2),(-2.6,3.6)); spot(-3.,3.2); spot(0,-5.3); spot(4.6,4.9)
def hinweis():
    """Plate behind a short note, one metre wide, filialraum.gd stretches it to the words."""
    box(0,0,-.006,1,.116,.012,"1b2b28/enamel",.004); box(0,.0605,-.006,1,.005,.014,"d9a861/metal",.001); box(0,-.0605,-.006,1,.005,.014,"d9a861/metal",.001)
    for s in(-1,1): box(s*.5,0,-.006,.006,.126,.014,"d9a861/metal",.001)
def hinweisspitze():
    """Small arrow below the plate, points at the spot."""
    prism([(-.034,-.06),(.034,-.06),(0,-.104)],-.011,.001,"d9a861/metal"); prism([(-.022,-.0575),(.022,-.0575),(0,-.0895)],.001,.002,"1b2b28/enamel")
def filmtasse():
    """The hero of the film in Kino Nova, flat, moved by filialraum.gd."""
    F="d1432f/lamp"; prism([(-.28,.22),(.28,.22),(.19,-.25),(-.19,-.25)],0,.005,F); tube([(.27,.15,.003),(.43,.13,.003),(.4,-.06,.003),(.22,-.1,.003)],.006,F,5)
    for a,c in(((.27,.15),(.43,.13)),((.43,.13),(.4,-.06)),((.4,-.06),(.22,-.1))):
        X,Y=(a[0]+c[0])/2,(a[1]+c[1])/2; box(X,Y,.002,m.dist(a,c)+.05,.055,.004,F,0,roll=m.atan2(c[1]-a[1],c[0]-a[0]))
    box(0,.06,.0055,.49,.07,.001,"fff3dc/lamp",0); [lathe_f(e*.08,-.05,.005,.022,.001,"2b2030/plain",12) for e in(-1,1)]; [box(q*.03,-.125+.012*abs(q),.0055,.032,.012,.001,"2b2030/plain",0) for q in(-1,0,1)]
    for q in(-1,0,1): box(q*.1+.015,.3,.002,.016,.1,.003,"d8e6ef/lamp",0,roll=-.4); box(q*.1+.01,.385,.002,.016,.1,.003,"d8e6ef/lamp",0,roll=.4)
def filmflamme():
    prism([(-.13,-.27),(.13,-.27),(0,-.72)],0,.003,"ff9a3c/lamp"); prism([(-.07,-.27),(.07,-.27),(0,-.52)],.003,.005,"ffe38a/lamp")
def prism_fan(x,z,r,c,y):
    """Half disc on the floor, one scale of the carpet."""
    with at(x,y,z,0): lathe(0,0,0,[(r,0),(0,.0008)],c,20)

def tischstrauss():
    """Small vase for the café tables, rim of the table top is the origin."""
    turn(0,0,0,[(0,0),(26,0),(38,30),(20,82),(27,100),(22,100),(15,80),(0,70)],"5d8f86/enamel",22); bunch(0,.095,0,.13,.065,[RED,CRE,YEL,PNK],9,1)

def uhrzeiger(j):
    """Hand of the station clock, j 0 hours and 1 minutes."""
    w,l=[(.019,.22),(.013,.33)][j]; prism([(-w,-.06),(w,-.06),(w*.7,l),(-w*.7,l)],0,.007,INK); j and lathe_f(0,0,.007,.03,.006,"c8452f/enamel",20)

def zug():
    """Two coaches seen from the platform, 20 m, moves behind the windows."""
    for c in(-1,1):
        box(c*5,1.45,0,9.9,2.5,.1,"b33a2e/enamel",.05); box(c*5,2.78,0,9.7,.2,.08,"9aa3a4/metal",.03); box(c*5,1.0,.055,9.9,.16,.01,"f3f0e4/enamel",.002)
        for i in range(7): box(c*5-3.9+i*1.3,1.95,.056,1.0,.75,.012,"ffe9b8/lamp" if i not in(1,5) else "f3f0e4/enamel",.01); i not in(1,5) and i%2==0 and (ball(c*5-3.9+i*1.3,1.85,.064,.13,.17,.004,"3a4a50/plain",12,7),box(c*5-3.9+i*1.3,1.65,.064,.42,.16,.004,"3a4a50/plain",.02))
        box(c*5,.12,0,9.6,.2,.08,INK,.01)
rooms={"Uhrzeiger0":lambda:uhrzeiger(0),"Uhrzeiger1":lambda:uhrzeiger(1),"Zug":zug,"Raum0":westend,"Raum1":bahnhof,"Raum2":universitaet,"Raum3":buero,"Raum4":stadtpark,"Raum5":altstadt,"Raum6":blumen,"Raum7":buecher,"Raum8":platten,"Raum9":kino,"Hinweis":hinweis,"Hinweisspitze":hinweisspitze,"Filmtasse":filmtasse,"Filmflamme":filmflamme,"Tischstrauss":tischstrauss}
if __name__=="__main__":
    for n in sys.argv[1:] or list(rooms):
        plan.clear(); R.seed(sum(map(ord,n))); rooms[n](); save(n)
        if plan: json.dump(plan,open(os.path.join(out,n+".json"),"w"))
