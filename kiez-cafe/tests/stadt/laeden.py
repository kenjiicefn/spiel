"""Shops of the quarter: market halls, depot, deli, department stores, bus and
van fittings, parking bays, square furniture, water, glass, rain. Metres.
Run: KIEZ_OUT=/tmp/barista python laeden.py [Name ...], then bausatz_import.gd."""
import sys, os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from bausatz import *
import bausatz
from strasse import IRON,BRASS,STONE,CREAM,WOOD,SOIL,R,pot,leafs,flower,blade,shade,lathe_z
PI=m.pi
_shade=shade
def shade(c,f): return _shade(c,round(f*40)/40)   # a model holds 256 tones at most
STEEL,INK,LIGHT="b4c1be/metal","222729/enamel","fff3d3/lamp"
OAK,GREEN,WHITE,GOLD="b38354/wood","234c43/enamel","fff3dd/enamel","dbab63/metal"
def rod(a,c,w,tone,n=8): tube([a,c],w/2,tone,n)
def pole(x,y,z,w,h,tone,n=14): lathe(x,y-h/2,z,[(0,0),(w/2-.003,0),(w/2,.003),(w/2,h-.003),(w/2-.003,h),(0,h)],tone,n)
def say(word,x,y,z,size,turn=0,c="ffedc5/enamel",deep=.01):
    with at(x,y,z,turn): text(word,0,0,0,size,c,deep)
def lightbar(x,y,z,w,d): box(x,y+.02,z,w+.05,.05,d+.05,"dfe3df/enamel",.01); box(x,y-.012,z,w,.02,d,LIGHT,.004)
def panel(x,y,z,w,h,d,c,rim=BRASS):
    """Sign board with a thin metal border on both faces."""
    box(x,y,z,w,h,d,c,.012)
    for s in(-1,1):
        for q in(-1,1):
            box(x,y+q*(h/2-.028),z+s*d/2,w-.04,.008,.006,rim,0); box(x+q*(w/2-.028),y,z+s*d/2,.008,h-.05,.006,rim,0)
def slats(n,x0,dx,y,z,w,h,d,c=OAK):
    for i in range(n): box(x0+i*dx,y,z,w,h,d,c,.006)
def tiles(x0,x1,z0,z1,y,step,a,c,r=.004):
    nx,nz=round((x1-x0)/step),round((z1-z0)/step); w,d=(x1-x0)/nx,(z1-z0)/nz
    box((x0+x1)/2,y-.03,(z0+z1)/2,x1-x0,.03,z1-z0,"857a6b/stone",0)
    for i in range(nx):
        for j in range(nz): box(x0+(i+.5)*w,y-.012,z0+(j+.5)*d,w-.008,.024,d-.008,shade([a,c][(i+j)%2],R.uniform(.97,1.03))+"/stone",r)

# ------------------------------------------------------------ market halls, front at -z
def marktladen(k=0):
    """One front for all three, inside each trade has a room of its own."""
    T="T/enamel"
    box(0,4.0,0,9.86,.2,9.6,"8b8d88/stone",.02); box(0,3.88,0,9.6,.04,9.3,["ece6d8/plaster","2b2d2c/enamel","f4f1e8/plaster"][k],0)
    for s in(-1,1): box(s*4.9,4.12,0,.12,.14,9.6,"cabeaa/stone",.015)
    box(0,4.12,-4.76,9.9,.14,.12,"cabeaa/stone",.015)
    # Fascia with frame, frieze and cornice.
    box(0,3.45,-4.69,9.76,1.02,.16,"T/wood",.015); box(0,3.98,-4.72,9.92,.09,.3,"T/wood",.03); box(0,2.96,-4.74,9.8,.07,.26,"T/wood",.02)
    for y in(3.1,3.82): box(0,y,-4.785,9.4,.02,.014,BRASS,.003)
    for x in(-4.7,-2.35,2.35,4.7): box(x,3.46,-4.785,.16,.74,.03,"S/wood",.01)
    for s in(-1,1):
        box(s*4.83,1.95,0,.12,3.9,9.4,"dbcbb3/plaster",0); box(s*4.755,.11,0,.03,.2,9.3,"8a5a37/wood",.008); box(s*4.755,1.18,0,.03,.05,9.3,"8a5a37/wood",.008)
        # Panelled riser below the shop window.
        box(s*3,.217,-4.65,3.58,.4,.18,"T/wood",.014); box(s*3,.44,-4.65,3.62,.05,.26,"T/wood",.014)
        for i in range(4): box(s*3-1.31+i*.875,.21,-4.745,.74,.24,.014,"S/wood",.006)
        lightbar(s*2.85,3.73,0,.25,7.83); box(s*2.99,2.955,-4.86,3.6,.03,.1,LIGHT,.004)
        # Striped shop awning with scallops.
        for i in range(15):
            u=s*2.85+(i-7)*.239; c="T/cloth" if i%2 else "f0e6d2/cloth"
            P=[(2.965,-4.6),(2.88,-4.95),(2.70,-5.41)]; vs=[]
            for y,z in P: vs+=[(u-.12,y,z),(u+.12,y,z)]
            e=[(u-.12+.24*k/5,2.565-.035*m.sin(PI*k/5),-5.425) for k in range(6)]
            add(vs+e,[(0,1,3,2),(2,3,5,4),(4,5,11,10,9,8,7,6)],c)
        tube([(s*2.85-1.8,2.70,-5.41),(s*2.85+1.8,2.70,-5.41)],.013,IRON,6)
        for x in(-1.7,1.7): tube([(s*2.85+x,2.5,-4.78),(s*2.85+x,2.66,-5.38)],.011,IRON,6)
    for j in range(3): lightbar(0,3.75,-3+j*2.7,1.81,.175); [rod((e*.8,3.77,-3+j*2.7),(e*.8,3.87,-3+j*2.7),.012,STEEL,5) for e in(-1,1)]
    # Pickup board on two cables.
    for s in(-1,1): rod((s*.99,2.83,-4.87),(s*.99,2.97,-4.87),.014,BRASS,6)
    box(0,2.695,-4.87,2.33,.293,.074,"183631/enamel",.02); box(0,2.555,-4.87,2.2,.012,.08,"ffdda3/lamp",.002); say("ABHOLUNG  /  OHNE GEBÜHR",0,2.7,-4.911,.115,PI)
    box(0,-.04,0,9.64,.07,9.36,"857a6b/stone",0); box(0,1.95,4.68,9.65,3.9,.12,"T/enamel",0)
    [hofstube,roeststube,backstube][k]()
    for s in [(-1,1),(-1,),(1,)][k]:
        for j in range(3):
            h=1.33+j*.46; box(s*2.55,h-.12,4.41,2.16,.045,.36,WOOD,.01)
            for e in(-.9,0,.9): prism_z(s*2.55+e,h-.145,4.59)
    # Counter fittings: cutting tray, rails and stacked baskets.
    y=1.041; z=2.86
    box(.975,y+.021,z,1.76,.042,.65,IRON,.015)
    for s in(-1,1): rod((.1,y+.058,z+s*.34),(1.87,y+.058,z+s*.34),.03,STEEL); rod((.98+s*.88,y+.05,z-.33),(.98+s*.88,y+.05,z+.33),.03,STEEL)
    for i in range(6):
        b0=y+.018+i*.041
        for s in(-1,1): box(-1.43+s*.25,b0,z,.014,.17,.34,"T/enamel",.004); box(-1.43,b0,z+s*.172,.49,.17,.014,"T/enamel",.004)
        box(-1.43,b0-.08,z,.49,.012,.33,"T/enamel",.003); box(-1.43,b0+.09,z-.176,.53,.022,.02,IRON,.005); box(-1.43,b0+.09,z+.176,.53,.022,.02,IRON,.005)
def wandflaeche(f):
    """f(u) draws on both side walls, local plane z=0 faces the aisle, u is the side."""
    for s in(-1,1):
        with at(s*4.768,0,0,-s*PI/2): f(s)
def kachel(x,y,z,w,h,d,c,r=.006,face=1):
    """Visible front of a tile or brick, the back stays open."""
    X,Y,Z=w/2,h/2,d/2
    vs=[(sx*X,sy*Y,-face*Z) for sx,sy in((-1,-1),(1,-1),(1,1),(-1,1))]+[(sx*(X-r),sy*(Y-r),face*Z) for sx,sy in((-1,-1),(1,-1),(1,1),(-1,1))]
    f=[(4,5,6,7)]+[(i,(i+1)%4,4+(i+1)%4,4+i) for i in range(4)]
    with at(x,y,z): add(vs,f if face>0 else [q[::-1] for q in f],c)
def hofstube():
    """Orchard: a barn with whitewashed boards, oak posts and brick paving."""
    for i in range(32):
        for j in range(17):
            a=-4.8+j*.6-(i%2)*.3; e=min(4.76,a+.6); a=max(-4.76,a)
            if e-a>.05: box((a+e)/2,.006,-4.62+(i+.5)*.289,e-a-.008,.024,.281,shade("b0674a",R.uniform(.84,1.1))+"/stone",.004)
    def wand(s):
        for i in range(12): box(0,.33+i*.3,.008,9.3,.288,.03,shade("efe9da",R.uniform(.93,1.02))+"/wood",.01)
        for i in range(5): box(-4.5+i*2.25,1.95,.03,.17,3.85,.06,OAK,.014)
    wandflaeche(wand)
    for i in range(5):
        z=-4.2+i*2.1; box(0,3.66,z,9.5,.24,.2,OAK,.02)
        for s in(-1,1): tube([(s*4.7,2.95,z),(s*3.95,3.6,z)],.07,OAK,8)
        # Herbs and maize dry on the beams.
        for q in range(7):
            if (i+q)%2: continue
            x=-3.9+q*1.3; rod((x,3.54,z),(x,3.36,z),.01,"d9b98a/cloth",5)
            for n in range(9): a=n*.7; tube([(x,3.38,z),(x+.1*m.cos(a),3.13,z+.1*m.sin(a))],.013,["6f8f4a/plaster","8a6fa0/plaster","d9a441/plaster"][(i+q//2)%3],5)
    slats(42,-4.7,.229,1.9,4.6,.215,3.8,.03,"efe9da/wood"); box(0,1.24,4.57,9.6,.07,.06,OAK,.01)
    # Board behind the shop name, a picking ladder and two baskets on hooks.
    box(0,2.77,4.562,2.3,.46,.045,"234c43/wood",.014)
    for q in(-1,1): box(0,2.77+q*.195,4.538,2.2,.012,.006,BRASS,0); [ball(q*1.08,2.77+e*.15,4.538,.014,.014,.008,BRASS,8,5) for e in(-1,1)]
    with at(-4.28,0,4.49):
        for q in(-1,1): tube([(q*.24,.02,0),(q*.13,2.3,0)],.026,OAK,8)
        for i in range(8): y=.24+i*.27; w=.24-.11*y/2.3; rod((-w,y,0),(w,y,0),.032,"b98a5c/wood",8)
        rod((0,2.1,.05),(0,2.1,-.03),.02,IRON,6)
    for k,(x,y,c) in enumerate(((-3.3,.62,"c89a5e"),(3.35,.62,"b98448"))):
        with at(x,y,4.36):
            rod((0,.36,.16),(0,.36,-.03),.016,IRON,6)
            lathe(0,-.2,0,[(0,0),(.11,0),(.135,.02),(.165,.2),(.17,.23),(.15,.23),(.145,.2),(.12,.03),(0,.03)],c+"/wood",22)
            for r in range(6): lathe(0,-.18+r*.034,0,[(.136+.006*r,0),(.15+.006*r,.01),(.136+.006*r,.022)],shade(c,.86+.22*(r%2))+"/wood",22)
            tube([(.155*m.cos(PI*t/8),.02+.34*m.sin(PI*t/8),0) for t in range(9)],.012,OAK,7)
            for i in range(7): a=i*2.4; q=.09 if i else 0; ball(q*m.cos(a),.035+(.03 if not i else 0),q*m.sin(a),.046,.043,.046,["c33f34","d9a62f","8fae46"][(i+k)%3]+"/enamel",12,8)
    for s in(-1,1):   # Half barrels and a wheelbarrow wheel for the back wall
        with at(s*.0+ s*3.9,2.98,4.55,0,PI/2): lathe(0,0,0,[(.34,-.03),(.4,-.03),(.4,.03),(.34,.03),(.34,-.03)],OAK,30); lathe(0,0,0,[(0,-.05),(.07,-.05),(.07,.05),(0,.05)],IRON,16); [rod((0,0,0),(.36*m.cos(q*PI/4),0,.36*m.sin(q*PI/4)),.04,OAK,8) for q in range(8)]
def scheibe_z(x,y,z,r,d,c,n=20):
    with at(x,y,z,0,PI/2): lathe(0,0,0,[(0,-d/2),(r,-d/2),(r,d/2),(0,d/2)],c,n)
def roeststube():
    """Roastery: bare brick, dark ceiling with ducts and a big copper drum."""
    tiles(-4.78,4.78,-4.62,4.62,.018,1.55,"5a5854","625f5a",.003)
    def wand(s):
        for j in range(23):
            for i in range(31):
                x=-4.6+i*.305+.15*(j%2)
                if x>4.6: continue
                kachel(x,.16+j*.166,.006,.292,.153,.03,shade("8f4a38",[.72,.86,.95,1.04,1.15][(i*7+j*3)%5])+"/stone",.007)
    wandflaeche(wand)
    for j in range(23):
        for i in range(32):
            x=-4.65+i*.305+.15*(j%2)
            if x<4.7: kachel(x,.16+j*.166,4.6,.292,.153,.03,shade("8f4a38",[.72,.86,.95,1.04,1.15][(i*5+j*3)%5])+"/stone",.007,-1)
    for x in(-1.35,1.35): tube([(x,3.62,-4.5),(x,3.62,4.5)],.14,"b5bcb8/metal",18); [scheibe_z(x,3.62,-4.2+q*1.2,.152,.04,IRON,18) for q in range(8)]
    for x in(-4.3,4.3): tube([(x,3.7,-4.5),(x,3.7,4.55)],.045,"b87546/metal",10)
    # Drum roaster with cooling tray behind the counter.
    with at(2.75,0,4.08):
        box(0,.42,.1,1.1,.84,.7,"2b2d2c/enamel",.03); tube([(-.62,1.28,.1),(.62,1.28,.1)],.44,"b87546/metal",34)
        for s in(-1,1): tube([(s*.6,1.28,.1),(s*.68,1.28,.1)],.47,IRON,34); [ball(s*.69,1.28+.38*m.cos(q*PI/5),.1+.38*m.sin(q*PI/5),.02,.02,.02,BRASS,8,5) for q in range(10)]
        lathe(-.1,1.66,.1,[(.1,0),(.12,.1),(.32,.42),(.34,.5),(.3,.5),(0,.2)],"b87546/metal",30); lathe(-.1,1.98,.1,[(.25,0),(0,.03)],"4a2b1a/plaster",20)
        tube([(.45,1.68,.16),(.45,2.5,.16),(.45,3.1,.3),(.45,3.62,.3)],.085,"b5bcb8/metal",16)
        lathe(-1.02,.62,-.02,[(0,0),(.4,0),(.42,.02),(.42,.15),(.39,.15),(.39,.04),(0,.04)],"b87546/metal",36); lathe(-1.02,.72,-.02,[(.385,0),(0,.02)],"5a3320/plaster",28); rod((-1.02,.0,-.02),(-1.02,.64,-.02),.09,IRON,12)
        for q in range(70): a=q*2.4; rr=.36*m.sqrt(q/70); ball(-1.02+rr*m.cos(a),.738,-.02+rr*m.sin(a),.017,.01,.012,["4a2b1a","5f3a22","3a2013"][q%3]+"/plaster",6,4)
        scheibe_z(.3,1.28,-.36,.13,.05,IRON,26); scheibe_z(.3,1.28,-.385,.1,.02,"ffb25a/lamp",24)
        for q in range(3): scheibe_z(-.3+q*.13,.66,-.26,.035,.03,["d9573f/enamel",BRASS,STEEL][q],14)
def backstube():
    """Bakery: glazed tiles with a blue band, chequered floor and a brick oven."""
    tiles(-4.78,4.78,-4.62,4.62,.018,.48,"3c4a52","e9e4d6",0)
    def fliese(x,y,z,i,j,face=1): kachel(x,y,z,.196,.196,.03,("3f6f8a" if j in(7,9) else ("dfe9e6" if (i*3+j)%7==0 else "f5f1e6"))+"/enamel",.006,face)
    def wand(s):
        for j in range(18):
            for i in range(46): fliese(-4.5+i*.2,.28+j*.2,.006,i,j)
    wandflaeche(wand)
    for j in range(18):
        for i in range(47):
            x=-4.6+i*.2
            if not(-4.0<x<-1.3 and .2<.28+j*.2<2.95): fliese(x,.28+j*.2,4.6,i,j,-1)
    for i in range(7): box(0,3.78,-3.9+i*1.3,9.5,.15,.13,"c99a63/wood",.014)
    box(.3,2.77,4.57,2.9,.56,.035,"2f566c/enamel",.01); [box(.3,2.77+q*.25,4.55,2.74,.012,.008,BRASS,0) for q in(-1,1)]
    with at(-2.65,0,4.5):
        for j in range(18):
            for i in range(10):
                x=-1.26+i*.28+.14*(j%2); y=.1+j*.16
                if x>1.32 or (abs(x)<.72 and .95<y<1.15+.72*m.sqrt(max(0,1-(x/.74)**2))): continue
                box(x,y,0,.268,.148,.24,shade("b5694a",[.82,.94,1.02,1.12][(i*3+j*5)%4])+"/stone",.01)
        for q in range(13):   # Arch stones
            a=PI*q/12; 
            with at(.78*m.cos(a),1.14+.74*m.sin(a),-.14,0,0,a-PI/2): box(0,0,0,.18,.2,.12,shade("cbb592",R.uniform(.92,1.05))+"/stone",.014)
        box(0,1.4,.06,1.44,1.2,.02,"2a1712/plaster",0); ball(0,1.02,-.02,.6,.16,.05,"ff8a3a/lamp",24,10); ball(.15,1.05,-.05,.3,.2,.03,"ffc864/lamp",18,8)
        box(0,.93,-.16,1.9,.09,.4,"cbb592/stone",.02); [ball(-.55+q*.37,1.06,-.22,.15,.085,.1,shade("b87338",R.uniform(.9,1.1))+"/plaster",16,8) for q in range(4)]
        box(0,2.9,-.08,2.9,.1,.34,"c99a63/wood",.02); [lathe(-1.1+q*.44,2.95,-.1,[(0,0),(.1,0),(.13,.12),(.12,.2),(.1,.2),(0,.04)],["3f6f8a","f5f1e6","d9a441"][q%3]+"/enamel",20) for q in range(6)]
        tube([(1.5,.05,-.3),(1.36,2.3,-.1)],.02,"c99a63/wood",8); box(1.35,2.5,-.08,.26,.42,.02,"c99a63/wood",.01,0,0,.06)
def prism_z(x,y,z):
    vs=[(x+s*.014,y-h,z-d) for s in(-1,1) for h,d in((0,0),(0,.28),(.03,.28),(.2,.03),(.2,0))]
    add(vs,[(0,1,2,3,4),(9,8,7,6,5)]+[(i,5+i,5+(i+1)%5,(i+1)%5) for i in range(5)],IRON)
def marktbild(k,n):
    """Oak framed relief of the trade, x -1 to 1, y -.55 to .55, standing out towards +z."""
    ground=[["b9cdaa","efcf9a","dfb79c"],["e3c7a2","b9cdbb","d9a58c"],["f0d9a4","c9d3bd","e0b795"]][k][n]
    W="8a5a37/wood"; Gn="4c7d52/enamel"; C="f3e6cb/enamel"; D="203a38/enamel"; Rr="b9573f/enamel"; Gd="dcab57/metal"
    box(0,0,.012,2.1,1.2,.024,W,.008); box(0,0,.026,1.98,1.08,.008,ground+"/plaster",0)
    for q in(-1,1): box(0,q*.572,.034,2.1,.055,.03,W,.008); box(q*1.022,0,.034,.055,1.2,.03,W,.008)
    def disc(x,y,r,c,z=.03,d=.014):
        with at(x,y,z,0,PI/2): lathe(0,0,0,[(0,0),(r,0),(r,d-.003),(r-.003,d),(0,d)],c,36)
    def dome(x,y,rx,ry,c,rz=.05): ball(x,y,.03,rx,ry,rz,c,26,13)
    def leaf(x,y,a,l,c=Gn,z=.034):
        with at(x,y,z,0,0,a): prism([(0,0),(l*.3,-l*.2),(l*.7,-l*.14),(l,0),(l*.7,l*.14),(l*.3,l*.2)],0,.014,c); tube([(0,0,.016),(l*.9,0,.016)],.005,C,4)
    def cane(p,c,w=.014): tube([(x,y,.045) for x,y in p],w,c,7)
    disc([-.45,.5,0][n],.02,.44,shade(ground,1.1)+"/plaster",.028,.008)
    if k==0 and n==0:
        for x,y,c in((-.5,-.08,"c8442f"),(.1,.04,"d9593a"),(.6,-.12,"a9bf4a")): dome(x-.055,y,.17,.2,c+"/enamel"); dome(x+.055,y,.17,.2,c+"/enamel"); cane([(x,y+.17),(x+.03,y+.31)],W); leaf(x+.02,y+.24,.5,.24)
    elif k==0 and n==1:
        for x,y,c in((-.52,-.02,"d7c04b"),(.02,-.08,"a9b94c"),(.55,.02,"d9b244")): dome(x,y-.1,.19,.19,c+"/enamel"); dome(x,y+.1,.115,.18,c+"/enamel"); cane([(x,y+.26),(x-.03,y+.39)],W); leaf(x,y+.29,2.5,.22)
    elif k==0:
        for x,y,r,c in((-.45,.04,.3,"e58a2e"),(.38,-.04,.33,"e8c23c")):
            disc(x,y,r,c+"/enamel",.032,.03); disc(x,y,r-.03,C,.062,.006)
            for i in range(9):
                a=m.tau*i/9; b0=m.tau/9*.42; q=r-.055; prism([(x+.04*m.cos(a),y+.04*m.sin(a))]+[(x+q*m.cos(a+e),y+q*m.sin(a+e)) for e in(-b0,-b0/2,0,b0/2,b0)],.068,.08,shade(c,1.08)+"/enamel")
        leaf(-.2,.26,.5,.3); leaf(.68,.22,.9,.28); leaf(-.02,-.36,.1,.3)
    elif k==1 and n==0:
        for i,(x,y,a) in enumerate(((-.52,.1,.5),(-.1,-.18,-.4),(.3,.16,.9),(.68,-.14,.2),(-.72,-.26,1.2),(.02,.3,-.2))):
            with at(x,y,.03,0,0,a): ball(0,0,0,.2,.13,.055,["6d3d23","7f4a2b"][i%2]+"/enamel",22,11); tube([(-.18,0,.03),(-.08,.022,.056),(.03,-.02,.062),(.17,.006,.034)],.011,"3c2014/enamel",7)
    elif k==1 and n==1:
        prism([(-.3,.12),(-.22,-.24),(.22,-.24),(.3,.12)],.034,.09,Rr); disc(0,.12,.001,C); box(0,.12,.062,.64,.03,.07,C,.01); tube([(.27,.05,.06),(.43,.03,.06),(.41,-.12,.06),(.24,-.15,.06)],.024,Rr,9); box(0,-.27,.06,.8,.035,.07,C,.012)
        for x in(-.13,0,.13): cane([(x,.2),(x+.05,.28),(x-.03,.36),(x+.03,.46)],C,.012)
        leaf(-.8,-.3,.9,.34); leaf(-.74,-.32,1.6,.3); leaf(.76,-.32,1.3,.34); leaf(.8,-.32,2.1,.28)
    elif k==1:
        box(-.3,-.26,.06,.5,.36,.07,W,.02); box(-.3,-.24,.1,.16,.05,.02,Gd,.01); prism([(-.52,-.05),(-.08,-.05),(-.16,.1),(-.44,.1)],.034,.09,D); cane([(-.3,.1),(-.3,.26),(.06,.26)],Gd,.018); ball(.08,.29,.05,.05,.05,.04,Rr,12,8)
        prism([(.3,-.42),(.82,-.42),(.86,-.02),(.74,.1),(.38,.1),(.26,-.02)],.034,.09,"c9ab78/cloth"); cane([(.36,.1),(.56,.06),(.76,.1)],W,.018); ball(.56,-.17,.09,.11,.075,.03,"6d3d23/enamel",18,9)
    elif k==2 and n==0:
        with at(-.02,-.06,.03,0,0,.12):
            ball(0,0,0,.74,.24,.07,"c98a45/enamel",34,15)
            for i in range(5): x=-.44+i*.22; tube([(x-.07,-.12,.058),(x+.01,.02,.076),(x+.08,.15,.05)],.02,"f0d3a0/enamel",7)
    elif k==2 and n==1:
        # Pretzel: one closed loop with crossed arms.
        p=[(0,-.12),(.17,.06),(.36,.2),(.5,.08),(.44,-.18),(.16,-.34),(-.16,-.34),(-.44,-.18),(-.5,.08),(-.36,.2),(-.17,.06),(0,-.12)]
        fine=[]
        for a,c in zip(p,p[1:]): fine+=[tuple(a[j]+(c[j]-a[j])*i/6 for j in(0,1)) for i in range(6)]
        fine.append(p[-1])
        for _ in range(5): fine=[fine[0]]+[tuple((fine[i-1][j]+2*fine[i][j]+fine[i+1][j])/4 for j in(0,1)) for i in range(1,len(fine)-1)]+[fine[-1]]
        tube([(x,y,.055) for x,y in fine],.062,"a65f2c/enamel",11); tube([(0,-.1,.06),(-.2,-.32,.07)],.045,"a65f2c/enamel",9); tube([(0,-.1,.065),(.2,-.32,.07)],.045,"a65f2c/enamel",9)
        for i in range(14): x,y=fine[4+i*4]; box(x+R.uniform(-.02,.02),y+R.uniform(-.02,.02),.117,.022,.016,.014,C,.003,0,0,R.uniform(0,3))
    else:
        for j,(x,l) in enumerate(((-.5,.0),(0,.14),(.5,.0))):
            cane([(x*.5,-.5),(x*.9,-.1),(x,.12+l)],Gd,.011)
            for i in range(6):
                y=-.02+l+i*.075
                for s in(-1,1):
                    with at(x+s*.045,y,.045,0,0,PI/2-s*.5): ball(0,0,0,.062,.027,.024,"e0b04c/enamel",12,7)
            ball(x,.45+l*.6,.045,.026,.06,.022,"e0b04c/enamel",10,7)
        box(0,-.32,.06,.42,.05,.05,Rr,.012)

def markttitel(word):
    # The shop front carries its board 4.5 cm ahead of the fascia, at z -4.845.
    say(word,0,3.46,-4.85,.42,PI,c="fff0cf/lamp",deep=.035); say(word,0,2.77,4.6,.25,PI,deep=.02)
    # Trade pictures above the wall shelves and a picture rail.
    for s in(-1,1):
        box(s*4.752,3.58,0,.03,.05,9.2,"8a5a37/wood",.008); box(s*4.752,2.13,0,.03,.05,9.2,"8a5a37/wood",.008)
        for n in range(3):
            with at(s*4.765,2.86,(n-1)*2.75,-s*PI/2): marktbild(TITLES.index(word),n if s>0 else 2-n)
def saftkarton():
    """Gable top carton, label side to +z."""
    w,d,h=.19,.15,.225
    box(0,h/2,0,w,h,d,"T/enamel",.004); box(0,h*.42,d/2+.001,w-.03,h*.6,.002,"f5ead6/enamel",0)
    vs=[(-w/2,h,-d/2),(w/2,h,-d/2),(w/2,h,d/2),(-w/2,h,d/2),(-w/2+.004,h+.055,-.004),(w/2-.004,h+.055,-.004),(w/2-.004,h+.055,.004),(-w/2+.004,h+.055,.004)]
    add(vs,[(3,2,6,7),(1,0,4,5),(0,3,7,4),(2,1,5,6)],"f5ead6/enamel"); box(0,h+.067,0,w-.01,.026,.008,"f5ead6/enamel",.002)
    with at(.0,h+.03,.045,0,m.radians(52)): lathe(0,0,0,[(.017,0),(.017,.014),(.014,.017),(0,.017)],"T/enamel",12)
    ball(0,h*.48,d/2+.003,.042,.042,.006,"e8923a/enamel",12,6); blade((.01,h*.48+.038,d/2+.006),.5,-.5,.045,.03,"4f7a3a/enamel"); box(0,h*.17,d/2+.003,.1,.012,.002,"S/enamel",0); box(0,h*.72,d/2+.003,.12,.02,.002,"T/enamel",0)
def vorratsglas():
    lathe(0,0,0,[(0,0),(.075,0),(.084,.012),(.084,.2),(.07,.232),(.07,.24),(0,.24)],"T/enamel",16); lathe(0,.06,0,[(.0855,0),(.0855,.1)],"f5ead6/enamel",16); lathe(0,.24,0,[(.076,0),(.08,.006),(.08,.034),(.07,.042),(0,.042)],BRASS,16)
    ball(0,.11,-.085,.022,.032,.005,"5a3320/enamel",9,5); box(0,.075,-.0865,.06,.008,.003,"5a3320/enamel",0)
def etikett(c="f5ead6"):
    """Oval paper label on the -z side of a jar."""
    with at(0,.115,-.0835,0,-PI/2): lathe(0,0,0,[(.052,0),(.052,.004),(.049,.005),(0,.005)],c+"/enamel",22); lathe(0,.005,0,[(.046,0),(.044,.0008),(.042,0)],"9a6a35/enamel",22)
def marmeladenglas(j):
    """Jam of the orchard: 0 strawberry, 1 orange, 2 plum. Checked cloth over the lid, tied with string."""
    jam,cloth_=[("a3222a","c23b3b"),("d9781f","4f7d54"),("4a2240","4a6590")][j]; n=20
    lathe(0,0,0,[(0,0),(.074,0),(.083,.014),(.085,.05),(.085,.15),(.079,.19),(.064,.212)],jam+"/enamel",n); lathe(0,.212,0,[(.064,0),(.062,.014),(.062,.03)],"dfe9e6/enamel",n); etikett()
    rings=[(0,.262),(.03,.261),(.056,.256),(.07,.246),(.071,.226),(.082,.212),(.096,.196)]
    for i in range(n):
        for k in range(6):
            q=[]
            for e,(r,y) in((i,rings[k]),(i+1,rings[k]),(i+1,rings[k+1]),(i,rings[k+1])): w=r*(1+.07*(e%2)) if y<.2 else r; q.append((w*m.sin(e*m.tau/n),y+(.006*(e%2) if y<.2 else 0),w*m.cos(e*m.tau/n)))
            b=(i%2)+(k%2); add(q if k else [q[0],q[2],q[3]],[(3,2,1,0) if k else (2,1,0)],["f5ead6",shade(cloth_,1.25),cloth_][b]+"/cloth")
    lathe(0,.224,0,[(.071,-.004),(.076,0),(.071,.004)],"c9a86a/cloth",n)
    with at(.0,.112,-.09):
        if j==0:
            prism([(0,-.03),(.02,-.006),(.022,.01),(.012,.018),(-.012,.018),(-.022,.01),(-.02,-.006)],-.004,0,"b3202f/enamel"); [blade((0,.016,-.003),0,a,.018,.009,"4f7d37/enamel") for a in(-1.2,-.5,.5,1.2)]; [box(x,y,-.0045,.003,.005,.001,"f5d98a/enamel",0) for x,y in((-.009,.006),(.009,.006),(0,-.004),(-.006,-.014),(.006,-.013))]
        elif j==1:
            with at(0,0,0,0,-PI/2): lathe(0,0,0,[(.027,0),(.027,.004),(0,.004)],"e07f1c/enamel",18); lathe(0,.004,0,[(.023,0),(0,.0008)],"f9d9a0/enamel",18)
            for q in range(6): a=q*PI/3; prism([(.005*m.cos(a),.005*m.sin(a)),(.02*m.cos(a-.4),.02*m.sin(a-.4)),(.02*m.cos(a+.4),.02*m.sin(a+.4))],-.0058,-.0045,"ec9227/enamel")
        else:
            for x,y in((-.011,-.004),(.012,-.008)): ball(x,y,0,.014,.019,.005,"5a2c56/enamel",12,7); box(x+.004,y+.004,-.0045,.003,.014,.001,"8c5a86/enamel",0,roll=-.2)
            tube([(-.011,.014,-.002),(0,.03,-.002),(.012,.01,-.002)],.0015,"6b4128/wood",4); blade((0,.029,-.003),0,.9,.02,.01,"4f7d37/enamel")
def backglas():
    """Storage jar of the bakery with an ear of wheat, contents tinted."""
    lathe(0,0,0,[(0,0),(.075,0),(.084,.012),(.084,.19)],"T/enamel",20); lathe(0,.19,0,[(.084,0),(.082,.016),(.07,.034),(.07,.042)],"dfe9e6/enamel",20); lathe(0,.232,0,[(.0,0),(.079,0),(.082,.006),(.082,.03),(.076,.036),(0,.036)],"935c39/wood",20); lathe(0,.268,0,[(.014,0),(.012,.008),(.018,.018),(.012,.028),(0,.03)],"935c39/wood",12); etikett()
    rod((0,.08,-.089),(0,.13,-.089),.0016,"b98a3a/enamel",5); ball(0,.148,-.089,.006,.011,.003,"d9a441/enamel",8,5)
    for q in range(4):
        for e in(-1,1):
            with at(0,.106+.011*q,-.0895,0,0,e*.6): ball(0,.011,0,.0045,.01,.0025,"d9a441/enamel",7,5)
def dose():
    lathe(0,0,0,[(0,0),(.09,0),(.093,.008),(.09,.016),(.09,.24),(.093,.248),(.09,.258),(.078,.258),(.078,.25),(0,.25)],"81372b/enamel",20); lathe(0,.08,0,[(.0915,0),(.0915,.095)],"f0d7ab/enamel",20)
    for s in(0,PI):
        with at(0,.128,0,s): ball(0,0,.092,.022,.031,.005,"472c22/enamel",10,6); box(0,0,.0975,.004,.05,.002,"f0d7ab/enamel",0,roll=.4)
def milchflasche():
    lathe(0,0,0,[(0,0),(.066,0),(.072,.01),(.072,.2),(.06,.24),(.037,.28),(.035,.31),(.041,.312),(.041,.325),(0,.325)],"fff8e8/enamel",20); lathe(0,.09,0,[(.0732,0),(.0732,.095)],"315265/enamel",20); lathe(0,.322,0,[(.043,0),(.043,.022),(.036,.027),(0,.027)],"315265/enamel",16)
    ball(0,.137,.0735,.02,.028,.003,"fff8e8/enamel",9,5)
def teigrollen():
    for i in range(3):
        with at(0,.054+.092*i,0,0,PI/2):
            lathe(0,-.1,0,[(0,0),(.03,.004),(.05,0),(.05,.197),(.03,.193),(0,.197)],"edcf91/cloth",18); lathe(0,-.062,0,[(.0525,0),(.0525,.125)],"336258/enamel",18)
def endregal(kind):
    """Display cabinet at the end of a shelf row, goods towards -z."""
    box(0,.87,0,.704,1.73,.16,OAK,.01)
    for s in(-1,1): box(s*.345,.89,-.12,.03,1.75,.34,INK,.008)
    box(0,1.785,-.1,.77,.082,.5,"T/wood",.02); box(0,.06,-.1,.72,.12,.42,"T/wood",.012); box(0,1.735,-.25,.62,.012,.03,LIGHT,.002)
    for l in range(3):
        y=.27+.47*l; box(0,y,-.136,.68,.045,.31,"d1b78c/wood",.008); box(0,y+.045,-.29,.68,.075,.014,"T/enamel",.004); box(0,y+.045,-.299,.3,.045,.004,"f5ead6/enamel",0)
        for j in range(3):
            x=(j-1)*.208
            if kind=="Obst":
                for r in range(2):
                    X,Y,Z=x+.02*r,y+.1+r*.14,-.13; c=["b63727","ed982c","8ca846"][l]+"/enamel"
                    lathe(X,Y-.08,Z,[(0,.012),(.04,0),(.078,.035),(.088,.085),(.07,.135),(.03,.15),(0,.135)],c,16); tube([(X,Y+.055,Z),(X+.012,Y+.1,Z)],.005,"513729/wood",5); blade((X+.01,Y+.08,Z),.4,.1,.07,.04,"4a7238/enamel")
            elif kind=="Roest":
                with at(x,y+.025,-.136,PI): dose()
            else:
                for q in range(2):
                    Y=y+.09+.115*q; c=["b8662a","cf8a44","a8551f"][l]
                    ball(x,Y,-.136,.09,.068,.125,c+"/cloth",16,9)
                    for t in(-.06,0,.06): tube([(x-.05,Y+.058,-.136+t-.018),(x,Y+.07,-.136+t),(x+.05,Y+.058,-.136+t+.018)],.007,"f1cf96/cloth",5)

# ------------------------------------------------------------ depot, world coordinates
def poller():
    lathe(0,0,0,[(.09,0),(.09,.03),(.066,.05),(.066,.7),(.069,.705),(.069,.775),(.066,.78),(.066,.8),(.05,.835),(0,.845)],IRON,18); lathe(0,.705,0,[(.0695,0),(.0695,.07)],"e9b55f/enamel",18)
def depot():
    G,B="234c43/enamel","12483e/enamel"
    tiles(18.03,29.97,-29.9,-20.03,.006,1,"9d9888","aaa695")
    box(24,-.06,-25,12,.06,10,"8c897e/stone",0); box(24,4,-25,12.2,.2,10.18,"2a3032/enamel",.02)
    box(24,3.38,-20,12.1,1.08,.24,"12483e/wood",.02); box(24,3.38,-19.69,8.95,.73,.17,G,.03)
    for y in(3.06,3.70): box(24,y,-19.6,8.7,.018,.014,BRASS,.003)
    box(24,3.93,-19.9,12.3,.09,.5,"12483e/wood",.025); box(24,2.83,-19.9,12.2,.06,.4,"12483e/wood",.02)
    say("DEPOT  /  MARKT + MÖBEL",24,3.38,-19.6,.36,c="fff0cf/lamp",deep=.03)
    box(24,1.96,-29.89,12,3.93,.19,"16443b/enamel",0)
    for s in(-1,1):
        e=24+s*5.96; box(e,1.98,-25,.14,4,10,"eee4d0/plaster",0)
        for y in(.16,2.28,3.48): box(e-s*.092,y,-25,.07,.2,9.95,G,.012)
        for i in range(24): box(e-s*.095,1.2,-20.27-i*.405,.05,1.98,.1,OAK,.008)
        for i in range(3):
            z=-21.85-i*3.1; box(e-s*.13,2.88,z,.07,.86,2.63,G,.02); box(e-s*.168,2.53,z,.006,.02,2.4,BRASS,0); box(e-s*.168,3.23,z,.006,.02,2.4,BRASS,0)
            say(["FRISCHE","AUS DER REGION","FEINKOST"][i],e-s*.17,2.87,z,.2,-s*PI/2)
        for i in range(20): box(24+s*(1.79+i*.2),1.09,-29.754,.125,2.15,.07,OAK,.008)
        for j in range(4): box(24+s*(1.2+j*1.58),1.42,-20,.08,2.84,.1,IRON,.012)
        for i in range(16): box(24+s*(1.34+.29*i),3.37,-19.83,.11,.97,.14,OAK,.012)
        box(24+s*3.55,2.86,-19.78,4.8,.03,.1,LIGHT,.004); box(24+s*3.58,.22,-20,4.73,.44,.17,IRON,.015); box(24+s*3.58,.24,-19.91,4.5,.28,.02,"333c3e/enamel",.008)
        for y in(.47,2.71): box(24+s*3.58,y,-20,4.75,.05,.14,BRASS,.01)
        for col in(2.05,5.25):
            a=24+s*col; name=("MOLKEREI" if s<0 else "BACKSTUBE") if col<3 else ("KAFFEE" if s<0 else "FEINKOST")
            box(a,2.32,-22.5,1.02,.32,.07,G,.02); say(name,a,2.32,-22.462,.115); box(a,2.185,-22.462,.86,.01,.004,BRASS,0)
            say(name,a,2.32,-22.538,.115,PI); box(a,2.185,-22.538,.86,.01,.004,BRASS,0)
            for o in(-.32,.32): rod((a+o,2.47,-22.5),(a+o,3.9,-22.5),.012,STEEL,6)
            box(a,.91,-22.46,.79,1.79,.06,OAK,.01); box(a,1.9,-22.31,.86,.1,.4,G,.02); box(a,.04,-22.32,.84,.08,.36,INK,.01)
            for q in(-1,1): box(a+q*.415,.95,-22.33,.025,1.86,.3,OAK,.006); box(a+q*.415,.95,-22.175,.03,1.86,.012,BRASS,.003)
            for l in range(4):
                y=.112+l*.449; box(a,y,-22.31,.81,.045,.32,"39444a/enamel",.008); box(a,y+.012,-22.145,.82,.07,.014,BRASS,.003); box(a,y+.41,-22.3,.74,.016,.03,LIGHT,.003); box(a,y,-22.134,.53,.08,.012,"fff3d3/enamel",.004)
                for f in(-1,1):
                    for sec in(0,2,3,4,5): box(a+.445*f,y,-27.567+sec*.765,.014,.052,.164,"fff3d3/enamel",.003); box(a+.4535*f,y,-27.518+sec*.765,.004,.036,.05,"cc6329/enamel",0)
                    for z in(-26.64,-24.8,-22.96): box(a+.451*f,y,z,.016,.082,.39,"faf0d7/enamel",.004)
            lightbar(a,3.74,-24.76,.198,6.53)
        say("FRISCHE" if s<0 else "BACKZUTATEN",24+s*3.47,3.04,-29.79,.21)
        # Cap rail on the slats and three reliefs of the trade above the crates.
        box(24+s*3.69,2.19,-29.75,4.02,.045,.11,"8a5a37/wood",.008); box(24+s*3.69,2.222,-29.75,4.02,.014,.1,BRASS,.003)
        for j in range(3):
            with at(24+s*(2.33+j*1.21),3.46,-29.79,size=.5): marktbild(0 if s<0 else 2,j)
        for j in range(3):
            a=24+s*(2.33+j*1.21); box(a,.53,-29.25,1.14,1.03,.78,"8a5a37/wood",.012)
            for y in(.13,.35,.57,.79,1.0):
                box(a,y,-28.84,1.15,.19,.03,"a56b45/wood",.008)
                for e in(-1,1): ball(a+.5*e,y,-28.822,.012,.012,.007,STEEL,8,5)
            for e in(-1,1): box(a+e*.572,1.106,-29.25,.022,.13,.81,"97643e/wood",.006); box(a,1.102,-29.25+e*.398,1.13,.11,.02,"b47a4f/wood",.006)
    # Checkout: belt, rails, panelled front, hanging board and pendants.
    B2="12483e/wood"
    box(24,.52,-28.41,3.18,1.04,.83,B2,.02); box(24,1.04,-28.41,3.25,.06,.9,"efe5d2/stone",.018); box(24,.06,-27.98,3.1,.1,.03,INK,.004)
    box(23.08,1.081,-28.41,1.23,.03,.68,"242e31/cloth",.008)
    for k in range(17): box(22.52+.07*k,1.098,-28.41,.008,.005,.66,"515856/cloth",0)
    for e in(-1,1): box(23.08,1.112,-28.41+e*.36,1.29,.065,.03,STEEL,.008); rod((22.44 if e<0 else 23.72,1.09,-28.74),(22.44 if e<0 else 23.72,1.09,-28.08),.035,STEEL,10)
    slats(17,22.5,.185,.536,-27.984,.13,.94,.05); box(24,.985,-27.955,3.1,.025,.03,"ffe6b4/lamp",.003)
    box(23.99,.637,-27.95,2.38,.38,.05,"183631/enamel",.02); say("WOHNSTUDIO  /  MÖBEL",23.99,.637,-27.922,.14)
    say("KASSE  /  ABHOLUNG",24,2.78,-29.79,.185); say("MÖBEL AN DER KASSE",24,2.62,-29.79,.13)
    for s in(-1,1):
        rod((24+s*1.04,2.35,-28.46),(24+s*1.04,3.9,-28.46),.014,GOLD,6)
        x=24+s*1.52; rod((x,2.3,-28.36),(x,3.9,-28.36),.014,INK,6); lathe(x,2.0,-28.36,[(.26,0),(.262,.012),(.2,.1),(.09,.2),(.05,.22),(.04,.29),(0,.3)],"336258/enamel",24); lathe(x,2.0,-28.36,[(.25,.004),(.1,-.03),(0,-.04)],LIGHT,18)
    box(24,2.316,-28.46,2.39,.08,.155,INK,.015); box(24,2.27,-28.46,2.25,.016,.1,"ffdda3/lamp",.002)
    for i in range(5): x=19.6+i*2.2; box(x,3.8,-24.94,.37,.1,8.69,"6b7272/enamel",.012); box(x,3.742,-24.94,.31,.02,8.61,LIGHT,.004)
    # Plinths and hanging boards for the furniture in the window.
    for u in(19.35,20.72,27.28,28.65):
        box(u,.047,-20.71,1.33,.082,1.08,"9c6440/wood",.012); box(u,1.98,-20.46,1.32,.257,.05,INK,.015); box(u,1.87,-20.488,1.2,.008,.004,BRASS,0)
        for d in(-.48,.48): rod((u+d,2.1,-20.46),(u+d,3.85,-20.46),.01,GOLD,5)

# ------------------------------------------------------------ deli above the depot
L=4.12
def feinkost():
    g,oak,brass="193d36/enamel","935c39/wood","dbab62/metal"; st=17.09
    box(st,-.03,-19.94,1.81,.06,1.64,oak,.01); box(st,2,-29.87,1.87,4.2,.15,g,0)
    for j in range(24):
        h=(j+1)*L/24; z=-20.42-(j+.5)*7.28/24
        box(st,h-.03,z,1.8,.06,.335,oak,.012); box(st,h-.13,z+.13,1.76,.17,.03,"7b4b2e/wood",.004); box(st,h+.001,z+.158,1.78,.012,.02,brass,.003)
        if j%3==0:
            for s in(-1,1): rod((st+s*.824,h,z),(st+s*.824,h+.97,z),.028,g,8); ball(st+s*.824,h+.5,z,.024,.024,.024,brass,8,5)
    for x in(16.27,17.91): tube([(x,1.05,-20.3),(x,1.05,-20.42),(x,5.17,-27.69),(x,5.17,-27.85)],.032,brass,10); 
    for s in(-1,1): box(st+s*.88,2.0,-24.06,.05,.3,8.4,"7b4b2e/wood",.01,pitch=m.atan2(L,7.28))
    box(st,4.02,-28.82,1.91,.2,2.25,oak,.02); box(st,3.55,-20,1.85,.94,.16,g,.02); box(st,3.13,-19.915,1.7,.016,.01,brass,0); say("1. OG   ↑" if False else "1. OG",st,3.72,-19.915,.2); say("FEINKOST",st,3.42,-19.915,.2)
    prism_arrow(st+.55,3.72,-19.915)
    box(23,7.84,-25,14.1,.2,10.03,"51605c/stone",.03); box(23,7.72,-25,13.9,.04,9.9,"efe8da/plaster",0); box(23,5.94,-29.89,14,3.72,.17,"c4b498/plaster",0); box(29.94,5.94,-25,.14,3.72,10,"c4b498/plaster",0); box(18,5.94,-23.9,.14,3.72,7.8,g,0)
    for k in range(7): box(18+k*2,5.91,-20,.08,3.71,.13,g,.012)
    for y in(4.2,5.1,6.9): box(24,y,-20,12,.06,.1,g,.012)
    box(24,7.34,-19.91,12.1,.77,.24,"193d36/wood",.025); box(24,7.76,-19.86,12.3,.08,.44,"193d36/wood",.025)
    for y in(7.03,7.65): box(24,y,-19.785,11.8,.016,.012,brass,.003)
    say("DEPOT  /  FEINKOST + BARISTA",24,7.34,-19.785,.33,c="fff0cf/lamp",deep=.03)
    for j in range(40):
        c=["956a48","916348","9a6c4a","a87953"][j%4]; x=18.14+j*.296; o=(j*37%10)*.9
        cut=[-20.11,-20.11-1.2-o*.35,-20.11-4.6-o*.3,-29.89]
        for a,e in zip(cut,cut[1:]): box(x,4.112,(a+e)/2,.291,.018,a-e-.005,shade(c,R.uniform(.94,1.05))+"/wood",.003)
    for z in(-22.12,-27.14): box(24,4.1225,z,10.72,.004,.03,brass,0)
    for x in(18.64,29.36): box(x,4.1225,-24.63,.03,.004,5.02,brass,0)
    for e in(-1,1):
        x=24+e*5.835
        # The stairs arrive on the west side behind z -27.8, so the slats end there.
        n=24 if e>0 else 20; mid=-22.33-(n-1)*.1335
        for j in range(n): box(x,5.68,-22.33-j*.267,.05,3.12,.15,oak,.01)
        for y in(4.23,5.33,7.19): box(x-.045*e,y,mid,.04,.046,n*.267-.06,brass,.008)
        box(x-.064*e,6.12,mid,.07,.86,3.53,g,.02); say("KIEZ  /  FEINKOST",x-.103*e,6.12,mid,.24,-e*PI/2)
    # Door case around the arrival of the stairs.
    box(18.02,7.1,-28.83,.2,1.24,2.02,g,.02); box(18.13,6.53,-28.83,.03,.03,1.98,brass,.006); box(18.04,5.29,-27.84,.24,2.36,.1,oak,.012)
    # Stairwell: plaster over the neighbour's brick, handrail panel and pictures.
    box(16.115,3.86,-24.92,.2,7.68,9.96,"e2d5bd/plaster",.004)
    box(16.215,2.4,-24.06,.03,.7,8.3,oak,.01,pitch=m.atan2(L,7.28)); box(16.215,2.8,-24.06,.05,.04,8.3,brass,.01,pitch=m.atan2(L,7.28))
    for y,z,n in((3.86,-23.1,3),(5.1,-25.6,2),(6.0,-28.4,5)):
        with at(16.215,y,z,PI/2):
            box(0,0,.012,2.06,1.36,.024,"efe3c8/plaster",.004)
            for q in(-1,1): box(0,q*.68,.02,2.12,.05,.05,oak,.008); box(q*1.04,0,.02,.05,1.41,.05,oak,.008)
            with at(0,0,.024,0): relief(1 if n!=2 else 0,n)
    for z in(-22.4,-25,-27.7):
        for x in(20,24,28):
            box(x,7.53,z,3.21,.09,.18,g,.012); box(x,7.478,z,3.08,.02,.15,"fff1ce/lamp",.004)
            for d in(-1.2,1.2): rod((x+d,7.57,z),(x+d,7.72,z),.014,brass,5)
    slats(58,18.47,.193,5.64,-29.74,.13,3.02,.08,oak); box(25.2,6.53,-29.61,4.14,.6,.15,g,.025); box(21.09,6.68,-29.61,2.2,.42,.15,g,.02); [box(21.09,6.68+q,-29.533,2.1,.012,.004,brass,.001) for q in(-.175,.175)]; say("KASSE  /  BEIDE ETAGEN",25.2,6.53,-29.53,.22)
    say("AUSGANG",18.125,6.95,-28.83,.24,PI/2)
def prism_arrow(x,y,z):
    with at(x,y,z): prism([(-.022,-.09),(.022,-.09),(.022,.02),(.07,.02),(0,.1),(-.07,.02),(-.022,.02)],0,.01,"ffedc5/enamel")
def markthalle():
    """Market hall fittings of the upper floor: beams, frieze, hanging hams and herbs, tiled floor and a barrel table.
    Same origin as Feinkost, floor at 4.12, ceiling at 7.70."""
    F=4.12; oak,dark,brass,g,C="935c39/wood","6b4128/wood","dbab62/metal","193d36/enamel","f3e6cb/enamel"
    # Two long beams between the lamps, cross beams and corbels at the walls.
    for x in(22.,26.):
        box(x,7.56,-24.9,.24,.28,9.66,dark,.02)
        for z in(-29.6,-20.35):
            e=-1 if z<-25 else 1
            with at(x,0,z): prism([(-.1,7.42),(.1,7.42),(.07,7.18),(-.07,7.18)],-.11,.11,oak); box(0,7.16,0,.17,.05,.26,brass,.008)
    for z in(-21.1,-23.7,-26.35,-28.95): box(24,7.63,z,11.5,.13,.16,oak,.012)
    # Frieze with laurel leaves between two brass lines under a crown moulding.
    def frieze(x,z,l,turn):
        with at(x,0,z,turn):
            box(0,7.45,.012,l,.4,.03,g,.004); box(0,7.27,.034,l,.02,.02,brass,.004); box(0,7.6,.034,l,.02,.02,brass,.004); box(0,7.655,.05,l,.09,.1,oak,.018)
            n=int(l/.62)
            for i in range(n):
                X=-l/2+.31+(l-.62)*i/(n-1)
                if i%4==2: lathe_z(X,7.44,.03,.085,.012,C); box(X,7.44,.045,.05,.05,.01,brass,.01,roll=m.pi/4); continue
                rod((X-.24,7.435,.032),(X+.24,7.435,.032),.007,"c9b27c/enamel",5)
                for q in range(4):
                    for e in(-1,1): blade((X-.2+.12*q,7.435,.032),0,e*.75,.105,.042,["7fa06e","5f8a63"][q%2]+"/enamel")
    frieze(24.05,-29.79,11.6,0); frieze(29.86,-25,9.5,-PI/2); frieze(18.13,-23.9,7.6,PI/2)
    # Cream and green tiles carry the tasting island.
    for i in range(14):
        for j in range(9):
            edge=i in(0,13) or j in(0,8)
            box(21.17+.343*i,F+.004,-26.17+.343*j,.335,.012,.335,("2c5b50" if edge else ["e9dfc8","8f4a3a" if (i%4==1 and j%4==3) else "4d7a6d"][(i+j)%2])+"/stone",.003)
    # Goods on hooks along both beams, high enough to walk below.
    def hook(x,z,y): tube([(x,7.1,z),(x,y+.03,z),(x+.02,y,z),(x,y-.02,z)],.005,"51605c/metal",5)
    for x in(22.,26.):
        for z in(-26.15,-23.45): rod((x,7.42,z),(x,7.1,z),.022,brass,7); ball(x,7.1,z,.026,.026,.026,brass,8,6)
        rod((x,7.1,-26.3),(x,7.1,-23.3),.034,brass,10)
        for i in range(11):
            z=-26.05+i*.25; k=(i*3+(x>24)*2)%5; y=6.98
            hook(x,z,y)
            if k==0:   # Ham with its rind and a paper tag.
                lathe(x,y-.56,z,[(0,0),(.05,.008),(.1,.06),(.118,.15),(.1,.27),(.055,.38),(.026,.45),(.03,.5),(0,.53)],"9c4a32/cloth",16); lathe(x,y-.545,z,[(.085,.03),(.123,.15),(.104,.27),(.09,.27),(.07,.1)],"d9b083/cloth",16); box(x+.05,y-.16,z+.03,.05,.08,.004,C,.001,.4)
            elif k==1: # Three salamis.
                for q in(-1,0,1):
                    lathe(x+q*.055,y-.42-.03*(q==0),z,[(0,0),(.02,.01),(.029,.05),(.029,.34),(.018,.39),(0,.4)],["7b2f2a","8d3b2f","6d2826"][q+1]+"/cloth",10); [lathe(x+q*.055,y-.36+.09*w,z,[(.0305,0),(.0305,.006)],"f0e4cb/cloth",10) for w in range(4)]
            elif k==2: # Braid of garlic.
                tube([(x,y,z),(x+.01,y-.2,z),(x,y-.42,z)],.012,"cdb98a/cloth",6)
                for q in range(9): a=q*2.3; ball(x+.045*m.cos(a),y-.08-.04*q,z+.045*m.sin(a),.033,.03,.033,["f4ecdd","e9d9cf"][q%2]+"/enamel",9,6)
            elif k==3: # Bunch of herbs, tied with string.
                lathe(x,y-.1,z,[(.018,0),(.022,.03),(.016,.1)],"cdb98a/cloth",8)
                for q in range(13): a=q*2.4; r=.03+.07*((q*5)%7)/7; tube([(x,y-.06,z),(x+r*.5*m.cos(a),y-.22,z+r*.5*m.sin(a)),(x+r*m.cos(a),y-.4-.02*(q%3),z+r*m.sin(a))],.011,["6f8f5a","59794c","86a06a"][q%3]+"/enamel",5,.003)
            else:      # String of chillies.
                tube([(x,y,z),(x,y-.44,z)],.005,"cdb98a/cloth",5)
                for q in range(14): a=q*2.1; tube([(x,y-.05-.028*q,z),(x+.045*m.cos(a),y-.07-.028*q,z+.045*m.sin(a)),(x+.06*m.cos(a),y-.12-.028*q,z+.06*m.sin(a))],.012,["b3261e","c9402a","8f1d1b"][q%3]+"/enamel",5,.003)
    # Barrel with cheese wheels beside two crates of wine.
    def barrel(x,z):
        lathe(x,F,z,[(0,0),(.27,0),(.285,.01),(.325,.25),(.34,.43),(.325,.61),(.285,.85),(.27,.86),(.262,.835),(0,.835)],oak,28)
        for a in range(28): w=a*m.tau/28; tube([(x+.288*m.sin(w),F+.01,z+.288*m.cos(w)),(x+.328*m.sin(w),F+.25,z+.328*m.cos(w)),(x+.343*m.sin(w),F+.43,z+.343*m.cos(w)),(x+.328*m.sin(w),F+.61,z+.328*m.cos(w)),(x+.288*m.sin(w),F+.85,z+.288*m.cos(w))],.0025,dark,3)
        for y,r in((.05,.3),(.24,.329),(.6,.329),(.79,.3)): lathe(x,F+y,z,[(r-.01,0),(r+.006,.002),(r+.008,.04),(r-.01,.042)],"51605c/metal",28)
    barrel(26.75,-24.75); T=F+.86
    lathe(26.75,T,-24.75,[(0,0),(.4,0),(.41,.008),(.41,.03),(.4,.038),(0,.038)],"a9743f/wood",36); T+=.038
    def wheel(x,y,z,r,h,c): lathe(x,y,z,[(0,0),(r-.012,0),(r,.014),(r,h-.014),(r-.012,h),(0,h)],c,28); lathe(x,y+h,z,[(r*.55,0),(0,.002)],C,20); lathe(x,y+h+.001,z,[(r*.2,0),(0,.002)],"b9573f/enamel",5)
    wheel(26.62,T,-24.82,.2,.11,"e0a83e/cloth"); wheel(26.62,T+.113,-24.82,.17,.1,"c9782a/cloth"); wheel(26.64,T+.216,-24.83,.12,.08,"efe3c8/cloth")
    with at(26.98,T,-24.58,.6): prism([(0,0),(.16,0),(.16,.1),(0,.1)],-.04,.04,"efc765/cloth"); box(.08,.05,0,.164,.02,.084,"c9782a/cloth",.002)
    lathe(26.93,T,-24.95,[(0,0),(.04,0),(.04,.17),(.034,.2),(.014,.235),(.014,.3),(.018,.3),(.018,.315),(0,.315)],"2c4a36/enamel",16); lathe(26.93,T+.06,-24.95,[(.0405,0),(.0405,.08)],C,16)
    for n,(x,z,y,turn) in enumerate(((26.72,-25.5,0,.12),(26.7,-25.48,.3,-.1))):
        with at(x,F+y,z,turn):
            box(0,.012,0,.62,.024,.4,oak,.004)
            for e in(-1,1):
                for q in range(2): box(0,.08+.12*q,e*.2,.62,.1,.016,["b98350","a8733f"][q]+"/wood",.004); box(e*.31,.08+.12*q,0,.016,.1,.4,"b98350/wood",.004)
                for w in(-1,1): box(e*.288,.13,w*.178,.036,.25,.036,dark,.004)
            for i in range(4):
                for j in range(2):
                    with at(-.21+.14*i,.03,-.09+.18*j): lathe(0,0,0,[(0,0),(.04,0),(.04,.17),(.034,.2),(.014,.235),(.014,.3),(.018,.3),(.018,.315),(0,.315)] if n else [(0,0),(.04,0),(.04,.17),(0,.2)],["2c4a36","5a1f2b","2c4a36","6d5a2a"][(i+j)%4]+"/enamel",14)
def lathe_z(x,y,z,r,d,c):
    """Flat rosette facing +z."""
    with at(x,y,z,0,m.pi/2): lathe(0,0,0,[(r,0),(r,d*.6),(r*.9,d),(0,d)],c,20)

def feinkostregal():
    """Four shelves, goods and customers on the -z side."""
    oak,brass="935c39/wood","dbab62/metal"
    box(0,1.22,.33,2.26,2.44,.05,"T/enamel",.006)
    for i in range(8): box(-.98+i*.28,1.1,.3,.265,1.95,.014,"S/enamel",.005)
    for e in(-1,1):
        box(e*1.135,1.22,0,.07,2.44,.78,oak,.014); rod((e*1.09,.12,-.402),(e*1.09,2.0,-.402),.02,brass,8)
        for y in(.12,2.0): ball(e*1.09,y,-.402,.018,.018,.018,brass,8,5)
    for j in range(4):
        y=.179+j*.469; box(0,y,-.021,2.2,.06,.7,oak,.01); box(0,y+.01,-.38,2.2,.05,.014,brass,.003); box(0,y+.397,-.282,2.1,.02,.035,"ffefd5/lamp",.003)
    box(0,.06,0,2.24,.12,.7,"3a2a20/wood",.01); box(0,2.193,0,2.3,.49,.8,"T/wood",.03); box(0,2.455,0,2.36,.05,.86,oak,.015)
    for y in(1.99,2.395): box(0,y,-.402,2.1,.012,.008,brass,0)
    # The back faces the street through the upper windows: a poster in the shelf's colour.
    C="f3e6cb/enamel"
    for q in(-1,1): box(q*1.02,1.24,.36,.025,2.1,.012,brass,.003); box(0,1.24+q*1.05,.36,2.065,.025,.012,brass,.003)
    with at(0,1.4,.355,0,PI/2): lathe(0,0,0,[(0,0),(.72,0),(.72,.006),(0,.006)],C,56); lathe(0,0,0,[(.79,0),(.82,0),(.82,.008),(.79,.008)],brass,56)
    prism([(-.2,.95),(.2,.95),(.23,1.0),(.23,1.45),(.16,1.56),(-.16,1.56),(-.23,1.45),(-.23,1.0)],.361,.38,"T/enamel"); box(0,1.61,.372,.38,.09,.022,oak,.012); box(0,1.22,.383,.34,.22,.006,C,.003); ball(0,1.22,.388,.07,.07,.004,brass,16,6)
    for e in(-1,1):
        for i,(a,l) in enumerate(((.15,.4),(.65,.44),(1.1,.4))):
            blade((e*.27,1.0+.13*i,.37),0 if e>0 else PI,-a,l,.16,"4c7d52/enamel")
    box(0,.44,.362,1.5,.02,.008,C,.002); box(0,.36,.362,1.0,.02,.008,C,.002)

def probierinsel():
    """Tasting island of the delicatessen, floor at y 0, ceiling at 3.58. Both long sides look alike."""
    g,oak,dark,brass="193d36/enamel","935c39/wood","7b4b2e/wood","dbab62/metal"
    box(0,.05,0,2.3,.1,.86,INK,.01); box(0,.47,0,2.4,.76,.94,g,.012)
    for s in(-1,1):
        for i in range(24): box(-1.15+i*.1,.47,s*.478,.074,.72,.03,shade("a8703f",R.uniform(.93,1.06))+"/wood",.01)
        for i in range(9): box(s*1.208,.47,-.4+i*.1,.03,.72,.074,shade("a8703f",R.uniform(.93,1.06))+"/wood",.01)
        box(0,.815,s*.486,2.44,.02,.02,brass,.004)
        box(0,.62,s*.503,1.06,.2,.02,g,.008); box(0,.62,s*.514,1.02,.165,.003,brass,.001); box(0,.62,s*.5155,1.0,.148,.003,g,.001)
        say("PROBIEREN",0,.62,s*.517,.1,0 if s>0 else PI)
    box(0,.875,0,2.6,.06,1.1,"e6dfd0/stone",.014)
    top=.905
    # Cheese boards with wedges, cubes and picks.
    for x,z,a in((-.92,.2,.12),(-.88,-.24,-.1)):
        with at(x,top,z,a):
            box(0,.012,0,.5,.024,.3,oak,.01)
            for j,(c,r) in enumerate((("e8b84f","b5522f"),("f1dfa6","e6d3a0"))):
                with at(-.13+j*.2,.024,.03,.5*j): prism([(-.075,0),(.075,0),(.075,.075),(-.075,.05)],-.05,.05,c+"/cloth"); box(.079,.037,0,.008,.074,.102,r+"/enamel",.002)
            for j in range(6):
                X,Z=-.17+.068*j,-.1+.02*(j%2); box(X,.038,Z,.028,.028,.028,"efc765/cloth",.004); rod((X,.05,Z),(X,.092,Z),.0025,"d9a869/wood",5); ball(X,.095,Z,.0055,.0055,.0055,["b9573f/enamel","2f6f66/enamel"][j%2],6,4)
    # Bread basket.
    with at(-.32,top,0,0):
        lathe(0,0,0,[(0,0),(.15,0),(.19,.05),(.2,.13),(.19,.135),(.178,.06),(.14,.02),(0,.02)],"a9743f/wood",20)
        for y in(.03,.065,.1): lathe(0,y,0,[(.17+y*.28,0),(.186+y*.24,.008),(.17+y*.28,.016)],"c08a4e/wood",20)
        for j in range(5):
            a=j*1.26; X,Z=.085*m.cos(a),.085*m.sin(a)
            with at(X,.13,Z,a+.8): ball(0,0,0,.085,.05,.055,["cf8a44","b8662a","d89a55"][j%3]+"/cloth",14,8); [tube([(q-.012,.036,-.03),(q,.051,0),(q+.012,.036,.03)],.004,"f1cf96/cloth",5) for q in(-.035,0,.035)]
    # Two tier stand with tarts.
    with at(.14,top,0,0):
        lathe(0,0,0,[(0,0),(.09,0),(.08,.012),(.014,.03),(.014,.42),(0,.43)],brass,18); ball(0,.445,0,.02,.02,.02,brass,10,6)
        for y,r,n in((.09,.2,9),(.27,.14,6)):
            lathe(0,y,0,[(0,0),(r-.01,0),(r,.012),(r-.004,.016),(0,.01)],"f3ead8/enamel",28)
            for j in range(n):
                a=j*2*PI/n; X,Z=(r-.045)*m.cos(a),(r-.045)*m.sin(a)
                lathe(X,y+.012,Z,[(0,0),(.026,0),(.035,.026),(.03,.028),(0,.022)],"d59a55/cloth",12); ball(X,y+.04,Z,.022,.012,.022,["a8323a","7a2e52","e0a23c"][j%3]+"/enamel",9,5)
    # Fruit crates.
    for x,z,c,hue in((.55,.22,"ed982c",.98),(.55,-.22,"b63727",1.0)):
        with at(x,top,z,0):
            box(0,.008,0,.36,.016,.32,oak,.003)
            for e in(-1,1): box(0,.05,e*.155,.37,.075,.012,oak,.004); box(e*.18,.05,0,.012,.075,.3,oak,.004)
            for i in range(4):
                for j in range(3): ball(-.126+.084*i,.058+.004*((i+j)%2),-.095+.095*j,.044,.042,.044,shade(c,R.uniform(.92,1.07))+"/enamel",12,8); rod((-.126+.084*i,.098,-.095+.095*j),(-.12+.084*i,.112,-.095+.095*j),.004,"513729/wood",4)
    # Jars and a stack of napkins at the end.
    for j,(x,z) in enumerate(((.92,.3),(1.08,.18),(.94,.06))):
        with at(x,top,z,0): lathe(0,0,0,[(0,0),(.045,0),(.052,.01),(.052,.1),(.042,.118),(0,.118)],["c9782a","8c2b3a","d9a93c"][j]+"/enamel",16); lathe(0,.114,0,[(0,.022),(.046,.02),(.046,0),(0,0)],brass,16); lathe(0,.03,0,[(.0528,0),(.0528,.05)],"f5ead6/enamel",16)
    for j in range(9): box(1.0+R.uniform(-.004,.004),.003+top+.006*j,-.27,.17,.005,.17,["f3ead8","2f6f66"][j%2]+"/cloth",.002)
    # Pendants over the island.
    for x in(-.8,0,.8):
        lathe(x,3.545,0,[(0,0),(.05,0),(.05,.03),(0,.03)],brass,16); rod((x,2.32,0),(x,3.55,0),.01,INK,6)
        lathe(x,2.06,0,[(.19,0),(.196,.004),(.12,.16),(.04,.24),(.03,.28),(0,.29)],g,28); lathe(x,2.06,0,[(.186,.002),(.114,.156),(0,.17)],"f3ead8/enamel",28); lathe(x,2.058,0,[(.19,0),(.2,.004),(.2,.012),(.19,.014)],brass,28); ball(x,2.13,0,.05,.05,.05,"fff1ce/lamp",12,8)

def rueckwand(k):
    """Upper rear wall of the stores, 6.8 m wide and 3.2 m high from the floor, standing out towards +z."""
    tone=["194844","934329"][k]; W2="9b623e/wood"; gold="dcb674/metal"; D="182f31/enamel"; C="f3e6cb/enamel"
    for i in range(46): box(-3.31+i*.147,1.62,.025,.085,3.05,.05,shade("9b623e",R.uniform(.93,1.06))+"/wood",.008)
    box(0,.07,.03,6.8,.14,.06,"7d4d30/wood",.01); box(0,3.17,.04,6.8,.05,.08,W2,.01)
    panel(0,2.72,.09,2.9,.46,.07,tone+"/wood",gold); say(["WOHNWERK","BAUHOF"][k],0,2.72,.128,.26,deep=.02)
    if k==0:
        for y,(a,b) in((1.05,(-3.0,3.0)),(1.72,(-2.4,3.2))):
            box((a+b)/2,y,.2,b-a,.045,.32,"b07a49/wood",.01); box((a+b)/2,y,.362,b-a,.03,.006,gold,.002)
            for q in range(4): x=a+.35+(b-a-.7)*q/3; box(x,y-.09,.19,.03,.15,.24,D,.006)
        def vase(x,y,c,h=.3):
            lathe(x,y,.2,[(0,0),(.05,0),(.085,h*.35),(.06,h*.75),(.032,h*.9),(.045,h),(.036,h),(.024,h*.88),(0,h*.85)],c,22)
            for i in range(7): a=i*.9; tube([(x,y+h*.9,.2),(x+.05*m.cos(a),y+h+.13,.2+.05*m.sin(a)),(x+.13*m.cos(a),y+h+.24+.03*(i%3),.2+.1*m.sin(a))],.004,"6d7a45/enamel",5); ball(x+.13*m.cos(a),y+h+.25+.03*(i%3),.2+.1*m.sin(a),.02,.03,.02,["e0a23c/enamel","f0e2c4/enamel"][i%2],7,5)
        def books(x,y,n):
            for i in range(n): h=.2+.035*((i*5)%4); box(x+i*.047,y+h/2,.18,.04,h,.17,["b9573f/enamel","2f6f66/enamel",C,"dcab57/enamel","203a38/enamel"][(i*3)%5],.004)
        def lamp(x,y,c):
            lathe(x,y,.2,[(0,0),(.075,0),(.07,.015),(.012,.03),(.012,.22),(0,.23)],gold,18); lathe(x,y+.2,.2,[(.13,0),(.09,.16),(.086,.16),(.126,0)],c+"/cloth",24); ball(x,y+.25,.2,.035,.045,.035,"ffe9bd/lamp",10,6)
        def bowl(x,y,c): lathe(x,y,.2,[(0,0),(.06,0),(.14,.07),(.15,.1),(.142,.1),(.13,.07),(.05,.014),(0,.012)],c,24)
        def basket_(x,y):
            lathe(x,y,.2,[(0,0),(.11,0),(.14,.2),(.13,.2),(.1,.02),(0,.02)],"b98a55/cloth",18)
            for q in range(5): lathe(x,y+.02+q*.038,.2,[(.113+q*.006,0),(.122+q*.006,.009),(.113+q*.006,.018)],"a87642/cloth",18)
        l,u=1.073,1.743
        vase(-2.7,l,"b9573f/enamel"); books(-2.35,l,8); bowl(-1.65,l,"2f6f66/enamel"); lamp(-1.15,l,"efcf9a"); basket_(-.6,l); books(-.2,l,6); vase(.4,l,C,.24); bowl(.85,l,"dcab57/enamel"); lamp(1.35,l,"d98a6a"); books(1.75,l,9); basket_(2.6,l)
        books(-2.2,u,7); vase(-1.55,u,"2f6f66/enamel",.26); bowl(-1.05,u,C); lamp(-.5,u,"dcab57"); books(-.1,u,5); vase(.5,u,"dcab57/enamel",.22); basket_(1.0,u); books(1.45,u,6); lamp(2.05,u,"efcf9a"); bowl(2.55,u,"b9573f/enamel"); vase(2.95,u,C,.28)
        # Rolled rugs lean below the shelves.
        for i,c in enumerate(("b9573f","efcf9a","2f6f66","dcab57","203a38","d98a6a")):
            x=-2.6+i*.2
            with at(x,.02,.24,0,-.09): lathe(0,0,0,[(0,0),(.07,0),(.07,.86),(0,.86)],c+"/cloth",16); lathe(0,.4,0,[(.072,0),(.072,.05)],C,16); lathe(0,.861,0,[(0,0),(.05,0),(.05,.004),(0,.004)],shade(c,.75)+"/cloth",16)
        for x in(1.1,2.2):
            box(x,.27,.28,.86,.5,.42,"b07a49/wood",.02)
            for q in(-1,1): box(x+q*.212,.27,.494,.405,.44,.02,[tone,"c8683f"][x>2]+"/enamel",.008); ball(x+q*.04,.3,.512,.012,.012,.012,gold,8,5)
    else:
        kinds=[("935c39","wood"),("c69460","wood"),("5a3b2a","wood"),("e6dfd0","stone"),("4b5553","stone"),("tile","2f6f66"),("tile","f0e2c4"),("tile","b9573f"),("brick","a4553b"),("terr","d8cdb8"),("terr","51605c"),("dcb674","metal"),("aebbb9","metal"),("2f6f66","enamel"),("dcab57","enamel"),("203a38","enamel")]
        for n,(a,b) in enumerate(kinds):
            x=-2.8+.8*(n%8); y=1.97-.82*(n//8)
            box(x,y,.075,.7,.7,.05,D,.012)
            with at(x,y,.1,0):
                if a=="tile":
                    for i in range(4):
                        for j in range(4): box(-.234+.156*i,-.234+.156*j,.012,.148,.148,.024,shade(b,R.uniform(.93,1.06))+"/enamel",.006)
                elif a=="brick":
                    for j in range(7):
                        for x0,x1 in([(-.31,-.105),(-.1,.1),(.105,.31)] if j%2 else [(-.31,-.21),(-.205,-.005),(0,.2),(.205,.31)]): box((x0+x1)/2,-.27+.09*j,.014,x1-x0,.08,.028,shade(b,R.uniform(.88,1.08))+"/stone",.005)
                elif a=="terr":
                    box(0,0,.012,.62,.62,.024,b+"/stone",.006)
                    for i in range(34): box(R.uniform(-.28,.28),R.uniform(-.28,.28),.0245,R.uniform(.02,.05),R.uniform(.015,.035),.002,["b9573f","2f6f66","f3e6cb","dcab57"][i%4]+"/stone",0,0,0,R.uniform(0,3))
                elif b=="wood":
                    for i in range(4): box(-.234+.156*i,0,.012,.152,.62,.024,shade(a,R.uniform(.9,1.08))+"/wood",.006)
                else: box(0,0,.012,.62,.62,.024,a+"/"+b,.01)
                box(0,-.27,.031,.2,.05,.008,gold,.003)
        # Timber and worktops stand ready below the samples.
        box(0,.1,.3,6.3,.06,.5,"7d4d30/wood",.01); box(0,.26,.545,6.3,.05,.025,D,.006)
        for x in(-3.1,-1.05,1.05,3.1): box(x,.2,.545,.05,.24,.035,D,.006)
        for i in range(34):
            x=-2.95+i*.175
            if 13<=i<=15 or 24<=i<=25: continue
            h=.5+.07*((i*7)%4); box(x,.13+h/2,.33,.15,h,.05+.03*(i%3),shade(["c69460","935c39","e6dfd0","5a3b2a"][(i//4)%4],R.uniform(.93,1.06))+["/wood","/wood","/stone","/wood"][(i//4)%4],.006,0,-.06)

# ------------------------------------------------------------ department stores, origin at the door
def relief(k,n):
    """Wall picture of a department in oak and enamel, x -1 to 1, y -.62 to .62, standing out towards +z."""
    W="a8703f/wood"; L="d9a869/wood"; D="203a38/enamel"; C="f3e6cb/enamel"; Rr="b9573f/enamel"; Tq="2f6f66/enamel"; Gd="dcab57/metal"; Gn="4c7d52/enamel"
    def disc(x,y,r,c,z=0,d=.012): 
        with at(x,y,z,0,PI/2): lathe(0,0,0,[(0,0),(r,0),(r,d-.003),(r-.003,d),(0,d)],c,40)
    def bar(x,y,w,h,c,z=.012,d=.02,r=.012,roll=0): box(x,y,z+d/2,w,h,d,c,r,0,0,roll)
    def leg(x,y,x2,y2,c=W,w=.016,z=.024): tube([(x,y,z),(x2,y2,z)],w,c,8)
    def leaf(x,y,a,l,c,z=.02):
        with at(x,y,z,0,0,a): prism([(0,0),(l*.35,-l*.17),(l,0),(l*.35,l*.17)],0,.012,c); tube([(0,0,.013),(l*.9,0,.013)],.004,C,4)
    def plant(x,y,s=1.):
        prism([(x-.1*s,y),(x+.1*s,y),(x+.14*s,y+.2*s),(x-.14*s,y+.2*s)],.012,.05,Rr)
        for i,a in enumerate((.35,.8,1.2,1.57,1.95,2.35,2.8)): leaf(x,y+.2*s,a,(.34+.1*(i%2))*s,[Gn,Tq][i%2],.018+.004*(i%3))
    def lamp(x,y,s=1.):
        rod((x,y,.024),(x,y+.86*s,.024),.02,Gd); bar(x,y+.01,.24*s,.03,D); prism([(x-.2*s,y+.72*s),(x+.2*s,y+.72*s),(x+.12*s,y+.98*s),(x-.12*s,y+.98*s)],.014,.06,"ffe0a0/lamp")
    bar(0,-.52,1.96,.03,W,0,.05,.006)
    def sofa():
        disc(-.35,.1,.46,"efcf9a/plaster"); bar(-.1,-.12,1.16,.4,Rr,.014,.03,.05); bar(-.4,-.27,.54,.2,"c9674c/enamel",.044,.03,.04); bar(.18,-.27,.54,.2,"c9674c/enamel",.044,.03,.04)
        for s in(-1,1): bar(-.1+s*.62,-.24,.17,.34,"a34a35/enamel",.05,.034,.06); leg(-.1+s*.52,-.4,-.1+s*.56,-.5)
        bar(-.42,-.08,.26,.24,"f0c879/enamel",.076,.02,.04,.3); lamp(.78,-.5)
    def tisch():
        disc(.3,.12,.44,"b9cdbb/plaster"); bar(-.1,-.02,1.1,.05,L,.014,.05); leg(-.55,-.04,-.62,-.5); leg(.35,-.04,.42,-.5)
        for x in(.72,-.86): bar(x,-.2,.3,.05,Tq,.02,.05); leg(x-.1,-.22,x-.14,-.5); leg(x+.1,-.22,x+.14,-.5); leg(x-.12,-.4,x+.12,-.4,Gd,.007)
        prism([(-.16,.01),(-.04,.01),(-.02,.2),(-.18,.2)],.02,.055,Rr); [leaf(-.1,.2,a,.3,Gn) for a in(.8,1.3,1.8,2.3)]; disc(-.42,.06,.06,C,.02,.03)
    def gruen(): disc(0,.12,.46,"f0d9a4/plaster"); plant(-.55,-.5,1.15); plant(.05,-.5,.8); lamp(.62,-.5,1.05)
    def regal():
        disc(-.5,.1,.42,"b9cdbb/plaster")
        for y in(-.42,-.12,.18,.48): bar(-.15,y,1.25,.035,L,.012,.06)
        for x in(-.77,.47): bar(x,.0,.035,1.02,W,.012,.06)
        for i in range(17):
            h=.14+.05*((i*7)%4)/3; row=i%3; x=-.68+.075*(i//3)+(.62 if row==1 else 0); bar(x,-.4+row*.3+h/2,.055,h,[Rr,Tq,Gd,C,D][i%5],.02,.05,.006)
        disc(.2,-.02,.075,C,.02,.045); disc(.3,.27,.07,Rr,.02,.045); disc(-.1,-.32,.07,Gd,.02,.045); bar(.8,-.1,.2,.8,"cfe6e8/glass",.014,.04); bar(.8,-.1,.03,.84,D,.03,.03)
    def bilder():
        for x,y,w,h,c in((-.62,.14,.5,.66,"efcf9a"),(-.02,.3,.46,.34,"b9cdbb"),(-.02,-.15,.46,.4,"d99a86")):
            bar(x,y,w,h,W,.0,.03,.006); bar(x,y,w-.08,h-.08,c+"/plaster",.03,.004,0)
        disc(-.62,.24,.12,Rr,.034,.01); prism([(-.82,-.12),(-.42,-.12),(-.42,-.02),(-.6,.08),(-.82,-.04)],.034,.044,Tq); prism([(-.2,.18),(.17,.18),(.02,.38)],.034,.044,D); disc(-.02,-.13,.1,C,.034,.01); disc(-.02,-.13,.05,Gd,.044,.01)
        disc(.62,.14,.32,W,0,.03); disc(.62,.14,.28,C,.03,.008); [bar(.62+.23*m.sin(i*m.tau/12),.14+.23*m.cos(i*m.tau/12),.014,.05,D,.036,.006,0,-i*m.tau/12) for i in range(12)]; leg(.62,.14,.62,.32,D,.008,.046); leg(.62,.14,.74,.08,D,.008,.046)
    def leuchten():
        for x,h,c in((-.6,.16,Rr),(-.05,-.06,Tq),(.5,.2,Gd)):
            rod((x,h+.16,.03),(x,.6,.03),.008,D,6); prism([(x-.22,h),(x+.22,h),(x+.07,h+.17),(x-.07,h+.17)],.012,.06,c); disc(x,h-.03,.07,"ffe0a0/lamp",.016,.04)
        plant(-.35,-.5,.75); plant(.78,-.5,.85)
    def tueren():
        for j in range(4):
            for i in range(5): bar(-.86+i*.21+(j%2)*.1,-.42+j*.13,.2,.115,shade("b45a41",.86+.07*((i*3+j)%4))+"/stone",.0,.026,.006)
        bar(.3,0,.52,1.04,Tq,.0,.035,.01); [bar(.3,y,.36,.36,"3f857a/enamel",.035,.012,.01) for y in(-.24,.22)]; disc(.48,0,.026,Gd,.047,.02)
        bar(.82,.0,.24,1.04,L,.0,.03); [bar(.82,-.42+i*.17,.2,.012,W,.03,.008,0) for i in range(6)]; bar(-.5,.32,.84,.32,"efcf9a/plaster",.0,.022); [disc(-.8+i*.2,.32,.05,Gn,.022,.008) for i in range(4)]
    def theke():
        disc(.45,.16,.4,"b9cdbb/plaster"); bar(-.05,-.0,1.6,.06,C,.014,.07); bar(-.05,-.27,1.5,.48,W,.012,.04)
        for i in range(12): bar(-.73+i*.124,-.27,.09,.46,shade("c08a50",.9+.05*(i%3))+"/wood",.05,.012,.005)
        bar(-.45,.17,.5,.26,"b4c1be/metal",.02,.05,.02); bar(-.45,.27,.54,.05,D,.03,.05); [disc(-.6+i*.15,.15,.025,Gd,.07,.01) for i in range(3)]; disc(.2,.08,.05,Rr,.03,.04); disc(.36,.08,.05,Rr,.03,.04); lamp(.62,.02,.5)
    def kueche():
        bar(0,.38,1.8,.03,L,.0,.05)
        for x,r,c in((-.68,.17,Rr),(-.2,.14,"b4c1be/metal"),(.2,.12,Gd)): rod((x,.4,.03),(x,.2+r,.03),.014,D); disc(x,.12,r,c,.014,.05); disc(x,.12,r-.025,D,.064,.006)
        for i,x in enumerate((.5,.68,.86)): prism([(x-.07,.4),(x+.07,.4),(x+.07,.58),(x-.07,.58)],.0,.05,[Tq,C,Rr][i]); bar(x,.6,.15,.03,W,.0,.055)
        bar(.0,-.3,1.7,.4,"8fa9a4/enamel",.012,.04); [bar(-.57+i*.57,-.3,.5,.34,"a7bdb7/enamel",.052,.01) for i in range(3)]; [bar(-.57+i*.57,-.18,.2,.02,Gd,.062,.014,.005) for i in range(3)]; leaf(.7,.05,1.2,.28,Gn); leaf(.7,.05,1.9,.26,Gn)
    def kasse():
        disc(-.4,.12,.42,"efcf9a/plaster"); bar(-.15,-.34,1.,.32,D,.012,.06,.02); bar(-.15,-.34,.86,.2,"2f4f4c/enamel",.072,.01); bar(-.15,-.34,.18,.03,Gd,.08,.014,.005)
        prism([(-.55,-.18),(.25,-.18),(.15,.08),(-.45,.08)],.014,.06,Tq); [disc(-.36+i*.13,-.12+j*.08,.026,[C,Gd,Rr][(i+j)%3],.06,.012) for i in range(5) for j in range(2)]
        bar(-.15,.25,.6,.26,D,.014,.05,.03); say("7,50",-.15,.25,.066,.16,0,"ffe0a0/lamp"); prism([(.52,-.5),(.86,-.5),(.86,.1),(.8,.06),(.74,.1),(.69,.06),(.63,.1),(.57,.06),(.52,.1)],.014,.03,C); [bar(.69,-.06-i*.09,.24-.05*(i%2),.018,D,.03,.004,0) for i in range(5)]
    def ecke():
        prism([(-.85,-.5),(.1,-.5),(.1,-.1),(-.45,-.1),(-.45,.42),(-.85,.42)],.0,.05,W); bar(-.17,-.08,.6,.05,C,.02,.06); bar(-.65,.44,.46,.05,C,.02,.06)
        for i in range(4): bar(-.35+i*.13,-.3,.1,.36,L,.05,.012,.005)
        bar(.6,-.2,.62,.04,L,.0,.06); bar(.6,.12,.62,.04,L,.0,.06); [leg(x,-.5,x,.3,Gd,.012) for x in(.32,.88)]; [disc(.42+i*.18,.18,.045,[Rr,Tq,C][i],.02,.04) for i in range(3)]; bar(.6,-.12,.44,.1,"cfe6e8/glass",.02,.04)
    def geschirr():
        for i,(x,c) in enumerate(((-.66,Rr),(-.12,C),(.42,Tq))):
            prism([(x-.17,.02),(x-.13,-.22),(x+.13,-.22),(x+.17,.02)],.014,.065,c); tube([(x+.15,-.02,.035),(x+.25,-.04,.035),(x+.24,-.14,.035),(x+.14,-.16,.035)],.016,c,8); bar(x,-.25,.46,.03,Gd,.012,.05)
            for j in range(2): tube([(x-.05+j*.1,.08,.02),(x-.02+j*.1,.18,.02),(x-.06+j*.1,.28,.02),(x-.03+j*.1,.38,.02)],.009,C,6)
        plant(.82,-.5,.6); bar(-.1,-.3,1.5,.03,W,.0,.06)
    [sofa,tisch,gruen,regal,bilder,leuchten,tueren,theke,kueche,kasse,ecke,geschirr][6*k+n]()

def treppenplakat(k,n):
    """Large framed print for the wall beside the stairs, 1.9 x 2.2 m, facing +z."""
    D,W2="182f31/enamel","9b623e/wood"; INKY,RED,GR,YE,CR="203a38","b9573f","2f6f66","dcab57","f3e6cb"
    bg=[["f3e6cb","2f6f66","e9b89a"],["dcab57","f3e6cb","7f9a9c"]][k][n]+"/enamel"
    for q in(-1,1): box(q*.95,0,.03,.06,2.26,.06,W2,.012); box(0,q*1.1,.03,1.9,.06,.06,W2,.012)
    box(0,0,.012,1.86,2.16,.02,bg,0)
    def b(x,y,w,h,c,z=.028,roll=0,r=.0): box(x,y,z,w,h,.008,c+"/enamel",r,roll=roll)
    def dot(x,y,r,c,z=.024):
        with at(x,y,z,0,PI/2): lathe(0,0,0,[(0,0),(r,0),(r,.008),(0,.008)],c+"/enamel",44)
    if k==0 and n==0:
        # Lounge chair below a sun.
        dot(.32,.48,.36,RED); b(-.12,-.18,.86,.2,GR,.036,0,.06); b(-.52,.16,.2,.78,GR,.034,.22,.07); b(.3,-.06,.12,.34,GR,.04,0,.04)
        for x,t in((-.42,-.2),(.22,.2)): b(x,-.46,.045,.44,INKY,.03,t)
        b(0,-.72,1.5,.02,INKY)
    elif k==0 and n==1:
        # Pendant lamps of three sizes.
        for x,y,r,c in((-.5,.1,.3,YE),(.12,-.35,.24,CR),(.56,.35,.2,RED)):
            b(x,(1.06+y+r*.5)/2,.012,1.06-y-r*.5,CR,.026)
            prism([(x-r,y-r*.4),(x+r,y-r*.4),(x+r*.45,y+r*.55),(x-r*.45,y+r*.55)],.03,.04,c+"/enamel"); dot(x,y-r*.44,r*.34,"fff0c8",.026)
    elif k==0:
        # Shelf with books, vase and plant.
        for y in(-.62,0,.62): b(0,y,1.4,.045,"7d4d30",.034)
        for i in range(9): h=.26+.05*(i*5%4); b(-.6+.075*i,.025+h/2,.06,h,[GR,RED,CR,INKY,YE][i%5],.034)
        dot(.4,.2,.15,CR,.03); b(.4,.36,.08,.12,CR,.034)
        for i in range(5): blade((.1+.02*i,-.36,.036),PI/2+(i-2)*.5,0,.4,.13,GR+"/enamel")
        b(.14,-.48,.26,.24,RED,.036,0,.03); b(-.42,-.46,.36,.26,INKY,.034,0,.02); b(.35,.78,.5,.26,GR,.034,0,.02); b(-.3,.74,.24,.2,YE,.034,0,.02)
    elif n==0:
        # Paint roller leaving a stripe.
        b(-.2,.28,.62,1.3,RED,.026); b(-.2,-.42,.7,.22,CR,.04,0,.06); b(.2,-.42,.12,.03,INKY,.044); b(.26,-.56,.03,.3,INKY,.044); b(.02,-.7,.5,.03,INKY,.044); b(-.2,-.86,.09,.32,INKY,.046,0,.03)
    elif n==1:
        # Tile pattern.
        for i in range(5):
            for j in range(6):
                x,y=-.7+.35*i,-.875+.35*j; c=[GR,YE,RED,INKY][(i*2+j)%4]
                b(x,y,.33,.33,"e6d5b2",.026)
                if (i+j)%2: dot(x,y,.13,c,.03)
                else: b(x,y,.18,.18,c,.034,PI/4)
    else:
        # Timber, folding rule and set square.
        for i in range(6): b(0,-.8+.2*i,1.5,.17,["9b623e","c08a5a","7d4d30"][i%3],.028,0,.01)
        prism([(-.55,.42),(.6,.42),(-.55,1.0)],.034,.044,YE+"/enamel"); prism([(-.42,.52),(.2,.52),(-.42,.82)],.045,.05,bg)
        for i in range(4): b(-.45+.3*i,.14+(.08 if i%2 else -.08),.36,.05,CR,.046,(.5 if i%2 else -.5),.01)
def lagerhalle():
    """Steel frame, ribbed sheets and bell lamps of the building yard."""
    for l,(top,x0,x1) in enumerate(((3.42,-2.4,4.44),(7.22,-4.44,4.44))):
        c=(x0+x1)/2; w=x1-x0
        for i in range(int(w/.16)): box(x0+.08+i*.16,top-.02,5.5,.09,.035,10.8,"8d979b/metal",.01)
        for j in range(5):
            z=1.1+j*2.2; box(c,top-.1,z,w,.02,.16,"c4452f/enamel",.004); box(c,top-.19,z,w,.18,.025,"c4452f/enamel",.004); box(c,top-.28,z,w,.02,.16,"c4452f/enamel",.004)
        tube([(x1-.28,top-.36,.3),(x1-.28,top-.36,10.8)],.05,"c4452f/enamel",12)
    for s in(-1,1):
        for j in range(5): z=1.1+j*2.2; l=-4.42 if s<0 else 4.43; box(l,5.5,z,.05,3.4,.2,"c4452f/enamel",.006)
    for x,z,y in((.9,3.2,2.72),(.9,5.6,2.72),(.9,8.2,2.72),(.9,3.2,6.4),(.9,6.6,6.4)):
        rod((x,y+.3,z),(x,y+.5,z),.02,INK,6); lathe(x,y,z,[(.27,0),(.25,.06),(.1,.2),(.07,.32),(0,.33)],"e9b32f/enamel",32); lathe(x,y+.003,z,[(.25,0),(.0,.02)],"fff3dd/lamp",28)
    # Hazard stripes along the gallery edge.
    for i in range(44): vs=[(-4.5+i*.205,3.13,-.0),(-4.4+i*.205,3.13,0),(-4.3+i*.205,3.3,0),(-4.4+i*.205,3.3,0)]; add([(x,y,.35) for x,y,_ in vs]+[(x,y,.33) for x,y,_ in vs],[(3,2,1,0),(4,5,6,7)],["e9b32f/enamel","23282b/enamel"][i%2])
def palette():
    """Two euro pallets side by side carry the goods in the building yard."""
    for z in(-.51,0,.51): box(0,.012,z,1.66,.024,.12,shade("b98e5c",R.uniform(.9,1.05))+"/wood",.004); [box(x,.045,z,.14,.046,.11,"8f6a42/wood",.005) for x in(-.75,0,.75)]
    for i in range(9): box(-.74+i*.185,.081,0,.15,.024,1.28,shade("c49a66",R.uniform(.88,1.08))+"/wood",.004)
def kaufhaus(k):
    tone=["194844","934329"][k]; T=tone+"/wood"; W2=["9b623e/wood","59646a/enamel"][k]; gold=["dcb674/metal","e9b32f/enamel"][k]; D=["182f31/enamel","23282b/enamel"][k]; B1=["7d4d30/wood","3a4246/enamel"][k]
    paint=[["6d978a","dcb79a","93a88a"],["d99a86","7f9a9c","e0c08c"]][k]
    areas=[["SITZEN","TISCHE · HOCKER","PFLANZEN · LICHT","REGALE · VITRINEN","AUSSTATTUNG","GRÜN · LEUCHTEN"],["WÄNDE · TÜREN","THEKEN","KÜCHE · VORRAT","KASSEN · TRESEN","ECKEN · AUFSÄTZE","GESCHIRR · KRÄUTER"]][k]
    # Oak strips in one house, concrete with painted lanes in the other.
    if k:
        for i in range(6):
            for j in range(7): box(-3.8+i*1.52,-.009,.79+j*1.573,1.512,.018,1.565,shade("a3a49f",R.uniform(.94,1.05))+"/stone",.003)
        for x in(-.72,.47,1.38,2.56): box(x,.001,6.9,.06,.002,6.6,"e9b32f/enamel",0)
    else:
      for i in range(30):
        x=-4.45+i*.307; o=(i*53%10)*.42; z0=0
        for z1 in(1.4+o,5.6+o*.7,11): box(x,-.009,(z0+z1)/2,.302,.018,z1-z0-.005,shade("b8946c",R.uniform(.9,1.06))+"/wood",.003); z0=z1
    if k: lagerhalle()
    box(0,-.055,5.5,9.2,.07,11,"6c5743/wood",0)
    box(0,7.37,5.5,9.46,.2,11.38,"6e6a60/stone",.03); box(0,7.25,5.5,8.94,.02,10.9,"efe8da/plaster",0); box(1,3.44,5.5,7.06,.02,10.9,"efe8da/plaster",0)
    for s in(-1,1): box(s*4.66,7.52,5.5,.14,.16,11.4,"cabeaa/stone",.02)
    box(0,3.61,11,9.2,7.29,.16,["6d978a","aeb3b1"][k]+"/plaster",0)
    for s in(-1,1):
        box(s*4.55,3.65,5.5,.16,7.3,11,["e2d5bd","b9bdbb"][k]+"/plaster",0)
        for j in range(17): box(s*(2.61+.118*j),3.64,-.145,.07,7.3,.24,W2,.012)
        for l in range(2):
            h=3.65*l
            if s<0:
                for i in range(19): box(-4.45,h+1.55,.47+i*.55,.06,3.13,.07,W2,.012)
                box(-4.455,h+.08,5.5,.04,.16,10.8,W2,.008)
                if l:
                    for r in range(3):
                        with at(-4.42,h+1.78,2.72+r*2.75,PI/2): treppenplakat(k,r)
            else:
                for i in range(40): box(4.45,h+.5,.38+i*.262,.04,.98,.246,W2,.012)
                box(4.43,h+1.03,5.5,.1,.05,10.8,gold,.01); box(4.44,h+.07,5.5,.06,.14,10.8,B1,.01)
                for r in range(3):
                    z=4.14+r*2.48; box(4.455,h+2.05,z,.03,1.9,2.2,paint[r]+"/plaster",.006)
                    for q in(-1,1): box(4.445,h+2.05,z+q*1.1,.04,1.94,.04,W2,.008); box(4.445,h+2.05+q*.95,z,.04,.04,2.24,W2,.008)
                    box(4.41,h+2.62,z,.045,.36,1.9,D,.015); box(4.386,h+2.48,z,.004,.01,1.7,gold,0); say(areas[3*l+r],4.386,h+2.65,z,.15,-PI/2)
                    with at(4.436,h+1.78,z,-PI/2): relief(k,3*l+r)
            box(s*2.85,h+1.48,0,3.43,.31,.16,T,.02)
            for i in range(3): box(s*(1.12+i*.67),h+1.54,0,.055,3.12,.12,D,.012)
            for y in(.03,3.08): box(s*1.79,h+y,0,1.4,.06,.12,D,.01)
    for i,h in enumerate((3.32,6.99)):
        box(0,h,-.14,9.38,.66,.46,T,.02); box(0,h+.35,-.17,9.56,.07,.58,T,.025); box(0,h-.31,-.38,9.42,.03,.046,gold,.006); box(0,h+.27,-.375,9.2,.014,.012,gold,0)
        say([["WOHNWERK  /  MÖBEL","BAUHOF  /  CAFÉBAU"],["LICHT · LOUNGE · EINRICHTUNG","THEKEN · HOLZ · TECHNIK"]][i][k],0,h-.02,-.38,[.34,.25][i],PI,c="fff0cf/lamp",deep=.03)
    box(0,4.96,0,2.35,2.77,.142,T,.02); 
    for q in(-1,1): box(q*.55,4.96,-.08,.9,2.4,.02,shade(tone,.8)+"/wood",.01)
    # Room side of the panel: slatted dado, framed picture and a gold rail.
    for i in range(15): box(-1.05+i*.15,4.27,.09,.07,1.24,.04,W2,.01)
    box(0,4.92,.095,2.3,.05,.07,gold,.01); box(0,3.72,.09,2.35,.14,.04,B1,.008)
    box(0,5.6,.082,2.1,1.24,.024,paint[2]+"/plaster",.004)
    for q in(-1,1): box(0,5.6+q*.62,.09,2.16,.045,.05,W2,.008); box(q*1.055,5.6,.09,.045,1.28,.05,W2,.008)
    with at(0,5.6,.094,0): relief(k,0)
    # Gallery floor with a joist front, stair and rails.
    box(1,3.55,5.5,7.1,.18,11,["8a5636/wood","3a4246/enamel"][k],0)
    for i in range(23): x=-2.4+i*.3085; box(x,3.646,5.5,.303,.014,10.98,shade(["a8724a","c2a171"][k],R.uniform(.92,1.06))+"/wood",.003)
    for z in(1,10): box(-3.55,3.55,z,2,.2,2,W2,.012)
    for i in range(22):
        y=(i+1)*3.65/22; z=2+(i+.5)*7/22
        box(-3.5,y-.03,z,1.86,.06,.345,W2,.012); box(-3.5,y-.12,z-.14,1.82,.15,.028,B1,.004); box(-3.5,y+.001,z-.168,1.82,.012,.022,gold,.003)
        if i%2==0: rod((-2.61,y,z),(-2.61,y+1,z),.03,D,8); rod((-2.54,3.65,z),(-2.54,4.66,z),.03,D,8); ball(-2.61,y+.55,z,.026,.026,.026,gold,8,5)
    for x in(-2.62,-4.38): box(x,1.72,5.5,.05,.3,7.9,B1,.012,pitch=-m.atan2(3.65,7))
    tube([(-2.61,1.08,1.9),(-2.61,1.08,2),(-2.61,4.73,9),(-2.61,4.73,9.12)],.036,gold,10); rod((-2.54,4.66,2),(-2.54,4.66,9),.07,gold,10)
    box(-3.54,4.14,2,1.99,1,.08,D,.02); box(-3.51,2.71,2.06,1.51,.363,.085,T,.02); say("1. OG",-3.44,2.71,2.012,.2,PI)
    with at(-3.95,2.71,2.012,PI): prism([(-.022,-.09),(.022,-.09),(.022,.02),(.07,.02),(0,.1),(-.07,.02),(-.022,.02)],0,.01,"ffedc5/enamel")
    # Notice board on the rear wall and the till sign.
    panel(2.84,2.43,10.87,2.44,1.18,.07,D,gold); box(2.84,3.04,10.83,2.5,.05,.12,W2,.012)
    panel(2.95,2.34,1.48,1.59,.37,.08,T,gold); say("KASSE  /  01",2.95,2.34,1.524,.14); 
    for d in(-.62,.62): rod((2.95+d,2.51,1.48),(2.95+d,3.44,1.48),.014,gold,6)
    # Oak wainscot carries on along the rear wall.
    for i in range(34): box(-4.3+i*.262,.5,10.895,.246,.98,.04,W2,.012)
    box(0,1.03,10.88,8.9,.05,.1,gold,.01); box(0,.07,10.88,8.9,.14,.06,B1,.01)
    title=["SPIEGEL  /  BILDER","WERKZEUG  /  FARBEN"][k]
    panel(-.84,3.12,10.86,2.5,.3,.06,T,gold); say(title,-.84,3.12,10.826,.15,PI)
    if k==0:
        with at(-.84,0,10.92,PI):
            for x,y,r in((-1.55,2.3,.4),(-.72,1.62,.27),(-.78,2.55,.22)):
                with at(x,y,0,0,PI/2):
                    lathe(0,0,0,[(0,0),(r+.035,0),(r+.035,.04),(r,.046),(r-.006,.03),(0,.03)],[gold,W2,gold][int(r*10)%3],48); lathe(0,.03,0,[(0,.002),(r-.004,.002),(r-.004,0),(0,0)],"dbe9ec/metal",48)
            for n,(x,y,w,h) in enumerate(((.12,2.2,.72,.98),(.98,2.5,.66,.5),(.98,1.84,.66,.56),(1.78,2.2,.6,.9))):
                F=[W2,D,gold,W2][n]; bg=["efcf9a","f3e6cb","b9cdbb","d99a86"][n]+"/enamel"
                for q in(-1,1): box(x+q*w/2,y,.025,.04,h+.04,.05,F,.006); box(x,y+q*h/2,.025,w,.04,.05,F,.006)
                box(x,y,.012,w-.02,h-.02,.02,bg,0)
                def dot(X,Y,r,c,z=.022):
                    with at(x+X,y+Y,z,0,PI/2): lathe(0,0,0,[(0,0),(r,0),(r,.005),(0,.005)],c+"/enamel",36)
                if n==0: dot(0,.14,.2,"b9573f"); [box(x,y-.2-.07*i,.026,.5-.05*i,.028,.006,"203a38/enamel",0) for i in range(3)]
                elif n==1: dot(-.12,0,.14,"2f6f66"); dot(.1,.04,.1,"dcab57",.027); dot(.16,-.1,.06,"b9573f",.031)
                elif n==2:
                    for i in range(5): box(x-.2+.1*i,y-.16+.045*(i*3%5),.026,.07,.16+.09*(i*3%5),.006,["2f6f66","b9573f","203a38","f3e6cb","dcab57"][i]+"/enamel",0)
                else:
                    tube([(x,y-.36,.03),(x+.02,y+.0,.03),(x-.01,y+.3,.03)],.007,"203a38/enamel",6)
                    for i in range(6): blade((x+.004*i,y-.24+.1*i,.03),(.5 if i%2 else PI-.5),0,.2,.08,"2f6f66/enamel")
def pendel(x,z,drop,tone,top):
    """Pendant lamp under a ceiling at height top."""
    y=top-drop; lathe(x,top-.03,z,[(0,0),(.055,0),(.055,.03),(0,.03)],BRASS,20); rod((x,top-.02,z),(x,y+.2,z),.008,INK,6)
    lathe(x,y,z,[(.205,0),(.2,.012),(.15,.1),(.06,.165),(.03,.21),(0,.21)],tone,30); lathe(x,y,z,[(.198,.004),(.14,.095),(.05,.155),(0,.158)],"fff3dd/enamel",30); lathe(x,y-.002,z,[(.198,0),(.206,0),(.206,.012),(.2,.012)],BRASS,30); ball(x,y+.062,z,.05,.055,.05,"ffdf9c/lamp",14,8)
def polster(x,y,z,w,h,d,c): box(x,y,z,w,h,d,c+"/cloth",min(w,h,d)*.42)
def paket(x,y,z,w,h,d,c,band,turn=0):
    with at(x,y,z,turn):
        box(0,h/2,0,w,h,d,c+"/enamel",.006); box(0,h/2,0,.03,h+.004,d+.004,band+"/cloth",.002); box(0,h/2,0,w+.004,h+.004,.03,band+"/cloth",.002)
        for q in(-1,1): ball(q*.042,h+.022,0,.045,.02,.022,band+"/cloth",12,6)
        ball(0,h+.018,0,.016,.016,.016,band+"/cloth",8,5)
def etage(k):
    """What fills the upper floor of a department store. Same origin as the hall."""
    F,TOP=3.655,7.24; W2="9b623e/wood"; DARKW="7d4d30/wood"
    for z in(.72,3.5,6.5,9.05): box(1,TOP-.09,z,6.98,.18,.13,W2,.014); box(1,TOP-.187,z,6.98,.014,.05,GOLD,.003)
    # Runners lead along both aisles and past the front.
    tone=["2f6f66","a34d38"][k]
    for x in(-.13,1.97):
        box(x,F+.004,6.75,.6,.008,7.1,tone+"/cloth",.003)
        for q in(-1,1): box(x+q*.265,F+.0055,6.75,.022,.008,7.06,"efdcb4/cloth",.002)
        for e in(-1,1):
            for i in range(20): box(x-.285+i*.03,F+.003,6.75+e*3.57,.008,.005,.05,"efdcb4/cloth",0)
    if k==0:
        # Reading corner on a round rug, seen from the stairs.
        lathe(2.35,F,1.72,[(0,.012),(1.2,.012),(1.22,.006),(1.22,0)],"e9d9b9/cloth",56)
        for r,c in((1.12,"b9573f"),(.8,"2f6f66"),(.46,"dcab57")): lathe(2.35,F+.0122,1.72,[(r-.05,0),(r-.045,.003),(r,.003),(r+.005,0)],c+"/cloth",56)
        with at(2.35,F,.98):
            for x in(-.88,.88):
                for z in(-.27,.3): lathe(x,0,z,[(0,0),(.018,0),(.03,.15),(0,.15)],W2,14)
            box(0,.2,0,1.94,.13,.8,DARKW,.02)
            for q in(-1,1): polster(q*.44,.35,.05,.86,.21,.7,"2f6f66"); polster(q*.44,.64,-.29,.84,.5,.21,"2f6f66"); polster(q*.98,.44,0,.2,.46,.84,"28615a")
            for x,c,a in((-.66,"dcab57",.25),(-.3,"b9573f",-.2),(.62,"efdcb4",-.3)):
                with at(x,.6,-.12,a,0): box(0,.03,0,.36,.34,.12,c+"/cloth",.055,pitch=-.3)
        with at(2.35,F,2.12):
            lathe(0,.36,0,[(0,0),(.40,0),(.42,.012),(.42,.028),(.41,.036),(0,.036)],W2,44); lathe(0,.35,0,[(.421,.018),(.425,.018),(.425,.036),(.421,.036)],GOLD,44)
            for i in range(3): a=i*m.tau/3+.4; rod((.14*m.sin(a),.36,.14*m.cos(a)),(.33*m.sin(a),0,.33*m.cos(a)),.034,W2,10)
            for i,(w,c) in enumerate(((.27,"b9573f"),(.24,"efdcb4"),(.22,"234c43"))): box(-.12,.41+i*.028,.02,w,.026,.19,c+"/cloth",.004,turn=.1*i); box(-.12,.41+i*.028,.022,w-.012,.018,.19,"fbf4e2/plaster",0,turn=.1*i)
            lathe(.17,.396,-.08,[(0,0),(.035,0),(.062,.05),(.05,.12),(.026,.16),(.034,.185),(.028,.185),(0,.15)],"dcab57/enamel",26)
            for i in range(5): a=i*1.3; top=(.17+.09*m.sin(a),.76+.03*(i%3),-.08+.09*m.cos(a)); tube([(.17,.55,-.08),(.17+.03*m.sin(a),.66,-.08+.03*m.cos(a)),top],.003,"60793e/enamel",5); ball(*top,.022,.03,.022,["efdcb4","b9573f"][i%2]+"/cloth",9,6)
        with at(3.9,F,.86): stehlampe()
        with at(3.92,F,2.28): hochpflanze()
        with at(.98,F,.72): hochpflanze()
        # Gift table on the other side.
        with at(-1.3,F,1.28):
            box(0,.74,0,1.5,.045,.72,W2,.014); box(0,.66,0,1.38,.1,.6,DARKW,.008); box(0,.17,0,1.36,.03,.56,W2,.008)
            for x in(-.67,.67):
                for z in(-.29,.29): box(x,.36,z,.055,.72,.055,W2,.01)
            for v in((-.5,.763,.05,.3,.22,.26,"b9573f","efdcb4",.15),(-.48,.985,.05,.2,.13,.18,"efdcb4","2f6f66",-.2),(-.08,.763,-.1,.26,.32,.24,"234c43","dcab57",-.1),(.03,.763,.22,.2,.1,.17,"dcab57","b9573f",.4),(-.36,.186,0,.42,.3,.36,"dcab57","234c43",.05),(.2,.186,0,.4,.22,.38,"b9573f","dcab57",-.08),(.21,.408,0,.28,.15,.26,"efdcb4","b9573f",.2)): paket(*v)
            for i,c in enumerate(("b9573f","2f6f66","dcab57")):
                lathe(.34+.12*i,.763,-.14,[(0,0),(.042,0),(.042,.2),(0,.2)],c+"/enamel",20); lathe(.34+.12*i,.963,-.14,[(0,0),(.006,.0),(.004,.03),(0,.03)],INK,6); ball(.34+.12*i,1.0,-.14,.008,.02,.008,"ffc766/lamp",8,6)
            with at(.46,.763,.17,PI): panel(0,.11,0,.34,.2,.018,GREEN,GOLD); text("GESCHENKE",0,.125,.011,.05,"ffedc5/enamel",.003); text("wir packen ein",0,.066,.011,.034,"dcb674/enamel",.003)
        for x,z,d,c in((1.75,1.6,.95,"234c43/enamel"),(2.4,1.95,1.25,"b9573f/enamel"),(2.95,1.5,.8,"dcab57/enamel"),(-1.3,1.28,1.1,"234c43/enamel")): pendel(x,z,d,c,TOP)
    else:
        # Joiner's bench with vice, plane and a half finished counter top.
        with at(2.3,F,1.45):
            box(0,.86,0,2.1,.08,.78,"c79a63/wood",.01); box(0,.79,.3,2.02,.1,.1,W2,.01); box(0,.2,0,1.74,.04,.56,"b38354/wood",.008)
            for x in(-.86,.86):
                for z in(-.28,.28): box(x,.41,z,.1,.82,.1,"b38354/wood",.012)
                box(x,.13,0,.08,.09,.6,W2,.01)
            box(.1,.925,-.05,1.24,.05,.44,"e2c79b/wood",.01)
            for i in range(4): box(.1,.9505,-.2+.1*i,1.22,.002,.004,"b38354/wood",0)
            # Plane on the panel, curls beside it.
            box(.34,.98,-.03,.24,.05,.07,"6d3a22/wood",.01,turn=.12); box(.36,1.035,-.03,.03,.09,.05,W2,.012,turn=.12,roll=.25); ball(.26,1.02,-.02,.018,.022,.018,W2,10,7); box(.32,1.02,-.03,.05,.06,.045,STEEL,.002,turn=.12,roll=-.6)
            for i in range(6):
                x,z=-.18+.09*i,.1+.03*(i%3); tube([(x+.018*m.cos(q*.7)*(1-q*.05),.968+.018*m.sin(q*.7),z+q*.006) for q in range(12)],.0025,"edd6ac/wood",4,caps=False)
            # Vice.
            box(-.92,.84,.46,.24,.16,.05,"b38354/wood",.01); rod((-.92,.82,.36),(-.92,.82,.58),.03,STEEL,12); rod((-1.02,.82,.575),(-.82,.82,.575),.014,STEEL,8)
            box(-.6,.915,.18,.05,.03,.28,"b9573f/enamel",.008,turn=.5); box(-.6,.915,.02,.16,.045,.05,STEEL,.008,turn=.5)
            rod((-.86,.91,-.2),(-.62,.91,-.25),.02,"dcab57/enamel",8); rod((-.62,.91,-.25),(-.52,.91,-.27),.007,STEEL,6)
            # Drawers of screws and tins of oil below.
            for i in range(3): box(-.5+.5*i,.33,0,.42,.22,.46,["234c43","dcab57","934329"][i]+"/enamel",.012); box(-.5+.5*i,.36,.235,.14,.025,.02,STEEL,.006)
            for i in range(3): lathe(.8,.9,-.24+.17*i,[(0,0),(.062,0),(.062,.12),(.055,.13),(0,.13)],["dbab63/metal","234c43/enamel","b9573f/enamel"][i],24); lathe(.8,.93,-.24+.17*i,[(.0635,0),(.0635,.07),(.062,.07)],"fff3dd/enamel",24)
        # Timber rack against the front wall, boards of every kind standing in it.
        with at(-1.3,F,.62):
            for x in(-.95,-.31,.31,.95): box(x,1.1,-.12,.07,2.2,.07,W2,.01); box(x,.16,.1,.07,.06,.5,W2,.01)
            for y in(.16,1.25,2.12): box(0,y,-.12,1.97,.07,.08,W2,.01)
            c=["c79a63","8a5636","e2c79b","6d3a22","b38354","a8724a"]; x=-.86
            for i in range(15):
                w=.07+.05*(i*7%4)/3
                if any(abs(x+w/2-q)<.085 for q in(-.31,.31)): x+=.09
                h=1.55+.62*((i*5)%7)/7; box(x+w/2,.2+h/2,.055,w-.008,h,.03+.015*(i%3),c[i*5%6]+"/wood",.004,pitch=-.05); x+=w+.004
                if x>.86: break
        # Tins of paint built to a pyramid beside it.
        with at(.32,F,.72):
            cs=["b9573f","2f6f66","dcab57","efdcb4","203a38","7f9a9c"]
            j=0
            for l in range(3):
                for i in range(3-l):
                    x=-.22+.22*i+.11*l; y=.262*l; c=cs[j%6]; j+=1
                    lathe(x,y,0,[(0,0),(.1,0),(.104,.008),(.1,.016),(.1,.236),(.105,.244),(.1,.256),(.08,.256),(.076,.248),(0,.248)],STEEL,30); lathe(x,y+.04,0,[(.1015,0),(.1015,.16),(.1,.16)],c+"/enamel",30); box(x,y+.12,.1,.09,.06,.006,"fff3dd/enamel",.003)
        for x,z,d,c in((1.6,1.45,.95,"934329/enamel"),(2.3,1.45,.95,"234c43/enamel"),(3.,1.45,.95,"934329/enamel"),(-1.3,1.3,.85,"234c43/enamel")): pendel(x,z,d,c,TOP)
        with at(3.98,F,.72): blumentopf()
def van_ladung():
    D="182f31/enamel"
    for j in(-1,0,1):
        for y in(1.01,1.6):
            z=j*.54+.134; box(-2.772,y,z,.012,.154,.18,"eee9dc/enamel",.003)
            for i in range(10): box(-2.7785,y+.02,z+(i-4.5)*.013,.003,.073,.004 if i%3 else .009,D,0)
            box(-2.7785,y-.047,z,.003,.014,.12,D,0)
    for s in(-1,1): rod((-2.739,.78,s*.859),(-2.739,2.46,s*.859),.036,"a1aaa8/metal")
def van_tuer(s):
    box(0,0,-s*.445,.05,1.77,.886,"e6e3d6/enamel",.018); box(-.032,0,-s*.445,.014,.86,.886,"20504a/enamel",.004)
    box(-.03,.62,-s*.445,.012,.34,.6,"33434f/glass",.004); tube([(-.03,-.28,-s*.78),(-.075,-.25,-s*.78),(-.075,.25,-s*.78),(-.03,.28,-s*.78)],.014,GOLD,8)
    for h in(-.63,.63): box(.03,h,-s*.445,.014,.047,.816,"8c9596/metal",.004); lathe(0,h-.05,0,[(.028,0),(.028,.1),(0,.1)],"8c9596/metal",10)
    box(.03,0,-s*.443,.012,1.21,.045,"8c9596/metal",.004)
def van_blinker(s): box(-2.81,2.486,s*.886,.084,.082,.164,"ffa736/lamp",.014); box(2.746,.86,s*.827,.038,.085,.174,"ffa736/lamp",.012)

# ------------------------------------------------------------ bus
def bus_innen():
    gold="dfa84a/metal"; seat,back="226365/cloth","265254/cloth"
    box(0,1.18,0,8.06,.08,1.97,"555f62/cloth",.006)
    for i in range(27): box(-3.9+i*.3,1.222,0,.012,.006,.6,"6e797c/metal",0)
    for s in(-1,1):
        rod((-3.63,2.669,s*.37),(3.76,2.669,s*.37),.028,gold)
        for i in range(9): tube([(-3.2+i*.78,2.66,s*.37),(-3.2+i*.78,2.52,s*.37)],.006,"20282b/cloth",4); lathe_z(-3.2+i*.78,2.47,s*.37-.008,.045,.016,"20282b/enamel")
        for row in range(7):
            if s<0 and row==1: continue
            x=-3.37+row*1.12; z=s*.637
            tube([(x,1.23,z),(x,1.62,z)],.032,"748580/metal",10); box(x,1.235,z,.24,.02,.3,"748580/metal",.005)
            box(x,1.62,z,.51,.1,.55,seat,.04); box(x-.01,1.665,z,.44,.05,.48,"2f7a78/cloth",.022)
            box(x+.236,1.92,z,.1,.6,.55,back,.04,roll=-.06); box(x+.185,1.92,z,.03,.48,.46,"2f7a78/cloth",.014,roll=-.06); box(x+.262,2.24,z,.09,.16,.3,back,.035,roll=-.06)
            tube([(x+.24,2.02,z-.27),(x+.31,2.2,z-.21),(x+.31,2.2,z+.21),(x+.24,2.02,z+.27)],.0135,gold,7)
            if row%2==0: rod((x+.26,1.22,s*.37),(x+.26,2.67,s*.37),.028,gold); box(x+.26,1.95,s*.37,.05,.07,.05,"b23a30/enamel",.012)
    box(-3.89,1.6,.56,.25,.5,.66,"223438/enamel",.04); box(-3.79,1.86,.56,.06,.02,.4,"55f0a0/lamp",.004)
    tube([(-3.86,1.8,.595),(-3.76,1.97,.595)],.02,"12282e/enamel",8)
    tube([(-3.76+.05*m.sin(m.tau*i/20),1.97+.13*m.sin(m.tau*i/20),.595+.2*m.cos(m.tau*i/20)) for i in range(21)],.014,"12282e/cloth",7,caps=False); rod((-3.76,1.97,.4),(-3.76,1.97,.79),.018,"12282e/enamel")
def bus_teile():
    """Lamps, wipers, mirrors and arches outside."""
    G="234c43/enamel"
    for s in(-1,1):
        box(-4.21,.74,.8*s,.06,.24,.42,"b9c4c4/metal",.03); box(4.21,.74,.8*s,.05,.26,.4,"3a2422/enamel",.03)
        for j in range(3):
            for e,c in((-1,"fff4d4"),(1,"ff4535")):
                with at(e*4.235,.745,s*(.69+.108*j),0,0,-e*PI/2): lathe(0,0,0,[(.047,0),(.047,.012),(.03,.024),(0,.028)],c+"/lamp",16)
        z=s*.87
        rod((-4.22,1.32,z*.32),(-4.225,1.63,z*.78),.019,"0c1419/enamel"); rod((-4.23,1.54,z*.14),(-4.23,1.68,z*.92),.02,"101919/cloth")
        tube([(-3.94,2.68,s),(-4.25,2.68,s*1.22),(-4.37,2.58,s*1.33)],.018,"1c2a2a/enamel",8); box(-4.37,2.36,s*1.33,.12,.5,.22,G,.045); box(-4.305,2.36,s*1.33,.012,.42,.17,"9cbdc3/metal",.004)
        for ax in(-2.86,2.86): tube([(ax+.545*m.cos(PI*i/20),.397+.545*m.sin(PI*i/20),s*1.1) for i in range(21)],.03,"222e32/cloth",8)
def bus_rad():
    for s in(-1,1):
        with at(0,0,s*.87,0 if s>0 else PI):
            with at(0,0,0,0,PI/2):
                lathe(0,0,0,[(.23,-.11),(.32,-.115),(.342,-.09),(.35,-.05),(.35,.05),(.342,.09),(.32,.115),(.23,.11)],"1a1b1d/cloth",30); lathe(0,0,0,[(.23,.11),(.222,.1),(.2,.05),(.1,.035),(0,.035)],"a6abad/metal",28); lathe(0,0,0,[(.085,.035),(.08,.1),(.06,.115),(0,.118)],"cb9857/metal",20)
            for i in range(7):
                a=m.tau*i/7; tube([(.06*m.cos(a),.06*m.sin(a),.07),(.205*m.cos(a),.205*m.sin(a),.085)],.021,"c8cece/metal",8)
                q=a+.45; tube([(.115*m.cos(q),.115*m.sin(q),.03),(.115*m.cos(q),.115*m.sin(q),.055)],.012,"20282b/metal",6)
    rod((0,0,-.8),(0,0,.8),.07,"333a3d/metal")
def bus_blinker():
    for e in(-1,1): box(4.231*e,1.03,-.935,.07,.12,.21,"ffab1b/lamp",.02)
def scheibe(w,h,d=.02): box(0,0,0,w,h,d,"dff2f5/glass",.004)
def bus_glas():
    for e in(-1,1): box(4.09*e,2,0,.02,1.52,2.07,"33454c/glass",.004)
    for s in(-1,1):
        for i in range(7):
            if s<0 and i==1: continue
            box(-3.48+1.16*i,2.02,1.01*s,1.15,1.55,.01,"33454c/glass",.003)

# ------------------------------------------------------------ parking, cycling, bus stop
def parkbucht():
    for s in(-1,1): box(s*2.52,.006,0,.08,.012,2.14,"efe6d2/stone",.003); box(0,.006,s*1.07,5.1,.012,.07,"efe6d2/stone",.003)
    lathe(-2.31,0,-1.34,[(.09,0),(.09,.02),(.036,.05),(.034,2.42),(0,2.45)],"939d9a/metal",12)
    box(-2.31,2.02,-1.325,.6,.7,.04,"e9eef0/enamel",.03); box(-2.31,2.02,-1.3,.56,.66,.012,"295b9b/enamel",.02); say("P",-2.31,2.09,-1.293,.44,c="ffffff/enamel"); say("KIEZ",-2.31,1.77,-1.293,.085,c="ffffff/enamel")
    box(-2.31,2.41,-1.31,.62,.05,.2,"234c43/enamel",.015); box(-2.31,2.378,-1.25,.5,.014,.04,"ffefb3/lamp",.002)
    for i in range(5): box(-1.97+i*.985,.026,-.998,.975,.11,.14,shade("9a9b94",R.uniform(.95,1.06))+"/stone",.02)
    for x in(-1.62,1.62):
        prism_x(x,.67,[(-.09,0),(.09,0),(.075,.07),(.03,.11),(-.05,.115),(-.09,.1)],-.958,.026,"303d40/cloth")
        for d in(-.19,.19): box(x+d,.085,-.872,.15,.04,.01,"dfa84a/enamel",.003,pitch=-.35)
        box(x,.004,.952,.64,.014,.18,"263436/metal",.003)
        for i in range(10): box(x-.279+i*.062,.012,.952,.024,.01,.16,"929f9f/metal",.002)
    for s in(-1,1):
        for j in range(5): box(2.42*s,.011,-.74+.37*j,.067,.012,.169,"dfa84a/stone",.002,turn=s*.37)
def prism_x(x,w,o,z,y,c):
    n=len(o); vs=[(x+s*w/2,y+b0,z+a) for s in(-1,1) for a,b0 in o]
    add(vs,[tuple(range(n)),tuple(range(n,2*n))[::-1]]+[(i,n+i,n+(i+1)%n,(i+1)%n) for i in range(n)],c)
def rollstuhl():
    box(.15,.044,-1.49,4.46,.01,.78,"305d90/stone",.002)
    for i in range(10): box(-1.83+i*.44,.051,-1.49,.076,.006,.75,"efe6d2/stone",0,turn=.35)
    X,Y,Z=-2.31,2.016,-1.385
    box(X,Y,Z,.53,.64,.035,"e9eef0/enamel",.02); box(X,Y,Z-.017,.5,.61,.01,"295b9b/enamel",.015)
    with at(X,Y,Z-.028,PI):
        c="ffffff/enamel"; w=.014
        tube([(-.02+.12*m.cos(a),-.09+.12*m.sin(a),0) for a in[m.radians(100+i*13) for i in range(20)]],w,c,6); ball(-.035,.215,0,.036,.036,.012,c,12,6)
        tube([(-.035,.15,0),(-.02,.0,0),(.09,.0,0),(.15,-.13,0),(.19,-.12,0)],w,c,6); tube([(-.03,.09,0),(.075,.085,0)],w*.85,c,6)
def radstaender():
    for j in range(4):
        x=(j-1.5)*.81; tube([(x,0,-.43),(x,.78,-.43),(x,.88,-.34),(x,.9,-.24),(x,.9,.24),(x,.88,.34),(x,.78,.43),(x,0,.43)],.027,"a7b3b4/metal",10); tube([(x,.48,-.43),(x,.48,.43)],.018,"dfa84a/metal",8)
        for s in(-1,1): lathe(x,0,s*.43,[(.075,0),(.075,.015),(.035,.03)],"234c43/enamel",14)
def beetlampe():
    G="234c43/enamel"; lathe(0,0,0,[(.14,0),(.14,.04),(.08,.08),(.045,.2),(.04,2.4),(.03,2.65),(0,2.66)],G,16)
    lathe(0,2.4,0,[(.29,0),(.295,.015),(.22,.12),(.11,.2),(.05,.23),(.04,.3),(0,.31)],G,26); lathe(0,2.4,0,[(.27,.008),(.17,-.045),(0,-.065)],"ffdc98/lamp",20); lathe(0,2.7,0,[(.03,0),(.045,.04),(.015,.08),(0,.12)],BRASS,12)
def haltestelle():
    G="234c43/enamel"; lathe(-1.7,0,0,[(.12,0),(.12,.03),(.05,.07),(.034,.12),(.034,2.76),(0,2.8)],G,14)
    with at(-1.7,2.37,0,0,PI/2): lathe(0,-.04,0,[(0,0),(.35,0),(.37,.012),(.37,.068),(.35,.08),(0,.08)],"dfa84a/enamel",36)
    for s in(0,PI):
        with at(-1.7,2.37,0,s):
            tube([(.3*m.cos(m.tau*i/32),.3*m.sin(m.tau*i/32),.041) for i in range(33)],.012,G,5,caps=False); text("H",0,0,.046,.42,G,.012)
    box(-1.69,1.36,0,.67,.91,.08,G,.025); box(-1.69,1.3,.043,.58,.7,.006,"f5ecd8/enamel",.004)
    for j in range(7): box(-1.71-(j%3)*.03,1.38-j*.062,.048,.44-(j%3)*.06,.014,.003,"234c43/enamel",0); box(-1.45,1.38-j*.062,.048,.05,.022,.003,"c98f3d/enamel",0)
def wartelicht(): box(0,2.43,.327,2.55,.03,.1,"dfe3df/enamel",.006); box(0,2.412,.327,2.45,.012,.07,"fff1c8/lamp",.002)
def wartescheibe(): scheibe(2.65,2.17,.02)
def autoblinker():
    for s in(-1,1): box(s*2.2,.72,.66,.05,.09,.2,"ff9d19/lamp",.016)

# ------------------------------------------------------------ furniture of the square
def stehlampe():
    lathe(0,0,0,[(0,0),(.209,0),(.209,.024),(.06,.056),(.017,.09),(.014,1.42),(.07,1.46),(0,1.46)],"cc944e/metal",28)
    n=24; prof=[(.285,1.28),(.172,1.63),(.157,1.644)]; lathe(0,0,0,prof,"ffe9c9/cloth",n)
    for i in range(n): a=m.tau*i/n; tube([(.287*m.sin(a),1.282,.287*m.cos(a)),(.174*m.sin(a),1.63,.174*m.cos(a))],.003,"dcc39a/cloth",4,caps=False)
    for r,y in((.288,1.282),(.174,1.63)): tube([(r*m.sin(m.tau*i/n),y,r*m.cos(m.tau*i/n)) for i in range(n+1)],.006,"cc944e/metal",5,caps=False)
    ball(0,1.35,0,.05,.07,.05,"ffcc77/lamp",12,8); tube([(.09,1.28,0),(.09,1.12,0)],.003,"cc944e/metal",4); ball(.09,1.11,0,.012,.012,.012,"cc944e/metal",8,5)
def hochpflanze():
    lathe(0,0,0,[(0,0),(.173,0),(.21,.396),(.232,.433),(.22,.44),(.2,.44),(.195,.40),(0,.40)],"234c43/enamel",28); lathe(0,.42,0,[(.224,0),(.234,.008),(.234,.026),(.222,.03)],"cc944e/metal",28); lathe(0,.4,0,[(.195,0),(0,.02)],SOIL,16)
    for i in range(5):
        a=i*1.256; top=(.1*m.sin(a),.95+.1*(i%3),.1*m.cos(a)); tube([(.04*m.sin(a),.4,.04*m.cos(a)),(.07*m.sin(a+.5),.7,.07*m.cos(a+.5)),top],.012,"60492e/wood",6)
        for j in range(7): q=a+j*.9; blade(top,q,R.uniform(-.7,.7),.3,.12,["53723a","749350","456b34"][j%3]+"/enamel")
def buecherregal():
    for s in(-1,1): box(.278*s,.462,0,.034,.924,.37,"794428/wood",.008)
    box(0,.46,-.175,.54,.9,.012,"6a3a22/wood",0)
    for k in range(3): box(0,.067+.42*k,0,.54,.033,.37,"99562d/wood",.006)
    cs=["234c43","ffe9c9","913d21","282934","cc944e","5d8f86"]
    for k in range(2):
        x=-.255
        while x<.235:
            w=R.uniform(.017,.034); h=R.uniform(.24,.335); c=cs[R.randrange(6)]; box(x+w/2,.086+.42*k+h/2,.01,w-.002,h,R.uniform(.24,.29),c+"/cloth",.004); box(x+w/2,.086+.42*k+h*.8,.158,w*.7,.02,.004,"dcb674/enamel",0); x+=w
    lathe(0,.924,0,[(0,0),(.155,0),(.157,.01),(.157,.022),(0,.022)],"212322/enamel",32); lathe(0,.946,0,[(.05,0),(0,.002)],"b23a30/enamel",20); tube([(.227,.905,.143),(.227,.96,.143),(.13,.965,.085),(.099,.952,.066)],.006,"cc944e/metal",7)
def blumentopf():
    lathe(0,0,0,[(0,0),(.173,0),(.21,.82),(.232,.895),(.22,.91),(.2,.91),(.195,.86),(0,.86)],"bb694a/stone",28); lathe(0,.88,0,[(.224,0),(.235,.01),(.235,.026),(.222,.03)],"cc944e/metal",28); lathe(0,.86,0,[(.195,0),(0,.02)],SOIL,16)
    for i in range(24):
        a=i*2.4; r=.06+.17*(i%5)/5; h=1.08+.13*m.sin(i*7); tube([(r*.4*m.sin(a),.87,r*.4*m.cos(a)),(r*m.sin(a),h,r*m.cos(a))],.004,"60793e/enamel",4); flower(r*m.sin(a),h,r*m.cos(a),["d5534e","ffe9c9","dfa84a"][i%3],.045)
        blade((r*.7*m.sin(a),.95,r*.7*m.cos(a)),a,.3,.17,.07,["53723a","749350"][i%2]+"/enamel")
def kiezuhr():
    G="234c43/enamel"; lathe(0,0,0,[(0,0),(.222,0),(.226,.058),(.12,.09),(.067,.105),(.05,.174),(.039,.2),(.039,1.2),(.06,1.22),(0,1.24)],G,24)
    with at(0,1.49,0,0,PI/2): lathe(0,0,0,[(0,-.063),(.276,-.063),(.293,-.041),(.293,.04),(.283,.063),(.265,.063),(.262,.05),(0,.05)],"cc944e/metal",40); lathe(0,.05,0,[(.262,0),(.262,.008),(0,.008)],"fff6e3/enamel",40)
    for i in range(60):
        a=i*m.tau/60; big=i%5==0
        with at(0,1.49,.06,0,0,-a): box(0,.232 if big else .243,0,.012 if big else .004,.044 if big else .02,.004,G,0)
    lathe_z(0,1.49,.058,.02,.045,"cc944e/metal")
def zeiger(j): l=.14+j*.065; prism([(-.011,-.03),(.011,-.03),(.013,l*.7),(0,l),(-.013,l*.7)],-.003,.003,"234c43/enamel")
def brunnenstein():
    c="b1a181/stone"; lathe(0,0,0,[(0,0),(.195,0),(.201,.08),(.12,.11),(.097,.146),(.084,.548),(.15,.6),(.296,.68),(.301,.741),(.275,.745),(.268,.71),(0,.69)],c,32); lathe(0,.735,0,[(.27,0),(.15,.002),(0,.002)],"4babad/glass",28)
    lathe(0,.7,0,[(.04,0),(.03,.08),(.05,.1),(.03,.12)],c,14); ball(0,.87,0,.075,.075,.075,"cc944e/metal",18,11)
    for i in range(12):
        s,k=m.sin(i*.524),m.cos(i*.524); tube([(s*.05,.93,k*.05),(s*.11,.95,k*.11),(s*.18,.87,k*.18),(s*.22,.74,k*.22)],.005,"bfeef0/glass",5)

def terrassentisch():
    """Bistro table with two chairs, seats at z +-0.81, plates at y 0.74."""
    G="234c43/enamel"
    lathe(0,0,0,[(0,0),(.255,0),(.272,.014),(.235,.036),(.09,.05),(.05,.1),(.036,.13),(.036,.66),(.17,.695),(0,.70)],IRON,28)
    lathe(0,.70,0,[(0,0),(.52,0),(.533,.01),(.533,.03),(.525,.037),(0,.037)],"8a5a37/wood",44); lathe(0,.70,0,[(.5345,.013),(.5365,.015),(.5365,.025),(.5345,.027)],BRASS,44)
    for i in range(-5,6): w=.52*m.sqrt(max(0,1-(i*.0945/.52)**2)); box(0,.7375,i*.0945,2*w,.0015,.004,"4f301d/wood",0)
    # Lantern and a small herb pot instead of loose clutter.
    lathe(.2,.737,.06,[(0,0),(.05,0),(.052,.006),(.052,.014),(0,.014)],BRASS,18); lathe(.2,.751,.06,[(.044,0),(.044,.09)],"dff2f5/glass",16); lathe(.2,.751,.06,[(0,0),(.024,0),(.024,.05),(0,.052)],"fff0d4/lamp",12); lathe(.2,.841,.06,[(.05,0),(.046,.02),(.014,.034),(0,.036)],BRASS,18)
    lathe(-.17,.737,-.05,[(0,0),(.04,0),(.052,.07),(.055,.075),(.048,.078),(.045,.066),(0,.064)],"bb694a/stone",18)
    for i in range(16): a=i*2.4; blade((-.17+.02*m.sin(a),.8,-.05+.02*m.cos(a)),a,.7,.09,.03,["53723a","749350"][i%2]+"/enamel")
    for s in(-1,1):
        z=.81*s
        for e in(-1,1):
            tube([(e*.225,0,z-s*.2),(e*.2,.42,z-s*.18)],.013,G,8); tube([(e*.225,0,z+s*.235),(e*.2,.43,z+s*.2),(e*.195,.62,z+s*.235),(e*.18,.86,z+s*.275),(e*.12,.905,z+s*.284),(0,.915,z+s*.286)],.013,G,8)
            tube([(e*.21,.24,z-s*.19),(e*.212,.24,z+s*.217)],.008,G,6)
        tube([(-.21,.42,z-.19),(.21,.42,z-.19)],.012,G,7); tube([(-.21,.42,z+.19),(.21,.42,z+.19)],.012,G,7)
        for i in range(6): box(0,.437,z+(i-2.5)*.074,.44,.02,.066,"b38354/wood",.006)
        for y in(.6,.69,.78): box(0,y,z+s*(.232+(y-.6)*.17),.4,.06,.016,"b38354/wood",.005,pitch=-s*.16)
        box(0,.469,z-s*.01,.42,.045,.4,"T/cloth",.02)

# ------------------------------------------------------------ water, rain, plain panes
def wasser(r,y): lathe(0,0,0,[(r,y),(r*.66,y),(r*.33,y),(0,y)],"529f96/glass",64)
def strahl():
    vs=[];fs=[];n,rows=10,20
    for j in range(rows+1): vs+=[(m.cos(m.tau*i/n),-.5+j/rows,m.sin(m.tau*i/n)) for i in range(n)]
    for j in range(rows):
        for i in range(n): k=(i+1)%n; fs.append((j*n+i,(j+1)*n+i,(j+1)*n+k,j*n+k))
    add(vs,fs,"ffffff/glass")
def regentropfen(): lathe(0,-.075,0,[(0,0),(.0045,.006),(.0055,.02),(.003,.08),(0,.15)],"dff2f5/glass",5)
def schneeflocke():
    for i in range(3):
        with at(0,0,0,0,0,i*PI/3):
            box(0,0,0,.034,.0035,.002,"ffffff/enamel",0)
            for s in(-1,1):
                for q in(-1,1): box(s*.0125,q*.003,0,.008,.0025,.002,"ffffff/enamel",0,roll=s*q*.9)

TITLES=["OBSTHOF","RÖSTEREI","BACKSTUBE"]
jobs={**{"Marktladen%d"%k:(lambda k=k:marktladen(k)) for k in range(3)},**{"Markttitel%d"%i:(lambda t=t:markttitel(t)) for i,t in enumerate(TITLES)},"Saftkarton":saftkarton,**{"Marmeladenglas%d"%j:(lambda j=j:marmeladenglas(j)) for j in range(3)},"Backglas":backglas,"Vorratsglas":vorratsglas,"Dose":dose,"Milchflasche":milchflasche,"Teigrollen":teigrollen,
 **{"Endregal%d"%i:(lambda t=t:endregal(t)) for i,t in enumerate(["Obst","Roest","Brot"])},
 "Palette":palette,"Poller":poller,"Depot":depot,"Feinkost":feinkost,"Markthalle":markthalle,"Feinkostregal":feinkostregal,"Probierinsel":probierinsel,"Rueckwand0":lambda:rueckwand(0),"Rueckwand1":lambda:rueckwand(1),"Kaufhaus0":lambda:kaufhaus(0),"Kaufhaus1":lambda:kaufhaus(1),"Etage0":lambda:etage(0),"Etage1":lambda:etage(1),
 "Vanladung":van_ladung,"Vantuer0":lambda:van_tuer(-1),"Vantuer1":lambda:van_tuer(1),"Vanblinker0":lambda:van_blinker(-1),"Vanblinker1":lambda:van_blinker(1),
 "Businnen":bus_innen,"Busteile":bus_teile,"Busrad":bus_rad,"Busblinker":bus_blinker,"GlasBus":bus_glas,
 "Parkbucht":parkbucht,"Rollstuhlplatz":rollstuhl,"Radstaender":radstaender,"Beetlampe":beetlampe,"Haltestelle":haltestelle,"Wartelicht":wartelicht,"GlasWarte":wartescheibe,"Autoblinker":autoblinker,"Terrassentisch":terrassentisch,
 "Stehlampe":stehlampe,"Hochpflanze":hochpflanze,"Buecherregal":buecherregal,"Blumentopf":blumentopf,"Kiezuhr":kiezuhr,"Zeiger0":lambda:zeiger(0),"Zeiger1":lambda:zeiger(1),"Brunnenstein":brunnenstein,
 "Wasserbecken":lambda:wasser(2.512,.514),"Wasserschale":lambda:wasser(1.03,1.625),"Strahl":strahl,"Regentropfen":regentropfen,"Schneeflocke":schneeflocke,
 "GlasKuehl":lambda:scheibe(.854,1.71,.006),"GlasEinheit":lambda:box(0,0,0,1,1,1,"dff2f5/glass",0)}
if __name__=="__main__":
    names=sys.argv[1:] or list(jobs)
    if names[0].startswith("part"): k=int(names[0][4]); names=list(jobs)[k::4]
    if names==["list"]: print(" ".join(jobs)); sys.exit()
    for n in names: R.seed(sum(map(ord,n))); jobs[n](); save(n)
