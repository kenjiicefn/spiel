"""What a branch gains when it grows, see SIZES in spielsystem/netz.gd: Theke0-5 is the second
counter, 1.5 x 1.2 m with the place for a teammate behind it, Tisch0-5 the seating of the big
café, 2.1 x 0.75 m. Both stand on y=0 and face +z. Placed by stadt/filialraum.gd.
Run from kiez-cafe: KIEZ_OUT=/tmp/barista python tests/stadt/erweiterung.py [Name ...]
then from projekt: KIEZ_OUT=/tmp/barista KIEZ_DEST=res://stadt/filialen/ godot --headless -s ../tests/laden/einbau_import.gd -- Name ..."""
import sys, os
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
from wohnmoebel import *
import filialraeume as F
CREAM="fff3d8/plain"; WHITE="f7f3ea/enamel"; STEELM="c4cacb/metal"; DARK="23282a/enamel"
T=1.03; Z0=.27
# Counter, two posts and the board with the name over it.
def theke(panel,top,trim,name,tone,rib=.14):
    F.begin(1,1,1); counter(0,Z0,1.4,panel,top,trim,.52,rib)
    for s in(-1,1): tube([(s*.66,T,Z0-.19),(s*.66,1.98,Z0-.19)],.014,trim,12)
    box(0,2.0,Z0-.19,1.42,.24,.035,tone,.01); box(0,2.0,Z0-.171,1.37,.19,.003,tone,.001); text(name,0,2.0,Z0-.169,.13,CREAM,.008)
    for s in(-1,1): box(0,2.0+s*.123,Z0-.19,1.44,.014,.045,trim,.004)
def plate(x,y,z,r,c=WHITE): lathe(x,y,z,[(0,0),(r*.6,0),(r,.012),(r*.97,.015),(r*.6,.006),(0,.006)],c,30)
def card(x,y,z,w,words,tone="23403a"):
    with at(x,y,z,0,-.3): box(0,.04,0,w,.07,.006,tone+"/plain",.002); text(words,0,.04,.0035,.03,CREAM,.002)
def waffeln():
    theke("3f7566/wood","f3e7cf/stone",GOLD,"WAFFELN","d9573f/enamel")
    for x in(-.46,-.14):
        box(x,T+.035,Z0-.06,.27,.07,.25,DARK,.02); box(x,T+.078,Z0-.06,.22,.012,.21,"3a3f42/metal",.003)
        with at(x,T+.085,Z0-.165,0,-1.05): box(0,.02,.11,.25,.045,.23,STEELM,.015); [box(-.085+i*.034,-.006,.11,.006,.01,.19,DARK,.001) for i in range(6)]; [box(0,-.006,.03+i*.034,.2,.01,.006,DARK,.001) for i in range(6)]; tube([(-.05,.03,.225),(-.05,.03,.265),(.05,.03,.265),(.05,.03,.225)],.009,K,8)
        box(x,T+.09,Z0-.06,.19,.022,.18,"e0a552/plain",.005); [box(x-.07+i*.035,T+.103,Z0-.06,.006,.008,.17,"b97a33/plain",.001) for i in range(5)]; [box(x,T+.103,Z0-.13+i*.035,.18,.008,.006,"b97a33/plain",.001) for i in range(5)]
        ball(x+.1,T+.05,Z0+.067,.009,.009,.006,"7fe08a/lamp",10,6)
    lathe(.2,T,Z0-.1,[(0,0),(.06,0),(.11,.09),(.118,.095),(.108,.09),(.055,.012),(0,.012)],"2f6a78/enamel",32); lathe(.2,T+.066,Z0-.1,[(0,0),(.09,0),(0,.004)],"f2d9a0/enamel",26); tube([(.22,T+.06,Z0-.1),(.3,T+.2,Z0-.06),(.31,T+.23,Z0-.05)],.008,STEELM,8)
    plate(.49,T,Z0-.06,.13)
    for i in range(4):
        with at(.49,T+.012+i*.024,Z0-.06,i*.5): box(0,.01,0,.15,.02,.15,"d99b4a/plain",.005); [box(-.05+j*.033,.0205,0,.005,.005,.14,"b97a33/plain",.001) for j in range(4)]; [box(0,.0205,-.05+j*.033,.14,.005,.005,"b97a33/plain",.001) for j in range(4)]
    ball(.49,T+.125,Z0-.06,.045,.032,.045,"fffaf0/enamel",20,10); [ball(.49+.03*m.cos(i*2.1),T+.15,Z0-.06+.03*m.sin(i*2.1),.014,.014,.014,"c8352f/enamel",12,8) for i in range(3)]
    for i,c in enumerate(("c8352f","8a5a2e","f0d48a")): lathe(-.5+i*.13,T,Z0+.16,[(0,0),(.036,0),(.038,.004),(.038,.07),(.033,.08),(0,.08)],c+"/enamel",22); lathe(-.5+i*.13,T+.08,Z0+.16,[(0,0),(.037,0),(.037,.016),(0,.018)],GOLD,22)
    card(.1,T,Z0+.18,.2,"3,50 €")
def broetchen():
    theke("2f6a78/enamel","d8dcd8/metal",STEELM,"BRÖTCHEN","d9702e/enamel",.2)
    for s in(-1,1): tube([(s*.6,T,Z0-.13),(s*.6,T+.3,Z0-.13),(s*.6,T+.24,Z0+.14),(s*.6,T,Z0+.19)],.008,STEELM,8)
    box(0,T+.3,Z0-.11,1.24,.014,.12,STEELM,.003); box(0,T+.155,Z0-.06,1.2,.01,.2,"dfe9ea/enamel",.002)
    R.seed(6)
    for j,(y,z) in enumerate(((T+.004,Z0+.03),(T+.162,Z0-.06))):
        for i in range(7-j):
            x=-.5+i*.165+j*.08
            with at(x,y,z,PI/2+.25):
                k=(i+j)%3; ball(0,.022,0,.098,.024,.04,"c88a45/plain",20,10); box(0,.036,0,.17,.01,.084,"6fa04f/plain",.004); box(0,.046,0,.16,.01,.078,["d9574a","f2e3a8","e8a08a"][k]+"/plain",.003); ball(0,.058,0,.098,.03,.04,"d79a52/plain",20,10)
                [box(-.05+q*.035,.084-.0006*abs(q-1.5)*4,0,.007,.006,.045,"f0d9a8/plain",.002,.5) for q in range(4)]
    for i,w in enumerate(("KÄSE","TOMATE","LACHS")): card(-.42+i*.42,T,Z0+.2,.17,w,"1d3438")
    for i in range(3): box(.62-.0*i,T+.012+i*.014,Z0-.2,.1,.012,.1,"f5efe0/plain",.002,i*.1)
def suppe():
    theke("c99a63/wood","4b4a46/stone","1f2426/enamel","SUPPENBAR","d9702e/enamel")
    for x,c,n in((-.42,"c8503a","TOMATE"),(-.02,"e0a83c","KÜRBIS")):
        lathe(x,T,Z0-.06,[(0,0),(.15,0),(.155,.008),(.155,.04),(.14,.05),(.145,.06),(.15,.2),(.16,.21),(.16,.222),(.14,.222),(.135,.17),(0,.17)],DARK,40); lathe(x,T+.185,Z0-.06,[(0,0),(.139,0),(0,.005)],c+"/enamel",32); lathe(x,T+.055,Z0-.06,[(.1455,0),(.149,.003),(.149,.012),(.1455,.015)],GOLD,40)
        [ball(x+.07*m.cos(q*1.7),T+.191,Z0-.06+.07*m.sin(q*1.7),.012,.005,.012,"6fa04f/plain",10,6) for q in range(4)]
        for s in(-1,1): tube([(x+s*.155,T+.17,Z0-.09),(x+s*.195,T+.17,Z0-.09),(x+s*.195,T+.17,Z0-.03),(x+s*.155,T+.17,Z0-.03)],.009,DARK,8)
        tube([(x+.03,T+.16,Z0-.08),(x+.09,T+.36,Z0-.13),(x+.1,T+.4,Z0-.14),(x+.085,T+.42,Z0-.12)],.007,STEELM,8); card(x,T,Z0+.14,.22,n)
    for k in range(2):
        for i in range(5): lathe(.3+k*.17,T+i*.02,Z0-.12,[(0,0),(.035,0),(.04,.006),(.072,.05),(.068,.05),(.036,.01),(0,.01)],["f4f1ea","d9702e"][(i+k)%2]+"/enamel",26)
    lathe(.38,T,Z0+.11,[(0,0),(.11,0),(.15,.06),(.155,.075),(.143,.075),(.105,.012),(0,.012)],"b9854a/cloth",30)
    for i in range(6): ball(.38+.075*m.cos(i*1.05),T+.06,Z0+.11+.06*m.sin(i*1.05),.045,.03,.032,["c9813c","b87338"][i%2]+"/plain",14,8)
    lathe(.6,T,Z0+.02,[(0,0),(.04,0),(.045,.1),(.041,.1),(.038,.01),(0,.01)],"2f5a63/enamel",22); [tube([(.6+.012*m.cos(i*1.3),T+.02,Z0+.02+.012*m.sin(i*1.3)),(.6+.03*m.cos(i*1.3),T+.16,Z0+.02+.03*m.sin(i*1.3))],.004,STEELM,6) for i in range(5)]
def tee():
    theke("efece5/stone","26343a/stone",GOLD,"TEEBAR","26343a/enamel",1.2)
    def pot(x,z,c,s=1.):
        lathe(x,T,z,[(0,0),(.045*s,0),(.05*s,.006),(.078*s,.05*s),(.074*s,.09*s),(.045*s,.118*s),(0,.12*s)],c,34); lathe(x,T+.118*s,z,[(0,0),(.043*s,0),(.03*s,.014*s),(.006*s,.02*s),(.01*s,.034*s),(0,.038*s)],c,24)
        tube([(x+.065*s,T+.05*s,z),(x+.105*s,T+.075*s,z),(x+.125*s,T+.115*s,z)],.012*s,c,10,.008*s); tube([(x-.066*s,T+.09*s,z),(x-.115*s,T+.1*s,z),(x-.12*s,T+.055*s,z),(x-.074*s,T+.035*s,z)],.007*s,c,8)
    for x,z,c,s in((-.5,Z0+.08,"2f6a5a/enamel",1.15),(-.22,Z0+.1,"1f2426/enamel",1.),(.06,Z0+.08,"b5793a/metal",1.1)): pot(x,z,c,s)
    # A kettle on a flame and a wall of tins behind.
    lathe(.42,T,Z0-.02,[(0,0),(.1,0),(.1,.012),(.07,.02),(.07,.05),(.085,.055),(0,.055)],STEELM,30); lathe(.42,T+.055,Z0-.02,[(0,0),(.09,0),(.1,.02),(.085,.13),(.05,.15),(0,.155)],"b5793a/metal",34); tube([(.5,T+.09,Z0-.02),(.55,T+.13,Z0),(.56,T+.2,Z0+.02),(.6,T+.215,Z0+.04)],.009,"b5793a/metal",10,.006); tube([(.37,T+.2,Z0-.02),(.36,T+.28,Z0-.02),(.48,T+.28,Z0-.02),(.47,T+.2,Z0-.02)],.008,K,8)
    box(-.13,T+.02,Z0-.17,.92,.04,.13,WAL,.006)
    for i in range(8): lathe(-.53+i*.115,T+.04,Z0-.17,[(0,0),(.045,0),(.046,.003),(.046,.1),(.04,.108),(0,.108)],["2f6a5a","d9a441","7a2733","26343a"][i%4]+"/enamel",26); lathe(-.53+i*.115,T+.147,Z0-.17,[(0,0),(.041,0),(.041,.022),(0,.025)],GOLD,26); box(-.53+i*.115,T+.095,Z0-.123,.04,.03,.002,CREAM,.0005)
    for i in range(4): cup(.28+i*.095,T,Z0+.18)
    card(-.1,T,Z0+.2,.2,"GYOKURO","7a2733")
def limo():
    theke("4f8a5c/wood","e9d9b4/wood",F.BRASS,"LIMONADE","f0b93c/enamel",.16)
    for x,c,f in((-.45,"f2d24a","e9b62c"),(-.12,"e8788a","c8352f"),(.21,"a8cf6a","5f9a3c")):
        box(x,T+.04,Z0-.06,.2,.08,.2,OAK,.01); lathe(x,T+.08,Z0-.06,[(0,0),(.085,0),(.092,.01),(.095,.22),(.08,.25),(.08,.265),(0,.265)],c+"/enamel",34); lathe(x,T+.1,Z0-.06,[(.0942,0),(.097,.004),(.097,.018),(.0944,.022)],STEELM,34); lathe(x,T+.345,Z0-.06,[(0,0),(.086,0),(.088,.006),(.084,.02),(.02,.026),(.014,.05),(0,.055)],STEELM,30)
        for q in range(5):
            a=PI/2+(q-2)*.5; y=T+.15+.05*(q%3)
            with at(x+.094*m.cos(a),y,Z0-.06+.094*m.sin(a),PI/2-a): lathe_f(0,0,0,.03,.004,f+"/enamel",20); lathe_f(0,0,.004,.024,.0015,CREAM,18); [box(0,0,.0058,.044,.0025,.0012,f+"/plain",0,0,0,w*PI/3) for w in range(3)]
        lathe_f(x,T+.115,Z0+.035,.012,.03,STEELM,14); tube([(x,T+.115,Z0+.06),(x,T+.095,Z0+.064)],.007,STEELM,8); box(x,T+.137,Z0+.055,.008,.03,.01,"c8352f/enamel",.003)
    for i in range(3):
        lathe(-.42+i*.16,T,Z0+.17,[(0,0),(.027,0),(.034,.1),(.031,.1),(.025,.008),(0,.008)],["f2d24a","e8788a","a8cf6a"][i]+"/enamel",22); tube([(-.42+i*.16,T+.06,Z0+.17),(-.4+i*.16,T+.17,Z0+.18)],.004,["c8352f","2f6a78","c8352f"][i]+"/plain",6)
    lathe(.52,T,Z0,[(0,0),(.09,0),(.13,.07),(.135,.08),(.125,.08),(.085,.012),(0,.012)],"f4efe2/enamel",32)
    for i in range(9): r=.065 if i<6 else .03; ball(.52+r*m.cos(i*1.05),T+(.075 if i<6 else .115),Z0+r*m.sin(i*1.05),.038,.032,.032,["f0c93c","f0c93c","e88a2c","8ab84a"][i%4]+"/enamel",16,10)
    tube([(.58,T+.12,Z0),(.63,T+.2,Z0+.02)],.004,"5f9a3c/plain",6); [ball(.6+.02*q,T+.19+.02*(q%2),Z0+.02*(q-1),.022,.005,.013,"5f9a3c/plain",10,6) for q in range(3)]
def torten():
    theke("4a2c1c/wood","c9b08a/stone",GOLD,"TORTEN","7a2733/enamel",.28)
    def torte(x,z,y0,r,h,c,cream,top,cut=True):
        lathe(x,T,z,[(0,0),(.07,0),(.07,.008),(.02,.03),(.018,y0-.02),(.05,y0-.008),(r+.03,y0-.004),(r+.035,y0+.006),(0,y0+.006)],GOLD if y0>.1 else WHITE,36)
        n=40; a0=.95; a1=2.0 if cut else .9501; y=T+y0+.006
        pts=[(0,0)]+[(r*m.cos(a1+(m.tau-a1+a0)*i/n),r*m.sin(a1+(m.tau-a1+a0)*i/n)) for i in range(n+1)]
        for k in range(5):
            d=h/5; 
            with at(x,y+k*d,z,0,PI/2): prism([(p[0],-p[1]) for p in pts],-d+.0005,0,(c if k%2==0 else cream)+"/plain")
        with at(x,y+h,z,0,PI/2): prism([(p[0]*1.01,-p[1]*1.01) for p in pts],-.01,0,top+"/enamel")
        for i in range(10):
            a=a1+.25+(m.tau-a1+a0-.5)*i/9; lathe(x+r*.8*m.cos(a),y+h+.008,z+r*.8*m.sin(a),[(0,0),(.018,0),(.012,.014),(0,.026)],cream+"/enamel",12)
            if i%2==0: ball(x+r*.8*m.cos(a),y+h+.036,z+r*.8*m.sin(a),.009,.009,.009,"b3343a/enamel",12,8)
    torte(-.45,Z0,.07,.13,.09,"3a1d10","f4ead6","4a2414"); torte(-.06,Z0-.05,.2,.125,.1,"e0b060","fff6e6","fff6e6"); torte(.34,Z0,.07,.13,.085,"c8856a","f2c4c8","d98fa0")
    for i in range(5): plate(.58,T+i*.008,Z0-.13,.07)
    with at(.6,T+.012,Z0+.12,.5): box(0,0,0,.13,.003,.045,STEELM,.001); tube([(-.06,.004,0),(-.17,.012,0)],.009,WAL,8)
    for x,w in((-.45,"SCHOKO"),(-.06,"SAHNE"),(.34,"KIRSCHE")): card(x,T,Z0+.2,.17,w,"7a2733")
def tisch_(k):
    """One more table for two in the manner of the shop."""
    F.begin(1,1,1)
    top=["f3e7cf/stone","2f6a78/enamel","c99a63/wood","efece5/stone","e9d9b4/wood","6b432b/wood"][k]; leg=[F.IRON,F.IRON,F.IRON,GOLD,"4f8a5c/enamel",F.IRON][k]; seats=[("d9573f","3f7566"),None,("d9702e","2f5a63"),("3a5a60","3a5a60"),("4f8a5c","f0b93c"),("7a2f34","7a2f34")][k]
    if k==1:
        # Long rail to lean on, for guests between two trains.
        for x in(-.72,.72): turn(x,0,0,[(0,0),(200,0),(206,14),(50,36),(30,80),(30,1030),(90,1060),(0,1060)],leg,28)
        box(0,1.08,0,2.0,.045,.36,top,.02); box(0,.32,0,1.44,.03,.03,STEELM,.008)
        for x in(-.55,0,.55): cup(x,1.103,.04,"f1eee2/plain",1.,False)
        pastry(-.3,1.105,.0,0); pastry(.3,1.105,-.03,2); box(.82,1.15,0,.1,.1,.06,"2f6a78/enamel",.006); box(.82,1.17,0,.075,.07,.04,"fffaf0/plain",.002)
        return
    turn(0,0,0,[(0,0),(210,0),(216,12),(60,34),(32,70),(32,690),(110,715),(0,715)],leg,30); turn(0,.715,0,[(0,0),(335,0),(345,10),(345,30),(335,40),(0,40)],top,44)
    for s in(-1,1):
        with at(s*.72,0,0,PI/2): stuhl(0,s,seats[int(s>0)]) 
    cup(-.17,.756,.1); cup(.17,.756,-.08); pastry(.02,.756,.17,[0,0,4,2,3,1][k])
    if k in(3,5):
        turn(0,.756,-.05,[(0,0),(45,0),(48,6),(12,12),(12,60),(20,66),(0,66)],GOLD,20); rod((0,.82,-.05),(0,.95,-.05),.02,"fff5de/plain"); ball(0,.972,-.05,.01,.022,.01,"ffb04a/lamp",10,6)
    else:
        turn(0,.756,-.05,[(0,0),(28,0),(36,50),(24,95),(28,110),(0,104)],["2f6a78","","d9702e","","c8352f","" ][k]+"/enamel",24)
        for i in range(5): a=i*1.26; x=.05*m.cos(a); z=-.05+.05*m.sin(a); tube([(0,.85,-.05),(x*.6,.95,-.05+(z+.05)*.6),(x,1.0+.02*(i%2),z)],.003,"5f8a4a/plain",5); ball(x,1.01+.02*(i%2),z,.02,.014,.02,["f0c93c","fff6ea","d9574a"][i%3]+"/enamel",12,7)
jobs={"Theke%d"%i:f for i,f in enumerate((waffeln,broetchen,suppe,tee,limo,torten))}
jobs.update({"Tisch%d"%i:(lambda i=i: tisch_(i)) for i in range(6)})
if __name__=="__main__":
    for n in sys.argv[1:] or list(jobs): jobs[n](); save(n)
