"""What a branch sets up for its busy days, see PLANS in spielsystem/netz.gd. Every model
fits on 1.4 x 0.7 m, stands on y=0 and faces +z. Placed by stadt/filialraum.gd.
Run from kiez-cafe: KIEZ_OUT=/tmp/barista python tests/stadt/aktionen.py [Name ...]
then from projekt: KIEZ_OUT=/tmp/barista KIEZ_DEST=res://stadt/filialen/ godot --headless -s ../tests/laden/einbau_import.gd -- Name ..."""
import sys, os
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
from wohnmoebel import *
BRASSM="b98a3e/metal"; STEELM="c4cacb/metal"; PAPER="f4ecd8/plain"; K_="23282a/enamel"; WHITE="f7f3ea/enamel"; CREAM="fff3d8/plain"
def sign(words,x,y,z,w,h,tone,size):
    box(x,y,z,w,h,.016,"6e4630/wood",.005); box(x,y,z+.004,w-.022,h-.022,.0135,tone+"/plain",.001)
    for i,t in enumerate(words): text(t,x,y+(len(words)-1)*size*.62-i*size*1.24,z+.0115,size,CREAM,.003)
def table(w,d,h,wood,cloth=None):
    box(0,h-.015,0,w,.03,d,wood,.006)
    for sx in(-1,1):
        for sz in(-1,1): tube([(sx*(w/2-.06),h-.03,sz*(d/2-.06)),(sx*(w/2-.045),0,sz*(d/2-.045))],.02,wood,10,.013)
    for sz in(-1,1): box(0,h-.06,sz*(d/2-.06),w-.14,.06,.018,wood,.003)
    for sx in(-1,1): box(sx*(w/2-.06),h-.06,0,.018,.06,d-.14,wood,.003)
    if cloth:
        box(0,h+.002,0,w+.02,.006,d+.02,cloth,.002); box(0,h-.13,d/2+.011,w+.022,.26,.005,cloth,.002)
        for s in(-1,1): box(s*(w/2+.011),h-.13,0,.005,.26,d+.02,cloth,.002)
def cup(x,y,z,s,c="f5efe0/plain",n=18): lathe(x,y,z,[(0,0),(.027*s,0),(.0365*s,.083*s),(.038*s,.085*s),(.0365*s,.087*s),(.033*s,.08*s),(.026*s,.01*s),(0,.01*s)],c,n)
def stack(x,y,z,n,s=1.): [cup(x,y+i*.016,z,s,n=12) for i in range(n)]
def jug(x,y,z,c,h=.3):
    lathe(x,y,z,[(0,0),(.062,0),(.066,.006),(.066,h*.72),(.05,h*.86),(.046,h*.9),(0,h*.9)],c,30); lathe(x,y+h*.9,z,[(0,0),(.048,0),(.05,.008),(.044,.03),(.02,.036),(.018,.05),(0,.052)],K_,26)
    tube([(x-.05,y+h*.84,z),(x-.105,y+h*.84,z),(x-.11,y+h*.5,z),(x-.064,y+h*.3,z)],.009,K_,10); tube([(x+.044,y+h*.9,z),(x+.07,y+h*.97,z)],.011,K_,10)
# A puppet theatre with its curtain open and the play on.
def spiel():
    R_="a5382f/cloth"; B="2f6a78/enamel"; G="d9a441/enamel"
    for s in(-1,1): box(s*.63,.8,0,.1,1.6,.3,B,.008); [box(s*.63,.3+i*.44,.152,.062,.34,.006,"25545f/enamel",.003) for i in range(3)]; ball(s*.63,1.655,0,.05,.055,.05,G,20,12)
    box(0,.4,.02,1.16,.8,.24,B,.006); box(0,.81,.06,1.24,.035,.34,OAK,.006)
    for i in range(3): box(-.37+i*.37,.4,.143,.32,.62,.006,"25545f/enamel",.004)
    for x,c in((-.37,"d9a441"),(0,"c8553d"),(.37,"4f9a78")): prism([(x+(.1 if k%2==0 else .044)*m.sin(PI*k/5),.43+(.1 if k%2==0 else .044)*m.cos(PI*k/5)) for k in range(10)],.145,.156,c+"/enamel")
    box(0,1.53,.02,1.18,.18,.26,B,.006)
    for i in range(9): prism([(-.55+i*.1375-.07+.14*k/8.,1.47-.055*m.sin(PI*k/8.)) for k in range(9)]+[(-.55+i*.1375+.07,1.5),(-.55+i*.1375-.07,1.5)],.152,.162,(R_ if i%2 else "e9c86a/cloth"))
    prism([(-.5,1.62),(.5,1.62),(.36,1.76),(.14,1.83),(-.14,1.83),(-.36,1.76)],-.03,.05,B); text("KASPERLE",0,1.69,.052,.1,"fff3d8/enamel",.01)
    box(0,1.17,-.13,1.16,.72,.012,"86b9c9/plain",.002); prism([(-.58,.83),(.58,.83),(.58,.96),(.3,1.04),(0,.95),(-.3,1.06),(-.58,.97)],-.122,-.114,"6fa04f/plain"); ball(.34,1.32,-.118,.07,.07,.008,"f0c94c/plain",22,10)
    for s in(-1,1):
        for i in range(6):
            x=s*(.56-i*.042); tube([(x,1.46,.085+.012*(i%2)),(x+s*.012*i*.5,1.2,.09+.012*(i%2)),(x+s*.03*i*.6,1.02,.085),(x+s*.02*i,.84,.085+.01*(i%2))],.026,R_,10)
        tube([(s*.57,1.03,.13),(s*.45,1.0,.13),(s*.4,1.04,.12)],.012,"d9a441/cloth",8)
    # Kasper, the crocodile.
    x=-.14; lathe(x,.82,.03,[(0,0),(.075,0),(.07,.05),(.035,.2),(0,.21)],"c8352f/cloth",22); ball(x,1.075,.03,.056,.062,.056,"efc09a/plain",22,14); ball(x,1.07,.09,.016,.014,.02,"e08a70/plain",12,8); [ball(x+s*.02,1.09,.08,.007,.008,.005,K_,10,6) for s in(-1,1)]
    tube([(x-.022,1.045,.078),(x,1.036,.085),(x+.022,1.045,.078)],.004,"a5382f/plain",6); lathe(x,1.1,.025,[(.06,0),(.058,.02),(.03,.09),(0,.13)],"2f6b57/cloth",22); tube([(x,1.22,.025),(x+.045,1.2,.03),(x+.06,1.15,.04)],.012,"2f6b57/cloth",8,.006); ball(x+.062,1.14,.042,.015,.015,.015,G,12,8); [tube([(x+s*.04,.98,.03),(x+s*.1,1.0,.07),(x+s*.125,1.04,.09)],.018,"c8352f/cloth",10,.013) for s in(-1,1)]; [ball(x+s*.13,1.055,.095,.017,.017,.017,"efc09a/plain",12,8) for s in(-1,1)]
    x=.17; C="4f8a3c/cloth"; tube([(x+.03,.82,.02),(x+.03,.95,.02),(x,1.03,.03)],.05,C,16,.045)
    with at(x-.02,1.05,.03,-PI/2+.5): box(0,.022,.075,.075,.03,.2,C,.012); box(0,-.022,.07,.07,.022,.18,C,.01,0,.16); [ball(s*.022,.05,.0,.017,.019,.017,WHITE,12,8) for s in(-1,1)]; [ball(s*.022,.054,.013,.008,.009,.006,K_,8,6) for s in(-1,1)]; [box(s*.032,.004,.02+i*.03,.005,.014,.01,WHITE,.001) for s in(-1,1) for i in range(5)]
    # Cushions for the first row.
    for i,c in enumerate(("d9702e","e9c86a","4f9a78")): box(-.42+i*.42,.045,.245,.3,.085,.19,c+"/cloth",.038,.1*(i-1))
# A quick counter: two urns, cups by the dozen, lids and a bell.
def schnell():
    T="2f6a78/enamel"
    box(0,.46,0,1.34,.78,.56,T,.012); box(0,.9,0,1.4,.045,.64,"e3ded0/stone",.008)
    for i in range(12): box(-.605+i*.11,.48,.283,.085,.68,.01,"25545f/enamel",.003)
    for sx in(-1,1):
        for sz in(-1,1): lathe_f(sx*.56,.055,sz*.24-.02,.055,.04,K_,22)
    sign(["ABFAHRT IN 3 MINUTEN?","KAFFEE IN EINER"],0,.56,.292,.98,.27,"1d3438",.062)
    for i,(x,c) in enumerate(((-.48,"KAFFEE"),(-.22,"CREMA"))):
        lathe(x,.925,-.08,[(0,0),(.11,0),(.112,.01),(.105,.02),(.105,.32),(.112,.33),(.1,.36),(.05,.39),(.02,.4),(.02,.42),(0,.425)],STEELM,36); lathe(x,.935,-.08,[(.113,0),(.117,.004),(.117,.014),(.113,.018)],BRASSM,36)
        lathe_f(x,.99,.02,.016,.045,STEELM,16); tube([(x,.99,.06),(x,.962,.062)],.009,STEELM,10); box(x,1.018,.055,.012,.03,.012,K_,.003); box(x,1.13,.027,.12,.045,.004,"1d3438/plain",.001); text(c,x,1.13,.03,.026,CREAM,.002); box(x,.928,.085,.13,.01,.1,K_,.003)
        for s in(-1,1): tube([(x+s*.103,1.2,-.08),(x+s*.14,1.2,-.08),(x+s*.14,1.13,-.08),(x+s*.103,1.13,-.08)],.007,K_,8)
    for i in range(4): stack(.0+i*.085,.923,-.16,9-i%2*2)
    for i in range(6):
        for j in range(2): cup(.0+i*.085,.923,.03+j*.1,.95,["f5efe0/plain","d9702e/plain","2f6a78/plain"][(i+j)%3]); lathe(.0+i*.085,.923+.081,.03+j*.1,[(.0375,0),(.039,.003),(.035,.012),(0,.012)],K_ if (i+j)%2 else WHITE,18)
    for i in range(3): lathe(.6,.923+i*.032,-.12,[(0,0),(.056,0),(.062,.012),(.05,.028),(0,.028)],"c98a45/plain",20)
    lathe(.6,.923,.1,[(0,0),(.045,0),(.045,.008),(.036,.03),(.014,.044),(.005,.046),(.005,.058),(0,.06)],BRASSM,26)
    for s in(-1,1): tube([(s*.66,.92,-.27),(s*.66,1.62,-.27)],.014,K_,12)
    box(0,1.58,-.27,1.36,.2,.03,"d9702e/enamel",.008); text("SCHNELLAUSGABE",0,1.58,-.254,.105,CREAM,.006)
# The night shift: lamp, flask, ear plugs, blankets and a big clock.
def lernnacht():
    table(1.34,.62,.74,OAK,"26343f/cloth"); Y=.747
    sign(["LANGE LERNNACHT"],0,.615,.325,.9,.13,"d9702e",.07)
    # Desk lamp.
    x=-.5; lathe(x,Y,-.1,[(0,0),(.085,0),(.088,.008),(.07,.022),(.015,.028),(0,.03)],"2f6b57/enamel",30); tube([(x,Y+.02,-.1),(x-.03,Y+.24,-.12),(x+.07,Y+.42,-.08)],.009,BRASSM,10); ball(x-.03,Y+.24,-.12,.017,.017,.017,BRASSM,14,8)
    with at(x+.09,Y+.4,-.07,0,.15,-.35): lathe(0,-.07,0,[(.085,0),(.083,.004),(.06,.06),(.03,.09),(.014,.1),(0,.1)],"2f6b57/enamel",30); ball(0,-.055,0,.033,.033,.033,"fff0c0/lamp",18,10)
    jug(-.2,Y,-.12,"d9702e/enamel",.36); jug(-.02,Y,-.14,"f0ede4/enamel",.33)
    for i in range(3): stack(.13+i*.09,Y,-.16,6)
    # Alarm clock at five to twelve.
    with at(.5,Y+.1,-.13,-.2):
        lathe_f(0,0,-.03,.095,.06,"c8352f/enamel",36); lathe_f(0,0,.03,.082,.003,CREAM,32); [box(.066*m.sin(m.tau*i/12),.066*m.cos(m.tau*i/12),.034,.006,.014,.002,K_,0,0,0,-m.tau*i/12) for i in range(12)]
        tube([(0,0,.037),(-.004,.046,.037)],.0035,K_,6); tube([(0,0,.039),(-.032,.055,.039)],.0025,K_,6); [lathe(s*.05,.085,0,[(0,0),(.034,0),(.03,.02),(.012,.032),(0,.034)],BRASSM,20) for s in(-1,1)]; [tube([(s*.05,-.075,0),(s*.07,-.1,.0)],.008,BRASSM,8) for s in(-1,1)]; tube([(-.04,.13,0),(0,.16,0),(.04,.13,0)],.006,BRASSM,8)
    # Headphones, ear plugs, energy balls, flash cards.
    with at(-.33,Y,.14,.3): tube([(.075*m.cos(t),.018,-.085*m.sin(t)) for t in [PI*i/14 for i in range(15)]],.009,K_,10); [box(s*.075,.02,.02,.03,.036,.07,"d9702e/cloth",.012) for s in(-1,1)]
    lathe(-.1,Y,.13,[(0,0),(.07,0),(.09,.04),(.086,.04),(.068,.006),(0,.006)],"4f9a78/enamel",28); [ball(-.1+.04*m.cos(i*1.26)*(i<5),Y+.03+.02*(i>=5),.13+.04*m.sin(i*1.26)*(i<5),.021,.021,.021,"5a3020/plain",12,8) for i in range(6)]
    lathe(.1,Y,.16,[(0,0),(.046,0),(.046,.06),(.049,.062),(.049,.078),(0,.08)],"cfe3e6/enamel",24); box(.1,Y+.035,.206,.05,.03,.003,PAPER,.001)
    for i in range(7): box(.3+i*.004,Y+.003+i*.004,.13,.12,.004,.08,["f4ecd8","f6d57a","a9d2c4"][i%3]+"/plain",.0005,.12*((i*5)%4-1.5))
    tube([(.42,Y+.008,.19),(.56,Y+.008,.1)],.006,"f0b93c/enamel",6)
    # Two folded blankets underneath.
    box(0,.2,-.02,1.2,.025,.48,OAK,.004)
    for i,(x,c) in enumerate(((-.36,"2f6a78"),(.02,"d9702e"),(.38,"4f9a78"))):
        for j in range(3): box(x,.235+j*.052,0,.32,.05,.34,(c if j%2==0 else "efe6d2")+"/cloth",.02)
# Silver service: finger food under glass edges, water, name cards and a flip chart.
def konferenz():
    table(1.02,.6,.82,WAL,"f4f0e6/cloth"); Y=.829
    with at(-.1,0,0):
        sign(["KONFERENZSERVICE"],.1,.68,.318,.78,.11,"26343a",.058)
        # Three-storey stand.
        x=-.24
        for y,r in((.03,.15),(.2,.115),(.35,.08)): lathe(x,Y+y,-.06,[(0,0),(r-.01,0),(r,.008),(r,.014),(r-.008,.01),(0,.008)],STEELM,36)
        lathe(x,Y,-.06,[(0,0),(.07,0),(.07,.006),(.008,.02),(.007,.44),(.014,.45),(.014,.47),(0,.48)],STEELM,20)
        for y,r,n in((.041,.105,9),(.211,.077,7),(.361,.048,5)):
            for i in range(n):
                a=m.tau*i/n; px=x+r*m.cos(a); pz=-.06+r*m.sin(a); k=i%3
                if k==0: lathe(px,Y+y,pz,[(0,0),(.022,0),(.022,.014),(0,.016)],"e9c88f/plain",16); ball(px,Y+y+.02,pz,.016,.009,.016,"d9574a/enamel",12,6)
                elif k==1: box(px,Y+y+.014,pz,.032,.026,.032,"f0ddb0/plain",.003,a); box(px,Y+y+.03,pz,.026,.006,.026,"6fa04f/plain",.002,a); tube([(px,Y+y+.03,pz),(px,Y+y+.075,pz)],.0015,"d8b078/wood",5)
                else: ball(px,Y+y+.016,pz,.021,.017,.021,"5a3020/enamel",14,8)
        for i in range(3): lathe(.0+i*.085,Y,-.16,[(0,0),(.034,0),(.036,.006),(.036,.16),(.014,.21),(.013,.26),(.016,.262),(.016,.28),(0,.282)],["4a8f9a","4a8f9a","7fa845"][i]+"/enamel",24); lathe(.0+i*.085,Y+.06,-.16,[(.0363,0),(.037,.001),(.037,.07),(.0363,.071)],PAPER,24)
        jug(.38,Y,-.13,STEELM,.31)
        for i in range(4): cx=.06+i*.105; lathe(cx,Y,.03,[(0,0),(.048,0),(.056,.01),(.053,.01),(.03,.005),(0,.005)],WHITE,24); lathe(cx,Y+.006,.03,[(0,0),(.022,0),(.036,.05),(.033,.05),(.02,.006),(0,.006)],WHITE,24); tube([(cx+.034,Y+.046,.03),(cx+.053,Y+.04,.03),(cx+.05,Y+.02,.03),(cx+.027,Y+.018,.03)],.0038,WHITE,8)
        for i in range(5):
            with at(-.02+i*.1,Y+.022,.18): box(0,0,.011,.08,.045,.002,PAPER,.0005,0,-.5); box(0,0,-.011,.08,.045,.002,PAPER,.0005,0,.5); box(0,.002,.0135,.05,.007,.001,"26343a/plain",0,0,-.5)
        with at(-.34,Y,.19,.1): [box(0,.003+i*.005,0,.14,.005,.1,("26343a" if i==3 else "f4ecd8")+"/plain",.001,.03*i) for i in range(4)]; tube([(-.05,.025,.02),(.06,.025,-.01)],.004,BRASSM,8)
    # Flip chart beside the table.
    with at(.55,0,-.1,-.25):
        for s in(-1,1): tube([(s*.05,1.78,0),(s*.2,0,.12)],.011,STEELM,10)
        tube([(0,1.72,-.02),(0,0,-.2)],.011,STEELM,10); box(0,1.4,.045,.5,.74,.016,"e3e6e4/enamel",.008,0,-.066); box(0,1.39,.06,.46,.66,.006,PAPER,.001,0,-.066); box(0,1.755,.045,.5,.035,.03,K_,.006)
        with at(0,1.39,.0645,0,-.066):
            text("HEUTE",0,.24,.0,.07,"26343a/plain",.002)
            for i,(h,c) in enumerate(((.1,"4f9a78"),(.17,"d9a441"),(.23,"2f6a78"),(.3,"c8553d"))): box(-.13+i*.088,-.24+h/2,.001,.06,h,.003,c+"/plain",.0005)
            box(0,-.243,.001,.38,.006,.003,K_,0); tube([(-.15,-.06,.004),(-.05,.02,.004),(.04,.05,.004),(.15,.15,.004)],.005,"26343a/plain",6)
        box(0,1.03,.085,.44,.012,.05,STEELM,.003); [tube([(-.14+i*.1,1.045,.085),(-.05+i*.1,1.045,.085)],.008,c+"/enamel",8) for i,c in enumerate(("c8352f","2f6a78","2f6b57"))]
# Rolled picnic blankets to borrow, baskets below.
def picknick():
    for s in(-1,1):
        box(s*.64,.62,-.12,.045,1.24,.045,OAK,.006); box(s*.64,.5,.24,.045,1.,.045,OAK,.006); [box(s*.64,y,.06,.035,.045,.4,OAK,.004) for y in(.12,.52,.92)]
        ball(s*.64,1.265,-.12,.032,.032,.032,OAK,16,10)
    for y in(.145,.545): [box(0,y,-.1+i*.085,1.26,.02,.07,OAK,.004) for i in range(5)]
    tones=(("c8352f","fff3e6"),("2f6b57","f0e6c8"),("2f6a78","e9eef0"),("d9a441","fff6e0"),("a5482f","f0d9b0"))
    def roll(x,y,z,c,r):
        with at(x,y,z):
            lathe_f(0,0,-.17,r,.34,c[0]+"/cloth",26)
            for i in range(4): lathe_f(0,0,-.135+i*.078,r+.0015,.03,c[1]+"/cloth",26)
            lathe_f(0,0,.1695,r*.8,.003,c[1]+"/cloth",24); lathe_f(0,0,.171,r*.55,.003,c[0]+"/cloth",22); lathe_f(0,0,.1725,r*.3,.003,c[1]+"/cloth",18)
            for s in(-1,1): lathe_f(0,0,s*.1-.008,r+.004,.016,"6e4630/cloth",26)
            tube([(0,r,-.1),(0,r+.045,-.07),(0,r+.045,.07),(0,r,.1)],.009,"6e4630/cloth",8)
    for i in range(5): roll(-.48+i*.24,.66,.06,tones[i],.1)
    for i in range(4): roll(-.36+i*.24,.835,.06,tones[(i+2)%5],.095)
    for i,x in enumerate((-.4,0,.4)):
        W="b9854a/cloth"; D="8a5c2e/cloth"
        for j in range(7): box(x,.17+j*.026,.06,.3+j*.006,.027,.24+j*.005,W if j%2 else "a87440/cloth",.011)
        box(x,.352,.06,.35,.022,.285,D,.01); box(x,.366,.06,.33,.014,.265,"fff6ea/cloth",.005); [box(x-.11+a*.073,.374,-.02+b*.08,.036,.004,.04,"d9473f/cloth",.001) for a in range(4) for b in range(3) if (a+b)%2==0]
        tube([(x-.16*m.cos(t),.35+.14*m.sin(t),.06) for t in [PI*k/12 for k in range(13)]],.009,D,8)
    sign(["PICKNICKDECKEN","ZUM AUSLEIHEN"],0,1.1,-.1,1.24,.25,"4f8a5c",.078)
# The meeting point of the guided tours.
def fuehrung():
    V="4a2c1c/wood"; RD="7a2733/enamel"
    box(0,.5,-.04,.72,.9,.4,V,.01); box(0,.97,-.02,.8,.04,.5,WAL,.008); box(0,.03,-.04,.76,.06,.44,V,.008)
    for i in(-1,1): box(i*.17,.5,.163,.29,.66,.01,"5d3a26/wood",.005)
    sign(["STADTFÜHRUNG","TREFFPUNKT"],0,.62,.172,.64,.2,"7a2733",.062)
    # A relief of the old town under the hand: river, houses, church.
    with at(-.04,.992,-.02):
        box(0,.006,0,.5,.014,.36,"d8c8a0/plain",.003); tube([(-.25,.012,.08),(-.1,.012,.03),(.05,.012,.09),(.25,.012,.02)],.016,"5a9ab0/enamel",8)
        R.seed(4)
        for i in range(8):
            for j in range(4):
                x=-.21+i*.06; z=-.14+j*.085
                if abs(z-.05)<.045 or (i==4 and j==1): continue
                h=R.uniform(.02,.045); box(x,.013+h/2,z,.036,h,.034,["efe0c0","e0b98a","d9c2a8"][(i+j)%3]+"/plain",.001); 
                with at(x,.013+h,z): prism([(-.02,0),(.02,0),(0,.018)],-.018,.018,"b0533a/plain")
        with at(.03,.013,-.055): box(0,.03,0,.04,.06,.05,"e9dcc0/plain",.001); lathe(0,.06,0,[(.024,0),(.0,.07)],"4f8a78/enamel",4)
        ball(-.02,.035,.15,.008,.012,.008,"c8352f/enamel",12,8)
    # Umbrella, flag and sign on a pole.
    with at(-.54,0,-.05):
        lathe(0,0,0,[(0,0),(.15,0),(.155,.01),(.15,.03),(.03,.05),(.02,.1),(0,.1)],K_,32); tube([(0,.05,0),(0,1.95,0)],.014,BRASSM,12); ball(0,1.97,0,.024,.024,.024,BRASSM,16,10)
        prism([(.014,1.9),(.38,1.885),(.33,1.78),(.38,1.675),(.014,1.66)],-.004,.004,"7a2733/cloth"); [ball(.16,1.84,z,.022,.022,.004,"fff3d8/plain",16,8) for z in(-.005,.005)]; box(.16,1.755,0,.036,.1,.013,"fff3d8/plain",.004)
    # Red umbrella hanging at the side, leaflets, little radios for the ears.
    with at(.5,0,.0):
        lathe(0,0,0,[(0,0),(.1,0),(.105,.006),(.105,.42),(.11,.43),(.11,.45),(.1,.45),(.097,.02),(0,.02)],"5d3a26/cloth",28)
        for i,(a,c) in enumerate(((.3,"c8352f"),(2.3,"2f6a78"),(4.4,"d9a441"))):
            dx,dz=m.cos(a),m.sin(a); tube([(dx*.02,.03,dz*.02),(dx*.035,.3,dz*.035),(dx*.06,.68,dz*.06)],.022,c+"/cloth",12,.034); tube([(dx*.06,.68,dz*.06),(dx*.067,.8,dz*.067)],.009,K_,8); tube([(dx*.067,.8,dz*.067),(dx*.07,.86,dz*.07),(dx*.1,.88,dz*.1),(dx*.13,.85,dz*.13)],.012,"6e4630/wood",10)
    for i in range(3):
        with at(.3,1.0+i*.0,-.17+i*.11,.0): box(0,.05,0,.085,.1,.03,K_,.008); box(0,.06,.016,.055,.03,.003,"9fc7b0/plain",.001); tube([(-.02,.1,0),(-.03,.17,-.01),(.02,.2,0),(.045,.15,.01)],.0035,K_,6); ball(.045,.145,.01,.011,.011,.011,K_,10,6)
jobs={"Aktion%d"%i:f for i,f in enumerate((spiel,schnell,lernnacht,konferenz,picknick,fuehrung))}
if __name__=="__main__":
    for n in sys.argv[1:] or list(jobs): jobs[n](); save(n)
