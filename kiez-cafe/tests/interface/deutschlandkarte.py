"""The country as a wooden puzzle with a landmark for every city, shown where other cities
are bought, see interface/staedte.gd. North is -z, one degree of latitude is 1 unit.
Every landmark stands on its own origin, its place goes along in Karten.json.
Run from kiez-cafe: KIEZ_OUT=/tmp/barista python tests/interface/deutschlandkarte.py [Name ...]
then from projekt: KIEZ_DEST=res://interface/modelle/ godot --headless -s ../tests/laden/einbau_import.gd -- Name ...
and KIEZ_OUT=/tmp/barista godot --headless -s ../tests/interface/deutschlandkarte_import.gd"""
import sys, os, json
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,os.path.join(HERE,"..","stadt"))
from wohnmoebel import *
LINE=[(8.65,54.91),(9.45,54.83),(9.95,54.78),(10.0,54.5),(10.9,54.35),(10.8,54.0),(11.4,53.93),(12.1,54.17),(12.5,54.45),(13.0,54.43),(13.4,54.65),(13.75,54.3),(13.9,53.95),(14.25,53.9),(14.35,53.25),(14.13,52.85),(14.6,52.6),(14.6,52.1),(14.75,51.7),(15.03,51.25),(14.8,50.85),(14.35,50.95),(13.5,50.65),(12.9,50.4),(12.3,50.2),(12.1,50.3),(12.5,49.9),(12.5,49.6),(13.0,49.3),(13.8,48.75),(13.5,48.55),(12.9,48.2),(13.0,47.75),(12.9,47.5),(12.2,47.65),(11.2,47.42),(10.45,47.5),(10.2,47.35),(9.6,47.55),(8.9,47.65),(8.5,47.62),(7.65,47.57),(7.55,48.0),(7.8,48.55),(8.2,48.98),(7.5,49.1),(6.75,49.15),(6.4,49.45),(6.45,49.85),(6.1,50.15),(6.25,50.5),(6.05,50.8),(6.1,51.2),(6.1,51.75),(6.75,51.95),(7.05,52.3),(7.0,52.65),(7.2,53.3),(7.1,53.6),(8.0,53.7),(8.3,53.5),(8.6,53.87),(9.0,53.88),(8.85,54.15),(8.7,54.4)]
RIVERS=[[(8.6,47.62),(7.65,47.62),(7.65,48.1),(8.3,49.0),(8.45,49.6),(8.1,50.0),(7.5,50.4),(7.0,50.9),(6.75,51.3),(6.3,51.75)],[(14.2,50.9),(13.7,51.1),(12.9,51.6),(12.0,51.95),(11.6,52.4),(11.0,53.0),(10.1,53.5),(9.2,53.85)],[(9.4,48.0),(10.0,48.4),(11.4,48.75),(12.1,49.0),(13.0,48.75),(13.4,48.56)],[(9.65,51.4),(9.4,51.9),(9.0,52.3),(9.2,52.9),(8.7,53.2),(8.5,53.5)]]
AT=dict(Leipzig=(12.37,51.34),Hamburg=(10.0,53.45),Koeln=(7.05,50.94),Stuttgart=(9.3,48.75),Frankfurt=(8.85,50.1),Muenchen=(11.58,48.1),Kiez=(13.4,52.5))
H=.34
def P(lon,lat): return ((lon-10.4)*.64*1.12,-(lat-51.15)*1.0)
def up(points,y0,y1,c):     # Seen from above, pushed up
    with at(0,0,0,0,-PI/2): prism([(x,-z) for x,z in points][::-1] if area(points)>0 else [(x,-z) for x,z in points],y0,y1,c)
def area(p): return sum(a[0]*-b[1]-b[0]*-a[1] for a,b in zip(p,p[1:]+p[:1]))*-1
def smooth(p,k=1):
    for _ in range(k): p=[q for a,b_ in zip(p,p[1:]+p[:1]) for q in((a[0]*.78+b_[0]*.22,a[1]*.78+b_[1]*.22),(a[0]*.22+b_[0]*.78,a[1]*.22+b_[1]*.78))]
    return p
def shrink(p,d):
    out=[]; n=len(p)
    for i in range(n):
        a,b_,c=p[i-1],p[i],p[(i+1)%n]; t=Vector((c[0]-a[0],c[1]-a[1])).normalized(); out.append((b_[0]+t.y*d,b_[1]-t.x*d))
    return out
def land():
    p=smooth([P(*q) for q in LINE]); s=1 if area(p)>0 else -1
    up(p,0,H-.05,"c79a66/wood"); q=shrink(p,-.045*s); up(q,H-.05,H,"7ba275/plain")
    for r in RIVERS: tube([(x,H-.005,z) for x,z in [P(*w) for w in r]],.03,"5f9ab0/enamel",6)
    R.seed(5); n=0
    while n<90:             # Woods in the low mountains
        lon,lat=R.choice([(10.6,50.6),(8.2,48.3),(13.2,49.0),(10.6,51.75),(9.0,51.2),(7.4,50.2),(11.9,50.1),(10.3,52.9),(12.6,53.4)]); lon+=R.gauss(0,.32); lat+=R.gauss(0,.18); x,z=P(lon,lat)
        if all(m.hypot(x-P(*a)[0],z-P(*a)[1])>.68 for a in AT.values()): lathe(x,H,z,[(0,0),(.075,.015),(.05,.11),(.06,.11),(.03,.2),(.035,.2),(0,.3)],["4f7d57/plain","5d8c5f/plain","44704f/plain"][n%3],7)
        n+=1
    for i in range(7): x,z=P(9.9+i*.5,47.62+(.05 if i%2 else -.02)); lathe(x,H-.02,z,[(.2,0),(.11,.2),(0,.36)],"a9a69c/plain",6); lathe(x,H+.18,z,[(.108,.0),(0,.165)],"f5f4ee/plain",6)
    with at(P(*AT["Kiez"])[0],H,P(*AT["Kiez"])[1],size=1.5): heimat()
def base(r=.34): lathe(0,0,0,[(0,0),(r,0),(r,.025),(r-.02,.035),(0,.035)],"efe6d2/plain",36)
def heimat():           # Home: corner house with awning and the big tower behind
    base(.4); box(-.08,.2,.05,.34,.33,.26,"e8b48a/plain",.01); prism_x_([(.07-.2,.365),(.07+.13,.365),(.05,.5)],-.26,.1,"a5482f/plain"); box(-.08,.13,.2,.34,.03,.1,"2f6b57/cloth",.004,0,.35); [box(-.18+i*.1,.27,.183,.05,.07,.006,"3a4a52/plain",0) for i in range(3)]; box(-.08,.07,.183,.24,.08,.006,"ffd98a/lamp",0)
    lathe(.2,.03,-.14,[(.03,0),(.016,.3),(.012,.52),(.012,.55)],"d9dde0/metal",12); ball(.2,.62,-.14,.07,.07,.07,"c9d2d8/metal",18,10); lathe(.2,.68,-.14,[(.01,0),(.004,.25),(0,.27)],"c8452f/plain",8)
def prism_x_(p,x0,x1,c):
    with at(0,0,0,PI/2): prism([(-z,y) for z,y in p][::-1],x0,x1,c)
def leipzig():          # Monument of the battle, stepped stone block with a round dome
    base(); S="a59d8c/plain"; D="8d8575/plain"
    box(0,.08,0,.44,.1,.36,D,.01); box(0,.2,0,.34,.16,.3,S,.015); [box(s*.13,.22,.155,.05,.2,.03,D,.01) for s in(-1,0,1)]; lathe(0,.27,0,[(.15,0),(.15,.16),(.13,.19),(.13,.25),(.15,.26),(.14,.3),(.1,.39),(.03,.45),(0,.46)],S,24); [box(.142*m.sin(m.tau*i/12),.42,.142*m.cos(m.tau*i/12),.03,.12,.03,D,.006,m.tau*i/12) for i in range(12)]; box(0,.74,0,.08,.03,.08,D,.006)
def hamburg():          # Concert hall with its glass wave on the brick store, a ship in front
    base(.38); box(0,.15,-.05,.46,.24,.24,"8a4632/plain",.008); [box(-.18+i*.06,.1+j*.06,.073,.025,.025,.006,"2f2622/plain",0) for i in range(7) for j in range(3)]
    n=14; top=[.62,.55,.5,.5,.53,.52,.47,.42,.41,.44,.46,.43,.42,.47,.55]; out=[(-.23,.28),(.23,.28)]+[(.23-.46*i/n,top[n-i]) for i in range(n+1)]; prism(out,-.17,.07,"9fc4d0/enamel"); [box(-.23+.46*i/n,.28+(top[i]-.28)/2,.073,.006,top[i]-.28-.02,.005,"e8f0f2/plain",0) for i in range(1,n)]; [box(0,.34+i*.06,.073,.45,.005,.005,"e8f0f2/plain",0) for i in range(1)]
    box(0,.065,.24,.34,.05,.09,"23272b/enamel",.012); box(0,.095,.24,.32,.016,.085,"c8452f/enamel",.004); box(-.04,.13,.24,.16,.05,.06,"f3eee0/enamel",.006); lathe(-.02,.15,.24,[(.018,0),(.018,.07),(0,.07)],"c8452f/enamel",12)
def koeln():            # Cathedral with two open spires
    base(.38); G="6f6a62/plain"; L="847d73/plain"; box(0,.17,-.06,.16,.28,.46,G,.008); prism_z_([(-.085,.31),(.085,.31),(0,.42)],-.29,.1,"57605c/plain"); box(0,.16,-.08,.36,.26,.13,G,.008); [box(s*.11,.12,-.06,.05,.18,.44,L,.006) for s in(-1,1)]; [box(s*.13,.17,-.24+i*.08,.03,.24,.018,L,.003) for s in(-1,1) for i in range(5)]
    for s in(-1,1):
        box(s*.082,.24,.17,.13,.42,.13,L,.008); box(s*.082,.5,.17,.105,.12,.105,G,.006); lathe(s*.082,.55,.17,[(.062,0),(.035,.16),(.012,.32),(.016,.33),(0,.38)],L,8); [lathe(s*.082+a*.055,.44,.17+e*.055,[(.014,0),(.014,.08),(0,.16)],G,6) for a in(-1,1) for e in(-1,1)]; [box(s*.082,.16+j*.15,.2365,.05,.1,.006,"3a3a40/plain",.01) for j in range(2)]
    box(0,.2,.17,.05,.3,.1,G,.004); lathe_f(0,.3,.222,.035,.006,"d9a441/plain",16)
def prism_z_(p,z0,z1,c): prism(p,z0,z1,c)
def stuttgart():        # Television tower over vineyards
    base(); [box(0,.05+i*.035,-.14-i*.045,.5-i*.06,.03,.1,["7da05c/plain","6b8f50/plain"][i%2],.008) for i in range(4)]; lathe(0,.03,.04,[(.05,0),(.03,.14),(.018,.4),(.018,.62)],"d6d2c8/plain",16); lathe(0,.62,.04,[(.03,0),(.085,.05),(.09,.1),(.08,.14),(.07,.14),(.07,.16),(.03,.18),(0,.18)],"8f979c/metal",24); lathe(0,.685,.04,[(.0905,0),(.0925,.018),(.0905,.03)],"2b3a44/enamel",24); lathe(0,.8,.04,[(.012,0),(.01,.12),(.005,.13),(.003,.27),(0,.28)],"c8452f/plain",8); lathe(0,.89,.04,[(.0125,0),(.0115,.05)],"f3eee0/plain",8)
def frankfurt():        # Towers of the banks, the tallest with its mast
    base(.38)
    for x,z,w,h,c in((-.2,.06,.11,.38,"7f97a3"),(.18,.1,.1,.44,"a7b4ba"),(.02,.16,.13,.27,"c2b49a"),(.2,-.1,.12,.56,"5f7f8e"),(-.16,-.14,.13,.5,"8a9aa2")):
        box(x,.03+h/2,z,w,h,w,c+"/enamel",.008); [box(x,.06+j*.035,z,w*1.012,.008,w*1.012,"2b3a44/plain",0) for j in range(int(h/.035)-1)]
    prism_y3([(0,-.11),(.095,.055),(-.095,.055)],.03,.72,"d9d3c0/enamel",0,-.03); [prism_y3([(0,-.113),(.098,.057),(-.098,.057)],.08+j*.045,.09+j*.045,"4a5a62/plain",0,-.03) for j in range(14)]; lathe(0,.72,-.03,[(.03,0),(.02,.1),(.006,.12),(.004,.28),(0,.29)],"f0c23c/enamel",8)
    lathe(-.2,.41,.06,[(.055,0),(.02,.09),(0,.16)],"7f97a3/enamel",4)
def prism_y3(p,y0,y1,c,x,z):
    with at(x,0,z,0,-PI/2): prism([(a,-e) for a,e in p][::-1],y0,y1,c)
def muenchen():         # Church of our lady with its two onion domes
    base(.38); B="a5583f/plain"; box(0,.17,-.1,.24,.28,.36,B,.008); prism([(-.13,.31),(.13,.31),(0,.48)],-.28,.08,"b0462c/plain"); [box(s*.122,.2,-.24+i*.07,.006,.16,.025,"3a3a40/plain",0) for s in(-1,1) for i in range(5)]
    for s in(-1,1): box(s*.105,.3,.13,.13,.54,.13,B,.008); [box(s*.105,.18+j*.15,.1965,.035,.08,.006,"3a3a40/plain",.008) for j in range(3)]; lathe(s*.105,.57,.13,[(.06,0),(.06,.04),(.072,.06),(.076,.1),(.06,.145),(.03,.17),(.022,.2),(.028,.215),(.008,.25),(.004,.31),(0,.315)],"5f9a86/enamel",20); lathe_f(s*.105,.53,.1965,.03,.005,"f0d264/plain",14)
    box(0,.17,.1,.1,.28,.06,B,.004); lathe(.28,.035,.16,[(.03,0),(.034,.07),(.034,.075),(0,.075)],"e8b23c/enamel",14); lathe(.28,.11,.16,[(.036,0),(.034,.02),(0,.03)],"fff6dc/plain",14); tube([(.312,.05,.16),(.335,.06,.16),(.335,.09,.16),(.312,.1,.16)],.006,"e8b23c/enamel",6)
def becher(): lathe(0,0,0,[(0,0),(.045,0),(.06,.13),(.064,.13),(.064,.15),(.05,.165),(0,.165)],"f3eee0/enamel",16); lathe(0,.035,0,[(.0505,0),(.0585,.065)],"2f6b57/enamel",16); lathe(0,.13,0,[(.065,0),(.065,.02),(.05,.036),(0,.036)],"c8553d/enamel",16)
def ring(): lathe(0,.004,0,[(.4,0),(.44,0),(.44,.03),(.4,.03),(.4,0)],"f0a63c/plain",48)
things=dict(KarteLand=land,KarteLeipzig=leipzig,KarteHamburg=hamburg,KarteKoeln=koeln,KarteStuttgart=stuttgart,KarteFrankfurt=frankfurt,KarteMuenchen=muenchen,KarteBecher=becher,KarteRing=ring)
if __name__=="__main__":
    for n in sys.argv[1:] or list(things): R.seed(sum(map(ord,n))); things[n](); save(n)
    json.dump({"Karte"+k:[P(*v)[0],H,P(*v)[1]] for k,v in AT.items() if k!="Kiez"},open(os.path.join(out,"Karten.json"),"w"))
