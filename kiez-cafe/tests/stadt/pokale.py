"""Trophy shelf for the player's home, one small trophy for every award, see
projekt/stadt/pokalwand.gd. The metal parts are almost white, the game tints them in
bronze, silver or gold. Trophies stand on y=0, the shelf hangs with its back on z=0.
Run from kiez-cafe: KIEZ_OUT=/tmp/barista python tests/stadt/pokale.py [Name ...]
then from projekt: KIEZ_DEST=res://stadt/wohnungen/ godot --headless -s ../tests/laden/einbau_import.gd -- Name ..."""
import sys, os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from wohnmoebel import *
M="f4f1ea/metal"; SO="3a2a22/wood"
def sockel(r=.026): lathe(0,0,0,[(0,0),(r,0),(r,.012),(r-.004,.016),(0,.016)],SO,20)
def henkel():           # Classic cup with two handles
    sockel(); lathe(0,.016,0,[(.016,0),(.008,.006),(.005,.02),(.008,.027),(.02,.034),(.027,.05),(.03,.074),(.031,.078),(.028,.078),(.024,.05),(0,.036)],M,24)
    for s in(-1,1): tube([(s*.028,.084,0),(s*.043,.086,0),(s*.045,.068,0),(s*.025,.054,0)],.0032,M,8)
def stern():            # Star on a column
    sockel(); lathe(0,.016,0,[(.012,0),(.006,.008),(.005,.03),(.009,.036),(0,.038)],M,16)
    q=[((.034 if i%2==0 else .0145)*m.cos(PI/2+i*PI/5),.082+(.034 if i%2==0 else .0145)*m.sin(PI/2+i*PI/5)) for i in range(10)]
    c=(0,.082); add([(x,y,0) for x,y in q]+[(0,.082,.012),(0,.082,-.012)],[f for i in range(10) for f in((i,(i+1)%10,10),((i+1)%10,i,11))],M)
def tasse():            # Coffee cup, the house award
    sockel(.03); lathe(0,.016,0,[(0,0),(.034,.004),(.036,.009),(.02,.009),(.014,.014),(.024,.024),(.03,.044),(.032,.058),(.029,.058),(.026,.044),(.0,.046)],M,24)
    tube([(.029,.064,0),(.047,.064,0),(.047,.044,0),(.026,.038,0)],.0034,M,8); lathe(0,.066,0,[(.0285,0),(0,.0005)],"4a2a1b/enamel",20)
    for s in(-1,1): tube([(s*.009+.003*m.sin(i*1.4),.072+i*.006,0) for i in range(6)],.0018,M,5)
def medaille():         # Medal in a stand
    sockel(); box(0,.05,-.004,.05,.07,.006,SO,.004)
    with at(0,.052,0,0,PI/2): lathe(0,0,0,[(.024,0),(.024,.005),(.02,.005),(.019,.003),(0,.003)],M,24)
    n=[((.013 if i%2==0 else .006)*m.cos(PI/2+i*PI/5),.052+(.013 if i%2==0 else .006)*m.sin(PI/2+i*PI/5)) for i in range(10)]; prism(n,.003,.006,M)
    for s in(-1,1): box(s*.007,.082,.001,.011,.02,.003,"a5382f/cloth",.001,roll=s*.25)
def pokalwand():
    """Five boards for eight trophies each."""
    box(0,.4,.012,1.42,.84,.022,"17433e/cloth",.004)
    for s in(-1,1): box(s*.72,.4,.065,.026,.88,.13,WAL,.006)
    for y in(-.035,.835): box(0,y,.065,1.466,.026,.136,WAL,.006)
    for r in range(5): box(0,r*.166-.006,.06,1.414,.012,.11,WAL,.003); box(0,r*.166-.006,.117,1.414,.014,.004,"dcb570/metal",.001)
    for r in range(5): box(0,r*.166+.138,.03,1.36,.006,.008,"ffe2a8/lamp",0)
WORK=dict(Pokalwand=pokalwand,Pokal0=henkel,Pokal1=stern,Pokal2=tasse,Pokal3=medaille)
if __name__=="__main__":
    for k in [a for a in sys.argv[1:] if not a.startswith("-")] or WORK: WORK[k](); save(k)
