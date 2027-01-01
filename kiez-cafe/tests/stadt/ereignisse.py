"""What the announced events of spielsystem/ereignisse.gd bring into the street, placed by
stadt/schauplatz.gd. Everything stands on y=0 and looks towards +z.
Run from kiez-cafe: KIEZ_OUT=/tmp/barista python tests/stadt/ereignisse.py [Name ...]
then from projekt: KIEZ_OUT=/tmp/barista KIEZ_DEST=res://stadt/ereignisse/ godot --headless -s ../tests/laden/einbau_import.gd -- Name ..."""
import sys, os
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
from wohnmoebel import *
import bausatz as Z   # save() starts new lists there
BRASSM="b98a3e/metal"; GOLDM="d9a441/metal"; PAPER="f4ecd8/plain"; INKC="23403a/plain"; STEELM="b9c1c2/metal"; DARK="2b3033/enamel"; WHITE="f7f3ea/enamel"; GREEN="1f6a50/enamel"; RED="c8453a/enamel"; WARM="ffe2b0/lamp"; PINE="c08a52/wood"; SNOW="f6f9fb/plain"; KRAFT="c49a68/cloth"
def both(word,y,z,size,c,x=0,deep=.006):
    for t in(0,PI):
        with at(0,0,0,t): text(word,x if t==0 else -x,y,z,size,c,deep)
def sheet(a,b,c,d,t,tone):
    """Cloth between four corners, closed on both sides."""
    n=(Vector(b)-Vector(a)).cross(Vector(d)-Vector(a)).normalized()*t/2; q=[tuple(Vector(p)+n) for p in(a,b,c,d)]+[tuple(Vector(p)-n) for p in(a,b,c,d)]
    add(q,[(0,1,2,3),(7,6,5,4)]+[(4+i,4+(i+1)%4,(i+1)%4,i) for i in range(4)],tone)
def bulb(x,y,z,r=.03,c=WARM): ball(x,y,z,r,r*1.25,r,c,8,6)
def cup(x,y,z,c="f5efe0/plain",s=1.): lathe(x,y,z,[(0,0),(.027*s,0),(.037*s,.095*s),(.0355*s,.095*s),(0,.09*s)],c,14)
def rope(p,q,sag,n=12):
    P,Q=Vector(p),Vector(q); return [tuple(P.lerp(Q,i/n)-Vector((0,4*sag*(i/n)*(1-i/n),0))) for i in range(n+1)]
# ---- Street festival
def bude(name,tone,stripe,goods):
    c=tone+"/enamel"
    for x in(-.98,.98):
        for z,h in((-.36,2.45),(.36,2.2)): box(x,h/2,z,.055,h,.055,WHITE,.008)
    box(0,.46,.3,1.92,.9,.05,c,.008); [box(-.84+i*.24,.46,.329,.018,.84,.012,"f7f3ea/enamel",.003) for i in range(8)]; box(0,.93,.2,2.06,.05,.5,OAK,.01)
    for x in(-.96,.96): box(x,.46,0,.04,.9,.64,c,.006)
    box(0,1.72,-.36,1.92,1.44,.03,"efe3c8/cloth",.004); box(0,.86,-.3,1.9,.04,.24,OAK,.006)
    n=10; w=2.24/n
    for i in range(n):
        x0=-1.12+i*w; t=(stripe if i%2 else "fbf5e6")+"/cloth"; sheet((x0,2.22,.62),(x0+w,2.22,.62),(x0+w,2.52,-.44),(x0,2.52,-.44),.014,t)
        k=[(x0,2.22),(x0,2.08)]+[(x0+w/2-w/2*m.cos(PI*j/6),2.08-.05*m.sin(PI*j/6)) for j in range(1,6)]+[(x0+w,2.08),(x0+w,2.22)]; prism(k,.606,.62,t)
    box(0,2.36,.46,1.5,.25,.03,c,.008,0,.28); 
    with at(0,2.36,.4765,0,.28): text(name,0,0,.0,.15,"fff6e2/plain",.008)
    for i in range(7): bulb(-.9+i*.3,2.05,.57,.026)
    goods()
def jar(x,y,z,c,r=.055,h=.17):
    lathe(x,y,z,[(0,0),(r,0),(r*1.03,.006),(r*1.03,h*.82),(r*.8,h*.9),(r*.8,h),(0,h)],c,18); lathe(x,y+h,z,[(r*.84,0),(r*.86,.004),(r*.86,.02),(0,.022)],STEELM,16)
def limo():
    def g():
        for i,(c,l) in enumerate((("f2c53d",0),("e8703f",0),("9fc45a",0))):
            x=-.62+i*.3; lathe(x,.955,.1,[(0,0),(.1,0),(.105,.01),(.105,.3),(.09,.33),(.09,.35),(0,.35)],c+"/enamel",22); lathe(x,1.3,.1,[(.098,0),(.1,.006),(.1,.03),(.02,.05),(.02,.07),(0,.072)],STEELM,20); tube([(x,1.0,.2),(x,1.0,.25),(x,.975,.255)],.012,STEELM,8)
            for k in range(3): a=k*2.; ball(x+.06*m.cos(a),1.14+k*.04,.1+.085*m.sin(a)+.02,.03,.03,.012,"fff3b0/plain",12,7)
        R.seed(2); [ball(.38+.085*(i%4),.99+.055*(i//8),.06+.085*(i//4%2),.042,.038,.038,"f2c53d/enamel",12,8) for i in range(12)]; box(.51,.962,.1,.44,.016,.26,PINE,.004)
        for i in range(4): lathe(-.62+i*.1,.955,.32,[(0,0),(.028,0),(.036,.11),(.034,.11),(0,.1)],["f2c53d","e8703f","9fc45a","f2c53d"][i]+"/enamel",16); tube([(-.62+i*.1,1.0,.32),(-.6+i*.1,1.12,.33)],.004,"c8453a/plain",6)
        box(0,1.95,-.33,.9,.34,.02,"23403a/plain",.004); text("LIMO 3    EISTEE 3",0,1.99,-.318,.075,"fff6e2/plain",.004); text("KIEZFEST",0,1.88,-.318,.07,"f2c53d/plain",.004)
    bude("LIMONADE","e0a92e","e0a92e",g)
def waffel():
    def g():
        for x in(-.55,-.2): lathe(x,.955,.12,[(0,0),(.12,0),(.13,.02),(.13,.05),(0,.055)],DARK,24); lathe(x,1.01,.12,[(0,0),(.125,0),(.13,.02),(.1,.045),(0,.05)],STEELM,24); tube([(x,1.04,.24),(x,1.05,.36)],.012,"6e4630/wood",8)
        for i in range(4):
            with at(.28+.17*i,.985+.0*i,.16,.3*i,0): box(0,0,0,.14,.022,.14,"d99a4a/plain",.006); [box(-.045+k*.03,.012,0,.008,.006,.13,"b87430/plain",.001) for k in range(4)]; [box(0,.0125,-.045+k*.03,.13,.006,.008,"b87430/plain",.001) for k in range(4)]; ball(0,.03,0,.035,.022,.035,"fffaf0/enamel",12,7); ball(.012,.05,.008,.013,.012,.013,"c8352f/enamel",8,6)
        for x in(.3,.64): box(x+.1,.962,.16,.3,.012,.2,"f7f3ea/enamel",.003)
        jar(-.85,.955,.05,"c8352f/enamel"); jar(-.7,.955,-.02,"5a3020/enamel"); [lathe(.84,.955+i*.012,-.02,[(0,0),(.06,0),(.09,.012),(.085,.012),(0,.004)],PAPER,18) for i in range(6)]
        box(0,1.95,-.33,.9,.34,.02,"23403a/plain",.004); text("WAFFELN 4    CRÊPES 5",0,1.99,-.318,.07,"fff6e2/plain",.004); text("FRISCH GEBACKEN",0,1.88,-.318,.055,"f2c53d/plain",.004)
    bude("WAFFELN","b8453a","c8453a",g)
def eigen():
    def g():
        # The own stand: cakes under glass bells, a small machine and the cups of the house.
        box(-.58,1.13,.06,.44,.34,.34,"c8553d/enamel",.03); box(-.58,1.32,.06,.46,.03,.36,STEELM,.008); box(-.58,.975,.14,.4,.03,.3,STEELM,.006)
        for s in(-.1,.1): lathe(-.58+s,1.07,.25,[(0,0),(.03,0),(.03,.04),(0,.045)],STEELM,16); tube([(-.58+s,1.09,.27),(-.58+s,1.085,.37)],.011,DARK,8); cup(-.58+s,.99,.24,WHITE,.7)
        for i in range(6): cup(-.72+i*.055,1.336,.02+.05*(i%2),"f7f3ea/enamel",.7)
        for x,c,k in((.0,"8a4f2b",0),(.34,"e9c88f",1),(.68,"c8352f",2)):
            lathe(x,.955,.14,[(0,0),(.05,0),(.02,.02),(.016,.07),(.13,.09),(.135,.1),(0,.1)],WHITE,26); lathe(x,1.055,.14,[(0,0),(.1,0),(.105,.01),(.105,.07),(.095,.085),(0,.09)],c+"/plain",26)
            for j in range(8): ball(x+.075*m.cos(j*m.tau/8),1.148,.14+.075*m.sin(j*m.tau/8),.014,.012,.014,["fff6e6","c8352f","fff6e6"][k]+"/enamel",8,6)
        box(0,1.95,-.33,1.0,.36,.02,"23403a/plain",.004); text("KUCHEN UND KAFFEE",0,2.0,-.318,.075,"fff6e2/plain",.004); text("vom Kiez-Café nebenan",0,1.89,-.318,.06,"f2c53d/plain",.004)
    bude("KIEZ / KAFFEE","1f6a50","1f6a50",g)
def wimpel():
    """Two poles six metres apart with pennants and bulbs in two lines."""
    for s in(-1,1):
        lathe(s*3.05,0,0,[(0,0),(.24,0),(.25,.02),(.25,.1),(.22,.13),(.04,.15),(.04,.2),(0,.2)],"8d9294/stone",24); tube([(s*3.05,.1,0),(s*3.05,3.3,0)],.032,GREEN,12); ball(s*3.05,3.34,0,.055,.055,.055,GOLDM,14,9)
    for a,b,sag in(((-3.05,3.25,0),(3.05,3.25,0),.42),((-3.05,2.95,0),(3.05,2.95,0),.24)):
        P=rope(a,b,sag,32); tube(P,.006,DARK,5)
        if b[1]>3: 
            for i in range(1,32):
                x,y,_=P[i]; w=.075; prism([(x-w,y-.005),(x,y-.21),(x+w,y-.005)],-.003,.003,["c8453a","e0a92e","2f7d6b","f4ecd8","3a6a8c"][i%5]+"/cloth")
        else: [bulb(P[i][0],P[i][1]-.045,0,.028) for i in range(2,32,2)]
def stehtisch():
    lathe(0,0,0,[(0,0),(.22,0),(.225,.015),(.04,.04),(.03,.08),(.03,1.02),(.06,1.05),(.3,1.06),(.305,1.07),(.305,1.09),(0,1.095)],WHITE,32); lathe(0,1.094,0,[(0,0),(.285,0),(.285,.004),(0,.005)],"c8453a/cloth",32)
    for x,z,c in((-.12,.06,"f2c53d"),(.14,.02,"e8703f"),(.0,-.14,"9fc45a")): lathe(x,1.098,z,[(0,0),(.028,0),(.036,.11),(.034,.11),(0,.09)],c+"/enamel",16); tube([(x,1.14,z),(x+.02,1.27,z+.01)],.004,WHITE,6)
    lathe(.06,1.098,.15,[(0,0),(.06,0),(.08,.01),(.076,.011),(0,.004)],PAPER,20); box(.06,1.115,.15,.07,.016,.07,"d99a4a/plain",.004,.4)
# ---- Christmas market
def huette(name,goods,sign="7a2733"):
    for x in(-.98,.98): box(x,1.05,0,.07,2.1,.8,PINE,.008)
    for i in range(13): box(0,.08+i*.165,-.38,1.96,.155,.035,["c08a52","b47c46","ca965e"][i%3]+"/wood",.006)
    for i in range(5): box(0,.09+i*.175,.36,1.96,.165,.035,["b47c46","ca965e","c08a52"][i%3]+"/wood",.006)
    box(0,.945,.27,2.1,.05,.46,OAK,.01); box(0,2.0,.36,1.96,.16,.04,PINE,.006)
    for s in(-1,1): sheet((-1.16,2.5,0),(1.16,2.5,0),(1.16,2.06,s*.62),(-1.16,2.06,s*.62),.04,"6a4630/wood"); sheet((-1.17,2.545,0),(1.17,2.545,0),(1.15,2.13,s*.6),(-1.15,2.13,s*.6),.045,SNOW)
    for s in(-1,1):
        with at(s*1.0,0,0,PI/2): prism([(-.4,2.08),(.4,2.08),(0,2.46)],-.02,.02,PINE)
    R.seed(5)
    for i in range(16): a=-1.1+i*.147; tube([(a,2.06,.63),(a,2.06-.05-R.random()*.07,.63)],.011,"dfeef5/enamel",6,.002)
    box(0,2.34,.52,1.5,.27,.03,sign+"/enamel",.01); text(name,0,2.34,.537,.15,"fff3d2/plain",.008); [box(s*.6,2.3,.44,.03,.3,.14,PINE,.004) for s in(-1,1)]
    P=[(-1.0+i*.1,1.86+(-.04 if i%2 else 0),.4) for i in range(21)]; tube(P,.02,"2f5a3c/cloth",6); [bulb(P[i][0],P[i][1]-.03,.42,.02,["ffe2b0/lamp","ff8a5c/lamp","ffe2b0/lamp"][i//2%3]) for i in range(0,21,2)]
    goods()
def star(x,y,z,r,c,d=.02):
    prism([((r if i%2==0 else r*.45)*m.sin(PI*i/5)+x,(r if i%2==0 else r*.45)*m.cos(PI*i/5)+y) for i in range(10)][::-1],z,z+d,c)
def punsch():
    def g():
        for x in(-.6,-.2):
            lathe(x,.97,.12,[(0,0),(.15,0),(.16,.01),(.16,.25),(.15,.26),(0,.26)],"b8733f/metal",28); lathe(x,1.23,.12,[(.155,0),(.16,.01),(.05,.05),(.02,.06),(.02,.08),(0,.085)],"b8733f/metal",24); tube([(x,1.02,.27),(x,1.02,.33),(x,1.0,.335)],.013,BRASSM,8)
        for i in range(8): x=.2+(i%4)*.13; y=.97+.1*(i//4); lathe(x,y,.16,[(0,0),(.035,0),(.042,.01),(.04,.09),(.036,.09),(0,.08)],["7a2733","23403a"][i%2]+"/enamel",18); tube([(x+.038,y+.075,.16),(x+.066,y+.06,.16),(x+.062,y+.03,.16),(x+.038,y+.02,.16)],.007,["7a2733","23403a"][i%2]+"/enamel",6); star(x,y+.048,.2,.016,"f2e6c8/plain",.003)
        R.seed(3); [ball(.84+R.uniform(-.06,.06),.99+.03*(i%2),.1+R.uniform(-.08,.08),.035,.033,.035,"e8862f/enamel",12,8) for i in range(6)]; star(0,1.45,-.35,.17,"ffd98a/lamp")
    huette("KINDERPUNSCH",g)
def mandeln():
    def g():
        lathe(-.5,.97,.12,[(0,0),(.2,0),(.25,.1),(.255,.11),(.235,.11),(0,.06)],"b8733f/metal",32); R.seed(8); [ball(-.5+.2*m.sqrt(R.random())*m.cos(a),1.06+R.uniform(0,.02),.12+.2*m.sqrt(R.random())*m.sin(a),.02,.012,.014,["7c3f1e","8f4d26","6a3318"][i%3]+"/enamel",8,5) for i,a in enumerate([R.random()*m.tau for _ in range(60)])]
        for i in range(8): x=.0+(i%4)*.12; z=.06+.15*(i//4); lathe(x,.97,z,[(0,0),(.012,0),(.045,.16),(.041,.16),(0,.13)],["c8453a","f4ecd8"][i%2]+"/plain",14); [ball(x+.018*m.cos(k*2.1),1.13,z+.018*m.sin(k*2.1),.014,.011,.011,"7c3f1e/enamel",7,5) for k in range(3)]
        # Gingerbread hearts on a line at the back.
        tube([(-.8,1.72,-.33),(.8,1.72,-.33)],.005,DARK,5)
        for i in range(6):
            x=-.66+i*.264; s=.1; p=[(16*m.sin(t)**3/17*s+x,(13*m.cos(t)-5*m.cos(2*t)-2*m.cos(3*t)-m.cos(4*t))/17*s+1.58) for t in [m.tau*k/24 for k in range(24)]]; prism(p[::-1],-.345,-.325,"8a4f2b/plain"); q=[((a-x)*.84+x,(b_-1.58)*.84+1.58) for a,b_ in p]; tube([(a,b_,-.322) for a,b_ in q]+[(q[0][0],q[0][1],-.322)],.006,["fff6ea","c8352f"][i%2]+"/enamel",5); tube([(x,1.64,-.335),(x,1.72,-.335)],.003,"c8352f/cloth",5)
    huette("MANDELN",g,"2f5a3c")
def gebaeck():
    def g():
        box(-.35,.985,.14,.9,.02,.3,WHITE,.004)
        for i in range(12): x=-.72+(i%6)*.148; z=.06+.15*(i//6); k=i%3; lathe(x,.995,z,[(0,0),(.05,0),(.056,.02),(.04,.05),(0,.06)],["c9853f","8a4f2b","e0b070"][k]+"/plain",16); ball(x,1.05,z,.022,.014,.022,["fffaf0","fffaf0","c8352f"][k]+"/enamel",10,6)
        box(.45,1.1,.06,.34,.26,.3,"c8553d/enamel",.03); box(.45,1.245,.06,.36,.03,.32,STEELM,.006); [cup(.36+k*.06,1.26,.04,WHITE,.7) for k in range(4)]; lathe(.45,1.05,.23,[(0,0),(.03,0),(.03,.04),(0,.045)],STEELM,14); cup(.45,.97,.25,WHITE,.7)
        box(.8,1.02,.14,.16,.1,.14,KRAFT,.008); star(-.35,1.5,-.35,.15,"ffd98a/lamp"); star(.3,1.45,-.35,.1,"ffd98a/lamp")
    huette("KIEZ / GEBÄCK",g,"1f6a50")
def tanne():
    lathe(0,0,0,[(0,0),(.17,0),(.2,.24),(.21,.26),(.18,.26),(0,.24)],"7a2733/enamel",24); tube([(0,.2,0),(0,.5,0)],.035,"5b4630/wood",10); R.seed(12); T=7
    for j in range(T):
        y=.36+j*.2; r=.46*(1-j/T)**.85+.06; n=11
        for i in range(n):
            a=m.tau*(i+.5*(j%2))/n; p=[(.02*m.sin(a),y+.24,.02*m.cos(a)),(r*.6*m.sin(a),y+.1,r*.6*m.cos(a)),(r*m.sin(a),y-.02,r*m.cos(a))]; tube(p,.07,["2f5a3c","376a46","2a5036"][(i+j)%3]+"/cloth",6,.012); 
            if (i+j)%2==0: ball(r*.72*m.sin(a),y+.085,r*.72*m.cos(a),.05,.018,.05,SNOW,8,5)
        for i in range(5): a=m.tau*(i/5+j*.13); bulb((r+.01)*m.sin(a),y-.0,(r+.01)*m.cos(a),.017)
        for i in range(3): a=m.tau*(i/3+j*.21+.1); ball((r-.02)*m.sin(a),y-.045,(r-.02)*m.cos(a),.032,.032,.032,[GOLDM,RED][(i+j)%2],12,8)
    star(0,1.86,-.01,.1,"ffd98a/lamp")
# ---- Film crew
def kamera():
    """Camera with matte box on a dolly that runs on two rails along x."""
    for z in(-.3,.3): tube([(-1.3,.05,z),(1.3,.05,z)],.022,STEELM,10)
    for i in range(7): box(-1.2+i*.4,.018,0,.09,.035,.8,"6e4630/wood",.005)
    box(0,.15,0,.85,.05,.78,DARK,.01); [lathe_f(sx*.32,.085,sz*.3-.02,.035,.04,"1c1f21/plain",14) for sx in(-1,1) for sz in(-1,1)]; tube([(-.4,.17,-.33),(-.62,.95,-.33),(-.62,.95,.33),(-.4,.17,.33)],.018,STEELM,10)
    for a in range(3): t=m.tau*a/3+.5; tube([(.26*m.sin(t),.17,.26*m.cos(t)),(.04*m.sin(t),1.16,.04*m.cos(t))],.02,DARK,8)
    lathe(0,1.14,0,[(0,0),(.07,0),(.08,.03),(.05,.08),(0,.09)],STEELM,18); box(0,1.36,-.02,.15,.19,.36,DARK,.02); box(0,1.5,-.06,.06,.05,.24,"1c1f21/enamel",.015); box(.09,1.37,-.06,.03,.13,.2,"3b4245/enamel",.008); box(.106,1.39,-.06,.006,.06,.1,"7fc8e0/lamp",.001)
    lathe_f(0,1.36,.16,.055,.16,"1c1f21/enamel",22); lathe_f(0,1.36,.3,.065,.05,DARK,22); lathe_f(0,1.36,.351,.05,.002,"6fa0c0/enamel",22); box(0,1.47,.38,.2,.012,.1,"1c1f21/enamel",.003); [box(s*.1,1.36,.38,.008,.2,.1,"1c1f21/enamel",.002) for s in(-1,1)]
    box(-.14,1.45,-.14,.1,.07,.02,DARK,.005,.4); lathe(-.0,1.52,-.12,[(0,0),(.035,0),(.035,.03),(0,.03)],"1c1f21/enamel",14); bulb(.05,1.47,.165,.008,"ff4a3a/lamp"); tube([(0,1.24,-.1),(-.1,1.12,-.5)],.012,DARK,8)
def stuhl():
    for z in(-.2,.2): tube([(-.22,.0,z),(.2,.46,z)],.016,PINE,8); tube([(.22,.0,z),(-.2,.46,z)],.016,PINE,8)
    for s in(-1,1): box(s*.22,.47,0,.035,.03,.44,PINE,.005); box(s*.24,.56,-.17,.03,.72-.1,.035,PINE,.005); box(s*.24,.66,.0,.05,.025,.42,PINE,.006); box(s*.24,.56,.17,.03,.2,.03,PINE,.004)
    box(0,.475,0,.42,.012,.4,"23282a/cloth",.004); box(0,.8,-.17,.5,.19,.014,"23282a/cloth",.004); text("REGIE",0,.8,-.161,.085,"fff6e2/plain",.004)
    with at(0,.8,-.18,PI): text("REGIE",0,0,0,.085,"fff6e2/plain",.004)
def licht():
    for a in range(3): t=m.tau*a/3; tube([(.42*m.sin(t),.01,.42*m.cos(t)),(.03*m.sin(t),.62,.03*m.cos(t))],.013,STEELM,8); ball(.42*m.sin(t),.015,.42*m.cos(t),.022,.015,.022,DARK,8,5)
    tube([(0,.3,0),(0,2.05,0)],.016,STEELM,10)
    with at(0,2.1,.05,0,.3):
        for a,b_ in(((-.34,-.25),(.34,-.25)),((.34,-.25),(.34,.25)),((.34,.25),(-.34,.25)),((-.34,.25),(-.34,-.25))): sheet((a[0]*.25,a[1]*.25,-.15),(b_[0]*.25,b_[1]*.25,-.15),(b_[0],b_[1],.2),(a[0],a[1],.2),.012,"23282a/cloth")
        box(0,0,.185,.67,.49,.012,"fff6dc/lamp",.003); box(0,0,-.2,.18,.18,.16,DARK,.02)
    box(.1,.1,.34,.16,.16,.1,"c49a3a/cloth",.02)
def regie():
    """Monitor cart with the running picture, cables and a clapper board."""
    for x in(-.34,.34):
        for z in(-.2,.2): box(x,.5,z,.03,.98,.03,DARK,.005); lathe_f(x,.04,z-.015,.04,.03,"1c1f21/plain",12)
    for y in(.18,.56,.98): box(0,y,0,.74,.03,.48,DARK,.006)
    box(0,1.26,-.05,.62,.4,.05,"1c1f21/enamel",.012); box(0,1.26,-.024,.56,.33,.006,"27454a/lamp",.001); box(0,1.16,-.0205,.56,.12,.003,"8b5a3c/lamp",0); box(-.06,1.24,-.019,.1,.16,.003,"d9a47c/lamp",0); box(-.06,1.33,-.018,.11,.05,.003,"3a2418/lamp",0); box(.14,1.235,-.019,.06,.07,.003,"f4ecd8/lamp",0); [box(s*.26,1.26+t*.14,-.0185,.03,.004,.002,"ffffff/lamp",0) for s in(-1,1) for t in(-1,1)]
    tube([(0,1.0,-.05),(0,1.1,-.05)],.03,DARK,10); box(-.16,.65,0,.3,.14,.34,"3b4245/enamel",.01); [bulb(-.27+i*.035,.65,.172,.006,["7fe08a/lamp","ffb347/lamp"][i%2]) for i in range(6)]; box(.17,.63,.0,.26,.1,.3,"c49a3a/cloth",.02)
    tube([(.3,.2,.2),(.5,.02,.3),(.9,.012,.2),(1.1,.012,.35)],.012,"1c1f21/plain",8)
    with at(.2,1.0,.14,-.25,-.25): box(0,.1,0,.26,.18,.012,"23282a/plain",.003); text("SZENE 12",0,.12,.0075,.04,"fff6e2/plain",.002); text("KIEZ",0,.06,.0075,.035,"f2c53d/plain",.002); [box(-.11+i*.045,.205,0,.022,.03,.014,["fff6e2","23282a"][i%2]+"/plain",.001,0,0,.3) for i in range(6)]; box(0,.205,-.001,.26,.03,.012,"23282a/plain",.002)
def catering():
    for s in(-1,1): [tube([(s*.72,.0,z),(s*.72,.74,z)],.018,STEELM,8) for z in(-.28,.28)]
    box(0,.755,0,1.6,.035,.7,WHITE,.006); sheet((-.81,.776,.356),(.81,.776,.356),(.81,.3,.36),(-.81,.3,.36),.008,"f4ecd8/cloth"); text("KIEZ / KAFFEE",0,.54,.366,.13,"1f6a50/plain",.004)
    for x in(-.56,-.28): lathe(x,.773,-.06,[(0,0),(.09,0),(.095,.01),(.095,.26),(.08,.28),(.03,.29),(.03,.31),(0,.312)],STEELM,24); tube([(x,.84,.03),(x,.84,.08),(x,.82,.085)],.011,DARK,8)
    for i in range(3): [cup(-.02+i*.085,.773+.03*k,-.15) for k in range(4)]
    box(.45,.785,.05,.6,.014,.4,OAK,.004); R.seed(6)
    for i in range(12):
        x=.22+(i%4)*.15; z=-.08+.13*(i//4); lathe(x,.792,z,[(0,0),(.045,0),(.056,.02),(.045,.045),(0,.055)],["c9853f","b56f2e","8a4f2b"][i%3]+"/plain",14); 
    for i in range(4): cup(-.1+i*.08,.773,.2,WHITE,.8)
def autogramm():
    for s in(-1,1): [tube([(s*.56,.0,z),(s*.56,.74,z)],.016,DARK,8) for z in(-.22,.22)]
    box(0,.755,0,1.3,.03,.56,WAL,.006); [box(-.3+i*.012,.775+i*.0025,.06,.15,.003,.2,"fff8ea/plain",0,.06*i) for i in range(6)]; box(.12,.772,.08,.15,.004,.2,"cfe3e6/plain",0,-.1); tube([(.18,.785,.15),(.25,.785,.08)],.005,DARK,6)
    lathe(.45,.77,-.06,[(0,0),(.04,0),(.05,.12),(.045,.12),(0,.1)],WHITE,16); R.seed(1); [ball(.45+.045*m.cos(i*1.3),.93+.02*(i%2),-.06+.045*m.sin(i*1.3),.03,.028,.03,["c8453a","e0a92e","d977a5"][i%3]+"/plain",10,7) for i in range(6)]
    box(0,2.12,-.3,1.1,.34,.02,"7a2733/enamel",.008); text("AUTOGRAMME",0,2.15,-.287,.12,"fff3d2/plain",.006); text("heute im Kiez-Café",0,2.03,-.287,.07,"f2c53d/plain",.005); [tube([(s*.5,0,-.3),(s*.5,2.28,-.3)],.014,BRASSM,8) for s in(-1,1)]
    for x in(-1.,1.): lathe(x,0,.55,[(0,0),(.14,0),(.145,.015),(.03,.04),(.02,.06),(.02,.88),(.035,.9),(.035,.93),(0,.96)],BRASSM,20)
    tube(rope((-1,.88,.55),(1,.88,.55),.2),.02,"8c2f3a/cloth",10)
# ---- Coach party
def reisebus():
    """Modern touring coach, ten metres, looking towards +z."""
    C="2f5f8a/enamel"; L=10.; W=2.45; Gd="1d2c33/enamel"
    box(0,.72,0,W,.72,L,C,.12); box(0,1.28,0,W,.5,L,WHITE,.03); box(0,2.05,-.05,W-.06,1.14,L-.16,Gd,.1); box(0,2.78,-.1,W-.02,.38,L-.3,WHITE,.14)
    box(0,.33,0,W-.1,.12,L-.5,"1c1f21/plain",.02); box(0,1.02,0,W+.012,.05,L-.02,"e0a92e/enamel",.01); box(0,1.1,0,W+.012,.025,L-.02,"e0a92e/enamel",.005)
    for s in(-1,1):
        for i in range(1,7): box(s*(W/2-.024),2.05,-4.9+i*1.4,.012,1.1,.05,"0f1a1f/enamel",.002)
        for z in(-3.0,3.05):
            with at(s*(W/2-.13),.5,z,s*PI/2): lathe_f(0,0,-.13,.5,.27,"1c1f21/cloth",30); lathe_f(0,0,.142,.3,.012,STEELM,26); lathe_f(0,0,.154,.09,.03,DARK,16); [lathe_f(.2*m.cos(k*m.tau/8),.2*m.sin(k*m.tau/8),.154,.022,.01,"5f696c/metal",8) for k in range(8)]
            with at(s*(W/2+.004),.5,z,s*PI/2): tube([(.6*m.cos(PI*k/16),.6*m.sin(PI*k/16),0) for k in range(17)],.035,"1c1f21/plain",8)
        for z in(-1.5,-.1,1.3): box(s*(W/2+.004),.72,z,.01,.5,1.3,"2a567d/enamel",.004); box(s*(W/2+.012),.9,z,.012,.025,.2,STEELM,.004)
        with at(s*(W/2+.004),1.36,-.6,s*PI/2): text("KIEZ REISEN",0,0,.004,.34,"2f5f8a/plain",.01)
    # Door on the kerb side, standing open, and the front with its big window.
    for d in(-1,1): box(-W/2-.02,1.35,4.15+d*.27,.03,1.9,.5,Gd,.01); box(-W/2-.045,1.35,4.15+d*.27-.2*d,.02,1.1,.02,GOLDM,.004)
    box(0,1.95,L/2-.02,W-.2,1.5,.06,Gd,.1); box(0,1.0,L/2+.005,W-.3,.3,.03,C,.03); box(0,2.74,L/2-.13,1.5,.2,.05,"1c1f21/enamel",.01); text("STADTRUNDFAHRT",0,2.74,L/2-.1,.13,"ffc64a/lamp",.005); box(0,.48,L/2+.02,.52,.12,.02,WHITE,.004); text("K  EZ 50",0,.48,L/2+.032,.085,DARK,.003)
    for s in(-1,1):
        box(s*.88,.78,L/2+.01,.42,.2,.04,"1c1f21/enamel",.04); [lathe_f(s*.88+o,.78,L/2+.03,.07,.012,"fff6dc/lamp",18) for o in(-.1,.1)]; box(s*1.14,.78,L/2-.0,.05,.14,.04,"ff9a3c/lamp",.01); box(s*.92,1.0,-L/2-.005,.26,.34,.03,"b3262a/lamp",.02)
        tube([(s*(W/2-.1),2.7,L/2-.05),(s*(W/2+.16),2.68,L/2+.25),(s*(W/2+.17),2.45,L/2+.3)],.025,DARK,8); box(s*(W/2+.17),2.28,L/2+.3,.16,.36,.1,DARK,.04)
        tube([(s*.1,1.32,L/2+.03),(s*.72,1.5,L/2+.03)],.012,"1c1f21/plain",6)
    box(0,2.05,-L/2+.0,W-.4,.8,.05,Gd,.06); with_sign(-L/2)
def with_sign(z):
    with at(0,1.3,z-.004,PI): text("KIEZ REISEN",0,0,.004,.24,"2f5f8a/plain",.01)
def fahne():
    """Sign on a stick of the tour guide."""
    tube([(0,.9,0),(0,2.25,0)],.014,PINE,8); box(0,2.36,0,.42,.28,.02,"2f5f8a/enamel",.02); both("GRUPPE 1",2.39,.0115,.075,"fff6e2/plain"); both("KIEZ REISEN",2.29,.0115,.045,"f2c53d/plain")
def koffer():
    for x,z,w,h,d,c,t in((0,0,.42,.6,.24,"c8553d",.1),(.42,-.08,.38,.52,.22,"2f7d6b",-.15),(.8,.05,.36,.46,.22,"e0a92e",.3)):
        with at(x,0,z,t):
            box(0,.06+h/2,0,w,h,d,c+"/enamel",.05); [box(-w*.36+i*w*.18,.06+h/2,0,.012,h*.86,d+.012,c+"/enamel",.004) for i in range(5)]; [lathe_f(s*w*.36,.03,e*d*.3-.012,.03,.024,DARK,10) for s in(-1,1) for e in(-1,1)]; tube([(-w*.2,.06+h,-.04),(-w*.2,.3+h,-.04),(w*.2,.3+h,-.04),(w*.2,.06+h,-.04)],.01,STEELM,8)
def wegweiser():
    for s in(-1,1):
        with at(0,0,s*.0,0 if s>0 else PI):
            with at(0,.5,.16,0,-.3): box(0,0,0,.62,1.0,.025,"6e4630/wood",.008); box(0,.01,.01,.54,.88,.014,"23403a/plain",.002); text("KAFFEE",0,.27,.019,.13,"fff6e2/plain",.004); text("& KUCHEN",0,.12,.019,.1,"f2c53d/plain",.004); prism([(-.18,-.16),(.02,-.16),(.02,-.1),(.2,-.2),(.02,-.3),(.02,-.24),(-.18,-.24)][::-1] if s>0 else [(.18,-.16),(-.02,-.16),(-.02,-.1),(-.2,-.2),(-.02,-.3),(-.02,-.24),(.18,-.24)],.017,.023,"fff6e2/plain")
# ---- Roadworks
def absperrung(x,z,w,turn=0):
    with at(x,0,z,turn):
        for s in(-1,1): box(s*(w/2-.12),.04,0,.16,.07,.5,"c8553d/cloth",.01); box(s*(w/2-.12),.55,0,.045,1.0,.045,"8d9294/metal",.005)
        for y in(.9,.5):
            n=max(3,round(w/.22)); box(0,y,0,w,.17,.03,"f7f3ea/enamel",.006); [prism([(-w/2+w*(i+.1)/n,y-.084),(-w/2+w*(i+.55)/n,y-.084),(-w/2+w*(i+.9)/n,y+.084),(-w/2+w*(i+.45)/n,y+.084)],.0145,.0175,RED) for i in range(n)]; [prism([(-w/2+w*(i+.1)/n,y-.084),(-w/2+w*(i+.55)/n,y-.084),(-w/2+w*(i+.9)/n,y+.084),(-w/2+w*(i+.45)/n,y+.084)],-.0175,-.0145,RED) for i in range(n)]
        for s in(-1,1): box(s*(w/2-.12),1.06,0,.1,.07,.09,"e0a92e/enamel",.01); lathe_f(s*(w/2-.12),1.17,-.03,.075,.06,"ff9a3c/lamp",20); 
def huetchen(x,z): box(x,.015,z,.3,.03,.3,"1c1f21/plain",.01); lathe(x,.03,z,[(0,0),(.11,0),(.09,.14)],"e8622c/plain",20); lathe(x,.17,z,[(.09,0),(.065,.13)],"fff6ea/plain",20); lathe(x,.3,z,[(.065,0),(.03,.2),(.02,.2),(0,.19)],"e8622c/plain",20)
def baugrube():
    """Broken pavement four metres long between two fences."""
    absperrung(0,-.52,3.7); absperrung(-1.95,0,1.0,PI/2); absperrung(1.95,0,1.0,PI/2)
    R.seed(21); k=len(Z.verts); lathe(0,.004,0,[(0,0),(1.6,0),(1.5,.05),(1.05,.04),(0,.03)],"8a6f4e/cloth",28)
    for i in range(k,len(Z.verts)): q=Z.verts[i]; Z.verts[i]=Vector((q.x*1.0,q.y,q.z*.27))
    lathe(-1.42,0,.06,[(0,0),(.46,0),(.34,.18),(.18,.36),(.06,.45),(0,.46)],"d8b67a/cloth",22); tube([(-1.42,.3,.1),(-1.05,1.2,-.1)],.016,PINE,8); box(-1.46,.24,.11,.2,.28,.02,"8d9294/metal",.004,0,0,-.35)
    for i in range(22):
        x=-.3+R.uniform(0,1.3); z=R.uniform(-.25,.22); box(x,.06+R.uniform(0,.02),z,.2,.06,.1,["a39c8e","8f897c","b3ab9c"][i%3]+"/stone",.01,R.uniform(-1.5,1.5),R.uniform(-.2,.2),R.uniform(-.2,.2))
    for j in range(5): [box(1.35+(i-1)*.21,.05+j*.085,.05,.2,.08,.3,["a39c8e","8f897c","b3ab9c"][(i+j)%3]+"/stone",.01,0) for i in range(3)]
    huetchen(-1.6,.42); huetchen(1.65,.45)
def ruettler():
    """Plate compactor with its long handle."""
    box(0,.07,0,.5,.05,.62,"8d9294/metal",.012); box(0,.28,-.02,.36,.32,.42,"e0a92e/enamel",.04); box(0,.5,-.02,.24,.12,.26,DARK,.03); lathe(.0,.56,-.02,[(0,0),(.08,0),(.08,.04),(0,.05)],"c8453a/enamel",18); [tube([(s*.14,.3,-.22),(s*.17,.62,-.5),(s*.17,.98,-.82)],.016,DARK,8) for s in(-1,1)]; tube([(-.2,.98,-.82),(.2,.98,-.82)],.02,"1c1f21/plain",10); tube([(.1,.4,.18),(.1,.44,.3)],.022,"5f696c/metal",8)
def steg():
    """Flat boardwalk six metres long with one handrail towards the pit."""
    for z in(-.4,.4): box(0,.01,z,6.,.02,.1,"8a5a32/wood",.004)
    for i in range(40): box(-2.925+i*.15,.026,0,.138,.018,1.06,["c08a52","b47c46","ca965e"][i%3]+"/wood",.004)
    [box(x,.5,.56,.05,1.0,.05,PINE,.006) for x in(-2.9,-1.45,0,1.45,2.9)]; box(0,.99,.56,6.,.045,.08,PINE,.008); box(0,.55,.56,5.9,.1,.025,PINE,.006)
def umleitung():
    absperrung(0,0,1.9); tube([(0,.5,-.06),(0,2.3,-.06)],.025,"8d9294/metal",10); box(0,1.95,-.03,.95,.3,.02,"e8a52c/enamel",.01); prism([(-.44,1.82),(.28,1.82),(.45,1.95),(.28,2.08),(-.44,2.08)],-.0195,-.017,"f2b63c/plain"); text("UMLEITUNG",-.04,1.95,-.016,.11,DARK,.003); huetchen(-1.15,.1); huetchen(1.15,.1)
def lastenrad():
    """Cargo bike of the courier, looking towards +x, loaded with sacks and milk."""
    K="23282a/enamel"; C="2f7d6b/enamel"
    def wheel(x,r):
        with at(x,r,0): tube([((r-.02)*m.cos(m.tau*i/32),(r-.02)*m.sin(m.tau*i/32),0) for i in range(33)],.02,K,8); [tube([(0,0,0),((r-.03)*m.cos(a*m.tau/14),(r-.03)*m.sin(a*m.tau/14),0)],.003,STEELM,4) for a in range(14)]; lathe_f(0,0,-.03,.03,.06,STEELM,12)
    wheel(-.85,.32); wheel(1.05,.24)
    P=dict(h=(-.85,.32,0),t=(-.42,.3,0),s=(-.62,.82,0),f=(-.18,.78,0),b=(-.1,.3,0),v=(1.05,.24,0),l=(.16,.88,0))
    for a,c in("ht","hs","ts","sf","tf","tb","bf"): tube([P[a],P[c]],.02,C,10)
    tube([(-.1,.28,0),(.82,.28,0),(.98,.52,0)],.024,C,10); [tube([(.95,.5,s*.05),(1.05,.24,s*.05)],.012,STEELM,8) for s in(-1,1)]; tube([(-.18,.76,0),(-.24,1.0,0)],.016,STEELM,8); tube([(-.3,1.02,-.28),(-.22,1.03,0),(-.3,1.02,.28)],.014,STEELM,8); [tube([(-.3,1.02,s*.2),(-.36,1.02,s*.32)],.02,K,8) for s in(-1,1)]
    tube([(-.62,.8,0),(-.64,.92,0)],.014,STEELM,8); box(-.66,.95,0,.26,.055,.14,"6e4630/cloth",.02); lathe_f(-.42,.3,-.035,.09,.012,STEELM,22); [box(-.42+s*.0,.3+s*.17,s*.07,.09,.02,.08,K,.004) for s in(-1,1)]
    box(.45,.55,0,.72,.44,.52,OAK,.01); box(.45,.58,.262,.5,.16,.006,"1f6a50/plain",.001); text("KIEZKURIER",.45,.58,.267,.08,"fff6e2/plain",.003)
    with at(.45,.58,-.267,PI): box(0,0,0,.5,.16,.006,"1f6a50/plain",.001); text("KIEZKURIER",0,0,.005,.08,"fff6e2/plain",.003)
    for x,z,c in((.28,-.1,"b98a5d"),(.3,.12,"c49a68"),(.55,.0,"a97c50")): ball(x,.84,z,.13,.14,.11,c+"/cloth",16,10); ball(x,.975,z,.03,.03,.03,c+"/cloth",8,6)
    for i in range(3): lathe(.72,.77,-.14+i*.14,[(0,0),(.045,0),(.045,.14),(.025,.18),(.025,.2),(0,.2)],WHITE,16)
    tube([(-.5,.28,.05),(-.56,.01,.16)],.012,K,6)
# ---- Heat
def ventilator():
    lathe(0,0,0,[(0,0),(.22,0),(.225,.015),(.2,.03),(.03,.05),(.018,.08),(.018,1.1),(0,1.1)],DARK,28); 
    with at(0,1.25,0): 
        lathe_f(0,0,-.16,.07,.14,DARK,20)
        for r,z in((.27,.03),(.27,-.05),(.18,.06),(.09,.07)): tube([(r*m.cos(m.tau*i/32),r*m.sin(m.tau*i/32),z) for i in range(33)],.006,STEELM,6)
        for i in range(20): a=m.tau*i/20; tube([(.04*m.cos(a),.04*m.sin(a),.075),(.18*m.cos(a),.18*m.sin(a),.062),(.27*m.cos(a),.27*m.sin(a),.03),(.27*m.cos(a),.27*m.sin(a),-.05),(.1*m.cos(a),.1*m.sin(a),-.09)],.0028,STEELM,4)
        for i in range(4):
            with at(0,0,-.01,0,0,m.tau*i/4): box(.14,0,0,.2,.11,.008,"2f7d6b/enamel",.003,0,.45)
        lathe_f(0,0,-.02,.04,.05,"2f7d6b/enamel",16)
    box(0,.75,.03,.06,.12,.04,DARK,.01); [bulb(0,.72+i*.03,.052,.008,"7fe0c0/lamp") for i in range(3)]
def wasser():
    for s in(-1,1): [tube([(s*.42,.0,z),(s*.42,.74,z)],.016,OAK,8) for z in(-.18,.18)]
    box(0,.755,0,1.,.035,.48,OAK,.008); box(0,.3,0,.84,.02,.36,OAK,.005)
    for x,k in((-.28,"9fc45a"),(.0,"f2c53d")):
        lathe(x,.773,-.06,[(0,0),(.1,0),(.11,.01),(.11,.28),(.1,.3),(0,.3)],"cfe8ee/enamel",28); lathe(x,1.07,-.06,[(.105,0),(.11,.008),(.03,.04),(.02,.06),(0,.062)],STEELM,22); tube([(x,.82,.05),(x,.82,.1),(x,.8,.105)],.01,STEELM,8); [ball(x+.085*m.sin(i*1.1),.84+i*.045,-.06+.088*m.cos(i*1.1),.03,.03,.012,k+"/plain",12,7) for i in range(5)]
    for i in range(8): lathe(.2+(i%4)*.075,.773,-.1+.1*(i//4),[(0,0),(.026,0),(.032,.09),(.03,.09),(0,.02)],"dff0f4/enamel",14)
    box(.0,1.28,-.2,.8,.24,.02,"2f7d9a/enamel",.01); text("WASSER FÜR ALLE",0,1.28,-.187,.08,"fff6e2/plain",.004); [tube([(s*.36,.76,-.2),(s*.36,1.4,-.2)],.01,STEELM,8) for s in(-1,1)]
def eistafel():
    """Giant cone beside an ice chest."""
    box(.0,.43,0,1.0,.78,.56,WHITE,.04); box(0,.84,0,1.02,.05,.58,"9fd3de/enamel",.02); box(0,.45,.285,.8,.42,.006,"d977a5/plain",.002); text("EIS",0,.5,.292,.24,"fff6ea/plain",.006); text("SOLANGE ES HEISS IST",0,.32,.292,.05,"fff6ea/plain",.004)
    for i,c in enumerate(("f0c9d6","fff3cf","8a4f2b","b9dca0")): lathe(-.33+i*.22,.868,.0,[(0,0),(.085,0),(.09,.01),(.09,.03),(0,.02)],STEELM,20); ball(-.33+i*.22,.89,0,.075,.05,.075,c+"/plain",16,8)
    with at(.82,0,0): lathe(0,0,0,[(0,0),(.17,0),(.18,.02),(.16,.05),(.03,.06),(.03,.2),(0,.2)],DARK,22); lathe(0,.16,0,[(0,0),(.03,0),(.2,.68),(.19,.7),(0,.68)],"d99a4a/plain",26); [tube([(.03*m.sin(a),.18,.03*m.cos(a)),(.203*m.sin(a+.9),.84,.203*m.cos(a+.9))],.006,"b87430/plain",5) for a in [m.tau*i/9 for i in range(9)]]; ball(0,.96,0,.24,.19,.24,"d977a5/enamel",26,14); ball(.02,1.2,0,.2,.17,.2,"fff3cf/enamel",24,12); ball(0,1.42,0,.15,.13,.15,"8fd0c0/enamel",22,11); ball(.02,1.56,.02,.045,.045,.045,"c8352f/enamel",14,9)
# ---- Blackout, wedding, contest and the rest
def notstrom():
    for z in(-.26,.26): tube([(-.42,.04,z),(-.42,.62,z),(.42,.62,z),(.42,.04,z),(-.42,.04,z)],.02,DARK,10)
    box(0,.3,0,.7,.36,.42,"c8453a/enamel",.03); box(0,.52,0,.6,.12,.36,"1c1f21/enamel",.03); box(-.1,.32,.216,.3,.22,.01,"2b3033/enamel",.003); [lathe_f(-.18+i*.09,.34,.222,.026,.008,WHITE,14) for i in range(3)]; lathe_f(.24,.32,.2,.07,.03,DARK,18); bulb(-.0,.26,.225,.01,"7fe08a/lamp"); tube([(.36,.3,-.1),(.5,.34,-.1),(.5,.46,-.1)],.025,"5f696c/metal",8); [lathe_f(s*.36,.07,-.3,.07,.05,"1c1f21/plain",14) for s in(-1,1)]
    tube([(-.18,.34,.23),(-.3,.05,.45),(-.7,.012,.5),(-1.2,.012,.1),(-1.7,.012,-.3)],.013,"e0a92e/plain",8)
def windlicht():
    for x,z,h in((-.12,0,.42),(.14,.05,.3),(.02,.2,.22)):
        w=h*.48; box(x,.012,z,w,.024,w,DARK,.004); [box(x+a*(w/2-.01),h/2,z+c*(w/2-.01),.016,h,.016,DARK,.002) for a in(-1,1) for c in(-1,1)]; box(x,h,z,w+.02,.02,w+.02,DARK,.004); lathe(x,h+.01,z,[(0,0),(w*.4,0),(.02,.06),(0,.06)],DARK,4); tube([(x-.03,h+.06,z),(x,h+.13,z),(x+.03,h+.06,z)],.005,DARK,6); lathe(x,.024,z,[(0,0),(.035,0),(.035,h*.42),(0,h*.42)],"fff3dc/plain",16); ball(x,h*.42+.055,z,.012,.028,.012,"ffb347/lamp",10,8)
def hochzeit():
    """Handcart with the wedding cake, boxes and heart balloons."""
    for s in(-1,1):
        with at(0,.3,s*.4): tube([(.28*m.cos(m.tau*i/28),.28*m.sin(m.tau*i/28),0) for i in range(29)],.018,WHITE,8); [tube([(0,0,0),(.27*m.cos(a*m.tau/10),.27*m.sin(a*m.tau/10),0)],.008,WHITE,6) for a in range(10)]; lathe_f(0,0,-.03,.04,.06,GOLDM,14)
    box(0,.52,0,1.3,.06,.7,WHITE,.015); [box(0,.64,z,1.3,.18,.03,WHITE,.008) for z in(-.335,.335)]; [tube([(.64,.52,z),(1.15,.78,z)],.02,WHITE,8) for z in(-.25,.25)]; tube([(1.15,.78,-.25),(1.15,.78,.25)],.022,OAK,10); tube([(-.5,.5,0),(-.5,.02,0)],.02,WHITE,8)
    for j,(r,h) in enumerate(((.25,.16),(.18,.14),(.11,.12))): y=.55+[0,.16,.3][j]; lathe(.16,y,0,[(0,0),(r,0),(r+.004,.01),(r,h-.01),(r-.01,h),(0,h)],"fffaf2/enamel",32); [ball(.16+(r+.002)*m.cos(a),y+.012,(r+.002)*m.sin(a),.014,.013,.014,"f0c9d6/enamel",8,5) for a in [m.tau*i/(18-j*4) for i in range(18-j*4)]]
    for i in range(6): a=i*1.05; ball(.16+.06*m.cos(a),.985,.06*m.sin(a),.03,.026,.03,["d9577a","f0c9d6","fff"+"6ea"][i%3]+"/plain",10,7)
    for x,z,c in((-.42,-.12,"f0c9d6"),(-.42,.14,"cfe3e6"),(-.45,0,"fff6ea")): y=.55 if c!="fff6ea" else .71; box(x,y+.08,z,.24,.16,.24,c+"/plain",.006); box(x,y+.08,z,.03,.165,.245,GOLDM,.001); box(x,y+.08,z,.245,.165,.03,GOLDM,.001); [ball(x+s*.03,y+.18,z,.03,.018,.012,GOLDM,8,6) for s in(-1,1)]
    for x,y,z,c in((-.6,1.9,-.1,"d9577a"),(-.35,2.1,.05,"f0c9d6"),(-.75,2.2,.08,"c8352f")):
        s=.2; p=[(16*m.sin(t)**3/17*s,(13*m.cos(t)-5*m.cos(2*t)-2*m.cos(3*t)-m.cos(4*t))/17*s) for t in [m.tau*i/28 for i in range(28)]]
        with at(x,y,z):
            ring=[[(px*f,py*f,d) for px,py in p[::-1]] for f,d in((.5,-.07),(.86,-.045),(1.,0),(.86,.045),(.5,.07))]; vs=[q for r_ in ring for q in r_]; n=28; fs=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(4) for i in range(n)]; add(vs+[(0,0,-.075),(0,0,.075)],fs+[(140,(i+1)%n,i) for i in range(n)]+[(141,112+i,112+(i+1)%n) for i in range(n)],c+"/enamel")
        tube([(x,y-.2,z),(-.6,.75,0)],.003,WHITE,4)
    text("JUST MARRIED",0,.64,.354,.11,"d9577a/plain",.005)
    with at(0,.64,-.354,PI): text("JUST MARRIED",0,0,0,.11,"d9577a/plain",.005)
def jury():
    for s in(-1,1): [tube([(s*.95,.0,z),(s*.95,.74,z)],.018,DARK,8) for z in(-.24,.24)]
    box(0,.755,0,2.1,.035,.6,OAK,.008); sheet((-1.05,.775,.305),(1.05,.775,.305),(1.05,.25,.31),(-1.05,.25,.31),.008,"23403a/cloth"); text("JURY",0,.52,.316,.2,"f2c53d/plain",.005)
    for x in(-.7,0,.7):
        for o in(-.1,.02,.14): lathe(x+o,.773,.1,[(0,0),(.022,0),(.03,.045),(.028,.045),(0,.035)],WHITE,16); lathe(x+o,.81,.1,[(.0265,0),(0,.001)],"3a1d10/enamel",14)
        box(x,.776,-.08,.2,.006,.15,PAPER,.001); tube([(x+.06,.785,-.04),(x+.12,.785,-.12)],.005,"c8453a/plain",6)
    lathe(.38,.773,-.1,[(0,0),(.06,0),(.06,.03),(.02,.05),(.016,.1),(.06,.15),(.09,.25),(.095,.27),(.085,.27),(0,.18)],GOLDM,26); [tube([(.38+s*.085,1.01,-.1),(.38+s*.14,1.0,-.1),(.38+s*.13,.94,-.1),(.38+s*.07,.91,-.1)],.008,GOLDM,8) for s in(-1,1)]
    [tube([(s*1.1,0,-.42),(s*1.1,2.3,-.42)],.02,BRASSM,10) for s in(-1,1)]; box(0,2.08,-.42,2.2,.46,.016,"7a2733/cloth",.004); text("KAFFEEMEISTERSCHAFT",0,2.14,-.409,.14,"fff3d2/plain",.005); text("heute 15 Uhr",0,1.96,-.409,.09,"f2c53d/plain",.005)
def ringlicht():
    for a in range(3): t=m.tau*a/3; tube([(.3*m.sin(t),.01,.3*m.cos(t)),(.02*m.sin(t),.5,.02*m.cos(t))],.01,DARK,8)
    tube([(0,.35,0),(0,1.36,0)],.011,DARK,8); tube([(.17*m.cos(m.tau*i/36),1.52+.17*m.sin(m.tau*i/36),0) for i in range(37)],.02,"fff6dc/lamp",10); tube([(.17*m.cos(m.tau*i/36),1.52+.17*m.sin(m.tau*i/36),-.018) for i in range(37)],.02,DARK,8); box(0,1.52,0,.08,.16,.012,"1c1f21/enamel",.005); box(0,1.52,-.0065,.07,.145,.002,"7fc8e0/lamp",0); tube([(0,1.36,0),(0,1.44,0)],.012,DARK,8)
def siegel():
    lathe_f(0,0,0,.13,.006,GOLDM,40); prism([((.15 if i%2 else .138)*m.sin(PI*i/24),(.15 if i%2 else .138)*m.cos(PI*i/24)) for i in range(48)][::-1],-.002,.004,GOLDM); lathe_f(0,0,.0045,.108,.004,"1f6a50/enamel",36); text("GEPRÜFT",0,.022,.009,.042,"fff6e2/plain",.002); text("SEHR SAUBER",0,-.024,.009,.024,"f2c53d/plain",.002); [prism([(s*.02,-.12),(s*.08,-.12),(s*.1,-.24),(s*.065,-.215),(s*.035,-.24)][::-1 if s>0 else 1],-.004,.0,"c8453a/cloth") for s in(-1,1)]
def nordtafel():
    for s in(-1,1):
        with at(0,0,0,0 if s>0 else PI):
            with at(0,.56,.17,0,-.28): box(0,0,0,.68,1.12,.025,"b9c1c2/metal",.008); box(0,.0,.01,.6,1.0,.014,"2f4a63/plain",.002); text("KAFFEEWERK",0,.34,.019,.085,"fff6e2/plain",.004); text("NORD",0,.24,.019,.085,"fff6e2/plain",.004); text("WIR SUCHEN",0,.02,.019,.08,"f2c53d/plain",.004); text("DICH",0,-.12,.019,.16,"f2c53d/plain",.004); text("Mehr Lohn. Sofort.",0,-.34,.019,.05,"fff6e2/plain",.003)
jobs=dict(Limobude=limo,Waffelbude=waffel,Eigenbude=eigen,Wimpelkette=wimpel,Stehtisch=stehtisch,Punschhuette=punsch,Mandelhuette=mandeln,Gebaeckhuette=gebaeck,Tannenbaum=tanne,Filmkamera=kamera,Regiestuhl=stuhl,Filmlicht=licht,Regiewagen=regie,Catering=catering,Autogramme=autogramm,Reisebus=reisebus,Gruppenschild=fahne,Koffer=koffer,Wegweiser=wegweiser,Baugrube=baugrube,Ruettler=ruettler,Holzsteg=steg,Umleitung=umleitung,Lastenrad=lastenrad,Ventilator=ventilator,Wassertisch=wasser,Eistruhe=eistafel,Notstrom=notstrom,Windlichter=windlicht,Hochzeitswagen=hochzeit,Jurytisch=jury,Ringlicht=ringlicht,Siegel=siegel,Nordtafel=nordtafel)
if __name__=="__main__":
    for n in sys.argv[1:] or list(jobs): jobs[n](); save(n)
