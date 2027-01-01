"""Street kit: paving, markings, lamps, signals, trees, house storeys, roofs,
shop fronts, awnings, doors, lettering and small parts. Metres, front to +z.
Run: KIEZ_OUT=/tmp/barista python strasse.py [Name ...], then bausatz_import.gd."""
import sys, os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from bausatz import *
IRON,BRASS,STONE,CREAM,WOOD="222a2b/enamel","cb9857/metal","dfceb0/stone","f0e6d2/enamel","8a5a37/wood"
SOIL="31271a/stone"
R=random.Random(4)

def plate(x,y,z,w,h,d,c,r=.012): box(x,y,z,w,h,d,c,r)
def shade(hexa,f): return "".join("%02x"%max(0,min(255,round(int(hexa[i:i+2],16)*f))) for i in(0,2,4))

# ---------------------------------------------------------------- ground
def fahrbahn():
    for x0,z0,w,d in((-80,-41,86,110),(8.2,-41,71.8,110),(6,-41,2.2,19),(6,-6.55,2.2,75.55),(80,-14,28,56),(-108,-14,28,56)):
        box(x0+w/2,-.165,z0+d/2,w,.2,d,"484847/asphalt",0)
    # Mended trenches, sealed cracks and cast iron covers.
    for x,z,w,d in((-37,12.1,3.4,1.1),(-19.5,15.6,1.2,2.6),(3.4,16.1,4.6,.8),(38,12.3,2.2,1.5),(23.1,-9,1.4,3.8),(51,15.8,5,.9),(-54,12.4,2.4,1.3)):
        box(x,-.0665,z,w,.007,d,"3b3b3b/asphalt",.002)
        for s in(-1,1): box(x,-.064,z+s*d/2,w,.004,.035,"262626/asphalt",0); box(x+s*w/2,-.064,z,.035,.004,d,"262626/asphalt",0)
    for k in range(16):
        x,z=R.uniform(-60,60),R.uniform(10.8,17.2); a=R.uniform(0,6.28); pts=[]
        for i in range(7): pts.append((x,-.0665,z)); a+=R.uniform(-.6,.6); x+=.38*m.cos(a); z+=.2*m.sin(a)
        tube(pts,.012,"2b2b2b/asphalt",4)
    for x,z in((-42,13.2),(-25.5,14.8),(-3.2,12.9),(9.5,15.1),(24.6,2.5),(24.4,14.2),(44,13.1),(24.5,-12.5)):
        lathe(x,-.07,z,[(.36,0),(.36,.012),(.31,.014),(.31,.008),(0,.008)],"3a4042/metal",28)
        for i in range(-3,4):
            for j in range(-3,4):
                if i*i+j*j<11: box(x+i*.078,-.059,z+j*.078,.05,.008,.05,"4a5153/metal",.002)

def gehweg(k):
    for j in range(4):
        z=j-1.5
        if (j+k)%2: parts=[(0,1)]
        else: parts=[(-.25,.5),(.25,.5)]
        for x,w in parts: box(x,-.055,z,w-.013,.1,.987,shade("b5afa4",R.uniform(.93,1.05))+"/stone",.009)
    if k<2:
        for s in(-1,1): box(s*.25,-.02,2,.49,.11,.21,shade("d0c9b8",R.uniform(.94,1.03))+"/stone",.016)
def pflaster(k):
    box(0,-.0405,0,2,.05,2,"857866/stone",0)
    tone=["c3b39c","a99c88"][k]
    n=13
    for j in range(n):
        d=2/n; z=-1+(j+.5)*d; x=-1+(0 if j%2 else -.07)
        while x<1:
            w=R.uniform(.125,.185); a,e=max(x,-1),min(x+w,1)
            if e-a>.045:
                c=shade(tone,R.uniform(.84,1.1)); lift=R.uniform(-.004,.003); r=.014
                X,Z,y=(e-a)/2-.004,d/2-.004,-.004+lift; cx=(a+e)/2
                vs=[(cx-X,-.03,z-Z),(cx+X,-.03,z-Z),(cx+X,-.03,z+Z),(cx-X,-.03,z+Z),(cx-X+r,y,z-Z+r),(cx+X-r,y,z-Z+r),(cx+X-r,y,z+Z-r),(cx-X+r,y,z+Z-r)]
                add(vs,[(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)],c+"/stone")
            x+=w
def vorplatz(): box(0,-.036,0,.993,.067,.893,"ada99c/stone",.01)
def stripe(w,d,c="e6dcc4",tag="/stone"):
    """Road paint with worn, slightly ragged edges."""
    n=max(4,int(w/.12)); up=[];low=[]
    for i in range(n+1): x=-w/2+w*i/n; up.append((x,d/2-R.uniform(0,.05)*min(1,d))); low.append((x,-d/2+R.uniform(0,.05)*min(1,d)))
    vs=[(x,-.0535,z) for x,z in low]+[(x,-.0535,z) for x,z in up]; k=n+1
    fs=[(i,k+i,k+i+1,i+1) for i in range(n) if not(d>.2 and R.random()<.03)]
    add(vs,fs,c+tag)
def gully():
    box(0,-.05,0,.44,.02,.3,"33393a/stone",.004)
    for i in range(7): box(-.15+i*.05,-.041,0,.028,.014,.24,"4c5456/stone",.003)
    box(0,-.0405,0,.4,.008,.03,"4c5456/stone",0)
def baumscheibe():
    box(0,.006,0,1.0,.03,1.0,SOIL,.004)
    for s in(-1,1):
        box(s*.52,.022,0,.05,.05,1.09,"3c4446/stone",.006); box(0,.022,s*.52,1.09,.05,.05,"3c4446/stone",.006)
    for i in range(24):
        a=m.tau*i/24; q=.49/max(abs(m.cos(a)),abs(m.sin(a)))
        tube([(.2*m.cos(a),.036,.2*m.sin(a)),(q*m.cos(a),.036,q*m.sin(a))],.0125,"3c4446/stone",4)
    for r in(.2,.34,.46): tube([(r*m.cos(m.tau*i/24),.037,r*m.sin(m.tau*i/24)) for i in range(25)],.012,"3c4446/stone",4,caps=False)

# ---------------------------------------------------------------- furniture
def laterne():
    lathe(0,0,0,[(.25,0),(.25,.08),(.21,.12),(.2,.18),(.145,.24),(.12,.34),(.125,.62),(.15,.7),(.15,.76),(.1,.82),(.062,.92),(.055,2.2),(.066,2.24),(.066,2.29),(.05,2.33),(.042,4.1),(.07,4.14),(.07,4.2),(.03,4.26),(0,4.26)],IRON,20)
    for i in range(8): a=m.tau*i/8; tube([(.125*m.sin(a),.34,.125*m.cos(a)),(.128*m.sin(a),.62,.128*m.cos(a))],.014,IRON,5)
    lathe(0,.78,0,[(.152,0),(.158,.012),(.152,.024)],BRASS,20)
    for s in(-1,1):
        # Curved arms carry two hexagonal lanterns.
        tube([(0,3.95,s*.05),(0,4.1,s*.2),(0,4.38,s*.27),(0,4.62,s*.36),(0,4.66,s*.42)],.021,IRON,7)
        tube([(0,3.8,s*.05),(0,3.86,s*.16),(0,3.98,s*.18),(0,4.05,s*.12)],.012,IRON,6)
        with at(0,4.2,s*.42):
            lathe(0,0,0,[(0,.0),(.075,.01),(.08,.04)],IRON,6)
            lathe(0,.04,0,[(.072,0),(.115,.3)],"ffe3a6/lamp",6)
            for i in range(6): a=m.tau*i/6; tube([(.076*m.sin(a),.04,.076*m.cos(a)),(.12*m.sin(a),.345,.12*m.cos(a))],.008,IRON,4)
            lathe(0,.34,0,[(.135,0),(.14,.02),(.075,.09),(.05,.1),(.045,.13),(.012,.16),(.012,.19),(0,.2)],IRON,6)
    lathe(0,4.26,0,[(.03,0),(.045,.05),(.02,.1),(0,.16)],BRASS,12)
def ampel():
    lathe(0,0,0,[(.15,0),(.15,.05),(.12,.09),(.12,.95),(.09,1.0),(.056,1.04),(.056,4.6),(.07,4.62),(0,4.68)],"3e4749/enamel",18)
    box(0,.62,.12,.12,.3,.02,"2c3436/enamel",.004)
    with at(0,3.8,0):
        box(0,0,.02,.38,1.16,.24,"1f2628/enamel",.04); box(0,0,-.115,.52,1.3,.02,"1f2628/enamel",.03)
        for j,(c,k) in enumerate((("8e2a22","enamel"),("8d6a22","enamel"),("55f0a0","lamp"))):
            y=.34-j*.34
            with at(0,y,.14,0,m.pi/2): lathe(0,0,0,[(.128,0),(.128,.012),(0,.03)],c+"/"+k,20)
            # Visor above each lens.
            vs=[];n=12
            for i in range(n+1):
                a=m.pi*(i/n)*1.25-.125*m.pi
                for q,z in((.142,.13),(.142,.3-.09*abs(m.cos(a)))): vs.append((q*m.cos(a),y+q*m.sin(a),z))
            add(vs,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(n)],"1f2628/enamel")
        for s in(-1,1): tube([(0,s*.42,-.12),(0,s*.42,0)],.02,"3e4749/enamel",6)
    # Push button and street name plate.
    box(0,1.12,.075,.1,.17,.06,"e0b13a/enamel",.015); lathe(0,1.09,.105,[(.02,0),(.02,.02),(0,.02)],"c0392b/enamel",10)
    # Flag mounting beside the post, so that the name reads from both sides.
    for y in(2.64,2.82): lathe(0,y-.02,0,[(.056,0),(.068,.006),(.068,.034),(.056,.04)],"3e4749/enamel",14)
    X=.845; box(X,2.73,0,1.5,.33,.034,"1f4a6b/enamel",.012)
    for s in(-1,1):
        box(X,2.73,s*.0175,1.44,.27,.004,"f0e6d2/enamel",0); box(X,2.73,s*.0195,1.41,.24,.004,"1f4a6b/enamel",0)
        with at(X,2.725,s*.022,0 if s>0 else m.pi): text("Lindenmarkt",0,0,0,.17,"fff4dc/enamel",.006)
def muelleimer():
    lathe(0,0,0,[(.2,0),(.22,.03),(.225,.08),(.24,.84),(0,.84)],"26352f/enamel",20)
    for i in range(18):
        a=m.tau*i/18
        with at(0,0,0,a): box(0,.46,.262,.07,.76,.02,WOOD,.006)
    for y in(.14,.78): lathe(0,y,0,[(.274,0),(.28,.008),(.28,.03),(.274,.038)],"3c4446/metal",24)
    lathe(0,.84,0,[(.27,0),(.3,.02),(.3,.05),(.27,.07),(.18,.08),(.17,.03)],IRON,24); lathe(0,.86,0,[(.172,0),(0,0)],"0d0f10/stone",20)
    for i in range(3): a=m.tau*i/3; tube([(.26*m.sin(a),.9,.26*m.cos(a)),(.24*m.sin(a),1.06,.24*m.cos(a))],.012,IRON,5)
    lathe(0,1.06,0,[(.29,0),(.3,.015),(.2,.07),(.04,.1),(0,.1)],"26352f/enamel",24)
    with at(0,.5,.285): box(0,0,0,.14,.2,.008,CREAM,.004); text("KIEZ",0,0,.006,.05,"26352f/enamel",.004)
def plakat():
    for s in(-1,1): tube([(s*.56,0,0),(s*.56,2.42,0)],.035,IRON,10); lathe(s*.56,2.42,0,[(.05,0),(.05,.03),(.03,.05),(0,.09)],BRASS,10); lathe(s*.56,0,0,[(.1,0),(.1,.02),(.045,.06)],IRON,12)
    box(0,1.36,0,1.17,1.89,.12,IRON,.02); box(0,2.36,0,1.24,.1,.2,IRON,.02)
    for s in(-1,1):
        with at(0,0,0,0 if s>0 else m.pi):
            box(0,1.36,.063,1.06,1.77,.01,"8f3325/enamel",.003)
            # Printed poster: sun rays, film reel and title.
            for i in range(14):
                a=m.pi*(i+.5)/14; q=.09
                add([(0,1.18,.0695),(.6*m.cos(a-q),min(2.2,1.18+1.0*m.sin(a-q)),.0695),(.6*m.cos(a+q),min(2.2,1.18+1.0*m.sin(a+q)),.0695)],[(0,1,2)],"c4643a/enamel")
            with at(0,1.5,.07,0,m.pi/2):
                lathe(0,0,0,[(.27,0),(.27,.008),(0,.008)],"f0d9a8/enamel",28); lathe(0,.006,0,[(.055,0),(.055,.008),(0,.008)],"8f3325/enamel",16)
                for i in range(5): a=m.tau*i/5; lathe(.155*m.sin(a),.006,.155*m.cos(a),[(.062,0),(.062,.006),(0,.006)],"27343a/enamel",14)
            box(0,.86,.07,1.0,.5,.006,"27343a/enamel",.002)
            text("NOVA FILMFEST",0,.98,.075,.117,"ffe9c4/enamel",.005); text("JEDEN ABEND · 20 UHR",0,.82,.075,.068,"f0b95c/enamel",.005); text("KINO NOVA",0,.7,.075,.06,"ffe9c4/enamel",.005)
def mast():
    lathe(0,0,0,[(.17,0),(.17,.05),(.12,.09),(.1,.5),(.06,.56),(.05,4.5),(.075,4.53),(.075,4.6),(0,4.66)],IRON,16)
def lichterkette():
    n=32; last=None
    pts=[(-11+22*i/n,-4*(i/n)*(1-i/n)*1.15,0) for i in range(n+1)]
    tube(pts,.012,"253047/enamel",5)
    for i,p in enumerate(pts[1:-1]):
        lathe(p[0],p[1]-.07,0,[(.02,0),(.024,.05),(.018,.07)],IRON,8); ball(p[0],p[1]-.125,0,.048,.066,.048,["ffd68a","ff9866","fff29f","ffe8ae"][i%4]+"/lamp",9,6)
def fahrrad():
    back,front,pedal,seat,stem=[(-.54,.35),(.54,.35),(-.085,.31),(-.22,.86),(.37,.86)]
    for hx,hy in(back,front):
        tube([(hx+.318*m.cos(m.tau*i/28),hy+.318*m.sin(m.tau*i/28),0) for i in range(29)],.021,"1c2022/cloth",7,caps=False)
        tube([(hx+.294*m.cos(m.tau*i/28),hy+.294*m.sin(m.tau*i/28),0) for i in range(29)],.011,"aab8b8/metal",5,caps=False)
        for i in range(16): a=m.tau*i/16; tube([(hx,hy,.018*(-1)**i),(hx+.29*m.cos(a),hy+.29*m.sin(a),0)],.0022,"aab8b8/metal",3,caps=False)
        tube([(hx,hy,-.06),(hx,hy,.06)],.022,"aab8b8/metal",10)
        tube([(hx+.36*m.cos(a),hy+.36*m.sin(a),0) for a in[m.pi*(.1+.85*i/12) for i in range(13)]],.012,"T/enamel",5)
    P=lambda q,z=0:(q[0],q[1],z)
    for a,c in((pedal,seat),(pedal,stem),((-.2,.8),(.36,.82))): tube([P(a),P(c)],.019,"T/enamel",9)
    for s in(-1,1):
        tube([P(back,s*.045),P(pedal,s*.03)],.011,"T/enamel",7); tube([P(back,s*.045),P((-.2,.78),s*.015)],.009,"T/enamel",7); tube([P(front,s*.045),(.47,.62,s*.04),(.405,.72,0)],.012,"T/enamel",7)
    tube([P(seat),(-.232,.95,0)],.013,"aab8b8/metal",8); tube([P(stem),(.35,1.03,0)],.014,"aab8b8/metal",8)
    ball(-.25,.965,0,.13,.034,.075,"643e2a/cloth",12,6); ball(-.13,.968,0,.1,.022,.03,"643e2a/cloth",10,5)
    tube([(.24,1.03,-.27),(.33,1.05,-.17),(.36,1.03,0),(.33,1.05,.17),(.24,1.03,.27)],.011,"aab8b8/metal",7)
    for s in(-1,1): tube([(.2,1.025,s*.275),(.27,1.037,s*.25)],.017,"623f2b/cloth",8)
    lathe_z(-.085,.31,.03,.075,.012,"aab8b8/metal")
    for s in(-1,1): tube([(-.085,.31,s*.05),(-.085+s*.11,.31-s*.12,s*.075)],.01,"aab8b8/metal",6); box(-.085+s*.11,.31-s*.12,s*.115,.085,.022,.07,IRON,.005)
    tube([(-.54,.392,.035),(-.085,.385,.035)],.004,IRON,4); tube([(-.54,.31,.035),(-.085,.236,.035)],.004,IRON,4)
    ball(.44,.86,0,.04,.045,.045,"ffe6b8/lamp",10,6)
    # Willow basket on the handlebar.
    with at(.52,.86,0):
        for i in range(6): y=.03+i*.03; e=.115+i*.006; tube([(e*m.cos(m.tau*j/16),y,1.25*e*m.sin(m.tau*j/16)) for j in range(17)],.011,["b98a52","a87843"][i%2]+"/cloth",5,caps=False)
        box(0,.02,0,.18,.015,.24,"a87843/cloth",.004)
def lathe_z(x,y,z,r,d,c):
    with at(x,y,z,0,m.pi/2): lathe(0,0,0,[(0,0),(r,0),(r,d),(0,d)],c,20)
def leafs(x,y,z,n,spread,size,tone,rise=1.):
    for i in range(n):
        a=i*2.4+R.uniform(-.2,.2); q=spread*R.uniform(.35,1); h=size*R.uniform(1.6,3.2)*rise
        tip=(x+q*m.cos(a),y+h,z+q*m.sin(a)); tube([(x,y,z),((x+tip[0])/2,y+h*.7,(z+tip[2])/2),tip],.004,"486a34/enamel",3,caps=False)
        blade(tip,a,R.uniform(.2,.9),size*2.,size*.8,tone[i%len(tone)]+"/enamel")
def blade(p,yaw,droop,l,w,c,lying=False):
    """Folded leaf with six edge points, starts at p."""
    d=Vector((m.cos(yaw)*m.cos(droop),-m.sin(droop),m.sin(yaw)*m.cos(droop))); s=Vector((-m.sin(yaw),0,m.cos(yaw))); up=s.cross(d)*(-1 if s.cross(d).y<0 else 1); P=Vector(p)
    pt=lambda t,u:tuple(P+d*l*t+s*w*u+up*abs(u)*w*.5-Vector((0,1,0))*t*t*l*.12)
    add([pt(0,0),pt(.3,.42),pt(.68,.36),pt(1,0),pt(.68,-.36),pt(.3,-.42)],[(3,2,1,0),(5,4,3,0)] if lying else [(0,1,2,3),(0,3,4,5)],c)
def pot(r,h,c="a65332/stone"): lathe(0,0,0,[(0,0),(r*.68,0),(r*.9,h*.8),(r*1.06,h*.8),(r*1.08,h),(r*.94,h),(r*.9,h*.9),(0,h*.9)],c,20); lathe(0,h*.89,0,[(r*.92,0),(0,.012)],SOIL,14)
def topfpflanze():
    pot(.21,.42)
    leafs(0,.4,0,26,.34,.15,["29472a","45733a","638043"],1.25)
def pflanzkasten():
    box(0,.29,0,2.52,.58,1.33,"8f7661/wood",.02); 
    for i in range(6): box(0,.07+i*.09,.672,2.46,.078,.014,"9d8068/wood",.004); box(0,.07+i*.09,-.672,2.46,.078,.014,"9d8068/wood",.004)
    for s in(-1,1): box(0,.6,s*.64,2.64,.06,.13,STONE,.012); box(s*1.255,.6,0,.13,.06,1.4,STONE,.012); box(s*1.24,.29,.68,.09,.58,.03,IRON,.004); box(s*1.24,.29,-.68,.09,.58,.03,IRON,.004)
    box(0,.56,0,2.4,.05,1.2,SOIL,0)
    for i in range(9):
        for j in range(3):
            x,z=-1.08+i*.27+R.uniform(-.05,.05),-.4+j*.4
            leafs(x,.58,z,7,.16,.09,["3f6b35","6b8f42","2f5230"],1.1)
            if (i+j)%2:
                h=R.uniform(.28,.5); tube([(x,.58,z),(x+.02,.58+h,z)],.005,"486a34/enamel",4); flower(x+.02,.58+h,z,["d9576a","f0c24b","f6ebd6","b86bb0"][(i*2+j)%4])
def flower(x,y,z,c,r=.05):
    for k in range(7): blade((x,y,z),k*m.tau/7,-.35,r*1.3,r*.8,c+"/enamel")
    ball(x,y+.008,z,r*.35,r*.28,r*.35,"e8a53a/enamel",7,4)
def abholregal(title,milk):
    G="12483e/enamel"
    box(0,1,0,2.4,2,.6,G,.015); box(0,2.02,.03,2.5,.08,.76,IRON,.012); box(0,.05,0,2.44,.1,.68,IRON,.008)
    with at(0,0,0):
        for y in(.36,.84): box(0,y,.42,2.4,.04,.3,WOOD,.008); box(0,y+.03,.565,2.4,.05,.012,BRASS,.002)
        for s in(-1,1): box(s*1.18,.72,.42,.04,1.35,.3,G,.008)
        box(0,1.12,.35,2.3,.03,.12,"ffe9bd/lamp",.004)
        box(0,1.51,.36,2.24,.66,.1,"1b2a29/enamel",.02); box(0,1.51,.413,2.14,.56,.008,G,.003); text(title,0,1.52,.42,.2,"ffedc5/enamel",.012)
        for col in range(9):
            for y in(.38,.86):
                x=(col-4)*.25
                if milk:
                    lathe(x,y,.43,[(0,0),(.062,0),(.066,.01),(.066,.15),(.035,.2),(.035,.225),(.04,.227),(.04,.24),(0,.24)],"fbf5e6/enamel",14); lathe(x,y+.05,.43,[(.0675,0),(.0675,.07)],"3d6f94/enamel",14); lathe(x,y+.225,.43,[(.042,0),(.042,.02),(0,.022)],"3d6f94/enamel",12)
                else:
                    lathe(x,y,.43,[(0,0),(.082,0),(.086,.008),(.082,.016),(.082,.21),(.086,.218),(.086,.232),(.07,.24),(0,.24)],"81372b/enamel",16); lathe(x,y+.07,.43,[(.0835,0),(.0835,.08)],"f0d7ab/enamel",16); ball(x,y+.11,.513,.016,.024,.006,"472c22/enamel",8,5)
def sonnenschirm():
    lathe(0,0,0,[(0,0),(.3,0),(.3,.05),(.08,.09),(.035,.14),(.027,.3),(.027,2.98),(.05,3.0),(.03,3.06),(0,3.1)],IRON,18)
    n=8
    for i in range(n):
        a,c=m.tau*i/n,m.tau*(i+1)/n; mid=(a+c)/2; tone=["ad5836","f0e2c6"][i%2]+"/cloth"
        P=lambda r,h,t:(r*m.sin(t),h,r*m.cos(t))
        rows=[(.05,3.02),(.5,2.88),(.95,2.70),(1.31,2.55)]
        vs=[];fs=[]
        for r,h in rows: vs+=[P(r,h,a),P(r*.965,h-.03*r,mid),P(r,h,c)]
        for j in range(3):
            for k in(0,1): fs.append((j*3+k,(j+1)*3+k,(j+1)*3+k+1,j*3+k+1))
        k=len(vs); vs+=[P(1.31,2.40,a),P(1.27,2.36,mid),P(1.31,2.40,c)]; fs+=[(9,k,k+1,10),(10,k+1,k+2,11)]
        add(vs,fs,tone)
        tube([P(.05,2.98,a),P(1.3,2.53,a)],.009,WOOD,5); tube([P(.05,2.45,a),P(.75,2.75,a)],.008,WOOD,5)
        for t in(a,mid): p=P(1.24,2.46,t); tube([p,(p[0],p[1]-.05,p[2])],.004,IRON,4); ball(p[0],p[1]-.08,p[2],.024,.034,.024,"ffd595/lamp",8,5)
def girlande(w):
    n=int(w*9)
    pts=[]
    for i in range(n+1):
        t=i/n; pts.append((w*(t-.5),-.39*abs(m.sin(t*m.tau)),0))
    tube(pts,.035,"1d4a32/leaf",6)
    for i in range(n*5):
        t=(i+.5)/(n*5); x=w*(t-.5); y=-.39*abs(m.sin(t*m.tau)); a=i*2.4
        for k in range(3):
            q=a+k*2.1; e=(x+R.uniform(-.09,.09),y+.105*m.sin(q),.105*m.cos(q)); tube([(x,y,0),e],.011,["184638","2c593a","3a6b45"][(i+k)%3]+"/cloth",3,end=.003,caps=False)
    for i in range(n):
        t=(i+.5)/n; x=w*(t-.5); y=-.39*abs(m.sin(t*m.tau))
        ball(x,y-.07,.1,.02,.026,.02,"ffdd93/lamp",7,5)
        if i%4==0: lathe(x,y-.13,.03,[(.012,0),(.012,.03)],BRASS,8); ball(x,y-.18,.03,.058,.058,.058,["b23a45","dbab63"][i//4%2]+"/"+["enamel","metal"][i//4%2],14,9)

# ---------------------------------------------------------------- trees
def stamm(axis,high,k):
    """Trunk of a lime: long furrows in the bark and a foot that spreads into its roots."""
    n,rows=32,30; vs=[]; deep=[]
    top=high*.62
    for j in range(rows+1):
        y=-.06+(top+.06)*(j/rows)**1.25; o=axis(y); r=.135-.075*(y/high)
        for i in range(n):
            a=m.tau*i/n
            # Two sets of ridges drift against each other, so furrows open and close.
            rib=m.sin(a*8+1.3*m.sin(y*2.1+k)+.8*m.sin(y*5.3))*.6+m.sin(a*13-1.1*m.sin(y*3.4+2*k)+y*1.7)*.4
            foot=max(0,1-(y+.06)/.55)**2.4*(.85+.65*max(0,m.sin(a*5+k*1.3+.5)))
            q=r*(1+.075*rib)+.12*foot; deep.append(rib); vs.append((o.x+q*m.cos(a),y,o.z+q*m.sin(a)))
    tones=["453427","5b4737","6d5845"]; sides=[[],[],[]]
    for j in range(rows):
        for i in range(n):
            f=(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i); w=sum(deep[q] for q in f)/4
            sides[0 if w<-.32 else (1 if w<.3 else 2)].append(f[::-1])
    for tone,fs in zip(tones,sides): add(vs,fs,tone+"/asphalt")
    return top
def baum(k,far=False):
    """Street lime: bare trunk, loose oval crown in clumps. Every leaf hangs on a twig."""
    R.seed(20+k); bark="5b4737/asphalt"
    lean=[(.05,.03),(-.06,.05),(.03,-.07)][k]; high=[4.5,4.2,4.75][k]
    axis=lambda y: Vector((lean[0]*y/2.3+.05*m.sin(y*1.7+k),y,lean[1]*y/2.3+.05*m.cos(y*1.4+k)))
    if far: tube([axis(y) for y in(-.05,.4,1.1,1.9,2.7,3.5,high)],.13,bark,8 if far>1 else 12,end=.02)
    else:
        top=stamm(axis,high,k); tube([axis(top-.05+(high-top+.05)*t/4) for t in range(5)],.135-.075*top/high,bark,12,end=.02)
    for i in range(6 if far==1 else 0): a=m.tau*i/6+.3; tube([(.05*m.cos(a),.3,.05*m.sin(a)),(.15*m.cos(a),.05,.15*m.sin(a)),(.24*m.cos(a),-.03,.24*m.sin(a))],.05,bark,6,end=.02)
    twigs=[]
    n=19
    for i in range(n):
        u=i/(n-1); y=lerp1(1.85,high-.25,u**.9); s=axis(y); a=i*2.4+k
        l=(1.62*(1-u)**.55*min(1,.62+u*2.2)+.42)*R.uniform(.86,1.12)
        rise=.35+.75*u; d=Vector((m.cos(a),rise,m.sin(a))).normalized()
        mid=s+d*l*.55+Vector((0,-.07,0)); e=s+d*l; tube([s,mid,e],.05*(1-u*.55),bark,4 if far>1 else 7,end=.013)
        for j in range(6):
            q=s.lerp(mid,.35+.65*j/3) if j<3 else mid.lerp(e,(j-3)/2.4)
            side=Vector((-m.sin(a),0,m.cos(a)))*(1 if j%2 else -1); w=(side*R.uniform(.35,.7)+d*R.uniform(.1,.45)+Vector((0,R.uniform(.05,.45),0)))*R.uniform(.55,.95)
            far>1 or tube([q,q+w*.5+Vector((0,.04,0)),q+w],.014,bark,4,end=.004); twigs.append((q,q+w))
        twigs.append((mid,e))
    greens=[["34521f","46682a","5b7a2c","7f9a3b","9db352"],["2f5128","41692f","4f7d37","6d9244","8bab58"],["45581f","58702a","6b7d2e","8a9238","aaad50"]][k]
    lo,hi=1.9,high+.7
    # The far version keeps the branches and carries fewer, larger leaves.
    # From the other end of the street a few hundred big ones fill the same crown.
    n,big=[(5200,1.),(1250,1.95),(420,3.3)][int(far)]
    for i in range(n):
        a,c=twigs[i%len(twigs)]; p=a.lerp(c,R.uniform(.25,1.04)); o=Vector((R.gauss(0,1),R.gauss(0,.8),R.gauss(0,1))); p=p+o.normalized()*R.uniform(.02,.25)
        h=(p.y-lo)/(hi-lo); r=(p-axis(p.y)).length
        # Light leaves on top and outside, deep green in the shade of the crown.
        g=max(0,min(4,int(h*2.6+r*1.35+R.uniform(-.9,.9))))
        blade(p,m.atan2(o.z,o.x)+R.uniform(-.6,.6),R.uniform(-.15,1.05),R.uniform(.15,.24)*big,R.uniform(.12,.17)*big,greens[g]+"/leaf")
def lerp1(a,b,t): return a+(b-a)*t
def herbstlaub(k):
    """Fallen lime leaves around a tree, thicker towards the grating. Cloth, so that they lie still."""
    R.seed(60+k)
    for i in range(150):
        a=R.uniform(0,m.tau); r=.22+1.6*R.random()**.8; x,z=r*m.cos(a),r*m.sin(a)*.52
        blade((x,R.uniform(.004,.03),z),R.uniform(0,m.tau),R.uniform(-.1,.16),R.uniform(.1,.15),R.uniform(.08,.115),R.choice(["c98a2b","b8651f","d9a93c","96481f","7d5a2a","c4762a"])+"/cloth",True)
def bluetenblatt(k):
    """Fallen petals under a tree in blossom."""
    R.seed(70+k)
    for i in range(230):
        a=R.uniform(0,m.tau); r=.2+1.7*R.random()**.75; x,z=r*m.cos(a),r*m.sin(a)*.5
        blade((x,R.uniform(.004,.014)+(.036 if max(abs(x),abs(z))<.52 else 0),z),R.uniform(0,m.tau),R.uniform(-.1,.12),R.uniform(.04,.06),R.uniform(.035,.05),R.choice(["f3b9bd","f8d3cf","eaa1aa"])+"/cloth",True)
def schneehaufen(k):
    """Snow shovelled to the kerb: a low, lumpy ridge."""
    R.seed(80+k); n,rows=40,10; vs=[]; fs=[]; long=[1.5,1.05][k]
    for j in range(rows+1):
        v=j/rows*2-1
        for i in range(n+1):
            u=i/n*2-1; edge=max(0,1-u**4)*max(0,1-abs(v)**2.3)
            lump=.62+.2*m.sin(u*7+k*2+v*2.1)+.13*m.sin(u*17-v*5+k)+.09*m.sin(v*9+u*23)
            vs.append((u*long/2,-.02+.21*edge**.7*lump,v*(.27+.05*m.sin(u*9+k))))
    for j in range(rows):
        for i in range(n): a=j*(n+1)+i; fs.append((a,a+n+1,a+n+2,a+1))
    add(vs,fs,"e6edf2/plaster")

# ---------------------------------------------------------------- houses
W2=5.99
def front(x0,x1,y0,y1,z,holes,tone,deep=.3):
    """Wall slab with rectangular openings in one row, z is the outer face."""
    zc=z-deep/2
    lo=min(h[1]-h[3]/2 for h in holes); hi=max(h[1]+h[3]/2 for h in holes)
    if lo>y0: box((x0+x1)/2,(y0+lo)/2,zc,x1-x0,lo-y0,deep,tone,0)
    if hi<y1: box((x0+x1)/2,(hi+y1)/2,zc,x1-x0,y1-hi,deep,tone,0)
    x=x0
    for cx,cy,w,h in sorted(holes): box((x+cx-w/2)/2,(lo+hi)/2,zc,cx-w/2-x,hi-lo,deep,tone,0); x=cx+w/2
    box((x+x1)/2,(lo+hi)/2,zc,x1-x,hi-lo,deep,tone,0)
def fenster(x,y,z,k,shutter=False,box_flowers=False,w=1.5,h=1.86):
    """Sash window set 16 cm into the wall, stone frame around it."""
    F="e9e0cf/enamel"; X,Y=w/2,h/2
    box(x,y,z-.27,w,h,.03,["33434f","3a4a52","2e3d49"][k%3]+"/glass",0)
    # Curtains, a half drawn blind or plants behind the panes.
    if k%4==0:
        for s in(-1,1):
            for i in range(5): box(x+s*(X-.06-i*.062),y,z-.235+.012*(i%2),.06,h-.06,.02,"dccfb4/cloth",.006)
    elif k%4==1: box(x,y+Y*.52,z-.238,w-.06,h*.46,.012,"c9ab78/cloth",.003); box(x,y+Y*.06,z-.23,w-.06,.03,.02,F,.004)
    elif k%4==2: box(x,y+Y*.35-.25,z-.236,w-.06,.5,.01,"eee6d6/cloth",.002); tube([(x-X,y+.33,z-.225),(x+X,y+.33,z-.225)],.009,BRASS,5)
    for s in(-1,1): box(x+s*(X-.035),y,z-.17,.07,h,.07,F,.008); box(x,y+s*(Y-.035),z-.17,w,.07,.07,F,.008)
    box(x,y,z-.165,.06,h-.1,.06,F,.008); box(x,y+Y*.42,z-.165,w-.1,.05,.06,F,.008)
    for s in(-1,1): box(x+s*X/2,y-Y*.29,z-.17,.022,h*.66,.03,F,.004)
    for s in(-1,1): box(x+s*(X+.06),y,z+.03,.13,h+.1,.1,STONE,.012)
    box(x,y+Y+.1,z+.05,w+.42,.17,.16,STONE,.016); box(x,y+Y+.21,z+.08,w+.52,.06,.24,"f1e4ce/stone",.012); prism([(x-.09,y+Y-.02),(x+.09,y+Y-.02),(x+.13,y+Y+.22),(x-.13,y+Y+.22)],z+.02,z+.19,"cbb08c/stone")
    box(x,y-Y-.05,z+.08,w+.34,.09,.3,STONE,.014)
    for s in(-1,1): box(x+s*(X-.05),y-Y-.15,z+.07,.11,.12,.18,STONE,.012)
    if shutter:
        for s in(-1,1):
            sx=x+s*(X+.42); box(sx,y,z+.03,.56,h,.035,"3c5a4e/wood",.006)
            for i in range(13): box(sx,y-Y+.1+i*(h-.2)/12,z+.052,.46,.075,.02,"4a6b5d/wood",.004,pitch=.35)
    if box_flowers:
        box(x,y-Y+.08,z+.17,w-.1,.17,.2,"88513a/wood",.012)
        for i in range(9): fx=x-X+.12+i*(w-.24)/8; leafs(fx,y-Y+.15,z+.17,4,.09,.05,["5b732f","3b6132"]); flower(fx,y-Y+.29+.03*(i%3),z+.19,["c8483e","f0c24b","f6ebd6"][i%3],.045)
def stock(n,kind):
    T="T/"+kind; hs=[(-6+(k+.5)*12/n,1.47,1.5,1.86) for k in range(n)]
    front(-W2,W2,0,3.2,0,hs,T)
    for s in(-1,1): box(s*(W2-.15),1.6,-6.15,.3,3.2,11.7,T,0)
    box(0,1.6,-11.85,11.98,3.2,.3,T,0)
    for i,h in enumerate(hs): fenster(h[0],h[1],0,i+n,shutter=kind=="plaster" and n==3,box_flowers=(i+n)%3==0)
    # String course with small dentils, quoins at both corners.
    box(0,3.1,.07,12,.19,.34,"dfd2b7/stone",.02); box(0,2.98,.03,12,.07,.2,"cebea9/stone",.012)
    for i in range(40): box(-5.85+i*.3,2.93,.06,.1,.06,.1,"dfd2b7/stone",.006)
    for s in(-1,1):
        for i in range(8): w=.5 if i%2 else .34; box(s*(5.99-w/2+.01),.2+i*.4,.0,w,.375,.09,"cebea9/stone",.014)
def erdgeschoss():
    """Front skin only, rooms may lie behind it."""
    hs=[(-4.8+2.4*k,1.47,2.26,2.55) for k in range(5)]
    front(-W2,W2,0,3.2,0,hs,"T/plaster",.35)
    for k in range(6):
        x=max(-5.88,min(5.88,-6+2.4*k)); box(x,.17,.06,.26,.34,.22,STONE,.014); box(x,1.5,.045,.16,2.4,.16,"cebea9/stone",.012); box(x,2.72,.07,.26,.12,.22,STONE,.014)
def ladenfront(offen=False):
    """Shop joinery with the tint of the shop: frames, risers and name board.
    Shops with a working door leave the middle bay open."""
    for k in range(5):
        x=-4.8+2.4*k
        if k==2:
            if offen: continue
            box(x,1.47,-.02,2.26,2.55,.2,IRON,0); box(x,1.47,.13,2.12,2.41,.05,"465b66/glass",0)
            continue
        box(x,.31,.15,2.2,.23,.1,"T/wood",.012)
        for s in(-1,1): box(x+s*1.09,1.5,.16,.07,2.45,.1,"T/wood",.012); box(x+s*.55,.31,.205,.92,.13,.012,"S/wood",.004)
        box(x,2.69,.16,2.2,.09,.1,"T/wood",.012)
    # Name board with cornice, frieze and scroll brackets.
    box(0,3.12,.33,11.7,.56,.7,"T/wood",.02); box(0,3.44,.36,11.9,.08,.86,"T/wood",.025); box(0,3.5,.36,11.98,.05,.94,"S/wood",.015); box(0,2.83,.34,11.76,.05,.74,BRASS,.01)
    for y in(2.91,3.35): box(0,y,.685,11.3,.018,.012,BRASS,.003)
    for s in(-1,1): box(s*5.65,3.13,.686,.018,.44,.012,BRASS,.003)
    for k in range(6):
        x=max(-5.78,min(5.78,-6+2.4*k)); prism([(x-.07,2.42),(x+.07,2.42),(x+.07,2.84),(x-.07,2.84)],.1,.3,"T/wood"); tube([(x,2.46,.31),(x,2.6,.42),(x,2.78,.5),(x,2.82,.44),(x,2.77,.4)],.03,"T/wood",7)
def tuerblatt(x,s):
    """Glass, moulded panel, letter slot and long pull. s is the side of the hinge."""
    box(x,1.14,-.02,.94,2.12,.07,"T/wood",.01); box(x,1.42,.02,.7,1.42,.012,"344c54/glass",0)
    for q in(-1,1): box(x+q*.37,1.42,.03,.05,1.5,.03,"S/wood",.008); box(x,1.42+q*.73,.03,.78,.05,.03,"S/wood",.008)
    box(x,.4,.025,.7,.36,.02,"S/wood",.008); box(x,.4,.04,.56,.24,.02,"T/wood",.01)
    g=x-s*.385; tube([(g,.92,.03),(g,.94,.1),(g,1.32,.1),(g,1.34,.03)],.014,BRASS,8); box(x,.13,.022,.8,.1,.012,BRASS,.002)
def tuerfluegel(s):
    """Swinging leaf with its hinge at the origin. The back is panelled as well."""
    tuerblatt(-s*.47,s); x=-s*.47
    # Brush seal, the two leaves meet without a slit.
    box(-s*.945,1.14,-.02,.017,2.12,.05,IRON,.003)
    box(x,1.42,-.06,.7,1.42,.012,"344c54/glass",0); box(x,.4,-.062,.7,.36,.02,"S/wood",.008)
    for q in(-1,1): box(x+q*.37,1.42,-.07,.05,1.5,.03,"S/wood",.008); box(x,1.42+q*.73,-.07,.78,.05,.03,"S/wood",.008)
    tube([(-s*.85,.95,-.06),(-s*.85,.97,-.12),(-s*.85,1.29,-.12),(-s*.85,1.31,-.06)],.012,BRASS,8)
    for y in(.3,1.14,2.): lathe(0,y,-.02,[(0,0),(.022,0),(.022,.1),(0,.1)],BRASS,10)
def windfang():
    """Small lobby behind a working shop door: tiles, panelled walls, curtain and lamp."""
    for i in range(8):
        for j in range(8): box(-1.015+i*.29,.075,-.05-j*.27,.285,.05,.265,"d8ccb4/stone" if (i+j)%2 else "3f4b49/stone",.004)
    for s in(-1,1):
        box(s*1.17,1.4,-1.02,.04,2.8,2.3,"cdb691/plaster",0); box(s*1.14,.55,-1.02,.03,1.,2.3,"6b4a33/wood",.004); box(s*1.12,1.07,-1.02,.06,.06,2.3,"57402f/wood",.012)
        for k in range(3): box(s*1.12,.56,-.36-k*.72,.02,.72,.54,"7d583c/wood",.012)
    box(0,2.78,-1.02,2.36,.05,2.3,"e2d6bf/plaster",0); box(0,1.4,-2.18,2.36,2.8,.04,"6f5a48/plaster",0)
    # Curtain towards the shop, gathered on a brass rail.
    tube([(-1.1,2.3,-2.05),(1.1,2.3,-2.05)],.016,BRASS,8)
    n=88; vs=[]
    for i in range(n+1):
        x=-1.08+2.16*i/n; w=.045*m.sin(i*.95)
        vs+=[(x,.12,-2.05+w*1.25),(x,1.2,-2.05+w),(x,2.27,-2.05+w*.7)]
    add(vs,[q for i in range(n) for q in((3*i,3*i+3,3*i+4,3*i+1),(3*i+1,3*i+4,3*i+5,3*i+2))],"7b3a34/cloth")
    for i in range(12): lathe(-1.02+i*.185,2.285,-2.05,[(.024,0),(.03,.01),(.03,.02),(.024,.03)],BRASS,8)
    tube([(0,2.76,-1.),(0,2.5,-1.)],.008,IRON,6); lathe(0,2.3,-1.,[(.03,0),(.09,.05),(.12,.13),(.1,.2),(0,.23)],"ffe2a6/lamp",18); lathe(0,2.5,-1.,[(.05,0),(.045,.03),(0,.05)],BRASS,14)
    # Coir mat in a brass frame, umbrella stand and a framed notice.
    box(0,.105,-.62,1.3,.012,.7,"6a5437/cloth",.004); box(0,.103,-.62,1.36,.01,.76,BRASS,.003)
    lathe(.93,.1,-1.72,[(.1,0),(.12,.02),(.115,.48),(.125,.5),(.105,.5),(.1,.04)],"2d5a50/enamel",20)
    for a,c in((.3,"9c3d32/cloth"),(2.4,"34454f/cloth")):
        dx,dz=.04*m.cos(a),.04*m.sin(a); tube([(.93-dx,.16,-1.72-dz),(.93+dx*1.4,.74,-1.72+dz*1.4)],.022,c,8); tube([(.93+dx*1.4,.74,-1.72+dz*1.4),(.93+dx*1.7,.86,-1.72+dz*1.7),(.93+dx*2.6,.9,-1.72+dz*1.7),(.93+dx*3.2,.85,-1.72+dz*1.7)],.011,"5a3b26/wood",7)
    box(-1.135,1.62,-1.2,.03,.62,.46,"57402f/wood",.008); box(-1.118,1.62,-1.2,.01,.54,.38,"f0e6cf/cloth",0)
    for k in range(5): box(-1.111,1.79-k*.085,-1.2,.004,.02,.28 if k else .2,"4a4034/enamel",0)
def eingang(k,offen=False):
    with at(0,0,.22):
        box(0,.05,.24,2.5,.1,.66,STONE,.018)
        if not offen: box(0,1.3,-.09,2.3,2.6,.04,"1d2527/enamel",0)
        for s in(-1,1):
            box(s*1.075,.13,.02,.34,.26,.4,STONE,.016); box(s*1.075,1.24,0,.22,2.1,.24,"T/wood",.012); box(s*1.075,2.32,.02,.36,.14,.38,STONE,.016)
            for j in(-1,0,1): tube([(s*1.075+j*.058,.3,.125),(s*1.075+j*.058,2.18,.125)],.017,BRASS,6)
            if not offen: tuerblatt(s*.485,s)
            # Wall lamp on a curved arm.
            lx=s*1.24; tube([(lx,1.75,.1),(lx,1.72,.22),(lx,1.8,.33),(lx,1.9,.34)],.014,IRON,6); lathe(lx,1.9,.34,[(.03,0),(.07,.05),(.09,.14),(.075,.22),(.0,.24)],"ffdb93/lamp",14); lathe(lx,2.1,.34,[(.115,0),(.12,.02),(.05,.09),(.015,.12),(0,.13)],IRON,14); lathe(lx,1.875,.34,[(0,0),(.035,.005),(.035,.03)],BRASS,10)
        box(0,2.23,.03,2.14,.1,.24,"T/wood",.012)
        if k==0:
            # Round fanlight with stone voussoirs.
            n=13; pts=[(1.0*m.cos(m.pi*i/16),2.28+.44*m.sin(m.pi*i/16)) for i in range(17)]
            prism(pts,-.05,.01,"344c54/glass")
            for i in range(1,6): a=m.pi*i/6; tube([(0,2.28,.02),(1.0*m.cos(a),2.28+.44*m.sin(a),.02)],.013,"T/wood",5)
            for i in range(n):
                a0,a1=m.pi*i/n+.012,m.pi*(i+1)/n-.012; f=lambda r,q,a:(r*m.cos(a),2.27+q*m.sin(a)); prism([f(1.03,.46,a0),f(1.27,.62,a0),f(1.27,.62,a1),f(1.03,.46,a1)],-.08,.14 if i!=6 else .19,STONE)
        else:
            box(0,2.42,-.04,1.9,.28,.02,"344c54/glass",0)
            for i in range(-4,5): box(i*.215,2.42,-.015,.03,.28,.04,"T/wood",.006)
            box(0,2.62,.05,2.56,.14,.42,STONE,.02); box(0,2.71,.07,2.7,.06,.5,"f1e4ce/stone",.015)
def markise():
    n=36; w=.32
    prof=[(2.88,.2),(2.83,.55),(2.755,.95),(2.63,1.38)]
    for j in range(n):
        x0=-5.76+j*w; c="T/cloth" if j%2 else "eadaba/cloth"; vs=[]
        for y,z in prof: vs+=[(x0,y,z),(x0+w,y,z)]
        fs=[(2*i,2*i+2,2*i+3,2*i+1) for i in range(3)]
        k=len(vs); e=[(x0+w*i/6,2.44-.045*m.sin(m.pi*i/6),1.4) for i in range(7)]
        vs+=e; fs.append((6,*range(k,k+7),7)); add(vs,fs,c)
    tube([(-5.76,2.625,1.385),(5.76,2.625,1.385)],.018,IRON,7); box(0,2.89,.2,11.6,.09,.12,IRON,.015)
    for x in(-5.4,-1.8,1.8,5.4): tube([(x,2.4,.18),(x,2.55,.8),(x,2.615,1.36)],.013,IRON,6)
def dach():
    T="T/stone"; rise=2.4; run=6.25; sl=m.hypot(rise,run); ang=m.atan2(rise,run)
    with at(0,0,-6):
        box(0,-.02,0,12.1,.32,12.5,"cabeaa/stone",.03); box(0,.17,6.2,12.14,.1,.24,"dfd2b7/stone",.02); box(0,.17,-6.2,12.14,.1,.24,"dfd2b7/stone",.02)
        # Brick gables below overlapping courses of tiles.
        for s in(-1,1):
            with at(s*5.9,0,0,m.pi/2): prism([(-6,.1),(6,.1),(0,.1+rise*.965)],-.08,.08,"826756/brick")
        for s in(-1,1):
            with at(0,.22,0,0 if s>0 else m.pi):
                rows=17
                for i in range(rows):
                    t=(i+.5)/rows; z=run*(1-t); y=rise*t
                    for q in range(6): box(-5.02+q*2.008,y+.03,z,1.99,.05,sl/rows*1.22,"T/stone" if (i*5+q*3)%7 else "S/stone",0,pitch=ang-.05)
                for x in(-6.02,6.02): box(x,rise/2+.05,run/2,.1,.16,sl+.1,"cabeaa/stone",.012,pitch=ang)
                # Half round gutter.
                n=6; vs=[]
                for x in(-6,6): vs+=[(x,-.1-.075*m.sin(m.pi*i/n),run+.08+.075*m.cos(m.pi*i/n)) for i in range(n+1)]
                add(vs,[(i,i+1,n+2+i,n+1+i) for i in range(n)],"5b6664/metal")
        for i in range(24): box(-5.75+i*.5,rise+.27,0,.48,.12,.3,"S/stone",.045 if i%23==0 else .02)
        for x in(-3.6,2.4):
            box(x,2.05,-1.3,.84,2.5,.65,"885844/brick",0); box(x,3.3,-1.3,.96,.1,.77,STONE,.015); box(x,3.4,-1.3,1.04,.08,.85,"cbb08c/stone",.015)
            for d in(-.2,.2): lathe(x+d,3.42,-1.3,[(.13,0),(.11,.06),(.105,.34),(.13,.36),(.13,.4),(.09,.4),(.09,.2),(0,.2)],"ae6546/stone",12)
        # Two dormers towards the street.
        for x in(-2.9,3.1):
            with at(x,.55,4.1):
                box(0,.72,-.7,1.5,1.44,2.2,"T/plaster",0); box(0,.76,.41,.94,1.02,.02,"33434f/glass",0)
                for s in(-1,1): box(s*.5,.76,.43,.09,1.14,.08,CREAM,.01); box(0,.76+s*.53,.43,1.1,.08,.1,CREAM,.01); 
                box(0,.76,.43,.045,1.02,.05,CREAM,.006); box(0,.9,.43,.95,.04,.05,CREAM,.006)
                prism([(-.92,1.42),(.92,1.42),(0,2.0)],-1.9,.46,"T/plaster")
                for s in(-1,1): box(s*.48,1.76,-.68,1.16,.07,2.5,"S/stone",.012,roll=-s*.562)
def fallrohr():
    tube([(0,0,0),(0,3.2,0)],.051,"5b6664/metal",12,caps=False)
    for y in(.45,2.6): lathe(0,y,0,[(.052,0),(.066,.01),(.066,.05),(.052,.06)],"4a5452/metal",12); box(0,y+.03,-.12,.05,.035,.16,"4a5452/metal",.004)
def balkon():
    box(0,.42,.5,2.3,.14,1.02,"ad9c84/stone",.025); box(0,.33,.46,2.1,.06,.9,"cebea9/stone",.015)
    for s in(-1,1): prism_side(s*.85)
    Y=1.35
    rail=[(-1.12,Y,.02),(-1.12,Y,.98),(1.12,Y,.98),(1.12,Y,.02)]
    tube(rail,.022,IRON,7); tube([(x,.56,z) for x,_,z in rail],.012,IRON,6); tube([(x,1.2,z) for x,_,z in rail],.009,IRON,5)
    for i in range(17):
        x=-1.05+i*.13125; tube([(x,.5,.98),(x,1.34,.98)],.009,IRON,5)
        if i%2==0 and i<16: tube([(x+.066+.05*m.cos(a),1.275+.055*m.sin(a),.98) for a in[m.tau*j/10 for j in range(11)]],.006,IRON,4,caps=False)
    for s in(-1,1):
        for i in range(7): tube([(s*1.12,.5,.1+i*.13),(s*1.12,1.34,.1+i*.13)],.009,IRON,5)
def prism_side(x):
    vs=[];o=[(0,.3),(.8,.3),(.72,.2),(.3,.08),(0,-.1)]
    for s in(-1,1): vs+=[(x+s*.07,y,z) for z,y in o]
    n=len(o); add(vs,[tuple(range(n)),tuple(range(n,2*n))[::-1]]+[(i,n+i,n+(i+1)%n,(i+1)%n) for i in range(n)],"cebea9/stone")
def balkonpflanze():
    with at(.6,.49,.62): pot(.14,.24); leafs(0,.22,0,16,.2,.09,["29472a","45733a","638043"],1.1)
    with at(-.55,.49,.86):
        box(0,.1,0,.8,.18,.17,"88513a/wood",.01)
        for i in range(6): leafs(-.32+i*.13,.18,0,4,.09,.05,["5b732f","3b6132"]); flower(-.32+i*.13,.33,.03,["c8483e","f6ebd6"][i%2],.045)
def block(w,h,d,tone,step=3.):
    box(0,h/2,0,w,h,d,tone,0)
    y=2.9
    while y<h-.4: box(0,y,0,w+.4,.2,d+.02,"d8ccb4/stone",.03); y+=step
    box(0,h+.05,0,w+.3,.24,d+.3,"cabeaa/stone",.03)
def brandwand(k):
    """One storey of a bare side wall, x -6 to 6 along the wall, +z outwards."""
    box(0,3.12,.02,11.9,.13,.1,"d8ccb4/stone",.014)
    for x in(-5.76,5.76):
        for i in range(8): w=.46 if i%2 else .32; box(x+(5.99-abs(x)-w/2)*(1 if x>0 else -1),.2+i*.4,.012,w,.372,.05,"cebea9/stone",.012)
    # Tie anchors of the floor beams.
    for x in(-3.9,-1.3,1.3,3.9):
        with at(x,2.78,.02): box(0,0,.012,.05,.44,.02,IRON,.006,roll=.62); box(0,0,.02,.05,.44,.02,IRON,.006,roll=-.62); lathe_z(.05,.03)
    def window(x):
        box(x,1.5,-.0,.78,1.16,.03,"33434f/glass",0)
        for e in(-1,1): box(x+e*.43,1.5,.03,.11,1.3,.09,"cebea9/stone",.012); box(x+e*.2,1.5,.022,.035,1.16,.03,CREAM,.004)
        box(x,2.17,.035,1.02,.13,.11,"dfd2b7/stone",.012); box(x,.86,.06,1.1,.08,.18,"dfd2b7/stone",.014); box(x,1.62,.022,.78,.035,.03,CREAM,.004)
    def patch(x,y,rx,ry,c):
        n=17; prism([(x+rx*R.uniform(.72,1.05)*m.cos(m.tau*i/n),y+ry*R.uniform(.7,1.05)*m.sin(m.tau*i/n)) for i in range(n)],0,.012,c)
    if k==0: window(-2.6); window(2.6)
    if k==1: patch(2.5,1.45,1.5,.72,"8f5a44/brick"); patch(-4.2,.7,.7,.42,"8f5a44/brick"); window(-2.6)
    if k==2:
        window(0.)
        tube([(4.6,0,.1),(4.6,3.2,.1)],.07,"5b6664/metal",12,caps=False)
        for y in(.5,2.4): box(4.6,y,.05,.2,.05,.12,"4a5452/metal",.004)
        box(-3.6,1.5,.02,.5,.34,.04,"4a5452/metal",.006); [box(-3.6,1.39+i*.055,.045,.42,.02,.02,"5b6664/metal",.003) for i in range(5)]
def lathe_z(r,d):
    with at(0,0,.024,0,m.pi/2): lathe(0,0,0,[(r,0),(r,d*.6),(r*.6,d),(0,d)],IRON,12)
def egblock(x,w):
    """The shop rooms of auslagen.py fill the first two metres."""
    box(x,1.6,-7.12,w,3.2,9.74,"T/plaster",0); box(x,3.16,-1.3,w,.08,1.92,"T/plaster",0)
    for s in(-1,1): box(x+s*(w/2-.06),1.6,-1.3,.12,3.2,1.92,"T/plaster",0)
def hofanbau():
    """Around the storeroom of the café, world coordinates."""
    for x,y,z,w,h,d in((15.6,6,-1.15,.8,12,11.68),(13.6,6,4.03,3.2,12,1.32),(13.6,6,-5.51,3.2,12,2.97),(13.6,10.3,-.31,3.2,3.4,7.4)): box(x,y,z,w,h,d,"a78266/brick",0)
    for j in range(4): box(15.7,2.91+j*3,-1,1.01,.2,11.9,"d8ccb4/stone",.03)
    box(14,12.06,-1,4.3,.2,12.2,"cabeaa/stone",.03)
    # The narrow front at the crossing: one window on each floor, cut stone at the corners.
    for j in range(4):
        w,h,y=(1.5,1.5,1.72) if j==0 else (1.2,1.7,1.5+j*3)
        front(12,16,j*3,3+j*3,4.99,[(14,y,w,h)],"a78266/brick")
        fenster(14,y,4.99,[3,0,1,2][j],shutter=j>0,box_flowers=j in(0,2),w=w,h=h)
        if j: box(14,j*3-.09,5.0,3.98,.2,.12,"d8ccb4/stone",.02)
    box(14,.2,5.0,3.96,.4,.12,"b9a88e/stone",.02)
    for e in(-1,1):
        for i in range(29):
            w=.44 if i%2 else .3; box(14+e*(1.99-w/2),.6+i*.4,4.996,w,.372,.05,"cebea9/stone",.012)
    for e in(-1,1):
        with at(14+e*1.32,11.35,5.0): box(0,0,.012,.05,.5,.02,IRON,.006,roll=.62); box(0,0,.02,.05,.5,.02,IRON,.006,roll=-.62); lathe_z(.05,.03)
def cafehaus(rows,y0,y1,top):
    with at(3,0,0):
        z=5.975
        for i,y in enumerate(rows):
            a=y0 if i==0 else (rows[i]+rows[i-1]+2.35)/2; e=y1 if i==len(rows)-1 else (rows[i+1]+y+2.35)/2
            front(-9,9,a,e,z,[(-7.89+2.25*k,y+1.4,1.5,1.86) for k in range(8)],"ab7457/brick")
            for k in range(8): fenster(-7.89+2.25*k,y+1.4,z,k+i*3,box_flowers=k%2==1)
            box(0,y+.02,z+.06,18.1,.16,.36,"d4bf9e/stone",.025)
        for s in(-1,1): box(s*8.85,(y0+y1)/2,.22,.3,y1-y0,10.9,"ab7457/brick",0)
        box(0,(y0+y1)/2,-5.1,18,y1-y0,.3,"ab7457/brick",0)
        box(0,y1-.05,.3,17.6,.1,10.8,"8b857a/stone",0)
        if top:
            box(0,13.2,.43,18.44,.32,11.76,"d6cdb9/stone",.04); box(0,13.02,.43,18.2,.1,11.5,"bfb29a/stone",.02)
            for i in range(60): box(-8.85+i*.3,12.95,6.16,.12,.14,.16,"d6cdb9/stone",.012)
def kinolichter():
    for x in range(39):
        for y in(2.87,3.39): ball(-5.6+x*.295,y,.72,.03,.03,.03,"ffe296/lamp",7,5)
def schrift(word,size,c="ffedc5/enamel"): text(word,0,0,0,size,c,.03,spacing=1.12)

TITLES=["PAPIER & STIFT","GALERIE LINDE","STUDIO NORD","MIRA / FLORISTIK","WERKSTATT","BUCHHAUS","ATELIER","HOTEL LUX","HAUS 47 / MODE","POST","VINYL","KINO NOVA","BLUMEN MIRA","RADWERK","GALERIE","MARKTHALLE","RATHAUS","DEPOT / RÖSTEREI","LIEFERUNG","ZU VERMIETEN","KIEZCAFÉ WESTEND","LICHTHAUS","ANTIQUARIAT","KAFFEEWERK NORD"]
def key(t): return "Schrift_"+"".join(ch for ch in t.replace("Ö","O").replace("É","E") if ch.isalnum())
jobs={"Fahrbahn":fahrbahn,"Gehweg0":lambda:gehweg(0),"Gehweg1":lambda:gehweg(1),"Pflaster0":lambda:pflaster(0),"Pflaster1":lambda:pflaster(1),"Vorplatz":vorplatz,
 **{"Brandwand%d"%i:(lambda i=i:brandwand(i)) for i in range(3)},
 "Strich":lambda:stripe(2,.11),"Zebra":lambda:stripe(2.4,.37),"Randlinie":lambda:stripe(5.86,.1),"Gully":gully,"Baumscheibe":baumscheibe,
 "Laterne":laterne,"Ampel":ampel,"Muelleimer":muelleimer,"Kinoplakat":plakat,"Mast":mast,"Lichterkette":lichterkette,"Fahrrad":fahrrad,
 "Topfpflanze":topfpflanze,"Pflanzkasten":pflanzkasten,"Abholregal0":lambda:abholregal("WESTEND / BOHNEN",False),"Abholregal1":lambda:abholregal("OSTTOR / MILCH",True),
 "Sonnenschirm":sonnenschirm,"Girlande942":lambda:girlande(9.42),"Girlande1186":lambda:girlande(11.86),"Girlande586":lambda:girlande(5.86),"Girlande392":lambda:girlande(3.92),
 "Blatt":lambda:blade((-.5,0,0),0,0,1,.78,"ffffff/cloth",True),"Herbstlaub0":lambda:herbstlaub(0),"Herbstlaub1":lambda:herbstlaub(1),"Bluetenblatt0":lambda:bluetenblatt(0),"Bluetenblatt1":lambda:bluetenblatt(1),"Schneehaufen0":lambda:schneehaufen(0),"Schneehaufen1":lambda:schneehaufen(1),
 "Baum0":lambda:baum(0),"Baum1":lambda:baum(1),"Baum2":lambda:baum(2),"Baum0_fern":lambda:baum(0,True),"Baum1_fern":lambda:baum(1,True),"Baum2_fern":lambda:baum(2,True),**{"Baum%d_weit"%k:(lambda k=k:baum(k,2)) for k in range(3)},
 **{"Stock%d%s"%(n,k[0]):(lambda n=n,k=k:stock(n,k)) for n in(3,4,5) for k in("brick","plaster")},
 "Erdgeschoss":erdgeschoss,"Ladenfront":ladenfront,"Eingang0":lambda:eingang(0),"Eingang1":lambda:eingang(1),"Eingang0offen":lambda:eingang(0,True),"Eingang1offen":lambda:eingang(1,True),"Ladenfrontoffen":lambda:ladenfront(True),"Tuerfluegel0":lambda:tuerfluegel(-1),"Tuerfluegel1":lambda:tuerfluegel(1),"Windfang":windfang,"Markise":markise,"Dach":dach,"Fallrohr":fallrohr,"Kinolichter":kinolichter,"Balkon":balkon,"Balkonpflanze":balkonpflanze,
 "Blockganz":lambda:egblock(0,11.98),"Blockhalb":lambda:egblock(3,5.98),"Seitenhaus":lambda:block(4,12,11.98,"a78266/brick"),"Eckhaus":lambda:block(12,10,12,"9a7261/brick"),"Hofanbau":hofanbau,
 "Cafeetage":lambda:cafehaus([4.8],4.52,8.4,False),"Cafedach":lambda:cafehaus([8.43,10.81],8.4,13.14,True),
 **{key(t):(lambda t=t:schrift(t,.4)) for t in TITLES}}
if __name__=="__main__":
    names=sys.argv[1:] or list(jobs)
    if names[0].startswith("part"): k=int(names[0][4]); names=list(jobs)[k::4]
    if names==["list"]: print(" ".join(jobs)); sys.exit()
    for n in names: R.seed(sum(map(ord,n))); jobs[n](); save(n)
