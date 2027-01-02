"""Extension of the cafe in metres: wing, gallery, stairs, cellar, office, salon,
cleaning robot. Same conventions as tests/laden/einbau.py, whose helpers it uses.
Run: KIEZ_OUT=/tmp/ausbau python raeume.py [Name ...], then raeume_import.gd."""
import sys, os
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","laden"))
from einbau import *
import einbau
IR="183333/enamel"; OAK="925738/wood"; GO="d9b685/metal"; PL="efe0c4/plain"; GR="284941/plain"; BEI="d4b992/plain"; LI="ffdc98/lamp"; WALL="c5beb0/plain"; ST="687574/plain"
def boards(x0,dx,n,y,z,w,h,d,tones,r=.003):
    for i in range(n): slab(x0+dx*i,y,z,w,h,d,shade(tones[i%len(tones)],R.uniform(.94,1.05))+"/wood",r)
def wainscot(x0,dx,n,z,skip=(),face=1):
    for j in range(n):
        if j not in skip: box(x0+j*dx,.535,z,.154,1.07,.083,shade("714835",R.uniform(.92,1.07))+"/wood",.014)
def frame(x,y,z,w,h,b,d,c,r=.01):
    for s in(-1,1): box(x+s*(w-b)/2,y,z,b,h,d,c,r); box(x,y+s*(h-b)/2,z,w-2*b,b,d,c,r)
# ---- wing
def fluegelfassade():
    """Shop front next door before it is bought: joinery of the cafe, panes
    papered over from the inside, a board and a poster."""
    box(9,2,6.08,6.14,4.08,.14,"3a4a46/plain",.01)
    box(9,.17,6.17,6.14,.42,.08,"12483e/wood",.012); box(9,.39,6.175,6.14,.04,.1,GO,.008); box(9,3.9,6.18,6.14,.14,.09,"12483e/wood",.02)
    for i in range(4): box(6.03+i*1.98,2.1,6.175,.09,3.5,.1,IR,.012)
    box(9,3.02,6.175,6.05,.08,.1,IR,.012)
    for i in range(3):
        x=7.02+1.98*i
        # Sheets of packing paper, overlapping and never quite straight.
        for k in range(3):
            c=shade("c29a68",R.uniform(.9,1.06)); u=x+(k-1)*.62+R.uniform(-.015,.015)
            box(u,1.7,6.152+.002*k,.66,2.56,.002,c+"/cloth",0,roll=R.uniform(-.012,.012))
            box(u+.31,1.7,6.159,.05,2.5,.002,"d9c08e/plain",0,roll=R.uniform(-.012,.012))
            for y in(.62,1.55,2.5): box(u+R.uniform(-.1,.1),y+R.uniform(-.1,.1),6.159,.3,.05,.002,"d9c08e/plain",0,roll=R.uniform(-.3,.3))
        box(x,3.42,6.152,1.86,.72,.004,"8d7350/cloth",0)
        for q in(-1,1): box(x+q*.91,1.7,6.17,.03,2.56,.06,"2b4a44/enamel",.006)
    # Board on the middle pane, hung from a cord.
    for q in(-1,1): tube([(9+q*.5,2.32,6.2),(9,2.82,6.2)],.007,"2b2a26/cloth",6)
    knob(9,2.82,6.2,.022,GO); box(9,2.02,6.2,1.36,.62,.035,"12483e/wood",.02); frame(9,2.02,6.221,1.3,.56,.018,.008,GO,.002)
    say("BALD MEHR",9,2.12,6.221,.15); say("KIEZ",9,1.91,6.221,.19)
    with at(10.98,1.72,6.165,0,0,0,.92): poster(2)
def fluegelwand(): box(12,2,.5,.18,4,11,"315244/plain",0); cafewand(((-4.95,5.95),))
def cafewand(spans):
    """Cafe side of the wing wall: panelling, rail, framed prints and lamps, facing -x."""
    for a,b in spans:
        n=max(1,round((b-a)/.2)); s=(b-a)/n; c=(a+b)/2; d=b-a
        for i in range(n): box(11.89,.58,a+s*(i+.5),.04,.96,s-.03,shade("714835",R.uniform(.92,1.07))+"/wood",.012)
        box(11.885,.07,c,.07,.14,d,"4c2f1e/wood",.014); box(11.88,1.095,c,.09,.05,d,"cb9351/metal",.012); box(11.89,3.62,c,.05,.1,d,"274338/plain",.018)
    for q,z in enumerate((-.6,1.5,3.6)):
        with at(11.9,2.27,z,-PI/2,0,0,.92): poster((1,3,2)[q])
        with at(11.9,3.27,z,-PI/2):
            box(0,0,.01,.09,.09,.02,GO,.008); tube([(0,0,.01),(0,.05,.1),(0,.03,.2),(0,0,.22)],.008,GO,8); box(0,-.01,.225,.42,.035,.05,IR,.016); box(0,-.03,.225,.38,.01,.03,LI,.003)
def treppenwand():
    for y,z,h,d in((2.,-4.325,4.,1.35),(2.,1.955,4.,8.09),(3.35,-2.87,1.3,1.56)): box(12,y,z,.18,h,d,"315244/plain",0)
    cafewand(((-4.95,-3.7),(-2.04,5.95)))
def lagerwand(): box(3,1.77,-10,6,3.55,.18,WALL,0); box(3,.09,-9.895,6,.18,.03,"6e675b/plain",.008)
def lagerhalle():
    box(1.86,1.77,-10,3.72,3.55,.18,WALL,0); box(5.62,1.77,-10,.76,3.55,.18,WALL,0); box(3,3.56,-12.2,6,.18,4.5,"827c71/plain",0); box(3,-.12,-12.2,6,.12,4.5,"6d675d/plain",0)
    for i in range(6):
        for j in range(5): slab(.5+i,-.03,-10.4-j*.9,.994,.06,.894,shade("827c71",R.uniform(.95,1.05))+"/plain",.005)
    box(0,1.8,-12.2,.18,3.6,4.5,ST,0); box(.105,.09,-12.2,.03,.18,4.5,"4c5756/plain",.008)
# The bare walls of the storage: tools on the left, packing and notices beside the door.
def werkzeugwand():
    """3 m wide, facing +x at x=.1. Flat, because shelves may be pushed against it."""
    with at(.096,0,-11.7,PI/2):
        box(0,1.62,.006,2.9,1.56,.012,"214b41/enamel",.004); frame(0,1.62,.012,2.96,1.62,.05,.026,"925738/wood",.006)
        for i in range(27):
            for j in range(13): box(-1.3+i*.1,1.02+j*.1,.0125,.011,.011,.002,"132f29/plain",0)
        box(0,2.53,.014,1.1,.15,.026,"12483e/enamel",.008); say("WERKZEUG",0,2.53,.029,.085)
        hook=lambda x,y: tube([(x,y,.012),(x,y-.012,.03),(x,y+.008,.044)],.005,STEEL,8)
        # Broom, mop and dustpan.
        for x,c,k in((-1.24,"c8503a",0),(-.99,"2f6a78",1)):
            hook(x,2.28); tube([(x,2.3,.036),(x,1.24,.036)],.0115,"c49a68/wood",12); tube([(x,2.3,.036),(x,2.22,.036)],.014,c+"/enamel",12)
            if k==0: box(x,1.215,.036,.21,.05,.044,c+"/enamel",.012); [tube([(x-.095+i*.0112,1.2,.036+(i%3-1)*.011),(x-.1+i*.0118,1.06-.01*(i%2),.036+(i%3-1)*.013)],.0042,"d8b46a/plain",5) for i in range(18)]
            else: lathe(x,1.2,.036,[(0,0),(.03,0),(.034,.05),(.016,.07),(0,.07)],c+"/enamel",18); [tube([(x+.016*m.cos(i*.7),1.21,.036+.012*m.sin(i*.7)),(x+(.05+.02*(i%3))*m.cos(i*.7),1.1,.038+.018*m.sin(i*.7)),(x+(.05+.02*(i%3))*m.cos(i*.7),.99-.012*(i%4),.036+.014*m.sin(i*.7))],.0075,["eee6d2","ddd3bb"][i%2]+"/cloth",6) for i in range(18)]
        x=-.72; hook(x,2.2); box(x,1.86,.03,.25,.2,.012,"c8503a/enamel",.005); [box(x+q*.122,1.87,.04,.008,.19,.032,"c8503a/enamel",.003) for q in(-1,1)]; box(x,1.965,.04,.25,.01,.032,"c8503a/enamel",.003); tube([(x,1.965,.036),(x,2.2,.036)],.012,"c8503a/enamel",12)
        hook(x,1.66); box(x,1.56,.034,.05,.17,.022,"c49a68/wood",.008); box(x,1.42,.034,.06,.14,.026,"c49a68/wood",.006); [box(x,1.362+i*.0165,.056,.05,.012,.03,"d8b46a/plain",.002) for i in range(8)]
        # Claw hammer, pliers, three screwdrivers, a tape measure, a spirit level.
        x=-.42; hook(x,2.2); tube([(x,2.16,.034),(x,1.86,.034)],.013,"a5482f/wood",12); tube([(x,1.95,.034),(x,1.86,.034)],.017,K,12); box(x+.01,2.17,.034,.1,.034,.032,STEEL,.006); tube([(x-.04,2.17,.034),(x-.075,2.165,.034),(x-.095,2.14,.034)],.012,STEEL,8,.005)
        x=-.2; hook(x,2.2); [tube([(x+q*.008,2.12,.03),(x-q*.006,2.18,.03),(x-q*.01,2.22,.03)],.012,STEEL,8,.006) for q in(-1,1)]; knob(x,2.13,.038,.016,STEEL,14); [tube([(x-q*.006,2.12,.03),(x+q*.036,2.04,.032),(x+q*.03,1.94,.032)],.0115,"d9a441/enamel",10) for q in(-1,1)]
        for i,c in enumerate(("c8503a","d9a441","2f6a78")): x=.02+i*.1; hook(x,2.22); tube([(x,2.2,.032),(x,2.1,.032)],.0165,c+"/enamel",12,.014); tube([(x,2.1,.032),(x,1.95,.032)],.0045,STEEL,8)
        x=.42; hook(x,2.2); lathe_f(x,2.13,.014,.058,.03,"d9a441/enamel",28); lathe_f(x,2.13,.044,.036,.004,K,24); box(x+.05,2.085,.03,.05,.014,.02,STEEL,.002)
        box(.02,1.73,.034,.78,.062,.026,"d9a441/enamel",.006); box(.02,1.73,.048,.74,.03,.002,K,0); [box(.02+q,1.735,.05,.07,.026,.003,"a9dc8a/enamel",.004) for q in(-.28,0,.28)]; [hook(.02+q*.3,1.77) for q in(-1,1)]
        # Rope, work gloves, an apron and two box cutters.
        x=-.28; hook(x,1.56)
        for i in range(5): tube([(x+(.088-.006*i)*m.sin(t),1.44-(.1-.006*i)*m.cos(t)-.0,.024+.006*i) for t in [m.tau*k/22 for k in range(23)]],.0082,["d8c08a","c8ac72"][i%2]+"/cloth",7)
        box(x,1.53,.036,.03,.07,.04,"c8ac72/cloth",.008)
        for q in(-1,1):
            x=.06+q*.065; hook(x,1.6); box(x,1.56,.03,.07,.05,.018,"c8503a/cloth",.008); box(x,1.49,.03,.086,.1,.024,"e9dcc2/cloth",.012); [tube([(x-.032+i*.0213,1.45,.03),(x-.036+i*.024,1.375+.01*(i%3!=1),.032)],.0105,"e9dcc2/cloth",8,.009) for i in range(4)]; tube([(x+q*.036,1.5,.03),(x+q*.068,1.455,.034)],.0115,"e9dcc2/cloth",8,.0095)
        for i in range(2): x=.28+i*.11; hook(x,1.6); box(x,1.5,.028,.032,.15,.018,["d9a441","2f6a78"][i]+"/enamel",.006); prism([(x-.01,1.43),(x+.01,1.43),(x+.01,1.385),(x-.01,1.4)],.026,.03,STEEL)
        x=.78; hook(x,2.28); tube([(x-.1,2.16,.03),(x-.02,2.28,.036),(x+.02,2.28,.036),(x+.1,2.16,.03)],.008,"12483e/cloth",8); box(x,2.06,.026,.24,.24,.014,"1c5a4c/cloth",.01); box(x,1.66,.026,.46,.62,.018,"1c5a4c/cloth",.014); box(x,1.66,.038,.28,.2,.008,"23685a/cloth",.006); text("KIEZ",x,2.08,.034,.07,"f3e6c8/plain",.002)
        for i in range(4): box(x-.16+i*.107,1.5,.034,.03,.3,.012,["1a5346","1e6050"][i%2]+"/cloth",.006)
        # Step ladder folded flat on two brackets.
        x=1.2
        for q in(-1,1): box(x+q*.17,1.62,.034,.036,1.42,.03,"d3dad8/metal",.006)
        for i in range(6): box(x,1.02+i*.235,.036,.31,.032,.036,"b9c2c0/metal" if i<5 else "c8503a/enamel",.005); [box(x+q*.172,1.02+i*.235,.051,.016,.016,.006,IRON,.003) for q in(-1,1)]
        for q in(-1,1): box(x+q*.17,.915,.034,.046,.05,.04,K,.008); box(x,1.62+q*.5,.056,.42,.022,.008,"c8503a/cloth",.003)
def packwand():
    """Beside the passage to the cafe, facing -z at z=-10.1."""
    with at(1.84,0,-10.094,PI):
        box(0,1.03,.003,3.4,.5,.006,"12483e/enamel",.002); [box(0,1.03+q*.262,.005,3.4,.024,.01,GO,.003) for q in(-1,1)]
        # The arrow points at the passage.
        text("CAFÉ",-.62,1.03,.007,.3,"f3e6c8/plain",.006); prism([(-1.04,1.06),(-1.3,1.06),(-1.3,1.16),(-1.56,1.03),(-1.3,.9),(-1.3,1.0),(-1.04,1.0)],.006,.011,"f3e6c8/plain"); text("LAGER",.8,1.03,.007,.3,"d9b685/plain",.006)
        # Packing shelf: kraft rolls with cutter, tape, string, stamps.
        x=.75; box(x,1.5,.17,1.5,.036,.34,OAK,.008); [prism_bracket(x+q*.6) for q in(-1,1)]; [tube([(x-.7+q*.72,1.72,.17),(x-.06+q*.72,1.72,.17)],.011,STEEL,10) for q in(0,)]
        for q in(-.72,-.05): box(x+q,1.63,.17,.022,.25,.2,IRON,.006)
        with at(x-.385,1.72,.17,PI/2): lathe_f(0,0,-.29,.088,.58,"c29a68/cloth",32); [lathe_f(0,0,z,.024,.02,K,16) for z in(-.31,.29)]
        box(x-.385,1.535,.33,.6,.02,.012,STEEL,.003); box(x-.385,1.6,.262,.56,.11,.002,"c9a473/cloth",0,0,.12)
        for i,c in enumerate(("d9c08e","c8503a","d9c08e")):
            with at(x+.1+i*.14,1.575,.2,.5): lathe_f(0,0,-.024,.056,.048,c+"/enamel",28); lathe_f(0,0,-.026,.034,.052,"e9dcc2/plain",22)
        lathe(x+.6,1.518,.18,[(0,0),(.056,0),(.06,.01),(.06,.11),(.05,.124),(0,.124)],"c8ac72/cloth",28); [tube([(x+.6+.0605*m.cos(t),1.53+.011*i,.18+.0605*m.sin(t)) for t in [m.tau*k/20 for k in range(21)]],.005,["d8c08a","b99c62"][i%2]+"/cloth",6) for i in range(10)]
        # Three posters above: lifting, today's rules, a year planner.
        def sheet(x,w,h,ground): box(x,2.28,.01,w+.07,h+.07,.02,OAK,.006); box(x,2.28,.021,w,h,.003,ground+"/plain",0)
        sheet(-1.2,.56,.74,"f3e6c8"); text("RICHTIG HEBEN",-1.2,2.59,.023,.056,"12483e/plain",.002)
        for k,(px,c) in enumerate(((-1.33,"c8503a"),(-1.07,"3f8a5a"))):
            lathe_f(px,2.03,.0225,.045,.002,c+"/plain",24); (tube([(px-.02,2.03,.026),(px-.006,2.014,.026),(px+.022,2.048,.026)],.005,"f3e6c8/plain",6) if k else [tube([(px-.018,2.03+q*.018,.026),(px+.018,2.03-q*.018,.026)],.005,"f3e6c8/plain",6) for q in(-1,1)])
            # Bent back on the left, bent knees on the right.
            pts=[(-.05,2.14),(-.05,2.26),(-.05,2.36),(.03,2.44)] if k==0 else [(-.03,2.14),(.035,2.23),(-.05,2.28),(-.03,2.44)]
            tube([(px+a,y,.026) for a,y in pts],.012,"23403a/plain",8); knob(px+pts[-1][0]+(.045 if k==0 else .005),pts[-1][1]+(.01 if k==0 else .05),.028,.028,"23403a/plain",12); hand=(px+.085,2.24 if k==0 else 2.27); tube([(px+pts[-1][0],pts[-1][1]-.03,.027),(hand[0],hand[1]+.03,.027)],.008,"23403a/plain",8); box(hand[0]+.01,hand[1]-.03,.026,.085,.08,.006,"c29a68/plain",.002)
        sheet(-.45,.62,.74,"12483e"); say("IM LAGER",-.45,2.55,.023,.075)
        for i,t in enumerate(("Älteste Ware zuerst","Wege frei halten","Schweres nach unten","Licht aus, Tür zu")): box(-.68,2.42-i*.11,.024,.03,.03,.004,"d9b685/plain",.002); text(t,-.645,2.42-i*.11,.0235,.042,"f3e6c8/plain",.002,"LEFT")
        sheet(.78,1.3,.74,"f6efdf"); text("JAHRESPLAN",.78,2.58,.023,.055,"12483e/plain",.002)
        for j in range(4):
            c=["d98fa0","d9a441","c8703a","5f8fae"][j]
            for i in range(13):
                f=(i*7+j*5)%9; box(.2+i*.0965,2.47-j*.128,.0235,.083,.108,.002,shade(c,1.12 if f<6 else .86)+"/plain",0)
                if f==2: lathe_f(.2+i*.0965,2.47-j*.128,.0245,.019,.002,"12483e/plain",16)
def prism_bracket(x): box(x,1.38,.02,.03,.24,.02,IRON,.004); tube([(x,1.29,.03),(x,1.3,.1),(x,1.47,.3)],.009,IRON,8)
def depotregal():
    box(3,1.8,-14.4,6,3.6,.18,ST,0)
    for i in range(4):
        x=.96+i*1.35
        for j in range(3):
            y=.23+j*.82; box(x,y-.041,-13.24,1.21,.012,.009,"ffda92/lamp",0)
            for s in(-1,1): lathe_f(x+s*.55,y,-13.25,.0165,.012,STEEL,10)
def verbinder():
    box(0,.47,0,.345,.91,.816,"242e31/enamel",.014); box(0,.94,0,.224,.085,.94,STEEL,.014)
    for j in range(8): box(0,.235+.063*j,.416,.202,.012,.014,STEEL,.003,pitch=.4)
# ---- gallery, y is relative to its floor
def lampe(x,y,z):
    tube([(x,y+.8,z),(x,y+.12,z)],.0135,"242e31/enamel",7); lathe(x,y-.165,z,[(.372,0),(.384,.004),(.384,.02),(.245,.3),(.12,.33),(0,.332)],"cb9351/metal",40); lathe(x,y-.16,z,[(.37,0),(.235,.295),(0,.31)],"fff0d4/enamel",32)
    for k in range(20): a=k*m.tau/20; tube([(x+.387*m.cos(a),y-.16,z+.387*m.sin(a)),(x+.249*m.cos(a),y+.137,z+.249*m.sin(a))],.006,"242e31/enamel",5)
    ball(x,y-.17,z,.09,.1,.09,"ffdf99/lamp",18,11); lathe(x,y+.76,z,[(0,0),(.06,0),(.08,.03),(.08,.04)],"cb9351/metal",20)
def galerie():
    box(3,-.2,.5,18,.28,11,"242e31/plain",0); boards(-5.85,.3,60,-.019,.5,.295,.04,11,["916249","986a4e","885e45"])
    # Warm plaster between timber joists, seen from the street through the glass.
    box(3,3.8,.5,18,.24,11,"d9bf94/plain",0)
    for i in range(9): box(-5+2*i,3.6,.52,.13,.17,10.7,OAK,.012)
    for x,w in((-2.7,6.6),(7.3,9.4)): box(x,1.9,-5,w,3.8,.2,GR,0); box(x,1.095,-4.823,w,.048,.12,"cb9351/metal",.012); box(x,.06,-4.8,w,.12,.05,"4c2f1e/wood",.014); box(x,3.6,-4.87,w,.1,.07,"203c35/plain",.02)
    box(-6,1.9,.5,.2,3.8,11,BEI,0)
    for y,z,h,d in((1.9,-4.325,3.8,1.35),(1.9,1.955,3.8,8.09),(3.25,-2.87,1.1,1.56)): box(12,y,z,.2,h,d,BEI,0)
    for i in range(10): box(-6+i*2,1.9,5.94,.1,3.8,.12,"242e31/enamel",.014)
    for y,h in((.28,.56),(3.53,.54)):
        box(3,y,5.94,18,h,.15,"39564e/enamel",.01)
        for i in range(9): frame(-5+2*i,y,5.855,1.7,h-.14,.03,.02,"2f4a43/enamel",.006)
    for y in(.11,1.08,3.54): box(-5.85,y,.5,.11,.087,10.94,"cb9351/metal",.018)
    wainscot(-5.9,.2,90,-4.844,range(33,43))
    for q,x in enumerate((-4.6,-2.5,8.5,10.6)):
        with at(x,2.29,-4.82): poster(q)
    for x in(-3,3,9):
        for z in(-2,3): lampe(x,3,z)
    # Window bays: frames, sills, planters, curtains.
    for i in range(9):
        x=-5+2*i
        for e in(-.928,.928): box(x+e,1.91,5.863,.048,2.68,.125,IR,.01); box(x+e,1.91,5.793,.014,2.64,.016,GO,.003)
        for y in(.595,2.785,3.255): box(x,y,5.87,1.91,.067,.135,IR,.012)
        box(x,.582,5.79,1.994,.091,.384,OAK,.018); box(x,.571,5.591,1.98,.017,.024,GO,.004)
        for k in(-.45,0,.45): box(x+k,3.016,5.891,.022,.419,.038,GO,.005)
        box(x+.865,1.53,5.77,.05,.191,.03,IR,.008); tube([(x+.865,1.55,5.76),(x+.865,1.55,5.725),(x+.845,1.55,5.718),(x+.715,1.55,5.718)],.012,GO,8)
        if i%2==0:
            with at(x-.62,.632,5.747,0,0,0,.62): kraut()
            with at(x-.3,.6275,5.76):
                for k,(w,c) in enumerate(((.24,"94472f"),(.22,"fff1d2"),(.2,"22554f"))): box(.01*k,.02+.034*k,0,w,.03,.16,c+"/cloth",.004,turn=.12*k); box(.01*k,.02+.034*k,.004,w-.01,.022,.156,"efe5d2/plain",.001,turn=.12*k)
    for x in(-5.64,-2,2,6,10,11.62): vorhang(x)
    for z in(-4.6,-.41,5.27): box(3,3.585,z,17.79,.188,.19,OAK,.022); box(3,3.488,z,17.74,.016,.082,LI,.003)
    for x in(-5.73,11.74):
        for z in(-1,1.4,3.8):
            box(x,2.08,z,.19,1.02,.16,IR,.02)
            for s in(-1,1): lathe(x,2.08+.42*s-.05,z,[(0,0),(.1,0),(.107,.01),(.107,.09),(.1,.1),(0,.1)],GO,24)
            lathe(x,1.7,z,[(.09,0),(.0965,.02),(.0965,.74),(.09,.76)],"ffcc81/lamp",24)
            for k in range(8): a=k*PI/4; tube([(x+.099*m.cos(a),1.7,z+.099*m.sin(a)),(x+.099*m.cos(a),2.46,z+.099*m.sin(a))],.004,GO,5)
    # End walls: panelling below, green above it, prints between the wall lamps.
    for x,f in((-5.9,1),(11.9,-1)):
        lo=-4.8 if f>0 else -2.0; mid=(lo+5.8)/2; deep=5.8-lo
        box(x+.012*f,1.8,mid,.024,3.5,deep,"284941/plain",0)
        if f<0: box(x-.03,1.08,mid,.06,.05,deep,"cb9351/metal",.01); box(x-.03,3.52,mid,.06,.05,deep,"cb9351/metal",.01)
        box(x+.03*f,.07,mid,.05,.14,deep,"4c2f1e/wood",.01)
        n=int(deep/.2)
        for j in range(n): box(x+.03*f,.6,lo+(j+.5)*deep/n,.06,.9,.154,shade("714835",R.uniform(.92,1.07))+"/wood",.012)
        for q,z in enumerate((-2.9,.2,2.6) if f>0 else (.2,2.6)):
            with at(x+.03*f,2.29,z,PI/2*f): poster((q+1 if f>0 else 3*q)%4)
    for x in(-2.84,3): teppich(x,-2.24,"843d32" if x<0 else "204d4a")
def vorhang(x):
    n=48; vs=[]
    for i in range(n+1):
        t=i/n
        for y in(.31,1.2,1.44,1.7,3.6):
            g=1-.42*m.exp(-((y-1.44)/.22)**2); vs.append((x+(t-.5)*.34*g,y,5.7+.045*m.sin(t*m.tau*5)*g))
    add(vs,[(5*i+k,5*i+k+5,5*i+k+6,5*i+k+1) for i in range(n) for k in range(4)],"b55c40/cloth"); tube([(x+.105*m.cos(t*m.tau/20),1.44,5.7+.055*m.sin(t*m.tau/20)) for t in range(21)],.016,GO,7)
    rod((x-.24,3.62,5.7),(x+.24,3.62,5.7),.03,GO,10)
    for s in(-1,1): knob(x+s*.25,3.62,5.7,.026,GO)
def teppich(x,z,c):
    box(x,.006,z,4.63,.012,3.96,c+"/cloth",.004); I="ebd4a3/cloth"
    for d in(0,.091):
        for s in(-1,1): box(x+s*(2.18-d),.0135,z,.022,.004,3.7-d*2,I,0); box(x,.0135,z+s*(1.85-d),4.38-d*2,.004,.022,I,0)
    for s in(-1,1):
        for k in range(18): box(x-1.955+.23*k,.0145,z+s*1.6,.119,.004,.119,"c08e5a/cloth",0,turn=PI/4)
        for k in range(92): box(x-2.29+.0503*k,.004,z+s*2.01,.012,.006,.07,I,0,turn=.12*m.sin(k*2.4))
    for k in range(3):
        for t in range(4): a=t*PI/2; box(x+(k-1)*1.1+.2*m.cos(a),.0145,z+.2*m.sin(a),.2,.004,.2,["ebd4a3","c08e5a"][t%2]+"/cloth",0,turn=PI/4)
def poster(q):
    """Paper cut behind a brass frame, facing +z."""
    frame(0,0,.02,1.33,1.79,.055,.06,"cb9351/metal",.014); box(0,0,.02,1.24,1.7,.024,["f4d8b2","24504a","f0e4c8","843d32"][q]+"/plain",0)
    with at(0,0,.034):
        if q==0:
            lathe_f(0,.23,0,.385,.01,"bf593a/plain",48)
            for k in range(5): box(0,-.63+k*.113,.012+.004*k,.97,.068,.01,shade("285249",.8+.12*k)+"/plain",.003,roll=.18)
        elif q==1:
            box(0,-.42,.006,1.0,.05,.01,"c98a55/wood",.004)
            for k,(w,h,c) in enumerate(((.3,.34,"f7efdc"),(.24,.56,"e2643a"),(.2,.42,"e9c893"))):
                x=-.33+k*.33; box(x,-.395+h/2,.012,w,h,.012,c+"/plain",.05); box(x,-.395+h+.03,.014,w*.6,.05,.012,"cb9351/plain",.01)
            tube([(-.33+.03*m.sin(t),.1+t*.06,.012) for t in range(9)],.012,"f7efdc/plain",6,end=.002)
        elif q==2:
            for k in range(7):
                a=-1.2+k*.4
                with at(0,-.42,.006+.003*k,0,0,-a): ball(0,.32,0,.072,.29,.008,["447351","285348","7c994a"][k%3]+"/plain",22,10); box(0,.3,.008,.007,.5,.004,"f0e4c8/plain",0)
            box(0,-.56,.03,.34,.3,.02,"a65332/plain",.03)
        else:
            lathe_f(0,.02,0,.44,.008,"e9c893/plain",48); lathe_f(0,.02,.008,.3,.008,"843d32/plain",40)
            for k in range(8):
                a=k*PI/4
                with at(.37*m.cos(a),.02+.37*m.sin(a),.012,0,0,a): ball(0,0,0,.05,.032,.008,"5a3320/plain",14,7)
            say("KIEZ",0,.03,.02,.2,c="f7efdc/plain"); say("KAFFEE",0,-.65,.004,.13,c="f7efdc/plain")
def glastuer(k):
    for x in(.043,1.371): box(x,1.3,0,.086,2.6,.089,IR,.012); box(x,1.3,.047,.013,2.54,.009,GO,.002); box(x,1.3,-.047,.013,2.54,.009,GO,.002)
    for y in(.073,.52,2.07,2.537): box(.707,y,0,1.25,.1,.082,IR,.012)
    for y in(.25,1.33,2.36): lathe(.02,y-.087,.053,[(0,0),(.0295,.004),(.0295,.17),(0,.174)],GO,14)
    for s in(-1,1): tube([(1.36,.886,0),(1.36,.886,s*.1),(1.36,.9,s*.13),(1.36,1.4,s*.13),(1.36,1.41,s*.1),(1.36,1.41,0)],.02,GO,10)
    box(.706,1.61,.043,.984,.28,.05,"24534a/enamel",.014); say(["KIEZ","GALERIE"][k],.706,1.62,.07,.15)
    for y in(1.5,1.72): box(.706,y,.069,.9,.007,.003,GO,0)
def wegweiser():
    box(14.19,6.21,-3.695,1.3,.5,.065,IR,.018); say("‹  GALERIE",14.19,6.22,-3.66,.2)
    for i in range(3):
        for s in(-1,1): box(13.45+.32*i,4.609,-2.87+s*.109,.063,.008,.288,GO,.002,turn=s*.66)
# ---- stairs to the gallery, numbers as in ausbau/treppe.gd
def treppe():
    H,N,Z0,RUN=4.6,13,-2.05,3.64; W="ac7046"; I2="213536/enamel"
    for z in(-3.82,3.2): box(13.5,4.2,z,3.1,8.4,.15,"d3c3a7/plain",0)
    box(14.98,4.2,-.31,.14,8.4,7.1,"285148/plain",0); box(13.5,8.32,-.31,3,.16,7.1,"213536/plain",0); box(13.5,H/2-.14,2.38,3,.2,1.58,"4c2f1e/wood",.01)
    boards(13.5-1.4,.2,15,H/2-.02,2.38,.196,.04,1.58,[W,"a0673f","b57a50"])
    for f in range(2):
        x,y,w=12.75+1.5*f,H*f,1.5+f*1.5; box(12+w/2,y-.12,-2.91,w,.16,1.72,"4c2f1e/wood",.01)
        for j in range(9): slab(12+w/2,y-.02,-3.675+j*.191,w,.04,.187,shade(W,R.uniform(.92,1.06))+"/wood",.003)
        rise,depth,dr=H/2/N,RUN/N,1-2*f
        for i in range(N):
            top,z=y+dr*rise*(i+.5),Z0+depth*(i+.5); box(x,top-.13,z,1.44,.17,depth,I2,.006); box(x,top-.026,z,1.48,.052,depth+.03,shade(W,R.uniform(.94,1.05))+"/wood",.014)
            box(x,top-.058,z-dr*depth*.5,1.39,.012,.02,"ffd496/lamp",.003); box(x,top+.001,z-dr*(depth*.5-.03),1.36,.004,.02,"3b2a1e/cloth",0)
            for s in(-1,1): tube([(x+s*.59,top,z),(x+s*.59,top+.94,z)],.013,I2,8); lathe(x+s*.59,top,z,[(0,0),(.028,0),(.028,.01),(.016,.016)],GO,10); lathe(x+s*.59,top+.45,z,[(.013,0),(.021,.015),(.013,.03)],GO,10)
        for s in(-1,1):
            b0=(x+s*.59,y,Z0)
            for h,r,c in((-.2,.055,I2),(.98,.031,GO)): tube([(b0[0],y+h,Z0),(b0[0],y+h+dr*H/2,Z0+RUN)],r,c,12)
            knob(b0[0],y+.98,Z0,.045,GO,14); knob(b0[0],y+.98+dr*H/2,Z0+RUN,.045,GO,14)
        for e in(-3.65,-2.09): box(11.9,y+1.35,e,.25,2.7,.095,GO,.014)
        box(11.9,y+2.68,-2.87,.25,.095,1.65,GO,.014); box(11.89,y+2.96,-2.87,.03,.32,1.45,I2,.012); say(["GALERIE  ›","CAFÉ  ›"][f],11.872,y+2.96,-2.87,.2,-PI/2)
    for i in range(8): tube([(12.1+i*.19,H,Z0-.025),(12.1+i*.19,H+.96,Z0-.025)],.015,I2,8)
    rod((12.07,H+.96,Z0),(13.66,H+.96,Z0),.06,GO,12); box(12,4.27,.5,.19,.62,11,"315244/plain",0); rod((13.34,H/2+.98,Z0+RUN),(13.66,H/2+.98,Z0+RUN),.062,GO,12)
    for i in range(16): box(12.11+i*.184,4.1,3.08,.11,7.9,.068,shade(W,R.uniform(.9,1.06))+"/wood",.014)
    for j,(r,c) in enumerate(((.795,I2),(.76,GO),(.728,"173832/enamel"))):
        with at(13.5,4.24,2.99-.032*j,PI): lathe_f(0,0,0,r,.045,c,60)
    with at(13.5,4.24,2.866,PI):
        for j in range(3):
            with at(.171-.171*j,.217+.068*(j%2),.012,0,0,-.47): ball(0,0,0,.075,.128,.026,GO,18,10); tube([(-.008,-.115,.018),(.014,-.04,.027),(-.014,.04,.027),(.008,.115,.018)],.007,I2,5)
        say("KIEZ",0,-.09,.012,.27,c="ffdc99/lamp"); say("CAFÉ / 01",0,-.33,.012,.11)
        for k in range(40): a=k*m.tau/40; knob(.69*m.cos(a),.69*m.sin(a),.006,.009,GO,6)
    for y in(1.9,5.9):
        box(14.89,y,-2.87,.05,1.27,.2,I2,.02); box(14.85,y,-2.87,.07,1.15,.095,"ffdfa1/lamp",.02)
        for s in(-1,1): box(14.85,y+.58*s,-2.87,.1,.05,.13,GO,.012)
# ---- cellar stairs (world) and wash room walls (local to the stair node)
CG="214a42/plain"; CW="895939"
def kleinbild(n):
    """Framed print .56 x .74 for the cellar stairs: from the bush to the cup. Facing +z."""
    g=["f0e4c8","24504a","e9b86a","843d32","f0e4c8","2f6f66","f4d8b2","203a38"][n]; C="f3e6cb/plain"; I="203a38/plain"; RD="b9573f/plain"; LF="5f8f4a/plain"; BN="6b3d24/plain"; GD="d9a24f/plain"
    frame(0,0,.018,.56,.74,.032,.036,"cb9351/metal",.008); box(0,0,.008,.52,.7,.014,g+"/plain",0)
    def d(x,y,r,c,z=.016): lathe_f(x,y,z,r,.003,c,26)
    def b(x,y,w,h,c,z=.0175,roll=0): box(x,y,z,w,h,.003,c,0,roll=roll)
    def bean(x,y,c,t=.5,k=1.,z=.017):
        with at(x,y,z,0,0,t): ball(0,0,0,.05*k,.078*k,.005,c,18,6); tube([(0,-.066*k,.005),(.014*k,-.02*k,.006),(-.014*k,.02*k,.006),(0,.066*k,.005)],.004*k,g+"/plain",5)
    if n==0:
        tube([(0,-.3,.018),(.02,0,.018),(-.03,.28,.018)],.008,BN,6)
        for j in range(8):
            e=1 if j%2 else -1; y=-.2+j*.062
            with at(e*.085,y+.03,.018,0,0,-e*.95): ball(0,0,0,.032,.085,.004,LF,14,5)
            d(e*.03,y-.005,.02,RD,.02)
    elif n==1:
        b(0,-.06,.3,.34,GD); b(0,.13,.2,.05,GD); b(0,.115,.24,.018,BN,.02); [b(0,-.15+j*.1,.3,.008,BN,.0195) for j in range(3)]; bean(0,-.05,BN,.5,.9,.021)
    elif n==2:
        d(0,-.02,.19,I); d(0,-.02,.15,g+"/plain",.0185); [bean(.085*m.cos(a),-.02+.085*m.sin(a),BN,a,.55,.021) for a in[j*m.tau/6 for j in range(6)]]; b(0,-.24,.3,.03,I); b(.23,-.02,.1,.025,I); d(.28,-.02,.025,I)
    elif n==3:
        prism([(-.13,.24),(-.06,.06),(.06,.06),(.13,.24)],.016,.019,C); b(0,-.02,.17,.17,C); b(0,-.16,.23,.13,C); b(0,-.16,.07,.025,I,.02); b(.1,.285,.14,.018,C,roll=-.2); d(.17,.27,.022,GD,.02)
    elif n==4:
        prism([(-.12,-.24),(.12,-.24),(.07,-.02),(-.07,-.02)],.016,.019,I); prism([(-.07,0),(.07,0),(.115,.2),(-.115,.2)],.016,.019,I); b(0,-.01,.16,.03,RD,.02); d(0,.225,.022,I); tube([(.09,.16,.018),(.18,.13,.018),(.16,-.01,.018)],.012,I,6); prism([(-.11,.17),(-.17,.2),(-.115,.1)],.016,.019,I)
    elif n==5:
        b(0,.1,.34,.1,C); b(0,-.2,.34,.06,C); b(-.13,-.05,.08,.26,C); b(.05,.025,.1,.05,GD); b(.15,.025,.16,.022,BN,.02); b(.05,-.125,.11,.09,RD,.02); [b(.03+j*.04,-.04,.006,.06,C,.02) for j in range(2)]; [d(-.1+j*.1,.1,.02,I,.019) for j in range(3)]
    elif n==6:
        prism([(-.15,.07),(-.1,-.16),(.1,-.16),(.15,.07)],.016,.019,RD); tube([(.14,.03,.018),(.22,.02,.018),(.2,-.08,.018),(.115,-.1,.018)],.011,RD,6); b(0,-.19,.36,.022,I)
        for q in(-1,0,1): tube([(q*.07,.11,.018),(q*.07+.025,.16,.018),(q*.07-.02,.21,.018),(q*.07+.01,.26,.018)],.007,I,5)
    else:
        d(0,0,.2,C); d(0,0,.16,BN,.0185)
        for q,k in((.0,1.),(.035,.72),(.065,.45)): ball(0,q-.02,.022,.1*k,.1*k,.002,"f0d9b0/plain",20,4); ball(0,q+.012,.0235,.08*k,.075*k,.002,BN,18,4)
        ball(0,.07,.025,.028,.026,.002,"f0d9b0/plain",14,4)
def kellertreppe():
    T,BT,N=-6.55,-14.11,28; boards(6.15,.2,10,-.02,-5.77,.196,.04,1.56,[CW,"7d5033","94623f"]); box(7.05,-.11,-5.77,2.1,.14,1.56,"4c2f1e/wood",0)
    box(7.05,1.29,-5.15,2.1,2.58,.1,CG,0); box(7.05,2.61,-5.77,2.1,.11,1.56,CG,0); box(8.04,1.26,-5.76,.1,2.52,1.53,CG,0)
    # Panelled end wall of the landing, in front of the back of the cafe wall.
    with at(7.05,0,-5.2,PI):
        box(0,1.0,.02,2.0,.04,.05,"dbab63/metal",.008); box(0,.07,.02,2.0,.14,.04,"16342e/enamel",.006)
        for i in range(11): box(-.93+i*.186,.56,.016,.15,.82,.034,shade("714835",R.uniform(.93,1.07))+"/wood",.01)
        with at(0,1.72,.0,size=.74): poster(2)
        for q in(-1,1): box(q*.76,1.75,.02,.09,.42,.03,"193537/enamel",.01); box(q*.76,1.75,.055,.045,.34,.045,"ffdb96/lamp",.015); box(q*.76,1.52,.05,.075,.045,.07,"dbab63/metal",.008); box(q*.76,1.98,.05,.075,.045,.07,"dbab63/metal",.008)
    box(5.89,2.74,-5.73,.03,.24,1.25,"193537/enamel",.01); say("TEAM  /  WC",5.873,2.75,-5.73,.15,-PI/2)
    for s in(-1,1):
        x=7.05+.93*s; tube([(x,.91,T),(x,-4.09,BT)],.028,"dbab63/metal",12); knob(x,.91,T,.034,"dbab63/metal"); knob(x,-4.09,BT,.034,"dbab63/metal")
        for k in range(9): u=k/8; y=.91-5*u; z=T+(BT-T)*u; tube([(x,y-.02,z),(x,y-.09,z),(x+.06*s,y-.1,z)],.011,"dbab63/metal",7); 
    sl=-m.atan2(5,T-BT); box(7.05,-2.77,(T+BT)/2,2.11,.16,m.hypot(T-BT,5)+.09,"4c2f1e/wood",0,pitch=sl)
    for i in range(N):
        y=-5*(i+1)/N; z=T-(i+.5)*.27; box(7.05,y-.11,z,2.06,.148,.274,"5f3d28/wood",0); box(7.05,y-.018,z,2.08,.036,.29,shade(CW,R.uniform(.94,1.05))+"/wood",.01); box(7.05,y+.001,z+.112,1.95,.006,.026,"dbab63/metal",.002)
        for x in(6.04,8.06):
            h=min(2.97,-y+.29) if z-.138<=-9.95 else 2.97; box(x+(.016 if x<7 else 0),y-.305+h/2,z,.092,h,.275,CG,0); s=1 if x<7 else -1; box(x+s*.065,y+.02,z,.02,.1,.275,"16342e/enamel",.004)
            # Walnut boards step down with the stairs, a brass strip on top.
            for q in(-.5,.5): box(x+s*.052+.016*(x<7),y+.43,z+q*.136,.016,.74,.122,shade("714835",R.uniform(.93,1.07))+"/wood",.006)
            box(x+s*.054+.016*(x<7),y+.812,z,.022,.024,.275,"dbab63/metal",.005)
            if i%4==0: box(x+s*.04+.016*(x<7),y+.3,z,.07,.075,.17,"193537/enamel",.014); box(x+s*.068+.016*(x<7),y+.29,z,.02,.04,.14,"ffdb96/lamp",.005)
    # From the bush to the cup, the prints follow the way down on both sides.
    for n in range(8):
        i=3+n*3; y=-5*(i+1)/N+1.62-.13*(i>11); z=T-(i+.5)*.27; s=1 if n%2==0 else -1
        with at(6.106 if s>0 else 8.012,y,z,s*PI/2): kleinbild(n)
    box(7.05,-2.62,BT,2.12,.58,.14,"ece0cb/plain",0); box(7.05,2.38,T,2.12,.54,.14,"ece0cb/plain",0); box(7.825,-5.1,-15.08,3.65,.12,1.94,"4c2f1e/wood",0); boards(6.1,.2,18,-5.02,-15.08,.196,.04,1.94,[CW,"7d5033","94623f"])
    box(7.825,-2.36,-15.08,3.65,.12,1.94,CG,0); box(6.04,-3.65,-15.08,.09,2.7,1.94,CG,0); box(8.86,-3.65,-14.11,1.59,2.7,.09,CG,0)
    for z,x,w in((-14.17,8.86,1.55),): box(x,-4.93,z,w,.12,.03,"16342e/enamel",.008)
def kellerwand():
    # Door of the staff washroom: gate at -5.73, jambs up to .62 either side.
    for a,e in((-9.775,-6.34),(-5.12,-4.3)): box(6,1.5,(a+e)/2,.1,3,e-a,CG,0)
    box(6,2.81,-5.73,.1,.38,1.22,CG,0)
    # Staff washroom side: walnut dado with a brass rail and two posters.
    with at(6.05,0,-8.06,PI/2):
        box(0,1.12,.02,3.3,.04,.05,"dbab63/metal",.008); box(0,.07,.02,3.3,.14,.04,"16342e/enamel",.006)
        for i in range(18): box(-1.555+i*.183,.62,.016,.148,.94,.034,shade("714835",R.uniform(.93,1.07))+"/wood",.01)
        for q,n in((-.8,0),(.8,1)):
            with at(q,1.86,.0,size=.8): poster(n)
        for q in(-1.52,0,1.52): box(q,1.86,.02,.09,.42,.03,"193537/enamel",.01); box(q,1.86,.055,.045,.34,.045,"ffdb96/lamp",.015)
def kelleroeffnung():
    for x in(6.23,8.72): box(x,-3.65,-16.03,.39 if x<7 else 1.86,2.7,.08,CG,0)
def kellerabschluss(): box(7.825,-3.65,-16.03,3.65,2.7,.08,CG,0)
# ---- cellar bath, centre of the floor
WH="f8f2e7/enamel"; BR="dbab63/metal"; DK="193537/enamel"; TILE=["b8bbb4","739887","215755"]
def badraum(t):
    c=TILE[t-1]; P="e4d7bf/plain"; box(0,-.08,0,5,.12,4,"938778/plain",0); box(0,2.88,0,5,.16,4,"f8f2e7/plain",0)
    for d in(-1,1):
        box(2.5*d,1.4,0,.1,2.8,4,c+"/plain",0); box(1.6*d,1.4,2.02,1.8,2.8,.12,P,0); box(1.6*d,.06,1.945,1.8,.12,.03,DK,.008)
        with at(d*2.444,0,0,-d*PI/2):
            for i in range(10 if t>1 else 0):
                for j in range(7): tile(-1.8+.4*i,.2+.4*j,0,.393,.392,.023,((["184542","1b4946"] if t==3 else ["6f9483","7b9f8e"])[(i+j)%2])+"/enamel",.006)
            if t==1: box(0,.66,0,4,1.32,.03,"a5a99f/enamel",.004); box(0,1.34,.01,4,.05,.05,DK,.012)
        if t==3:
            for y in(.08,2.67): box(d*2.419,y,0,.034,.045,4,BR,.008)
    box(0,1.4,-2.04,5,2.8,.08,P,0); box(0,2.6,2.02,1.4,.4,.12,P,0)
    # Casing of the way out and the plate for its lettering. The wall covers the one of the stairwell.
    F=BR if t==3 else DK
    for d in(-1,1): box(d*.735,1.2,1.95,.07,2.4,.03,F,.008)
    box(0,2.435,1.95,1.54,.07,.03,F,.008); box(0,2.62,1.95,1.02,.2,.02,"172a2c/enamel",.008); box(0,2.62,1.9385,.98,.16,.003,BR,.001); box(0,2.62,1.937,.965,.145,.003,"12483e/enamel",.001)
    for i in range(10):
        for j in range(8): slab(-2.25+i*.5,-.011,-1.75+j*.5,.494,.022,.494,(["b7ab96","cbbda9"] if t<3 else ["344747","d4c8ad"])[(i+j)%2]+"/plain",.004)
    for i in range(20):
        for j in range(7): tile(-2.375+.25*i,.2+.4*j,-1.986,.244,.393,.029,shade(c,R.uniform(.95,1.05))+"/enamel",.006)
    for y in(.08,2.67): box(0,y,-1.94,4.92,.045,.045,BR if t==3 else DK,.008)
    if t==1:
        for i in range(5):
            q=(-2.2+i*.936,2.44-.293*(i%3),-1.969); p=[q]
            for k in range(6): q=(q[0]+(.048 if k%2 else -.033),q[1]-.074,q[2]); p.append(q)
            tube(p,.0022,"665944/plain",4,end=.0008)
def badwasch(t):
    x=-.96; h=["766c56/metal","afbfbe/metal",BR][t-1]; tl=["b8bbb4","739887","215755"][t-1]
    if t==1:
        tube([(x,.81,-1.52),(x,.5,-1.52),(x,.4,-1.55),(x,.365,-1.62),(x,.365,-1.97)],.04,h,14)
        for y in(.51,.654,.731): lathe(x,y-.025,-1.52,[(.04,0),(.057,.004),(.057,.045),(.04,.05)],"975f39/metal",18)
        for d in(-1,1): tube([(x+.44*d,.374,-1.97),(x+.44*d,.79,-1.273)],.018,h,8); box(x+.44*d,.781,-1.583,.054,.045,.741,h,.008)
    else:
        box(x,.47,-1.597,1.63,.67,.61,"a26a43/wood",.012)
        for i in range(24): box(x-.75+.065*i,.48,-1.28,.051,.604,.042,shade("bd8552",R.uniform(.93,1.06))+"/wood",.012)
        for d in(-1,1): tube([(x+d*.4-.12,.65,-1.26),(x+d*.4-.12,.65,-1.228),(x+d*.4+.12,.65,-1.228),(x+d*.4+.12,.65,-1.26)],.009,BR,8)
    box(x,.837,-1.579,1.82,.094,.743,DK if t==3 else "f8f2e7/stone",.024); p=(x,.881,-1.52)
    turn(*p,[(0,0),(184,0),(275,132),(276,153),(265,157),(253,153),(165,28),(0,28)],WH,44); lathe(x,.909,-1.52,[(.034,0),(.034,.005),(0,.007)],DK,18)
    lathe(x,.88,-1.842,[(.034,0),(.034,.012),(.022,.02)],h,16); tube([(x,.88,-1.842),(x,1.14,-1.842),(x,1.185,-1.82),(x,1.195,-1.77),(x,1.19,-1.61),(x,1.165,-1.585)],.019,h,12)
    turn(x+.56,.88,-1.62,[(0,0),(62,0),(66,6),(66,138),(25,179),(25,205),(0,205)],tl+"/enamel",26); lathe(x+.56,1.085,-1.62,[(.03,0),(.03,.02),(.01,.024),(.01,.05),(0,.05)],h,16); tube([(x+.56,1.13,-1.62),(x+.5,1.13,-1.62),(x+.485,1.115,-1.62)],.009,h,8)
    for i in range(t): box(x-.565,.926+i*.083,-1.51,.4,.076,.32,("f8f2e7" if i%2 else tl)+"/cloth",.032); box(x-.565,.926+i*.083,-1.349,.36,.012,.004,"d8c8a4/cloth",0)
    if t==3:
        box(x,.132,-1.325,1.54,.02,.08,"ffcf81/lamp",.004); lathe_f(x+.03,1.03,-1.842,.014,.05,BR,12); tube([(x,1.03,-1.842),(x+.09,1.03,-1.842),(x+.09,1.1,-1.842)],.011,BR,8)
        lathe(x+.75,.884,-1.6,[(0,0),(.045,0),(.05,.01),(.05,.1),(.045,.11),(0,.11)],"f7efdc/enamel",20); lathe(x+.75,.994,-1.6,[(.003,0),(.003,.02)],"3b2a1e/plain",6)
def badspiegel(t):
    c=["716750/metal","abbcbd/metal","ffdf9f/lamp"][t-1]; q=(-.96,1.81,-1.9)
    if t==1: frame(*q,1.13,.89,.045,.05,c,.012); box(q[0],q[1],q[2]-.005,1.04,.8,.02,"afced2/enamel",.002)
    else: tube([(q[0]+.545*m.cos(a),q[1]+.545*m.sin(a),q[2]) for a in[m.tau*i/64 for i in range(65)]],.024,BR if t==3 else c,10,caps=False); lathe_f(q[0],q[1],q[2]-.02,.53,.012,"afced2/enamel",64)
    if t==3: tube([(q[0]+.578*m.cos(a),q[1]+.578*m.sin(a),q[2]-.012) for a in[m.tau*i/64 for i in range(65)]],.014,c,7,caps=False)
def badlicht(t):
    for d in(-1,1):
        lathe(d,2.735,0,[(0,0),(.17,.004),(.19,.03),(.19,.07)],"fff6e2/lamp",36); lathe(d,2.75,0,[(.19,0),(.208,.002),(.208,.05)],BR if t==3 else DK,36)
        if t>=2:
            x=-.96+d*.806; box(x,1.8,-1.915,.09,.62,.09,BR,.014); lathe(x,1.57,-1.83,[(0,0),(.028,.006),(.03,.02),(.03,.44),(.028,.454),(0,.46)],"fff6e2/lamp",18)
            for y in(1.56,2.02): lathe(x,y,-1.83,[(0,0),(.036,0),(.036,.02),(0,.02)],BR,18)
        if t==3: box(d*2.39,2.68,0,.08,.03,4,"ffdfaa/lamp",.004); box(d*2.37,2.655,0,.12,.03,4,BR,.008)
def tuerleiste(): box(0,2.29,.278,1.38,.013,.012,"ffe0a2/lamp",.002)
def spiegelglas(): box(0,0,-.005,1,1,.01,"ffffff/base",0)
# ---- office
def buero():
    # Coat rail with work clothes and a print on the wall beside the way in.
    with at(7.3,0,-10.09,PI):
        with at(-.44,1.95,0,0,0,0,.66): poster(0)
        box(.6,1.78,.02,1.05,.13,.035,OAK,.012); box(.6,1.86,.075,1.05,.025,.15,OAK,.008)
        for i in range(4):
            x=.18+.28*i; tube([(x,1.79,.035),(x,1.775,.085),(x,1.79,.11),(x,1.815,.115)],.009,GG,8); ball(x,1.82,.115,.014,.014,.014,GG,10,6)
        # Apron and tote bag.
        with at(.05,0,0):
            prism([(.02,1.05),(.24,1.05),(.25,1.4),(.21,1.62),(.05,1.62),(.01,1.4)],.05,.078,"24504a/cloth"); tube([(.06,1.61,.064),(.13,1.785,.09),(.2,1.61,.064)],.009,"925738/cloth",6); box(.13,1.3,.081,.14,.11,.008,"1d3f3a/cloth",.004)
            prism([(.28,1.12),(.54,1.12),(.55,1.48),(.27,1.48)],.045,.095,"e6d3ae/cloth"); lathe_f(.41,1.3,.096,.07,.004,"bf593a/plain",24)
            for d in(-1,1): tube([(.41+d*.07,1.47,.07),(.41+d*.05,1.66,.085),(.41,1.79,.1)],.008,"cdb98f/cloth",6)
    # Plate for the lettering above the team door, on the storage side.
    box(5.903,2.96,-12.2,.012,.22,1.72,IR,.004); [box(5.8975,2.96+q*.09,-12.2,.004,.007,1.66,GG,0) for q in(-1,1)]
    D="18383b/plain"; W2="a76b44"
    for z in(-10.65,-13.75): box(6,1.8,z,.18,3.6,1.4,ST,0)
    box(6,3.12,-12.2,.18,.96,1.7,ST,0); box(8.5,3.58,-12.2,5,.18,4.5,"ece6d8/plain",0)
    for z in(-10,-14.4): box(8.5,1.8,z,5,3.6,.18,"eee1c9/plain",0)
    box(11,1.8,-12.2,.18,3.6,4.5,D,0); box(8.5,.07,-10.1,4.8,.14,.03,"5a3a28/wood",.01); box(10.89,.07,-12.2,.03,.14,4.3,"5a3a28/wood",.01); box(6.11,.07,-10.68,.03,.14,1.2,"5a3a28/wood",.01)
    for i in range(23): box(6.27+i*.21,1.75,-14.29,.135,3.5,.04,shade(W2,R.uniform(.9,1.06))+"/wood",.012)
    # Desk with drawers and cable tray.
    box(8.05,.835,-13.63,2.62,.05,.99,"ce9d71/wood",.016); box(8.05,.8,-13.63,2.5,.03,.9,"18383b/enamel",.006)
    for x in(6.92,9.18):
        for z in(-14.02,-13.24): box(x,.4,z,.07,.8,.07,"18383b/enamel",.012)
        box(x,.05,-13.63,.09,.05,.86,"18383b/enamel",.012)
    box(8.86,.5,-13.62,.46,.56,.8,"ce9d71/wood",.012)
    for j in range(3): box(8.86,.31+.185*j,-13.21,.43,.17,.03,shade(W2,1.05)+"/wood",.01); tube([(8.78,.35+.185*j,-13.2),(8.78,.35+.185*j,-13.17),(8.94,.35+.185*j,-13.17),(8.94,.35+.185*j,-13.2)],.007,"dcb570/metal",7)
    box(8.05,.72,-13.95,1.3,.06,.12,"18383b/enamel",.01); box(8.55,3.44,-12.16,2.36,.05,.36,"18383b/enamel",.02); box(8.55,3.405,-12.16,2.28,.03,.28,"ffefc2/lamp",.008)
def buerotuer():
    box(0,1.32,0,.1,2.64,1.7,"18383b/enamel",.01)
    for s in(-1,1):
        for i in range(12): box(.057*s,1.3,-.74+.134*i,.02,2.48,.124,shade("a76b44",R.uniform(.92,1.06))+"/wood",.007)
        tube([(.06*s,.92,.61),(.11*s,.93,.61),(.125*s,.96,.61),(.125*s,1.26,.61),(.11*s,1.29,.61),(.06*s,1.3,.61)],.02,"dcb570/metal",10); box(.07*s,1.74,.61,.012,.09,.06,"18383b/enamel",.004)
def firma(k):
    """Framed relief for one of the company steps, see PROJECTS in spielsystem/management.gd.
    They hang beside the office door once the step is bought, see ausbau/firmenwand.gd."""
    WO="ce9d71/wood"; BR="dcb570/metal"; CR="f6ecd8/enamel"; GR="1f5c4b/enamel"; RE="c0532f/enamel"; BL="2c5f8a/enamel"; GL="a9d3dc/enamel"; TO="e0a24a/enamel"; DT="a9682c/enamel"
    back=["e9c58c","9cc7c0","d98f6f","bcd0a5","e3b04f","d8cdb8","a9c1d8","2f5d55"][k]+"/plain"; name=["BÄCKEREI","LIEFERDIENST","CATERING","FILIALBÜRO","GROSSBÄCKEREI","FRANCHISE","EIGENES HAUS","ZENTRALE"][k]
    box(0,0,.01,.52,.4,.016,back,0); frame(0,0,.022,.56,.44,.03,.042,WO,.006); box(0,-.162,.024,.5,.056,.01,GR,.002); text(name,0,-.173,.034,.032,"ffe9c4/enamel",.002)
    def wheel(x,y,r):
        with at(x,y,.03,0,PI/2): lathe(0,0,0,[(r,0),(r,.008),(r-.012,.008),(r-.012,0)],"2b3236/enamel",24); lathe(0,0,0,[(0,.008),(.01,.008),(.01,0)],BR,10)
        for j in range(4): tube([(x-(r-.01)*m.cos(j*PI/4),y-(r-.01)*m.sin(j*PI/4),.034),(x+(r-.01)*m.cos(j*PI/4),y+(r-.01)*m.sin(j*PI/4),.034)],.0015,BR,4)
    if k==0:                # Pretzel
        q=[(.0,-.075),(-.06,-.02),(-.11,.045),(-.085,.1),(-.03,.09),(0,.03),(.03,-.03),(.075,-.075)]
        for s_ in(-1,1): tube([(s_*x,y+.02,.036+.008*(s_>0)*(i>4)) for i,(x,y) in enumerate(q)],.017,DT,10)
        tube([(-.075,-.055,.036),(-.03,-.072,.038),(.03,-.072,.038),(.075,-.055,.036)],.02,TO,10)
        for x,y in((-.1,.07),(-.07,.11),(.1,.07),(.07,.11),(-.02,-.055),(.03,-.05)): box(x,y+.01,.056,.008,.008,.006,CR,0,roll=.6)
    elif k==1:              # Cargo bike
        wheel(-.13,-.06,.06); wheel(.15,-.075,.045); box(.1,.0,.04,.14,.1,.04,RE,.006); box(.1,.055,.04,.15,.012,.046,CR,.003)
        for a,b_ in(((-.13,-.06),(-.04,-.06)),((-.04,-.06),(-.08,.05)),((-.08,.05),(-.13,-.06)),((-.08,.03),(.02,.02)),((-.04,-.06),(.02,.02)),((.02,.02),(.03,-.06)),((.03,-.06),(.15,-.075))): tube([(*a,.036),(*b_,.036)],.006,GR,8)
        tube([(.02,.02,.036),(.005,.09,.036),(-.02,.095,.036)],.005,"2b3236/enamel",8); box(-.085,.058,.038,.06,.014,.02,"2b3236/enamel",.005)
        text("KIEZ",.1,-.012,.0605,.032,CR,.002)
    elif k==2:              # Cloche on a tray
        box(0,-.08,.034,.36,.014,.03,BR,.004); prism([(.14*m.cos(PI*j/20),-.072+.14*m.sin(PI*j/20)) for j in range(21)],.022,.045,"e3e6e6/metal"); ball(0,.078,.036,.014,.014,.014,BR,14,8)
        prism([(.1*m.cos(PI*(.62+.3*j/8)),-.06+.1*m.sin(PI*(.62+.3*j/8))) for j in range(9)]+[(.088*m.cos(PI*(.92-.3*j/8)),-.06+.088*m.sin(PI*(.92-.3*j/8))) for j in range(9)],.045,.047,CR)
        for s_ in(-1,1): box(s_*.19,-.06,.034,.03,.05,.02,CR,.004)
    elif k==3:              # Three shops
        for j,(x,h,c) in enumerate(((-.15,.15,RE),(0,.2,CR),(.15,.13,BL))):
            box(x,-.132+h/2,.032,.13,h,.026,c,.003); box(x,-.085,.047,.1,.05,.006,GL,.002); box(x,-.052,.055,.13,.018,.024,GR,.003,0,.3)
            for q in range(2):
                if h>.14: box(x+(q-.5)*.055,-.132+h-.045,.046,.03,.04,.005,GL,.002)
            box(x,-.132+h+.006,.034,.14,.012,.034,WO,.003)
    elif k==4:              # Deck oven with bread
        box(0,-.005,.03,.3,.24,.03,"59666a/metal",.006); box(0,.105,.047,.28,.014,.008,BR,.002)
        for r in range(3):
            y=.06-r*.072; box(0,y,.046,.26,.052,.006,"f2a33c/lamp",.002); box(0,y-.026,.054,.27,.006,.014,BR,.002)
            for j in range(4): ball(-.09+j*.06,y-.008,.053,.025,.014,.008,[TO,DT][(j+r)%2],12,6)
    elif k==5:              # Contract with seal and pen
        box(-.03,.01,.026,.2,.25,.006,CR,.001,0,0,.06); [box(-.035+.004*j,.095-.03*j,.031,.13-.02*(j%2),.008,.002,"8a8473/plain",0,0,0,.06) for j in range(5)]
        with at(.03,-.085,.03,0,PI/2): lathe(0,0,0,[(.036,0),(.036,.006),(.028,.01),(0,.01)],RE,20)
        for s_ in(-1,1): box(.03+s_*.014,-.125,.03,.018,.04,.003,RE,0,roll=s_*.2)
        tube([(.1,-.09,.04),(.19,.08,.045)],.008,BL,10); tube([(.083,-.122,.036),(.1,-.09,.04)],.004,BR,8)
    elif k==6:              # House with key
        box(-.05,-.035,.034,.2,.19,.03,RE,.003); prism([(-.17,.06),(.07,.06),(-.05,.145)],.02,.056,"394a50/enamel"); box(-.05,-.1,.051,.045,.07,.006,GR,.002)
        for x in(-.11,.01):
            for y in(-.07,.02): box(x,y,.051,.036,.045,.005,GL,.002)
        with at(.15,.05,.034,0,PI/2): lathe(0,0,0,[(.036,0),(.036,.008),(.02,.008),(.02,0)],BR,20)
        box(.15,-.035,.038,.012,.11,.008,BR,.002); box(.165,-.08,.038,.024,.012,.008,BR,.001); box(.162,-.055,.038,.018,.012,.008,BR,.001)
    else:                   # Headquarters at night
        for x,w,h in((-.15,.1,.14),(0,.13,.27),(.14,.11,.18)):
            box(x,-.134+h/2,.032,w,h,.026,["e5d7b9","f6ecd8","cdbb97"][int(abs(x)*20)%3]+"/enamel",.003)
            for r in range(int(h/.042)-0):
                for c in range(int(w/.032)): box(x-w/2+.018+c*(w-.036)/max(1,int(w/.032)-1),-.11+r*.04,.046,.014,.02,.003,["ffd98a/lamp","ffd98a/lamp","486b70/enamel"][(r*3+c*5+int(x*50))%3],0)
        box(0,.147,.034,.1,.02,.02,GR,.002); tube([(0,.155,.034),(0,.175,.034)],.003,BR,6)
        with at(.19,.12,.022,0,PI/2): lathe(0,0,0,[(.03,0),(.03,.004),(0,.004)],"f6e6b4/lamp",20)
def landkartenrahmen():
    """Board above the desk for the map of the country, see ausbau/landkarte.gd."""
    box(0,0,.016,1.16,1.3,.03,"17433e/cloth",.004); frame(0,0,.03,1.24,1.38,.05,.06,"ce9d71/wood",.01)
    for i in range(1,6): box(-.58+i*.193,0,.032,.002,1.28,.001,"2b5d55/plain",0)
    for i in range(1,7): box(0,-.65+i*.186,.032,1.14,.002,.001,"2b5d55/plain",0)
    box(0,-.69,.066,.42,.07,.008,"dcb570/metal",.003); text("KIEZ / KAFFEE",0,-.705,.071,.04,"17302c/enamel",.002)
    # Compass rose in the sea.
    for i in range(8):
        with at(-.43,-.43,.034,0,0,m.tau*i/8): prism([(0,.075 if i%2==0 else .045),(-.011,.0),(.011,.0)],0,.003,["dcb570/metal","8fb8a6/plain"][i%2])
def bueroausstattung():
    """Furnishing of the office: folder shelf, pin board, sideboard, chair, rug."""
    DK="18383b/enamel"; WO="ce9d71/wood"; BR="dcb570/metal"; q=type(R)(7)
    # Folder shelves on the green wall, facing -x.
    with at(10.9,0,-12.35,-PI/2):
        for lv,y in enumerate((1.5,1.98,2.46)):
            box(0,y,.15,2.3,.035,.28,WO,.008); box(0,y-.012,.293,2.3,.03,.008,BR,.002)
            for s in(-1,1): tube([(s*.95,y-.02,.02),(s*.95,y-.16,.02),(s*.95,y-.02,.24)],.009,BR,8)
            x=-1.08
            stop=(.45,-.15,.75)[lv]
            while x<stop:
                w=q.choice((.055,.075,.075,.09)); h=.31+.02*q.randrange(2); c=["2f6f66","c0653f","e0b45c","2c4a63","8c3b3b","d9d0bd"][q.randrange(6)]
                box(x+w/2,y+.018+h/2,.145,w-.004,h,.235,c+"/plain",.006); box(x+w/2,y+.02+h*.68,.264,w*.6,.085,.003,"f4eee0/plain",.001); lathe_f(x+w/2,y+.07,.262,.012,.004,BR,12); x+=w
                if q.random()<.12: x+=.05
        # A leaning book, a plant, a trophy and a mug keep the shelves alive.
        with at(.62,1.518,.15,0,0,.0,.62): kraut()
        with at(-.02,1.998,.15): turn(0,0,0,[(0,0),(48,0),(50,4),(50,28),(46,32),(18,36),(12,60),(20,74),(46,96),(60,140),(62,170),(56,170),(50,140),(0,110)],BR,32)
        for j,(c,h) in enumerate((("8c3b3b",.21),("d9d0bd",.19),("2c4a63",.22))): box(.36+j*.036,1.998+h/2,.14,.031,h,.16,c+"/plain",.004)
        box(.86,1.998+.075,.14,.24,.15,.2,"b98f5b/plain",.008); box(.86,1.998+.156,.14,.25,.02,.21,"a67d4c/plain",.006)
        with at(1.0,2.478,.15,0,0,0,.55): kraut()
    # Pin board above the sideboard on the light wall, facing -z.
    with at(9.35,0,-10.085,PI):
        box(0,1.72,.018,1.9,1.12,.03,"c69a63/cloth",.004); frame(0,1.72,.03,1.98,1.2,.05,.045,WO,.01)
        notes=((-.72,1.98,.28,.36,"f7f1e2"),(-.38,2.02,.2,.2,"f0c95c"),(-.36,1.75,.2,.2,"8fc7b0"),(-.74,1.5,.3,.22,"f7f1e2"),(-.36,1.46,.22,.28,"e98f6a"),(.72,2.04,.26,.2,"f0c95c"),(.72,1.76,.24,.3,"f7f1e2"),(.7,1.42,.3,.2,"8fc7b0"))
        for i,(x,y,w,h,c) in enumerate(notes):
            with at(x,y,.036,0,0,q.uniform(-.05,.05)):
                box(0,0,0,w,h,.003,c+"/plain",0)
                for k in range(3 if h<.25 else 5): box(-.02*(k%2),h*.26-k*.034,.002,w*(.72-.12*(k%2)),.006,.001,"6b655a/plain",0)
                knob(0,h/2-.018,.008,.011,["c0412f/plain","2b5f86/plain","dfae3f/plain"][i%3],10)
        # Month planner with coloured days.
        box(.17,1.76,.038,.72,.78,.004,"faf6ea/plain",0); box(.17,2.09,.041,.72,.1,.003,"2f6f66/plain",0)
        for r in range(5):
            for c in range(7):
                t=["efe8d6","efe8d6","efe8d6","f0c95c","8fc7b0","e98f6a"][q.randrange(6)]
                box(-.125+c*.098,1.95-r*.118,.041,.086,.104,.002,t+"/plain",0)
    # Sideboard with sliding fronts, printer, tray and lamp.
    with at(9.35,0,-10.1,PI):
        box(0,.44,.235,2.1,.7,.42,"18383b/plain",.012); box(0,.81,.235,2.16,.04,.46,WO,.012)
        for s in(-1,1):
            for z in(.08,.39): box(s*.95,.045,z,.05,.09,.05,BR,.006)
            for i in range(9): box(s*.52-.44+i*.11,.44,.452,.094,.62,.02,shade("a76b44",R.uniform(.93,1.06))+"/wood",.006)
            box(s*.07,.5,.468,.02,.2,.02,BR,.006)
        box(-.62,.955,.235,.5,.25,.36,"e4e2da/enamel",.02); box(-.62,1.09,.235,.44,.03,.3,"2b3236/enamel",.008); box(-.62,.9,.43,.36,.02,.1,"f7f4ea/plain",.002); box(-.44,1.04,.417,.09,.05,.006,"7fe0c0/lamp",.002)
        for k in range(3): box(.12,.838+.05*k,.24,.36,.008,.28,"2b3236/enamel",.002)
        for s in(-1,1): box(.12+s*.177,.885,.24,.008,.11,.28,"2b3236/enamel",.002)
        box(.12,.852,.24,.29,.016,.21,"f7f1e2/plain",.001); box(.13,.9,.24,.29,.014,.21,"efe3c4/plain",.001)
        lathe(.78,.83,.22,[(0,0),(.085,0),(.09,.006),(.085,.018),(.012,.026),(.012,.34),(0,.34)],BR,28); lathe(.78,1.13,.22,[(.15,0),(.153,.002),(.105,.17),(.1,.172),(.145,.004)],"2f6f66/enamel",36); ball(.78,1.18,.22,.045,.05,.045,LI,16,10)
    # Swivel chair, half turned away from the desk.
    with at(7.42,0,-12.98,2.72):
        for k in range(5):
            a=k*m.tau/5; tube([(0,.1,0),(.15*m.sin(a),.085,.15*m.cos(a)),(.27*m.sin(a),.062,.27*m.cos(a))],.019,"3a4145/metal",10,end=.013); ball(.275*m.sin(a),.03,.275*m.cos(a),.024,.03,.03,"1b2023/plain",14,8)
        lathe(0,.09,0,[(0,0),(.035,0),(.035,.12),(.02,.13),(.02,.32),(0,.32)],"9aa4a8/metal",20)
        box(0,.415,0,.3,.03,.3,"2b3236/enamel",.01); box(0,.47,0,.49,.085,.47,"2f6f66/cloth",.035); box(0,.512,-.01,.41,.02,.38,"367a70/cloth",.01)
        tube([(0,.42,-.16),(0,.44,-.27),(0,.62,-.29),(0,.74,-.265)],.018,"3a4145/metal",10)
        with at(0,.86,-.245,0,-.1):
            box(0,0,0,.45,.46,.07,"2f6f66/cloth",.032)
            for i in range(-2,3): box(i*.078,0,.032,.07,.39,.02,"367a70/cloth",.009)
        for s in(-1,1): tube([(s*.22,.42,0),(s*.29,.46,0),(s*.29,.66,-.02)],.012,"3a4145/metal",9); box(s*.29,.675,.02,.05,.028,.26,"2b3236/plain",.012)
    # Woven rug in front of the sideboard.
    lathe(8.95,.001,-11.75,[(0,.0),(.92,0),(.93,.004),(.92,.011),(0,.011)],"c9b48d/cloth",64)
    for r,c in((.86,"2f6f66"),(.62,"c0653f"),(.4,"2f6f66")): lathe(8.95,.0085,-11.75,[(r,.0),(r,.0042),(r-.075,.0042),(r-.075,0)],c+"/cloth",64)
    for i in range(48): a=i*m.tau/48; tube([(8.95+.92*m.sin(a),.006,-11.75+.92*m.cos(a)),(8.95+.975*m.sin(a+.01),.004,-11.75+.975*m.cos(a+.01))],.005,"e4d6b8/cloth",5)
# ---- salon and long store
GG="dbab63/metal"; CC="eee2c9"
def salonlager():
    box(3,3.56,-19.4,6,.18,10,"827c71/plain",0); box(3,-.12,-19.4,6,.12,10,"6d675d/plain",0)
    for i in range(6):
        for j in range(10): slab(.5+i,-.03,-14.9-j,.994,.06,.994,shade("827c71",R.uniform(.95,1.05))+"/plain",.005)
    for s in(-1,1):
        x=3+3*s; box(x,1.8,-19.4,.18,3.6,10.1,ST,0); box(x-.105*s,.09,-19.4,.03,.18,10,"4c5756/plain",.008)
        for r in range(2):
            px,pz=3+s*2,-19.37-r*1.72
            for d in(-1,1): box(px,.008,pz+d*.72,1.52,.012,.06,GG.replace("metal","plain"),.002)
            box(px-s*.76,.008,pz,.06,.012,1.48,"dbab63/plain",.002)
    box(3,3.36,-16,.46,.07,5.7,"dfe3df/enamel",.02); box(3,3.315,-16,.4,.03,5.6,"fff4d8/lamp",.008); box(3,3.215,-23.13,1.9,.3,.03,IR,.01); frame(3,3.215,-23.112,1.84,.24,.008,.006,GG,0); say("WARENANNAHME",3,3.215,-23.11,.15)
    # Safety corner and rack plan on the side walls.
    with at(5.9,0,-22.75,-PI/2):
        box(0,1.95,.012,.3,.3,.02,"b3382c/enamel",.008); box(0,1.95,.024,.05,.17,.004,"f7efdc/plain",.002); box(.05,1.98,.024,.09,.03,.004,"f7efdc/plain",.002)
        box(0,.98,.02,.12,.3,.03,IR,.006); lathe(0,.62,.11,[(0,0),(.078,0),(.082,.012),(.082,.4),(.06,.46),(.026,.485),(.026,.52),(0,.52)],"b3382c/enamel",24); lathe(0,.79,.11,[(.0835,0),(.0835,.15)],"f0e4c8/plain",24)
        box(0,1.16,.11,.045,.05,.045,"2b2f30/enamel",.008); box(.045,1.19,.11,.13,.014,.03,"2b2f30/enamel",.004,roll=.2); tube([(-.02,1.16,.11),(-.1,1.12,.12),(-.115,.95,.14),(-.1,.78,.17)],.012,"2b2f30/enamel",8,end=.017)
    with at(.1,0,-22.75,PI/2):
        box(0,1.62,.07,.46,.36,.14,"e9e4d8/enamel",.02); box(0,1.62,.1415,.2,.055,.004,"3f8a58/enamel",.002); box(0,1.62,.1415,.055,.2,.004,"3f8a58/enamel",.002); box(.2,1.62,.146,.018,.08,.014,GG,.004)
        box(0,1.94,.012,.46,.16,.02,"3f8a58/enamel",.006); say("ERSTE HILFE",0,1.94,.024,.062,c="f7efdc/plain",deep=.003)
    with at(5.9,0,-20.25,-PI/2):
        box(0,2.35,.015,1.5,.95,.03,IR,.01); frame(0,2.35,.032,1.44,.89,.01,.008,GG,0); say("REGALPLAN",0,2.7,.033,.1)
        for j,(word,c) in enumerate((("BOHNEN","8e5029"),("MILCH","5f93a8"),("TEIG","d9b05c"),("KÄSE","c98a55"))):
            y=2.53-.135*j; box(-.47,y,.034,.34,.1,.012,c+"/enamel",.004); say(word,-.02,y,.033,.07,deep=.004)
            for q in range(4): box(.36+.085*q,y,.034,.065,.08,.01,shade(c,1-.12*q)+"/enamel",.003)
def salonsperre():
    box(1.6,1.9,-5,2,3.8,.2,GR,0); box(1.6,1.095,-4.823,2,.048,.12,"cb9351/metal",.012); box(1.6,.06,-4.8,2,.12,.05,"4c2f1e/wood",.014); box(1.6,3.6,-4.87,2,.1,.07,"203c35/plain",.02); wainscot(.7,.2,10,-4.844)
def salon():
    for x in(.61,2.59): box(x,1.87,-5,.12,3.74,.34,OAK,.016)
    box(1.6,3.22,-5,2,.99,.22,IR,.014); say("LESESALON",1.6,3.16,-4.885,.22); box(1.6,2.98,-4.884,1.6,.01,.006,GG,0); box(1.6,3.34,-4.884,1.6,.01,.006,GG,0)
    box(0,-.18,-9.5,12,.32,9,"183333/plain",0); boards(-5.875,.25,48,-.005,-9.5,.245,.034,9,["926342","805537","966748"]); box(0,3.8,-9.5,12,.24,9,CC+"/plain",0); box(0,1.9,-14,12,3.8,.18,"25483f/plain",0)
    for s in(-1,1):
        x=s*3; box(x*2,1.9,-9.5,.17,3.8,9,CC+"/plain",0); box(x*2-s*.1,.07,-9.5,.03,.14,9,OAK,.01); box(x,.02,-11.72,4.86,.03,3.12,"536964/cloth",.01); frame_floor(x,-11.72,4.6,2.86)
        for y in(.13,1.06,2.88,3.62): box(3.88*s,y,-9.5,4.23,.091,.13,IR,.014)
        for j in range(5): box(s*(1.79+j*1.04),1.85,-9.5,.062,3.7,.12,IR,.012)
        for i in range(28): box(s*(1.87+i*.145),.6,-9.5,.097,.86,.102,shade("925738",R.uniform(.92,1.07))+"/wood",.014)
        for z in(-7.32,-11.65):
            lathe(x,3.64,z,[(0,0),(.06,0),(.075,.02),(.075,.04)],GG,18); tube([(x,3.65,z),(x,2.86,z)],.009,GG,7); lathe(x,2.67,z,[(.31,0),(.32,.004),(.318,.02),(.25,.15),(.1,.22),(.03,.24),(.03,.27),(0,.27)],IR,36); lathe(x,2.668,z,[(.322,0),(.327,.006),(.322,.012)],GG,36); lathe(x,2.655,z,[(0,0),(.22,.012),(.255,.03),(.255,.05)],"ffe8bd/lamp",30)
        for i in range(36): box(s*(.21+.155*i),1.76,-13.86,.102,3.48,.085,shade("925738",R.uniform(.9,1.07))+"/wood",.014)
    box(0,1.85,-11.74,.18,3.7,4.52,"25483f/plain",.006); box(0,1.85,-9.47,.2,3.7,.05,IR,.012)
    for s in(-1,1):
        box(s*.105,1.06,-11.74,.04,.05,4.5,GG,.01); box(s*.1,.07,-11.74,.03,.14,4.5,OAK,.01); box(s*.1,3.6,-11.74,.03,.1,4.5,"1d3a33/plain",.01)
        for i in range(24): box(s*.105,.59,-13.9+.188*i,.035,.88,.15,shade("925738",R.uniform(.92,1.07))+"/wood",.012)
        with at(s*.1,2.2,-11.74,s*PI/2):
            # Felt panels with buttons take the echo out of the room, a print in the middle.
            for k in(-1,1):
                for j in range(2):
                    box(k*(1.02+.62*j),0,.02,.58,1.75,.05,["31695b","a65332"][(j+(k>0))%2]+"/cloth",.022)
                    for q in(-.5,0,.5): knob(k*(1.02+.62*j),q,.047,.012,GG,8)
            with at(0,0,0,0,0,0,.95): poster(3 if s>0 else 0)
    for s in(-1,1):
        for part,z in enumerate((-7.27,-11.74)):
            with at(s*5.915,0,z,-s*PI/2): salonstirn(s,part)
    # Beside the way in, on the room side of the wing's rear wall.
    with at(4.29,0,-5.1,PI):
        box(0,1.86,.006,3.26,3.68,.012,"25483f/plain",0); box(0,1.1,.03,3.26,.05,.06,"cb9351/metal",.01); box(0,.07,.03,3.26,.14,.05,"4c2f1e/wood",.01); box(0,3.6,.025,3.26,.09,.05,"203c35/plain",.012)
        for i in range(17): box(-1.524+i*.1905,.59,.022,.152,.88,.044,shade("925738",R.uniform(.92,1.07))+"/wood",.012)
        for i,(w,k) in enumerate(((-.82,"bf593a"),(0,"e9c893"),(.82,"447351"))):
            frame(w,2.3,.03,.68,.96,.05,.05,["cb9351/metal","935c39/wood","cb9351/metal"][i],.01); box(w,2.3,.02,.62,.9,.02,"f0e4c8/plain",0)
            for l in range(5): box(w,2.03+.085*l,.034,.4-.03*((l*2+i)%3),.07,.01,[k,"24504a","c98a55",k,"8fa38a"][l]+"/plain",.004,0,0,.05*((l+i)%3-1))
            lathe(w,2.46,.036,[(0,0),(.05,0),(.065,.08),(.058,.08),(.045,.012),(0,.012)],"f7efdc/plain",16) if i!=1 else ball(w,2.52,.036,.06,.06,.008,"bf593a/plain",16,6)
def salonstirn(s,part):
    """One half of an end wall of the reading salon, 4.2 m wide, facing +z: panelling, rail, prints and lamps."""
    box(0,1.86,.006,4.5,3.68,.012,"25483f/plain",0); box(0,1.1,.03,4.2,.05,.06,"cb9351/metal",.01); box(0,.07,.03,4.2,.14,.05,"4c2f1e/wood",.01); box(0,3.6,.025,4.2,.09,.05,"203c35/plain",.012)
    for i in range(22): box(-2.0+i*.1905,.59,.022,.152,.88,.044,shade("925738",R.uniform(.92,1.07))+"/wood",.012)
    def lampe(x):
        box(x,2.2,.03,.11,.5,.03,IR,.01); box(x,2.2,.07,.05,.4,.05,"fff1ce/lamp",.02)
        for q in(-1,1): box(x,2.2+q*.215,.065,.09,.05,.08,GG,.008)
    if part==0:
        for q,k in((-1,(1 if s>0 else 2)),(1,(2 if s>0 else 0))):
            with at(q*.95,2.28,.016): poster(k)
        for x in(-1.88,0,1.88): lampe(x)
    elif s>0:
        # Street map of the quarter with the cafe marked.
        frame(0,2.28,.045,2.66,1.7,.06,.06,"cb9351/metal",.014); box(0,2.28,.025,2.56,1.6,.02,"f0e4c8/plain",0)
        with at(0,2.28,.036):
            for i in range(6):
                for j in range(4):
                    if (i,j) in((2,1),(4,2)): continue
                    box(-1.02+i*.405,-.56+j*.36,.003,.335,.29,.006,shade(["d9b48a","c98a6b","8fa38a","b7c0a8"][(i*2+j*3)%4],R.uniform(.95,1.05))+"/plain",.002)
            for x,y in((-.21,-.2),(.6,.16)):
                box(x,y,.003,.335,.29,.006,"7c994a/plain",.002)
                for k in range(5): ball(x-.11+.055*k,y+.07*m.sin(k*2.1),.008,.026,.026,.008,"447351/plain",10,6)
            tube([(-1.27,.66,.006),(-.7,.7,.006),(-.2,.62,.006),(.4,.72,.006),(1.27,.64,.006)],.035,"6fa0a8/plain",6)
            ball(.19,-.02,.03,.05,.05,.02,"bf593a/enamel",16,8); ball(.19,-.02,.048,.02,.02,.008,"f7efdc/enamel",12,6)
            box(.86,-.68,.006,.72,.13,.008,"24504a/plain",.003); say("LINDENVIERTEL",.86,-.68,.011,.075,c="f7efdc/plain",deep=.003)
        for x in(-1.72,1.72): lampe(x)
    else:
        for q,k in((-1,3),(1,1)):
            with at(q*1.2,2.28,.016): poster(k)
        lathe_f(0,2.45,.016,.34,.05,"cb9351/metal",48); lathe_f(0,2.45,.064,.31,.006,"f7efdc/plain",48)
        # An open book as the emblem of the room.
        for q in(-1,1):
            for l in range(3): prism([(0,2.3+.012*l),(q*.21,2.36+.012*l),(q*.21,2.58-.01*l),(0,2.52-.01*l)][::q],.07+.004*l,.074+.004*l,["24504a/plain","e9c893/plain","f7efdc/plain"][l])
            for l in range(3): box(q*.105,2.4+.045*l+.028,.084,.13,.008,.003,"24504a/plain",0,0,0,q*.28)
        box(0,1.72,.03,.8,.22,.03,IR,.01); say("LESEZEIT",0,1.72,.046,.13)
def frame_floor(x,z,w,d):
    for s in(-1,1): box(x+s*w/2,.036,z,.03,.004,d,"b9ae8c/cloth",0); box(x,.036,z+s*d/2,w+.03,.004,.03,"b9ae8c/cloth",0)
def salonbank():
    G="31695b/cloth"; box(0,.24,0,.56,.45,.79,OAK,.014); box(0,.03,0,.5,.06,.72,"3b2a1e/plain",0); box(.02,.514,0,.6,.1,.788,G,.034); box(-.25,.84,0,.13,.6,.792,G,.045)
    for z in(-.26,0,.26): box(-.182,.86,z,.02,.5,.22,G,.008); box(.02,.563,z,.5,.012,.22,G,.004)
    for z in(-.13,.13): knob(-.176,.9,z,.012,GG,8)
def salonbar():
    box(0,.51,0,2.14,1.0,.51,IR,.018); box(0,1.04,0,2.19,.062,.56,CC+"/stone",.016); box(0,.05,.26,2.1,.08,.02,"0f2323/enamel",.004)
    for j in range(4):
        u=(j-1.5)*.51; box(u,.52,.264,.49,.89,.035,OAK,.01); frame(u,.5,.284,.43,.8,.045,.012,OAK,.004); tube([(u-.095,.843,.28),(u-.095,.843,.312),(u+.095,.843,.312),(u+.095,.843,.28)],.0085,GG,8)
    M2="566862/metal"; box(.39,1.36,-.104,.96,.565,.24,M2,.028); box(.39,1.58,.04,.98,.19,.376,IR,.026); box(.39,1.101,.073,.96,.061,.356,"969c96/metal",.012); box(.39,1.68,.02,.94,.012,.34,GG,.003)
    for s in(-1,1): tube([(.39+s*.46,1.7,-.12),(.39+s*.46,1.74,-.12),(.39+s*.46,1.74,.17),(.39+s*.46,1.7,.17)],.008,GG,7)
    for j in range(28): box(.39+(j-13.5)*.031,1.134,.113,.011,.007,.24,IR,.002)
    for u in(.18,.62):
        lathe(u,1.415,.139,[(.045,0),(.062,.006),(.062,.07),(.05,.078)],GG,22); tube([(u,1.44,.19),(u+.03,1.436,.27)],.012,STEEL,8); tube([(u+.03,1.436,.27),(u+.06,1.428,.36)],.019,"3b2a1e/wood",10,end=.014)
        lathe(u,1.385,.139,[(.008,0),(.012,.03)],GG,8); lathe_f(u,1.587,.226,.03,.012,STEEL,20); lathe_f(u,1.587,.238,.022,.003,"87edcb/lamp",16)
    lathe_f(.4,1.587,.226,.045,.014,GG,26); lathe_f(.4,1.587,.24,.038,.002,"fff5de/enamel",24); box(.405,1.597,.243,.004,.034,.002,"963e4d/plain",0,roll=-.5)
    for y in(1.09,1.39,1.69): box(-.566,y,0,.826,.026,.462,GG,.006)
    for s in(-1,1):
        for z in(-.21,.21): rod((-.566+s*.4,1.075,z),(-.566+s*.4,1.7,z),.018,GG,8)
    box(-.566,1.665,.214,.77,.01,.016,LED,.002)
def kaffeestrahl(): tube([(.18,1.421,.14),(.18,1.258,.14)],.004,"80441e/enamel",8)
def kruemel(k):
    q=random.Random(k)
    for j in range(17):
        r=.025+j*.012; a=j*2.4+k; s=.012+.004*(j%3); ball(r*m.sin(a),.006,r*m.cos(a),s,s*.6,s*q.uniform(.7,1.1),["613421","eda95e","8e5029"][j%3]+"/plain",7,5)
def robertstation():
    box(0,.009,.012,.456,.018,.55,"273033/enamel",.006); box(0,.26,-.226,.43,.51,.126,"e1d7c6/enamel",.028); box(0,.185,-.169,.39,.313,.039,"1e3736/enamel",.014)
    for s in(-1,1): box(.19*s,.026,.033,.018,.024,.414,"a8a39b/enamel",.005); box(.064*s,.068,-.146,.038,.054,.022,"d4a554/metal",.004); lathe(.2*s,.018,.2,[(0,0),(.012,0),(.012,.006),(0,.008)],GG,10)
    for j in range(17): box((j-8)*.017,.254,-.147,.008,.087,.007,"0e2021/plain",0)
    say("ROBERT",0,.431,-.163,.05,c="1e3736/enamel",deep=.003); box(0,.517,-.226,.3,.01,.08,GG,.003)
def ladelicht(): box(0,.376,-.157,.14,.009,.009,"6dffd3/lamp",.002)
def robert():
    lathe(0,.012,0,[(.14,0),(.166,.01),(.17,.03),(.17,.07),(.166,.08)],"20252a/enamel",44); lathe(0,.082,0,[(.166,0),(.169,.004),(.168,.022),(.155,.033),(0,.036)],"e8e2d6/enamel",44); lathe(0,.106,0,[(.049,0),(.049,.028),(.042,.034),(0,.034)],"23332f/enamel",26); lathe(0,.139,0,[(.043,-.002),(.043,.004),(.036,.007),(0,.007)],"c99257/metal",26)
    lathe(0,.083,0,[(.17,0),(.1725,.003),(.17,.006)],"c99257/metal",44); box(0,.086,.169,.077,.01,.006,"87ffca/lamp",.002); box(0,.05,.166,.2,.04,.012,"303a3f/cloth",.004)
    for s in(-1,1):
        lathe(.12*s,.006,.09,[(0,0),(.016,0),(.016,.012),(0,.014)],"303a3f/enamel",10); ball(.05*s,.121,.1,.008,.004,.008,"1d2325/enamel",8,5)
        for j in range(5): a=j*1.257; tube([(.12*s,.011,.09),(.12*s+.06*m.sin(a),.01,.09+.06*m.cos(a)),(.12*s+.105*m.sin(a),.004,.09+.105*m.cos(a))],.0035,"33312e/cloth",5,end=.0015)
def besen():
    tube([(0,.073,0),(.24,1.18,.36)],.0145,"b98a56/wood",12); tube([(.232,1.143,.348),(.243,1.194,.3645)],.0165,"259185/enamel",12); tube([(0,.073,0),(.02,.165,.03)],.021,"acb3b0/metal",12); box(0,.082,0,.38,.045,.085,"ba7742/wood",.014)
    q=random.Random(3)
    for j in range(24):
        for k in(-1,0,1): x=(j-11.5)*.0155; tube([(x,.064,k*.02),(x*1.06+q.uniform(-.004,.004),.004,k*.034)],.0048,"51382b/cloth" if (j+k)%3 else "6b4c39/cloth",5,end=.0025)
def saugduese():
    box(0,.05,0,.416,.085,.17,"203541/enamel",.026); box(0,.052,-.087,.32,.012,.006,"abeaff/lamp",.002); box(0,.012,.03,.38,.016,.05,"51382b/cloth",.004); lathe(.19,.815,.28,[(0,0),(.05,.004),(.066,.03),(.067,.2),(.06,.226),(.03,.24),(0,.24)],"259185/enamel",26); lathe(.19,.9,.28,[(.0672,0),(.0685,.003),(.0685,.05),(.0672,.053)],"203541/enamel",26)
    tube([(.19,.83,.24),(.1,.6,.16),(.05,.35,.06),(0,.1,0)],.017,"303a3f/enamel",9)
# ---- build mode
def baugriff():
    """Gloved hand holding the miniature on a round wooden stand."""
    g="413931/cloth"; lathe(0,-.0075,0,[(0,0),(.05,0),(.054,.002),(.054,.006),(.052,.0085),(0,.0085)],"875234/wood",40); lathe(0,-.0035,0,[(.0541,0),(.0548,.001),(.0541,.002)],"dea356/metal",40)
    ball(.008,-.022,.007,.041,.016,.037,g,20,11); tube([(.022,-.025,.007),(.05,-.058,.028),(.092,-.115,.058)],.029,"234f46/cloth",18,end=.036); tube([(.03,-.034,.013),(.043,-.05,.022)],.032,"163631/cloth",18); tube([(.036,-.041,.017),(.04,-.046,.0195)],.0335,GG,18,caps=False)
    for k in range(4):
        z=.033-k*.018; t=-.054+.005*abs(k-1); tube([(-.004,-.024,z),(-.034,-.026,z),(t,-.018,z),(t+.001,-.009,z)],.0085,g,10,end=.0072); knob(t+.001,-.008,z,.0074,g,9)
    tube([(.034,-.022,.024),(.03,-.018,.046),(.014,-.006,.058)],.0112,g,10,end=.0095); knob(.013,-.005,.0585,.0098,g,9)
    for k in range(3): tube([(-.004+k*.0085,-.0375,-.018),(-.004+k*.0085,-.0378,.022)],.0012,"5c5145/cloth",5)
def leiste(): box(0,0,0,1,1,1,"ffffff/base",0)
def dampf(): ball(0,0,0,.046,.08,.046,"ffffff/base",12,8)

jobs={"Fluegelfassade":fluegelfassade,"Fluegelwand":fluegelwand,"Treppenwand":treppenwand,"Lagerwand":lagerwand,"Lagerhalle":lagerhalle,"Werkzeugwand":werkzeugwand,"Packwand":packwand,"Depotregal":depotregal,"Verbinder":verbinder,"Galerie":galerie,"Glastuer0":lambda:glastuer(0),"Glastuer1":lambda:glastuer(1),"Wegweiser":wegweiser,"Treppe":treppe,
 "Kellertreppe":kellertreppe,"Kellerwand":kellerwand,"Kelleroeffnung":kelleroeffnung,"Kellerabschluss":kellerabschluss,**{n+str(t):(lambda f=f,t=t:f(t)) for n,f in(("Badraum",badraum),("Badwasch",badwasch),("Badspiegel",badspiegel),("Badlicht",badlicht)) for t in(1,2,3)},"Tuerleiste":tuerleiste,"Spiegelglas":spiegelglas,
 "Buero":buero,"Buerotuer":buerotuer,"Bueroausstattung":bueroausstattung,"Landkartenrahmen":landkartenrahmen,**{"Firma%d"%k:(lambda k=k:firma(k)) for k in range(8)},"Salonlager":salonlager,"Salonsperre":salonsperre,"Salon":salon,"Salonbank":salonbank,"Salonbar":salonbar,"Kaffeestrahl":kaffeestrahl,**{"Kruemel%d"%k:(lambda k=k:kruemel(k)) for k in range(3)},"Robertstation":robertstation,"Ladelicht":ladelicht,"Robert":robert,"Besen":besen,"Saugduese":saugduese,"Baugriff":baugriff,"Leiste":leiste,"Dampf":dampf}
if __name__=="__main__":
    names=sys.argv[1:] or list(jobs)
    if names==["list"]: print(" ".join(jobs)); sys.exit()
    if names[0].startswith("part"): k=int(names[0][4]); names=list(jobs)[k::4]
    for n in names: R.seed(sum(map(ord,n))); jobs[n](); save(n)
