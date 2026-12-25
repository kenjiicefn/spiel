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

jobs={"Wimpelkette":wimpel,"Gassenlicht":gassenlicht,"Lastenrad":lastenrad,"Kistenstapel0":lambda:kistenstapel(0),"Kistenstapel1":lambda:kistenstapel(1),"Klappschild0":lambda:klappschild(0),"Klappschild1":lambda:klappschild(1),"Mosaik":mosaik}
if __name__=="__main__":
    names=sys.argv[1:] or list(jobs)
    if names==["list"]: print(" ".join(jobs)); sys.exit()
    for n in names: R.seed(sum(map(ord,n))); jobs[n](); save(n)
