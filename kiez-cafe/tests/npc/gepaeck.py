"""Backpacks, shoulder bags and headphones for guests and passers-by, in metres.
The straps follow the measured torso. From projekt:
OUT=/tmp/teile godot --headless -s ../tests/npc/rumpf.gd
KIEZ_OUT=/tmp/teile python ../tests/npc/gepaeck.py [Name ...], import like ausruestung.py.
White parts are dyed per person in person.gd, 0 tall, 1 small figure."""
import sys, os, json
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","laden"))
from einbau import *
from mathutils.bvhtree import BVHTree
W="ffffff/cloth"; W2="d6d6d6/cloth"; D="3a3634/cloth"; LE="8a5a36/cloth"; ME="d9c08a/metal"
def torso(k):
    d=json.load(open(os.path.join(out,"rumpf%d.json"%k))); i=d["i"]
    return BVHTree.FromPolygons(d["v"],[i[q:q+3] for q in range(0,len(i),3) if all(d["a"][j]<.05 for j in i[q:q+3])])
def hit(tree,a,c):
    """Outermost point of the torso on the way from a to c."""
    a,c=Vector(a),Vector(c); p=tree.ray_cast(a,(c-a).normalized(),(c-a).length)
    return p[0]
def hull(pts,u,w,o):
    """Taut loop: convex outline in the plane u, w around o."""
    q=sorted({(round((p-o).dot(u),5),round((p-o).dot(w),5)) for p in pts})
    def half(q):
        h=[]
        for p in q:
            while len(h)>1 and (h[-1][0]-h[-2][0])*(p[1]-h[-2][1])-(h[-1][1]-h[-2][1])*(p[0]-h[-2][0])<=0: h.pop()
            h.append(p)
        return h[:-1]
    h=half(q)+half(q[::-1]); fine=[]
    for a,c in zip(h,h[1:]+h[:1]):
        n=max(1,int(m.dist(a,c)/.02)); fine+=[(a[0]+(c[0]-a[0])*i/n,a[1]+(c[1]-a[1])*i/n) for i in range(n)]
    return [o+u*a+w*c for a,c in fine]
def band(path,across,width,thick,c,outward,closed=False,stitch=None):
    """Flat strap along path. across(i) and outward(i) give its width and its outside."""
    vs=[];fs=[];n=len(path)
    for i,p in enumerate(path):
        a=across(i).normalized(); o=outward(i).normalized(); p=Vector(p)
        vs+=[tuple(p+a*width/2+o*.002),tuple(p+a*width/2*.9+o*(thick+.002)),tuple(p-a*width/2*.9+o*(thick+.002)),tuple(p-a*width/2+o*.002)]
    for i in range(n if closed else n-1):
        j=(i+1)%n
        for h in range(4): fs.append((i*4+h,i*4+(h+1)%4,j*4+(h+1)%4,j*4+h))
    if not closed: fs+=[(3,2,1,0),tuple((n-1)*4+h for h in range(4))]
    add(vs,fs,c)
def pillow(x,y,z,w,h,d,c,e=.42,n=22):
    """Soft cushion, a rounded box made of superellipse rings."""
    f=lambda v,p:m.copysign(abs(v)**p,v); rows=n//2; vs=[];fs=[]
    for j in range(rows+1):
        v=-PI/2+PI*j/rows; r,t=f(m.cos(v),e),f(m.sin(v),e)
        for i in range(n): a=m.tau*i/n; vs.append((x+w/2*r*f(m.sin(a),e),y+h/2*t,z+d/2*r*f(m.cos(a),e)))
    for j in range(rows):
        for i in range(n):
            q=(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i); fs.append(q[1:] if j==0 else (q[:3] if j==rows-1 else q))
    add(vs,fs,c)
def rucksack(k):
    t=torso(k); s=[1.,.9][k]; y=[1.215,1.075][k]; sh=[1.46,1.33][k]
    back=min((hit(t,(x,y+q,-.5),(x,y+q,0)) or Vector((0,0,0))).z for x in(-.08,0,.08) for q in(-.1,0,.1)); z=back-.082*s
    pillow(0,y,z,.29*s,.42*s,.16*s,W); pillow(0,y-.07*s,z-.075*s,.22*s,.2*s,.07*s,W2); pillow(0,y+.145*s,z-.018*s,.275*s,.14*s,.165*s,W2)
    # Two leather straps with buckles, a zip, a loop and a bottle.
    for e in(-1,1):
        box(e*.06*s,y+.055*s,z-.1*s,.026,.16*s,.006,LE,.002,pitch=.12); box(e*.06*s,y-.02*s,z-.113*s,.034,.026,.006,ME,.002)
    tube([(-.09*s,y+.02*s,z-.106*s),(0,y+.026*s,z-.112*s),(.09*s,y+.02*s,z-.106*s)],.003,D,5)
    tube([(-.035,y+.2*s,z+.05*s),(-.025,y+.25*s,z+.05*s),(.025,y+.25*s,z+.05*s),(.035,y+.2*s,z+.05*s)],.008,LE,7)
    lathe(.158*s,y-.17*s,z,[(0,0),(.03,0),(.032,.01),(.032,.13),(.02,.155),(.02,.165),(0,.165)],"7fa8a4/enamel",14); lathe(.158*s,y-.005*s,z,[(0,0),(.022,0),(.022,.025),(0,.027)],D,12); pillow(.15*s,y-.14*s,z,.08*s,.1*s,.09*s,W2)
    for e in(-1,1):
        x=e*[.118,.098][k]; path=[]; nor=[]
        # Over the shoulder in an upright plane, then around the side to the pack.
        o=Vector((x,sh-.14,-.01))
        for i in range(19):
            a=m.radians(-62+i*9.6); d=Vector((0,m.cos(a),m.sin(a))); p=hit(t,o+d*.5,o)
            if p: path.append(p); nor.append(d)
        last=path[-1]; r0=m.atan2(last.x*e,last.z); low=[.99,.89][k]
        for i in range(1,10):
            q=i/9; a=r0+(2.3-r0)*q; yy=last.y+(low-last.y)*min(1,q*1.25)
            d=Vector((e*m.sin(a),0,m.cos(a))); p=hit(t,Vector((0,yy,0))+d*.5,Vector((0,yy,0)))
            if p: path.append(p); nor.append(d)
        # A little slack keeps both edges above the knit.
        for _ in range(3): path=[path[0]]+[(path[i-1]+path[i]*2+path[i+1])/4 for i in range(1,len(path)-1)]+[path[-1]]
        path=[p+n*[.007,.012][k] for p,n in zip(path,nor)]
        def across(i):
            f=Vector(path[min(len(path)-1,i+1)])-Vector(path[max(0,i-1)]); return f.cross(nor[i])
        band(path,across,.046*s,.01,W2,lambda i:nor[i]); q=path[len(path)//2-1]; box(q.x,q.y,q.z+.016,.052,.024,.007,D,.002,pitch=-.15)
def tasche(k):
    """Messenger bag behind the left hip, its strap runs over the right shoulder."""
    t=torso(k); sh=[1.45,1.315][k]; hip=[.93,.865][k]
    A=Vector((-.085,sh,0)); B=Vector((.19,hip,-.02)); o=(A+B)/2; u=(A-B).normalized(); w=Vector((0,0,1)); nn=u.cross(w)
    pts=[hit(t,o+d*.7,o) for d in(u*m.cos(a*m.tau/90)+w*m.sin(a*m.tau/90) for a in range(90))]
    path=hull([p for p in pts if p],u,w,o); c=sum(path,Vector())/len(path)
    band(path,lambda i:nn,.036,.006,LE,lambda i:Vector(path[i])-c,closed=True)
    f=min(path,key=lambda p:abs(p.y-(sh-.17))+(0 if p.z>0 else 9)); box(f.x,f.y,f.z+.012,.05,.03,.008,ME,.002,roll=.9)
    side=(hit(t,(.5,hip,-.07),(0,hip,-.07)) or Vector((.18,0,0))).x
    with at(side+.052,hip-.075,-.085,PI/2+.32):
        pillow(0,0,0,.31,.23,.085,W,.3); pillow(0,.03,.018,.318,.18,.078,W2,.3)
        for e in(-1,1): box(e*.085,-.025,.06,.026,.1,.006,LE,.002); box(e*.085,-.062,.064,.034,.024,.006,ME,.002)
        tube([(-.155,-.05,.045),(-.1,-.062,.058),(.1,-.062,.058),(.155,-.05,.045)],.003,D,5)
def kopfhoerer(k):
    y=[1.624,1.482][k]; z=[.008,-.002][k]; top=[1.776,1.652][k]; r=[.092,.0905][k]
    pts=[(r*m.cos(a),y+.02+(top-y-.02)*m.sin(a)**.8,z-.008) for a in(PI*i/24 for i in range(25))]
    for q,c,w in((0,D,.0075),(.006,W,.005)): tube([(p[0]*(1+q*2),p[1]+q,p[2]) for p in pts],w,c,8)
    for e in(-1,1):
        with at(e*(r-.012),y,z,0,0,-e*PI/2): lathe(0,0,0,[(0,0),(.03,0),(.037,.006),(.037,.016),(.03,.021),(0,.021)],D,22); lathe(0,.018,0,[(.033,0),(.034,.012),(.028,.018),(0,.019)],W,22); lathe(0,.0365,0,[(.016,0),(.016,.0015),(0,.002)],ME,18)
jobs={n+str(k):(lambda f=f,k=k:f(k)) for n,f in(("Rucksack",rucksack),("Tasche",tasche),("Kopfhoerer",kopfhoerer)) for k in(0,1)}
if __name__=="__main__":
    for n in sys.argv[1:] or list(jobs): R.seed(sum(map(ord,n))); jobs[n](); save(n)
