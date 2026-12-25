"""Shops of the quarter: market halls, depot, deli, department stores, bus and
van fittings, parking bays, square furniture, water, glass, rain. Metres.
Run: KIEZ_OUT=/tmp/barista python laeden.py [Name ...], then bausatz_import.gd."""
import sys, os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from bausatz import *
import bausatz
from strasse import IRON,BRASS,STONE,CREAM,WOOD,SOIL,R,pot,leafs,flower,blade,shade,lathe_z
PI=m.pi
STEEL,INK,LIGHT="b4c1be/metal","222729/enamel","fff3d3/lamp"
OAK,GREEN,WHITE,GOLD="b38354/wood","234c43/enamel","fff3dd/enamel","dbab63/metal"
def rod(a,c,w,tone,n=8): tube([a,c],w/2,tone,n)
def pole(x,y,z,w,h,tone,n=14): lathe(x,y-h/2,z,[(0,0),(w/2-.003,0),(w/2,.003),(w/2,h-.003),(w/2-.003,h),(0,h)],tone,n)
def say(word,x,y,z,size,turn=0,c="ffedc5/enamel",deep=.01):
    with at(x,y,z,turn): text(word,0,0,0,size,c,deep)
def lightbar(x,y,z,w,d): box(x,y+.02,z,w+.05,.05,d+.05,"dfe3df/enamel",.01); box(x,y-.012,z,w,.02,d,LIGHT,.004)
def panel(x,y,z,w,h,d,c,rim=BRASS):
    """Sign board with a thin metal border on both faces."""
    box(x,y,z,w,h,d,c,.012)
    for s in(-1,1):
        for q in(-1,1):
            box(x,y+q*(h/2-.028),z+s*d/2,w-.04,.008,.006,rim,0); box(x+q*(w/2-.028),y,z+s*d/2,.008,h-.05,.006,rim,0)
def slats(n,x0,dx,y,z,w,h,d,c=OAK):
    for i in range(n): box(x0+i*dx,y,z,w,h,d,c,.006)
def tiles(x0,x1,z0,z1,y,step,a,c,r=.004):
    nx,nz=round((x1-x0)/step),round((z1-z0)/step); w,d=(x1-x0)/nx,(z1-z0)/nz
    box((x0+x1)/2,y-.03,(z0+z1)/2,x1-x0,.03,z1-z0,"857a6b/stone",0)
    for i in range(nx):
        for j in range(nz): box(x0+(i+.5)*w,y-.012,z0+(j+.5)*d,w-.008,.024,d-.008,shade([a,c][(i+j)%2],R.uniform(.97,1.03))+"/stone",r)

# ------------------------------------------------------------ market halls, front at -z
def marktladen():
    T="T/enamel"
    box(0,4.0,0,9.86,.2,9.6,"8b8d88/stone",.02); box(0,3.88,0,9.6,.04,9.3,"ece6d8/plaster",0)
    for s in(-1,1): box(s*4.9,4.12,0,.12,.14,9.6,"cabeaa/stone",.015)
    box(0,4.12,-4.76,9.9,.14,.12,"cabeaa/stone",.015)
    # Fascia with frame, frieze and cornice.
    box(0,3.45,-4.69,9.76,1.02,.16,"T/wood",.015); box(0,3.98,-4.72,9.92,.09,.3,"T/wood",.03); box(0,2.96,-4.74,9.8,.07,.26,"T/wood",.02)
    for y in(3.1,3.82): box(0,y,-4.785,9.4,.02,.014,BRASS,.003)
    for x in(-4.7,-2.35,2.35,4.7): box(x,3.46,-4.785,.16,.74,.03,"S/wood",.01)
    for s in(-1,1):
        box(s*4.83,1.95,0,.12,3.9,9.4,"dbcbb3/plaster",0); box(s*4.755,.11,0,.03,.2,9.3,"8a5a37/wood",.008); box(s*4.755,1.18,0,.03,.05,9.3,"8a5a37/wood",.008)
        # Panelled riser below the shop window.
        box(s*3,.217,-4.65,3.58,.4,.18,"T/wood",.014); box(s*3,.44,-4.65,3.62,.05,.26,"T/wood",.014)
        for i in range(4): box(s*3-1.31+i*.875,.21,-4.745,.74,.24,.014,"S/wood",.006)
        lightbar(s*2.85,3.73,0,.25,7.83); box(s*2.99,2.955,-4.86,3.6,.03,.1,LIGHT,.004)
        # Striped shop awning with scallops.
        for i in range(15):
            u=s*2.85+(i-7)*.239; c="T/cloth" if i%2 else "f0e6d2/cloth"
            P=[(2.965,-4.6),(2.88,-4.95),(2.70,-5.41)]; vs=[]
            for y,z in P: vs+=[(u-.12,y,z),(u+.12,y,z)]
            e=[(u-.12+.24*k/5,2.565-.035*m.sin(PI*k/5),-5.425) for k in range(6)]
            add(vs+e,[(0,1,3,2),(2,3,5,4),(4,5,11,10,9,8,7,6)],c)
        tube([(s*2.85-1.8,2.70,-5.41),(s*2.85+1.8,2.70,-5.41)],.013,IRON,6)
        for x in(-1.7,1.7): tube([(s*2.85+x,2.5,-4.78),(s*2.85+x,2.66,-5.38)],.011,IRON,6)
    for j in range(3): lightbar(0,3.75,-3+j*2.7,1.81,.175); [rod((e*.8,3.77,-3+j*2.7),(e*.8,3.87,-3+j*2.7),.012,STEEL,5) for e in(-1,1)]
    # Pickup board on two cables.
    for s in(-1,1): rod((s*.99,2.83,-4.87),(s*.99,2.97,-4.87),.014,BRASS,6)
    box(0,2.695,-4.87,2.33,.293,.074,"183631/enamel",.02); box(0,2.555,-4.87,2.2,.012,.08,"ffdda3/lamp",.002); say("ABHOLUNG  /  OHNE GEBÜHR",0,2.7,-4.911,.115,PI)
    tiles(-4.78,4.78,-4.62,4.62,.018,.95,"9f9a8d","aeaa9e"); box(0,-.04,0,9.64,.07,9.36,"857a6b/stone",0)
    # Back wall: boards, three shelves on brackets, title frame.
    box(0,1.95,4.68,9.65,3.9,.12,"T/enamel",0); slats(42,-4.7,.229,.62,4.6,.21,1.2,.03,"T/wood"); box(0,1.24,4.59,9.6,.05,.06,"S/wood",.01)
    for y in(2.55,2.99): box(0,y,4.6,3.3,.02,.02,BRASS,.004)
    for s in(-1,1):
        for j in range(3):
            h=1.33+j*.46; box(s*2.55,h-.12,4.41,2.16,.045,.36,WOOD,.01)
            for e in(-.9,0,.9): prism_z(s*2.55+e,h-.145,4.59)
    # Counter fittings: cutting tray, rails and stacked baskets.
    y=1.041; z=2.86
    box(.975,y+.021,z,1.76,.042,.65,IRON,.015)
    for s in(-1,1): rod((.1,y+.058,z+s*.34),(1.87,y+.058,z+s*.34),.03,STEEL); rod((.98+s*.88,y+.05,z-.33),(.98+s*.88,y+.05,z+.33),.03,STEEL)
    for i in range(6):
        b0=y+.018+i*.041
        for s in(-1,1): box(-1.43+s*.25,b0,z,.014,.17,.34,"T/enamel",.004); box(-1.43,b0,z+s*.172,.49,.17,.014,"T/enamel",.004)
        box(-1.43,b0-.08,z,.49,.012,.33,"T/enamel",.003); box(-1.43,b0+.09,z-.176,.53,.022,.02,IRON,.005); box(-1.43,b0+.09,z+.176,.53,.022,.02,IRON,.005)
def prism_z(x,y,z):
    vs=[(x+s*.014,y-h,z-d) for s in(-1,1) for h,d in((0,0),(0,.28),(.03,.28),(.2,.03),(.2,0))]
    add(vs,[(0,1,2,3,4),(9,8,7,6,5)]+[(i,5+i,5+(i+1)%5,(i+1)%5) for i in range(5)],IRON)
def markttitel(word):
    say(word,0,3.48,-4.8,.42,PI,deep=.035); say(word,0,2.77,4.6,.25,PI,deep=.02)
def saftkarton():
    """Gable top carton, label side to +z."""
    w,d,h=.19,.15,.225
    box(0,h/2,0,w,h,d,"T/enamel",.004); box(0,h*.42,d/2+.001,w-.03,h*.6,.002,"f5ead6/enamel",0)
    vs=[(-w/2,h,-d/2),(w/2,h,-d/2),(w/2,h,d/2),(-w/2,h,d/2),(-w/2+.004,h+.055,-.004),(w/2-.004,h+.055,-.004),(w/2-.004,h+.055,.004),(-w/2+.004,h+.055,.004)]
    add(vs,[(3,2,6,7),(1,0,4,5),(0,3,7,4),(2,1,5,6)],"f5ead6/enamel"); box(0,h+.067,0,w-.01,.026,.008,"f5ead6/enamel",.002)
    with at(.0,h+.03,.045,0,m.radians(52)): lathe(0,0,0,[(.017,0),(.017,.014),(.014,.017),(0,.017)],"T/enamel",12)
    ball(0,h*.48,d/2+.003,.042,.042,.006,"e8923a/enamel",12,6); blade((.01,h*.48+.038,d/2+.006),.5,-.5,.045,.03,"4f7a3a/enamel"); box(0,h*.17,d/2+.003,.1,.012,.002,"S/enamel",0); box(0,h*.72,d/2+.003,.12,.02,.002,"T/enamel",0)
def vorratsglas():
    lathe(0,0,0,[(0,0),(.075,0),(.084,.012),(.084,.2),(.07,.232),(.07,.24),(0,.24)],"T/enamel",16); lathe(0,.06,0,[(.0855,0),(.0855,.1)],"f5ead6/enamel",16); lathe(0,.24,0,[(.076,0),(.08,.006),(.08,.034),(.07,.042),(0,.042)],BRASS,16)
    ball(0,.11,-.085,.022,.032,.005,"5a3320/enamel",9,5); box(0,.075,-.0865,.06,.008,.003,"5a3320/enamel",0)
def dose():
    lathe(0,0,0,[(0,0),(.09,0),(.093,.008),(.09,.016),(.09,.24),(.093,.248),(.09,.258),(.078,.258),(.078,.25),(0,.25)],"81372b/enamel",20); lathe(0,.08,0,[(.0915,0),(.0915,.095)],"f0d7ab/enamel",20)
    for s in(0,PI):
        with at(0,.128,0,s): ball(0,0,.092,.022,.031,.005,"472c22/enamel",10,6); box(0,0,.0975,.004,.05,.002,"f0d7ab/enamel",0,roll=.4)
def milchflasche():
    lathe(0,0,0,[(0,0),(.066,0),(.072,.01),(.072,.2),(.06,.24),(.037,.28),(.035,.31),(.041,.312),(.041,.325),(0,.325)],"fff8e8/enamel",20); lathe(0,.09,0,[(.0732,0),(.0732,.095)],"315265/enamel",20); lathe(0,.322,0,[(.043,0),(.043,.022),(.036,.027),(0,.027)],"315265/enamel",16)
    ball(0,.137,.0735,.02,.028,.003,"fff8e8/enamel",9,5)
def teigrollen():
    for i in range(3):
        with at(0,.054+.092*i,0,0,PI/2):
            lathe(0,-.1,0,[(0,0),(.03,.004),(.05,0),(.05,.197),(.03,.193),(0,.197)],"edcf91/cloth",18); lathe(0,-.062,0,[(.0525,0),(.0525,.125)],"336258/enamel",18)
def endregal(kind):
    """Display cabinet at the end of a shelf row, goods towards -z."""
    box(0,.87,0,.704,1.73,.16,OAK,.01)
    for s in(-1,1): box(s*.345,.89,-.12,.03,1.75,.34,INK,.008)
    box(0,1.785,-.1,.77,.082,.5,"T/wood",.02); box(0,.06,-.1,.72,.12,.42,"T/wood",.012); box(0,1.735,-.25,.62,.012,.03,LIGHT,.002)
    for l in range(3):
        y=.27+.47*l; box(0,y,-.136,.68,.045,.31,"d1b78c/wood",.008); box(0,y+.045,-.29,.68,.075,.014,"T/enamel",.004); box(0,y+.045,-.299,.3,.045,.004,"f5ead6/enamel",0)
        for j in range(3):
            x=(j-1)*.208
            if kind=="Obst":
                for r in range(2):
                    X,Y,Z=x+.02*r,y+.1+r*.14,-.13; c=["b63727","ed982c","8ca846"][l]+"/enamel"
                    lathe(X,Y-.08,Z,[(0,.012),(.04,0),(.078,.035),(.088,.085),(.07,.135),(.03,.15),(0,.135)],c,16); tube([(X,Y+.055,Z),(X+.012,Y+.1,Z)],.005,"513729/wood",5); blade((X+.01,Y+.08,Z),.4,.1,.07,.04,"4a7238/enamel")
            elif kind=="Roest":
                with at(x,y+.025,-.136,PI): dose()
            else:
                for q in range(2):
                    Y=y+.09+.115*q; c=["b8662a","cf8a44","a8551f"][l]
                    ball(x,Y,-.136,.09,.068,.125,c+"/cloth",16,9)
                    for t in(-.06,0,.06): tube([(x-.05,Y+.058,-.136+t-.018),(x,Y+.07,-.136+t),(x+.05,Y+.058,-.136+t+.018)],.007,"f1cf96/cloth",5)

# ------------------------------------------------------------ depot, world coordinates
def poller():
    lathe(0,0,0,[(.09,0),(.09,.03),(.066,.05),(.066,.7),(.069,.705),(.069,.775),(.066,.78),(.066,.8),(.05,.835),(0,.845)],IRON,18); lathe(0,.705,0,[(.0695,0),(.0695,.07)],"e9b55f/enamel",18)
def depot():
    G,B="234c43/enamel","12483e/enamel"
    tiles(18.03,29.97,-29.9,-20.03,.006,1,"9d9888","aaa695")
    box(24,-.06,-25,12,.06,10,"8c897e/stone",0); box(24,4,-25,12.2,.2,10.18,"2a3032/enamel",.02)
    box(24,3.38,-20,12.1,1.08,.24,"12483e/wood",.02); box(24,3.38,-19.69,8.95,.73,.17,G,.03)
    for y in(3.06,3.70): box(24,y,-19.6,8.7,.018,.014,BRASS,.003)
    box(24,3.93,-19.9,12.3,.09,.5,"12483e/wood",.025); box(24,2.83,-19.9,12.2,.06,.4,"12483e/wood",.02)
    say("DEPOT  /  MARKT + MÖBEL",24,3.38,-19.6,.36,deep=.03)
    box(24,1.96,-29.89,12,3.93,.19,"16443b/enamel",0)
    for s in(-1,1):
        e=24+s*5.96; box(e,1.98,-25,.14,4,10,"eee4d0/plaster",0)
        for y in(.16,2.28,3.48): box(e-s*.092,y,-25,.07,.2,9.95,G,.012)
        for i in range(24): box(e-s*.095,1.2,-20.27-i*.405,.05,1.98,.1,OAK,.008)
        for i in range(3):
            z=-21.85-i*3.1; box(e-s*.13,2.88,z,.07,.86,2.63,G,.02); box(e-s*.168,2.53,z,.006,.02,2.4,BRASS,0); box(e-s*.168,3.23,z,.006,.02,2.4,BRASS,0)
            say(["FRISCHE","AUS DER REGION","FEINKOST"][i],e-s*.17,2.87,z,.2,-s*PI/2)
        for i in range(20): box(24+s*(1.79+i*.2),1.09,-29.754,.125,2.15,.07,OAK,.008)
        for j in range(4): box(24+s*(1.2+j*1.58),1.42,-20,.08,2.84,.1,IRON,.012)
        for i in range(16): box(24+s*(1.34+.29*i),3.37,-19.83,.11,.97,.14,OAK,.012)
        box(24+s*3.55,2.86,-19.78,4.8,.03,.1,LIGHT,.004); box(24+s*3.58,.22,-20,4.73,.44,.17,IRON,.015); box(24+s*3.58,.24,-19.91,4.5,.28,.02,"333c3e/enamel",.008)
        for y in(.47,2.71): box(24+s*3.58,y,-20,4.75,.05,.14,BRASS,.01)
        for col in(2.05,4.9):
            a=24+s*col; name=("MOLKEREI" if s<0 else "BACKSTUBE") if col<3 else ("KAFFEE" if s<0 else "FEINKOST")
            box(a,2.32,-22,1.02,.32,.07,G,.02); say(name,a,2.32,-21.962,.115); box(a,2.185,-21.962,.86,.01,.004,BRASS,0)
            for o in(-.32,.32): rod((a+o,2.47,-22),(a+o,3.9,-22),.012,STEEL,6)
            box(a,.91,-21.96,.79,1.79,.06,OAK,.01); box(a,1.9,-21.81,.86,.1,.4,G,.02); box(a,.04,-21.82,.84,.08,.36,INK,.01)
            for q in(-1,1): box(a+q*.415,.95,-21.83,.025,1.86,.3,OAK,.006); box(a+q*.415,.95,-21.675,.03,1.86,.012,BRASS,.003)
            for l in range(4):
                y=.112+l*.449; box(a,y,-21.81,.81,.045,.32,"39444a/enamel",.008); box(a,y+.012,-21.645,.82,.07,.014,BRASS,.003); box(a,y+.41,-21.8,.74,.016,.03,LIGHT,.003); box(a,y,-21.634,.53,.08,.012,"fff3d3/enamel",.004)
                for f in(-1,1):
                    for sec in range(7): box(a+.445*f,y,-27.067+sec*.765,.014,.052,.164,"fff3d3/enamel",.003); box(a+.4535*f,y,-27.018+sec*.765,.004,.036,.05,"cc6329/enamel",0)
                    for k in(3,10,17): box(a+.451*f,y,-27.32+k*.255,.016,.082,.39,"faf0d7/enamel",.004)
            lightbar(a,3.74,-24.76,.198,6.53)
        say("FRISCHE" if s<0 else "BACKZUTATEN",24+s*3.47,3.04,-29.79,.21)
        for j in range(3):
            a=24+s*(2.33+j*1.21); box(a,.53,-29.25,1.14,1.03,.78,"8a5a37/wood",.012)
            for y in(.13,.35,.57,.79,1.0):
                box(a,y,-28.84,1.15,.19,.03,"a56b45/wood",.008)
                for e in(-1,1): ball(a+.5*e,y,-28.822,.012,.012,.007,STEEL,8,5)
            for e in(-1,1): box(a+e*.572,1.106,-29.25,.022,.13,.81,"97643e/wood",.006); box(a,1.102,-29.25+e*.398,1.13,.11,.02,"b47a4f/wood",.006)
    # Checkout: belt, rails, panelled front, hanging board and pendants.
    B2="12483e/wood"
    box(24,.52,-28.41,3.18,1.04,.83,B2,.02); box(24,1.04,-28.41,3.25,.06,.9,"efe5d2/stone",.018); box(24,.06,-27.98,3.1,.1,.03,INK,.004)
    box(23.08,1.081,-28.41,1.23,.03,.68,"242e31/cloth",.008)
    for k in range(17): box(22.52+.07*k,1.098,-28.41,.008,.005,.66,"515856/cloth",0)
    for e in(-1,1): box(23.08,1.112,-28.41+e*.36,1.29,.065,.03,STEEL,.008); rod((22.44 if e<0 else 23.72,1.09,-28.74),(22.44 if e<0 else 23.72,1.09,-28.08),.035,STEEL,10)
    slats(17,22.5,.185,.536,-27.984,.13,.94,.05); box(24,.985,-27.955,3.1,.025,.03,"ffe6b4/lamp",.003)
    box(23.99,.637,-27.95,2.38,.38,.05,"183631/enamel",.02); say("WOHNSTUDIO  /  MÖBEL",23.99,.637,-27.922,.14)
    say("KASSE  /  ABHOLUNG",24,2.78,-29.79,.185); say("MÖBEL AN DER KASSE",24,2.62,-29.79,.13)
    for s in(-1,1):
        rod((24+s*1.04,2.35,-28.46),(24+s*1.04,3.9,-28.46),.014,GOLD,6)
        x=24+s*1.52; rod((x,2.3,-28.36),(x,3.9,-28.36),.014,INK,6); lathe(x,2.0,-28.36,[(.26,0),(.262,.012),(.2,.1),(.09,.2),(.05,.22),(.04,.29),(0,.3)],"336258/enamel",24); lathe(x,2.0,-28.36,[(.25,.004),(.1,-.03),(0,-.04)],LIGHT,18)
    box(24,2.316,-28.46,2.39,.08,.155,INK,.015); box(24,2.27,-28.46,2.25,.016,.1,"ffdda3/lamp",.002)
    for i in range(5): x=19.6+i*2.2; box(x,3.8,-24.94,.37,.1,8.69,"6b7272/enamel",.012); box(x,3.742,-24.94,.31,.02,8.61,LIGHT,.004)
    # Plinths and hanging boards for the furniture in the window.
    for u in(19.35,20.72,27.28,28.65):
        box(u,.047,-20.71,1.33,.082,1.08,"9c6440/wood",.012); box(u,1.98,-20.46,1.32,.257,.05,INK,.015); box(u,1.87,-20.488,1.2,.008,.004,BRASS,0)
        for d in(-.48,.48): rod((u+d,2.1,-20.46),(u+d,3.85,-20.46),.01,GOLD,5)

# ------------------------------------------------------------ deli above the depot
L=4.12
def feinkost():
    g,oak,brass="193d36/enamel","935c39/wood","dbab62/metal"; st=17.09
    box(st,-.03,-19.94,1.81,.06,1.64,oak,.01); box(st,2,-29.87,1.87,4.2,.15,g,0)
    for j in range(24):
        h=(j+1)*L/24; z=-20.42-(j+.5)*7.28/24
        box(st,h-.03,z,1.8,.06,.335,oak,.012); box(st,h-.13,z+.13,1.76,.17,.03,"7b4b2e/wood",.004); box(st,h+.001,z+.158,1.78,.012,.02,brass,.003)
        if j%3==0:
            for s in(-1,1): rod((st+s*.824,h,z),(st+s*.824,h+.97,z),.028,g,8); ball(st+s*.824,h+.5,z,.024,.024,.024,brass,8,5)
    for x in(16.27,17.91): tube([(x,1.05,-20.3),(x,1.05,-20.42),(x,5.17,-27.69),(x,5.17,-27.85)],.032,brass,10); 
    for s in(-1,1): box(st+s*.88,2.0,-24.06,.05,.3,8.4,"7b4b2e/wood",.01,pitch=m.atan2(L,7.28))
    box(st,4.02,-28.82,1.91,.2,2.25,oak,.02); box(st,3.55,-20,1.85,.94,.16,g,.02); box(st,3.13,-19.915,1.7,.016,.01,brass,0); say("1. OG   ↑" if False else "1. OG",st,3.72,-19.915,.2); say("FEINKOST",st,3.42,-19.915,.2)
    prism_arrow(st+.55,3.72,-19.915)
    box(23,7.84,-25,14.1,.2,10.03,"51605c/stone",.03); box(23,7.72,-25,13.9,.04,9.9,"efe8da/plaster",0); box(23,5.94,-29.89,14,3.72,.17,"c4b498/plaster",0); box(29.94,5.94,-25,.14,3.72,10,"c4b498/plaster",0); box(18,5.94,-23.9,.14,3.72,7.8,g,0)
    for k in range(7): box(18+k*2,5.91,-20,.08,3.71,.13,g,.012)
    for y in(4.2,5.1,6.9): box(24,y,-20,12,.06,.1,g,.012)
    box(24,7.34,-19.91,12.1,.77,.24,"193d36/wood",.025); box(24,7.76,-19.86,12.3,.08,.44,"193d36/wood",.025)
    for y in(7.03,7.65): box(24,y,-19.785,11.8,.016,.012,brass,.003)
    say("DEPOT  /  FEINKOST + BARISTA",24,7.34,-19.785,.33,deep=.03)
    for j in range(40):
        c=["956a48","916348","9a6c4a","a87953"][j%4]; x=18.14+j*.296; o=(j*37%10)*.9
        cut=[-20.11,-20.11-1.2-o*.35,-20.11-4.6-o*.3,-29.89]
        for a,e in zip(cut,cut[1:]): box(x,4.112,(a+e)/2,.291,.018,a-e-.005,shade(c,R.uniform(.94,1.05))+"/wood",.003)
    for z in(-22.12,-27.14): box(24,4.1225,z,10.72,.004,.03,brass,0)
    for x in(18.64,29.36): box(x,4.1225,-24.63,.03,.004,5.02,brass,0)
    for e in(-1,1):
        x=24+e*5.835
        for j in range(24): box(x,5.68,-22.33-j*.267,.05,3.12,.15,oak,.01)
        for y in(4.23,5.33,7.19): box(x-.045*e,y,-25.39,.04,.046,6.35,brass,.008)
        box(x-.064*e,6.12,-25.35,.07,.86,3.53,g,.02); say("KIEZ  /  FEINKOST",x-.103*e,6.12,-25.35,.24,-e*PI/2)
    for z in(-22.4,-25,-27.7):
        for x in(20,24,28):
            box(x,7.53,z,3.21,.09,.18,g,.012); box(x,7.478,z,3.08,.02,.15,"fff1ce/lamp",.004)
            for d in(-1.2,1.2): rod((x+d,7.57,z),(x+d,7.72,z),.014,brass,5)
    slats(58,18.47,.193,5.64,-29.74,.13,3.02,.08,oak); box(25.2,6.53,-29.61,4.14,.6,.15,g,.025); say("KASSE  /  BEIDE ETAGEN",25.2,6.53,-29.53,.22)
    say("AUSGANG",18.13,6.23,-27.18,.17,PI/2)
def prism_arrow(x,y,z):
    with at(x,y,z): prism([(-.022,-.09),(.022,-.09),(.022,.02),(.07,.02),(0,.1),(-.07,.02),(-.022,.02)],0,.01,"ffedc5/enamel")
def feinkostregal():
    """Four shelves, goods and customers on the -z side."""
    oak,brass="935c39/wood","dbab62/metal"
    box(0,1.22,.33,2.26,2.44,.05,"T/enamel",.006)
    for i in range(8): box(-.98+i*.28,1.1,.3,.265,1.95,.014,"S/enamel",.005)
    for e in(-1,1):
        box(e*1.135,1.22,0,.07,2.44,.78,oak,.014); rod((e*1.09,.12,-.402),(e*1.09,2.0,-.402),.02,brass,8)
        for y in(.12,2.0): ball(e*1.09,y,-.402,.018,.018,.018,brass,8,5)
    for j in range(4):
        y=.179+j*.469; box(0,y,-.021,2.2,.06,.7,oak,.01); box(0,y+.01,-.38,2.2,.05,.014,brass,.003); box(0,y+.397,-.282,2.1,.02,.035,"ffefd5/lamp",.003)
    box(0,.06,0,2.24,.12,.7,"3a2a20/wood",.01); box(0,2.193,0,2.3,.49,.8,"T/wood",.03); box(0,2.455,0,2.36,.05,.86,oak,.015)
    for y in(1.99,2.395): box(0,y,-.402,2.1,.012,.008,brass,0)

# ------------------------------------------------------------ department stores, origin at the door
def kaufhaus(k):
    tone=["194844","934329"][k]; T=tone+"/wood"; W2="9b623e/wood"; gold="dcb674/metal"; D="182f31/enamel"
    paint=[["6d978a","dcb79a","93a88a"],["d99a86","7f9a9c","e0c08c"]][k]
    areas=[["SITZEN","TISCHE · HOCKER","PFLANZEN · LICHT","REGALE · VITRINEN","AUSSTATTUNG","GRÜN · LEUCHTEN"],["WÄNDE · TÜREN","THEKEN","KÜCHE · VORRAT","KASSEN · TRESEN","ECKEN · AUFSÄTZE","GESCHIRR · KRÄUTER"]][k]
    # Oak strip floor.
    for i in range(30):
        x=-4.45+i*.307; o=(i*53%10)*.42; z0=0
        for z1 in(1.4+o,5.6+o*.7,11): box(x,-.009,(z0+z1)/2,.302,.018,z1-z0-.005,shade("b8946c",R.uniform(.9,1.06))+"/wood",.003); z0=z1
    box(0,-.055,5.5,9.2,.07,11,"6c5743/wood",0)
    box(0,7.37,5.5,9.46,.2,11.38,"6e6a60/stone",.03); box(0,7.25,5.5,8.94,.02,10.9,"efe8da/plaster",0); box(1,3.44,5.5,7.06,.02,10.9,"efe8da/plaster",0)
    for s in(-1,1): box(s*4.66,7.52,5.5,.14,.16,11.4,"cabeaa/stone",.02)
    box(0,3.61,11,9.2,7.29,.16,paint[0]+"/plaster",0)
    for s in(-1,1):
        box(s*4.55,3.65,5.5,.16,7.3,11,"e2d5bd/plaster",0)
        for j in range(17): box(s*(2.61+.118*j),3.64,-.145,.07,7.3,.24,W2,.012)
        for l in range(2):
            h=3.65*l
            if s<0:
                for i in range(19): box(-4.45,h+1.55,.47+i*.55,.06,3.13,.07,W2,.012)
                box(-4.455,h+.08,5.5,.04,.16,10.8,W2,.008)
            else:
                for i in range(40): box(4.45,h+.5,.38+i*.262,.04,.98,.246,W2,.012)
                box(4.43,h+1.03,5.5,.1,.05,10.8,gold,.01); box(4.44,h+.07,5.5,.06,.14,10.8,"7d4d30/wood",.01)
                for r in range(3):
                    z=4.14+r*2.48; box(4.455,h+2.05,z,.03,1.9,2.2,paint[r]+"/plaster",.006)
                    for q in(-1,1): box(4.445,h+2.05,z+q*1.1,.04,1.94,.04,W2,.008); box(4.445,h+2.05+q*.95,z,.04,.04,2.24,W2,.008)
                    box(4.41,h+2.62,z,.045,.36,1.9,D,.015); box(4.386,h+2.48,z,.004,.01,1.7,gold,0); say(areas[3*l+r],4.386,h+2.65,z,.15,-PI/2)
            box(s*2.85,h+1.48,0,3.43,.31,.16,T,.02)
            for i in range(3): box(s*(1.12+i*.67),h+1.54,0,.055,3.12,.12,D,.012)
            for y in(.03,3.08): box(s*1.79,h+y,0,1.4,.06,.12,D,.01)
    for i,h in enumerate((3.32,6.99)):
        box(0,h,-.14,9.38,.66,.46,T,.02); box(0,h+.35,-.17,9.56,.07,.58,T,.025); box(0,h-.31,-.38,9.42,.03,.046,gold,.006); box(0,h+.27,-.375,9.2,.014,.012,gold,0)
        say([["WOHNWERK  /  MÖBEL","BAUHOF  /  CAFÉBAU"],["LICHT · LOUNGE · EINRICHTUNG","THEKEN · HOLZ · TECHNIK"]][i][k],0,h-.02,-.38,[.34,.25][i],PI,deep=.03)
    box(0,4.96,0,2.35,2.77,.142,T,.02); 
    for q in(-1,1): box(q*.55,4.96,-.08,.9,2.4,.02,shade(tone,.8)+"/wood",.01)
    # Gallery floor with a joist front, stair and rails.
    box(1,3.55,5.5,7.1,.18,11,"8a5636/wood",0)
    for i in range(23): x=-2.4+i*.3085; box(x,3.646,5.5,.303,.014,10.98,shade("a8724a",R.uniform(.92,1.06))+"/wood",.003)
    for z in(1,10): box(-3.55,3.55,z,2,.2,2,W2,.012)
    for i in range(22):
        y=(i+1)*3.65/22; z=2+(i+.5)*7/22
        box(-3.5,y-.03,z,1.86,.06,.345,W2,.012); box(-3.5,y-.12,z-.14,1.82,.15,.028,"7d4d30/wood",.004); box(-3.5,y+.001,z-.168,1.82,.012,.022,gold,.003)
        if i%2==0: rod((-2.61,y,z),(-2.61,y+1,z),.03,D,8); rod((-2.54,3.65,z),(-2.54,4.66,z),.03,D,8); ball(-2.61,y+.55,z,.026,.026,.026,gold,8,5)
    for x in(-2.62,-4.38): box(x,1.72,5.5,.05,.3,7.9,"7d4d30/wood",.012,pitch=-m.atan2(3.65,7))
    tube([(-2.61,1.08,1.9),(-2.61,1.08,2),(-2.61,4.73,9),(-2.61,4.73,9.12)],.036,gold,10); rod((-2.54,4.66,2),(-2.54,4.66,9),.07,gold,10)
    box(-3.54,4.14,2,1.99,1,.08,D,.02); box(-3.51,2.71,2.06,1.51,.363,.085,T,.02); say("1. OG",-3.44,2.71,2.012,.2,PI)
    with at(-3.95,2.71,2.012,PI): prism([(-.022,-.09),(.022,-.09),(.022,.02),(.07,.02),(0,.1),(-.07,.02),(-.022,.02)],0,.01,"ffedc5/enamel")
    # Notice board on the rear wall and the till sign.
    panel(2.84,2.43,10.87,2.44,1.18,.07,D,gold); box(2.84,3.04,10.83,2.5,.05,.12,W2,.012)
    panel(2.95,2.34,1.48,1.59,.37,.08,T,gold); say("KASSE  /  01",2.95,2.34,1.524,.14); 
    for d in(-.62,.62): rod((2.95+d,2.51,1.48),(2.95+d,3.44,1.48),.014,gold,6)
    if k==1: say("WERKZEUG  /  FARBEN",-.84,3.09,10.9,.16,PI)
def van_ladung():
    D="182f31/enamel"
    for j in(-1,0,1):
        for y in(1.01,1.6):
            z=j*.54+.134; box(-2.772,y,z,.012,.154,.18,"eee9dc/enamel",.003)
            for i in range(10): box(-2.7785,y+.02,z+(i-4.5)*.013,.003,.073,.004 if i%3 else .009,D,0)
            box(-2.7785,y-.047,z,.003,.014,.12,D,0)
    for s in(-1,1): rod((-2.739,.78,s*.859),(-2.739,2.46,s*.859),.036,"a1aaa8/metal")
def van_tuer(s):
    box(0,0,-s*.445,.05,1.77,.886,"e6e3d6/enamel",.018); box(-.032,0,-s*.445,.014,.86,.886,"20504a/enamel",.004)
    box(-.03,.62,-s*.445,.012,.34,.6,"33434f/glass",.004); tube([(-.03,-.28,-s*.78),(-.075,-.25,-s*.78),(-.075,.25,-s*.78),(-.03,.28,-s*.78)],.014,GOLD,8)
    for h in(-.63,.63): box(.03,h,-s*.445,.014,.047,.816,"8c9596/metal",.004); lathe(0,h-.05,0,[(.028,0),(.028,.1),(0,.1)],"8c9596/metal",10)
    box(.03,0,-s*.443,.012,1.21,.045,"8c9596/metal",.004)
def van_blinker(s): box(-2.81,2.486,s*.886,.084,.082,.164,"ffa736/lamp",.014); box(2.746,.86,s*.827,.038,.085,.174,"ffa736/lamp",.012)

# ------------------------------------------------------------ bus
def bus_innen():
    gold="dfa84a/metal"; seat,back="226365/cloth","265254/cloth"
    box(0,1.18,0,8.06,.08,1.97,"555f62/cloth",.006)
    for i in range(27): box(-3.9+i*.3,1.222,0,.012,.006,.6,"6e797c/metal",0)
    for s in(-1,1):
        rod((-3.63,2.669,s*.37),(3.76,2.669,s*.37),.028,gold)
        for i in range(9): tube([(-3.2+i*.78,2.66,s*.37),(-3.2+i*.78,2.52,s*.37)],.006,"20282b/cloth",4); lathe_z(-3.2+i*.78,2.47,s*.37-.008,.045,.016,"20282b/enamel")
        for row in range(7):
            if s<0 and row==1: continue
            x=-3.37+row*1.12; z=s*.637
            tube([(x,1.23,z),(x,1.62,z)],.032,"748580/metal",10); box(x,1.235,z,.24,.02,.3,"748580/metal",.005)
            box(x,1.62,z,.51,.1,.55,seat,.04); box(x-.01,1.665,z,.44,.05,.48,"2f7a78/cloth",.022)
            box(x+.236,1.92,z,.1,.6,.55,back,.04,roll=-.06); box(x+.185,1.92,z,.03,.48,.46,"2f7a78/cloth",.014,roll=-.06); box(x+.262,2.24,z,.09,.16,.3,back,.035,roll=-.06)
            tube([(x+.24,2.02,z-.27),(x+.31,2.2,z-.21),(x+.31,2.2,z+.21),(x+.24,2.02,z+.27)],.0135,gold,7)
            if row%2==0: rod((x+.26,1.22,s*.37),(x+.26,2.67,s*.37),.028,gold); box(x+.26,1.95,s*.37,.05,.07,.05,"b23a30/enamel",.012)
    box(-3.89,1.6,.56,.25,.5,.66,"223438/enamel",.04); box(-3.79,1.86,.56,.06,.02,.4,"55f0a0/lamp",.004)
    tube([(-3.86,1.8,.595),(-3.76,1.97,.595)],.02,"12282e/enamel",8)
    tube([(-3.76+.05*m.sin(m.tau*i/20),1.97+.13*m.sin(m.tau*i/20),.595+.2*m.cos(m.tau*i/20)) for i in range(21)],.014,"12282e/cloth",7,caps=False); rod((-3.76,1.97,.4),(-3.76,1.97,.79),.018,"12282e/enamel")
def bus_teile():
    """Lamps, wipers, mirrors and arches outside."""
    G="234c43/enamel"
    for s in(-1,1):
        box(-4.21,.74,.8*s,.06,.24,.42,"b9c4c4/metal",.03); box(4.21,.74,.8*s,.05,.26,.4,"3a2422/enamel",.03)
        for j in range(3):
            for e,c in((-1,"fff4d4"),(1,"ff4535")):
                with at(e*4.235,.745,s*(.69+.108*j),0,0,-e*PI/2): lathe(0,0,0,[(.047,0),(.047,.012),(.03,.024),(0,.028)],c+"/lamp",16)
        z=s*.87
        rod((-4.22,1.32,z*.32),(-4.225,1.63,z*.78),.019,"0c1419/enamel"); rod((-4.23,1.54,z*.14),(-4.23,1.68,z*.92),.02,"101919/cloth")
        tube([(-3.94,2.68,s),(-4.25,2.68,s*1.22),(-4.37,2.58,s*1.33)],.018,"1c2a2a/enamel",8); box(-4.37,2.36,s*1.33,.12,.5,.22,G,.045); box(-4.305,2.36,s*1.33,.012,.42,.17,"9cbdc3/metal",.004)
        for ax in(-2.86,2.86): tube([(ax+.545*m.cos(PI*i/20),.397+.545*m.sin(PI*i/20),s*1.1) for i in range(21)],.03,"222e32/cloth",8)
def bus_rad():
    for s in(-1,1):
        with at(0,0,s*.87,0 if s>0 else PI):
            with at(0,0,0,0,PI/2):
                lathe(0,0,0,[(.23,-.11),(.32,-.115),(.342,-.09),(.35,-.05),(.35,.05),(.342,.09),(.32,.115),(.23,.11)],"1a1b1d/cloth",30); lathe(0,0,0,[(.23,.11),(.222,.1),(.2,.05),(.1,.035),(0,.035)],"a6abad/metal",28); lathe(0,0,0,[(.085,.035),(.08,.1),(.06,.115),(0,.118)],"cb9857/metal",20)
            for i in range(7):
                a=m.tau*i/7; tube([(.06*m.cos(a),.06*m.sin(a),.07),(.205*m.cos(a),.205*m.sin(a),.085)],.021,"c8cece/metal",8)
                q=a+.45; tube([(.115*m.cos(q),.115*m.sin(q),.03),(.115*m.cos(q),.115*m.sin(q),.055)],.012,"20282b/metal",6)
    rod((0,0,-.8),(0,0,.8),.07,"333a3d/metal")
def bus_blinker():
    for e in(-1,1): box(4.231*e,1.03,-.935,.07,.12,.21,"ffab1b/lamp",.02)
def scheibe(w,h,d=.02): box(0,0,0,w,h,d,"dff2f5/glass",.004)
def bus_glas():
    for e in(-1,1): box(4.09*e,2,0,.02,1.52,2.07,"33454c/glass",.004)
    for s in(-1,1):
        for i in range(7):
            if s<0 and i==1: continue
            box(-3.48+1.16*i,2.02,1.01*s,1.15,1.55,.01,"33454c/glass",.003)

# ------------------------------------------------------------ parking, cycling, bus stop
def parkbucht():
    for s in(-1,1): box(s*2.52,.006,0,.08,.012,2.14,"efe6d2/stone",.003); box(0,.006,s*1.07,5.1,.012,.07,"efe6d2/stone",.003)
    lathe(-2.31,0,-1.34,[(.09,0),(.09,.02),(.036,.05),(.034,2.42),(0,2.45)],"939d9a/metal",12)
    box(-2.31,2.02,-1.325,.6,.7,.04,"e9eef0/enamel",.03); box(-2.31,2.02,-1.3,.56,.66,.012,"295b9b/enamel",.02); say("P",-2.31,2.09,-1.293,.44,c="ffffff/enamel"); say("KIEZ",-2.31,1.77,-1.293,.085,c="ffffff/enamel")
    box(-2.31,2.41,-1.31,.62,.05,.2,"234c43/enamel",.015); box(-2.31,2.378,-1.25,.5,.014,.04,"ffefb3/lamp",.002)
    for i in range(5): box(-1.97+i*.985,.026,-.998,.975,.11,.14,shade("9a9b94",R.uniform(.95,1.06))+"/stone",.02)
    for x in(-1.62,1.62):
        prism_x(x,.67,[(-.09,0),(.09,0),(.075,.07),(.03,.11),(-.05,.115),(-.09,.1)],-.958,.026,"303d40/cloth")
        for d in(-.19,.19): box(x+d,.085,-.872,.15,.04,.01,"dfa84a/enamel",.003,pitch=-.35)
        box(x,.004,.952,.64,.014,.18,"263436/metal",.003)
        for i in range(10): box(x-.279+i*.062,.012,.952,.024,.01,.16,"929f9f/metal",.002)
    for s in(-1,1):
        for j in range(5): box(2.42*s,.011,-.74+.37*j,.067,.012,.169,"dfa84a/stone",.002,turn=s*.37)
def prism_x(x,w,o,z,y,c):
    n=len(o); vs=[(x+s*w/2,y+b0,z+a) for s in(-1,1) for a,b0 in o]
    add(vs,[tuple(range(n)),tuple(range(n,2*n))[::-1]]+[(i,n+i,n+(i+1)%n,(i+1)%n) for i in range(n)],c)
def rollstuhl():
    box(.15,.044,-1.49,4.46,.01,.78,"305d90/stone",.002)
    for i in range(10): box(-1.83+i*.44,.051,-1.49,.076,.006,.75,"efe6d2/stone",0,turn=.35)
    X,Y,Z=-2.31,2.016,-1.385
    box(X,Y,Z,.53,.64,.035,"e9eef0/enamel",.02); box(X,Y,Z-.017,.5,.61,.01,"295b9b/enamel",.015)
    with at(X,Y,Z-.028,PI):
        c="ffffff/enamel"; w=.014
        tube([(-.02+.12*m.cos(a),-.09+.12*m.sin(a),0) for a in[m.radians(100+i*13) for i in range(20)]],w,c,6); ball(-.035,.215,0,.036,.036,.012,c,12,6)
        tube([(-.035,.15,0),(-.02,.0,0),(.09,.0,0),(.15,-.13,0),(.19,-.12,0)],w,c,6); tube([(-.03,.09,0),(.075,.085,0)],w*.85,c,6)
def radstaender():
    for j in range(4):
        x=(j-1.5)*.81; tube([(x,0,-.43),(x,.78,-.43),(x,.88,-.34),(x,.9,-.24),(x,.9,.24),(x,.88,.34),(x,.78,.43),(x,0,.43)],.027,"a7b3b4/metal",10); tube([(x,.48,-.43),(x,.48,.43)],.018,"dfa84a/metal",8)
        for s in(-1,1): lathe(x,0,s*.43,[(.075,0),(.075,.015),(.035,.03)],"234c43/enamel",14)
def beetlampe():
    G="234c43/enamel"; lathe(0,0,0,[(.14,0),(.14,.04),(.08,.08),(.045,.2),(.04,2.4),(.03,2.65),(0,2.66)],G,16)
    lathe(0,2.4,0,[(.29,0),(.295,.015),(.22,.12),(.11,.2),(.05,.23),(.04,.3),(0,.31)],G,26); lathe(0,2.4,0,[(.27,.008),(.17,-.045),(0,-.065)],"ffdc98/lamp",20); lathe(0,2.7,0,[(.03,0),(.045,.04),(.015,.08),(0,.12)],BRASS,12)
def haltestelle():
    G="234c43/enamel"; lathe(-1.7,0,0,[(.12,0),(.12,.03),(.05,.07),(.034,.12),(.034,2.76),(0,2.8)],G,14)
    with at(-1.7,2.37,0,0,PI/2): lathe(0,-.04,0,[(0,0),(.35,0),(.37,.012),(.37,.068),(.35,.08),(0,.08)],"dfa84a/enamel",36)
    for s in(0,PI):
        with at(-1.7,2.37,0,s):
            tube([(.3*m.cos(m.tau*i/32),.3*m.sin(m.tau*i/32),.041) for i in range(33)],.012,G,5,caps=False); text("H",0,0,.046,.42,G,.012)
    box(-1.69,1.36,0,.67,.91,.08,G,.025); box(-1.69,1.3,.043,.58,.7,.006,"f5ecd8/enamel",.004)
    for j in range(7): box(-1.71-(j%3)*.03,1.38-j*.062,.048,.44-(j%3)*.06,.014,.003,"234c43/enamel",0); box(-1.45,1.38-j*.062,.048,.05,.022,.003,"c98f3d/enamel",0)
def wartelicht(): box(0,2.43,.327,2.55,.03,.1,"dfe3df/enamel",.006); box(0,2.412,.327,2.45,.012,.07,"fff1c8/lamp",.002)
def wartescheibe(): scheibe(2.65,2.17,.02)
def autoblinker():
    for s in(-1,1): box(s*2.2,.72,.66,.05,.09,.2,"ff9d19/lamp",.016)

# ------------------------------------------------------------ furniture of the square
def stehlampe():
    lathe(0,0,0,[(0,0),(.209,0),(.209,.024),(.06,.056),(.017,.09),(.014,1.42),(.07,1.46),(0,1.46)],"cc944e/metal",28)
    n=24; prof=[(.285,1.28),(.172,1.63),(.157,1.644)]; lathe(0,0,0,prof,"ffe9c9/cloth",n)
    for i in range(n): a=m.tau*i/n; tube([(.287*m.sin(a),1.282,.287*m.cos(a)),(.174*m.sin(a),1.63,.174*m.cos(a))],.003,"dcc39a/cloth",4,caps=False)
    for r,y in((.288,1.282),(.174,1.63)): tube([(r*m.sin(m.tau*i/n),y,r*m.cos(m.tau*i/n)) for i in range(n+1)],.006,"cc944e/metal",5,caps=False)
    ball(0,1.35,0,.05,.07,.05,"ffcc77/lamp",12,8); tube([(.09,1.28,0),(.09,1.12,0)],.003,"cc944e/metal",4); ball(.09,1.11,0,.012,.012,.012,"cc944e/metal",8,5)
def hochpflanze():
    lathe(0,0,0,[(0,0),(.173,0),(.21,.396),(.232,.433),(.22,.44),(.2,.44),(.195,.40),(0,.40)],"234c43/enamel",28); lathe(0,.42,0,[(.224,0),(.234,.008),(.234,.026),(.222,.03)],"cc944e/metal",28); lathe(0,.4,0,[(.195,0),(0,.02)],SOIL,16)
    for i in range(5):
        a=i*1.256; top=(.1*m.sin(a),.95+.1*(i%3),.1*m.cos(a)); tube([(.04*m.sin(a),.4,.04*m.cos(a)),(.07*m.sin(a+.5),.7,.07*m.cos(a+.5)),top],.012,"60492e/wood",6)
        for j in range(7): q=a+j*.9; blade(top,q,R.uniform(-.7,.7),.3,.12,["53723a","749350","456b34"][j%3]+"/enamel")
def buecherregal():
    for s in(-1,1): box(.278*s,.462,0,.034,.924,.37,"794428/wood",.008)
    box(0,.46,-.175,.54,.9,.012,"6a3a22/wood",0)
    for k in range(3): box(0,.067+.42*k,0,.54,.033,.37,"99562d/wood",.006)
    cs=["234c43","ffe9c9","913d21","282934","cc944e","5d8f86"]
    for k in range(2):
        x=-.255
        while x<.235:
            w=R.uniform(.017,.034); h=R.uniform(.24,.335); c=cs[R.randrange(6)]; box(x+w/2,.086+.42*k+h/2,.01,w-.002,h,R.uniform(.24,.29),c+"/cloth",.004); box(x+w/2,.086+.42*k+h*.8,.158,w*.7,.02,.004,"dcb674/enamel",0); x+=w
    lathe(0,.924,0,[(0,0),(.155,0),(.157,.01),(.157,.022),(0,.022)],"212322/enamel",32); lathe(0,.946,0,[(.05,0),(0,.002)],"b23a30/enamel",20); tube([(.227,.905,.143),(.227,.96,.143),(.13,.965,.085),(.099,.952,.066)],.006,"cc944e/metal",7)
def blumentopf():
    lathe(0,0,0,[(0,0),(.173,0),(.21,.82),(.232,.895),(.22,.91),(.2,.91),(.195,.86),(0,.86)],"bb694a/stone",28); lathe(0,.88,0,[(.224,0),(.235,.01),(.235,.026),(.222,.03)],"cc944e/metal",28); lathe(0,.86,0,[(.195,0),(0,.02)],SOIL,16)
    for i in range(24):
        a=i*2.4; r=.06+.17*(i%5)/5; h=1.08+.13*m.sin(i*7); tube([(r*.4*m.sin(a),.87,r*.4*m.cos(a)),(r*m.sin(a),h,r*m.cos(a))],.004,"60793e/enamel",4); flower(r*m.sin(a),h,r*m.cos(a),["d5534e","ffe9c9","dfa84a"][i%3],.045)
        blade((r*.7*m.sin(a),.95,r*.7*m.cos(a)),a,.3,.17,.07,["53723a","749350"][i%2]+"/enamel")
def kiezuhr():
    G="234c43/enamel"; lathe(0,0,0,[(0,0),(.222,0),(.226,.058),(.12,.09),(.067,.105),(.05,.174),(.039,.2),(.039,1.2),(.06,1.22),(0,1.24)],G,24)
    with at(0,1.49,0,0,PI/2): lathe(0,0,0,[(0,-.063),(.276,-.063),(.293,-.041),(.293,.04),(.283,.063),(.265,.063),(.262,.05),(0,.05)],"cc944e/metal",40); lathe(0,.05,0,[(.262,0),(.262,.008),(0,.008)],"fff6e3/enamel",40)
    for i in range(60):
        a=i*m.tau/60; big=i%5==0
        with at(0,1.49,.06,0,0,-a): box(0,.232 if big else .243,0,.012 if big else .004,.044 if big else .02,.004,G,0)
    lathe_z(0,1.49,.058,.02,.045,"cc944e/metal")
def zeiger(j): l=.14+j*.065; prism([(-.011,-.03),(.011,-.03),(.013,l*.7),(0,l),(-.013,l*.7)],-.003,.003,"234c43/enamel")
def brunnenstein():
    c="b1a181/stone"; lathe(0,0,0,[(0,0),(.195,0),(.201,.08),(.12,.11),(.097,.146),(.084,.548),(.15,.6),(.296,.68),(.301,.741),(.275,.745),(.268,.71),(0,.69)],c,32); lathe(0,.735,0,[(.27,0),(.15,.002),(0,.002)],"4babad/glass",28)
    lathe(0,.7,0,[(.04,0),(.03,.08),(.05,.1),(.03,.12)],c,14); ball(0,.87,0,.075,.075,.075,"cc944e/metal",18,11)
    for i in range(12):
        s,k=m.sin(i*.524),m.cos(i*.524); tube([(s*.05,.93,k*.05),(s*.11,.95,k*.11),(s*.18,.87,k*.18),(s*.22,.74,k*.22)],.005,"bfeef0/glass",5)

def terrassentisch():
    """Bistro table with two chairs, seats at z +-0.81, plates at y 0.74."""
    G="234c43/enamel"
    lathe(0,0,0,[(0,0),(.255,0),(.272,.014),(.235,.036),(.09,.05),(.05,.1),(.036,.13),(.036,.66),(.17,.695),(0,.70)],IRON,28)
    lathe(0,.70,0,[(0,0),(.52,0),(.533,.01),(.533,.03),(.525,.037),(0,.037)],"8a5a37/wood",44); lathe(0,.70,0,[(.5345,.013),(.5365,.015),(.5365,.025),(.5345,.027)],BRASS,44)
    for i in range(-5,6): w=.52*m.sqrt(max(0,1-(i*.0945/.52)**2)); box(0,.7375,i*.0945,2*w,.0015,.004,"4f301d/wood",0)
    # Lantern and a small herb pot instead of loose clutter.
    lathe(.2,.737,.06,[(0,0),(.05,0),(.052,.006),(.052,.014),(0,.014)],BRASS,18); lathe(.2,.751,.06,[(.044,0),(.044,.09)],"dff2f5/glass",16); lathe(.2,.751,.06,[(0,0),(.024,0),(.024,.05),(0,.052)],"fff0d4/lamp",12); lathe(.2,.841,.06,[(.05,0),(.046,.02),(.014,.034),(0,.036)],BRASS,18)
    lathe(-.17,.737,-.05,[(0,0),(.04,0),(.052,.07),(.055,.075),(.048,.078),(.045,.066),(0,.064)],"bb694a/stone",18)
    for i in range(16): a=i*2.4; blade((-.17+.02*m.sin(a),.8,-.05+.02*m.cos(a)),a,.7,.09,.03,["53723a","749350"][i%2]+"/enamel")
    for s in(-1,1):
        z=.81*s
        for e in(-1,1):
            tube([(e*.225,0,z-s*.2),(e*.2,.42,z-s*.18)],.013,G,8); tube([(e*.225,0,z+s*.235),(e*.2,.43,z+s*.2),(e*.195,.62,z+s*.235),(e*.18,.86,z+s*.275),(e*.12,.905,z+s*.284),(0,.915,z+s*.286)],.013,G,8)
            tube([(e*.21,.24,z-s*.19),(e*.212,.24,z+s*.217)],.008,G,6)
        tube([(-.21,.42,z-.19),(.21,.42,z-.19)],.012,G,7); tube([(-.21,.42,z+.19),(.21,.42,z+.19)],.012,G,7)
        for i in range(6): box(0,.437,z+(i-2.5)*.074,.44,.02,.066,"b38354/wood",.006)
        for y in(.6,.69,.78): box(0,y,z+s*(.232+(y-.6)*.17),.4,.06,.016,"b38354/wood",.005,pitch=-s*.16)
        box(0,.469,z-s*.01,.42,.045,.4,"T/cloth",.02)

# ------------------------------------------------------------ water, rain, plain panes
def wasser(r,y): lathe(0,0,0,[(r,y),(r*.66,y),(r*.33,y),(0,y)],"529f96/glass",64)
def strahl():
    vs=[];fs=[];n,rows=10,20
    for j in range(rows+1): vs+=[(m.cos(m.tau*i/n),-.5+j/rows,m.sin(m.tau*i/n)) for i in range(n)]
    for j in range(rows):
        for i in range(n): k=(i+1)%n; fs.append((j*n+i,(j+1)*n+i,(j+1)*n+k,j*n+k))
    add(vs,fs,"ffffff/glass")
def regentropfen(): lathe(0,-.075,0,[(0,0),(.0045,.006),(.0055,.02),(.003,.08),(0,.15)],"dff2f5/glass",5)
def schneeflocke():
    for i in range(3):
        with at(0,0,0,0,0,i*PI/3):
            box(0,0,0,.034,.0035,.002,"ffffff/enamel",0)
            for s in(-1,1):
                for q in(-1,1): box(s*.0125,q*.003,0,.008,.0025,.002,"ffffff/enamel",0,roll=s*q*.9)

TITLES=["OBSTHOF","RÖSTEREI","BACKSTUBE"]
jobs={"Marktladen":marktladen,**{"Markttitel%d"%i:(lambda t=t:markttitel(t)) for i,t in enumerate(TITLES)},"Saftkarton":saftkarton,"Vorratsglas":vorratsglas,"Dose":dose,"Milchflasche":milchflasche,"Teigrollen":teigrollen,
 **{"Endregal%d"%i:(lambda t=t:endregal(t)) for i,t in enumerate(["Obst","Roest","Brot"])},
 "Poller":poller,"Depot":depot,"Feinkost":feinkost,"Feinkostregal":feinkostregal,"Kaufhaus0":lambda:kaufhaus(0),"Kaufhaus1":lambda:kaufhaus(1),
 "Vanladung":van_ladung,"Vantuer0":lambda:van_tuer(-1),"Vantuer1":lambda:van_tuer(1),"Vanblinker0":lambda:van_blinker(-1),"Vanblinker1":lambda:van_blinker(1),
 "Businnen":bus_innen,"Busteile":bus_teile,"Busrad":bus_rad,"Busblinker":bus_blinker,"GlasBus":bus_glas,
 "Parkbucht":parkbucht,"Rollstuhlplatz":rollstuhl,"Radstaender":radstaender,"Beetlampe":beetlampe,"Haltestelle":haltestelle,"Wartelicht":wartelicht,"GlasWarte":wartescheibe,"Autoblinker":autoblinker,"Terrassentisch":terrassentisch,
 "Stehlampe":stehlampe,"Hochpflanze":hochpflanze,"Buecherregal":buecherregal,"Blumentopf":blumentopf,"Kiezuhr":kiezuhr,"Zeiger0":lambda:zeiger(0),"Zeiger1":lambda:zeiger(1),"Brunnenstein":brunnenstein,
 "Wasserbecken":lambda:wasser(2.512,.514),"Wasserschale":lambda:wasser(1.03,1.625),"Strahl":strahl,"Regentropfen":regentropfen,"Schneeflocke":schneeflocke,
 "GlasKuehl":lambda:scheibe(.854,1.71,.006),"GlasEinheit":lambda:box(0,0,0,1,1,1,"dff2f5/glass",0)}
if __name__=="__main__":
    names=sys.argv[1:] or list(jobs)
    if names[0].startswith("part"): k=int(names[0][4]); names=list(jobs)[k::4]
    if names==["list"]: print(" ".join(jobs)); sys.exit()
    for n in names: R.seed(sum(map(ord,n))); jobs[n](); save(n)
