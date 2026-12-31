"""Technical fittings, glasses and earrings in metres, map houses in map units.
Run: KIEZ_OUT=/tmp/teile python kleinteile.py [Name ...], import see Kleinteile.md."""
import sys, os
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","laden"))
from einbau import *

def brille(small,c):
    """Origin between the eyes on the front of the frame."""
    c=c+"/metal" if c!="283332" else c+"/enamel"; back=-.091 if small else -.111
    for s in(-1,1):
        tube([(s*.034+.027*m.cos(a),.023*m.sin(a),0) for a in[m.tau*i/28 for i in range(29)]],.0018,c,7,caps=False); knob(s*.061,.004,0,.0034,c,8)
        tube([(s*.061,.004,0),(s*.075,.004,back*.4),(s*.09,0,back)],.0018,c,6); tube([(s*.007,0,0),(s*.0035,.0045,.002),(0,.005,.002)],.0017,c,6)
        ball(s*.0085,-.008,-.004,.002,.0045,.002,"f7edd1/enamel",8,6)
def ohr(k):
    knob(0,0,0,.006,"dbab63/metal" if k<3 else "c1c5c6/metal",10)
    if k==1: knob(0,-.007,.004,.008,"f7edd1/enamel",14)
    else: tube([(.016*m.cos(a),.016*(m.sin(a)-1),0) for a in[m.tau*i/28 for i in range(29)]],.0016,"dbab63/metal" if k==2 else "c1c5c6/metal",7,caps=False)
def haus(w,h,base,kind):
    box(4,.3,5,w+6,1,39,"1d3636/plain",0); box(0,h/2,0,w,h,33,base+"/plain",.6); box(0,h,0,w+3,2,36,("ecd4a7" if kind==1 else "a4baa8")+"/plain",.5)
    box(-9,h+2.5,1,12,3.4,11,"547474/plain",.6); [box(-9,h+3.4,-2+3*k,9,.6,1,"35504f/plain",.1) for k in range(3)]; lathe(12,h+1,-6,[(3,0),(3,5),(2.4,6),(0,6)],"86583c/plain",14)
    for s in(-1,1):
        for k in range(3): x=s*(7+6*k); box(x,h*.51,16.4,5.2,9.2,1,"efe0c4/plain",.2); box(x,h*.51,16.9,4,8,.6,"ffda92/lamp",.1); box(x,h*.51,17.2,.5,8,.3,"efe0c4/plain",0)
    box(0,5,16.7,7,10,1,"2b2a26/plain",.2); box(0,5.4,17.2,5,8,.4,"9fc4c0/lamp",.1)
    if kind==2:
        box(0,h*.53,17,w,2,2,"ce9e63/plain",.3)
        for k in range(7): box((k-3)*6,h*.76,16.6,4,8,1,"ffda92/lamp",.2)
    for k in range(9): box((k-4)*5,h*.77,19,5,1.3,7,("a94e37" if k%2 else "ead9b4")+"/plain",.2,pitch=.28); box((k-4)*5,h*.77-1.9,22.3,5,2,.5,("a94e37" if k%2 else "ead9b4")+"/plain",.15)
def baum():
    lathe(0,0,0,[(1.6,0),(1,2),(1,8),(0,8)],"805434/plain",10)
    for x,y,z,r,c in((0,11,0,6,"649566"),(3,9,2,4,"578858"),(-3,9.5,1,4.2,"6fa06d"),(0,15,-1,4,"74a672")): ball(x,y,z,r,r*1.05,r,c+"/plain",14,8)
def rosette(): lathe(0,-.07,0,[(.02,0),(.03,.01),(.05,.045),(.06,.06),(.06,.07),(0,.07)],"263639/enamel",28)
def gelenk(): lathe(0,-.075,0,[(0,0),(.035,.006),(.066,.04),(.075,.075),(.066,.11),(.035,.144),(.022,.16),(0,.16)],"343e43/enamel",28); lathe(0,-.004,0,[(.0755,0),(.077,.004),(.0755,.008)],"cb9351/metal",28)
def port(): box(0,0,0,.04,.052,.012,"17232a/enamel",.003); box(0,-.004,.0055,.026,.026,.004,"05090b/plain",0); [box(-.009+.006*k,.006,.0078,.002,.006,.001,"d9a85d/metal",0) for k in range(4)]
def kabel(): tube([(0,0,.004),(0,-.01,.03),(.002,-.1,.052),(.001,-.18,.045),(0,-.22,.01),(0,-.235,-.03)],.0065,"d9a85d/enamel",9); box(0,0,.012,.022,.022,.02,"e8dcc0/enamel",.003)
def podest(): lathe(0,-.5,0,[(0,0),(.47,0),(.5,.25),(.49,.8),(.46,1),(0,1)],"b1a58d/plain",72)
jobs={**{"Brille%d%d"%(s,k+1):(lambda s=s,c=c:brille(s,c)) for s in(0,1) for k,c in enumerate(("d9b685","283332","87452f"))},**{"Ohrschmuck%d"%k:(lambda k=k:ohr(k)) for k in(1,2,3)},
 **{"Kartenhaus%d"%k:(lambda k=k:haus(49,15+6*k,"3e7572",0)) for k in range(3)},"Kartencafe":lambda:haus(69,21,"ba7740",1),"Kartenmarkt0":lambda:haus(49,32,"3e7572",2),"Kartenmarkt1":lambda:haus(49,32,"994933",2),"Kartenbaum":baum,
 "Deckenrosette":rosette,"Kamerarohr":lambda:lathe(0,0,0,[(.021,0),(.021,1)],"b7bebe/metal",16),"Kugelgelenk":gelenk,"Netzport":port,"Netzkabel":kabel,
 **{"Netzled%d"%k:(lambda k=k:lathe_f(0,0,0,.016,.006,["1b2c33/enamel","53f4b4/lamp"][k],18)) for k in(0,1)},**{"Statusleiste%d"%k:(lambda k=k:box(0,0,0,.92,.018,.02,["a88a53/metal","54edd3/lamp"][k],.004)) for k in(0,1)},
 **{"Meldeleiste%d"%k:(lambda k=k:box(0,0,0,.114,.077,.5,["49efb0/lamp","ff4535/lamp"][k],.014)) for k in(0,1)},"Podest":podest}
def nadel():
    """Points at a spot on the ground, the tip is the origin."""
    lathe(0,0,0,[(0,0),(.012,.02),(.03,.07),(.075,.17),(.118,.27),(.128,.33),(.118,.385),(.085,.43),(.04,.452),(0,.456)],"f0b45c/enamel",32)
    for s in(-1,1):
        ball(0,.33,s*.112,.052,.07,.03,"4a2b1b/enamel",20,12); tube([(.016*m.sin(k*m.pi/6),.268+k*.0207,s*(.112+.0312*m.sin(m.pi*(k+.6)/7.2))) for k in range(7)],.0042,"d79a63/enamel",7)
def welle(): lathe(0,0,0,[(.17,0),(.21,0),(.216,.004),(.21,.012),(.17,.012),(.164,.006),(.17,0)],"f0b45c/enamel",48)
def blase():
    """Speech plate one metre wide and .3 high, the tail ends at the origin."""
    box(0,.25,0,1,.3,.035,"173a37/enamel",.017); box(0,.25,.004,.97,.27,.034,"fbf6ea/plain",.016)
    for k in range(8): w=.1*(1-k/8.); box(0,.106-.0125*k,0,w+.014,.0135,.035,"173a37/enamel",0); box(0,.112-.0125*k,.004,w,.0135,.034,"fbf6ea/plain",0)
jobs.update({"Hinweisnadel":nadel,"Hinweisring":welle,"Zurufblase":blase})
if __name__=="__main__":
    names=sys.argv[1:] or list(jobs)
    if names==["list"]: print(" ".join(jobs)); sys.exit()
    for n in names: R.seed(sum(map(ord,n))); jobs[n](); save(n)

