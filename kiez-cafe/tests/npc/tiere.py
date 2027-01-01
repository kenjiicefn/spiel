"""The animals of the quarter for npc/tiere.gd, in metres, looking towards +z: three dogs, a pigeon and
the cat Espresso. Blobs are melted into one skin by a voxel remesh, then thinned out.
Every moving part is its own model with the origin in its joint.
Run from kiez-cafe: KIEZ_OUT=/tmp/tiere python tests/npc/tiere.py [Name ...]
then from projekt: KIEZ_OUT=/tmp/tiere KIEZ_DEST=res://npc/tiere/ godot --headless -s ../tests/laden/einbau_import.gd -- Name ..."""
import sys, os
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,os.path.join(HERE,"..","stadt"))
from bausatz import *
import bausatz, bmesh
from mathutils import noise
PI=m.pi; R=random.Random(1)
def hexmix(a,c,t):
    A=[int(a[i:i+2],16) for i in(0,2,4)]; C=[int(c[i:i+2],16) for i in(0,2,4)]; return "".join("%02x"%round(p+(q-p)*t) for p,q in zip(A,C))
def skin(blobs,tone,voxel=.007,tris=900,smooth=5,cut=None):
    """blobs: (x,y,z,rx,ry,rz[,pitch]) or ((x,y,z,r),(x,y,z,r),...) as a chain of rounds."""
    bm=bmesh.new()
    def ball_(x,y,z,rx,ry,rz,p=0):
        bmesh.ops.create_uvsphere(bm,u_segments=18,v_segments=12,radius=1,matrix=Matrix.Translation((x,y,z))@Matrix.Rotation(p,4,'X')@Matrix.Diagonal((rx,ry,rz,1)))
    for q in blobs:
        if isinstance(q[0],tuple):
            for a,c in zip(q,q[1:]):
                n=max(1,int(m.dist(a[:3],c[:3])/max(.004,min(a[3],c[3])*.35)))
                for i in range(n+1): w=[a[k]+(c[k]-a[k])*i/n for k in range(4)]; ball_(*w[:3],w[3],w[3],w[3])
        else: ball_(*q)
    mesh=b.data.meshes.new("s"); bm.to_mesh(mesh); bm.free(); o=b.data.objects.new("s",mesh); b.context.collection.objects.link(o)
    r=o.modifiers.new("r","REMESH"); r.mode='VOXEL'; r.voxel_size=voxel
    s=o.modifiers.new("g","SMOOTH"); s.factor=.5; s.iterations=smooth
    d=o.modifiers.new("d","DECIMATE"); dg=b.context.evaluated_depsgraph_get(); d.ratio=1; dg.update()
    full=sum(len(p.vertices)-2 for p in o.evaluated_get(dg).to_mesh().polygons); d.ratio=min(1,tris/full); dg.update()
    e=o.evaluated_get(b.context.evaluated_depsgraph_get()).to_mesh()
    vs=[tuple(v.co) for v in e.vertices]; groups={}
    for p in e.polygons: groups.setdefault(tone(p.center,p.normal),[]).append(tuple(p.vertices))
    k=len(bausatz.verts); t=bausatz.stack[-1]; bausatz.verts.extend(t@Vector(v) for v in vs)
    for c,fs in groups.items():
        for f in fs: bausatz.faces.append(tuple(k+i for i in f)); bausatz.tones.append(c)
    b.data.objects.remove(o)
def fur(base,dark,light=None,low=None,scale=22,stripes=0):
    """Soft patches, the belly lighter below the height low."""
    def f(c,n):
        v=noise.noise(Vector(c)*scale)
        t=max(0,min(1,.5+v*.9+(.35*m.sin(c.z*stripes) if stripes else 0)))
        q=hexmix(base,dark,round(t*5)/5*.6)
        if light and low is not None:
            w=max(0,min(1,(low-c.y)/.05+.5-.0*n.y)); q=hexmix(q,light,round(w*4)/4)
        return q+"/cloth"
    return f
def nose(x,y,z,r): ball(x,y,z,r,r*.8,r*.8,"1c1716/enamel",10,7)
def eyes(x,y,z,r,c="2a1a12"):
    for s in(-1,1): ball(s*x,y,z,r,r,r,c+"/enamel",10,7); ball(s*x*1.0+.25*r,y+r*.45,z+r*.72,r*.3,r*.3,r*.3,"ffffff/enamel",6,4)
# breed: coat, patches, light, shoulder height, half width, length, leg radius, ear, muzzle
DOGS=[dict(c=("cf9a58","b57a3a","f0dcb4"),h=.47,w=.108,l=.58,leg=.034,ear="hang",muz=.105,head=.078,tail=.30,collar="2f6b57"),
      dict(c=("5e3a24","3a2216","b8763e"),h=.21,w=.075,l=.56,leg=.022,ear="hang",muz=.10,head=.060,tail=.22,collar="c8553d"),
      dict(c=("efe8da","c9bba2","fffaf0"),h=.30,w=.082,l=.36,leg=.022,ear="up",muz=.062,head=.068,tail=.13,collar="2f4a63")]
def dog_coat(k):
    d=DOGS[k]; f=fur(*d["c"],low=d["h"]*.72 if k<2 else -1)
    if k!=2: return f
    def g(c,n):
        p=noise.noise(Vector(c)*5.5+Vector((3.1,.4,1.7)))
        return f(c,n) if p<.12 else hexmix("6b4a32","4a3020",round(max(0,min(1,.5+noise.noise(Vector(c)*24)))*4)/4)+"/cloth"
    return g
def limbs(k):
    """Heads, legs and tails: golden fur a little lighter, tan feet and muzzle on the dachshund."""
    c=DOGS[k]["c"]
    if k==2: return fur("efe8da","d9cbb2")
    f=fur(*c)
    return f if k==0 else (lambda q,n: fur("b8763e","9a5c2c")(q,n) if q.y<-.085 or q.z>.075 else f(q,n))
def rumpf(k):
    d=DOGS[k]; h=d["h"]; w=d["w"]; L=d["l"]
    def f():
        y=h*.0+h-w*.25; z=L/2
        skin([(0,y,z*.52,w*.98,w*1.18,w*1.35),(0,y-.0,0,w*.88,w*.98,z*.62),(0,y+w*.05,-z*.62,w*.92,w*1.02,w*1.15),((0,y+w*.25,z*.66,w*.72),(0,y+w*1.25,z*.98,w*.55))]
             +[(s*w*.55,y-w*.45,q*z,w*.42,w*.75,w*.62) for s in(-1,1) for q in(.56,-.66)],dog_coat(k),.009,1100)
        c=d["collar"]; Y=y+w*.92; Z=z*.90
        with at(0,Y,Z,0,.62): tube([(w*.62*m.cos(m.tau*i/20),0,w*.64*m.sin(m.tau*i/20)) for i in range(21)],w*.105,c+"/cloth",8); ball(0,-w*.12,w*.68,w*.13,w*.15,w*.05,"d9b04a/metal",10,7)
    return f
def kopf(k):
    d=DOGS[k]; r=d["head"]; q=d["muz"]
    def f():
        coat=limbs(k)
        skin([(0,r*.55,r*.35,r*.95,r*.92,r*1.02),(0,r*.0,-r*.25,r*.7,r*.8,r*.75),((0,r*.3,r*.9,r*.56),(0,r*.18,r*.9+q*.75,r*.40)),(0,r*.0,r*.9+q*.45,r*.36,r*.24,q*.5)],coat,.006,900)
        nose(0,r*.36,r*.9+q*.75+r*.36,r*.17); eyes(r*.43,r*.78,r*1.12,r*.125)
        tube([(-r*.25,r*.02,r*.9+q*.85),(0,-.0,r*.9+q*.75+r*.33),(r*.25,r*.02,r*.9+q*.85)],r*.03,"3a2216/plain",5)
        dark=fur(d["c"][1],hexmix(d["c"][1],"1c1008",.35)) if k<2 else fur("6b4a32","4a3020")
        for s in(-1,1):
            if d["ear"]=="hang": skin([(s*r*.92,r*.85,r*.1,r*.2,r*.22,r*.34),(s*r*1.12,r*.3,r*.16,r*.13,r*.62,r*.42)],dark,.005,220)
            else: skin([((s*r*.55,r*1.25,r*.2,r*.3),(s*r*.78,r*1.95,r*.18,r*.09)),(s*r*.86,r*1.72,r*.34,r*.14,r*.2,r*.14)],dark,.005,220)
    return f
def bein(k,hind):
    d=DOGS[k]; r=d["leg"]; h=d["h"]-d["w"]*.35
    def f():
        if hind: c=((0,.0,0,r*1.55),(0,-h*.38,h*.10 if k!=1 else .01,r*1.15),(0,-h*.66,-h*.10 if k!=1 else -.01,r*.72),(0,-h+r*.9,-.0,r*.7))
        else: c=((0,0,0,r*1.35),(0,-h*.45,-.008,r*.95),(0,-h*.72,.0,r*.75),(0,-h+r*.9,.004,r*.72))
        z=c[-1][2]; skin([c,(0,-h+r*.62,z+r*.7,r*.95,r*.62,r*1.35)],limbs(k),.006 if k!=1 else .005,340)
        [ball(s*r*.42,-h+r*.5,z+r*1.95,r*.14,r*.14,r*.2,"2a2220/enamel",6,4) for s in(-1,0,1)]
    return f
def schwanz(k):
    d=DOGS[k]; L=d["tail"]; r=d["leg"]
    def f(): skin([tuple((0,L*(.02+.95*t**1.6),-L*(.95*m.sin(t*1.9)),r*(.8+(1.0 if k==0 else .1)*m.sin(PI*t)-.6*t)) for t in [i/7 for i in range(8)])],(lambda c,n: fur(*DOGS[k]["c"])(c,n)) if k<2 else fur("6b4a32","4a3020"),.006,260)
    return f
# ---- Espresso, black with a cream bib and socks
def cat(c,n):
    v=noise.noise(Vector(c)*26); return hexmix("2b2422","453934",round(max(0,min(1,.45+v))*4)/4)+"/cloth"
CREAM="efe3cc/cloth"
def katze():          # Sits upright, head pivot at (0,.235,.055)
    def f(c,n): return CREAM if (c.z>.045 and abs(c.x)<.034 and .09<c.y<.215 and n.z>.2) or (c.y<.028 and c.z>.06) else cat(c,n)
    skin([(0,.075,-.055,.078,.078,.088),(0,.13,-.005,.06,.085,.066,-.35),(0,.195,.032,.046,.055,.046)]+[q for s in(-1,1) for q in((s*.058,.055,-.02,.034,.055,.07),((s*.027,.14,.045,.023),(s*.027,.05,.062,.017),(s*.027,.016,.066,.0165)),(s*.027,.013,.083,.019,.0125,.025),(s*.06,.014,.045,.02,.0135,.036))],f,.0055,1500)
    with at(0,.222,.045,0,.28): tube([(.039*m.cos(m.tau*i/20),0,.040*m.sin(m.tau*i/20)) for i in range(21)],.0055,"c8352f/cloth",7); ball(0,-.012,.043,.009,.009,.008,"d9b04a/metal",10,7)
def katzkopf(shut=False):
    def f(c,n): return CREAM if c.z>.034 and c.y<.024 and abs(c.x)<.021 else cat(c,n)
    skin([(0,.04,.012,.05,.044,.046),(0,.027,.043,.027,.02,.02),(.0,.005,-.01,.035,.03,.035)]+[((s*.03,.07,.0,.019),(s*.038,.098,-.002,.0045)) for s in(-1,1)],f,.0042,1100)
    for s in(-1,1):
        prism_ear(s)
        if shut: tube([(s*.012,.043,.0535),(s*.02,.039,.0525),(s*.028,.044,.0475)],.0014,"120e0d/plain",5)
        else: ball(s*.0205,.045,.0485,.0085,.0085,.0055,"b6c24a/enamel",12,8); ball(s*.021,.045,.0532,.0026,.0068,.002,"0c0a0a/enamel",8,6); ball(s*.0225,.0485,.0545,.0016,.0016,.0012,"ffffff/enamel",5,4)
        for i in range(3): tube([(s*.011,.0265-i*.003,.061),(s*.05,.034-i*.008,.058)],.0006,"e8e2d6/plain",3)
    ball(0,.0325,.0635,.0042,.0032,.003,"b9736c/enamel",8,5); tube([(-.008,.022,.06),(-.003,.0205,.0625),(0,.0265,.0635),(.003,.0205,.0625),(.008,.022,.06)],.0009,"3a2a26/plain",4)
def prism_ear(s): add([(s*.02,.072,.0125),(s*.046,.07,.0085),(s*.0385,.0935,.0035)],[(0,1,2) if s>0 else (0,2,1)],"a8746c/plain")
def katzschwanz():    # Lies on the floor and curls forward, the tip moves
    skin([((0,.016,0,.0165),(.05,.015,-.02,.0165),(.11,.015,.0,.016),(.135,.015,.05,.015),(.12,.015,.1,.0125),(.1,.018,.118,.008))],lambda c,n: CREAM if c.z>.098 else cat(c,n),.005,320)
def schlaeft():       # Curled up, head on the paws
    ring=tuple((.088*m.sin(a),.05+.012*m.cos(a),.088*m.cos(a)*.86,.052-.012*abs(a)/3) for a in [-2.6+5.2*i/10 for i in range(11)])
    def f(c,n): return CREAM if (c.z>.1 and c.y<.034) else cat(c,n)
    skin([ring,(0,.045,-.02,.1,.045,.085),((-.07,.02,.07,.016),(-.01,.018,.13,.015),(.03,.016,.128,.015)),((.08,.03,-.06,.02),(.13,.022,.01,.018),(.115,.02,.085,.016),(.065,.022,.135,.011))],f,.006,1500)
    with at(-.045,.052,.085,-.35,.25,.12): katzkopf(True)
def korb():           # Round willow basket with a cushion
    R.seed(3)
    for i in range(6): rr=.185+.012*i; tube([((rr+.003*(k%2))*m.cos(m.tau*k/36),.02+i*.02,(rr+.003*(k%2))*.86*m.sin(m.tau*k/36)) for k in range(37)],.011,("b98a52","a87842")[i%2]+"/wood",6)
    lathe_e(0,.012,0,.19,.86,"8b6238/wood"); ball(0,.05,0,.18,.04,.155,"c8553d/cloth",28,10); ball(0,.066,0,.12,.03,.1,"d97a5c/cloth",24,8)
def lathe_e(x,y,z,r,q,c): n=28; add([(x+r*m.cos(m.tau*i/n),y,z+r*q*m.sin(m.tau*i/n)) for i in range(n)],[tuple(range(n))],c)
def napf():
    lathe(0,0,0,[(0,0),(.062,0),(.07,.008),(.064,.036),(.058,.038),(.05,.016),(0,.014)],"f2ead8/enamel",28); lathe(0,.018,0,[(.0665,0),(.0655,.006)],"2f6b57/enamel",28)
def futter(): R.seed(5); ball(0,.022,0,.047,.012,.047,"7a4a2c/plain",18,8); [ball(R.uniform(-.034,.034),.031,R.uniform(-.034,.034),.008,.005,.008,R.choice(["8f5a36","6b3f26","a56c44"])+"/plain",6,4) for _ in range(22)]
# ---- Pigeon
def plum(c,n):
    if c.y>.088 and c.z>.02: return ("4f7a6a" if n.x*1.3+n.z*.4>.35 else ("6b5a7d" if n.x<-.1 else "5a6b78"))+"/enamel"
    for q in(-.018,-.04):
        if abs(c.z-q)<.0065 and abs(c.x)>.02 and c.y<.105: return "2f343a/plain"
    return ("4a525b" if c.z<-.088 else hexmix("9aa4ad","7f8a95",round(max(0,min(1,.5+noise.noise(Vector(c)*40)))*3)/3))+"/plain"
def taube():
    skin([(0,.082,0,.04,.04,.066,.25),(0,.098,.036,.03,.036,.034),((0,.082,-.05,.027),(0,.066,-.122,.011)),((0,.11,.045,.02),(0,.135,.056,.016))],plum,.0045,700)
    for s in(-1,1): tube([(s*.014,.05,.004),(s*.015,.022,.0),(s*.015,.004,.004)],.0032,"c0605a/plain",6); [tube([(s*.015,.0035,.002),(s*.015+q,.0025,.022 if q or 1 else 0)],.0022,"c0605a/plain",5) for q in(-.009,0,.009)]
def taubkopf():
    skin([(0,.014,.006,.0165,.017,.019),(0,.0,.0,.0145,.016,.0145)],lambda c,n:"5d6b78/plain",.0035,220)
    tube([(0,.013,.022),(0,.0105,.032),(0,.007,.038)],.0032,"4a4446/enamel",6); ball(0,.0165,.0235,.0045,.003,.004,"f2efe8/plain",6,4)
    for s in(-1,1): ball(s*.0145,.0175,.0115,.0035,.0035,.0035,"e07a34/enamel",8,6); ball(s*.0168,.0175,.012,.0018,.002,.002,"140f0e/enamel",6,4)
def fluegel(s):
    def f():
        n=9; top=[]
        for i in range(n+1):
            t=i/n; x=.17*t; lead=.035+.022*m.sin(PI*t)-.05*t*t; chord=.085*(1-t*.45)*(1 if t<.95 else .55); top.append((x,lead,lead-chord))
        vs=[(s*x,.004*m.sin(PI*i/n)+dy,z) for dy in(.0022,-.0022) for i,(x,a,c) in enumerate(top) for z in(a,a-(a-c)*.45,a-(a-c)*.72,c)]
        k=(n+1)*4
        for o,flip in((0,False),(k,True)):
            for i in range(n):
                for j in range(3):
                    q=(o+i*4+j,o+i*4+j+1,o+(i+1)*4+j+1,o+(i+1)*4+j); q=q if (s>0)!=flip else q[::-1]
                    col="5a636d" if i>=n-2 else ("2f343a" if j==1 and 0<i<7 else ("8d98a2" if j<2 else "7a858f"))
                    add([vs[a] for a in q],[(0,1,2,3)],col+"/plain")
    return f
def leine():          # One metre along +z, the loop around the hand at the start
    tube([(0,-.13*m.sin(PI*i/12),i/12) for i in range(13)],.0055,"c8553d/cloth",6)
    tube([(.0,.035*m.sin(m.tau*i/14)-.0,-.028+.035*m.cos(m.tau*i/14)*.8) for i in range(15)],.0055,"c8553d/cloth",6)
things={"Leine":leine,"Taube":taube,"TaubeKopf":taubkopf,"TaubeL":fluegel(1),"TaubeR":fluegel(-1),"Katze":katze,"KatzeKopf":katzkopf,"KatzeSchwanz":katzschwanz,"KatzeSchlaeft":schlaeft,"Katzenkorb":korb,"Napf":napf,"Futter":futter}
for k in range(3): things.update({"Hund%dRumpf"%k:rumpf(k),"Hund%dKopf"%k:kopf(k),"Hund%dBeinV"%k:bein(k,False),"Hund%dBeinH"%k:bein(k,True),"Hund%dSchwanz"%k:schwanz(k)})
if __name__=="__main__":
    for n in sys.argv[1:] or list(things): R.seed(sum(map(ord,n))); things[n](); save(n,60)
