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

def knob(x,y,z,r,c,n=12): ball(x,y,z,r,r,r,c,n,max(4,n//2))
def hofseite():
    """Alley side of the market halls, 9.4 m, wall face at z=0 looking to +z."""
    Q=random.Random(12); stone="b7aa95/stone"; brick="9c5843"
    # Plinth of split stone and a moulded course under the eaves.
    x=-4.72
    while x<4.68:
        w=min(Q.uniform(.44,.78),4.72-x); w=4.72-x if 4.72-x-w<.2 else w
        box(x+w/2,.15,.03,w-.012,.3,.07,shade("b7aa95",Q.choice((.94,1.,1.06)))+"/stone",.012); x+=w
    box(0,.325,.035,9.46,.05,.1,stone,.012); box(0,3.62,.035,9.46,.07,.09,stone,.014); box(0,3.68,.05,9.46,.05,.13,stone,.014)
    # Brick piers between five bays.
    for k in range(6):
        X=-4.62+k*1.848
        for r in range(36):
            y=.395+r*.0885
            for q in((-.08,.08) if r%2 else (0,)): box(X+q,y,.028,(.148 if r%2 else .308),.078,.062,shade(brick,Q.choice((.9,.97,1.03,1.1)))+"/brick",.005)
        box(X,3.56,.04,.4,.07,.1,stone,.012)
    bay=[-3.696+k*1.848 for k in range(5)]
    def arch(X,c,top=2.55,w=1.1):
        # Blind arch: recessed face framed by standing bricks.
        prism([(X-w/2,.36),(X+w/2,.36)]+[(X+w/2*m.cos(a),top-w/2+w/2*m.sin(a)) for a in[PI*j/18 for j in range(19)]],0,.012,c)
        for j in range(19):
            a=PI*j/18; box(X+(w/2+.07)*m.cos(a),top-w/2+(w/2+.07)*m.sin(a),.022,.15,.082,.05,shade(brick,Q.choice((.92,1.,1.08)))+"/brick",.005,roll=a)
        for e in(-1,1):
            for r in range(int((top-w/2-.4)/.0885)): box(X+e*(w/2+.07),.44+r*.0885,.022,.15,.078,.05,shade(brick,Q.choice((.92,1.,1.08)))+"/brick",.005)
    # Bay 1 and 5: arches, one with a faded painting of the roastery, one with a trellis.
    arch(bay[0],"35594f/plaster"); X=bay[0]
    lathe_z(X,1.72,.0125,.4,.003,"d9a24f/plaster")
    prism([(X-.27,1.79),(X-.19,1.42),(X+.19,1.42),(X+.27,1.79)],.016,.02,"efe4cc/plaster")
    tube([(X+.25,1.73,.018),(X+.37,1.71,.018),(X+.36,1.57,.018),(X+.215,1.53,.018)],.018,"efe4cc/plaster",6); box(X,1.37,.018,.62,.035,.004,"efe4cc/plaster",0)
    for q in(-1,0,1): tube([(X+q*.11,1.85,.018),(X+q*.11+.035,1.92,.018),(X+q*.11-.03,2.0,.018),(X+q*.11+.01,2.08,.018)],.011,"efe4cc/plaster",5)
    for e in(-1,1):
        for j in range(4): a=.35+j*.32; ball(X+e*.45*m.sin(a),1.06-.1*m.cos(a*2)+.02*j,.014,.055,.024,.003,"c2b98c/plaster",8,4)
    arch(bay[4],"cdbf9f/plaster"); X=bay[4]
    for j in range(5): rod((X-.44+j*.22,.42,.05),(X-.44+j*.22,2.15+.22*(j in(1,2,3))+.07*(j==2),.05),.011,"6f4d31/wood",6)
    for j in range(6): rod((X-.5,.62+j*.3,.062),(X+.5,.62+j*.3,.062),.009,"6f4d31/wood",6)
    box(X,.15,.2,1.12,.3,.3,"8a5f3c/wood",.014); box(X,.305,.2,1.04,.02,.23,SOIL,0)
    for j in range(5):
        x=X-.42+j*.21; pts=[(x,.3,.17)]
        for n in range(1,8): pts.append((X+max(-.48,min(.48,x-X+.12*m.sin(n*1.3+j*2)+(.02*n if j>2 else -.02*n))),.3+n*.27+Q.uniform(-.04,.04),.075))
        tube(pts,.009,"6b5a34/wood",5,end=.004)
        for a,b in zip(pts,pts[1:]):
            for q in range(5):
                f=(q+Q.random())/5; p=[a[i]+(b[i]-a[i])*f for i in range(3)]; w=Q.uniform(.045,.075)
                with at(p[0]+Q.uniform(-.09,.09),p[1],p[2]+Q.uniform(.01,.05),Q.uniform(-.7,.7),0,Q.uniform(-1.2,1.2)): add([(0,-w,0),(w*.72,-.15*w,.012),(0,w,.004),(-w*.72,-.15*w,.012),(0,-w,-.003),(w*.72,-.15*w,.009),(0,w,.001),(-w*.72,-.15*w,.009)],[(0,1,2),(0,2,3),(6,5,4),(7,6,4)],Q.choice(["4f7c3c","6a9443","3f6a3a","b0603a","c98a3a"])+"/leaf")
    # Bay 2 and 4: barred windows with a warm light behind ribbed panes.
    for X in(bay[1],bay[3]):
        box(X,2.2,.008,1.06,.96,.016,"ffdca0/lamp",0)
        for j in range(5): box(X-.424+j*.212,2.2,.022,.2,.94,.012,"e6c98f/plaster" if j%2 else "efd6a2/plaster",.003)
        for q in(-1,1): box(X+q*.57,2.2,.04,.1,1.12,.09,stone,.012); box(X,2.2+q*.53,.045,1.28,.1,.1+.05*(q<0),stone,.012)
        for j in range(6): rod((X-.42+j*.168,1.7,.085),(X-.42+j*.168,2.7,.085),.011,IRON,7)
        for y in(1.95,2.45): box(X,y,.085,1.04,.03,.012,IRON,.002)
    # Below them: post boxes of the traders and a bench of crates.
    X=bay[1]
    for j in range(3):
        c=["2f6f66","b9573f","d2a14a"][j]; box(X-.36+j*.36,1.18,.07,.31,.4,.13,c+"/enamel",.014); box(X-.36+j*.36,1.31,.138,.21,.02,.008,IRON,0); box(X-.36+j*.36,1.17,.137,.16,.055,.006,"efe4cc/enamel",.002); knob(X-.25+j*.36,1.06,.138,.011,BRASS,8)
    X=bay[3]
    for j,(w,h) in enumerate(((.5,.3),(.46,.28))): kiste(X-.25+j*.53,.0,.3,.06-.14*j,w,.36,h)
    # Bay 3: meter cupboard, gas pipe with tap, lamp on a bracket.
    X=bay[2]; box(X-.16,1.24,.08,.66,.92,.15,"7d8a84/enamel",.016)
    for q in(-1,1): box(X-.16+q*.162,1.24,.158,.305,.85,.01,"88958f/enamel",.006); [box(X-.16+q*.162,1.5+e*.035,.165,.2,.012,.004,IRON,0) for e in range(4)]
    knob(X-.13,1.2,.168,.014,BRASS,8); prism([(X-.39,1.02),(X-.25,1.02),(X-.32,1.14)],.163,.166,"e7b73a/enamel")
    tube([(X+.42,.02,.07),(X+.42,1.5,.07),(X+.42,1.62,.07),(X+.3,1.72,.07),(X-.16,1.74,.07),(X-.16,1.7,.07)],.024,"c9a13c/metal",10)
    for y in(.55,1.25): box(X+.42,y,.05,.1,.04,.06,IRON,.006)
    lathe_z(X+.42,.95,.09,.035,.03,BRASS); box(X+.42,.95,.125,.13,.022,.014,"b23a2c/enamel",.004)
    tube([(X,2.72,.02),(X,2.84,.06),(X,2.9,.2),(X,2.86,.34),(X,2.78,.36)],.014,IRON,8); lathe_z(X,2.72,.0,.06,.02,IRON)
    lathe(X,2.58,.36,[(.15,0),(.145,.01),(.06,.11),(.025,.14),(.025,.2),(0,.2),(0,.13),(.05,.1),(.135,.006)],"2f6f66/enamel",24); ball(X,2.6,.36,.055,.06,.055,"ffe3ae/lamp",14,8)
    # Rain pipe at the far pier.
    tube([(4.62,3.6,.11),(4.62,.25,.11),(4.62,.13,.15),(4.62,.07,.23)],.042,"8f6a4c/metal",12)
    for y in(.9,2.,3.1): lathe(4.62,y-.02,.11,[(0,0),(.055,0),(.055,.04),(0,.04)],"6f5038/metal",14)
# ------------------------------------------------------------ winter on the market square
ICE="8fcfe6/enamel"; SNOW="f6f9fc/plaster"; FIR=["184638","2c593a","3a6b45"]
def schneerand(r0,r1,y,h,seed,n=96):
    """Cushion of snow on a round rim, thicker and thinner along the way."""
    vs=[];fs=[];prof=[(0,0),(.12,.55),(.35,.95),(.62,1),(.88,.6),(1,0)]; k=len(prof)
    for i in range(n):
        a=m.tau*i/n; u=h*(.72+.3*m.sin(a*3+seed)+.2*m.sin(a*7+seed*2)+.1*m.sin(a*17)); d=.02*m.sin(a*9+seed)
        for q,(t,e) in enumerate(prof): r=r0+(r1-r0)*t+(d if q>3 else 0); vs.append((r*m.sin(a),y+e*u,r*m.cos(a)))
    for i in range(n):
        for q in range(k): a,b=i*k+q,i*k+(q+1)%k; c,d=((i+1)%n)*k+(q+1)%k,((i+1)%n)*k+q; fs.append((a,d,c,b))
    add(vs,fs,SNOW)
def eisbrunnen():
    """Frozen market fountain: ice in both bowls, icicles, snow on the rims and a garland with lights. Origin at its foot."""
    lathe(0,.514,0,[(2.52,0),(2.5,.012),(1.6,.02),(.5,.016),(0,.016)],ICE,64); lathe(0,1.625,0,[(1.04,0),(1.02,.012),(.5,.03),(0,.03)],ICE,48)
    for i in range(11):
        a=i*2.4; r=.75+.13*i; p=[(r*m.sin(a),.5375,r*m.cos(a))]
        for j in range(5): a+=R.uniform(-.13,.2); r=min(2.4,max(.6,r+R.uniform(-.16,.2))); p.append((r*m.sin(a),.5375,r*m.cos(a)))
        tube(p,.004,"f6fbfd/enamel",4)
    for i in range(7):
        a=i*2.1+.4; r=R.uniform(.8,2.2); ball(r*m.sin(a),.53,r*m.cos(a),R.uniform(.25,.5),.05,R.uniform(.16,.3),SNOW,18,6)
    schneerand(2.5,2.8,.572,.075,1); schneerand(1.03,1.2,1.612,.05,4,64); ball(0,2.055,0,.15,.07,.15,SNOW,18,8); ball(.02,1.75,0,.3,.05,.28,SNOW,20,7)
    for i in range(72):
        a=m.tau*i/72+R.uniform(-.03,.03); r=1.17-R.uniform(0,.05); l=R.uniform(.07,.2)+(.3 if i%9==0 else .12 if i%4==1 else 0); y=1.53
        x,z=r*m.sin(a),r*m.cos(a); tube([(x,y+.05,z),(x,y-l*.35,z),(x,y-l*.75,z),(x,y-l,z)],.016+.02*l,ICE,7,end=.0015); ball(x,y+.03,z,.024,.03,.024,ICE,7,4)
    # Frozen water around the column.
    for i in range(16):
        a=m.tau*i/16; r=.36+.05*(i%2); tube([(r*m.sin(a),1.16,r*m.cos(a)),(r*.97*m.sin(a),.95,r*.97*m.cos(a)),(r*1.06*m.sin(a),.72,r*1.06*m.cos(a)),(r*1.3*m.sin(a),.54,r*1.3*m.cos(a))],.04,ICE,8,end=.07)
    n=252; arcs=7; g=lambda t:(2.86*m.sin(t),.47-.15*abs(m.sin(arcs*t)),2.86*m.cos(t))
    tube([g(m.tau*i/n) for i in range(n+1)],.032,"1d4a32/leaf",6)
    for i in range(n*3):
        t=m.tau*(i+.5)/(n*3); x,y,z=g(t); o=(m.sin(t),m.cos(t))
        for k in range(3):
            q=-1.2+i*2.4%.8+k*1.2; l=.1*m.cos(q)*.9+.012; e=R.uniform(-.06,.06); tube([(x,y,z),(x+o[0]*l+o[1]*e,y+.1*m.sin(q),z+o[1]*l-o[0]*e)],.011,FIR[(i+k)%3]+"/cloth",3,end=.003,caps=False)
    for i in range(84):
        t=m.tau*(i+.5)/84; x,y,z=g(t); ball(x+.085*m.sin(t),y-.03,z+.085*m.cos(t),.02,.026,.02,"ffdd93/lamp",7,5)
    for i in range(arcs*2):
        t=m.pi*i/arcs; x,y,z=g(t); o=(m.sin(t),m.cos(t)); w=(o[1],-o[0]); x+=.1*o[0]; z+=.1*o[1]; c="b23a45/enamel"
        ball(x,y,z,.035,.035,.035,c,10,6)
        for e in(-1,1): ball(x+w[0]*e*.075,y+.02,z+w[1]*e*.075,.06,.045,.06,c,12,7); tube([(x,y,z),(x+w[0]*e*.05,y-.1,z+w[1]*e*.05),(x+w[0]*e*.08,y-.2,z+w[1]*e*.08)],.02,c,5,end=.012)
def tannentopf(fern=False):
    """Small decorated fir that stands in the planters of the square during winter. Hides the summer plant.
    The version for the distance has a third of the twigs, each of them thicker."""
    tube([(0,.2,0),(0,1.2,0),(0,1.78,0)],.045,"5b4737/wood",8,end=.01); top=1.78
    tiers=13
    for j in range(tiers):
        f=j/(tiers-1); y=.4+1.28*f; reach=.66*(1-f)**.9+.07; cnt=int(15-9*f)
        for i in range(cnt):
            a=m.tau*(i+.5*(j%2))/cnt+R.uniform(-.08,.08); l=reach*R.uniform(.88,1.06); o=(m.sin(a),m.cos(a)); w=(o[1],-o[0])
            P=lambda t:(o[0]*l*t,y+.1*l*t-.34*l*t*t,o[1]*l*t)
            if not fern: tube([P(0),P(.5),P(1)],.014,"4f3a26/wood",4,end=.005)
            k=max(2,int(l*7)) if fern else max(4,int(l*19))
            for q in range(k):
                t=.22+.78*(q+.5)/k; p=P(t); g=.15*(1.05-t*.62)*(.55+.6*min(1,l*1.7))
                for e in(-1,1): tube([p,(p[0]+o[0]*g*.62+w[0]*e*g*.8,p[1]-.02-R.uniform(0,.03),p[2]+o[1]*g*.62+w[1]*e*g*.8)],.05 if fern else .023,FIR[(q+i+j)%3]+"/cloth",3,end=.003,caps=False)
            p=P(1); tube([P(.85),(p[0]+o[0]*.06,p[1]-.02,p[2]+o[1]*.06)],.02,FIR[1]+"/cloth",4,end=.003)
            if (i+j)%3==0: p=P(.72); ball(p[0],p[1]+.02,p[2],.085*(.5+l),.02,.085*(.5+l),SNOW,6 if fern else 10,3 if fern else 5)
            if (i*2+j)%5==0: p=P(.97); ball(p[0]+o[0]*.02,p[1]-.07,p[2]+o[1]*.02,.042,.042,.042,["b23a45/enamel","dbab63/metal","f0e4c8/enamel"][(i+j)%3],*((7,5) if fern else (14,9))); fern or lathe(p[0]+o[0]*.02,p[1]-.032,p[2]+o[1]*.02,[(.01,0),(.01,.022)],BRASS,7)
    for i in range(0,78,2 if fern else 1):
        t=i/77; a=t*m.tau*6.5; y=.42+1.22*t; r=(.66*(1-t)**.9+.1); ball(r*m.sin(a),y-.06*(1-t),r*m.cos(a),*((.034,.04,.034) if fern else (.023,.029,.023)),"ffdd93/lamp",4 if fern else 6,3 if fern else 4)
    star=[((.1 if q%2==0 else .042)*m.sin(q*PI/5),top+.06+(.1 if q%2==0 else .042)*m.cos(q*PI/5)) for q in range(10)][::-1]
    prism(star,-.014,.014,"dbab63/metal")

# ------------------------------------------------------------ one corner of the fountain for every season
def holzkiste(x,z,w,h,d,turn=0,c="a9774a"):
    with at(x,0,z,turn):
        for q in(-1,1):
            for i in range(3): box(0,h*(.19+.31*i),q*d/2,w,h*.26,.018,shade(c,R.uniform(.9,1.08))+"/wood",.004); box(q*w/2,h*(.19+.31*i),0,.018,h*.26,d-.02,shade(c,R.uniform(.9,1.08))+"/wood",.004)
            for e in(-1,1): box(q*(w/2-.025),h/2,e*(d/2-.022),.035,h*.97,.035,shade(c,.8)+"/wood",.004)
        box(0,h*.82,0,w-.03,.02,d-.03,"4a3324/leaf",0)
def stem(x,y,z,l,a,lean,c="5b8a45",r=.007):
    """Bent flower stem, returns its tip."""
    p=[(x+lean*t*t*m.sin(a),y+l*t,z+lean*t*t*m.cos(a)) for t in(0,.35,.7,1)]; tube(p,r,c+"/cloth",5); return p[-1]
def tulpenkiste():
    """Spring: two crates of tulips and a zinc can."""
    holzkiste(-.08,-.06,.62,.27,.4,.12); holzkiste(.2,.27,.36,.2,.27,-.5,"8a5a37")
    for k,(cx,cz,w,d,y,n,t) in enumerate(((-.08,-.06,.5,.28,.22,34,.12),(.2,.27,.26,.17,.17,14,-.5))):
        for i in range(n):
            u=((i*.618)%1-.5)*w; v=((i*.382+.2*(i%3))%1-.5)*d; x=cx+u*m.cos(t)+v*m.sin(t); z=cz-u*m.sin(t)+v*m.cos(t); a=i*2.4
            q=stem(x,y,z,R.uniform(.2,.34),a,R.uniform(.01,.06)); c=["d9412f","f0b62e","e07aa0","f6efe0","8d4aa0"][(i//4+k*2)%5]
            with at(q[0],q[1],q[2],a): lathe(0,-.012,0,[(.006,0),(.026,.014),(.031,.04),(.026,.064),(.015,.078)],c+"/cloth",9); [ball(.016*m.sin(b),.05,.016*m.cos(b),.016,.034,.013,shade(c,1.08)+"/cloth",7,5) for b in(0,2.1,4.2)]
            for e in(0,1): blade((x,y+.01,z),a+e*2.6+.6,-1.25,R.uniform(.15,.24),.034,["4f8a4a","6aa05a"][e]+"/cloth")
    lathe(-.33,0,.32,[(0,0),(.088,0),(.094,.012),(.082,.2),(.087,.21),(.075,.208),(.075,.17),(0,.17)],"9fb0b3/metal",24); tube([(-.25,.07,.32),(-.16,.15,.34),(-.1,.24,.355)],.014,"9fb0b3/metal",9); lathe(-.094,.236,.357,[(.012,0),(.032,.03),(0,.032)],"9fb0b3/metal",14)
    tube([(-.41,.18,.32),(-.47,.22,.32),(-.46,.1,.32),(-.415,.05,.32)],.009,"9fb0b3/metal",7); tube([(-.33,.2,.24),(-.33,.29,.28),(-.33,.29,.36),(-.33,.2,.4)],.007,"9fb0b3/metal",7)
def sonnenblumen():
    """Summer: tall sunflowers in a milk churn and a crate of lemons beside it."""
    lathe(-.1,0,-.06,[(0,0),(.14,0),(.155,.015),(.155,.3),(.15,.34),(.105,.41),(.1,.46),(.118,.485),(.118,.5),(.1,.5),(.095,.44),(0,.44)],"7d9a9c/metal",30)
    for y in(.05,.27): lathe(-.1,y,-.06,[(.156,0),(.162,.006),(.162,.016),(.156,.022)],"b9c8c9/metal",30)
    for e in(-1,1): tube([(-.1+e*.13,.38,-.06),(-.1+e*.19,.42,-.06),(-.1+e*.185,.34,-.06),(-.1+e*.15,.31,-.06)],.009,"b9c8c9/metal",7)
    for i in range(9):
        a=i*2.4; r=.075*m.sqrt(i/9); x,z=-.1+r*m.sin(a),-.06+r*m.cos(a); q=stem(x,.42,z,R.uniform(.45,.85)*(1.1-.35*i/9),a,.05+.2*i/9,"5f8a3c",.011)
        size=R.uniform(.085,.12); tilt=-.5-.5*i/9
        with at(q[0],q[1],q[2],a,tilt+PI/2):
            # Head facing up in its own frame, tilted outwards.
            lathe(0,-.012,0,[(0,0),(size*.5,.004),(size*.56,.014),(size*.4,.026),(0,.03)],"4a2c18/cloth",20); lathe(0,-.03,0,[(0,0),(size*.45,.01),(size*.5,.02),(0,.021)],"5f8a3c/cloth",14)
            for ring in range(2):
                for k in range(17):
                    b=m.tau*(k+.5*ring)/17; blade((size*.44*m.sin(b),.002-.006*ring,size*.44*m.cos(b)),PI/2-b,-.2+.2*ring,size*.72,size*.25,["f2b41f","e69a14"][ring]+"/cloth")
        for e in range(3): t=.25+.24*e; b=a+e*2.3; blade((x+(q[0]-x)*t*t,.42+(q[1]-.42)*t,z+(q[2]-z)*t*t),b,-.1,.17,.1,["4f7d36","6b9645"][e%2]+"/cloth")
    holzkiste(.2,.22,.4,.22,.3,-.35)
    for i in range(19):
        u=((i*.618)%1-.5)*.31; v=((i*.382+.27*(i%2))%1-.5)*.21; c,sn=m.cos(-.35),m.sin(-.35); x=.2+u*c+v*sn; z=.22-u*sn+v*c; y=.21+.035*(i>11)
        with at(x,y,z,i*1.7,.3): ball(0,0,0,.034,.031,.044,["f2cf3a","e8bd28"][i%2]+"/enamel",14,9); ball(0,0,.045,.009,.009,.012,"d9ab22/enamel",7,5)
        if i%6==0: blade((x,y+.03,z),i*2.1,-.3,.08,.035,"4f7d36/cloth")
def kuerbis(x,y,z,r,c,turn=0,squash=.72):
    with at(x,y,z,turn):
        n,rows=40,12; vs=[];fs=[]
        for j in range(rows+1):
            u=m.pi*j/rows
            for i in range(n):
                a=m.tau*i/n; rib=1-.1*abs(m.cos(a*5))**7; e=r*m.sin(u)**.8*rib; vs.append((e*m.sin(a),r*squash*(1-m.cos(u)*(1-.22*m.exp(-(m.sin(u)*3)**2))),e*m.cos(a)))
        for j in range(rows):
            for i in range(n): k=(i+1)%n; fs.append((j*n+i,j*n+k,(j+1)*n+k,(j+1)*n+i))
        add(vs,fs,c+"/enamel"); tube([(0,r*squash*1.7,0),(.01,r*squash*2.02,.01),(r*.2,r*squash*2.25,.02)],r*.13,"6b7a45/wood",7,end=r*.09)
def kuerbisecke():
    """Autumn: pumpkins on a bale of straw, maize and a lantern."""
    with at(-.06,0,-.08,.2):
        box(0,.15,0,.62,.3,.38,"d9b25a/cloth",.03)
        for q in(-.17,.17): box(q,.15,0,.014,.306,.386,"8a5a37/cloth",.004)
        for i in range(150):
            f=i%3; u=R.uniform(-.3,.3); v=R.uniform(-.18,.18); h=R.uniform(.02,.29); l=R.uniform(.04,.1); e=R.choice((-1,1)); c=["e9c878","c99a42","f0d793"][i%3]+"/cloth"
            p=(u,.302,v) if f==0 else ((u,h,e*.192) if f==1 else (e*.312,h,v)); a=R.uniform(-.5,.5)
            o=(l*m.cos(a),.012,l*m.sin(a)) if f==0 else ((l*m.cos(a),l*m.sin(a),e*.012) if f==1 else (e*.012,l*m.sin(a),l*m.cos(a))); tube([p,(p[0]+o[0],p[1]+o[1],p[2]+o[2])],.0035,c,3)
    kuerbis(-.2,.3,-.06,.15,"d9762a",.3); kuerbis(.07,.3,-.1,.115,"e39a35",1.1,.66); kuerbis(-.04,.3,.06,.07,"7f8f58",.4,.8); kuerbis(.31,0,.2,.16,"cf6522",.7,.78); kuerbis(.08,0,.31,.115,"e8dcc0",.2,.6); kuerbis(-.15,0,.3,.085,"d9762a",2.,.8)
    for i in range(4):
        with at(.2+.035*i,.33+.012*(i%2),.02-.05*i,1.1+.25*i,1.45):
            lathe(0,0,0,[(.012,0),(.024,.02),(.025,.1),(.016,.16),(0,.18)],["e6b53a","c9862a"][i%2]+"/enamel",12)
            for e in range(4): blade((0,.005,0),e*1.57,-1.2,.15,.045,"d8c48a/cloth")
    x,z=-.4,.16; box(x,.012,z,.15,.024,.15,IRON,.004); [box(x+a*.06,.12,z+b*.06,.011,.2,.011,IRON,.003) for a in(-1,1) for b in(-1,1)]; lathe(x,.22,z,[(.1,0),(.1,.012),(.03,.06),(.016,.085),(0,.087)],IRON,18); tube([(x-.03,.29,z),(x-.025,.34,z),(x+.025,.34,z),(x+.03,.29,z)],.005,IRON,6)
    lathe(x,.024,z,[(0,0),(.034,0),(.034,.085),(0,.088)],"f4e6c6/enamel",16); ball(x,.13,z,.011,.022,.011,"ffd07a/lamp",9,7)

def schmuckgirlande(w,art):
    """The bought garland of the cafe outside winter: blossoms in the warm seasons, lime leaves and physalis in autumn."""
    n=int(w*9); line=lambda t:(w*(t-.5),-.39*abs(m.sin(t*m.tau))); tube([(*line(i/n),0) for i in range(n+1)],.02,"5b4a30/wood",6)
    for i in range(n*6):
        t=(i+.5)/(n*6); x,y=line(t); a=i*2.4; tone=(["5f8f45","77a552","4c7a3f"] if art==0 else ["c9642a","dc9a35","a8452a","8a7a35"])
        blade((x,y+.014*m.sin(a),.014*m.cos(a)),PI/2-a if art else a,R.uniform(-.5,.9),R.uniform(.1,.15),R.uniform(.06,.09),tone[i%len(tone)]+"/cloth")
    for i in range(n):
        t=(i+.5)/n; x,y=line(t); ball(x,y-.07,.1,.02,.026,.02,"ffdd93/lamp",7,5)
        if i%2==0:
            q=x+R.uniform(-.03,.03); z=.085; y-=.015
            if art==0:
                c=["f3b7c4","fbeedd","e8796f"][i//2%3]
                with at(q,y,z,0,PI/2):
                    for ring in(0,1):
                        for k in range(6): b=m.tau*(k+.5*ring)/6; blade((.012*m.sin(b),.006*ring,.012*m.cos(b)),PI/2-b,-.25-.45*ring,.085-.022*ring,.062-.014*ring,shade(c,1-.07*ring)+"/cloth")
                    ball(0,.016,0,.017,.012,.017,"e7b23c/cloth",9,5)
            elif i%4==0:
                lathe(q,y-.13,z-.03,[(0,0),(.018,.012),(.045,.05),(.05,.075),(.036,.105),(.01,.125),(0,.127)],"d9652a/cloth",10); tube([(q,y-.01,z-.03),(q,y+.02,z-.05)],.005,"5b4a30/wood",4)

def altreklame():
    """Faded painted advert on a blank side wall, 8.6 x 3.5 m, weathered down to plaster and brick. Front towards +z, foot at y=0."""
    P="eee4d0"; old=lambda c,t=.34:"%02x%02x%02x"%tuple(round(int(c[q:q+2],16)*(1-t)+int(P[q:q+2],16)*t) for q in(0,2,4))+"/plaster"
    oval=lambda x,y,rx,ry,z0,z1,c,n=48:prism([(x+rx*m.cos(i*m.tau/n),y+ry*m.sin(i*m.tau/n)) for i in range(n)],z0,z1,c)
    def patch(x,y,rx,ry,z0,z1,c,n=17):
        prism([(x+rx*R.uniform(.68,1.)*m.cos(i*m.tau/n),y+ry*R.uniform(.68,1.)*m.sin(i*m.tau/n)) for i in range(n)],z0,z1,c)
    ground,ink="2f6b60","f5e6c4"; W=7.2; X=.35
    box(X,2.02,.003,W,2.7,.006,old(ground,.26),0); box(X,2.02,.007,W-.24,2.46,.004,old(ink,.2),0); box(X,2.02,.0095,W-.34,2.36,.003,old(ground,.2),0)
    oval(X-2.2,2.02,1.02,1.02,.011,.014,old("e0a53a",.25)); [prism([(X-2.2+r*m.cos(a),2.02+r*m.sin(a)) for r,a in((1.06,i*m.tau/24-.05),(1.06,i*m.tau/24+.05),(1.2,i*m.tau/24))],.011,.014,old("e0a53a",.3)) for i in range(24) if abs(1.2*m.sin(i*m.tau/24))<1.12]
    x,y=X-2.24,1.62; prism([(x-.5,y+.62),(x-.44,y+.2),(x-.26,y),(x+.26,y),(x+.44,y+.2),(x+.5,y+.62)],.014,.018,old(ink,.1)); oval(x,y+.62,.5,.085,.016,.02,old("5a3424",.15)); oval(x,y-.04,.66,.075,.014,.019,old(ink,.18))
    tube([(x+.44+.25*m.sin(j*PI/14),y+.36+.16*m.cos(j*PI/14),.018) for j in range(15)],.035,old(ink,.1),6)
    for q in(-1,0,1): tube([(x+q*.2+.05*m.sin(j*1.1+q),y+.74+j*.055,.016) for j in range(8)],.016,old(ink,.3),5)
    text("KAFFEE",X+1.2,2.28,.011,.94,old(ink,.1),.006); text("FRISCH VOM KIEZ",X+1.2,1.6,.011,.38,old("f0c35a",.2),.006); box(X+1.2,1.9,.012,3.7,.035,.004,old(ink,.25),0); text("SEIT 1926",X+1.2,1.14,.011,.24,old(ink,.25),.006)
    # Weather: paint flaked off along the edges and below, plaster gone in two places.
    for i in range(46):
        side=i%4; x=R.uniform(-W/2,W/2); y=R.uniform(.72,3.3)
        if side<2: y=.72+abs(R.gauss(0,.16))
        elif side==2: x=(-1)**(i//4)*(W/2-abs(R.gauss(0,.2)))
        patch(X+x,y,R.uniform(.03,.2),R.uniform(.02,.1),0,.021+.0002*i,shade(P,R.uniform(.93,1.))+"/plaster",11)
    for x,y,rx,ry in((X+W/2-.5,.86,.62,.34),(X-W/2+.25,3.05,.42,.27)):
        patch(x,y,rx,ry,0,.034,shade(P,.9)+"/plaster",19)
        for j in range(-5,6):
            for i in range(-4,5):
                u,v=i*.26+(.13 if j%2 else 0),j*.082
                if (abs(u)+.1)**2/(rx*.74)**2+(abs(v)+.03)**2/(ry*.74)**2<1: box(x+u,y+v,.034,.235,.064,.014,shade(R.choice(["a4553b","97492f","b0603f"]),R.uniform(.9,1.08))+"/brick",.006)
    # Downpipe with brackets and a shoe, cable and a meter box.
    Z="7f8b8a/metal"; x=-4.05
    tube([(x,3.92,.1),(x,.34,.1),(x,.2,.13),(x,.12,.22)],.052,Z,14); [lathe(x,y,.1,[(.054,0),(.066,.01),(.066,.05),(.054,.06)],Z,14) for y in(.36,1.9,3.5)]; [box(x,y+.03,.03,.16,.03,.06,IRON,.006) for y in(.36,1.9,3.5)]
    box(4.14,1.35,.07,.36,.52,.14,"5d6a66/enamel",.015); box(4.14,1.35,.143,.3,.46,.008,"6b7975/enamel",.01); ball(4.25,1.35,.15,.018,.018,.012,BRASS,10,6); tube([(4.14,1.6,.05),(4.14,3.9,.05)],.016,IRON,7); [box(4.14,y,.03,.07,.02,.06,IRON,.004) for y in(2.1,2.9,3.7)]

def gassentor():
    """Courtyard gate that closes the lane beside the depot: brick wall, stone arch, green plank doors. Front towards +z, 2.9 x 3.5 m."""
    B="a4553b/brick"; ST="d9cdb6/stone"; G="2c5f54/wood"; r,h=.82,1.72; n=18
    for s_ in(-1,1): box(s_*1.135,1.6,-.14,.63,3.2,.28,B,0)
    arc=[(r*m.cos(i*PI/n),h+r*m.sin(i*PI/n)) for i in range(n+1)]
    for i in range(n): a,b_=arc[i],arc[i+1]; prism([b_,a,(a[0],3.2),(b_[0],3.2)] if a[0]>b_[0] else [a,b_,(b_[0],3.2),(a[0],3.2)],-.28,0,B)
    # Stone surround with a keystone, base course and a coping with drip edge.
    for i in range(9):
        a,b_=i*PI/9+.012,(i+1)*PI/9-.012; R1=r+(.3 if i==4 else .22); mid=(a+b_)/2
        prism([(r*m.cos(a),h+r*m.sin(a)),(R1*m.cos(a),h+R1*m.sin(a)),(R1*m.cos(mid),h+R1*m.sin(mid)),(R1*m.cos(b_),h+R1*m.sin(b_)),(r*m.cos(b_),h+r*m.sin(b_)),(r*m.cos(mid),h+r*m.sin(mid))],-.2,.06 if i==4 else .04,shade(ST[:6],.96+.05*(i%2))+"/stone")
    for s_ in(-1,1):
        for j in range(5): box(s_*(r+(.13 if j%2 else .09)),.17+j*.344,-.08,.26 if j%2 else .18,.332,.24,shade(ST[:6],.95+.03*(j%3))+"/stone",.012)
        box(s_*1.2,.14,.0,.5,.28,.06,ST,.012)
    box(0,3.23,-.14,2.94,.09,.4,ST,.016); box(0,3.31,-.14,2.98,.07,.34,shade(ST[:6],.93)+"/stone",.02); box(0,.02,-.1,1.64,.05,.3,ST,.01)
    # Two plank doors under the arch, one with a wicket handle and letter slot.
    top=lambda x:h+m.sqrt(max(0,r*r-x*x))
    prism([(-r-.01,.02),(r+.01,.02)]+[((r+.01)*m.cos(i*PI/18),h+(r+.01)*m.sin(i*PI/18)) for i in range(19)],-.2,-.14,"173b33/wood")
    for i in range(14):
        x=-r+(i+.5)*r/7; w=r/7-.006; c=shade("2c5f54",R.uniform(.9,1.1))+"/wood"
        prism([(x-w/2,.05),(x+w/2,.05),(x+w/2,top(x+w/2)),(x,top(x)),(x-w/2,top(x-w/2))],-.16,-.12,c)
    for s_ in(-1,1):
        for y in(.35,1.1,1.72): box(s_*.41,y,-.105,.74,.11,.03,shade("2c5f54",.86)+"/wood",.006)
        for y in(.35,1.72):
            box(s_*.5,y,-.084,.6,.045,.012,IRON,.004); prism([(s_*.2,y-.05),(s_*.11,y),(s_*.2,y+.05)][::1 if s_<0 else -1],-.09,-.078,IRON); [ball(s_*(.28+q*.17),y,-.077,.014,.014,.008,IRON,8,4) for q in range(4)]
    box(0,1.3,-.1,.05,2.5,.03,shade("2c5f54",.78)+"/wood",.006)
    tube([(.13+.055*m.cos(a),1.05+.055*m.sin(a),-.07) for a in(i*m.tau/16 for i in range(17))],.009,BRASS,7); ball(.13,1.11,-.08,.022,.022,.02,BRASS,10,6)
    box(-.36,1.27,-.085,.3,.085,.012,BRASS,.01); box(-.36,1.27,-.078,.22,.03,.008,shade("b8893f",.5)+"/metal",.004)
    # House number, bell and a lantern on a bracket.
    box(1.24,1.95,.012,.27,.2,.02,"253047/enamel",.03); text("47",1.24,1.95,.023,.13,"f3e6cb/enamel",.004)
    box(1.24,1.52,.012,.1,.2,.02,BRASS,.01); ball(1.24,1.55,.025,.02,.02,.01,"f3e6cb/enamel",10,5)
    tube([(0,2.94,.02),(0,3.02,.14),(0,2.98,.26),(0,2.9,.28)],.013,IRON,7); lathe(0,2.62,.28,[(0,0),(.05,.012),(.075,.03),(.1,.2),(.0,.2)],"ffd890/lamp",6); lathe(0,2.81,.28,[(.13,0),(.125,.015),(.045,.07),(.02,.1),(0,.105)],IRON,6)
    for i in range(6): a=i*m.tau/6; rod_=[(.078*m.cos(a),2.65,.28+.078*m.sin(a)),(.104*m.cos(a),2.82,.28+.104*m.sin(a))]; tube(rod_,.006,IRON,5)
    # Ivy comes over the wall from the yard.
    for k in range(7):
        x0=-1.4+k*.2+R.uniform(-.05,.05); l=R.uniform(.35,1.25)*(1.-k*.1); pts=[(x0+.05*m.sin(j*1.3+k),3.36-l*j/8,.075+.012*m.sin(j*2.+k)) for j in range(9)]; tube([(x0,3.37,-.1)]+pts,.008,"5b4a30/wood",5)
        for j in range(int(l*26)):
            t=j/(l*26); q=pts[min(8,int(t*8))]; a=j*2.4+k; blade((q[0]+.03*m.cos(a),3.36-l*t,q[2]+.01),PI/2-a,R.uniform(-.7,.1),R.uniform(.09,.13),R.uniform(.07,.1),R.choice(["41692f","4f7d37","355a2b"])+"/leaf")

jobs={"Gassentor":gassentor,"Altreklame":altreklame,"Bluetengirlande586":lambda:schmuckgirlande(5.86,0),"Bluetengirlande392":lambda:schmuckgirlande(3.92,0),"Laubgirlande586":lambda:schmuckgirlande(5.86,1),"Laubgirlande392":lambda:schmuckgirlande(3.92,1),"Tulpenkiste":tulpenkiste,"Sonnenblumen":sonnenblumen,"Kuerbisecke":kuerbisecke,"Eisbrunnen":eisbrunnen,"Tannentopf":tannentopf,"Tannentopf_fern":lambda:tannentopf(True),"Hofseite":hofseite,"Kurierdach":kurierdach,"Wandlaterne":wandlaterne,"Westschild":westschild,"Ampelkorb":ampelkorb,"Wimpelkette":wimpel,"Gassenlicht":gassenlicht,"Lastenrad":lastenrad,"Kistenstapel0":lambda:kistenstapel(0),"Kistenstapel1":lambda:kistenstapel(1),"Klappschild0":lambda:klappschild(0),"Klappschild1":lambda:klappschild(1),"Mosaik":mosaik}
if __name__=="__main__":
    names=sys.argv[1:] or list(jobs)
    if names==["list"]: print(" ".join(jobs)); sys.exit()
    for n in names: R.seed(sum(map(ord,n))); jobs[n](); save(n)
