"""One piece for every extra of the chosen direction, see UPGRADES in
spielsystem/konzept.gd, shown on a board in the shop window by laden/schaufenster.gd.
Richtung<direction><extra>, standing on y=0, .54 wide and .24 deep, good from both sides.
Run from kiez-cafe: KIEZ_OUT=/tmp/barista python tests/laden/schaufenster.py [Name ...]
then from projekt: godot --headless -s ../tests/laden/einbau_import.gd -- Name ..."""
import sys, os
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,os.path.join(HERE,"..","stadt"))
from wohnmoebel import *
import bausatz as Z   # save() starts new lists there
GOLDM="d9a441/metal"; BRASSM="b98a3e/metal"; PAPER="f4ecd8/plain"; INKC="23403a/plain"; GREEN="1f6a50/enamel"; KRAFT="c49a68/cloth"; GLASS="cfe3e6/enamel"; BREW="3a1d10/enamel"; STEELM="c4cacb/metal"; K_="23282a/enamel"
def both(word,y,z,size,c,x=0,deep=.003):
    """Words on both faces of a plate that is 2*z thick."""
    with at(x,y,0): text(word,0,0,z,size,c,deep)
    with at(x,y,0,PI): text(word,0,0,z,size,c,deep)
def bord():
    box(0,-.02,0,1.94,.04,.27,OAK,.008); box(0,-.022,.137,1.94,.03,.006,BRASSM,.002); box(0,-.046,0,1.8,.012,.05,"ffe2b0/lamp",.003)
    for s in(-1,1):
        box(s*.985,-.06,.02,.03,.2,.05,K_,.006); tube([(s*.96,-.15,0),(s*.9,-.1,0),(s*.84,-.045,0)],.009,BRASSM,8)
    for x in(-.32,.32): box(x,.004,0,.006,.008,.25,BRASSM,.002)
# ---- Coffee to go
def cup(x,y,z,s=1.,lid=True,c="f5efe0/plain",band=KRAFT):
    lathe(x,y,z,[(0,0),(.026*s,0),(.027*s,.002),(.037*s,.096*s),(.0385*s,.099*s),(.0365*s,.1*s),(0,.097*s)],c,22)
    lathe(x,y+.034*s,z,[(.0302*s,0),(.0315*s,.001),(.0358*s,.04*s),(.0344*s,.041*s)],band,22)
    if lid: lathe(x,y+.097*s,z,[(.039*s,0),(.0405*s,.003*s),(.0385*s,.009*s),(.034*s,.011*s),(.033*s,.018*s),(.0,.018*s)],K_,22)
def becher():
    box(0,.012,0,.44,.024,.2,WAL,.005)
    for i in range(5): cup(-.168+i*.084,.024,.0)
    for i in range(4): cup(-.126+i*.084,.14,0,band=GREEN)
    for i in range(3): cup(-.084+i*.084,.256,0)
    cup(0,.372,0,band=GREEN)
def tueten():
    box(0,.01,0,.5,.02,.22,WAL,.005)
    for x,h,c,n in((-.17,.24,KRAFT,"MIA"),(-.005,.2,"e9dcc2/cloth","BEN"),(.15,.265,KRAFT,"ALI")):
        box(x,.02+h/2,0,.125,h,.085,c,.006); box(x,.02+h+.008,0,.127,.03,.02,c,.004); box(x,.02+h*.45,0,.08,.05,.088,PAPER,.001)
        with at(x,.02+h*.45,0): both(n,0,.0445,.026,INKC)
        for s in(-1,1): tube([(x-.03,.02+h+.02,s*.012),(x-.022,.055+h+.02,s*.014),(x+.022,.055+h+.02,s*.014),(x+.03,.02+h+.02,s*.012)],.0032,"8b6238/cloth",6)
    with at(.235,.02,0): cup(0,0,.03,.9)
def fenster():
    # Little serving hatch with an awning, a bell and the word above it.
    box(0,.012,0,.5,.024,.22,WAL,.005)
    for s in(-1,1): box(s*.19,.17,0,.03,.3,.06,GREEN,.005)
    box(0,.33,0,.44,.07,.06,GREEN,.006); both("ABHOLUNG",.33,.0305,.046,"fff1d2/plain"); box(0,.075,0,.4,.022,.16,OAK,.005); box(0,.05,0,.36,.04,.04,GREEN,.004)
    for side in(0,PI):
        with at(0,0,0,side):
            for i in range(8):
                with at(-.1925+i*.055,.288,.066,0,.62): box(0,0,0,.055,.006,.09,"f7f0e0/cloth" if i%2 else "c8553d/cloth",.002)
    lathe(-.09,.087,0,[(0,0),(.034,0),(.034,.006),(.0,.006)],K_,26); lathe(-.09,.094,0,[(.032,0),(.033,.004),(.028,.02),(.016,.031),(.005,.034),(.005,.042),(0,.044)],GOLDM,28); cup(.08,.086,.0,.95)
# ---- Speciality coffee
def karaffe():
    box(0,.012,0,.48,.024,.2,WAL,.005)
    # Hourglass carafe with its wooden collar, half a litre already through.
    lathe(-.13,.024,0,[(0,0),(.072,0),(.082,.01),(.08,.05),(.05,.12),(.027,.155),(.027,.17),(.07,.26),(.066,.26),(.022,.172),(0,.17)],GLASS,36)
    lathe(-.13,.03,0,[(0,0),(.075,0),(.0835,.006),(.0812,.05),(.0655,.085),(0,.085)],BREW,36); lathe(-.13,.178,0,[(.0285,0),(.037,.004),(.044,.02),(.037,.036),(.041,.04)][:3]+[(.0455,.03),(.036,.03)],OAK,28); lathe(-.13,.2,0,[(.02,0),(.078,.088),(.0745,.088),(0,.03)],"fff8ea/plain",30)
    tube([(-.13,.205,.043),(-.115,.19,.056),(-.11,.165,.054)],.0028,"8b6238/cloth",6); ball(-.11,.16,.054,.007,.007,.007,OAK,8,6)
    # Swan neck kettle in copper.
    C="b8733f/metal"; lathe(.1,.024,0,[(0,0),(.066,0),(.07,.008),(.056,.1),(.05,.108),(0,.11)],C,32); lathe(.1,.132,0,[(.046,0),(.042,.008),(.008,.014),(.008,.026),(0,.03)],C,24)
    tube([(.045,.045,0),(.005,.055,0),(.004,.12,0),(-.02,.155,0),(-.045,.15,0)],.0065,C,10,.0045); tube([(.145,.125,0),(.195,.135,0),(.2,.07,0),(.165,.05,0)],.0075,WAL,10)
    lathe(.2,.024,.055,[(0,0),(.028,0),(.032,.012),(.034,.04),(.031,.04),(0,.034)],"f5efe0/enamel",22)
def verkostung():
    box(0,.012,0,.52,.024,.23,WAL,.005)
    for i in range(5):
        x=-.19+i*.095; z=.045 if i%2 else -.045; c=["5d2f18","6f3a1d","3f2011","84502a","4c2815"][i]
        lathe(x,.024,z,[(0,0),(.022,0),(.024,.004),(.041,.05),(.043,.054),(.04,.054),(.034,.044),(0,.044)],"f7f3ea/enamel",26); lathe(x,.066,z,[(.0385,0),(0,.002)],c+"/enamel",24)
        R.seed(i); [ball(x+R.uniform(-.02,.02),.068,z+R.uniform(-.02,.02),.005,.0025,.005,"c79a63/plain",7,5) for _ in range(6)]
    for i in(1,3):
        x=-.19+i*.095; ball(x,.03,-.058,.02,.006,.024,STEELM,14,8); tube([(x,.032,-.04),(x+.01,.034,-.015),(x+.012,.03,.0)],.0035,STEELM,8)
    box(0,.2,-.0,.3,.14,.012,"6e4630/wood",.004); box(0,.2,0,.276,.118,.0145,"23403a/plain",.001); both("VERKOSTUNG",.215,.0074,.034,"fff1d2/plain"); both("FREITAG",.18,.0074,.022,"d9a441/plain")
    for s in(-1,1): tube([(s*.11,.024,0),(s*.11,.135,0)],.006,BRASSM,10); lathe(s*.11,.024,0,[(0,0),(.022,0),(.022,.005),(0,.007)],BRASSM,18)
def labor():
    box(0,.012,0,.5,.024,.2,WAL,.005)
    # Siphon: two globes on a stand above a burner.
    lathe(-.14,.024,0,[(0,0),(.055,0),(.055,.008),(0,.01)],K_,28); tube([(-.19,.03,0),(-.19,.33,0)],.006,BRASSM,10); tube([(-.19,.175,0),(-.155,.175,0)],.006,BRASSM,8); ball(-.19,.335,0,.011,.011,.011,BRASSM,12,8)
    lathe(-.14,.08,0,[(0,0),(.022,.006),(.043,.03),(.047,.05),(.036,.078),(.018,.094),(.018,.1),(0,.1)],GLASS,30); lathe(-.14,.083,0,[(0,0),(.022,.005),(.0445,.029),(.0478,.046),(0,.046)],BREW,30); lathe(-.14,.178,0,[(0,0),(.02,0),(.02,.016),(0,.016)],K_,20)
    lathe(-.14,.194,0,[(0,0),(.014,0),(.04,.03),(.043,.1),(.046,.104),(.042,.104),(.036,.035),(0,.03)],GLASS,30); lathe(-.14,.196,0,[(0,0),(.014,0),(.0412,.03),(.0425,.062),(0,.062)],"5d2f18/enamel",30)
    lathe(-.14,.034,0,[(0,0),(.018,0),(.02,.014),(.006,.02),(.005,.028),(0,.028)],STEELM,18); ball(-.14,.068,0,.006,.011,.006,"ffb347/lamp",10,8)
    # Three flasks with samples and a refractometer.
    for i,(x,c) in enumerate(((.0,"84502a"),(.085,"5d2f18"),(.17,"b0783f"))):
        z=-.03+.03*(i%2); h=.13+.02*(i%2)
        lathe(x,.024,z,[(0,0),(.038,0),(.04,.005),(.013,h*.68),(.013,h),(.016,h+.004),(.011,h+.004),(0,h*.9)],GLASS,26); lathe(x,.027,z,[(0,0),(.0375,0),(.0405,.003),(.0295,h*.3),(0,h*.3)],c+"/enamel",26); box(x,.024+h*.42,z+.026,.02,.016,.004,PAPER,.001,0,-.3)
    with at(.1,.036,.066,.35): box(0,.0,0,.09,.024,.045,"e9eef0/enamel",.008); box(-.012,.013,0,.04,.002,.022,"9fe0b8/lamp",.0005); lathe(.03,.011,0,[(0,0),(.011,0),(.011,.003),(0,.0035)],K_,18)
# ---- Bakery
def laib(x,y,z,l,h,c,turn=0,cuts=3):
    with at(x,y+h*.5,z,turn):
        ball(0,0,0,l/2,h*.62,h*.68,c+"/plain",22,12)
        for i in range(cuts):
            q=(i-(cuts-1)/2)*l*.2; k=m.sqrt(max(.05,1-(q/(l/2))**2)); tube([(q-.012,h*.62*k*.93,-h*.3),(q,h*.62*k+.002,0),(q+.012,h*.62*k*.93,h*.3)],.005,"f0d9a8/plain",6)
def kiste():
    for s in(-1,1): box(s*.235,.085,0,.016,.17,.22,OAK,.004)
    for z in(-.1,.1):
        for y in(.03,.085,.14): box(0,y,z,.47,.04,.012,OAK,.003)
    box(0,.008,0,.46,.014,.2,OAK,.002); box(0,.1,0,.44,.02,.18,"efe4cc/cloth",.008)
    laib(-.14,.11,-.01,.17,.075,"9a5626",.2); laib(.02,.115,.02,.18,.08,"b8743a",-.15); laib(.15,.105,-.02,.15,.07,"7c421e",.3,2); laib(-.06,.17,-.02,.17,.07,"a8622e",.1); laib(.1,.175,.01,.16,.07,"c4843f",-.2)
    for i in range(3):
        a=-.24+i*.14; tube([(-.2+i*.022,.1,.06-.03*i),(-.2+i*.022+.22*m.sin(a),.1+.3*m.cos(a),.02-.02*i)],.021,["c4843f","b06a30","d0954e"][i]+"/plain",14,.015)
    both("KIEZBROT",.085,.1068,.034,"5a3a22/plain")
def frueh():
    box(0,.01,0,.5,.02,.2,WAL,.005)
    with at(-.13,.125,0):
        lathe_f(0,0,-.03,.088,.06,"c8553d/enamel",40)
        for side in(0,PI):
            with at(0,0,0,side):
                lathe_f(0,0,.0305,.076,.003,"fff8ea/plain",36)
                for i in range(12): a=m.tau*i/12; box(.063*m.sin(a),.063*m.cos(a),.0345,.004 if i%3 else .008,.013,.002,INKC,0,0,0,-a)
                # Half past four, when the first tray goes in.
                box(.0155,-.0215,.036,.008,.053,.002,INKC,.001,0,0,m.pi+.63); box(0,-.026,.0375,.005,.06,.002,INKC,.001); lathe_f(0,0,.0385,.007,.004,GOLDM,12)
        for s in(-1,1):
            with at(s*.054,.092,0,0,0,-s*.55): ball(0,0,0,.038,.026,.038,GOLDM,20,10); lathe(0,.022,0,[(.005,0),(.005,.014),(0,.016)],GOLDM,8)
            with at(s*.052,-.084,0,0,0,s*.45): lathe(0,-.022,0,[(.006,0),(.011,.024),(.007,.032)],GOLDM,10)
        tube([(-.034,.126,0),(-.022,.152,0),(.022,.152,0),(.034,.126,0)],.0045,GOLDM,8)
    lathe(.12,.02,0,[(0,0),(.05,0),(.06,.006),(.098,.02),(.1,.024),(.094,.024),(0,.014)],"f7f3ea/enamel",36)
    for x,y,z,t in((.07,.05,.02,.3),(.15,.05,.03,-.5),(.12,.05,-.045,1.4),(.115,.092,.0,.1)):
        with at(x,y,z,t):
            for i in range(7):
                q=(i-3)/3.; r=.023*(1-.62*q*q)+.004; ball(q*.05,.006-.004*abs(q),.026*q*q,.013,r,r,("c9853f" if i%2 else "b56f2e")+"/plain",12,8)
def ofen():
    box(0,.012,0,.46,.024,.22,WAL,.005); St="b9ad9b/stone"; Br="a8553a/plain"
    box(0,.055,0,.34,.062,.2,St,.006); R.seed(3)
    # Dome of bricks, an open mouth on both sides with embers behind it.
    for row in range(7):
        a=row/7*PI/2; r=.142*m.cos(a); y=.088+.15*m.sin(a); n=max(6,int(m.tau*r/.042))
        for i in range(n):
            t=m.tau*(i+.5*(row%2))/n; x,z=r*m.sin(t),r*m.cos(t)*.68
            if abs(x)<.058 and row<3: continue
            with at(x,y+.01,z,t,-a): box(0,0,0,.039,.021,.03,"%s/plain"%["a8553a","b9633f","93472f","b0694a"][R.randrange(4)],.004)
    k=len(Z.verts); lathe(0,0,0,[(0,0),(1,0)]+[(m.cos(PI/2*i/8),m.sin(PI/2*i/8)) for i in range(1,8)]+[(0,1)],"6b2f20/plain",24)
    for i in range(k,len(Z.verts)): q=Z.verts[i]; Z.verts[i]=Vector((q.x*.13,.086+q.y*.147,q.z*.085))
    lathe(0,.235,0,[(0,0),(.022,0),(.022,.07),(.027,.07),(.027,.082),(0,.082)],Br,18)
    for side in(0,PI):
        with at(0,0,0,side):
            for i in range(9): a=PI*i/8; box(.066*m.cos(a),.1+.066*m.sin(a),.092,.018,.024,.03,"d0b48c/stone",.003,0,0,a)
            prism([(.056*m.cos(PI*i/14),.088+.066*m.sin(PI*i/14)) for i in range(15)],.082,.0915,"2a1410/plain"); box(0,.091,.09,.1,.006,.02,St,.001)
            for i in range(7): ball(-.036+i*.012,.098+.003*(i%2),.0925,.009,.007+.005*(i%3),.004,["ff7a2e/lamp","ffb347/lamp"][i%2],8,6)
    tube([(.2,.03,.03),(.175,.24,-.03)],.006,OAK,8); box(.171,.285,-.041,.06,.1,.006,OAK,.002,0,.27)
jobs={"Richtungsbord":bord,"Richtung10":becher,"Richtung11":tueten,"Richtung12":fenster,"Richtung20":karaffe,"Richtung21":verkostung,"Richtung22":labor,"Richtung30":kiste,"Richtung31":frueh,"Richtung32":ofen}
if __name__=="__main__":
    for n in sys.argv[1:] or list(jobs): jobs[n](); save(n)
