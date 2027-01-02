"""What the previous tenant left behind, taken down piece by piece, see
spielsystem/renovierung.gd. Metres in room coordinates like einbau.py, every job comes
in three pieces. Shown by laden/altbau.gd.
Run from kiez-cafe: KIEZ_OUT=/tmp/barista python tests/laden/altbau.py [Name ...]
then from projekt: KIEZ_OUT=/tmp/barista godot --headless -s ../tests/laden/einbau_import.gd -- Name ..."""
import sys, os
NAMES=sys.argv[1:]; sys.argv=[sys.argv[0],"-"]
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from einbau import *
Q=random.Random(19)
def torn(w,h,teeth=9,deep=.06,top=False):
    """Outline of a sheet with a ragged lower edge, origin at its upper middle."""
    low=[(-w/2+w*i/teeth,-h+Q.uniform(0,deep)*(1 if i%2 else -.4)) for i in range(teeth+1)]
    up=[(w/2,0),(-w/2,0)] if not top else [(w/2-w*i/5,Q.uniform(-.05,0)) for i in range(6)]
    return low+up
# ---- windows, seen from both sides
def fenster(part):
    panes=((-4.95,-3.06),(-2.94,-1.06),(1.06,4.94))[part]; a,e=panes
    if part==2: spans=((1.06,2.94),(3.06,4.94),(5.05,5.85))
    else: spans=((a,e),)
    for a,e in spans:
        y=.42
        row=0
        while y<2.72:
            x=a+.02
            while x<e-.16:
                w=min(Q.choice((.36,.42,.5)),e-x-.01); h=Q.uniform(.5,.6)
                if Q.random()<.07: x+=w; continue
                c=Q.choice(("bdb294","b3a684","c2b99e","a99b78")); z=5.944-.0015*((row+int(x*10))%4); t=Q.uniform(-.05,.05)
                with at(x+w/2,y+h/2,z,0,0,t):
                    box(0,0,0,w+.05,h+.05,.0012,c+"/plain",0)
                    for s in(-1,1):
                        f=PI if s<0 else 0.
                        with at(0,0,s*.0012,f):
                            box(0,h*.38,0,w*.82,h*.1,.0008,"3a3630/plain",0)
                            if Q.random()<.55: box(-w*.2,h*.1,0,w*.4,h*.3,.0008,Q.choice(("8f8674","7b7365","a59a84"))+"/plain",0); columns=((w*.22,.36,9),(-w*.2,.4,4))
                            else: columns=((w*.22,.36,13),(-w*.2,.36,13))
                            for cx,cw,n in columns:
                                top=h*.27 if n>5 else -h*.12
                                for k in range(n): box(cx,top-k*h*.05,0,w*cw*(1 if k%4!=3 else .6),h*.014,.0008,"6d6758/plain",0)
                x+=w
            y+=.5; row+=1
        for k in range(5): 
            with at(Q.uniform(a+.2,e-.2),Q.uniform(.6,2.6),5.934,0,0,Q.uniform(-.8,.8)): box(0,0,0,.22,.048,.001,"c9a86a/plain",0)
        for s in(-1,1):
            # Dirt creeps in from the corners.
            box((a+e)/2+s*(e-a)*.47,1.6,5.951,.09,2.5,.0008,"6a6250/plain",0)
# ---- walls: wallpaper of forty years ago
def strip(x,z,w,y1,y0,tone,face=1,ragged=False,peel=0):
    """One length of paper on the wall at x. peel lets the upper end hang down."""
    c=shade("b99a5a",tone); f="8a5a34"
    with at(x,y1,z,PI/2*face):
        prism(torn(w-.004,y1-y0,8,.16) if ragged else [(-w/2+.002,y0-y1),(w/2-.002,y0-y1),(w/2-.002,-peel),(-w/2+.002,-peel)],0,.004,c+"/plain")
        y=-peel-.16; j=0
        while y>y0-y1+(.24 if ragged else .1):
            for q in(-1,1):
                px=q*w*.25; py=y-(0 if q<0 else .13)
                if py<y0-y1+.1: continue
                lathe_f(px,py,.0035,.052,.0022,shade(f,tone)+"/plain",14); lathe_f(px,py,.005,.034,.0018,shade("d8b36a",tone)+"/plain",14); lathe_f(px,py,.0062,.015,.0016,shade("7a3b28",tone)+"/plain",10)
                for s in(-1,1): prism([(px+s*.05,py-.03),(px+s*.1,py+.01),(px+s*.06,py+.03)][::s],.0035,.0052,shade("7c7a3c",tone)+"/plain")
            y-=.26; j+=1
        for s in(-1,1): box(s*w*.5-s*.012,(y0-y1-peel)/2,.005,.006,y1-y0-peel-.01-(.16 if ragged else 0),.0015,shade("9c7c42",tone)+"/plain",0)
        if peel:
            n=9
            for i in range(n):
                t=i/(n-1); z0=.004+.11*m.sin(t*PI*.8); yy=-peel-.02-t*peel*.9
                with at(0,yy,z0,0,-.9*m.cos(t*PI*.8)): box(0,0,0,w-.02,peel*.9/n*1.5,.003,"d9c9a2/plain",0)
def stain(x,y,z,r,face=1,c="7d6238"):
    with at(x,y,z,PI/2*face): prism([(r*(1+.22*m.sin(k*1.7+r*9))*m.cos(m.tau*k/18),r*.8*(1+.25*m.cos(k*2.3))*m.sin(m.tau*k/18)) for k in range(18)],0,.0016,c+"/plain")
def waende(part):
    X=-5.899
    spans=((-4.98,-1.5),(-1.5,2.04),(3.66,5.9))
    a,e=spans[part]; n=round((e-a)/.5); w=(e-a)/n
    for i in range(n):
        z=a+w*(i+.5); k=part*7+i
        if k%6==4: continue
        strip(X,z,w,3.8,1.075 if k%5!=2 else Q.uniform(1.5,2.1),Q.uniform(.9,1.06),1,k%5==2,.34 if k%7==3 else 0)
    for i in range(3): stain(X+.0115,Q.uniform(1.6,3.3),Q.uniform(a+.4,e-.4),Q.uniform(.1,.24))
    # Bills and a scrawl on the slats opposite.
    Y=5.79
    lo=(-3.9,-1.2,3.0)[part]
    for i in range(3):
        z=lo+i*.75+Q.uniform(-.1,.1); y=Q.uniform(1.5,2.3); w=Q.uniform(.42,.56); h=w*1.4; c=("c8553d","d9a441","3f6f7a","e6dcc2","7a3b5a")[(part*3+i)%5]
        with at(Y-.004*i,y,z,-PI/2,0,Q.uniform(-.09,.09)):
            prism(torn(w,h,7,.09)[:],0,.004,c+"/plain") if False else box(0,0,0,w,h,.004,c+"/plain",0)
            box(0,h*.3,.003,w*.8,h*.16,.002,"f2e8d0/plain",0); lathe_f(0,-.02,.002,w*.24,.0025,"f2e8d0/plain",20); [box(0,-h*.32-q*.05,.003,w*(.7-q*.16),.022,.002,"2a2a28/plain",0) for q in range(2)]
            with at(w*.42,-h*.44,.01,0,-.6,.5): box(0,0,0,.14,.14,.003,"efe6d0/plain",0)
# ---- floor: linoleum, half of it gone
def boden(part):
    x0,x1=((-5.84,-2.0),(-2.0,2.0),(2.0,5.72))[part]; nx=round((x1-x0)/.48); w=(x1-x0)/nx
    for i in range(nx):
        for j in range(13):
            x=x0+w*(i+.5); z=-.28+.48*(j+.5)
            if z>5.86 or (abs(x)<1. and z>4.4): continue
            r=Q.random()
            if r<.07:
                # Only the glue is left.
                for k in range(5): box(x-w*.36+k*w*.18,.0012,z,.018,.002,w*.8,"6b5a3c/plain",0)
                continue
            c=shade(("b9ae92","6f7f74")[(i+j+part*nx)%2],Q.uniform(.84,1.03))
            if r<.15:
                with at(x,.0022,z,Q.uniform(-.05,.05)): 
                    for s,d in((-1,.4),(1,.52)): box(s*w*.24,0,s*.01,w*d,.004,.466,c+"/plain",0,Q.uniform(-.04,.04))
            else: box(x,.0022,z,w-.006,.004,.474,c+"/plain",0)
            if r>.86:
                for k in range(3): box(x+Q.uniform(-.15,.15),.0046,z+Q.uniform(-.15,.15),Q.uniform(.1,.3),.0008,.01,"4a463c/plain",0,Q.uniform(0,3))
    for k in range(4):
        x=Q.uniform(x0+.5,x1-.5); z=Q.uniform(.4,4.1); r=Q.uniform(.14,.34)
        lathe(x,.0046,z,[(r*1.0,0),(r*.96,.0008),(0,.0008)],"8d8266/plain",18); lathe(x,.0054,z,[(r*.62,0),(r*.6,.0006),(0,.0006)],"7a6f56/plain",16)
# ---- ceiling: webs, wires, a broken tube
def web(x,y,z,sx,sz,r):
    rays=[]
    for k in range(6):
        a=k/5*PI/2; rays.append((sx*m.cos(a)*r,sz*m.sin(a)*r)); tube([(x,y,z),(x+rays[-1][0],y-.02,z+rays[-1][1])],.0018,"e9e6dc/plain",4)
    for j in range(1,6):
        t=j/5.5; tube([(x+p*t,y-.02*t-.02*(i%2)*t,z+q*t) for i,(p,q) in enumerate(rays)],.0014,"e9e6dc/plain",4)
    for j in range(1,5):
        t=j/5; tube([(x,y-r*t,z),(x+sx*r*t*.9,y-.01,z)],.0014,"e9e6dc/plain",4); tube([(x,y-r*t,z),(x,y-.01,z+sz*r*t*.9)],.0014,"e9e6dc/plain",4)
def decke(part):
    x0=(-4.,0.,4.)[part]
    with at(x0+.5,3.897,2.1,0,PI/2): 
        for r,c in((.62,"8a744e"),(.5,"a08a62"),(.3,"7c6844")): prism([(r*(1+.16*m.sin(k*1.9+r*5))*m.cos(m.tau*k/22),r*.8*(1+.2*m.cos(k*2.6))*m.sin(m.tau*k/22)) for k in range(22)],0,.003+.003*(.7-r),c+"/plain")
    for k in range(3):
        x=x0-1.1+k*1.1; z=Q.uniform(-.2,4.2); L=Q.uniform(.35,.8); pts=[(x+.05*m.sin(i*1.1+k),3.88-L*i/8,z+.04*m.cos(i*1.4)) for i in range(9)]; tube(pts,.007,("23282a","e6dcc2","8a3b2c")[k]+"/cloth",7)
        for s in(-1,1): tube([pts[-1],(pts[-1][0]+s*.02,pts[-1][1]-.05,z+.02*s)],.0035,"c9813f/metal",6)
    # One end of the lamp came loose.
    with at(x0-.5,3.5,.6,0,0,(.32,-.26,.3)[part]):
        box(0,0,0,1.5,.05,.16,"d8d4c6/enamel",.01); tube([(-.68,-.05,0),(.68,-.05,0)],.019,"cfd6d2/enamel",12); [box(s*.71,-.045,0,.05,.06,.06,"8f8b7c/enamel",.008) for s in(-1,1)]; box(.1,-.026,.05,.5,.003,.02,"6a6250/plain",0)
    s=(.32,-.26,.3)[part]; hi=1 if s>0 else -1
    tube([(x0-.5+hi*.6,3.5+.6*abs(m.sin(s)),.6),(x0-.5+hi*.6,3.89,.6)],.005,"8f8b7c/metal",6); tube([(x0-.5-hi*.5,3.36,.6),(x0-.5-hi*.62,3.3,.64),(x0-.5-hi*.7,3.45,.62),(x0-.5-hi*.66,3.89,.6)],.006,K,6)
    if part==0: web(-5.9,3.89,5.7,1,-1,.9); web(-5.9,3.89,-4.75,1,1,.8)
    if part==2: web(5.8,3.89,5.7,-1,-1,.9); web(5.8,3.89,-4.75,-1,1,.7)
    if part==1: web(-1.5,3.89,5.8,1,-1,.6)
# ---- counter: sticky boards in front of the wood
def theke(part):
    a,e=((-4.3,-1.6),(-1.6,1.0),(1.0,3.5))[part]; n=3; w=(e-a)/n
    for i in range(n):
        x=a+w*(i+.5); c=shade("c9b78f",Q.uniform(.9,1.04))
        with at(x,.49,-.318,0,Q.uniform(-.012,.012),Q.uniform(-.008,.008)):
            box(0,0,0,w-.012,.95,.022,c+"/plain",.003)
            for k in range(5): box(Q.uniform(-.02,.02),-.38+k*.19+Q.uniform(-.03,.03),.0116,w-.05,Q.uniform(.004,.01),.0008,shade(c,.86)+"/plain",0)
            for s in(-1,1): [lathe_f(s*(w/2-.04),y,.011,.008,.003,"8f8b7c/metal",8) for y in(-.43,.43)]
            if i==part: prism([(w/2-.3,-.475),(w/2-.006,-.475),(w/2-.006,-.16)],.0112,.0125,"5a4632/plain")
        box(x,.985,-.33,w-.004,.03,.05,"6e4b2e/plain",.006); box(x,.03,-.3,w,.07,.03,"4a3a2c/plain",.004)
    stickers=(("KÄSE","ALT","d9a441"),("HEUTE","ZU","c8352f"),("KEIN","WLAN","2f6a78"))[part]
    with at(a+.75,.62,-.304,0,0,.08): box(0,0,0,.36,.26,.002,stickers[2]+"/plain",0); text(stickers[0],0,.05,.0012,.085,"fff3d8/plain",.0012); text(stickers[1],0,-.06,.0012,.085,"fff3d8/plain",.0012)
    with at(e-.6,.4,-.304,0,0,-.14): lathe_f(0,0,0,.12,.0022,"e6dcc2/plain",26); lathe_f(0,0,.002,.085,.0016,"7a3b28/plain",24)
    for k in range(2):
        x=Q.uniform(a+.3,e-.3); tube([(x+.07*i,.3+.05*m.sin(i*2.1+k),-.3045) for i in range(7)],.0035,"3a3630/plain",5)
    with at(a+1.6,.78,-.303,0,0,.5): box(0,0,0,.5,.05,.0016,"b9b9ae/plain",0)
# ---- board above the windows, covers the new one
def schild(part):
    a,e=((-5.98,-2.),(-2.,2.),(2.,5.98))[part]; n=4; w=(e-a)/n
    for i in range(n):
        x=a+w*(i+.5); tilt=Q.uniform(-.012,.012)
        box(x,4.3,6.262,w-.006,.9,.03,shade("5b4c36",Q.uniform(.88,1.06))+"/wood",.004,0,0,tilt)
        for k in range(3): box(x+Q.uniform(-.3,.3),4.3+Q.uniform(-.3,.3),6.279,Q.uniform(.15,.5),Q.uniform(.02,.08),.0016,Q.choice(("a39372","6f6048"))+"/plain",0)
        box(x-w/2+.06,4.08+Q.uniform(-.1,.1),6.279,.03,Q.uniform(.3,.5),.0016,"8f4f2c/plain",0)
    box((a+e)/2,4.76,6.27,e-a,.05,.06,"5a4c38/wood",.006); box((a+e)/2,3.84,6.27,e-a,.05,.06,"5a4c38/wood",.006)
    word=("GRILL","STUBE"," 88 ")[part]; gone=(1,3,9)[part]; c="f0dfb4/enamel"
    for i,l in enumerate(word):
        x=(a+e)/2+(i-(len(word)-1)/2)*.62
        if l==" ": continue
        if i==gone: text(l,x,4.3,6.2782,.5,"8b7850/plain",.002); continue
        with at(x,4.3,6.28,0,0,(.0,.0,-.22,.05,.0)[i%5] if part!=1 else (.04,0,0,0,.16)[i%5]): text(l,0,0,0,.5,c,.03)
    # Rags of an awning that used to hang there.
    for i in range(5):
        x=a+.4+i*(e-a-.8)/4; L=Q.uniform(.18,.46)
        if (i+part)%4==3: continue
        with at(x,3.81,6.3,0,.12): prism(torn(.62,L,7,.12),-.002,.002,("8d4a38","cdbd98")[i%2]+"/cloth")
    tube([(a+.1,3.82,6.3),(e-.1,3.82,6.3)],.014,"7c7466/metal",8)
parts=dict(Fenster=fenster,Wand=waende,Boden=boden,Decke=decke,Theke=theke,Schild=schild)
jobs={"Alt%s%d"%(k,i):(f,i) for k,f in parts.items() for i in range(3)}
if __name__=="__main__":
    for n in NAMES or jobs: Q.seed(n); jobs[n][0](jobs[n][1]); save(n)
