"""Advertising posters that go over the frames on the main street while a campaign runs,
see projekt/stadt/werbung.gd. One motif per kind of product, one strip per audience.
Run from kiez-cafe: KIEZ_OUT=/tmp/werbung python tests/stadt/werbung.py [Name ...]
then from projekt: KIEZ_OUT=/tmp/werbung KIEZ_DEST=res://stadt/ereignisse/ godot --headless -s ../tests/laden/einbau_import.gd -- Name ..."""
import sys, os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from wohnmoebel import *
CREAM="f6ecd8/enamel"; GREEN="1f5c4b/enamel"; INK="203a36/enamel"
n=[0]
def flat(points,c):              # A printed shape, each one a hair above the last
    n[0]+=1; prism(points,.1+n[0]*.0022,.1022+n[0]*.0022,c)
def oval(x,y,rx,ry,c,k=32,a0=0,a1=m.tau):
    full=abs(a1-a0-m.tau)<.01; q=[(x+rx*m.cos(a0+(a1-a0)*i/k),y+ry*m.sin(a0+(a1-a0)*i/k)) for i in range(k if full else k+1)]; flat(q,c)
def rect(x,y,w,h,c): flat([(x-w/2,y-h/2),(x+w/2,y-h/2),(x+w/2,y+h/2),(x-w/2,y+h/2)],c)
def turned(points,a,x=0,y=0,k=1): return [(x+k*(p*m.cos(a)-q*m.sin(a)),y+k*(p*m.sin(a)+q*m.cos(a))) for p,q in points]
def words(t,y,s,c): n[0]+=1; text(t,0,y,.103+n[0]*.0022,s,c,.004)
def steam(x,y,c):
    for s in(-1,0,1):
        n[0]+=1; tube([(x+s*.1+.025*m.sin(i*1.1+s),y+i*.045,.1+n[0]*.0022) for i in range(6)],.011,c,5)
def cup(x,y,k,body,drink):
    oval(x,y-.2*k,.36*k,.06*k,CREAM); oval(x+.25*k,y+.02*k,.13*k,.13*k,body); oval(x+.25*k,y+.02*k,.075*k,.075*k,BACK[0])
    flat([(x-.27*k,y+.14*k),(x-.21*k,y-.12*k),(x-.12*k,y-.2*k),(x+.12*k,y-.2*k),(x+.21*k,y-.12*k),(x+.27*k,y+.14*k)],body); oval(x,y+.14*k,.27*k,.07*k,body); oval(x,y+.14*k,.235*k,.05*k,drink)
BACK=["d9573b/enamel"]
def espresso(): cup(0,1.42,.95,CREAM,"4a2a1b/enamel"); steam(0,1.64,CREAM)
def latte():
    flat([(-.17,1.2),(.17,1.2),(.22,1.8),(-.22,1.8)],"e8d9bd/enamel"); flat([(-.175,1.23),(.175,1.23),(.19,1.42),(-.19,1.42)],"f8f1e2/enamel"); flat([(-.19,1.42),(.19,1.42),(.208,1.64),(-.208,1.64)],"b97b4b/enamel"); flat([(-.208,1.64),(.208,1.64),(.216,1.74),(-.216,1.74)],"fffaf0/enamel"); oval(0,1.75,.216,.05,"fffaf0/enamel")
    for s in(-1,0,1): oval(s*.07,1.755,.022,.013,"8a5230/enamel",10)
def croissant():
    for i in(0,6,1,5,2,4,3):
        a=PI*(-.04+1.08*i/6); k=[.34,.62,.86,1,.86,.62,.34][i]; x,y=.255*m.cos(a),1.33+.2*m.sin(a); ring=[m.tau*j/24 for j in range(24)]
        flat(turned([(.135*k*m.cos(t),.175*k*m.sin(t)) for t in ring],a,x,y),"b56a24/enamel"); flat(turned([(.118*k*m.cos(t),.155*k*m.sin(t)) for t in ring],a,x,y),"e5a44c/enamel"); flat(turned([(.03*k*m.cos(t)+.04*k,.1*k*m.sin(t)) for t in ring],a,x,y),"f6cf86/enamel")
def toast():
    s=[(-.28,-.26),(.28,-.26),(.28,.1),(.33,.2),(.24,.3),(-.24,.3),(-.33,.2),(-.28,.1)]
    flat(turned(s,.08,0,1.45),"a86a30/enamel"); flat(turned(s,.08,0,1.45,.88),"f0cd8c/enamel"); flat(turned([(-.2,-.2),(.22,-.12),(.16,.18),(-.1,.22)],.08,0,1.46),"f2b33a/enamel")
    for x,y in((-.06,1.5),(.08,1.42),(.02,1.58)): oval(x,y,.035,.03,"fbe09a/enamel",14)
def donut():
    oval(0,1.45,.35,.33,"d79a56/enamel",36)
    flat([((.3+.025*m.sin(i*9*m.tau/72))*m.cos(m.tau*i/72),1.46+(.285+.025*m.sin(i*9*m.tau/72))*m.sin(m.tau*i/72)) for i in range(72)],"f08fa5/enamel"); oval(0,1.45,.125,.115,"b97a3c/enamel"); oval(0,1.44,.1,.09,BACK[0])
    R.seed(3)
    for i in range(18): a=m.tau*i/18; r=.19+.05*R.random(); flat(turned([(-.028,-.008),(.028,-.008),(.028,.008),(-.028,.008)],R.random()*PI,r*m.cos(a),1.455+r*m.sin(a)*.95),["fff4d6/enamel","4fb3a2/enamel","f4c542/enamel"][i%3])
def muffin():
    flat([(-.16,1.16),(.16,1.16),(.23,1.44),(-.23,1.44)],"5b7fb0/enamel")
    for s in(-2,-1,0,1,2): flat([(s*.066-.012,1.16),(s*.066+.012,1.16),(s*.092+.016,1.44),(s*.092-.016,1.44)],"8fb0d8/enamel")
    for x,y,r in((-.15,1.5,.14),(.15,1.5,.14),(0,1.58,.19)): oval(x,y,r,r*.85,"c98a4b/enamel")
    for x,y in((-.16,1.53),(.04,1.63),(.16,1.49),(-.04,1.5),(-.08,1.66)): oval(x,y,.03,.027,"3b3a6b/enamel",14)
def torte():
    flat([(-.33,1.2),(.33,1.3),(.33,1.56),(-.33,1.5)],"f5dcb5/enamel")
    for k,c in((.28,"c2364f/enamel"),(.62,"c2364f/enamel")): flat([(-.33,1.2+.3*k),(.33,1.3+.26*k),(.33,1.34+.26*k),(-.33,1.245+.3*k)],c)
    flat([(-.33,1.5),(.33,1.56),(.33,1.63),(-.05,1.72),(-.33,1.56)],"fff3e4/enamel")
    for x,y in((.05,1.69),(.2,1.67),(.13,1.74)): oval(x,y,.05,.05,"c2364f/enamel",18); oval(x-.015,y+.018,.012,.01,"f3a3ad/enamel",10)
def brot():
    flat(turned([(.36*m.cos(t),.2*m.sin(t)) for t in [m.tau*j/32 for j in range(32)]],.35,0,1.45),"b87334/enamel")
    for i in(-1,0,1): flat(turned([(i*.17-.05,-.12),(i*.17-.01,-.12),(i*.17+.07,.12),(i*.17+.02,.12)],.35,0,1.45),"efcf96/enamel")
def waffel():
    for a in range(5):
        b=m.tau*a/5+PI/2; oval(.15*m.cos(b),1.44+.15*m.sin(b),.17,.17,"d8963f/enamel",24)
    for a in range(5):
        b=m.tau*a/5+PI/2
        for x,y in((-.05,.0),(.05,0),(0,.07)): p=turned([(x,y)],b-PI/2,.18*m.cos(b),1.44+.18*m.sin(b))[0]; flat(turned([(-.03,-.03),(.03,-.03),(.03,.03),(-.03,.03)],b,*p),"a9651f/enamel")
    oval(0,1.5,.1,.08,"fffaf0/enamel"); oval(.01,1.55,.04,.04,"c2364f/enamel",16)
def eis():
    flat([(0,1.08),(.15,1.46),(-.15,1.46)],"d99a4e/enamel")
    for i in range(3): flat([(-.13+.06*i,1.44-.0),(-.11+.06*i,1.44),(.02+.045*i,1.16+.1*i),(.005+.045*i,1.15+.1*i)],"b0702c/enamel")
    oval(0,1.52,.19,.16,"fff4e0/enamel"); oval(0,1.72,.15,.14,"8a5638/enamel"); oval(.03,1.87,.04,.04,"c2364f/enamel",16)
def shake():
    flat([(.02,1.7),(.06,1.7),(.14,1.96),(.1,1.96)],"d9573b/enamel"); oval(0,1.72,.2,.13,"fffaf0/enamel"); flat([(-.14,1.12),(.14,1.12),(.21,1.7),(-.21,1.7)],"f3b6c0/enamel"); flat([(-.155,1.24),(.155,1.24),(.166,1.33),(-.166,1.33)],"fff0ee/enamel"); oval(-.03,1.86,.045,.045,"c2364f/enamel",16)
def panino():
    flat(turned([(-.36,-.12),(.36,-.12),(.36,-.02),(-.36,-.02)],.1,0,1.45),"c98742/enamel"); flat(turned([(-.38,-.03),(-.2,-.07),(0,-.02),(.2,-.07),(.38,-.03),(.38,.03),(-.38,.03)],.1,0,1.45),"6fa458/enamel"); flat(turned([(-.35,.0),(.35,.0),(.35,.06),(-.35,.06)],.1,0,1.45),"d9473c/enamel"); flat(turned([(-.37,.05),(.37,.05),(.37,.09),(-.37,.09)],.1,0,1.45),"f6c84c/enamel")
    flat(turned([(-.36,.08),(.36,.08)]+[(.36*m.cos(t),.1+.17*m.sin(t)) for t in [PI*j/16 for j in range(17)]],.1,0,1.45),"dd9d52/enamel")
    for i in(-1,0,1): flat(turned([(i*.16-.05,.12),(i*.16-.02,.12),(i*.16+.05,.23),(i*.16+.02,.23)],.1,0,1.45),"9a5a22/enamel")
WORK=dict(Espresso=(espresso,"ESPRESSO","c94f35"),Latte=(latte,"LATTE","2f7f8c"),Croissant=(croissant,"CROISSANT","2c5f8a"),Toast=(toast,"TOAST","3f7d5a"),Donut=(donut,"DONUTS","3b8f93"),Muffin=(muffin,"MUFFINS","e0a13a"),
    Torte=(torte,"TORTE","4b7f6d"),Brot=(brot,"FRISCHES BROT","7a2f3d"),Waffel=(waffel,"WAFFELN","4a4f8c"),Eis=(eis,"EIS","e27d8c"),Shake=(shake,"SHAKES","2f8f7a"),Panino=(panino,"PANINI","35597d"))
def poster(name):
    art,title,back=WORK[name]; BACK[0]=back+"/enamel"
    for s in(0,PI):
        n[0]=0
        with at(0,0,0,s):
            box(0,1.36,.096,1.06,1.77,.008,BACK[0],.002); light=mix(back,.16)
            for i in range(0,16,2): a,b_=m.tau*i/16,m.tau*(i+1)/16; flat(clip([(0,1.45),(2*m.cos(a),1.45+2*m.sin(a)),(2*m.cos(b_),1.45+2*m.sin(b_))]),light)
            oval(0,1.45,.43,.43,mix(back,.34),40); art(); rect(0,.82,1.06,.3,CREAM); words(title,.82,.17 if len(title)<8 else (.135 if len(title)<11 else .098),INK)
def mix(c,t): return "".join("%02x"%round(int(c[i:i+2],16)+(255-int(c[i:i+2],16))*t) for i in(0,2,4))+"/enamel"
def clip(p,x=.52,y0=.49,y1=2.235):       # Rays end at the edge of the sheet
    for ax,lim,sg in((0,x,1),(0,-x,-1),(1,y1,1),(1,y0,-1)):
        q=[]
        for a,b_ in zip(p,p[1:]+p[:1]):
            ia,ib=sg*a[ax]<=sg*lim,sg*b_[ax]<=sg*lim
            if ia: q.append(a)
            if ia!=ib: t=(lim-a[ax])/(b_[ax]-a[ax]); q.append((a[0]+(b_[0]-a[0])*t,a[1]+(b_[1]-a[1])*t))
        p=q
        if not p: break
    return p
def strip(k):
    for s in(0,PI):
        n[0]=40
        with at(0,0,0,s): rect(0,.57,1.06,.19,GREEN); words(["KIEZ/KAFFEE · HEUTE","KIEZ/KAFFEE · MORGENS","KIEZ/KAFFEE · SA UND SO"][k],.57,.066,"ffe9c4/enamel")
if __name__=="__main__":
    M={**{"Plakat"+k:(lambda k=k:poster(k)) for k in WORK},**{"Plakatstreifen%d"%k:(lambda k=k:strip(k)) for k in range(3)}}
    for k in [a for a in sys.argv[1:] if not a.startswith("-")] or M: M[k](); save(k)
