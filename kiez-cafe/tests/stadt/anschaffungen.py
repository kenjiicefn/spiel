"""Two big purchases for each home, from the dartboard in the cellar to the sports car on a
turntable in the penthouse. Pieces for a wall have their back on z=0, the others stand around
the origin, all look towards +z. Zug, Tanzboden and ...L parts move or glow, see wohnung.gd.
Run from kiez-cafe: KIEZ_OUT=/tmp/barista python tests/stadt/anschaffungen.py [Name ...]
then from projekt: KIEZ_DEST=res://stadt/wohnungen/ godot --headless -s ../tests/laden/einbau_import.gd -- Name ..."""
import sys, os
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
from zockerecke import *
RED="b8281f/enamel"; GRN="2c7a5a/cloth"
def disc(x,y,z,r,c,d=.004,n=32): lathe_f(x,y,z,r,d,c,n)
# ------------------------------------------------------------ cellar
def dartscheibe():      # Origin is the bull, hangs on the wall
    box(0,0,.03,.62,.62,.05,"3a2a1e/wood",.01); [box(s*.45,0,.035,.3,.66,.03,"4a3626/wood",.008,-s*.25) for s in(-1,1)]; disc(0,0,.056,.27,"15181b/cloth",.012,40)
    for i in range(20):
        a=m.tau*i/20; c,e=("efe3c4/cloth","c8402f/plain") if i%2 else ("1b1e21/cloth","2f8a5a/plain")
        for r0,r1,t in((.03,.11,c),(.11,.122,e),(.122,.2,c),(.2,.214,e)):
            w=PI/20; add([(q*m.sin(a+s*w),q*m.cos(a+s*w),.0695) for s,q in((-1,r0),(1,r0),(1,r1),(-1,r1))],[(3,2,1,0)],t)
        text(str([20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5][i]),.24*m.sin(a),.24*m.cos(a),.07,.035,"f4efe2/plain",.002)
    disc(0,0,.0685,.03,"2f8a5a/plain",.003,18); disc(0,0,.071,.013,"c8402f/plain",.003,14)
    for x,y,c in((.02,.05,"d9a441"),(.05,.165,"3f7d8a"),(-.09,-.02,"c8452f")):
        rod((x,y,.07),(x-.005,y+.012,.2),.011,CH,7); [box(x-.005,y+.014,.215,.05,.002,.05,c+"/plain",0,0,0,q) for q in(0,PI/2)]
def kuehlschrank():     # Round edged fridge full of stickers, magnets and a crate on top
    c="5f9a94/enamel"; box(0,.74,.3,.62,1.36,.56,c,.07); box(0,1.16,.59,.6,.46,.05,c,.04); box(0,.53,.59,.6,.76,.05,c,.04); [box(s*.24,.03,.3+q*.2,.05,.06,.05,K,.008) for s in(-1,1) for q in(-1,1)]; [tube([(-.24,y-.09,.6),(-.24,y-.08,.65),(-.24,y+.08,.65),(-.24,y+.09,.6)],.011,CH,8) for y in(1.1,.78)]; box(.1,1.31,.617,.2,.035,.006,CH,.004)
    for x,y,w,h,t,q in((.08,1.08,.13,.09,"f0d264",.2),(.2,1.18,.07,.07,"c8452f",.6),(.12,.72,.16,.12,"f3eee0",-.12),(-.02,.56,.1,.1,"e88b76",.5),(.18,.5,.09,.13,"3b6ea5",.1),(.0,.36,.14,.06,"d9a441",-.3),(.17,.3,.07,.07,"7a4f8c",.3)): box(x,y,.617,w,h,.003,t+"/plain",.001,0,0,q)
    disc(.2,1.02,.617,.03,"2f8a5a/plain",.006,18); text("KIEZ",.08,1.08,.621,.045,"2b2620/plain",.002); tube([(.1,.86,.63),(.14,.82,.63),(.18,.86,.63)],.006,"c8452f/enamel",6)
    with at(0,1.42,.3):
        [box(0,.05+i*.08,s*.17,.44,.05,.014,"c8452f/enamel",.003) for i in range(3) for s in(-1,1)]; [box(s*.215,.13,0,.014,.24,.34,"c8452f/enamel",.003) for s in(-1,1)]; box(0,.02,0,.42,.012,.32,"a03626/enamel",.002); [turn(-.15+i*.1,.03,-.09+j*.09,[(0,0),(34,0),(34,150),(13,200),(13,255),(0,255)],["5a3a20","2f5f45"][(i+j)%2]+"/enamel",12) for i in range(4) for j in range(3)]
# ------------------------------------------------------------ old tenement
def haengesessel():     # Woven egg on a bow
    lathe(0,0,0,[(0,0),(.5,0),(.5,.03),(.47,.05),(0,.05)],"2b2f33/metal",36); tube([(0,.05,-.44),(0,.9,-.6),(0,1.6,-.52),(0,1.98,-.2),(0,2.02,.02)],.03,"2b2f33/metal",12); rod((0,2.0,.02),(0,1.86,.02),.012,GOLD)
    n=18; C="c79a5f/wood"
    def P(a,t): r=.47*m.sin(t)**.8; return (r*m.sin(a),1.1-.74*m.cos(t)*(1. if m.cos(t)<0 else .98),r*m.cos(a)*.86+.02)
    for i in range(n): a=.95+(m.tau-1.9)*i/(n-1); tube([P(a,.06+(PI-.12)*j/14) for j in range(15)],.0085,C,6)
    for j in range(1,15): t=PI*j/15; tube([P(.95+(m.tau-1.9)*i/20,t) for i in range(21)],.0075,C,6)
    tube([P(.95,.02+(PI-.04)*j/20) for j in range(21)],.02,C,8); tube([P(-.95,.02+(PI-.04)*j/20) for j in range(21)],.02,C,8)
    ball(0,.62,.05,.36,.14,.3,"f3eadb/cloth",20,10); ball(0,.98,-.22,.3,.3,.12,"f3eadb/cloth",18,10); pillow(.12,.84,.02,.32,.3,.13,"5f8290/cloth",-.3,-.35); crumple(-.16,.72,.14,.4,.4,"d9a05f",16,4,.1)
def flipper():          # Pinball machine "Kaffeefahrt"
    c="7a2433/enamel"
    for x in(-.3,.3): rod((x,0,.16),(x,.72,.2),.045,CH); rod((x,0,1.3),(x,.62,1.24),.045,CH); [lathe(x,0,z,[(.03,0),(.03,.02),(0,.03)],K,10) for z in(.16,1.3)]
    with at(0,.84,.74,0,.105):
        box(0,-.06,0,.72,.3,1.34,c,.01); box(0,.095,0,.64,.012,1.24,"1d4a5c/plain",.002); [box(s*.345,.1,0,.03,.05,1.34,CH,.006) for s in(-1,1)]; box(0,.1,.665,.72,.05,.03,CH,.006)
        for x,z,t in((-.14,-.28,"c8452f"),(.14,-.3,"d9a441"),(0,-.1,"f3eee0")): lathe(x,.1,z,[(.055,0),(.055,.02),(.04,.024),(.04,.05),(.058,.054),(.05,.07),(0,.074)],t+"/enamel",22)
        [box(s*.1,.115,.44,.15,.022,.03,"f3eee0/enamel",.008,-s*.45) for s in(-1,1)]; [box(s*.24,.115,.3,.015,.03,.26,"d9a441/enamel",.004,s*.35) for s in(-1,1)]; [box(-.2+i*.1,.118,-.5,.05,.03,.012,["c8452f","f0d264","2f8a5a","3b6ea5","e88b76"][i]+"/enamel",.002) for i in range(5)]; ball(.27,.118,.48,.014,.014,.014,CH,12,8)
        [lathe(-.2+i*.08,.1,.12-.05*abs(i-2.5),[(.016,0),(0,.004)],["ffd257","ff6fb4","5cf2a0"][i%3]+"/lamp",12) for i in range(6)]; box(0,-.03,.68,.1,.14,.012,"2b2f33/metal",.004); rod((.28,-.02,.67),(.28,-.02,.78),.022,CH); knob(.28,-.02,.79,.022,K,10); [box(s*.365,.0,.5,.012,.04,.04,"c8452f/enamel",.006) for s in(-1,1)]
    box(0,1.42,.14,.76,.72,.24,c,.012); box(0,1.44,.264,.68,.56,.01,"241a33/plain",.002); disc(0,1.5,.27,.2,"ff8a4a/lamp",.003,30); prism([(-.11,1.58),(-.085,1.38),(.085,1.38),(.11,1.58)],.274,.28,"fff0d8/lamp"); tube([(.1,1.54,.277),(.16,1.53,.277),(.155,1.46,.277),(.09,1.44,.277)],.011,"fff0d8/lamp",6); text("KAFFEEFAHRT",0,1.235,.272,.085,"ffd257/lamp",.006); [box(-.24+i*.08,1.7,.272,.05,.05,.004,["ffd257","ff6fb4"][i%2]+"/lamp",.002) for i in range(7)]; box(0,1.79,.14,.78,.03,.26,CH,.006); [box(s*.382,1.42,.14,.006,.6,.16,GOLD,.002) for s in(-1,1)]
# ------------------------------------------------------------ loft
def billardtisch():     # 2.4 x 1.35, with lamps hanging over it
    for x in(-.95,.95):
        for z in(-.45,.45): turn(x,0,z,[(0,0),(60,0),(70,20),(45,60),(60,160),(75,420),(55,520),(80,560),(80,620),(0,620)],WAL,18)
    box(0,.68,0,2.3,.16,1.25,WAL,.02); box(0,.77,0,2.16,.02,1.1,GRN,.002); [box(0,.8,s*.62,2.4,.07,.13,WAL,.016) for s in(-1,1)]; [box(s*1.14,.8,0,.13,.07,1.34,WAL,.016) for s in(-1,1)]; [box(q*.53,.8,s*.545,.92,.04,.03,GRN,.008) for s in(-1,1) for q in(-1,1)]; [box(s*1.065,.8,0,.03,.04,.9,GRN,.008) for s in(-1,1)]
    for x in(-1.06,0,1.06):
        for s in(-1,1): lathe(x,.779,s*.55,[(.058,0),(.06,.03),(.07,.058),(.05,.058),(.048,.004),(0,.002)],K,18); [lathe(x,.835,s*.55,[(.07,0),(.075,.002),(.056,.004)],GOLD,18)]
    [disc2(x,.8365,s*.62,.012,"f3eee0/plain") for x in(-.8,-.53,-.27,.27,.53,.8) for s in(-1,1)]; r=.03; tones=["f0c23c","2f5aa8","c8402f","6b3f8c","e08a2f","2f8a5a","8a2f2f","1a1c1f","f0c23c","2f5aa8","c8402f","6b3f8c","e08a2f","2f8a5a","8a2f2f"]; i=0
    for j in range(5):
        for k in range(j+1): x,z=.45+j*r*1.76,(k-j/2)*r*2.04; ball(x,.81,z,r,r,r,tones[i]+"/enamel",14,10); i>7 and lathe(x,.81-r*.4,z,[(r*.93,0),(r*1.01,r*.4),(r*.93,r*.8)],"f7f2e6/enamel",14); i+=1
    ball(-.5,.81,.05,r,r,r,"f7f2e6/enamel",14,10); tube([(-.57,.825,.055),(-1.3,.94,.14),(-1.75,1.0,.2)],.008,"c79a66/wood",8,.014); tube([(-.3,.845,-.7),(1.1,.845,-.64)],.007,"c79a66/wood",8,.013); box(.9,.85,.62,.022,.022,.022,"3b6ea5/plain",.002)
def disc2(x,y,z,r,c): lathe(x,y,z,[(r,0),(0,.002)],c,12)
def billardlampe():     # Hangs from the ceiling, origin on the floor under it
    rod((-.7,4.2,0),(-.7,1.95,0),.01,GOLD,6); rod((.7,4.2,0),(.7,1.95,0),.01,GOLD,6); rod((-.85,1.95,0),(.85,1.95,0),.03,GOLD); [(lathe(x,1.66,0,[(.2,0),(.19,.02),(.07,.2),(.03,.29),(0,.29)],"1f5a44/enamel",26),lathe(x,1.664,0,[(.185,0),(.06,.18),(0,.18)],"fff1cc/lamp",24)) for x in(-.62,0,.62)]
def motorrad():         # Café racer, front to +x
    def wheel(x):
        with at(x,.33,0,0,PI/2): lathe(0,-.055,0,[(.27,0),(.315,.012),(.33,.055),(.315,.098),(.27,.11),(.255,.055),(.27,0)],"1b1d1f/cloth",40); lathe(0,-.04,0,[(.24,0),(.27,0),(.27,.08),(.24,.08),(.24,0)],CH,40); lathe(0,-.07,0,[(0,0),(.05,0),(.05,.14),(0,.14)],"3b4248/metal",18); lathe(0,.045,0,[(.05,0),(.13,0),(.13,.008),(.05,.008)],CH,26)
        [rod((x+.05*m.cos(a),.33+.05*m.sin(a),q*.03),(x+.245*m.cos(a+.3*q),.33+.245*m.sin(a+.3*q),0),.005,CH,4) for i in range(14) for a in[m.tau*i/14] for q in(-1,1)]
    wheel(-.7); wheel(.72); B="23272b/metal"; T="1f4f45/enamel"
    [tube([(.72,.33,s*.085),(.5,.86,s*.085),(.46,.95,s*.085)],.022,CH,10) for s in(-1,1)]; box(.49,.87,0,.07,.03,.22,K,.01); tube([(.45,.84,0),(.1,.78,0),(-.4,.72,0),(-.85,.76,0)],.024,B,10); tube([(.45,.8,0),(.28,.3,0),(-.3,.26,0),(-.36,.7,0)],.022,B,10); [tube([(-.3,.3,s*.08),(-.7,.33,s*.1)],.02,B,8) for s in(-1,1)]; [tube([(-.68,.36,s*.1),(-.55,.72,s*.09)],.016,CH,8) for s in(-1,1)]
    [lathe(-.655,.4+i*.035,s*.1,[(.03,0),(.03,.012)],"c8452f/enamel",12) for i in range(7) for s in(-1,1)]
    # Tank, seat with a hump, engine with fins.
    ball(.14,.86,0,.3,.13,.145,T,24,14); box(.14,.9,0,.5,.02,.03,GOLD,.006); lathe(.22,.975,0,[(.03,0),(.03,.016),(0,.018)],CH,14); pillow(-.36,.83,0,.5,.1,.24,"6b3a24/cloth"); ball(-.66,.86,0,.16,.1,.12,T,18,10); [box(-.5+i*.07,.883,0,.008,.006,.2,"4a2718/cloth",.002) for i in range(5)]
    box(-.02,.42,0,.42,.24,.24,"59626a/metal",.04); [lathe_z(.06,.4,s*.13,.11,.03,CH) for s in(-1,1)]; [box(.1,.56+i*.028,0,.22,.012,.24,"aab3b6/metal",.004) for i in range(7)]; box(.1,.765,0,.2,.05,.2,"59626a/metal",.014)
    for s in(-1,1): tube([(.2,.7,s*.07),(.34,.58,s*.1),(.3,.32,s*.13),(.05,.24,s*.15),(-.4,.27,s*.16)],.022,CH,10); tube([(-.4,.27,s*.16),(-.98,.34,s*.17)],.04,CH,14,.046); tube([(.45,.95,s*.02),(.5,.97,s*.18),(.42,.93,s*.3)],.012,CH,8); tube([(.44,.935,s*.25),(.38,.915,s*.36)],.018,K,10); tube([(.43,.94,s*.28),(.34,1.08,s*.34)],.006,CH,6); ball(.32,1.1,s*.35,.012,.035,.05,CH,12,8)
    with at(.58,.93,0,PI/2): lathe_z(0,0,0,.1,.1,K); disc(0,0,.055,.088,"fff3cf/lamp",.012,26); lathe_ring(0,0,.06,.1,.012,CH,.02)
    ball(-.82,.86,0,.02,.035,.05,"ff3b2f/lamp",12,8); tube([(-.05,.26,.13),(-.1,.02,.26)],.012,K,8); box(-.1,.01,.27,.08,.015,.05,K,.004); tube([(.95,.52,0),(.72,.69,0),(.5,.58,0)],.02,T,8); box(.0,.012,0,2.0,.02,.9,"2b2f33/cloth",.004)
def lathe_z(x,y,z,r,d,c,n=24):
    with at(x,y,z,0,PI/2): lathe(0,-d/2,0,[(0,0),(r-.01,0),(r,.01),(r,d-.01),(r-.01,d),(0,d)],c,n)
# ------------------------------------------------------------ town house
def weinwand():         # 1.7 wide, lit cabinet with bottles lying in rows
    box(0,1.2,.03,1.7,2.4,.05,"2a1d16/wood",.006); [box(s*.83,1.2,.24,.05,2.4,.46,WAL,.008) for s in(-1,1)]; [box(0,y,.24,1.7,.05,.48,WAL,.008) for y in(.03,2.38)]; box(0,.5,.24,1.62,.04,.44,WAL,.006); Q=random.Random(5)
    for j in range(8):
        y=.62+j*.19; rod((-.8,y-.045,.4),(.8,y-.045,.4),.014,GOLD,6); rod((-.8,y-.045,.14),(.8,y-.045,.14),.014,GOLD,6); j%2==0 and box(0,y-.07,.06,1.56,.012,.012,"ffd9a0/lamp",.002)
        for i in range(12):
            if Q.random()<.13: continue
            x=-.73+i*.133
            with at(x,y,.1,0,PI/2): c=["16301f","3a1620","5a3a20","223a2a"][Q.randrange(4)]; lathe(0,0,0,[(0,0),(.036,0),(.038,.01),(.038,.2),(.014,.26),(.014,.33),(0,.33)],c+"/enamel",8); lathe(0,.27,0,[(.0152,0),(.0152,.062),(0,.063)],["c8452f","d9a441","2b2f33","8a2f3a"][Q.randrange(4)]+"/enamel",8); lathe(0,.08,0,[(.0386,0),(.0386,.08)],"efe4c8/plain",8)
    for s in(-1,1): box(s*.4,.27,.25,.74,.36,.42,"8a5a34/wood",.01); text(["BAROLO","RIESLING"][s>0],s*.4,.27,.463,.085,"2a1d16/plain",.003); [box(s*.4,.12+i*.15,.463,.74,.006,.004,"5a3a20/wood",0) for i in range(3)]
    tube([(0,.53,.47),(0,2.34,.47)],.012,GOLD,6); rod((-.84,2.415,.3),(.84,2.415,.3),.02,GOLD)
def modellbahn():       # Table with a small quarter of the town, the train is a model of its own
    [rod((x,0,z),(x,.66,z),.07,WAL) for x in(-1.02,1.02) for z in(-.58,.58)]; box(0,.7,0,2.25,.1,1.35,WAL,.014); box(0,.757,0,2.17,.02,1.27,"6f9a4f/cloth",.004); [box(0,.79,s*.66,2.25,.09,.03,WAL,.008) for s in(-1,1)]; [box(s*1.11,.79,0,.03,.09,1.35,WAL,.008) for s in(-1,1)]
    path=[oval(i/72) for i in range(73)]; n=72
    for i in range(n): (x,z,t)=oval(i/n); box(x,.772,z,.02,.008,.085,"5a4030/wood",.001,-t); 
    for o in(-.021,.021): tube([(x+o*m.sin(t),.781,z+o*-m.cos(t)) for x,z,t in path],.0035,CH,5,None,False)
    box(-.1,.769,.02,1.3,.005,.16,"6a6c6e/stone",0); [box(-.65+i*.13,.772,.02,.06,.002,.008,"f3eee0/plain",0) for i in range(10)]
    for i,(x,z,w,h) in enumerate(((-.62,-.2,.2,.2),(-.36,-.21,.22,.27),(-.08,-.2,.2,.18),(.22,-.21,.24,.3),(-.5,.24,.24,.17),(.1,.25,.3,.13))):
        c=["d9a06c","e6d3ac","b46a4e","9fb0a2","c98f78","efe3cb"][i]; box(x,.765+h/2,z,w,h,.17,c+"/plain",.003); prism_r(x,.765+h,z,w+.02,.08,.19,["a5482f","8f3a32","34474f"][i%3]+"/plain"); s=1 if z<0 else -1; [box(x-w/2+.04+q*(w-.08)/2,.81+k*.065,z+s*.086,.028,.036,.003,"ffdf9c/lamp",0) for q in range(3) for k in range(int((h-.04)/.065))]
    for x,z,s in((.52,.12,1.),(.62,.27,.8),(.5,-.18,.9),(-.82,.05,.8),(.68,-.05,1.1),(-.15,.3,.7),(-.28,.24,.9)): rod((x,.765,z),(x,.82,z),.012,"6b4a30/wood",5); [lathe(x,.79+k*.045*s,z,[(.05*s-k*.011,0),(0,.075*s)],"3a6b45/cloth",9) for k in range(3)]
    box(-.62,.79,.5,.34,.05,.07,"c9b48c/stone",.004); [rod((-.75+i*.13,.81,.5),(-.75+i*.13,.9,.5),.008,IRON,5) for i in range(3)]; box(-.62,.905,.5,.36,.012,.1,"8f3a32/plain",.003); text("LINDENPLATZ",-.62,.93,.5,.036,"f3eee0/plain",.004); box(.85,.83,.5,.12,.05,.12,"2b2f33/enamel",.008); knob(.85,.86,.5,.022,"c8452f/enamel",12)
def oval(f):
    """Point and direction on the track, 1.72 x .94 with round ends."""
    a,r=.39,.47; L=4*a+m.tau*r; d=(f%1)*L
    if d<2*a: return(-a+d,r,0)
    d-=2*a
    if d<PI*r: q=d/r; return(a+r*m.sin(q),r*m.cos(q),q)
    d-=PI*r
    if d<2*a: return(a-d,-r,PI)
    q=(d-2*a)/r; return(-a-r*m.sin(q),-r*m.cos(q),PI+q)
def prism_r(x,y,z,w,h,d,c): prism([(x-w/2,y),(x+w/2,y),(x,y+h)],z-d/2,z+d/2,c)
def zug():              # One engine with two carriages is bent over the track piece by piece, this is the engine
    box(0,.02,0,.15,.018,.045,K,.003); with_boiler("2f5a4f/enamel"); [lathe_z(x,.014,s*.021,.0125,.005,"c8452f/enamel",12) for x in(-.05,-.018,.014,.046) for s in(-1,1)]; box(-.05,.062,0,.05,.05,.046,"2f5a4f/enamel",.004); box(-.05,.09,0,.058,.008,.054,K,.002); ball(.076,.05,0,.004,.006,.006,"fff3cf/lamp",8,6)
def with_boiler(c):
    with at(0,.05,0,0,0,-PI/2): lathe(0,-.03,0,[(0,0),(.018,0),(.018,.1),(0,.104)],c,16)
    lathe(.05,.064,0,[(.006,0),(.005,.022),(.009,.03),(0,.03)],K,10); lathe(.015,.064,0,[(.008,0),(.007,.008),(0,.013)],GOLD,10)
def waggon():
    box(0,.022,0,.13,.012,.044,K,.002); box(0,.055,0,.13,.055,.046,"c8452f/enamel",.004); box(0,.085,0,.134,.01,.05,"e9e1cc/enamel",.004); [box(-.048+i*.024,.06,s*.0235,.015,.02,.001,"ffdf9c/lamp",0) for i in range(5) for s in(-1,1)]; [lathe_z(x,.012,s*.021,.0105,.005,"2b2f33/metal",10) for x in(-.045,.045) for s in(-1,1)]
# ------------------------------------------------------------ penthouse
def loft_(rows,c,caps=True):
    """Skin over cross sections, each a closed ring of the same number of points."""
    n=len(rows[0]); vs=[p for r in rows for p in r]; fs=[]
    for j in range(len(rows)-1):
        for i in range(n): k=(i+1)%n; fs.append((j*n+i,j*n+k,(j+1)*n+k,(j+1)*n+i))
    if caps: fs+=[tuple(range(n))[::-1],tuple((len(rows)-1)*n+i for i in range(n))]
    add(vs,fs,c)
def mix(keys,z):
    for (a,*p),(e,*q) in zip(keys,keys[1:]):
        if a<=z<=e: t=(z-a)/(e-a); t=t*t*(3-2*t); return [u+(v-u)*t for u,v in zip(p,q)]
    return list(keys[-1][1:])
def sportwagen():       # Mid engine, front to +z, on a round plate of stone and gold
    lathe(0,0,0,[(0,0),(1.82,0),(1.85,.02),(1.85,.07),(1.8,.1),(0,.1)],"23272b/stone",72); [lathe(0,.1,0,[(r,0),(r+.02,.003),(r+.04,0)],GOLD,72) for r in(1.72,)]
    P="d8261c/enamel"; B="14171a/enamel"
    with at(0,.1,0,size=.87):
        # z, half width, floor, shoulder, crown in the middle
        body=[(-2.15,.84,.34,.72,.76),(-1.95,.95,.2,.82,.84),(-1.3,1.0,.14,.86,.9),(-.5,.93,.13,.76,.82),(.3,.91,.13,.68,.72),(1.3,.99,.13,.8,.68),(1.85,.92,.15,.56,.52),(2.2,.74,.2,.36,.38)]
        rows=[]
        for i in range(45):
            z=-2.15+4.35*i/44; w,f,s,t=mix(body,z); h=s-f; half=[(0,f),(w*.8,f),(w*.97,f+h*.12),(w*.93,f+h*.38),(w,f+h*.68),(w*.95,f+h*.92),(w*.8,s+.005),(w*.45,(s+t)/2+.012),(0,t)]; rows.append([(x,y,z) for x,y in half]+[(-x,y,z) for x,y in half[-2:0:-1]])
        loft_(rows,P)
        cab=[(-1.55,.3,.8,.84),(-1.1,.56,.8,1.0),(-.45,.66,.72,1.12),(.05,.66,.66,1.1),(.55,.64,.62,.9),(1.02,.5,.6,.68)]; rows=[]
        for i in range(25):
            z=-1.55+2.57*i/24; w,f,t=mix(cab,z); half=[(0,f),(w*1.12,f),(w*1.02,f+(t-f)*.55),(w*.84,f+(t-f)*.9),(w*.5,t-.004),(0,t)]; rows.append([(x,y,z) for x,y in half]+[(-x,y,z) for x,y in half[-2:0:-1]])
        loft_(rows,"1a2329/enamel")
        # Painted roof with two lines, pillars, engine lid with slats.
        rr=[]
        for i in range(9): z=-.62+.72*i/8; w,f,t=mix(cab,z); rr.append([(-w*.55,t+.004,z),(w*.55,t+.004,z),(w*.5,t+.016,z),(-w*.5,t+.016,z)])
        loft_([r[::-1] for r in rr],P); [box(0,.97-.04*i,-1.02-.11*i,.7-.05*i,.012,.09,B,.003,0,-.3) for i in range(5)]
        for s in(-1,1):
            tube([(s*.6,1.0,-.35),(s*.64,.86,.3),(s*.52,.69,.95)],.018,P,8); tube([(s*.58,1.03,-.5),(s*.62,.94,-1.0),(s*.5,.86,-1.5)],.03,P,8)
            # Side intake, sill, mirror, door line.
            box(s*.935,.55,-.72,.06,.26,.4,B,.03,s*.12); box(s*.95,.17,-.02,.06,.06,1.7,B,.01); tube([(s*.66,.8,.5),(s*.9,.86,.46)],.012,B,6); ball(s*.97,.88,.45,.1,.055,.07,P,14,8); tube([(s*.925,.64,.45),(s*.94,.5,.52),(s*.925,.24,.45)],.004,B,5); tube([(s*.945,.69,-.45),(s*.94,.4,-.42),(s*.92,.24,-.3)],.004,B,5)
            # Lamps, front intake, exhausts, diffuser.
            def top(x,z): w,f,S_,t=mix(body,z); q=abs(x)/w; return (S_+(t-S_)*min(1,(.8-q)/.8) if q<.8 else S_-.06*(q-.8)/.15)+.012
            for a,e in((.0,.016),(.1,.009)): tube([(s*x,top(x,z-a),z-a) for x,z in((.4,2.04),(.52,1.98),(.64,1.88),(.74,1.72),(.79,1.55))],e,"fff6dc/lamp",7)
            box(s*.45,.25,2.14,.44,.1,.14,B,.02,s*.25); box(s*.47,.65,-2.15,.6,.07,.02,B,.01); tube([(s*.2,.66,-2.16),(s*.72,.66,-2.16),(s*.76,.6,-2.155)],.02,"ff2f24/lamp",8); lathe_z(s*.22,.42,-2.17,.065,.1,CH,20); lathe_z(s*.22,.42,-2.185,.05,.09,K,20); [box(s*(.2+.2*i),.24,-2.08,.015,.16,.3,B,.003) for i in range(3)]
            for z in(-1.33,1.32):
                r=.355 if z<0 else .34; x=s*(.86 if z<0 else .84)
                # Flared arch in the colour of the car.
                arch=[]
                for i in range(21): a=-1.9+3.8*i/20; arch.append([(s*X_,r+R_*m.cos(a),z+R_*m.sin(a)) for X_,R_ in((.5,r+.12),(.9,r+.12),(1.,r+.09),(1.005,r+.045),(.5,r+.045))][::s])
                loft_(arch,P)
                with at(x,r,z,0,0,PI/2): lathe(0,-.15,0,[(0,0),(r+.05,0),(r+.05,.3),(0,.3)],B,36); lathe(0,-.17,0,[(r-.1,0),(r-.02,0),(r,.03),(r,.31),(r-.02,.34),(r-.1,.34)],"1b1d1f/cloth",36)
                X=x+s*.172; lathe_x(X-s*.03,r,z,.2,.012,"8f979b/metal"); box(X-s*.02,r+.02,z+.17,.05,.16,.08,"d9a441/enamel",.02)
                for i in range(10): a=m.tau*i/10; tube([(X+s*.004,r+.05*m.cos(a),z+.05*m.sin(a)),(X-s*.004,r+(r-.1)*m.cos(a+.16),z+(r-.1)*m.sin(a+.16))],.014,GOLD,6)
                lathe_x(X,r,z,.055,.02,GOLD); lathe_x(X+s*.008,r,z,.03,.02,RED)
        box(0,.13,2.1,1.3,.02,.3,B,.008); box(0,.25,-2.14,.9,.12,.06,B,.01); box(0,.52,-2.165,.44,.1,.01,"f3eee0/plain",.003)
        # Wing on two blades.
        box(0,1.08,-1.98,1.75,.025,.3,B,.01,0,.12); [box(s*.5,.94,-1.94,.02,.3,.18,B,.004) for s in(-1,1)]; [box(s*.875,1.1,-1.98,.02,.13,.32,P,.005) for s in(-1,1)]
def lathe_x(x,y,z,r,d,c,n=24):
    with at(x,y,z,0,0,PI/2): lathe(0,-d/2,0,[(0,0),(r,0),(r,d),(0,d)],c,n)
def djpult():           # Desk with two decks and a mixer between tall speakers
    box(0,.5,.4,1.9,.94,.5,"17191d/enamel",.02); box(0,.98,.4,2.0,.05,.62,"2a2d31/stone",.01); box(0,.955,.712,2.0,.012,.01,GOLD,.002)
    for s in(-1,1):
        x=s*.62; box(x,1.03,.4,.5,.06,.42,"c9d2d2/metal",.012); lathe(x-.04,1.062,.4,[(0,0),(.165,0),(.165,.012),(0,.014)],"15171a/enamel",36); [lathe(x-.04,1.076,.4,[(r,0),(r+.003,.0006),(r+.006,0)],"2b2f33/enamel",32) for r in(.07,.1,.13)]; lathe(x-.04,1.077,.4,[(.045,0),(0,.001)],["c8452f","d9a441"][s>0]+"/plain",20); tube([(x+.19,1.07,.26),(x+.19,1.1,.28),(x+.17,1.09,.44),(x+.1,1.08,.48)],.006,CH,8); box(x+.2,1.064,.52,.02,.01,.1,K,.002); knob(x-.21,1.066,.56,.014,K,10)
        box(s*1.32,.95,.32,.5,1.9,.46,"17191d/enamel",.02); [speaker(s*1.32,y,.555,r) for y,r in((.45,.19),(1.0,.19),(1.5,.11),(1.74,.055))]
    box(0,1.045,.4,.34,.09,.44,K,.01); [knob(-.11+i*.073,1.095,.25+j*.06,.012,[CH,GOLD][j%2],8) for i in range(4) for j in range(3)]; [(box(-.11+i*.073,1.092,.49,.006,.003,.12,"59626a/metal",0),box(-.11+i*.073,1.1,.47+.03*(i%3),.026,.014,.014,"f3eee0/enamel",.003)) for i in range(4)]; headset(-.0,1.005,.16,DK,"c8452f/cloth")
def speaker(x,y,z,r): lathe_ring(x,y,z,r,r*.13,GOLD,.02); lathe_z(x,y,z-.004,r*.86,.008,"2b2f33/cloth",28); ball(x,y,z,r*.3,r*.3,r*.16,DK2,14,8)
def djpultL():
    for i in range(11):
        h=[.2,.34,.5,.42,.6,.72,.55,.66,.4,.3,.18][i]; n=int(h/.09); [box(-.8+i*.16,.12+j*.09,.655,.12,.06,.006,GLOW,0) for j in range(n)]
    [lathe_ring(s*1.32,y,.563,r,.012,GLOW,.006) for s in(-1,1) for y,r in((.45,.15),(1.0,.15),(1.5,.085))]; box(0,.02,.66,1.9,.012,.01,GLOW,0)
def tanzboden():        # 3 x 2.4 m of glass tiles with light below
    for i in range(6):
        for j in range(5): box(-1.25+i*.5,.018,-1.+j*.5,.482,.03,.482,GLOW,.006)
def bodenrahmen():
    [box(0,.02,s*1.27,3.1,.04,.05,GOLD,.006) for s in(-1,1)]; [box(s*1.53,.02,0,.05,.04,2.5,GOLD,.006) for s in(-1,1)]; box(0,.004,0,3.04,.008,2.5,K,0)
things=dict(Dartscheibe=dartscheibe,Kuehlschrank=kuehlschrank,Haengesessel=haengesessel,Flipper=flipper,Billardtisch=billardtisch,Billardlampe=billardlampe,Motorrad=motorrad,Weinwand=weinwand,Modellbahn=modellbahn,Zug=zug,Waggon=waggon,Sportwagen=sportwagen,DjPult=djpult,DjPultL=djpultL,Tanzboden=tanzboden,Bodenrahmen=bodenrahmen)
if __name__=="__main__":
    for n in sys.argv[1:] or list(things): R.seed(sum(map(ord,n))); things[n](); save(n,52 if n=="Sportwagen" else 34)
