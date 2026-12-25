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
ROWS=[(.73,.201,.166,.113),(.8,.197,.169,.108),(.93,.19,.175,.1),(1.08,.177,.169,.085),(1.15,.153,.176,.063),(1.22,.13,.181,.044),(1.34,.113,.171,.035)]
def schuerze():
    """Uniform apron for the preview cards."""
    def P(r,x,o=0): return (r[1]*x,r[0],r[2]-r[3]*x*x+.003*m.cos(13*x)*(r[0]<1.05)+o)
    n=20; c="164a40/cloth"
    for o in(0,-.004):
        vs=[P(r,-1+2*i/n,o) for i in range(n+1) for r in ROWS]; k=len(ROWS); f=[(k*i+j,k*i+j+k,k*i+j+k+1,k*i+j+1) for i in range(n) for j in range(k-1)]; add(vs,f if o==0 else [q[::-1] for q in f],c)
    e="ba976c/cloth"; tube([P(ROWS[0],-1+i/10) for i in range(21)],.0032,e,6)
    for s in(-1,1): tube([P(r,s) for r in ROWS],.0036,e,6)
    tube([P(ROWS[-1],-1+i/5) for i in range(11)],.004,e,6); tube([P(ROWS[3],-1+i/10) for i in range(21)],.0115,"986136/cloth",8)
    for s in(-1,1):
        a=P(ROWS[-1],s); tube([a,(s*.119,1.421,.087),(s*.124,1.458,.03),(s*.125,1.46,-.013),(s*.13,1.37,-.11),(0,1.225,-.125),(-s*.147,1.08,-.129)],.011,"ab7042/cloth",8); knob(a[0]*.96,a[1]-.012,a[2]+.012,.008,"dbab63/metal",10)
        w=P(ROWS[3],s); tube([w]+[(s*.188*m.cos(t),1.08,-.153*m.sin(t)) for t in[(j+1)*PI/19 for j in range(12)]],.012,"986136/cloth",8)
    tube([(.02,1.08,-.152),(.05,1.0,-.165),(.06,.95,-.158)],.009,"986136/cloth",7,end=.006); tube([(-.02,1.08,-.152),(-.045,1.01,-.165),(-.05,.93,-.158)],.009,"986136/cloth",7,end=.006)
    box(0,.92,.183,.2,.13,.008,"1b5649/cloth",.003); box(0,.984,.187,.2,.008,.006,"dbab63/cloth",.002); box(0,1.24,.186,.104,.04,.008,"edc580/metal",.003)
jobs={"Namensschild":schild,"Lichtleiste":leiste,"Teller":teller,"Toastteller":toast,"Balken":balken,"Sauger":sauger,"Wischmopp":mopp,"Wachmarke":wache,"Uniformschuerze":schuerze}
if __name__=="__main__":
    names=sys.argv[1:] or list(jobs)
    if names==["list"]: print(" ".join(jobs)); sys.exit()
    for n in names: R.seed(sum(map(ord,n))); jobs[n](); save(n)

