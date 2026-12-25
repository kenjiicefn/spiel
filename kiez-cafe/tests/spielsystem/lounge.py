"""Lounge furniture and the face of the order terminal in metres, front +z.
Run: KIEZ_OUT=/tmp/teile python lounge.py [Name ...], import see Lounge.md."""
import sys, os
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","laden"))
from einbau import *

GO="dbab63/metal"; DARK="18232a"; IV="f7e9ca"
def sgn(v,e): return m.copysign(abs(v)**e,v)
def kissen(x,y,z,w,h,d,c,e=.32,f=.42,pitch=0,turn=0,roll=0,n=28,rows=14):
    """Upholstery: super ellipsoid, small exponents give a boxy cushion."""
    vs=[]
    for i in range(rows+1):
        a=-PI/2+PI*i/rows; r=max(.0,m.cos(a))**f; vs+=[(w/2*r*sgn(m.sin(m.tau*k/n),e),h/2*sgn(m.sin(a),f),d/2*r*sgn(m.cos(m.tau*k/n),e)) for k in range(n)]
    with at(x,y,z,turn,pitch,roll): add(vs,[(i*n+k,i*n+(k+1)%n,(i+1)*n+(k+1)%n,(i+1)*n+k) for i in range(rows) for k in range(n)],c)
def sofa(kind):
    c=["235b55","a35037"][kind]+"/cloth"; d2=shade(["235b55","a35037"][kind],.86)+"/cloth"; cnt=2+kind; w=cnt*.65+.16; f=[0,-.315][kind]
    box(0,.2,f,w-.05,.17,.72,d2,.03); kissen(0,.25,f,w,.19,.779,c,.2,.3)
    for d in(-1,1):
        for z in(-.27,.27): lathe(d*(w*.5-.122),0,f+z,[(0,0),(.018,0),(.02,.004),(.034,.12),(0,.12)],GO,18)
        kissen(d*(w*.5-.061),.47,f,.15,.5,.77,c,.3,.36); tube([(d*(w*.5-.061)+.05*m.sin(a),.52+.17*m.cos(a),f+.383) for a in[m.tau*i/20 for i in range(21)]],.004,d2,6,caps=False)
    for j in range(cnt):
        x=(j-(cnt-1)*.5)*.643; kissen(x,.402,f+.042,.64,.175,.68,c,.22,.4); kissen(x,.705,f-.29,.64,.57,.2,c,.24,.42,pitch=-.14); tube([(x-.29,.4,f+.37),(x-.26,.4,f+.381),(x+.26,.4,f+.381),(x+.29,.4,f+.37)],.004,GO,7)
        for dx in(-.152,.152): lathe_f(x+dx,.71,f-.196,.013,.008,GO,12)
    kissen(0,.62,f-.375,w-.08,.6,.06,d2,.2,.3)
    if kind:
        kissen(-.65,.25,.414,.735,.19,.69,c,.2,.3); kissen(-.65,.402,.414,.735,.175,.69,c,.22,.4)
        for x in(-.9,-.4): lathe(x,0,.65,[(0,0),(.018,0),(.02,.004),(.034,.12),(0,.12)],GO,18)
    kissen(w*.5-.34,.64,f-.05,.38,.38,.16,"e7ba77/cloth",.55,.62,pitch=-.2,roll=-.22); knob(w*.5-.33,.655,f+.032,.011,"a87d42/cloth",10)
def tisch():
    turn(0,0,0,[(0,0),(208,0),(214,4),(228,19),(222,27),(200,41),(60,62),(39,90),(33,220),(37,366),(110,386),(229,392),(229,398),(0,398)],GO,56); lathe(0,.397,0,[(0,0),(.345,0),(.366,.009),(.37,.02),(.366,.033),(.355,.042),(0,.042)],"794832/wood",64); lathe(0,.4385,0,[(.31,0),(.314,.0012),(.318,0)],GO,64)
    for k,c in enumerate(("2c6862",IV,"923f2e")):
        with at(0,.456+.023*k,0,k*.22):
            for s in(-1,1): box(0,s*.0095,0,.26,.0028,.19,c+"/cloth",.001)
            box(-.1285,0,0,.003,.0216,.19,c+"/cloth",.001); box(.0,0,0,.25,.0165,.182,"efe5d2/plain",.001); box(-.02,.0113,0,.12,.0008,.05,GO,0)
def hocker():
    lathe(0,.012,0,[(0,0),(.236,0),(.246,.02),(.25,.1),(.249,.27),(.24,.3),(0,.3)],"22554f/cloth",56); lathe(0,0,0,[(0,0),(.225,0),(.225,.014),(0,.014)],"3b2a1e/wood",40); lathe(0,.283,0,[(.246,0),(.254,.003),(.254,.013),(.246,.016)],GO,56)
    for k in range(24): a=k*m.tau/24; tube([(.2475*m.sin(a),.05,.2475*m.cos(a)),(.252*m.sin(a),.15,.252*m.cos(a)),(.2495*m.sin(a),.275,.2495*m.cos(a))],.0026,"1b443f/cloth",5)
    lathe(0,.3,0,[(.25,0),(.265,.018),(.262,.05),(.225,.092),(.13,.113),(.02,.108),(0,.106)],"588c7c/cloth",56); lathe(0,.402,0,[(0,0),(.016,.002),(.014,.009),(0,.012)],GO,16)
    for k in range(8): a=k*PI/4; tube([(.02*m.sin(a),.409,.02*m.cos(a)),(.13*m.sin(a),.4135,.13*m.cos(a)),(.225*m.sin(a),.393,.225*m.cos(a)),(.262*m.sin(a),.35,.262*m.cos(a))],.0024,"44705f/cloth",5)
def blende():
    box(0,1.47,.086,.53,.894,.004,"113534/lamp",0); say("KIEZ / CAFÉ",0,1.838,.0895,.045,deep=.002); box(0,1.79,.089,.44,.003,.002,"dbab63/lamp",0)
    T=["dbab63","e58164","9ae7ba","efb85a"]; D=DARK+"/lamp"
    for i in range(4):
        x,y=-.119+.238*(i%2),1.537-.188*(i//2)
        with at(x,y,.09): prism(rund(.109,.085,.014),-.002,.002,"28544f/lamp"); 
        with at(x,y+.034,.0925):
            lathe_f(0,0,0,.039,.001,T[i]+"/lamp",32)
            with at(0,0,.0012):
                if i==0:
                    prism([(-.018,.008),(-.014,-.012),(-.008,-.016),(.004,-.016),(.01,-.012),(.014,.008)],0,.001,D); tube([(.013,.004,.0005),(.021,.003,.0005),(.02,-.006,.0005),(.011,-.007,.0005)],.0016,D,6)
                    for s in(-1,1): tube([(s*.006-.002+.002*m.sin(t*1.3),.012+t*.0025,.0005) for t in range(6)],.0011,D,5)
                elif i==1:
                    for k in range(5): a=-1.1+.55*k; ball(.018*m.sin(a),-.012+.02*m.cos(a),.0005,.0082-.0012*abs(k-2),.0105-.0012*abs(k-2),.0012,D,12,6)
                elif i==2: prism([(-.0105,-.002),(0,-.027),(.0105,-.002)],0,.001,D); ball(-.006,.006,.0005,.0085,.0085,.001,D,14,6); ball(.006,.006,.0005,.0085,.0085,.001,D,14,6); ball(0,.015,.0005,.0085,.0085,.001,D,14,6)
                else: prism([(-.019,-.015),(.019,-.015),(.019,.007),(.014,.017),(-.014,.017),(-.019,.007)],0,.0008,D); [box(-.011+.011*k,0,.0012,.0025,.024,.0008,T[i]+"/lamp",0,roll=-.35) for k in range(3)]
    with at(0,1.143,.09): prism(rund(.228,.0575,.02),-.002,.006,"87ebbd/lamp")
    K=DARK+"/enamel"; box(.144,.883,.096,.164,.148,.085,K,.016); box(.144,.908,.139,.118,.054,.004,"89d9ba/lamp",.001); say("KARTE",.144,.909,.142,.026,c=DARK+"/lamp",deep=.0015)
    for j,c in enumerate(("ba513b","dbab63","327159")): box(.104+.04*j,.858,.14,.026,.014,.008,c+"/enamel",.003)
    box(.144,.82,.12,.09,.004,.05,"0b1114/enamel",.001); box(-.118,.916,.072,.218,.021,.012,K,.004)
    with at(-.118,.863,.095,0,-.37):
        box(0,0,0,.162,.11,.001,IV+"/plain",0); vs=[]
        for i in range(6): box(-.012*(i%3),.036-.0115*i,.0009,.108-.019*(i%3),.0022,.0006,K,0)
        q=random.Random(4); x=-.055
        while x<.055: w=q.choice((.0014,.0022,.0032)); box(x,-.0395,.0009,w,.015,.0006,K,0); x+=w+.0024
    for s in(-1,1):
        box(.303*s,1.4,.046,.008,.796,.008,GO,.002); [box(.313*s,1.08+.029*k,0,.004,.012,.054,K,.001) for k in range(6)]
    box(0,.069,.153,.421,.012,.012,"9ef2c9/lamp",.003)
def rund(w,h,r):
    return [(sx*(w-r)+r*m.cos(a),sy*(h-r)+r*m.sin(a)) for sx,sy,a0 in((1,-1,-PI/2),(1,1,0),(-1,1,PI/2),(-1,-1,PI)) for a in[a0+PI/2*i/5 for i in range(6)]]
jobs={"Sofa15":lambda:sofa(0),"Sofa16":lambda:sofa(1),"Couchtisch":tisch,"Polsterhocker":hocker,"Terminalblende":blende}
if __name__=="__main__":
    names=sys.argv[1:] or list(jobs)
    if names==["list"]: print(" ".join(jobs)); sys.exit()
    for n in names: R.seed(sum(map(ord,n))); jobs[n](); save(n)

