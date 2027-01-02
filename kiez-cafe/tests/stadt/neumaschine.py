"""The coffee machine a partner may ask for, see WISHES in spielsystem/netz.gd. It stands
over the old one of the room (machine() in filialraeume.py) and hides it, origin on the
worktop, groups towards +z. Neumaschine2 and 3 have as many groups as the old one.
Run from kiez-cafe: KIEZ_OUT=/tmp/barista python tests/stadt/neumaschine.py [Name ...]
then from projekt: KIEZ_OUT=/tmp/barista KIEZ_DEST=res://stadt/filialen/ godot --headless -s ../tests/laden/einbau_import.gd -- Name ..."""
import sys
NAMES=sys.argv[1:]; sys.argv=[sys.argv[0],"-"]
from aktionen import *
def neu(n):
    w=.34*n+.2; C="efe9da/enamel"; T="23433a/enamel"; G=BRASSM; WO="5b3623/wood"
    # Body with a bowed front, the base stands on four feet.
    for sx in(-1,1):
        for z in(-.2,.22): lathe(sx*(w/2-.07),0,z,[(0,0),(.022,0),(.026,.03),(0,.03)],STEELM,16)
    box(0,.055,.02,w,.05,.62,T,.012); box(0,.3,-.05,w,.46,.48,C,.035)
    box(0,.43,.1,w-.02,.17,.26,C,.05); box(0,.335,.226,w-.06,.012,.012,G,.003); box(0,.52,.0,w-.08,.012,.4,STEELM,.004)
    for sx in(-1,1):
        box(sx*(w/2+.006),.3,-.02,.022,.5,.5,T,.03); lathe_f(sx*(w/2-.075),.445,.232,.036,.008,G,26); lathe_f(sx*(w/2-.075),.445,.236,.03,.007,"fbf7ea/plain",26)
        with at(sx*(w/2-.075),.445,.244,0): box(.006*sx,.008,0,.004,.026,.002,"c8352f/plain",0)
        tube([(sx*(w/2-.04),.36,.22),(sx*(w/2-.03),.33,.29),(sx*(w/2-.035),.14,.3)],.007,STEELM,10); ball(sx*(w/2-.04),.375,.235,.02,.02,.014,WO,16,10)
    # Drip tray with slots.
    box(0,.088,.2,w-.07,.02,.27,STEELM,.005)
    for i in range(int((w-.12)/.03)): box(-w/2+.075+i*.03,.099,.2,.012,.004,.22,"2a3234/plain",0)
    for g in range(n):
        a=(g-(n-1)/2)*.34
        lathe(a,.2,.235,[(0,0),(.05,0),(.054,.012),(.054,.06),(.046,.075),(.046,.13),(0,.13)],STEELM,30); lathe(a,.212,.235,[(.0545,0),(.0565,.004),(.0545,.008)],G,30)
        tube([(a,.205,.27),(a,.2,.335),(a,.195,.44)],.0175,WO,14,.014); ball(a,.1945,.442,.0155,.0155,.012,G,14,10)
        for s in(-1,1): tube([(a,.19,.25),(a+s*.018,.178,.25),(a+s*.022,.165,.25)],.006,STEELM,8)
        # Spring lever, the sign of the good machines.
        lathe(a,.5,.15,[(0,0),(.034,0),(.034,.1),(.028,.115),(0,.118)],G,26); tube([(a,.6,.15),(a,.67,.2),(a,.79,.27)],.0095,STEELM,12); tube([(a,.775,.262),(a,.84,.3)],.017,WO,14,.014)
        cup(a,.101,.235,.8)
    # Warm cups behind a brass rail.
    for i in range(n*4):
        for j in(0,1): cup(-w/2+.1+i*(w-.2)/(n*4-1),.527,-.2+j*.1,.9,["f5efe0/plain","23433a/plain"][(i+j)%2],14)
    tube([(-w/2+.04,.52,.03),(-w/2+.04,.58,.03),(-w/2+.04,.58,-.26),(w/2-.04,.58,-.26),(w/2-.04,.58,.03),(w/2-.04,.52,.03)],.006,G,10)
jobs=dict(Neumaschine2=lambda:neu(2),Neumaschine3=lambda:neu(3))
if __name__=="__main__":
    for n in NAMES or jobs: jobs[n](); save(n)
