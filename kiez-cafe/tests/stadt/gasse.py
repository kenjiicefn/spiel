"""Life for the depot lane and the market square: strings across the lane, cargo
bike, crates, street signs and the mosaic around the fountain. Metres.
Run: KIEZ_OUT=/tmp/barista python gasse.py [Name ...], then bausatz_import.gd."""
from laeden import *
RED,TEAL,SAND,CORN="b5553f","2d6a5f","efe2c6","dba84f"

def cable(w,sag,n=40): return [(w*(i/n-.5),-sag*4*(i/n)*(1-i/n),0) for i in range(n+1)]
def hooks(w):
    for s in(-1,1):
        ball(s*(w/2-.02),0,0,.03,.045,.045,IRON,10,6)
        tube([(s*(w/2-.03),0,0),(s*(w/2-.1),-.015,0)],.014,BRASS,7)

def wimpel(w=15.9):
    """Pennants on a cord, ends at the house walls."""
    line=cable(w,.62); tube(line,.008,"e8dcc2/cloth",5); hooks(w)
    n=36
    for i in range(n):
        t=(i+.5)/n; x=w*(t-.5); y=-.62*4*t*(1-t); lean=-.62*4*(1-2*t)/w; b=.155
        c=[RED,SAND,TEAL,CORN][i%4]+"/cloth"; h=.36
        # Folded hem over the cord, slightly turned by the wind.
        with at(x,y,0,R.uniform(-.13,.13),R.uniform(-.16,.16),lean):
            prism([(-b,.012),(-b,-.02),(0,-h),(b,-.02),(b,.012)],-.004,.004,c); box(0,0,0,2*b,.026,.02,c,.005)

def gassenlicht(w=15.9):
    """Festoon with enamel shades."""
    line=cable(w,.7); tube(line,.011,"253047/enamel",6); hooks(w)
    n=15
    for i in range(n):
        t=(i+.5)/n; x=w*(t-.5); y=-.7*4*t*(1-t)
        tube([(x,y,0),(x,y-.07,0)],.007,"253047/enamel",5)
        lathe(x,y-.19,0,[(.02,.13),(.028,.1),(.05,.085),(.135,.012),(.138,0),(.13,.004),(.04,.075),(0,.08)],TEAL+"/enamel",18)
        ball(x,y-.185,0,.042,.05,.042,"ffd890/lamp",12,8)

def wandlaterne():
    """Hexagonal lantern on a curved wall bracket, wall at z=0, front to +z."""
    D="253047/enamel"
    box(0,0,.015,.13,.46,.03,D,.012)
    for y in(-.18,.18): lathe_z(0,y,.03,.014,.012,BRASS)
    tube([(0,-.16,.03),(0,-.06,.2),(0,.16,.32),(0,.3,.46),(0,.33,.6)],.018,D,8)
    tube([(0,.14,.03),(0,.2,.12),(0,.14,.2),(0,.08,.15),(0,.12,.11)],.011,D,7)
    with at(0,-.12,.6):
        lathe(0,0,0,[(0,0),(.06,.01),(.075,.04)],D,6); lathe(0,.04,0,[(.07,0),(.112,.27)],"ffe3a6/lamp",6)
        for i in range(6): a=m.tau*i/6; tube([(.074*m.sin(a),.04,.074*m.cos(a)),(.117*m.sin(a),.315,.117*m.cos(a))],.008,D,4)
        lathe(0,.31,0,[(.132,0),(.138,.018),(.07,.085),(.05,.095),(.04,.13),(.016,.15),(0,.17)],D,6)

def westschild():
    """Enamel station sign with a double clock for the railway bridge, front towards +z."""
    D="253047/enamel"; C="f3e6cb/enamel"
    box(0,0,.09,4.4,.86,.1,D,.05); box(0,0,.145,4.22,.68,.012,C,.03); box(0,0,.152,4.12,.58,.012,TEAL+"/enamel",.024)
    text("WESTEND",0,0,.158,.44,C,.02,spacing=1.2)
    for s in(-1,1):
        for y in(-.32,.32): lathe_z(s*2.12,y,.14,.022,.02,BRASS)
        # Goosenecks lighting the board.
        tube([(s*1.2,.42,.09),(s*1.2,.66,.16),(s*1.2,.72,.42),(s*1.2,.64,.52)],.018,D,8); lathe(s*1.2,.52,.54,[(.02,.13),(.05,.1),(.15,.01),(.152,0),(.13,.004),(.04,.08),(0,.085)],D,20); ball(s*1.2,.535,.54,.045,.04,.045,"ffd890/lamp",12,8)
        # Troughs of geraniums along the girder.
        box(s*4.6,.52,.2,3.2,.24,.3,"5b4636/wood",.02)
        for i in range(46):
            x=s*4.6+R.uniform(-1.52,1.52); y=R.uniform(.64,.86); z=R.uniform(.08,.36)
            for j in range(3): a=R.uniform(0,m.tau); ball(x+.07*m.cos(a),y+R.uniform(-.06,.02),z+.07*m.sin(a),.07,.02,.05,R.choice(["41692f/leaf","4f7d37/leaf","355a2a/leaf"]),7,4)
            for j in range(4): ball(x+R.uniform(-.045,.045),y+.06+R.uniform(-.02,.03),z+R.uniform(-.045,.045),.034,.028,.034,["c8442f/leaf","d9593a/leaf","e58a9a/leaf"][i%3],7,5)
    with at(0,1.02,.1):
        box(0,-.42,0,.16,.3,.1,D,.01); lathe_z(0,0,-.02,.46,.2,D); lathe_z(0,0,.18,.4,.012,C)
        for i in range(12):
            with at(0,0,.196,0,0,m.tau*i/12): box(0,.33,0,.05 if i%3==0 else .024,.075,.01,"1d2527/enamel",.002)
        for a,l,w in((1.05,.21,.036),(-.62,.3,.024)):
            with at(0,0,.206,0,0,a): box(0,l/2-.03,0,w,l,.01,"1d2527/enamel",.003)
        lathe_z(0,0,.2,.03,.02,BRASS)

def ampelkorb():
    """Two flower baskets on a wrought collar for the street lamps, collar at the origin."""
    I="253047/enamel"; lathe(0,-.03,0,[(.05,0),(.085,.004),(.085,.056),(.05,.06)],I,18)
    for s in(-1,1):
        tube([(s*.07,0,0),(s*.28,.1,0),(s*.44,.06,0),(s*.44,-.02,0)],.013,I,7)
        for i in range(3): a=m.tau*i/3; tube([(s*.44,-.02,0),(s*.44+.17*m.cos(a),-.3,.17*m.sin(a))],.004,I,4)
        lathe(s*.44,-.47,0,[(0,0),(.08,.012),(.15,.08),(.18,.17),(.17,.18),(0,.17)],"6b4a2f/wood",20)
        for i in range(70):
            a=R.uniform(0,m.tau); r=.21*m.sqrt(R.random()); drop=R.uniform(0,.26) if r>.15 else 0
            x,y,z=s*.44+r*m.cos(a)*1.1,-.27+.1*(1-r/.21)-drop,r*m.sin(a)*1.1
            ball(x,y,z,.05,.022,.042,R.choice(["41692f/leaf","4f7d37/leaf","5f8a3c/leaf"]),5,3)
            if i%2: ball(x+.02*m.cos(a),y+.035,z+.02*m.sin(a),.027,.022,.027,R.choice(["d9593a/leaf","e58a9a/leaf","f3c04e/leaf","f3e6cb/leaf"]),5,3)

def lastenrad():
    """Cargo bike along x, box in front, on its stand."""
    G="T/enamel"; W=(-.72,.33); F=(1.12,.25); P=lambda q,z=0:(q[0],q[1],z)
    for (hx,hy),r in((W,.31),(F,.23)):
        tube([(hx+r*m.cos(m.tau*i/28),hy+r*m.sin(m.tau*i/28),0) for i in range(29)],.024,"1c2022/cloth",7,caps=False)
        tube([(hx+(r-.028)*m.cos(m.tau*i/28),hy+(r-.028)*m.sin(m.tau*i/28),0) for i in range(29)],.012,STEEL,5,caps=False)
        for i in range(14): a=m.tau*i/14; tube([(hx,hy,.018*(-1)**i),(hx+(r-.03)*m.cos(a),hy+(r-.03)*m.sin(a),0)],.0025,STEEL,3,caps=False)
        tube([(hx,hy,-.07),(hx,hy,.07)],.024,STEEL,10)
        tube([(hx+(r+.045)*m.cos(a),hy+(r+.045)*m.sin(a),0) for a in[m.pi*(.12+.8*i/12) for i in range(13)]],.018,G,6)
    seat=(-.42,.84); ped=(-.27,.3); head=(.2,.83)
    for a,c in((ped,seat),(ped,(.2,.62)),((-.41,.76),(.2,.75))): tube([P(a),P(c)],.022,G,10)
    for s in(-1,1): tube([P(W,s*.05),P(ped,s*.03)],.012,G,7); tube([P(W,s*.05),P((-.41,.76),s*.015)],.011,G,7); tube([P(ped,s*.03),(.1,.2,s*.2),(.95,.2,s*.2),P(F,s*.06)],.018,G,8)
    tube([(.2,.55,0),(.2,1.02,0)],.02,G,9); tube([P(seat),(-.44,.93,0)],.013,STEEL,8)
    ball(-.46,.95,0,.14,.036,.085,"643e2a/cloth",14,7); ball(-.33,.953,0,.1,.024,.032,"643e2a/cloth",10,5)
    tube([(.05,1.07,-.29),(.15,1.05,-.2),(.2,1.02,0),(.15,1.05,.2),(.05,1.07,.29)],.012,STEEL,8)
    for s in(-1,1): tube([(.05,1.07,s*.29),(-.05,1.075,s*.31)],.018,"643e2a/cloth",8)
    lathe_z(ped[0],ped[1],.03,.085,.012,STEEL); tube([P(ped,.05),(-.19,.17,.06)],.01,STEEL,6); box(-.18,.16,.1,.09,.018,.07,"222729/cloth",.004); tube([P(ped,-.03),(-.35,.43,-.06)],.01,STEEL,6); box(-.36,.44,-.1,.09,.018,.07,"222729/cloth",.004)
    # Wooden box with slats, frame and a load of loaves, leeks and flowers.
    x0,x1,z1=.3,.98,.31
    box(.64,.25,0,.7,.024,.62,OAK,.004)
    for i in range(4):
        y=.31+i*.093
        for s in(-1,1): box(.64,y,s*z1,.7,.085,.018,shade("b38354",R.uniform(.9,1.05))+"/wood",.005); box([x0,x1][s>0],y,0,.018,.085,.61,shade("b38354",R.uniform(.9,1.05))+"/wood",.005)
    for x in(x0,x1):
        for s in(-1,1): box(x,.45,s*(z1+.004),.045,.41,.045,IRON,.008)
    box(.64,.45,z1+.016,.36,.17,.012,TEAL+"/enamel",.02); say("KIEZ",.64,.45,z1+.0225,.13)
    box(.64,.45,-z1-.016,.36,.17,.012,TEAL+"/enamel",.02); say("KIEZ",.64,.45,-z1-.0225,.13,PI)
    for i in range(5): ball(.4+.02*i,.62+.02*(i%2),-.2+i*.055,.05,.2,.045,"c98a45/leaf",10,8)
    for i in range(6): a=R.uniform(-.4,.4); tube([(.6+i*.025,.42,.1),(.6+i*.03,.75,.1+a*.2)],.017,"dfe7bd/leaf",7,end=.014); blade((.6+i*.03,.75,.1+a*.2),i*1.1,.4,.2,.05,"3f7a45/leaf")
    for i in range(12): bloom(.83+R.uniform(-.09,.09),R.uniform(.66,.82),R.uniform(-.2,.2),["d9563e","efb63f","e79ab0"][i%3])
    # Stand.
    for s in(-1,1): tube([(.02,.2,s*.18),(-.02,.01,s*.27)],.013,STEEL,7)
def bloom(x,y,z,c):
    tube([(x,.4,z),(x,y,z)],.005,"486a34/leaf",4)
    for k in range(6): a=k*m.tau/6; ball(x+.026*m.cos(a),y+.006,z+.026*m.sin(a),.022,.009,.022,c+"/leaf",7,4)
    ball(x,y+.012,z,.014,.01,.014,"6d4422/leaf",7,4)

def kiste(x,y,z,turn=0,w=.52,d=.36,h=.25,c="b98d5c"):
    with at(x,y,z,turn):
        for i in range(5): box(0,.012,-d/2+.045+i*(d-.09)/4,w-.02,.016,.06,shade(c,.86)+"/wood",.004)
        for s in(-1,1):
            for i in range(3): box(0,.05+i*.083,s*d/2,w,.066,.014,shade(c,R.uniform(.9,1.07))+"/wood",.004); box(s*(w/2-.007),.05+i*.083,0,.014,.066,d-.014,shade(c,R.uniform(.9,1.07))+"/wood",.004)
            for q in(-1,1): box(s*(w/2-.03),h/2,q*(d/2-.022),.035,h,.03,shade(c,.8)+"/wood",.005)
def frucht(x,y,z,turn,c,r=.045,w=.44,d=.28):
    with at(x,y,z,turn):
        box(0,.1,0,w,.12,d,shade(c,.55)+"/leaf",0)
        nx,nz=int(w/(r*2)),int(d/(r*2))
        for i in range(nx):
            for j in range(nz): u,v=-w/2+r+i*(w-2*r)/(nx-1),-d/2+r+j*(d-2*r)/(nz-1); ball(u,.185+R.uniform(0,.016),v,r,r*.95,r,shade(c,R.uniform(.88,1.1))+"/leaf",10,7); tube([(u,.185+r*.9,v),(u+.004,.2+r*1.1,v)],.003,"5a4228/wood",4)
def kistenstapel(k):
    """Fruit and herb crates in front of the shops, front at +z."""
    if k==0:
        kiste(0,0,0); kiste(.02,.26,0,.05); frucht(.02,.26,0,.05,"c8442f"); kiste(.6,0,.02,-.12); frucht(.6,0,.02,-.12,"e39a34",.05)
        kiste(-.6,0,0,.1,h=.25); 
        with at(-.6,.1,0): leafs(0,0,0,44,.2,.1,["2f5a30","45733a","6c8f45"],1.1)
    else:
        for y in(0,.26,.52): kiste(-.3,y,0,R.uniform(-.09,.09),c="9f7a4e")
        with at(-.3,.6,0): leafs(0,0,0,40,.2,.09,["6f8f56","8fa36a","4c7440"],1.2)
        kiste(.32,0,.03,.14); frucht(.32,0,.03,.14,"7d9b3c",.046)
        with at(.86,0,0): pot(.17,.34); leafs(0,.32,0,34,.24,.12,["29472a","45733a","638043"],1.3)

def klappschild(k):
    """Folding street sign, readable from both sides along z."""
    words=[["HEUTE FRISCH","BLUMEN","& KRÄUTER"],["OFFENES","ATELIER","SO 11 – 17"]][k]; tone=[TEAL,RED][k]
    for s in(-1,1):
        turn=0 if s>0 else PI
        with at(0,0,0,turn):
            with at(0,.52,.17,0,-.19):
                box(0,0,0,.62,1.,.026,"8a5a36/wood",.008); box(0,.02,.014,.53,.86,.008,"23312f/enamel",.004)
                for q in(-1,1): box(q*.285,-.54,0,.04,.1,.026,"8a5a36/wood",.006)
                box(0,.33,.021,.46,.14,.008,tone+"/enamel",.01); say(words[0],0,.33,.0265,.062); say(words[1],0,.13,.0195,.115); say(words[2],0,-.02,.0195,.075,0,"f0c879/enamel")
                if k==0:
                    for i in range(3):
                        x=-.12+i*.12; tube([(x*.4,-.34,.02),(x,-.2,.02)],.005,"7fae6b/enamel",5)
                        for q in range(5): a=q*m.tau/5; ball(x+.026*m.cos(a),-.19+.026*m.sin(a),.02,.02,.02,.006,["e88a6a","f0c879","e8b7c6"][i]+"/enamel",8,5)
                        ball(x,-.19,.024,.012,.012,.006,"fff3dd/enamel",8,5)
                else:
                    ball(0,-.24,.02,.13,.09,.006,"e8d8b8/enamel",20,7)
                    for i in range(5): a=.5+i*.75; ball(.08*m.cos(a),-.24+.052*m.sin(a),.026,.019,.019,.005,["d9563e","efb63f","5d9c8a","4d77a3","8c5a86"][i]+"/enamel",10,5)
    tube([(-.27,1.0,0),(.27,1.0,0)],.014,BRASS,8)

def sett(r0,r1,a0,a1,c,top=.009):
    """One wedge-shaped stone with a worn edge, no underside."""
    g=.006; e=.012; q=lambda r,a,y:(r*m.cos(a),y,r*m.sin(a)); f=lambda i:(i*g/((r0+r1)/2))
    lo=[q(r0+g,a0+f(1),-.03),q(r1-g,a0+f(1),-.03),q(r1-g,a1-f(1),-.03),q(r0+g,a1-f(1),-.03)]
    d=e/((r0+r1)/2); mid=[(p[0],top-.006,p[2]) for p in lo]
    hi=[q(r0+g+e,a0+f(1)+d,top),q(r1-g-e,a0+f(1)+d,top),q(r1-g-e,a1-f(1)-d,top),q(r0+g+e,a1-f(1)-d,top)]
    fs=[(8,11,10,9)]
    for i in range(4): j=(i+1)%4; fs+=[(i,i+4,j+4,j),(i+4,i+8,j+8,j+4)]
    add(lo+mid+hi,fs,c+"/stone")
def mosaik():
    """Sunburst of small setts around the fountain, inner radius 2.72."""
    rings=[2.72+.15*i for i in range(15)]; inner,outer=rings[0],rings[-1]
    lathe(0,-.028,0,[(inner-.04,0),(outer+.05,0),(outer+.05,.022),(inner-.04,.022)],"6f665a/stone",96)
    for i,(r0,r1) in enumerate(zip(rings,rings[1:])):
        n=round((r0+r1)*PI/.158/16)*16; mid=(r0+r1)/2
        for k in range(n):
            a0,a1=m.tau*k/n,m.tau*(k+1)/n; a=(a0+a1)/2
            t=(mid-inner)/(outer-inner)
            # Sixteen rays that narrow towards the rim, framed by two bands.
            u=abs((a/m.tau*16)%1-.5)*2; long=int(a/m.tau*16)%2==0
            if i in(0,13): c="4b5a5a"
            elif i==12 or i==1: c="e3d6bb"
            elif u<(1-t)*(1. if long else .72): c="a8523d" if long else "3f6f69"
            else: c="cbbca2"
            sett(r0,r1,a0,a1,shade(c,R.choice((.88,.93,.98,1.03,1.08))))

def kurierdach():
    """Roof of the café's own van: rack, crates, bread basket and a big cup.
    +x is forward, the roof sheet of the van lies at y=2.09."""
    Y=2.1; ST="8d9699/metal"; OAK="a8753f/wood"; INKT="233230/enamel"
    for s in(-1,1):
        tube([(.85,Y+.0,s*.6),(.85,Y+.13,s*.6),(-2.15,Y+.13,s*.6),(-2.15,Y,s*.6)],.02,INKT,8); tube([(-.45,Y+.13,s*.6),(-.45,Y+.34,s*.6),(-2.12,Y+.34,s*.6),(-2.12,Y+.13,s*.6)],.016,INKT,8)
        for x in(-1.65,-.95,-.1,.4): tube([(x,Y-.02,s*.6),(x,Y+.13,s*.6)],.018,INKT,8); box(x,Y+.005,s*.6,.1,.03,.09,INKT,.008)
    for i in range(9): box(.72-i*.34,Y+.12,0,.035,.03,1.2,INKT,.006)
    tube([(-2.12,Y+.34,-.6),(-2.12,Y+.34,.6)],.016,INKT,8)
    # Three crates with bean bags, milk cans and bread.
    def crate(x,z,l,d,h):
        for s in(-1,1):
            for j in range(3): box(x,Y+.19+j*h/3,z+s*d/2,l,h/3-.02,.018,OAK,.004); box(x+s*l/2,Y+.19+j*h/3,z,.018,h/3-.02,d,OAK,.004)
            for q in(-1,1): box(x+s*(l/2-.025),Y+.14+h/2,z+q*(d/2-.025),.04,h,.04,"7f5630/wood",.004)
        box(x,Y+.15,z,l-.02,.02,d-.02,OAK,.003)
    crate(-.85,-.27,.62,.46,.26); crate(-.85,.27,.62,.46,.26); crate(-1.65,0,.72,.98,.26)
    for i in range(4): box(-1.07+.15*i,Y+.34,-.27+.02*(i%2),.13,.34,.3,["2c5b50","b98a55","2c5b50","d8c39a"][i]+"/cloth",.035,0,0,.06*(i%2-.5)); box(-1.07+.15*i,Y+.5,-.27,.1,.03,.24,"efe3c8/cloth",.008)
    for i in range(3): lathe(-1.02+i*.18,Y+.16,.27,[(0,0),(.075,0),(.078,.02),(.078,.24),(.05,.3),(.05,.34),(.06,.345),(.06,.37),(0,.375)],"b9c2c4/metal",18); tube([(-1.08+i*.18,Y+.42,.27),(-1.02+i*.18,Y+.58,.27),(-.96+i*.18,Y+.42,.27)],.008,ST,6)
    for i in range(7):
        a=.5*((i*3)%4-1.5); x=-1.9+.25*(i%3); z=-.3+.3*(i//3)+.06*(i%2)
        with at(x,Y+.37+.05*(i%2),z,a): lathe_x(0,0,0,.3,.07,["c98a45","b87436","d79c58"][i%3]+"/plaster")
    # The cup that everybody recognises.
    with at(.28,Y+.16,0):
        lathe(0,0,0,[(0,0),(.3,0),(.43,.05),(.45,.07),(.43,.075),(.28,.03),(0,.03)],"f6efe0/enamel",40); lathe(0,.055,0,[(.405,0),(.425,.006),(.43,.014),(.41,.008)],"2c5b50/enamel",40)
        lathe(0,.03,0,[(0,0),(.15,0),(.17,.03),(.25,.16),(.3,.34),(.315,.52),(.3,.525),(.285,.47),(0,.47)],"f6efe0/enamel",40)
        lathe(0,.33,0,[(.296,0),(.3035,.01),(.3115,.1),(.307,.11)],"2c5b50/enamel",40)
        lathe(0,.505,0,[(.287,0),(0,.004)],"6a3f22/plaster",36); lathe(0,.512,0,[(.2,0),(0,.003)],"c48a55/plaster",30)
        for i in range(3): lathe(.07-i*.07,.5165,0,[(.085-.018*i,0),(0,.002)],"f3e2c6/plaster",18)
        for s in(-1,): tube([(.0,.42,s*.3),(.0,.44,s*.44),(.0,.3,s*.49),(.0,.17,s*.4),(.0,.16,s*.25)],.034,"f6efe0/enamel",12)
        # Steam as three bent ribbons.
        for k in(-1,0,1): tube([(k*.09,.56,k*.06),(k*.09+.04,.68,k*.06),(k*.09-.04,.8,k*.06),(k*.09+.03,.92+.05*(k==0),k*.06)],.022,"dfe9e6/plaster",8,.006)
    for s in(-1,1): tube([(.28+.3*s,Y+.13,-.35),(.28+.3*s,Y+.19,0),(.28+.3*s,Y+.13,.35)],.012,INKT,6)
def lathe_x(x,y,z,l,r,c):
    """Loaf lying along x."""
    with at(x,y,z,0,0,-m.pi/2): lathe(0,-l/2,0,[(0,0),(r*.55,.015),(r*.95,l*.2),(r,l*.5),(r*.95,l*.8),(r*.55,l-.015),(0,l)],c,14)

jobs={"Kurierdach":kurierdach,"Wandlaterne":wandlaterne,"Westschild":westschild,"Ampelkorb":ampelkorb,"Wimpelkette":wimpel,"Gassenlicht":gassenlicht,"Lastenrad":lastenrad,"Kistenstapel0":lambda:kistenstapel(0),"Kistenstapel1":lambda:kistenstapel(1),"Klappschild0":lambda:klappschild(0),"Klappschild1":lambda:klappschild(1),"Mosaik":mosaik}
if __name__=="__main__":
    names=sys.argv[1:] or list(jobs)
    if names==["list"]: print(" ".join(jobs)); sys.exit()
    for n in names: R.seed(sum(map(ord,n))); jobs[n](); save(n)
