"""Work gear of the team in metres. Figures: origin at the feet, facing +z.
Run: KIEZ_OUT=/tmp/teile python ausruestung.py [Name ...], import see Ausruestung.md."""
import sys, os
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","laden"))
from einbau import *

def schild(): box(0,0,0,.144,.049,.006,"f8edd6/enamel",.002); box(0,0,-.002,.15,.055,.005,"cb9351/metal",.002); [lathe_f(s*.066,0,.003,.0028,.0015,"cb9351/metal",10) for s in(-1,1)]
def leiste():
    box(0,.012,-.01,2.9,.06,.08,"1d2a2c/enamel",.012); box(0,0,.028,2.84,.036,.02,"efb661/lamp",.006); [box(s*1.45,.008,0,.03,.075,.11,"cb9351/metal",.008) for s in(-1,1)]
def teller(): lathe(0,-.01,0,[(0,0),(.055,0),(.062,.003),(.103,.0155),(.105,.018),(.102,.0195),(.066,.0085),(.055,.0095),(0,.0095)],"ffebca/enamel",40); lathe(0,.0055,0,[(.0995,.0035),(.1005,.0042),(.0985,.0032)],"cb9351/metal",40)
def toast():
    teller()
    for k,y in enumerate((.013,.051)):
        with at(.004*k,y,0,.05*k): box(0,0,0,.146,.022,.13,"bc6324/plain",.009); box(0,.0112,0,.13,.002,.114,"efb866/plain",.001); [box(-.045+.03*j,.0123,0,.006,.0014,.1,"8a4218/plain",.0006,turn=.5) for j in range(4)]
    box(0,.033,0,.152,.009,.146,"ffbb38/enamel",.004,turn=.16); box(.002,.027,0,.142,.007,.128,"d98a78/plain",.003,turn=-.08)
    for x,z in((.055,.066),(-.04,.069),(.074,-.03)): tube([(x,.033,z),(x*1.03,.028,z*1.04),(x*1.04,.021,z*1.05)],.006,"ffbb38/enamel",8,end=.003)
def balken(): box(0,0,0,.27,.006,.018,"ffbc5a/lamp",.002)
def sauger():
    box(0,-.004,0,.326,.056,.181,"123639/enamel",.022); box(0,.03,-.01,.2,.022,.11,"185551/enamel",.01); box(0,.01,.09,.279,.013,.006,"8cdffe/lamp",.002); box(0,-.03,.05,.3,.014,.04,"51382b/cloth",.004)
    for d in(-1,1):
        with at(.142*d,-.004,-.066,PI/2): lathe_f(0,0,-.018,.041,.036,"1c2526/enamel",24); lathe_f(0,0,-.0195,.02,.039,"b4c1be/metal",16)
    tube([(0,.02,-.01),(0,.075,-.03),(0,.95,-.29)],.016,"adc0c1/metal",14); tube([(0,.72,-.22),(0,.735,-.2244),(0,.93,-.284),(0,.955,-.291)],.054,"185551/enamel",22,end=.05); tube([(0,.775,-.2365),(0,.802,-.2446)],.0565,"d5a25c/metal",22); tube([(0,.88,-.268),(0,.9,-.274)],.0545,"8cdffe/lamp",22)
    tube([(0,.95,-.29),(0,.985,-.33),(0,1.02,-.39)],.0175,"162526/enamel",12); tube([(0,.955,-.3),(0,.93,-.36),(0,.955,-.405),(0,1.02,-.39)],.011,"162526/enamel",10); box(0,.958,-.352,.014,.02,.018,"d5a25c/enamel",.004)
def mopp():
    tube([(0,.01,0),(0,1.22,-.27)],.011,"c0c9ca/metal",12); tube([(0,1.06,-.2346),(0,1.25,-.2766)],.0155,"236663/enamel",14); knob(0,1.252,-.277,.016,"d5a25c/enamel",12); tube([(0,.02,-.002),(0,.09,-.018)],.018,"236663/enamel",12)
    box(0,.002,0,.32,.026,.11,"357471/enamel",.01); q=random.Random(5)
    for k in range(18):
        for s in(-1,1): x=.018*k-.153; tube([(x,-.012,s*.02),(x+q.uniform(-.004,.004),-.02,s*.055),(x*1.04+q.uniform(-.008,.008),-.034,s*(.078+q.uniform(0,.012)))],.0088,["e2eee8","cfe0da"][k%2]+"/cloth",7,end=.005)
def wache():
    with at(.113,1.327,.168,.2):
        prism([(.036*m.sin(a)*(1.12 if k%2==0 else .86),.046*m.cos(a)*(1.08 if k%2==0 else .9)) for k,a in[(k,-m.tau*k/16) for k in range(16)]],-.005,.004,"bf995d/metal"); lathe_f(0,0,.003,.023,.004,"19344a/enamel",24); text("K",0,.0,.0075,.03,"e9cf96/metal",.002)
    with at(-.104,1.307,.17):
        box(0,0,0,.062,.112,.03,"20252b/enamel",.008); box(0,.028,.0155,.044,.024,.003,"8bb7a2/enamel",.001); [box(0,-.04+.009*i,.0155,.044,.0035,.003,"5c6062/plain",.001) for i in range(5)]
        tube([(-.021,.05,0),(-.021,.145,0)],.0048,"232324/enamel",9,end=.0036); lathe(.016,.054,0,[(.008,0),(.008,.012),(.006,.014),(0,.014)],"5c6062/metal",12); knob(.022,.045,.0165,.003,"91edaf/lamp",8); tube([(.03,-.02,.004),(.05,-.05,.0),(.045,-.1,-.002),(.02,-.13,-.006)],.0025,"232324/cloth",6)
ROWS=[(.73,.203,.17,.1),(.8,.2,.174,.094),(.93,.195,.18,.083),(1.08,.179,.172,.074),(1.15,.155,.182,.036),(1.22,.131,.187,.02),(1.34,.113,.175,.028)]
def schuerze():
    """Uniform apron. Fine rows below the belt, npc/schuerze.gdshader bends them over the thigh."""
    fine=[]
    for a,b in zip(ROWS,ROWS[1:]): k=max(1,round((b[0]-a[0])/(.022 if b[0]<1. else .04))); fine+=[tuple(p+(q-p)*i/k for p,q in zip(a,b)) for i in range(k)]
    fine.append(ROWS[-1]); rows=fine
    def P(r,x,o=0): return (r[1]*x,r[0],r[2]-r[3]*x*x+.003*m.cos(13*x)*(r[0]<1.05)+o)
    def sheet(rs,xs,o,c,back=True):
        for q in((o,o-.004) if back else (o,)):
            vs=[P(r,x,q) for x in xs for r in rs]; k=len(rs); f=[(k*i+j,k*i+j+k,k*i+j+k+1,k*i+j+1) for i in range(len(xs)-1) for j in range(k-1)]; add(vs,f if q==o else [g[::-1] for g in f],c)
    def row(y):
        for a,b in zip(ROWS,ROWS[1:]):
            if a[0]<=y<=b[0]: return tuple(p+(q-p)*(y-a[0])/(b[0]-a[0]) for p,q in zip(a,b))
    n=20; sheet(rows,[-1+2*i/n for i in range(n+1)],0,"164a40/cloth")
    e="ba976c/cloth"; tube([P(rows[0],-1+i/10) for i in range(21)],.0032,e,6)
    for s in(-1,1): tube([P(r,s) for r in rows],.0036,e,6)
    tube([P(ROWS[-1],-1+i/5) for i in range(11)],.004,e,6); tube([P(ROWS[3],-1+i/10) for i in range(21)],.0115,"986136/cloth",8)
    for s in(-1,1):
        a=P(ROWS[-1],s); tube([a,(s*.119,1.421,.087),(s*.124,1.458,.03),(s*.125,1.46,-.013),(s*.13,1.37,-.118),(s*.07,1.3,-.139),(0,1.225,-.143),(-s*.075,1.15,-.141),(-s*.147,1.08,-.122)],.011,"ab7042/cloth",8); knob(a[0]*.96,a[1]-.012,a[2]+.012,.008,"dbab63/metal",10)
        w=P(ROWS[3],s); tube([w]+[(s*.188*m.cos(t),1.08,-.147*m.sin(t)) for t in[(j+1)*PI/19 for j in range(12)]],.012,"986136/cloth",8)
    tube([(.02,1.08,-.147),(.05,1.0,-.165),(.06,.95,-.158)],.009,"986136/cloth",7,end=.006); tube([(-.02,1.08,-.147),(-.045,1.01,-.165),(-.05,.93,-.158)],.009,"986136/cloth",7,end=.006)
    # Two pockets sewn on, they follow the cloth row by row.
    for a,b in((-.56,-.02),(.02,.56)):
        xs=[a+(b-a)*i/8 for i in range(9)]; rs=[row(.845+.145*j/6) for j in range(7)]; sheet(rs,xs,.007,"1b5649/cloth")
        tube([P(rs[-1],x,.008) for x in xs],.0035,"dbab63/cloth",6)
        for x in(a,b): tube([P(r,x,.005) for r in rs],.0028,e,5)
        tube([P(rs[0],x,.005) for x in xs],.0028,e,5)
def plakette(): box(0,1.24,.191,.104,.04,.008,"edc580/metal",.003)
# Knitwear for winter guests in plain white, npc/person.gd dyes it. k: 0 tall, 1 small figure.
KNIT="f4f1ea/cloth"; RIB="cfcac0/cloth"
def knit(rows,ribs,depth,c=KNIT,closed=True):
    """Ribbed tube. rows: (y, half width, half depth, centre z, rib share)."""
    n=ribs*3; vs=[]; fs=[]
    for y,a,b,z,q in rows:
        for i in range(n):
            t=m.tau*i/n; r=1+depth*q*m.cos(ribs*t+.5)/a
            vs.append((a*r*m.sin(t),y+(z-.02)*0,z+b*r*m.cos(t)))
    for j in range(len(rows)-1):
        for i in range(n): p,q=j*n+i,j*n+(i+1)%n; fs.append((p,q,q+n,p+n))
    if closed: vs.append((0,rows[-1][0]+.001,rows[-1][3])); e=len(vs)-1; fs+=[((len(rows)-1)*n+i,(len(rows)-1)*n+(i+1)%n,e) for i in range(n)]
    add(vs,fs,c)
def muetze(k):
    o=[1.688,1.538][k]; s=[1.,.985][k]
    # Folded brim, then the crown, softly slumped to the back.
    knit([(o+y,(.098+w)*s,(.122+w)*s,.018,1) for y,w in((-.004,-.006),(-.012,.002),(-.008,.0085),(.012,.0115),(.032,.0095),(.0385,.003),(.036,-.004))],34,.0022,closed=False)
    crown=[]
    for i in range(13):
        a=PI/2*i/12; crown.append((o+.028+.098*m.sin(a),max(.004,.0965*m.cos(a)**.72)*s,max(.004,.12*m.cos(a)**.72)*s,.018-.014*m.sin(a),m.cos(a)))
    knit(crown,30,.0016)
    if k==1:
        q=random.Random(3); y=o+.146
        for i in range(90):
            z=1-2*(i+.5)/90; a=i*2.39996; r=m.sqrt(1-z*z); d=(r*m.cos(a),z,r*m.sin(a)); l=.031*q.uniform(.88,1.1)
            tube([(d[0]*.008,y+d[1]*.008,.004+d[2]*.008),(d[0]*l,y+d[1]*l,.004+d[2]*l)],.0055,[KNIT,RIB][i%3==0],5,end=.0035)
def schal(k):
    o=[0,-.135][k]; w=[1.,.93][k]
    # Two wraps around the neck, wider at the bottom.
    for j,(y,a,b,r,tilt) in enumerate(((1.462,.108,.092,.034,.12),(1.503,.098,.083,.03,-.1))):
        n=48; g=16; vs=[]; fs=[]
        for i in range(n):
            t=m.tau*i/n
            for h in range(g):
                u=m.tau*h/g; rr=r*(1+.07*m.cos(3*u+t*2)+.09*m.sin(3*t+j*2)+.04*m.sin(7*t))
                vs.append(((a*w+rr*m.cos(u)*.8)*m.sin(t),o+y+rr*1.1*m.sin(u)-tilt*.16*m.cos(t),.004+(b*w+rr*m.cos(u)*.8)*m.cos(t)))
        for i in range(n):
            for h in range(g): p,q=i*g+h,i*g+(h+1)%g; r2=((i+1)%n)*g; fs.append((p,r2+h,r2+(h+1)%g,q))
        add(vs,fs,KNIT)
    # Loose ends down the chest with stripes and fringe.
    for x,l,z in((.035,.25,.0),(-.03,.2,.012)):
        rows=[]; path=[(1.475,.112),(1.43,.146),(1.36,.178),(1.27,.193),(1.475-l,.2)]
        path=[q for q in path if q[0]>=1.475-l]
        for i,(y,f) in enumerate(path):
            rows.append([(x*(1+.35*i/4)+s*(.026+.004*i/4),o+y,f*[1.,.96][k]+z+e*.007) for s,e in((-1,-1),(-1,1),(-.33,1.35),(.33,1.35),(1,1),(1,-1))])
        h=len(rows[0])
        for i in range(len(rows)-1):
            vs=rows[i]+rows[i+1]; add(vs,[(j,(j+1)%h,h+(j+1)%h,h+j) for j in range(h)],KNIT)
        a=rows[-1]; b=rows[-2]; mix=lambda t,j,out=0:tuple(a[j][c]+(b[j][c]-a[j][c])*t+(out if c==2 else 0) for c in range(3))
        for t in(.18,.42):
            q=[mix(t,1,.0022),mix(t,4,.0022),mix(t+.12,4,.0022),mix(t+.12,1,.0022)]; add(q,[(0,1,2,3)],RIB)
        for i in range(7):
            f=i/6; px=a[1][0]+(a[4][0]-a[1][0])*f; tube([(px,a[1][1]+.004,(a[0][2]+a[1][2])/2),(px+.002*m.sin(i*2),a[1][1]-.03,(a[0][2]+a[1][2])/2+.001)],.0032,[KNIT,RIB][i%2],5,end=.002)
jobs={"Strickmuetze0":lambda:muetze(0),"Strickmuetze1":lambda:muetze(1),"Schal0":lambda:schal(0),"Schal1":lambda:schal(1),"Namensschild":schild,"Lichtleiste":leiste,"Teller":teller,"Toastteller":toast,"Balken":balken,"Sauger":sauger,"Wischmopp":mopp,"Wachmarke":wache,"Uniformschuerze":schuerze,"Plakette":plakette}
if __name__=="__main__":
    names=sys.argv[1:] or list(jobs)
    if names==["list"]: print(" ".join(jobs)); sys.exit()
    for n in names: R.seed(sum(map(ord,n))); jobs[n](); save(n)

