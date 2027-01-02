"""What each franchise partner brings along, see PARTNERS in spielsystem/netz.gd. Every model
fits on 1.34 x 0.58 m, stands on y=0 and faces +z. Placed by stadt/filialraum.gd.
Run from kiez-cafe: KIEZ_OUT=/tmp/barista python tests/stadt/partnerstuecke.py [Name ...]
then from projekt: KIEZ_OUT=/tmp/barista KIEZ_DEST=res://stadt/filialen/ godot --headless -s ../tests/laden/einbau_import.gd -- Name ..."""
import sys
NAMES=sys.argv[1:]; sys.argv=[sys.argv[0],"-"]
from aktionen import *
def ring(x,y,z,r,w,c,n=24): tube([(x+r*m.cos(m.tau*k/n),y+r*m.sin(m.tau*k/n),z) for k in range(n+1)],w,c,10)
def flat(x,y,z,r,w,c,n=20): tube([(x+r*m.cos(m.tau*k/n),y,z+r*m.sin(m.tau*k/n)) for k in range(n+1)],w,c,9)
# Familie Yildiz: simit on poles, trays of baklava and the samovar of the bakery.
def yildiz():
    T="2f6a78/enamel"
    box(0,.44,0,1.28,.8,.5,T,.012); box(0,.86,0,1.34,.045,.57,WAL,.01); box(0,.035,0,1.24,.07,.46,"1d3f48/enamel",.006)
    for i in range(7):
        for j in range(4):
            x=-.54+i*.18; y=.16+j*.18
            with at(x,y,.253): prism([(.07,0),(0,.07),(-.07,0),(0,-.07)],0,.004,["e9dcc0/enamel","c8552f/enamel"][(i+j)%2]); lathe_f(0,0,.003,.022,.004,"d9a441/enamel",12)
    for x in(-.5,-.3):
        lathe(x,.882,-.08,[(0,0),(.07,0),(.07,.012),(.012,.02),(0,.02)],BRASSM,24); tube([(x,.89,-.08),(x,1.5,-.08)],.008,BRASSM,10); ball(x,1.51,-.08,.016,.016,.016,BRASSM,12,8)
        for k in range(9 if x<-.4 else 6):
            y=.915+k*.05; flat(x,y,-.08,.062,.021,"c07a35/plain",18)
            for q in range(10): a=q*.63+k*.3; ball(x+.066*m.cos(a),y+.019,-.08+.066*m.sin(a),.0045,.003,.0045,"f3dfb0/plain",6,4)
    for q,(x,z) in enumerate(((-.02,.1),(.27,.1))):
        box(x,.89,z,.26,.016,.3,STEELM,.005); box(x,.905,z,.235,.02,.275,"b8702e/plain",.004)
        for i in range(5):
            for j in range(6): 
                with at(x-.092+i*.046,.916,z-.11+j*.044,.0): box(0,.004,0,.037,.012,.035,"d9923f/plain",.003); ball(0,.012,0,.009,.004,.009,"7fa043/plain",8,5)
    with at(.5,.882,-.06):
        lathe(0,0,0,[(0,0),(.1,0),(.1,.014),(.05,.03),(.046,.07),(.09,.1),(.125,.17),(.13,.27),(.1,.34),(.05,.36),(.05,.39),(.075,.4),(.075,.41),(0,.41)],"c9973f/metal",36)
        for y in(.17,.27): flat(0,y,0,.13,.004,"8a5c2e/metal",32)
        lathe(0,.41,0,[(0,0),(.05,0),(.062,.03),(.052,.09),(.02,.11),(.014,.13),(0,.135)],"f5efe0/enamel",28); tube([(.055,.45,0),(.1,.47,0),(.115,.5,0)],.009,"f5efe0/enamel",9,.006); tube([(-.05,.49,0),(-.09,.48,0),(-.085,.44,0),(-.055,.435,0)],.006,"f5efe0/enamel",8)
        for s in(-1,1): tube([(s*.12,.19,0),(s*.17,.2,0),(s*.17,.25,0),(s*.125,.26,0)],.009,"5d3a26/wood",8)
        tube([(0,.15,.11),(0,.15,.18),(0,.125,.185)],.01,"c9973f/metal",10); box(0,.172,.15,.045,.008,.012,"c9973f/metal",.003)
    for i in range(4): x=.37+i*.075; lathe(x,.882,.2,[(0,0),(.034,0),(.036,.006),(0,.007)],"f5efe0/enamel",18); lathe(x,.889,.2,[(0,0),(.016,0),(.02,.02),(.016,.04),(.022,.062),(0,.055)],"b0471e/enamel",16)
    # An arch with the family name over it all.
    for s in(-1,1): tube([(s*.62,.88,-.24),(s*.62,1.62,-.24)],.016,WAL,10)
    sign(["FAMILIE YILDIZ","SEIT 1984"],0,1.68,-.24,1.3,.25,"8b3a2c",.082)
# Gastro Hansen: a wall with the eleven shops, brass lamps and one free place.
def hansen():
    box(0,.95,-.2,1.3,1.84,.05,"26343a/enamel",.01); box(0,1.89,-.18,1.34,.06,.1,BRASSM,.008); box(0,.04,-.1,1.34,.08,.36,"1a2428/enamel",.01)
    box(0,1.76,-.17,1.1,.12,.02,BRASSM,.006); text("GASTRO HANSEN",0,1.76,-.158,.078,"23282a/plain",.004)
    shades=["c8553d","2f6a78","d9a441","4f8a5c","7a2733","e0d3b6","3f5f8f","a5602f","5d8f86","8a5a7a","cf8f3d"]
    for i in range(12):
        x=-.48+i%4*.32; y=1.47-(i//4)*.37
        box(x,y,-.168,.27,.31,.014,BRASSM,.006); box(x,y,-.162,.25,.29,.014,"f4ecd8/plain",.002)
        if i==11: text("12",x,y+.02,-.154,.12,"b98a3e/plain",.003); text("bald",x,y-.09,-.154,.045,"23282a/plain",.002); continue
        c=shades[i]; w=.19; h=[.11,.14,.09][i%3]
        box(x,y-.05+h/2-.02,-.15,w,h,.02,c+"/plain",.002); [prism([(x-w/2+k*w/6,y-.02),(x-w/2+(k+1)*w/6,y-.02),(x-w/2+(k+1)*w/6,y+.0),(x-w/2+k*w/6,y+.0)],-.14,-.128,["fff3e0/plain","c8352f/plain"][k%2]) for k in range(6)]
        for k in(-1,1): box(x+k*.05,y-.05,-.139,.06,.04,.004,"bcd3d6/plain",0)
        if i%3: prism([(x-w/2,y+h-.07),(x+w/2,y+h-.07),(x,y+h-.01)],-.16,-.14,"6e3b2c/plain")
        text(str(i+1),x,y-.115,-.154,.045,"23282a/plain",.002)
    for s in(-.4,0,.4): tube([(s,1.89,-.15),(s,1.95,-.08),(s,1.93,.02)],.007,BRASSM,8); lathe(s,1.87,.025,[(.045,0),(.04,0),(.016,.04),(.012,.06),(0,.062)],BRASSM,20); ball(s,1.882,.025,.02,.016,.02,"ffdc98/lamp",12,8)
    # A rope in front of it, as in a hotel.
    for s in(-1,1): lathe(s*.58,0,.2,[(0,0),(.085,0),(.088,.012),(.02,.028),(.017,.05),(.017,.82),(.03,.85),(.03,.87),(0,.9)],BRASSM,26)
    tube([(-.56+1.12*k/14,.8-.2*(1-((k-7)/7)**2),.2) for k in range(15)],.016,"8b2430/cloth",10)
# Pia Sommer: a painted barrow full of flowers, knitted hearts and a hand-made sign.
def sommer():
    PK="e59a8f/enamel"; M="8fbfae/enamel"
    for s in(-1,1):
        ring(s*.36,.19,.19,.17,.015,"5d3a26/wood"); [tube([(s*.36,.19,.19),(s*.36+.165*m.cos(a),.19+.165*m.sin(a),.19)],.007,"5d3a26/wood",6) for a in [m.tau*k/8 for k in range(8)]]; lathe_f(s*.36,.19,.175,.03,.035,BRASSM,16); tube([(s*.56,.5,-.2),(s*.56,0,-.2)],.018,"5d3a26/wood",8)
    box(0,.42,0,1.24,.05,.5,"5d3a26/wood",.008)
    for i in range(9): box(-.55+i*.1375,.55,.24,.128,.24,.022,[PK,M,"f3e3c0/enamel"][i%3],.006); box(-.55+i*.1375,.55,-.24,.128,.24,.022,[PK,M,"f3e3c0/enamel"][i%3],.006)
    for s in(-1,1): box(s*.615,.55,0,.022,.24,.48,M,.006)
    box(0,.63,0,1.2,.03,.45,"4a3022/plain",.004); R.seed(5)
    for i in range(46):
        x=R.uniform(-.56,.56); z=R.uniform(-.19,.19); h=R.uniform(.12,.3); dx=R.uniform(-.04,.04); c=["d9576a","f6ebd6","f0c24b","b86bb0","e8833a","ffffff"][i%6]
        tube([(x,.63,z),(x+dx*.4,.63+h*.6,z),(x+dx,.63+h,z)],.0045,"5f8a45/plain",5); tube([(x,.63,z),(x+.03,.7+h*.3,z+.02),(x+.055,.66+h*.3,z+.03)],.008,"6f9a4d/plain",5,.002)
        for k in range(6): a=k*m.tau/6; ball(x+dx+.02*m.cos(a),.63+h,z+.02*m.sin(a),.014,.007,.014,c+"/plain",8,5)
        ball(x+dx,.637+h,z,.011,.008,.011,"f0c24b/plain" if c!="f0c24b" else "a5602f/plain",8,5)
    for s in(-1,1): tube([(s*.6,.5,-.2),(s*.6,1.84,-.2)],.016,"f3e3c0/enamel",10)
    box(0,1.42,-.2,1.16,.36,.024,"f3e3c0/enamel",.012); box(0,1.42,-.19,1.1,.3,.01,"fff8e8/plain",.006); text("SCHÖN, DASS",0,1.485,-.183,.1,"c8553d/plain",.003); text("DU DA BIST",0,1.36,-.183,.1,"2f6a78/plain",.003)
    tube([(-.6+1.2*k/16,1.83-.1*(1-((k-8)/8)**2),-.19) for k in range(17)],.005,"fff3e0/cloth",6)
    for k in range(7):
        x=-.48+k*.16; y=1.83-.1*(1-(x/.6)**2)
        with at(x,y-.05,-.18,0,0,0,.055): prism([(0,-1),(.75,-.25),(1,.3),(.72,.8),(.3,.85),(0,.5),(-.3,.85),(-.72,.8),(-1,.3),(-.75,-.25)],-.2,.25,["d9576a","f0c24b","8fbfae"][k%3]+"/cloth")
# Lars Kern: the curve that only goes up and a tower of cups with a plan.
def kern_():
    G="7f8b90/metal"
    for s in(-1,1): tube([(-.28+s*.03,1.86,-.12),(-.28+s*.34,0,.06)],.014,G,10)
    tube([(-.28,1.86,-.14),(-.28,0,-.27)],.014,G,10)
    box(-.28,1.33,-.06,.72,.98,.03,"e9eeef/enamel",.008,0,-.07); 
    with at(-.28,1.33,-.06,0,-.07):
        box(0,-.02,.018,.66,.86,.006,"ffffff/plain",.001); box(0,.45,.02,.7,.05,.03,"26343a/enamel",.006); text("WACHSTUM",0,.33,.0215,.085,"26343a/plain",.002)
        tube([(-.27,.24,.023),(-.27,-.36,.023),(.27,-.36,.023)],.006,"26343a/plain",6)
        for i,h in enumerate((.08,.13,.16,.25,.34,.5)): box(-.215+i*.085,-.357+h/2,.022,.055,h,.004,["9fb4bc","8aa7b2","6f97a6","568698","3d7489","d9702e"][i]+"/plain",0)
        tube([(-.23,-.25,.028),(-.1,-.19,.028),(.02,-.08,.028),(.12,.04,.028),(.25,.2,.028)],.009,"c8352f/plain",8); prism([(.28,.25),(.2,.2),(.27,.15)],.02,.034,"c8352f/plain")
    box(-.28,.86,.0,.62,.02,.07,G,.005); [tube([(-.45+i*.1,.885,.01),(-.37+i*.1,.885,.01)],.009,c+"/enamel",10) for i,c in enumerate(("c8352f","2f6a78","26343a"))]
    # Model of the headquarters he dreams of.
    box(.38,.36,0,.5,.72,.5,"26343a/enamel",.01); box(.38,.735,0,.54,.03,.54,"e9eeef/enamel",.006); text("2030",.38,.5,.251,.12,"d9b685/plain",.004)
    for i,(w,h) in enumerate(((.34,.2),(.27,.34),(.2,.34))):
        y=.75+[0,.2,.54][i]; box(.38,y+h/2,0,w,h,w,"9fc0cc/enamel",.004)
        for k in range(int(h/.045)): box(.38,y+.02+k*.045,0,w+.006,.01,w+.006,"f2f5f5/enamel",.001)
        for s in(-1,1): box(.38+s*w*.25,y+h/2,0,.008,h,w+.008,"f2f5f5/enamel",.001)
    lathe(.38,1.63,0,[(0,0),(.05,0),(.07,.1),(.074,.1),(.07,.112),(0,.1)],"f7f3ea/enamel",26); tube([(.44,1.71,0),(.49,1.71,0),(.485,1.66,0),(.435,1.655,0)],.008,"f7f3ea/enamel",8); [tube([(.38+s,1.75,0),(.39+s,1.79,0),(.37+s,1.83,0),(.385+s,1.87,0)],.005,"ffffff/plain",6,.002) for s in(-.02,.02)]
    for i in range(8): a=i*.78; lathe(.38+.225*m.cos(a),.75,.225*m.sin(a),[(0,0),(.006,0),(.006,.02),(.024,.03),(.0,.075)],"4f8a5c/plain",8)
# Duo Ferrara: the red scooter their father delivered coffee with.
def ferrara():
    RD="b8322b/enamel"; CR="f6ead0/enamel"; BK="1e2224/enamel"; CHR="d3dada/metal"
    box(0,.03,0,1.34,.06,.56,"3a2a22/wood",.01)
    for i in range(8): box(-.586+i*.1675,.062,0,.162,.008,.53,["e9dcc0/enamel","2b3134/enamel"][i%2],.002)
    for x in(-.42,.43):
        ring(x,.225,0,.118,.038,BK,28); lathe_f(x,.225,-.03,.085,.06,CHR,24); lathe_f(x,.225,-.036,.03,.072,RD,16)
    # Floor board, rear body with the two cheeks, leg shield.
    box(.0,.3,0,.42,.035,.25,RD,.012); [box(0,.322,z,.36,.008,.018,BK,.002) for z in(-.07,-.023,.023,.07)]
    ball(-.4,.42,0,.25,.16,.13,RD,30,18); [ball(-.42,.36,s*.1,.2,.13,.065,RD,28,16) for s in(-1,1)]; [lathe_f(-.42,.36,s*.155-.005,.03,.012,CHR,16) for s in(-1,1)]
    [box(-.49+i*.03,.38,s*.163,.012,.05,.006,BK,.002) for i in range(4) for s in(-1,1)]
    tube([(.2,.31,0),(.3,.5,0),(.36,.86,0)],.05,RD,16,.036)
    prism([(.215,.3),(.33,.8),(.305,.8),(.188,.3)],-.14,.14,RD); [tube([(.2,.3,s*.14),(.317,.8,s*.13)],.018,RD,12) for s in(-1,1)]; tube([(.317,.8,-.13),(.326,.84,-.06),(.326,.84,.06),(.317,.8,.13)],.018,RD,12)
    ball(.43,.335,0,.15,.075,.062,RD,26,14); tube([(.36,.5,0),(.43,.23,.055)],.016,CHR,10)
    # Head with lamp, bars, grips and mirrors.
    ball(.37,.92,0,.085,.075,.08,RD,24,14);
    with at(.43,.925,0,PI/2): lathe_f(0,0,0,.055,.03,CHR,26); lathe_f(0,0,.028,.046,.006,"fff3cc/lamp",24)
    for s in(-1,1): tube([(.36,.95,s*.03),(.33,.98,s*.12),(.28,.97,s*.2)],.013,CHR,10); tube([(.3,.974,s*.165),(.262,.966,s*.25)],.02,BK,12); tube([(.33,.98,s*.12),(.36,1.1,s*.17)],.005,CHR,8); ball(.36,1.125,s*.175,.012,.036,.036,CHR,16,10)
    # Two saddles and a crate of coffee on the rack.
    ball(-.2,.595,0,.12,.04,.095,"6e3b24/cloth",24,12); ball(-.42,.605,0,.11,.04,.09,"6e3b24/cloth",24,12)
    for s in(-1,1): tube([(-.5,.5,s*.07),(-.62,.58,s*.07),(-.62,.6,s*.07)],.008,CHR,8)
    box(-.57,.7,0,.18,.2,.3,"b98d59/wood",.006); [box(-.57,.64+k*.06,0,.19,.016,.31,"8d5a36/wood",.003) for k in range(3)]; [ball(-.6+.05*(i%2),.82,-.1+.066*i,.035,.06,.035,["7a4a2c","c8352f"][i%2]+"/cloth",14,9) for i in range(4)]
    tube([(-.3,.24,.14),(-.5,.22,.15),(-.62,.235,.15)],.022,CHR,12); tube([(-.05,.28,.1),(-.1,.075,.17)],.01,CHR,8)
    text("FERRARA",-.415,.455,.168,.045,CREAM,.004)
    # Behind it the sign of the old bar and two helmets on hooks.
    for s in(-1,1): tube([(s*.56,.05,-.24),(s*.56,1.7,-.24)],.016,BRASSM,10)
    lathe(-.56,1.7,-.24,[(0,0),(.024,.01),(.02,.04),(0,.055)],BRASSM,14); lathe(.56,1.7,-.24,[(0,0),(.024,.01),(.02,.04),(0,.055)],BRASSM,14)
    sign(["BAR FERRARA","DUE FRATELLI"],0,1.5,-.24,1.14,.28,"1f5a46",.095); [box(-.373+i*.373,1.345,-.228,.373,.03,.008,["2f8a57","fff3e6","c8352f"][i]+"/plain",0) for i in range(3)]
# Awa Diallo: the shift plan on wheels, she knows how much hangs on it.
def diallo():
    G="c9d0d1/metal"
    for s in(-1,1):
        tube([(s*.56,.09,-.12),(s*.56,1.8,-.12)],.016,G,12); tube([(s*.56,.1,-.27),(s*.56,.1,.1)],.016,G,10)
        for z in(-.25,.08): lathe_f(s*.56-.0,.04,z-.012,.038,.024,K_,18)
    tube([(-.56,.36,-.12),(.56,.36,-.12)],.012,G,10)
    box(0,1.24,-.12,1.16,1.06,.03,G,.008); box(0,1.24,-.108,1.11,1.01,.012,"fbfbf6/enamel",.002)
    text("UNSER TEAM",-.27,1.66,-.101,.085,"2f6a78/plain",.002)
    for k in range(3): ball(.28+k*.1,1.67,-.1,.02,.02,.006,["d9a441","c8553d","4f8a5c"][k]+"/enamel",14,8)
    for j in range(6): box(.05,1.53-j*.135,-.101,.96,.004,.002,"b7c0c0/plain",0)
    for i in range(8): box(-.43+i*.137,1.19,-.101,.004,.68,.002,"b7c0c0/plain",0)
    skin=["8d5a3c","e9c19c","c98f63","5d3a26","f0cfae"]; hair=["23282a","a5602f","3a2a22","1a1614","d9b06a"]
    for j in range(5):
        y=1.462-j*.135; box(-.5,y,-.098,.085,.1,.006,["d9a441","8fbfae","e59a8f","9fb4cc","e0d3b6"][j]+"/plain",.002); ball(-.5,y+.008,-.093,.022,.026,.006,skin[j]+"/plain",14,9); ball(-.5,y+.026,-.091,.025,.016,.006,hair[j]+"/plain",14,8); ball(-.5,y-.038,-.093,.034,.02,.006,["2f6a78","c8553d","4f8a5c","26343a","d9702e"][j]+"/plain",14,8)
        for i in range(7):
            f=(i*3+j*2)%5
            if f<3: box(-.36+i*.137,y,-.099,.115,.07,.004,["d9a441","4f8a5c","2f6a78"][f]+"/plain",.001)
            elif f==3 and i%2: text("frei",-.36+i*.137,y,-.1,.038,"8a9394/plain",.001)
    box(0,.715,-.08,.9,.02,.08,G,.005); [tube([(-.35+i*.11,.738,-.07),(-.27+i*.11,.738,-.07)],.01,c+"/enamel",10) for i,c in enumerate(("c8352f","2f6a78","4f8a5c"))]; box(.2,.745,-.07,.13,.035,.05,"d9a441/enamel",.006)
    # Three aprons, first-aid box and the book everybody signs.
    for i,(x,c) in enumerate(((-.36,"2f6a78"),(-.12,"c8553d"),(.12,"4f8a5c"))): tube([(x-.05,.34,-.09),(x,.375,-.11),(x+.05,.34,-.09)],.006,c+"/cloth",6); box(x,.27,-.085,.13,.14,.016,c+"/cloth",.008); box(x,.14,-.083,.21,.15,.018,c+"/cloth",.01); box(x,.155,-.072,.1,.06,.006,c+"/cloth",.003)
    box(.4,.25,-.1,.2,.16,.08,"fbfbf6/enamel",.014); box(.4,.25,-.058,.1,.03,.006,"c8352f/plain",0); box(.4,.25,-.058,.03,.1,.007,"c8352f/plain",0)
    with at(.4,0,.14):
        lathe(0,0,0,[(0,0),(.13,0),(.13,.016),(.02,.03),(.018,.84),(0,.84)],G,26); box(0,.86,0,.32,.016,.24,OAK,.005,0,.25); box(0,.882,0,.26,.018,.19,"26343a/plain",.004,0,.25); box(0,.894,.0,.24,.008,.175,"fff8e8/plain",.001,0,.25)
        for k in range(5): box(0,.915-k*.0085,-.06+k*.031,.19,.002,.003,"6b7a7c/plain",0,0,.25)
jobs=dict(Partner0=yildiz,Partner1=hansen,Partner2=sommer,Partner3=kern_,Partner4=ferrara,Partner5=diallo)
if __name__=="__main__":
    for n in NAMES or jobs: jobs[n](); save(n)
