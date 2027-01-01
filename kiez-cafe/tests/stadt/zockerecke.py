"""The gaming corner at home: computer, screen with desk, chair, controls and light in four
grades each. Parts that glow are models of their own (…L), stadt/leuchten.gdshader gives them
the colour the player picked. Metres, the wall is z=0, the player looks towards -z.
Run from kiez-cafe: KIEZ_OUT=/tmp/barista python tests/stadt/zockerecke.py [Name ...]
then from projekt: KIEZ_DEST=res://stadt/zocker/ godot --headless -s ../tests/laden/einbau_import.gd -- Name ..."""
import sys, os
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
from wohnmoebel import *
DK="23272b/enamel"; DK2="14171a/enamel"; GR="3b4248/metal"; GLOW="ffffff/lamp"; BEIGE="d8cfb6/enamel"; BEI2="b9ae92/enamel"
WIDTH=[1.15,1.2,1.8,2.1]
def hexa(x,y,z,r,d,c,inner=0):
    p=[(r*m.cos(PI/6+i*PI/3),r*m.sin(PI/6+i*PI/3)) for i in range(6)]
    if not inner: 
        with at(x,y,z): prism(p,0,d,c)
        return
    with at(x,y,z):
        for i in range(6): a,e=p[i],p[(i+1)%6]; k=inner/r; prism([a,e,(e[0]*k,e[1]*k),(a[0]*k,a[1]*k)],0,d,c)
def fan(x,y,z,r,c=DK,n=9):
    lathe_ring(x,y,z,r,.012,c)
    for i in range(n):
        with at(x,y,z,0,0,i*m.tau/n): box(r*.5,0,0,r*.72,r*.26,.006,"59626a/enamel",.002,0,.5)
    with at(x,y,z,0,PI/2): lathe(0,-.008,0,[(0,0),(r*.24,0),(r*.24,.016),(0,.018)],c,16)
def lathe_ring(x,y,z,r,w,c,d=.02):
    with at(x,y,z,0,PI/2): lathe(0,-d/2,0,[(r-w,0),(r,0),(r,d),(r-w,d),(r-w,0)],c,28)
# ------------------------------------------------------------ computer, origin: floor, middle
def rechner(k):
    if k==0:    # Office tower of 2004 on two phone books
        box(0,.03,.3,.24,.06,.36,"d9a441/plain",.004,.06); box(0,.085,.3,.23,.05,.34,"c8b88a/plain",.004,-.05)
        box(0,.31,.3,.19,.4,.42,BEIGE,.01); box(0,.31,.515,.185,.39,.014,"e2dac4/enamel",.008)
        for i in range(2): box(0,.465-i*.05,.524,.15,.042,.006,BEI2,.003); box(.055,.453-i*.05,.529,.016,.008,.004,"8c8468/enamel",.002)
        box(0,.36,.524,.1,.022,.006,"8c8468/enamel",.002); box(0,.361,.528,.08,.004,.003,K,0); knob(.05,.3,.524,.014,BEI2,10); knob(.05,.265,.524,.005,"7ad06a/lamp",6)
        for i in range(7): box(-.02,.17+i*.014,.5235,.1,.005,.004,"8c8468/enamel",.001)
        box(-.05,.3,.5245,.05,.03,.002,"2f5a8a/plain",0); box(.02,.56,.3,.16,.1,.2,"b98a56/cloth",.004,.2); tube([(0,.45,.09),(0,.5,.03),(.05,.3,.02),(.04,.05,.03)],.008,K,6)
    elif k==1:  # Second hand tower with a window and one fan
        box(0,.26,.3,.21,.48,.44,DK,.01); box(0,.26,.525,.2,.46,.016,DK2,.006); [box(0,.06+i*.034,.535,.15,.008,.006,GR,.002) for i in range(5)]; fan(0,.33,.536,.075); [box(s*.08,.01,.3,.03,.02,.38,K,.003) for s in(-1,1)]; box(.07,.49,.535,.02,.012,.006,"c8452f/lamp",.002); box(-.03,.505,.38,.1,.008,.07,"d9a441/plain",.001,.3)
    elif k==2:  # Glass case, all parts visible
        box(0,.035,.3,.25,.05,.48,DK2,.008); box(0,.56,.3,.25,.03,.48,DK2,.008); box(0,.3,.07,.25,.5,.02,DK2,.004); [box(s*.118,.3,z,.014,.5,.014,DK2,.003) for s in(-1,1) for z in(.075,.53)]
        box(.1,.3,.3,.012,.48,.42,"2b3136/enamel",.003); box(.085,.36,.27,.014,.26,.24,"1a2b2a/enamel",.003); box(.03,.27,.3,.1,.05,.3,"d7dde0/enamel",.008); box(.03,.297,.3,.1,.005,.3,K,.002)
        [fan(.0,.15+i*.14,.525,.062) for i in range(3)]; box(.05,.42,.25,.07,.09,.09,GR,.006); [box(.06,.36,.37+i*.016,.02,.1,.008,K,.001) for i in range(4)]; box(0,.09,.24,.2,.07,.3,"1d2124/enamel",.004)
        [tube([(.07,.18,.16+i*.02),(.0,.22,.16+i*.02),(.03,.28,.2+i*.02)],.005,["c8452f/cloth","e8e4da/cloth","c8452f/cloth"][i],5) for i in range(3)]
    else:       # Water cooled monster in an open frame
        for s in(-1,1): tube([(s*.17,.03,.08),(s*.17,.03,.58),(s*.17,.5,.66),(s*.17,.72,.42),(s*.17,.72,.1),(s*.17,.03,.08)],.016,GOLD,8)
        [box(0,y,z,.34,.018,.03,GOLD,.004) for y,z in((.04,.12),(.04,.52),(.71,.14),(.71,.38))]; box(.1,.38,.31,.014,.56,.42,DK2,.004); box(.085,.45,.28,.014,.34,.28,"20242b/enamel",.003)
        for y in(.2,.32): box(.0,y,.32,.13,.05,.34,"e8e4da/enamel",.008); box(.0,y+.028,.32,.12,.006,.33,GOLD,.002)
        lathe(.02,.44,.5,[(.045,0),(.045,.016),(.04,.02),(.04,.16),(.045,.164),(.045,.18),(0,.18)],"9fb0b8/metal",22); box(.04,.53,.26,.06,.1,.1,GOLD,.01)
        box(-.1,.36,.56,.05,.5,.04,DK2,.004,0,-.16); [fan(-.0,.16+i*.16,.585+i*.026,.072) for i in range(3)]; [box(.05,.47,.37+i*.018,.03,.12,.009,"e8e4da/enamel",.002) for i in range(4)]
# What glows in the computer.
def rechnerL(k):
    if k==1: lathe_ring(0,.33,.545,.078,.007,GLOW,.008)
    elif k==2:
        [lathe_ring(0,.15+i*.14,.537,.064,.008,GLOW,.008) for i in range(3)]; box(-.022,.27,.3,.004,.012,.28,GLOW,0); [box(.06,.415,.37+i*.016,.022,.012,.009,GLOW,0) for i in range(4)]; box(.09,.53,.3,.012,.008,.38,GLOW,0); lathe_ring(.012,.42,.3,.03,.008,GLOW,.006)
    elif k==3:
        [lathe_ring(0,.16+i*.16,.598+i*.026,.074,.009,GLOW,.008) for i in range(3)]; lathe(.02,.462,.5,[(.0405,0),(.0405,.13),(0,.13)],GLOW,22)
        tube([(.02,.46,.5),(-.05,.42,.48),(-.05,.34,.4),(-.05,.34,.28),(.0,.34,.2)],.008,GLOW,8); tube([(.04,.58,.27),(-.03,.62,.3),(-.03,.62,.44),(.02,.62,.5)],.008,GLOW,8); tube([(.04,.48,.24),(-.06,.44,.18),(-.06,.22,.18),(.0,.22,.2)],.008,GLOW,8)
        [box(.05,.535,.37+i*.018,.032,.012,.01,GLOW,0) for i in range(4)]; [box(s*.17,.738,.26,.008,.006,.3,GLOW,0) for s in(-1,1)]
# ------------------------------------------------------------ screen with its desk
def bild(k):
    w=WIDTH[k]
    if k==0:    # Crate board on trestles, tube monitor
        box(-.06,.72,.36,w,.03,.66,"b98f5c/wood",.004,0,0,.008); [rod((-.06+e*.48,0,.36+a*.24),(-.06+e*.48,.7,.36+a*.06),.03,RAW) for a in(-1,1) for e in(-1,1)]; [rod((-.06+e*.48,.25,.2),(-.06+e*.48,.25,.52),.022,RAW) for e in(-1,1)]
        lathe(-.06,.735,.3,[(.14,0),(.14,.014),(.07,.03),(.07,.05),(0,.05)],BEI2,20); box(-.06,.985,.36,.45,.38,.07,BEIGE,.02); box(-.06,.985,.26,.38,.33,.2,BEI2,.03); box(-.06,.975,.12,.24,.22,.14,BEI2,.03)
        [box(-.06+a*.1775,1.0,.398,.045,.325,.02,"e6dec8/enamel",.006) for a in(-1,1)]; [box(-.06,1.0+a*.143,.398,.4,.04,.02,"e6dec8/enamel",.006) for a in(-1,1)]; [knob(.04+i*.03,.812,.398,.007,BEI2,8) for i in range(3)]; knob(-.24,.812,.398,.004,"7ad06a/lamp",6); box(-.22,1.18,.3,.08,.012,.08,"f0d264/plain",.001,.2)
    elif k==1:
        box(-.06,.73,.37,w,.035,.68,OAK,.006); [(tube([(-.06+e*.5,.02,.1),(-.06+e*.5,.71,.1)],.02,IRON,8),tube([(-.06+e*.5,.02,.64),(-.06+e*.5,.71,.64)],.02,IRON,8),box(-.06+e*.5,.02,.37,.035,.03,.6,IRON,.006)) for e in(-1,1)]; box(-.06,.45,.1,.98,.05,.02,IRON,.004)
        box(-.06,.755,.24,.26,.012,.18,DK,.006); box(-.06,.87,.19,.05,.24,.025,DK,.006); box(-.06,1.06,.225,.66,.4,.03,DK2,.008); box(-.06,.868,.243,.07,.008,.004,"8d989c/metal",.001)
    elif k==2:  # Black gaming desk with Z legs, ultrawide
        box(0,.73,.4,w,.035,.76,DK,.01); box(0,.749,.44,1.1,.004,.44,"15181b/cloth",.002); [box(s*.5,.7525,.44,.012,.002,.42,"c8452f/cloth",0) for s in(-1,1)]
        for s in(-1,1): tube([(s*.78,.02,.1),(s*.78,.02,.7)],.03,DK2,8); tube([(s*.78,.02,.62),(s*.78,.7,.16)],.032,GR,8); tube([(s*.78,.71,.1),(s*.78,.71,.68)],.022,DK2,8)
        box(0,.5,.12,1.5,.16,.02,DK2,.004); box(0,.52,.2,1.2,.012,.14,DK2,.003); [tube([(-.5+i*.3,.5,.2),(-.4+i*.3,.42,.22),(-.3+i*.3,.5,.2)],.008,K,6) for i in range(3)]
        box(0,.755,.2,.3,.014,.18,GR,.006); rod((0,.75,.16),(0,1.06,.16),.05,GR); curve(1.06,1.1,.46,2.0,.2,.035,DK2)
        rod((-.82,.75,.16),(-.82,1.14,.16),.02,GR); box(-.82,1.15,.2,.13,.03,.15,DK2,.01); tube([(-.82,1.16,.2),(-.9,1.1,.26),(-.9,.98,.26)],.012,DK,8)
    else:       # Stone and gold, three curved screens on one arm
        box(0,.73,.43,w,.045,.82,"2a2d31/stone",.01); tube([(-1.0,.754,.2),(-.5,.754,.5),(.2,.754,.35),(1.0,.754,.7)],.002,GOLD,4); box(0,.729,.842,w,.012,.006,GOLD,.002); [box(s*.9,.36,.43,.1,.7,.72,DK2,.01) for s in(-1,1)]; [box(s*.9,.36,.795,.02,.66,.006,GOLD,.002) for s in(-1,1)]; box(0,.48,.1,1.7,.34,.03,DK2,.006)
        box(0,.765,.18,.5,.022,.2,GOLD,.006); rod((0,.77,.14),(0,1.12,.14),.05,GOLD); tube([(-.78,1.12,.3),(-.4,1.12,.14),(.4,1.12,.14),(.78,1.12,.3)],.022,GOLD,8)
        for t,x,z in((0,0,.2),(.5,-.72,.37),(-.5,.72,.37)):
            with at(x,1.12,z,t): curve(0,.74,.44,1.9,0,.03,DK2); box(0,-.228,.03,.06,.006,.004,GOLD,.001)
        for s in(-1,1): box(s*.96,.86,.3,.12,.2,.14,DK2,.012); lathe_ring(s*.96,.83,.372,.045,.008,GOLD,.01); lathe_ring(s*.96,.92,.372,.022,.005,GOLD,.01)
def curve(y,w,h,r,z,d,c,n=16,grow=0):
    """Screen bent around the player."""
    a=w/r; rows=[((r-o)*m.sin(-a/2+a*i/n),z+r-(r-o)*m.cos(-a/2+a*i/n)) for o in(0,d) for i in range(n+1)]; k=n+1
    vs=[(x,y+s*h/2,q) for s in(-1,1) for x,q in rows]; t=2*k; fs=[]
    for i in range(n):
        fs+=[(k+i,k+i+1,t+k+i+1,t+k+i),(i+1,i,t+i,t+i+1),(t+i,t+k+i,t+k+i+1,t+i+1),(i,i+1,k+i+1,k+i)]
    fs+=[(0,k,t+k,t),(k-1,t+k-1,t+2*k-1,2*k-1)]; add(vs,fs,c)
def sheet(y,w,h,r,z,n=16):
    a=w/r; p=[(r*m.sin(-a/2+a*i/n),z+r-r*m.cos(-a/2+a*i/n)) for i in range(n+1)]; add([(x,y+s*h/2,q) for s in(-1,1) for x,q in p],[(i,i+1,n+2+i,n+1+i) for i in range(n)],GLOW)
# The bare picture, stadt/bildschirm.gdshader shows the game on it.
def schirm(k):
    if k==0:
        n=10; w,h=.315,.25; add([(-.06+w*(i/n-.5),1.0+h*(j/n-.5),.394+.016*(1-(2*i/n-1)**2)*(1-(2*j/n-1)**2)) for j in range(n+1) for i in range(n+1)],[(j*(n+1)+i,j*(n+1)+i+1,j*(n+1)+i+n+2,j*(n+1)+i+n+1) for j in range(n) for i in range(n)],GLOW)
    elif k==1: box(-.06,1.065,.2415,.64,.36,.002,GLOW,0)
    elif k==2: sheet(1.06,1.08,.44,1.96,.2375)
    else:
        for t,x,z in((0,0,.2),(.5,-.72,.37),(-.5,.72,.37)):
            with at(x,1.12,z,t): sheet(0,.725,.425,1.87,.0315,10)
def bildL(k):
    if k==2: box(0,.708,.785,1.74,.008,.006,GLOW,0); [box(s*.78,.36,.395,.006,.006,.6,GLOW,0,0,.98) for s in(-1,1)]; lathe_ring(-.9,.97,.3,.045,.01,GLOW,.008)
    if k==3: box(0,.703,.845,2.02,.01,.006,GLOW,0); [box(s*.9,.01,.43,.11,.008,.74,GLOW,0) for s in(-1,1)]; [lathe_ring(s*.96,.83,.38,.036,.006,GLOW,.006) for s in(-1,1)]
# ------------------------------------------------------------ chair, origin under the seat
def stuhl(k):
    if k==0:    # Camping chair with a cup holder
        for s in(-1,1): tube([(s*.25,.02,-.2),(-s*.25,.44,.2)],.011,GR,7); tube([(s*.25,.02,.22),(s*.25,.9,.3)],.011,GR,7); tube([(s*.25,.02,.22),(s*.25,.42,-.22)],.011,GR,7); tube([(s*.25,.64,-.24),(s*.25,.64,.28)],.016,"2f4f47/cloth",7); rod((s*.25,.4,-.22),(s*.25,.64,-.24),.02,GR); [lathe(s*.25,0,z,[(.018,0),(.018,.03),(0,.03)],K,8) for z in(-.2,.22)]
        n=10; add([(-.25+.5*i/n,.42-.05*(1-(2*i/n-1)**2)+(0 if q==0 else .004),z) for q in(0,1) for z in(-.22,.24) for i in range(n+1)],[f for i in range(n) for f in((i+1,i,11+i,12+i),(22+i,23+i,34+i,33+i))],"3f6a5a/cloth"); pillow(0,.7,.28,.48,.4,.05,"3f6a5a/cloth",0,-.1); lathe(.31,.56,-.1,[(.0,0),(.04,0),(.045,.09),(.04,.09),(.035,.01),(0,.01)],"2f4f47/cloth",14); turn(.31,.575,-.1,[(0,0),(30,0),(32,8),(32,110),(28,120),(0,120)],"c8452f/metal",16)
        return
    metal=[0,IRON,DK2,GOLD][k]; star(metal)
    if k==1:
        box(0,.46,0,.48,.09,.46,"3d5563/cloth",.03); box(0,.82,.235,.42,.44,.07,"3d5563/cloth",.03,0,-.1); tube([(0,.43,.1),(0,.45,.28),(0,.7,.29)],.018,IRON,8); [(rod((s*.25,.43,0),(s*.28,.64,0),.02,IRON),box(s*.28,.65,0,.05,.03,.26,K,.01)) for s in(-1,1)]; box(.09,.508,-.05,.1,.004,.07,"c9b98a/cloth",.001,.2)
    elif k==2:  # Racing shape with two cushions
        a="1b1e22/cloth"; r="c8452f/cloth"; box(0,.45,-.01,.44,.1,.48,a,.035); [box(s*.225,.47,-.01,.1,.14,.46,r,.04,0,0,s*.18) for s in(-1,1)]; box(0,.86,.24,.38,.74,.09,a,.035,0,-.14); [box(s*.2,.76,.215,.1,.46,.14,r,.04,-s*.35,-.14) for s in(-1,1)]; [box(s*.19,1.12,.25,.09,.2,.1,r,.035,-s*.2,-.14,s*.12) for s in(-1,1)]; [box(s*.1,1.13,.235,.07,.05,.08,K,.01,0,-.14) for s in(-1,1)]
        pillow(0,1.18,.2,.28,.16,.09,r,0,-.14); pillow(0,.62,.15,.34,.2,.1,r,0,-.1); [(rod((s*.24,.42,.05),(s*.3,.62,.05),.03,DK2),box(s*.3,.645,0,.08,.035,.28,DK,.014)) for s in(-1,1)]; [box(s*.12,.45,-.01,.006,.104,.47,r,.001) for s in(-1,1)]
    else:       # White leather, gold frame, foot rest
        a="f1ece0/cloth"; c="d8cdb6/cloth"; box(0,.45,-.01,.5,.12,.5,a,.05); [box(0,.513,-.17+i*.11,.44,.012,.095,c,.006) for i in range(4)]; box(0,.9,.27,.46,.84,.11,a,.05,0,-.16); [box(0,.66+i*.105,.196+i*.0165,.36,.094,.02,c,.008,0,-.16) for i in range(6)]; [box(s*.24,.78,.22,.09,.5,.17,a,.04,-s*.3,-.16) for s in(-1,1)]; [box(s*.26,.47,-.01,.08,.15,.48,a,.035) for s in(-1,1)]
        [tube([(s*.245,.46,.24),(s*.25,.9,.335),(s*.2,1.3,.395),(0,1.35,.4)],.012,GOLD,8) for s in(-1,1)]; pillow(0,1.22,.235,.32,.17,.1,a,0,-.16); [(tube([(s*.27,.42,.05),(s*.33,.5,.05),(s*.33,.63,.05)],.016,GOLD,8),box(s*.33,.655,0,.1,.045,.34,a,.02)) for s in(-1,1)]
        tube([(0,.38,-.1),(0,.3,-.4)],.018,GOLD,8); box(0,.3,-.42,.4,.07,.16,a,.03)
def star(c):
    lathe(0,.1,0,[(.03,0),(.03,.28),(.05,.3),(.05,.32),(0,.32)],c,14)
    for i in range(5):
        a=i*m.tau/5; X,Z=m.sin(a),m.cos(a); tube([(0,.13,0),(X*.28,.08,Z*.28)],.024,c,8,.015); ball(X*.28,.032,Z*.28,.032,.032,.032,K,10,6)
def stuhlL(k):
    if k==3: [tube([(s*.262,.5,.27),(s*.267,.9,.345),(s*.215,1.28,.4)],.005,GLOW,6) for s in(-1,1)]
# ------------------------------------------------------------ keyboard and everything to touch
def keys(x,y,z,w,d,base,cap,rows=5,cols=15,g=.84,accent=None):
    box(x,y+.011,z,w,.022,d,base,.005); u=(w-.016)/cols; v=(d-.016)/rows
    for j in range(rows):
        i=0
        while i<cols:
            n=5 if j==rows-1 and i==4 else (2 if i==cols-2 and j in(1,2,3) else 1); box(x-w/2+.008+u*(i+n/2),y+.028,z-d/2+.008+v*(j+.5),u*n*g,.012,v*g,accent if accent and (i+j*3)%11==0 else cap,.002); i+=n
def mouse(x,y,z,c): ball(x,y+.013,z,.03,.02,.052,c,14,8); box(x,y+.031,z-.025,.006,.006,.02,"8d989c/metal",.002)
def tasten(k):
    y=.738 if k==0 else .7505
    if k==0: keys(-.1,y,.53,.42,.15,BEI2,"ece4d0/enamel"); mouse(.2,y,.54,BEIGE); tube([(.2,y+.01,.49),(.22,y+.01,.4),(.1,y+.01,.3)],.003,BEI2,5); box(.2,y+.002,.53,.2,.004,.17,"3f7d8a/cloth",.002); lathe(-.19,y+.036,.5,[(.022,0),(.018,.002),(0,.003)],"8a5a2f/plain",12); [ball(-.02+.05*i,y+.036,.55-.02*(i%2),.005,.003,.005,"d9a05f/cloth",6,4) for i in range(5)]
    elif k==1: box(.0,y+.002,.55,.8,.004,.26,DK2.split("/")[0]+"/cloth",.002); keys(-.12,y+.004,.53,.42,.15,DK,"3a4046/enamel"); mouse(.22,y+.004,.55,DK2); headset(-.47,y,.42,DK,"c8452f/cloth")
    elif k==2: keys(-.12,y+.006,.55,.36,.135,"e8e4da/enamel","f6f2e8/enamel",5,14,.8,"c8452f/enamel"); mouse(.25,y+.006,.56,"f1ede2/enamel"); tube([(.05,y+.02,.48),(.06,y+.05,.42),(.0,y+.02,.36)],.005,"c8452f/cloth",6); headset(-.72,y,.5,"e8e4da/enamel","3a4046/cloth"); pad(.62,y,.5)
    else:
        box(0,y+.006,.56,1.1,.004,.34,"1b2a3a/cloth",.002); keys(-.12,y+.008,.56,.36,.135,GOLD,"1f2226/enamel",5,14,.8,GOLD); mouse(.27,y+.008,.57,DK2); headset(-.62,y+.005,.6,GOLD,"f1ece0/cloth"); pad(.66,y+.005,.62)
        # Microphone on an arm, mixing desk, buttons for the stream.
        box(-.88,y+.02,.62,.06,.05,.06,DK2,.006); tube([(-.88,y+.04,.62),(-.86,1.2,.5),(-.5,1.3,.62)],.011,GR,8); tube([(-.5,1.3,.62),(-.44,1.22,.66)],.008,GR,7); ball(-.86,1.2,.5,.018,.018,.018,GOLD,10,6)
        with at(-.42,1.14,.68,.5,.35): lathe(0,-.09,0,[(0,0),(.022,.004),(.026,.02),(.026,.1),(.032,.106),(.036,.15),(.03,.185),(0,.2)],DK2,18); lathe(0,.014,0,[(.0265,0),(.0335,.003),(.0335,.01),(.0265,.013)],GOLD,18)
        box(.74,y+.03,.36,.3,.05,.2,DK2,.008,0,.16); [(box(.63+i*.045,y+.063,.38,.008,.004,.12,K,.001,0,.16),box(.63+i*.045,y+.066,.35+.02*(i*3%4),.02,.014,.03,"e8e4da/enamel",.003,0,.16)) for i in range(6)]; [knob(.63+i*.045,y+.075,.3,.009,GOLD,8) for i in range(6)]
def tastenL(k):
    y=.7505
    if k==1: box(-.12,y+.015,.53,.428,.004,.158,GLOW,0)
    if k==2: box(-.12,y+.02,.55,.368,.006,.143,GLOW,0); box(.25,y+.018,.56,.0625,.003,.05,GLOW,0)
    if k==3:
        box(-.12,y+.022,.56,.368,.006,.143,GLOW,0); box(0,y+.008,.733,1.1,.006,.006,GLOW,0); box(0,y+.008,.387,1.1,.006,.006,GLOW,0); [box(-.72+i*.045,y+.02,.3+j*.045,.036,.012,.036,GLOW,.004) for i in range(5) for j in range(3)]
        with at(-.42,1.14,.68,.5,.35): lathe(0,.0,0,[(.0268,0),(.0275,.004),(.0268,.008)],GLOW,18)
def headset(x,y,z,c,cush):
    box(x,y+.006,z,.1,.012,.1,DK2,.004); rod((x,y,z),(x,y+.24,z),.018,GR); box(x,y+.245,z,.05,.012,.06,GR,.004)
    tube([(x+.078*m.cos(a),y+.17+.085*m.sin(a),z) for a in [PI*i/12 for i in range(13)]],.011,c,8); [(ball(x+s*.08,y+.15,z,.02,.042,.036,c,14,8),ball(x+s*.065,y+.15,z,.014,.04,.034,cush,14,8)) for s in(-1,1)]; tube([(x-.08,y+.13,z+.02),(x-.07,y+.09,z+.07),(x-.03,y+.08,z+.09)],.004,K,6)
def pad(x,y,z):
    box(x,y+.03,z,.1,.03,.07,"e8e4da/enamel",.012); [(ball(x+s*.058,y+.026,z+.02,.028,.022,.045,"e8e4da/enamel",12,7),lathe(x+s*.026,y+.044,z+.014,[(.008,0),(.006,.01),(.011,.014),(0,.016)],DK2,10)) for s in(-1,1)]; [knob(x+.052+.012*m.cos(a),y+.047,z-.008+.012*m.sin(a),.005,c,6) for a,c in((0,"c8452f/enamel"),(PI/2,"3f8f6a/enamel"),(PI,"3b6ea5/enamel"),(-PI/2,"d9a441/enamel"))]
# ------------------------------------------------------------ light
def licht_(k):
    y=.738
    if k==0: lathe(-.5,y,.22,[(0,0),(.05,0),(.04,.03),(.03,.06),(.042,.1)],"8d989c/metal",18); lathe(-.5,y+.3,.22,[(.022,0),(.018,.04),(0,.045)],"8d989c/metal",18)
    if k==1: box(-.06,.1,.02,1.1,.02,.02,GR,.003)
    if k>=2:    # Truss that carries the panels, stands free in front of wall or window
        h=2.08; w=.86 if k==2 else 1.06
        for s in(-1,1): box(s*w,.01,.1,.24,.02,.2,DK2,.004); [rod((s*w+a*.03,.02,.08+e*.03),(s*w+a*.03,h,.08+e*.03),.012,GR) for a in(-1,1) for e in(-1,1)]; [rod((s*w-.03,.06+i*.1,.11),(s*w+.03,.16+i*.1,.11),.006,GR) for i in range(19)]
        [rod((-w,h+a*.03,.08+e*.03),(w,h+a*.03,.08+e*.03),.012,GR) for a in(-1,1) for e in(-1,1)]; n=int(w*2/.1); [rod((-w+i*.1,h-.03,.11),(-w+.1+i*.1,h+.03,.11),.006,GR) for i in range(n)]
        for x,q in HEX[k-2]: hexa(x,q,.1,.125,.02,DK2)
        # Dark foam behind the lights, in wedges like in a studio.
        box(0,1.7,.03,w*2-.1,.72,.03,"17191f/cloth",.006); u=(w*2-.14)/9
        for i in range(9):
            for j in range(4):
                with at(-w+.07+u*(i+.5),1.43+j*.18,.045,0,0,PI/2*((i+j)%2)): [box(0,(q-1)*.055,0,.16,.04,.024,"20232b/cloth",.01) for q in range(3)]
    if k==3:
        for s in(-1,1): box(s*.72,h-.1,.1,.08,.1,.1,DK2,.01); lathe_ring(s*.72,h-.12,.16,.04,.006,K,.03)
        for s in(-1,1): rod((s*.14,1.98,.1),(s*.14,2.06,.1),.006,K)
_H=[(.65,1.5),(.54,1.69),(.43,1.5),(.65,1.88),(.32,1.69)]
_I=[(.9,1.5),(.79,1.69),(.68,1.5),(.9,1.88),(.57,1.69),(.68,1.88)]
HEX=[[(s*x,y) for s in(-1,1) for x,y in row] for row in(_H,_I)]
def licht_L(k):
    y=.738
    if k==0: lathe(-.5,y+.1,.22,[(.042,0),(.046,.03),(.022,.2),(0,.2)],GLOW,20)
    if k==1: box(-.06,.1,.034,1.1,.012,.006,GLOW,0); box(-.06,.706,.015,1.14,.012,.006,GLOW,0); [box(-.06+s*.57,.4,.015,.012,.6,.006,GLOW,0) for s in(-1,1)]
    if k>=2: [hexa(x,q,.121,.112,.006,GLOW) for x,q in HEX[k-2]]
    if k==3:    # Neon cup with steam over the screens
        c=.011; z=.13; tube([(-.2,1.86,z),(-.17,1.62,z),(-.12,1.56,z),(.12,1.56,z),(.17,1.62,z),(.2,1.86,z),(-.2,1.86,z)],c,GLOW,8); tube([(.19,1.81,z),(.29,1.8,z),(.3,1.7,z),(.25,1.65,z),(.17,1.66,z)],c,GLOW,8); tube([(-.26,1.5,z),(.26,1.5,z)],c,GLOW,8)
        for i in range(3): tube([(-.1+i*.1+.018*m.sin(t*.9),1.9+t*.022,z) for t in range(7)],c*.8,GLOW,7)
        [lathe_f2(s*.72,1.98,.18,.032,GLOW) for s in(-1,1)]
# Soft light on the wall and on the floor, added to what is behind it.
def schein(k):
    def glow(x,y,w,h,z,flat=0,power=1.):
        n=18; r=26
        for i in range(r):
            a,e=i/r,(i+1)/r; v=int(255*power*.5*(1-(i+.5)/r)**2); c="%02x%02x%02x/lamp"%(v,v,v)
            p=[(q*m.cos(m.tau*j/n),q*m.sin(m.tau*j/n)) for q in(a,e) for j in range(n)]; add([((x+u*w,y,z-o*h) if flat else (x+u*w,y+o*h,z)) for u,o in p],[(j,n+j,n+(j+1)%n,(j+1)%n) for j in range(n)],c)
    if k==0: glow(-.5,1.0,.4,.4,.03,0,.5)
    if k==1: glow(-.06,.5,1.,.75,.008,0,.9); glow(0,.014,.9,.5,.5,1,.7)
    if k==2: glow(0,1.7,1.5,.9,.085,0,.8); glow(0,.014,1.3,.8,.6,1,.9)
    if k==3: glow(0,1.7,1.9,1.0,.085,0,1.); glow(0,.014,1.7,1.1,.7,1,1.)
def pokal():
    box(0,.02,0,.11,.04,.11,"2a2d31/stone",.006); box(0,.045,0,.09,.012,.09,GOLD,.003); lathe(0,.05,0,[(.035,0),(.012,.02),(.01,.06),(.03,.08),(.055,.12),(.062,.19),(.058,.19),(.05,.125),(0,.09)],GOLD,24); [tube([(s*.058,.225,0),(s*.092,.22,0),(s*.088,.17,0),(s*.045,.15,0)],.006,GOLD,8) for s in(-1,1)]; box(0,.02,.0555,.07,.018,.002,GOLD,0)
    with at(0,.1,0): ball(.0,.09,0,.05,.03,.05,"6b3f22/enamel",16,8)
PARTS=dict(Rechner=rechner,Bild=bild,Stuhl=stuhl,Tasten=tasten,Licht=licht_); GLOWS=dict(Rechner=(rechnerL,(1,2,3)),Bild=(bildL,(2,3)),Stuhl=(stuhlL,(3,)),Tasten=(tastenL,(1,2,3)),Licht=(licht_L,(0,1,2,3)))
things={"%s%d"%(n,k):(lambda f=f,k=k:f(k)) for n,f in PARTS.items() for k in range(4)}
things.update({"%s%dL"%(n,k):(lambda f=f,k=k:f(k)) for n,(f,r) in GLOWS.items() for k in r})
things.update({"%s%d"%(n,k):(lambda f=f,k=k:f(k)) for n,f in(("Schirm",schirm),("Schein",schein)) for k in range(4)}); things["Pokal"]=pokal
if __name__=="__main__":
    for n in sys.argv[1:] or list(things): R.seed(sum(map(ord,n))); things[n](); save(n)
