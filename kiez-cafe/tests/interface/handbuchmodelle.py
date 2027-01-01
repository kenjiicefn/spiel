"""Nine small things that illustrate the topics of the handbook.
Metres, stands on y=0, the front looks towards +z.
Run from kiez-cafe: KIEZ_OUT=/tmp/barista python tests/interface/handbuchmodelle.py
then from projekt: KIEZ_DEST=res://interface/modelle/ godot --headless -s ../tests/laden/einbau_import.gd -- HbKasse HbSchild HbPokal HbPlan HbHandy HbGamepad HbLift HbTresor HbStand"""
import sys, os, math
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,os.path.join(HERE,"..","stadt"))
from wohnmoebel import *
INK="26302f/enamel"; GR="2f6a50/enamel"; CR="f6efdf/enamel"; GOLD="f0b45f/enamel"; BRASS="c99a4a/metal"; STEEL="a9b5b6/metal"; RED="c8452f/enamel"; NUSS="7b4a2b/wood"
def kasse():
    box(0,.05,0,.46,.1,.42,INK,.012); box(0,.05,.215,.4,.07,.012,"3c4846/enamel",.004); box(0,.055,.224,.1,.014,.01,STEEL,.003)
    box(0,.13,-.08,.16,.07,.16,INK,.012); box(0,.3,-.02,.42,.28,.03,INK,.014,pitch=-.28); 
    with at(0,.3,-.002,0):
        box(0,0,.002,.385,.245,.004,GR,.004,pitch=-.28)
        for j in range(2):
            for i in range(3): y=.045-j*.095; box(-.12+i*.12,y,.0075-y*.287,.1,.075,.004,[GOLD,CR,"7fc2a3/enamel",CR,RED,CR][i+j*3],.004,pitch=-.28)
    box(.34,.04,.1,.1,.05,.17,INK,.014,pitch=.2); box(.34,.07,.07,.075,.006,.06,"7fc2a3/enamel",.002,pitch=.2)
def schild():
    tube([(-.2,.3,0),(0,.47,0),(.2,.3,0)],.006,"b98a56/cloth",8); lathe(0,.465,-.02,[(0,0),(.018,0),(.018,.02),(0,.02)],BRASS,16)
    box(0,.17,0,.54,.28,.025,NUSS,.012); box(0,.17,.0135,.49,.23,.004,GR,.008)
    lathe(-.12,.09,.022,[(.045,0),(.055,.008),(.075,.1),(.07,.1),(.05,.015),(0,.015)],CR,24); tube([(-.05,.17,.022),(-.01,.165,.022),(-.015,.125,.022),(-.06,.115,.022)],.008,CR,8)
    for i,w in enumerate((.16,.16,.1)): box(.07+w/2,.22-i*.05,.018,w,.02,.004,[GOLD,CR,CR][i],.003)
def pokal():
    box(0,.04,0,.24,.08,.24,NUSS,.012); box(0,.045,.1215,.12,.035,.004,BRASS,.002)
    lathe(0,.08,0,[(.085,0),(.085,.015),(.035,.03),(.02,.06),(.018,.1),(.03,.125),(.075,.17),(.115,.25),(.125,.34),(.13,.35),(.12,.35),(.11,.26),(.06,.18),(0,.165)],BRASS,40)
    for s in(-1,1): tube([(s*.118,.4,0),(s*.19,.41,0),(s*.205,.34,0),(s*.16,.27,0),(s*.09,.255,0)],.011,BRASS,10)
    star=[(math.sin(i*PI/5)*(.045 if i%2==0 else .019),math.cos(i*PI/5)*(.045 if i%2==0 else .019)) for i in range(10)]
    for i in range(10): tube([(star[i][0],.35+star[i][1],.123),(star[(i+1)%10][0],.35+star[(i+1)%10][1],.123)],.005,CR,6)
def plan():
    for i in range(4):
        with at(-.21+i*.14,.02,0): box(0,0,0,.145,.006,.42,["dfe9d8","eaf0e2"][i%2]+"/plain",0,roll=.16 if i%2 else -.16)

    box(0,.032,.03,.53,.003,.045,"f6efdf/plain",0); box(.07,.033,0,.045,.003,.4,"f6efdf/plain",0)
    for x,z,w,d,c in((-.17,-.1,.12,.1,GOLD),(-.02,-.1,.08,.11,RED),(.19,-.11,.1,.1,GR),(-.16,.14,.14,.08,GR),(.19,.14,.1,.09,"8fb7c4/enamel")): box(x,.045,z,w,.03,d,c,.006)
    lathe(.07,.04,.03,[(0,0),(.012,.02),(.045,.12),(.05,.15),(.036,.185),(0,.197)],RED,28)
def handy():
    box(0,.25,0,.25,.5,.026,INK,.024); box(0,.25,.0135,.228,.476,.003,"1c3b36/enamel",.014); box(0,.465,.0155,.06,.014,.002,INK,.006)
    cs=["2f8f74","c9802f","3f74a8","8a5aa8","c8452f","c79a2f","5f8f45","5a6aa8","9a5540"]
    for i,c in enumerate(cs): box(-.065+i%3*.065,.34-i//3*.07,.017,.05,.05,.005,c+"/enamel",.01)
    box(0,.415,.016,.19,.045,.003,CR,.008); box(0,.035,.016,.07,.007,.002,CR,.003)
def gamepad():
    with at(0,.1,0):
        box(0,0,0,.3,.05,.14,INK,.022)
        for s in(-1,1): tube([(s*.12,0,-.02),(s*.165,-.005,.05),(s*.185,-.02,.13)],.036,INK,16)
        for x,z in((-.09,-.02),(.05,.035)): lathe(x,.022,z,[(.03,0),(.03,.006),(.014,.008),(.014,.022),(.026,.027),(.024,.033),(0,.03)],"3c4846/enamel",24)
        for i,(dx,dz) in enumerate(((0,-.022),(.022,0),(0,.022),(-.022,0))): lathe(.1+dx,.022,-.025+dz,[(.0095,0),(.0095,.009),(.007,.011),(0,.011)],[GOLD,RED,"7fc2a3/enamel","6fa7c9/enamel"][i],16)
        box(-.045,.027,.04,.045,.008,.015,STEEL,.003); box(-.045,.027,.04,.015,.008,.045,STEEL,.003)
def lift():
    for s in(-1,1): box(s*.27,.45,0,.05,.9,.42,GR,.012)
    box(0,.875,0,.59,.05,.42,GR,.012); box(0,.025,0,.59,.05,.42,GR,.012); box(0,.45,-.2,.5,.85,.02,"d6ddd8/enamel",0)
    box(0,.33,.02,.47,.02,.34,STEEL,.004); box(0,.7,.19,.49,.3,.016,STEEL,.006); box(0,.56,.2,.2,.014,.014,BRASS,.005)
    lathe(-.08,.34,.07,[(.05,0),(.09,.01),(.088,.014),(0,.008)],CR,30); lathe(-.08,.35,.07,[(.03,0),(.045,.055),(.04,.055),(.0,.045)],CR,24); lathe(.12,.34,.05,[(.06,0),(.085,.01),(0,.008)],CR,30); lathe(.12,.35,.05,[(.035,0),(.05,.045),(.056,.06),(.03,.085),(0,.092)],"a9622f/plain",24)
    for i in range(2): box(.298,.5-i*.07,.1,.006,.04,.04,[GOLD,CR][i],.003)
def tresor():
    box(0,.24,0,.46,.44,.4,"3b4a48/enamel",.016); box(0,.24,.203,.4,.38,.02,"52635f/enamel",.01)
    for x in(-.17,.17):
        for z in(-.13,.13): box(x,.012,z,.06,.024,.06,INK,.005)
    for i in range(3): a=i*2*PI/3; tube([(.06,.24,.235),(.06+math.sin(a)*.075,.24+math.cos(a)*.075,.235)],.009,BRASS,8)
    box(.06,.24,.228,.05,.05,.03,BRASS,.012); box(-.1,.28,.216,.09,.11,.01,INK,.005)
    for j in range(3):
        for i in range(3): box(-.126+i*.026,.315-j*.026,.222,.018,.018,.006,CR,.003)
    for y in(.12,.36): box(-.205,y,.2,.03,.06,.03,STEEL,.006)
def stand():
    box(0,.19,0,.34,.38,.03,GR,.014); box(0,.3,.0165,.18,.12,.004,STEEL,.004); box(.04,.3,.019,.035,.08,.004,INK,.002)
    box(0,.1,.0165,.26,.15,.004,CR,.006)
    for i,w in enumerate((.2,.2,.13)): box(-.1+w/2,.14-i*.035,.019,w,.008,.003,[RED,"8a9a90/enamel","8a9a90/enamel"][i],.002)
if __name__=="__main__":
    for n,f in(("Kasse",kasse),("Schild",schild),("Pokal",pokal),("Plan",plan),("Handy",handy),("Gamepad",gamepad),("Lift",lift),("Tresor",tresor),("Stand",stand)): f(); save("Hb"+n)
