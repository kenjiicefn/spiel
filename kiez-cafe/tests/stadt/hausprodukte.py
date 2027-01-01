"""The product only one branch sells, see SPECIALS in spielsystem/netz.gd, on a turned
stand in front of its counter. Placed by stadt/filialraum.gd, standing on y=0, facing +z.
Run from kiez-cafe: KIEZ_OUT=/tmp/barista python tests/stadt/hausprodukte.py [Name ...]
then from projekt: KIEZ_OUT=/tmp/barista KIEZ_DEST=res://stadt/filialen/ godot --headless -s ../tests/laden/einbau_import.gd -- Name ..."""
import sys, os
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
from wohnmoebel import *
import bausatz as Z   # save() starts new lists there
BRASSM="b98a3e/metal"; GOLDM="d9a441/metal"; PAPER="f4ecd8/plain"; INKC="23403a/plain"; STEELM="c4cacb/metal"; K_="23282a/enamel"; WHITE="f7f3ea/enamel"; T=.72
def stand(words,tone,wood=OAK):
    lathe(0,0,0,[(0,0),(.2,0),(.205,.006),(.205,.03),(.17,.045),(.07,.07),(.05,.1),(.045,.3),(.06,.38),(.06,.4),(.045,.43),(.045,.6),(.09,.66),(.25,.685),(.262,.692),(.262,.714),(.256,T),(0,T)],wood,40); lathe(0,.39,0,[(.0605,0),(.066,.005),(.066,.014),(.0605,.019)],BRASSM,28); lathe(0,.694,0,[(.2622,0),(.265,.002),(.265,.016),(.2622,.018)],tone+"/enamel",40)
    with at(0,.56,.1,0,-.16):
        box(0,0,0,.34,.13,.012,"6e4630/wood",.004); box(0,0,.004,.318,.108,.0095,tone+"/plain",.001)
        for i,w in enumerate(words): text(w,0,(len(words)-1)*.021-i*.042,.0095,.034 if len(w)<14 else .029,"fff6e2/plain",.003)
    for s in(-1,1): tube([(s*.1,.6,.085),(s*.1,.66,.06),(s*.1,.688,.05)],.005,BRASSM,8)
def kakao():
    stand(["KAKAO MIT","STREUSELN"],"a5482f")
    def becher(x,z,s,c):
        lathe(x,T,z,[(0,0),(.05*s,0),(.056*s,.006*s),(.062*s,.12*s),(.064*s,.126*s),(.058*s,.126*s),(.056*s,.11*s),(0,.11*s)],c+"/enamel",32); tube([(x+.06*s,T+.1*s,z),(x+.095*s,T+.095*s,z),(x+.095*s,T+.045*s,z),(x+.058*s,T+.03*s,z)],.008*s,c+"/enamel",10)
        lathe(x,T+.113*s,z,[(0,0),(.0565*s,0),(.0565*s,.003*s),(0,.004*s)],"5a3020/enamel",28)
        for i,(r,h) in enumerate(((.046,.122),(.036,.142),(.024,.16),(.011,.176))): ball(x,T+h*s,z,r*s,.016*s,r*s,"fffaf0/enamel",20,9)
        R.seed(int(s*100))
        for i in range(46):
            a=R.random()*m.tau; k=R.random(); r=(.046-.036*k)*s; y=T+(.124+.052*k)*s; box(x+r*m.cos(a),y+.007*s,z+r*m.sin(a),.011*s,.0035*s,.0035*s,["e2574c","f0b93c","4f9a78","4a82b0","d977a5"][i%5]+"/enamel",.0008,a+1.2,0,.5)
    becher(-.055,.03,1.3,"d9702e"); becher(.125,-.045,.95,"2f6a78")
    lathe(.085,T,.125,[(0,0),(.036,0),(.038,.004),(.038,.075),(.03,.085),(0,.085)],"dff0f0/enamel",26); lathe(.085,T+.082,.125,[(.034,0),(.036,.003),(.036,.018),(0,.02)],BRASSM,24)
    R.seed(9); [box(.085+.0375*m.cos(a),T+R.uniform(.01,.064),.125+.0375*m.sin(a),.004,.011,.004,["e2574c","f0b93c","4f9a78","4a82b0","d977a5"][i%5]+"/enamel",.0008,0,0,R.uniform(-1.4,1.4)) for i,a in enumerate([R.random()*m.tau for _ in range(70)])]
def reise():
    stand(["REISEBECHER"],"2f6a78",WAL)
    def mug(x,z,s,c,band):
        lathe(x,T,z,[(0,0),(.036*s,0),(.038*s,.003),(.046*s,.19*s),(.044*s,.194*s),(0,.194*s)],c+"/enamel",32); lathe(x,T+.07*s,z,[(.0399*s,0),(.0425*s,.002),(.0447*s,.07*s),(.0431*s,.072*s)],band,32)
        lathe(x,T+.19*s,z,[(.0475*s,0),(.0485*s,.004),(.0475*s,.016*s),(.04*s,.026*s),(0,.026*s)],K_,30); box(x,T+.222*s,z+.018*s,.022*s,.014*s,.026*s,STEELM,.003); lathe(x,T,z,[(0,0),(.0375*s,0),(.0382*s,.012*s),(0,.012*s)],STEELM,30)
    mug(-.1,-.02,1.25,"2f6a78","6e4630/wood"); mug(.02,-.08,1.5,"f0ede4","c49a68/cloth"); mug(.13,.01,1.2,"c8553d","2b2320/cloth"); mug(.02,.1,.95,"d9a441","2f6a78/cloth")
    # A paper tag on a string, and a ticket leaning against the cup.
    tube([(.02,T+.27,-.01),(.035,T+.2,.0),(.03,T+.17,.005)],.0018,"8b6238/cloth",5); box(.03,T+.15,.004,.03,.045,.002,PAPER,.0005,0,0,.15)
    with at(-.11,T+.035,.115,.3,-.35): box(0,0,0,.11,.062,.003,"fff3d8/plain",.0005); box(-.03,0,.0017,.03,.04,.001,"2f6a78/plain",0); [box(.022,.016-i*.014,.0017,.05,.005,.001,INKC,0) for i in range(3)]
def kanne():
    stand(["LERNKANNE"],"d9702e")
    x=.05
    lathe(x,T+.036,-.02,[(0,0),(.082,0),(.09,.008),(.094,.05),(.07,.15),(.056,.18),(.06,.2),(.055,.2),(0,.19)],"d9702e/enamel",40); lathe(x,T+.228,-.02,[(.0605,0),(.062,.006),(.045,.02),(.012,.028),(.012,.04),(0,.05)],"d9702e/enamel",32); lathe(x,T+.07,-.02,[(.0945,0),(.0955,.003),(.0925,.022),(.0905,.024)],"f4ecd8/enamel",40)
    tube([(x+.075,T+.1,-.02),(x+.125,T+.14,-.02),(x+.145,T+.2,-.02),(x+.165,T+.215,-.02)],.016,"d9702e/enamel",14,.01); tube([(x-.055,T+.215,-.02),(x-.12,T+.215,-.02),(x-.135,T+.14,-.02),(x-.088,T+.08,-.02)],.011,"6e4630/wood",12)
    for i,(w,d,c,t) in enumerate((( .27,.2,"2f6b57",.1),)): box(x-.02,T+.018,-.02,w,.03,d,c+"/cloth",.004,t); box(x-.02,T+.018,-.02+.0,w-.012,.022,d+.006,"f4ecd8/plain",.001,t)
    for dx,dz in((-.16,.115),): lathe(dx,T,dz,[(0,0),(.032,0),(.034,.004),(.042,.064),(.039,.064),(.034,.05),(0,.05)],WHITE,26); lathe(dx,T+.054,dz,[(0,0),(.0355,0),(0,.001)],"3a1d10/enamel",24); tube([(dx-.04,T+.052,dz),(dx-.062,T+.045,dz),(dx-.058,T+.02,dz),(dx-.036,T+.018,dz)],.0045,WHITE,8)
    with at(.1,T+.006,.15,.5,0,0): tube([(-.075,0,0),(.055,0,0)],.0052,"f0b93c/enamel",6); tube([(.055,0,0),(.073,0,0)],.0052,"e8c9a0/wood",6,.001); tube([(-.083,0,0),(-.075,0,0)],.0054,"d977a5/plain",6)
def konferenz():
    stand(["KONFERENZBOX"],"26343a",WAL); C="c49a68/cloth"; x=-.055
    # Carton with a tap, gable roof and handle.
    box(x,T+.11,-.02,.2,.22,.17,C,.005); prism([(x-.1,T+.218),(x+.1,T+.218),(x+.03,T+.29),(x-.03,T+.29)],-.1,.06,C); box(x,T+.315,-.02,.07,.055,.16,C,.003); box(x,T+.318,-.02,.072,.022,.075,"6e4630/plain",.008)
    box(x,T+.135,.0655,.13,.085,.003,"26343a/plain",.001); text("KIEZ",x,T+.149,.068,.036,"fff3d8/plain",.002); text("für zehn",x,T+.118,.068,.02,"d9a441/plain",.002)
    lathe_f(x,T+.04,.064,.016,.014,K_,18); tube([(x,T+.04,.078),(x,T+.04,.095),(x,T+.018,.1)],.007,K_,10); box(x,T+.055,.088,.03,.006,.012,"c8553d/enamel",.002)
    for i in range(5): lathe(.13,T+i*.022,-.06,[(0,0),(.027,0),(.0365,.083),(.038,.085),(.0365,.087),(0,.08)],"f5efe0/plain",22)
    # Sandwich triangles on a slate.
    box(.12,T+.006,.095,.15,.012,.12,"2b3336/stone",.003)
    for i in range(3):
        with at(.085+i*.036,T+.012,.095,PI/2): prism([(-.045,0),(.045,0),(0,.07)],-.013,-.007,"e9c88f/plain"); prism([(-.047,0),(.047,0),(0,.073)],-.007,-.003,"6fa04f/plain"); prism([(-.045,0),(.045,0),(0,.07)],-.003,.002,"d9574a/plain"); prism([(-.046,0),(.046,0),(0,.0715)],.002,.006,"f5e3a0/plain"); prism([(-.045,0),(.045,0),(0,.07)],.006,.012,"e9c88f/plain")
def korb():
    stand(["PICKNICKKORB"],"4f8a5c"); W="b9854a/cloth"; D="8a5c2e/cloth"
    def oval(y,rx,rz,t,c,n=36): tube([(rx*m.cos(m.tau*i/n),y,rz*m.sin(m.tau*i/n)) for i in range(n+1)],t,c,8)
    k=len(Z.verts); lathe(0,0,0,[(0,0),(.82,0),(.84,.02),(1.,1.),(.94,1.),(.8,.1),(0,.1)],"7a5028/cloth",36)
    for i in range(k,len(Z.verts)): q=Z.verts[i]; Z.verts[i]=Vector((q.x*.155,T+q.y*.13,q.z*.115))
    for j in range(8): f=.85+.15*j/7; oval(T+.008+j*.0165,.157*f,.117*f,.0078,W if j%2 else "a87440/cloth")
    for i in range(28): a=m.tau*i/28; tube([(.136*m.cos(a),T+.002,.101*m.sin(a)),(.163*m.cos(a),T+.13,.123*m.sin(a))],.0045,D,6)
    oval(T+.135,.162,.122,.0105,D); tube([(.158*m.cos(t),T+.13+.2*m.sin(t),0) for t in [PI*i/16 for i in range(17)]],.009,D,10)
    # Red check cloth over the rim, then bread, apples and a bottle.
    for i in range(8):
        for j in range(3):
            a=.35+i*.11; box(.164*m.cos(a),T+.118-j*.024,.126*m.sin(a)+.004,.02,.024,.004,("d9473f" if (i+j)%2 else "fff6ea")+"/cloth",.001,PI/2-a)
    tube([(-.11,T+.1,-.03),(.02,T+.2,-.06),(.12,T+.285,-.07)],.027,"c4843f/plain",14,.017); [tube([(-.05+i*.045-.012,T+.165+i*.037,-.03-i*.006),(-.05+i*.045+.01,T+.17+i*.037,-.026-i*.006)],.004,"f0d9a8/plain",6) for i in range(4)]
    for px,pz,c in((-.04,.045,"c8352f"),(.03,.055,"7fa845"),(-.095,.02,"d9574a")): ball(px,T+.135,pz,.031,.029,.031,c+"/enamel",20,12); tube([(px,T+.16,pz),(px+.004,T+.174,pz)],.0025,"5b4630/wood",6)
    lathe(.095,T+.05,.02,[(0,0),(.026,0),(.028,.01),(.028,.1),(.012,.135),(.012,.165),(.014,.168),(.014,.178),(0,.18)],"d9a441/enamel",24); lathe(.095,T+.12,.02,[(.0283,0),(.0287,.001),(.0287,.026),(.0283,.027)],PAPER,24)
def pralinen():
    stand(["HAUSPRALINEN"],"7a2733",WAL)
    # Open box, lid standing behind it, one layer of sixteen.
    with at(0,T+.06,.045,0,.42):
        box(0,-.014,0,.31,.006,.21,"7a2733/plain",.002)
        for s in(-1,1): box(s*.153,.004,0,.006,.042,.21,"7a2733/plain",.002); box(0,.004,s*.103,.31,.042,.006,"7a2733/plain",.002)
        for s in(-1,1): box(s*.153,.026,0,.008,.004,.212,GOLDM,.001); box(0,.026,s*.103,.312,.004,.008,GOLDM,.001)
        for i in range(5):
            for j in range(3):
                x=-.118+i*.059; z=-.062+j*.062; k=(i*2+j*3)%5; lathe(x,-.01,z,[(0,0),(.018,0),(.026,.02),(.0245,.02),(.017,.003),(0,.003)],"e9dcc2/plain",14); c=["3a1d10","6b3a1e","f0e2c4","2b130b","8a4f2b"][k]
                if k in(0,3): ball(x,.008,z,.019,.016,.019,c+"/enamel",18,10); tube([(x-.012,.0215,z-.006),(x-.003,.0247,z+.006),(x+.005,.0245,z-.006),(x+.013,.021,z+.005)],.0016,"f0e2c4/enamel" if k else "d9a441/metal",6)
                elif k==1: box(x,.006,z,.032,.022,.032,c+"/enamel",.006); ball(x,.019,z,.007,.005,.009,"e8c48a/plain",10,6)
                elif k==2: lathe(x,-.006,z,[(0,0),(.018,0),(.019,.014),(.012,.026),(0,.029)],c+"/enamel",20); ball(x,.024,z,.005,.005,.005,"c8352f/enamel",8,6)
                else: box(x,.005,z,.034,.02,.03,c+"/enamel",.007); [box(x-.008+q*.008,.0158,z,.003,.002,.026,"3a1d10/enamel",.0005) for q in range(3)]
    with at(0,T+.14,-.115,0,-.2): box(0,0,0,.31,.21,.02,"7a2733/plain",.004); box(0,0,.0105,.28,.18,.002,"8f3341/plain",.0005); text("SCHOKOLADEN",0,.03,.013,.03,GOLDM,.002); text("HAUS",0,-.012,.013,.03,GOLDM,.002); box(0,-.05,.012,.1,.003,.002,GOLDM,0)
    for s in(-1,1): box(s*.13,T+.02,.0,.02,.04,.14,"4a2c1c/wood",.004)
jobs={"Hausprodukt%d"%i:f for i,f in enumerate((kakao,reise,kanne,konferenz,korb,pralinen))}
if __name__=="__main__":
    for n in sys.argv[1:] or list(jobs): jobs[n](); save(n)
