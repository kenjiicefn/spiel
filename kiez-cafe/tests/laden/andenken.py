"""Keepsakes of the team: one for every chapter told in spielsystem/anliegen.gd, shown on an
oak shelf in the guest room by laden/andenken.gd. Andenken<person><chapter>. Pieces for the
shelf stand on y=0, pieces for the wall hang around the origin, both look towards +z.
Run from kiez-cafe: KIEZ_OUT=/tmp/barista python tests/laden/andenken.py [Name ...]
then from projekt: godot --headless -s ../tests/laden/einbau_import.gd -- Name ..."""
import sys, os
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,os.path.join(HERE,"..","stadt"))
from wohnmoebel import *
GOLDM="d9a441/metal"; BRASSM="b98a3e/metal"; PAPER="f4ecd8/plain"; INKC="23403a/plain"
def rim(w,h,c="6e4630/wood",t=.022):
    for s in(-1,1): box(s*(w/2-t/2),0,.014,t,h,.028,c,.005); box(0,s*(h/2-t/2),.0141,w-t*1.6,t,.028,c,.005)
    box(0,0,.006,w-.01,h-.01,.012,"ded3bb/plain",.001)
def disc(x,y,z,r,c,d=.004,n=24): lathe_f(x,y,z,r,d,c,n)
def regal():
    box(0,-.018,.105,3.3,.036,.21,OAK,.008); box(0,-.05,.012,3.3,.05,.024,OAK,.005)
    for x in(-1.45,-.5,.5,1.45): box(x,-.1,.012,.03,.17,.024,BRASSM,.006); tube([(x,-.17,.02),(x,-.13,.1),(x,-.04,.18)],.008,BRASSM,8)
# ---- Mika
def rad():             # Cargo bike, the box in front full of beans and milk
    K_="23282a/enamel"; G="2f6b57/enamel"
    for x,r in((-.13,.052),(.15,.04)):
        with at(x,r,.1): ring_z(r-.006,.006,K_); [tube([(0,0,0),((r-.008)*m.cos(a*m.tau/10),(r-.008)*m.sin(a*m.tau/10),0)],.0012,CH,4) for a in range(10)]; lathe_f(0,0,.0,.008,.014,CH,10)
    f=.007; P=[(-.13,.052),(-.045,.05),(-.085,.155),(.0,.14),(.15,.04),(.145,.11)]
    for a,c in((0,1),(1,2),(0,2),(2,3),(1,3),(1,5),(4,5)): tube([(P[a][0],P[a][1],.1),(P[c][0],P[c][1],.1)],f if (a,c)!=(0,2) else .005,G,8)
    tube([(.0,.14,.1),(.0,.19,.1)],.005,CH,8); tube([(-.008,.192,.06),(.0,.19,.1),(-.008,.192,.14)],.005,K_,8); tube([(-.085,.155,.1),(-.09,.182,.1)],.005,CH,8); box(-.095,.188,.1,.05,.012,.03,"6e4630/cloth",.006)
    box(.075,.1,.1,.115,.075,.1,OAK,.006); [box(.075,.082+i*.024,.1508,.115,.003,.002,"8b6238/wood",0) for i in range(3)]; [ball(.045+i*.03,.143,.085+.03*(i%2),.018,.014,.018,"b98a5d/cloth",10,6) for i in range(3)]; lathe(.11,.135,.125,[(.011,0),(.011,.035),(.006,.045),(0,.046)],WH,12)
    lathe_f(-.045,.05,.108,.014,.004,CH,14); tube([(-.045,.05,.112),(-.03,.03,.112)],.003,K_,6); box(-.026,.028,.118,.02,.005,.014,K_,.002); tube([(-.1,.03,.1),(-.09,.003,.13)],.004,K_,6)
def ring_z(r,t,c,n=28):
    tube([(r*m.cos(m.tau*i/n),r*m.sin(m.tau*i/n),0) for i in range(n+1)],t,c,8)
def karte():           # Postcard from mum with the cake on it, tied to a frame by a ribbon
    rim(.36,.28); box(0,.0,.016,.3,.22,.006,"cfe3e6/plain",.001); box(0,-.07,.02,.3,.08,.003,"86a867/plain",0)
    for x,h in((-.1,.05),(-.06,.07),(-.02,.045)): box(x,-.03+h/2,.022,.036,h,.004,"f4ecd8/plain",0); prism([(x-.022,-.03+h),(x+.022,-.03+h),(x,-.005+h)],.02,.026,"a5482f/plain")
    with at(.075,-.055,.02): lathe_h(.055,.03); 
    disc(.11,.07,.021,.022,"f0c84a/plain")
def lathe_h(r,h):      # A round cake cut open, seen from the front as relief
    prism([(-r,0),(r,0),(r,h),(-r,h)],0,.012,"e2b56f/plain"); prism([(-r,h*.45),(r,h*.45),(r,h*.62),(-r,h*.62)],.0,.0135,"b3394a/plain"); prism([(-r-.003,h),(r+.003,h),(r-.006,h+.012),(-r+.006,h+.012)],0,.014,"fff6e6/plain"); [ball(-r*.7+i*r*.47,h+.017,.007,.007,.007,.006,"c23b3b/enamel",8,5) for i in range(4)]; prism([(-r-.02,-.006),(r+.02,-.006),(r+.012,.0),(-r-.012,.0)],0,.014,"5f8290/enamel")
def angebot():         # The torn job offer, glued together under glass
    rim(.3,.38,"2b2f33/enamel"); R.seed(4)
    with at(-.006,.012,.015,0,0,.02): prism([(-.11,-.02),(-.03,.0),(.03,-.018),(.11,.006),(.11,.14),(-.11,.14)],0,.003,PAPER); [box(-.02,.115-i*.022,.0035,.15-.03*(i%3),.006,.001,INKC,0) for i in range(5)]
    with at(.006,-.018,.0155,0,0,-.05): prism([(-.11,-.15),(.11,-.15),(.11,-.008),(.03,-.03),(-.03,-.012),(-.11,-.032)],0,.003,PAPER); [box(-.01,-.055-i*.022,.0035,.16-.04*(i%2),.006,.001,INKC,0) for i in range(3)]
    for x,a in((-.07,.3),(.02,-.2),(.085,.15)): box(x,.0,.0205,.03,.06,.0015,"e8d9a0/plain",0,0,0,a)
    heart(.055,-.125,.02,.034,"c23b3b/enamel")
def heart(x,y,z,s,c):
    p=[(16*m.sin(t)**3/17*s,(13*m.cos(t)-5*m.cos(2*t)-2*m.cos(3*t)-m.cos(4*t))/17*s) for t in [m.tau*i/28 for i in range(28)]]
    with at(x,y,z): prism(p[::-1],0,.006,c)
def sack():            # Small jute sack of Doña Elena with a young coffee plant
    J="c2a06b/cloth"; lathe(-.03,0,.105,[(0,0),(.07,0),(.082,.02),(.085,.07),(.078,.12),(.06,.15),(.064,.165),(.07,.172),(.055,.172),(.05,.15),(0,.15)],J,22)
    R.seed(7); [ball(-.03+R.uniform(-.042,.042),.153+R.uniform(0,.006),.105+R.uniform(-.042,.042),.009,.006,.012,"4a2c1c/enamel",8,5) for _ in range(34)]
    tube([(-.03+.078*m.sin(a),.118,.105+.078*m.cos(a)) for a in [m.tau*i/20 for i in range(21)]],.004,"a5482f/cloth",6)
    for i,(w,c) in enumerate(((.075,"2f6b57"),(.055,"2f6b57"))): box(-.03,.085-i*.022,.1875-.0005*i,w,.01,.004,c+"/cloth",0)
    lathe(.1,0,.1,[(0,0),(.035,0),(.045,.06),(.05,.06),(.05,.07),(.04,.07),(0,.062)],"b0583a/plain",18); tube([(.1,.06,.1),(.104,.13,.1),(.1,.19,.1)],.004,"5b4630/wood",6)
    for i in range(9):
        a=i*2.4; h=.1+i*.012; l=.062-.003*i
        with at(.101,h,.1,a,-.35): leaf(l,"3f7d4b" if i%3 else "5a9a5a")
    for i in range(4): a=i*1.7; ball(.101+.016*m.sin(a),.11+i*.018,.1+.016*m.cos(a),.007,.007,.007,"c23b3b/enamel",8,5)
def leaf(l,c):         # Two layers, so that both sides face outwards
    n=8; prof=[((m.sin(PI*i/n)**.8 if 0<i<n else .03)*l*.26,l*i/n) for i in range(n+1)]
    for lift,flip in((.0008,0),(-.0008,1)):
        vs=[(s*x,.012*m.sin(PI*z/l)-.05*z+lift,z) for x,z in prof for s in(-1,0,1)]; fs=[(i*3+k,i*3+3+k,i*3+4+k,i*3+1+k) for i in range(n) for k in(0,1)]
        add(vs,[f[::-1] if flip else f for f in fs],c+"/plain")
# ---- Noa
def schwan():          # Cup with the swan, tilted on a little stand so that everybody sees it
    box(0,.012,.1,.16,.024,.13,WAL,.006); box(0,.045,.06,.1,.06,.016,WAL,.005,0,-.35)
    with at(0,.085,.105,0,.95):
        lathe(0,-.045,0,[(0,0),(.035,0),(.04,.01),(.07,.05),(.078,.075),(.074,.075),(.066,.055),(0,.055)],"f7f3ea/enamel",32); lathe(0,.012,0,[(.0725,0),(0,.0)],"a9683a/enamel",32); tube([(.07,.018,0),(.1,.012,0),(.1,-.016,0),(.062,-.02,0)],.007,"f7f3ea/enamel",8)
        M="fff6e4/enamel"; Y=.0135
        for i in range(5): k=1-i*.17; tube([(-.006+(.046*k)*m.cos(t),Y,.018+.006*i+(.03*k)*m.sin(t)) for t in [PI*(.06+.88*q/10) for q in range(11)]],.0048,M,6)
        tube([(.04,Y,.03),(.047,Y,.006),(.03,Y,-.012),(.012,Y,-.024),(.01,Y,-.04),(.022,Y,-.049),(.034,Y,-.045)],.0055,M,8); ball(.033,Y,-.044,.0085,.004,.007,M,12,6); tube([(.039,Y,-.043),(.05,Y,-.038)],.003,"d9773f/enamel",6); ball(.035,Y+.004,-.046,.0016,.001,.0016,"1c1f21/enamel",6,4)
def wecker():          # Alarm clock with two bells, its hands on noon
    with at(0,.085,.1):
        lathe_f(0,0,-.022,.07,.05,"c8553d/enamel",36); lathe_f(0,0,.0285,.06,.003,"fff8ea/plain",36); tube([(.0655*m.cos(m.tau*i/32),.0655*m.sin(m.tau*i/32),.029) for i in range(33)],.006,CH,8)
        for i in range(12): a=m.tau*i/12; box(.049*m.sin(a),.049*m.cos(a),.0325,.004 if i%3 else .007,.011,.002,INKC,0,0,0,-a)
        box(0,.021,.034,.006,.042,.002,INKC,.001); box(-.0015,.016,.0355,.008,.032,.002,INKC,.001); lathe_f(0,0,.036,.006,.004,GOLDM,12); box(.012,-.014,.0335,.003,.034,.001,"c8553d/plain",0,0,0,.7)
        for s in(-1,1):
            with at(s*.043,.073,.0,0,0,-s*.55): ball(0,0,0,.032,.022,.032,CH,18,10); lathe(0,.018,0,[(.005,0),(.005,.012),(0,.014)],CH,8)
            with at(s*.042,-.068,.0,0,0,s*.45): lathe(0,-.018,0,[(.005,0),(.009,.02),(.006,.026)],CH,10)
        tube([(-.03,.1,.0),(-.02,.122,.0),(.02,.122,.0),(.03,.1,.0)],.004,CH,8); tube([(0,.07,0),(0,.098,0)],.003,CH,6); ball(0,.1,0,.008,.008,.008,CH,10,6)
def pokal():           # Second place, silver cup with a golden bean
    box(0,.02,.1,.11,.04,.11,"2b2320/wood",.006); box(0,.02,.157,.07,.018,.002,GOLDM,.001); S_="d5dadb/metal"
    lathe(0,.04,.1,[(0,0),(.038,0),(.036,.008),(.014,.02),(.009,.05),(.014,.06),(.012,.066),(.05,.1),(.062,.14),(.064,.175),(.067,.178),(.06,.178),(.056,.14),(.0,.1)],S_,36)
    for s in(-1,1): tube([(s*.06,.2,.1),(s*.095,.205,.1),(s*.1,.17,.1),(s*.075,.14,.1),(s*.05,.135,.1)],.005,S_,8)
    with at(0,.175,.1645,0,-.12,.35): ball(0,0,0,.021,.03,.008,GOLDM,18,10); tube([(0,.027,.005),(.005,.01,.009),(-.005,-.01,.009),(0,-.027,.005)],.002,"8a6420/metal",6)
def neun():            # Tin of blend number nine with a hand painted label
    lathe(0,0,.1,[(0,0),(.056,0),(.058,.004),(.058,.136),(.056,.14),(0,.14)],"23403a/enamel",36); lathe(0,.138,.1,[(.0605,0),(.0605,.024),(.056,.03),(0,.03)],GOLDM,36); ball(0,.176,.1,.01,.009,.01,GOLDM,12,8)
    n=14; w=1.15; add([(.0592*m.sin(-w+2*w*i/n),y,.1+.0592*m.cos(-w+2*w*i/n)) for i in range(n+1) for y in(.022,.118)],[(i*2,i*2+2,i*2+3,i*2+1) for i in range(n)],PAPER)
    text("9",0,.076,.1605,.085,"c8553d/plain",.003); text("NOA",0,.035,.1603,.02,INKC,.002); 
    for s in(-1,1): ball(s*.033,.035,.1525,.005,.007,.002,"4a2c1c/plain",8,5)
# ---- Sam
def papagei():         # The parrot of Sam's endless story
    lathe(0,0,.1,[(0,0),(.045,0),(.045,.01),(.01,.018),(.007,.03),(.007,.09),(0,.09)],WAL,20); tube([(-.06,.09,.1),(.06,.09,.1)],.008,WAL,10)
    G="3f8f5a/enamel"; ball(0,.14,.1,.032,.046,.03,G,18,12); ball(0,.197,.106,.027,.027,.027,"c8452f/enamel",18,12); ball(0,.132,.121,.022,.032,.014,"f0c23c/enamel",14,9)
    tube([(0,.196,.131),(0,.19,.145),(0,.178,.144)],.0075,"2b2f33/enamel",8); [ball(s*.019,.203,.122,.008,.009,.005,"fff8ea/enamel",10,7) for s in(-1,1)]; [ball(s*.0205,.203,.1262,.0035,.0045,.002,"1c1f21/enamel",8,5) for s in(-1,1)]
    for s in(-1,1):
        with at(s*.031,.138,.095,0,.1,s*.1): ball(0,0,0,.008,.044,.024,"2f6fa3/enamel",12,9); ball(s*.002,.018,.002,.008,.02,.02,"f0c23c/enamel",10,7)
        for q in(-.006,.006): tube([(s*.014+q,.101,.1),(s*.014+q,.098,.111),(s*.014+q,.088,.111)],.003,"d9a441/plain",6)
    for i,c in enumerate(("c8452f","2f6fa3","c8452f")): box((i-1)*.011,.062,.078,.011,.085,.005,c+"/enamel",.002,0,.28)
def schluessel():      # Key to the new flat on a small wooden house
    box(0,.008,.1,.17,.016,.11,OAK,.005); box(-.03,.055,.095,.08,.08,.07,"e8b48a/plain",.004); prism([(-.078,.094),(.018,.094),(-.03,.14)],.055,.135,"a5482f/plain"); box(-.03,.04,.1305,.02,.046,.003,"2f6b57/plain",.001); [box(-.03+s*.024,.068,.1305,.014,.016,.003,"ffd98a/lamp",.001) for s in(-1,1)]; box(-.008,.125,.08,.014,.04,.014,"8a4632/plain",.002)
    with at(.058,.05,.13,0,-.3,-.25): ring_z(.014,.0045,GOLDM,18); tube([(0,-.014,0),(0,-.064,0)],.0042,GOLDM,8); [box(.009,-.045-i*.012,0,.014,.006,.004,GOLDM,.001) for i in range(2)]
def mikro():           # Microphone of the open stage on a table stand
    lathe(0,0,.1,[(0,0),(.05,0),(.05,.008),(.044,.014),(.008,.02),(.006,.03),(.006,.1),(0,.1)],"23282a/metal",28)
    with at(0,.115,.1,0,.5,0):
        lathe(0,-.045,0,[(0,0),(.011,0),(.013,.01),(.017,.07),(.02,.08),(0,.08)],"23282a/metal",22); lathe(0,.034,0,[(.0235,0),(.0235,.008)],GOLDM,22); ball(0,.062,0,.027,.03,.027,"c4cacb/metal",22,14)
        for i in range(8): a=PI*i/8; tube([(.0278*m.cos(t)*m.cos(a),.062+.0308*m.sin(t),.0278*m.cos(t)*m.sin(a)) for t in [m.tau*k/20 for k in range(21)]],.0009,"6f7678/metal",4)
    tube([(0,.085,.07),(.03,.04,.05),(.06,.006,.07),(.09,.005,.1)],.004,"1c1f21/plain",8)
def vater():           # Photo of Sam and father behind the counter, both with a crown of paper
    rim(.38,.3,GOLDM); box(0,.0,.016,.33,.25,.006,"c9d8c4/plain",.001); box(0,-.09,.021,.33,.07,.006,"8b5a3c/plain",0); box(0,-.052,.023,.33,.01,.008,"efe6d2/plain",0)
    for x,s,c,h,hair in((-.055,1.,"b98a55","d9a47c","1f1a18"),(.06,1.06,"5b6f8f","c98f66","b9b4ab")):
        ball(x,-.045,.022,.042*s,.055*s,.012,c+"/plain",18,10); ball(x,.035*s,.026,.026*s,.03*s,.011,h+"/plain",18,10); ball(x,.052*s,.024,.0285*s,.022*s,.0115,hair+"/plain",16,9); tube([(x-.011,.027*s,.0365),(x,.021*s,.0375),(x+.011,.027*s,.0365)],.0015,"8a3b32/plain",5); [ball(x+e*.0095,.038*s,.0362,.0025,.003,.002,"1c1f21/plain",6,4) for e in(-1,1)]
        prism([(x-.026,.066*s),(x+.026,.066*s),(x+.028,.094*s),(x+.013,.08*s),(x,.098*s),(x-.013,.08*s),(x-.028,.094*s)],.03,.036,"f0c23c/plain")
# ---- Jule
def handschuhe():      # A pair of warm gloves on a hook
    lathe_f(0,.15,0,.02,.01,BRASSM,18); tube([(0,.15,.008),(0,.15,.035),(0,.165,.04)],.006,BRASSM,8)
    for s,t in((-1,.16),(1,-.13)):
        with at(s*.045,.02,.022+.006*s,0,0,t):
            Y="f0b93c/cloth"; box(0,.075,0,.062,.07,.024,"e8e0cc/cloth",.01); [box(0,.05+i*.012,.0,.065,.005,.0265,"c8553d/cloth",.002) for i in range(3)]; box(0,-.0,0,.066,.09,.026,Y,.012)
            for i in range(4): box(-.0245+i*.0163,-.07+.008*abs(i-1.5),0,.0145,.07,.02,Y,.007)
            with at(s*.036,.0,0,0,0,s*.55): box(0,-.01,0,.018,.06,.02,Y,.008)
    tube([(-.04,.11,.03),(-.02,.15,.036),(.0,.16,.04),(.02,.15,.036),(.04,.11,.03)],.003,"6b3f54/cloth",6)
def zettel():          # The note from table three, framed
    rim(.3,.3); box(0,0,.016,.25,.25,.005,"2f6b57/plain",.001)
    with at(.0,.0,.019,0,0,-.05):
        box(0,0,0,.17,.13,.003,"fffaf0/plain",.001); [box(0,-.045+i*.018,.0018,.16,.001,.001,"a9c4d4/plain",0) for i in range(6)]
        text("Hier glänzt es",0,.032,.002,.021,"2b3f63/plain",.001); text("immer. Danke,",0,.008,.002,.021,"2b3f63/plain",.001); text("Jule!",.0,-.02,.002,.026,"2b3f63/plain",.001); heart(.06,-.045,.0015,.011,"c23b3b/plain")
    lathe_f(0,.066,.02,.006,.008,"c8452f/enamel",12)
def zeugnis():         # The final report with a proud two plus
    rim(.28,.36,"23403a/enamel"); box(0,0,.016,.225,.305,.005,PAPER,.001); text("ZEUGNIS",0,.115,.019,.03,INKC,.0015); box(0,.09,.019,.16,.002,.001,GOLDM,0)
    [box(-.02,.062-i*.022,.019,.14-.03*(i%2),.005,.001,"8d9a94/plain",0) for i in range(4)]; text("Mathe",-.045,-.045,.019,.022,INKC,.0015); text("2+",.05,-.045,.019,.05,"c8452f/plain",.002)
    lathe_f(-.055,-.105,.018,.024,.006,"c8553d/enamel",20); [prism([(-.055+q*.012-.008,-.15),(-.055+q*.012+.008,-.15),(-.055+.006,-.11),(-.055-.006,-.11)],.017,.02,"c8553d/cloth") for q in(-1,1)]; tube([(.01,-.11,.02),(.03,-.1,.02),(.045,-.115,.02),(.07,-.102,.02),(.085,-.112,.02)],.0016,"2b3f63/plain",5)
def rotschluessel():   # Jule's own key to the cafe on a red cord
    lathe_f(0,.14,0,.02,.01,BRASSM,18); tube([(0,.14,.008),(0,.14,.032),(0,.155,.037)],.006,BRASSM,8)
    C="c8352f/cloth"; tube([(0,.148,.034),(-.022,.09,.03),(-.02,.03,.028),(0,.0,.028)],.0035,C,8); tube([(0,.148,.034),(.022,.09,.031),(.02,.03,.029),(0,.0,.028)],.0035,C,8); ball(0,-.002,.028,.008,.008,.007,C,10,7)
    with at(0,-.034,.028): ring_z(.024,.007,CH,24); tube([(0,-.024,0),(0,-.11,0)],.0065,CH,10); [box(.014,-.078-i*.018,0,.024,.01,.006,CH,.001) for i in range(2)]; lathe(0,-.036,0,[(.01,0),(.01,.008),(0,.008)],CH,12)
things=dict(AndenkenRegal=regal,Andenken00=rad,Andenken01=karte,Andenken02=angebot,Andenken03=sack,Andenken10=schwan,Andenken11=wecker,Andenken12=pokal,Andenken13=neun,Andenken20=papagei,Andenken21=schluessel,Andenken22=mikro,Andenken23=vater,Andenken30=handschuhe,Andenken31=zettel,Andenken32=zeugnis,Andenken33=rotschluessel)
if __name__=="__main__":
    for n in sys.argv[1:] or list(things): R.seed(sum(map(ord,n))); things[n](); save(n)
