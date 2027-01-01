"""Coats, a skirt and a knitted dress. Metres, origin at the feet, facing +z.
KIEZ_OUT=<folder> python garderobe.py [Name ...]
from projekt: KIEZ_OUT=<folder> godot --headless -s ../tests/npc/garderobe_import.gd -- Name ...
k: 0 tall, 1 small figure. tailor.gdshader hangs the pieces over hips and knees,
the tone names only tell the import which colour of the figure a part takes:
coat, skirt or leather. The rows keep clear of every body, see rumpf.gd."""
import sys, os
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","laden"))
from einbau import *
COAT="ffffff/cloth"; SKIRT="808080/cloth"; BELT="404040/cloth"; GOLDEN="202020/metal"
# y, half width, front, back
HIPS=[[(1.05,.184,.160,.163),(.98,.204,.164,.183),(.90,.214,.162,.184),(.80,.215,.152,.170),(.70,.215,.147,.156),(.60,.217,.147,.150),(.52,.222,.151,.152)],
      [(1.03,.157,.163,.097),(.96,.185,.166,.139),(.88,.199,.165,.168),(.82,.213,.158,.170),(.72,.207,.151,.145),(.60,.205,.151,.126),(.46,.210,.153,.130)]]
def fine(rows,step=.022):
    out=[]
    for i in range(len(rows)-1):
        a,b=rows[i],rows[i+1]; n=max(1,round((a[0]-b[0])/step))
        # Catmull-Rom between the measured rows, so no crease shows.
        p,q=rows[max(0,i-1)],rows[min(len(rows)-1,i+2)]
        for k in range(n):
            t=k/n
            out.append((a[0]+(b[0]-a[0])*t,)+tuple(.5*(2*a[c]+(b[c]-p[c])*t+(2*p[c]-5*a[c]+4*b[c]-q[c])*t*t+(3*a[c]-p[c]-3*b[c]+q[c])*t**3) for c in(1,2,3)))
    return out+[rows[-1]]
def spot(row,t,o=0.):
    """Point on a rounded box outline. t from the front, clockwise from above."""
    y,a,f,b=row[:4]; s,c=m.sin(t),m.cos(t); e=.82
    d=f if c>0 else b
    return (m.copysign(abs(s)**e,s)*(a+o),y,m.copysign(abs(c)**e,c)*(d+o))
def tube_of(rows,ts,out,tone,flip=False):
    n=len(ts); vs=[spot(r,t,out(r,t)) for r in rows for t in ts]
    f=[(j*n+i,(j+1)*n+i,(j+1)*n+i+1,j*n+i+1) for j in range(len(rows)-1) for i in range(n-1)]
    add(vs,[q[::-1] for q in f] if flip else f,tone)
def shell(rows,ts,out,tone,thick=.005):
    """Cloth with an outside, a lining and closed hems."""
    tube_of(rows,ts,out,tone); tube_of(rows,ts,lambda r,t:out(r,t)-thick,tone,True)
    for r,up in((rows[0],1),(rows[-1],0)):
        n=len(ts); vs=[spot(r,t,out(r,t)-d) for d in(0,thick) for t in ts]
        f=[(i,i+1,n+i+1,n+i) for i in range(n-1)]; add(vs,f if up else [q[::-1] for q in f],tone)
    for t,left in((ts[0],1),(ts[-1],0)):
        n=len(rows); vs=[spot(r,t,out(r,t)-d) for d in(0,thick) for r in rows]
        f=[(i,i+1,n+i+1,n+i) for i in range(n-1)]; add(vs,[q[::-1] for q in f] if left else f,tone)
def gurt(k,y,w,tone=BELT,o=.008):
    row=min(fine(HIPS[k],.004),key=lambda r:abs(r[0]-y)); ts=[m.tau*i/56 for i in range(57)]
    band=[(y+w/2,)+row[1:],(y+w/2-.004,)+row[1:],(y-w/2+.004,)+row[1:],(y-w/2,)+row[1:]]
    puff=dict(zip([b[0] for b in band],(o-.004,o,o,o-.004)))
    tube_of(band,ts,lambda r,t:puff[r[0]],tone)
    # The upper lip reaches the body, so nobody looks down into the coat.
    for b,d in((band[0],1),(band[-1],0)):
        n=len(ts); vs=[spot((b[0]+h,)+b[1:],t,q) for q,h in((o-.004,0),(-.034 if d else -.006,.006 if d else 0)) for t in ts]; f=[(i,i+1,n+i+1,n+i) for i in range(n-1)]; add(vs,f if d else [q[::-1] for q in f],tone)
    return row
def mantel(k):
    rows=fine(HIPS[k]); top,end=rows[0][0],rows[-1][0]
    fold=lambda r,t:.0035*m.cos(9*t+.6)*(top-r[0])/(top-end)+.0025*m.cos(23*t)*((top-r[0])/(top-end))**2
    # Two fronts that overlap, a vent at the back is pressed in.
    vent=lambda r,t:-.006*m.exp(-((abs(t)-PI)/.035)**2)*max(0,(top-.25-r[0])/.3)
    ts=[-.06+(m.tau+.02)*i/88 for i in range(89)]
    shell(rows,ts,lambda r,t:.002+fold(r,t)+vent(r,t)+(.007 if t>m.tau-.35 else 0)*min(1,(t-m.tau+.35)/.08 if t>m.tau-.35 else 0),COAT)
    # Edge seam of the front that lies on top.
    tube([spot(r,ts[-1]-.02,.0105+fold(r,ts[-1])) for r in rows],.0022,COAT,6)
    row=gurt(k,top-.012,.042)
    # Buckle and the loose end of the belt.
    z=spot(row,0)[2]+.01
    for x,y,w,h in((-.024,0,.007,.05),(.024,0,.007,.05),(0,.0235,.055,.006),(0,-.0235,.055,.006),(.002,0,.005,.045)): box(x,top-.012+y,z+.004,w,h,.006,GOLDEN,.0025)
    tube([(.03,top-.012,z+.003),(.056,top-.02,z+.004),(.066,top-.07,z+.001),(.07,top-.125,z-.002)],.0095,BELT,8,end=.007)
    for s in(-1,1):
        # Slanted pocket flaps on the hips and two buttons below the belt.
        y=top-.135; r=min(rows,key=lambda q:abs(q[0]-y))
        a=[spot(r,s*t,.0035+fold(r,s*t)) for t in(.66,.78,.9,1.02)]
        vs=[(p[0]+dx,p[1]+dy-.03*i/3,p[2]+dz) for dy,dx,dz in((.02,0,.0),(.02,s*.004,.007),(-.026,s*.005,.008),(-.026,0,.0)) for i,p in enumerate(a)]
        f=[(4*j+i,4*(j+1)+i,4*(j+1)+i+1,4*j+i+1) for j in range(3) for i in range(3)]; f+=[(12,8,4,0),(3,7,11,15)]
        add(vs,f if s>0 else [q[::-1] for q in f],COAT)
    for dy in(.085,.17):
        r=min(rows,key=lambda q:abs(q[0]-(top-dy)))
        for x in(-.044,.03): p=spot(r,x/r[1],.011); ball(x,r[0],p[2],.011,.011,.0045,BELT,14,6)
def rock(k):
    """Pleated skirt to below the knee, the jumper is tucked into its band."""
    rows=fine(HIPS[k][:-2]+[(.58,.216,.160,.142),(.46,.229,.169,.147),(.35,.240,.177,.153)]); top,end=rows[0][0],rows[-1][0]
    n=18; ts=[m.tau*i/(n*6) for i in range(n*6+1)]
    def pleat(r,t):
        # Knife pleats: a long flat face and a short return.
        u=(t*n/m.tau)%1; q=u/.72 if u<.72 else (1-u)/.28
        return .002+(.002+.015*(top-r[0])/(top-end))*q
    shell(rows,ts,pleat,SKIRT,.004)
    gurt(k,top-.014,.036,SKIRT,.006)
def kleid(k):
    """Knitted dress: the jumper simply goes on to the knee, with a thin belt."""
    rows=fine(HIPS[k][:-2]+[(.60,.211,.158,.134),(.49,.222,.166,.142),(.41,.228,.170,.147)]); top,end=rows[0][0],rows[-1][0]
    ts=[m.tau*i/84 for i in range(85)]
    fall=lambda r,t:.001+.008*m.cos(8*t+.4)*((top-r[0])/(top-end))**1.5+.003*m.cos(19*t)*((top-r[0])/(top-end))**2
    shell(rows,ts,fall,COAT)
    row=gurt(k,top-.008,.024); z=spot(row,0)[2]+.009
    for a in range(10):
        t,u=m.tau*a/10,m.tau*(a+1)/10; tube([(.016*m.sin(t),top-.008+.016*m.cos(t),z+.003),(.016*m.sin(u),top-.008+.016*m.cos(u),z+.003)],.003,GOLDEN,6)
jobs={"Mantel0":lambda:mantel(0),"Mantel1":lambda:mantel(1),"Rock1":lambda:rock(1),"Kleid1":lambda:kleid(1)}
if __name__=="__main__":
    for n in sys.argv[1:] or list(jobs): jobs[n](); save(n)
