"""Banner in the colour of the chain for every branch, see LOOKS in spielsystem/netz.gd.
1.5 x 0.95 m, origin in the middle on the wall, faces +z. The name of the cafe is
written below the cup by stadt/filialraum.gd.
Run from kiez-cafe: KIEZ_OUT=/tmp/barista python tests/stadt/kettenbanner.py [Name ...]
then from projekt: KIEZ_OUT=/tmp/barista KIEZ_DEST=res://stadt/filialen/ godot --headless -s ../tests/laden/einbau_import.gd -- Name ..."""
import sys
NAMES=sys.argv[1:]; sys.argv=[sys.argv[0],"-"]
from aktionen import *
LOOKS=(("1f6a50","d9a441","f6ecd6"),("2b3f63","7fb0c4","f4efe2"),("c8553d","f2c07a","fff3df"),("c9962f","23433a","fff6de"))
def banner(k):
    c,edge,light=LOOKS[k]; W=1.5; H=.8; n=30
    # Cloth in soft folds between two brass rods.
    fold=lambda x,y: .034+.012*m.sin(x*9.5)*(.35+.65*(.5-y/H))
    for i in range(n):
        x0=-W/2+W*i/n; x1=x0+W/n
        for a,b,tone in((-H/2,-H/2+.075,edge),(-H/2+.075,H/2,c)):
            z0=(fold(x0,a)+fold(x0,b))/2; z1=(fold(x1,a)+fold(x1,b))/2
            with at((x0+x1)/2,(a+b)/2,(z0+z1)/2,-m.atan2(z1-z0,x1-x0)): box(0,0,0,W/n+.0012,b-a,.004,tone+"/cloth",0)
    for y in(H/2+.012,-H/2-.008):
        tube([(-W/2-.05,y,.036),(W/2+.05,y,.036)],.013,BRASSM,12)
        for s in(-1,1): ball(s*(W/2+.06),y,.036,.022,.022,.022,BRASSM,14,10)
    for s in(-1,1):
        x=s*.52; box(x,H/2+.03,.012,.035,.07,.024,BRASSM,.005); tube([(x,H/2+.05,.02),(x,H/2+.04,.045),(x,H/2+.005,.052),(x,H/2-.008,.04)],.006,BRASSM,8)
    # Cup on a saucer with three curls of steam.
    L=light+"/cloth"; z=.052
    ring=[(.2*m.cos(a),.2*m.sin(a)) for a in [m.tau*i/44 for i in range(44)]]
    with at(0,.105,z):
        prism([(x*1.14,y*1.14) for x,y in ring],0,.004,edge+"/cloth"); prism([(x*1.06,y*1.06) for x,y in ring],.004,.007,c+"/cloth")
        prism([(-.095,.02)]+[(-.095+.19*i/12,-.085*m.sin(PI*i/12)**.55+.02) for i in range(1,12)]+[(.095,.02)],.007,.012,L)
        tube([(.09,.005,.01),(.125,.006,.01),(.13,-.025,.01),(.098,-.05,.01),(.072,-.052,.01)],.0095,L,8)
        prism([(-.13,-.082),(-.1,-.096),(.1,-.096),(.13,-.082)],.007,.012,L)
        for x in(-.045,0,.045): tube([(x+.011*m.sin(i*1.05),.045+i*.0125,.01) for i in range(8)],.0062,L,7)
jobs={"Kette%d"%(k+1):k for k in range(4)}
if __name__=="__main__":
    for n in NAMES or jobs: banner(jobs[n]); save(n)
