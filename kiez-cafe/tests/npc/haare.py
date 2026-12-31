"""Hair of the figures: the block shapes in Haare.blend become one combed volume
with soft locks, and a fine strand texture runs from the crown to the tips.
Blender 4.3, metres, Godot axes.
1. KIEZ_OUT=<folder> python haare.py
2. from projekt: KIEZ_OUT=<folder> godot --headless -s ../tests/npc/haare_import.gd"""
import bpy,json,os,math as m,random
from mathutils import noise,Vector
from mathutils.bvhtree import BVHTree
OUT=os.environ["KIEZ_OUT"]; HERE=os.path.dirname(os.path.abspath(__file__)); os.makedirs(OUT,exist_ok=True)
TILES=6; TRIS=4200

THICK,FIT=.011,.6; LIFT_F,LIFT_M=.014,.024
def ease(a,b,x):
    x=max(0,min(1,(x-a)/(b-a))); return x*x*(3-2*x)

def comb(p,crown,bun):
    """Angle around the crown and way down from it. A bun is wound around itself."""
    c=crown
    if bun and (p-bun).length<.062:
        d=p-bun; return m.atan2(d.y,d.x),(p-bun).z*4
    return m.atan2(p.x-c.x,p.z-c.z),(c.y-p.y)+.35*m.hypot(p.x-c.x,p.z-c.z)

def skull_of(name):
    head=bpy.data.objects[name].data
    return BVHTree.FromPolygons([v.co for v in head.vertices],[p.vertices for p in head.polygons])

def moustache(ob):
    """Takes the moustache out of a hair shape: points in front of and below the eyes."""
    lip={v.index for v in ob.data.vertices if v.co.z>.11 and v.co.y<1.625}
    faces=[tuple(p.vertices) for p in ob.data.polygons if all(i in lip for i in p.vertices)]
    if not faces: return None
    rows=[(v.co.copy(),v.normal.copy()) for v in ob.data.vertices]
    import bmesh
    bm=bmesh.new(); bm.from_mesh(ob.data); bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm,geom=[bm.verts[i] for i in lip],context="VERTS"); bm.to_mesh(ob.data); bm.free()
    return rows,faces

def brow(name,skull,side,x0,y0,z0,height):
    """One eyebrow as a tapered arc that lies on the forehead, around its own centre."""
    vs=[];ns=[];ix=[]; N,M=16,8
    for j in range(N+1):
        t=j/N; x=side*(.012+.039*t); y=y0-.0025+.0062*m.sin(m.pi*(.12+.72*t))-.0035*t*t
        h=height*(ease(-.1,.16,t)*(1-t)**.55+.1)
        for i in range(M):
            a=m.tau*i/M; q=y+h*m.cos(a)
            hit=skull.ray_cast(Vector((x,q,.3)),Vector((0,0,-1)))[0]
            vs.append(Vector((x-x0,q-y0,hit.z-z0+.0016*m.sin(a)+.0009)))
        for i in range(M):
            if j<N:
                a,b=j*M+i,j*M+(i+1)%M; ix+=[(a,b,b+M),(a,b+M,a+M)]
    for e in(0,N): ix+=[(e*M,e*M+i,e*M+i+1) if e else (e*M,e*M+i+1,e*M+i) for i in range(1,M-1)]
    me=bpy.data.meshes.new(name); me.from_pydata(vs,[],ix)
    import bmesh
    bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
    json.dump({"v":[round(t,5) for v in me.vertices for t in v.co],"n":[round(t,4) for v in me.vertices for t in v.normal],
        "uv":[0]*(2*len(vs)),"i":[f.vertices[k] for f in me.polygons for k in (0,2,1)]},open(f"{OUT}/{name}.json","w"))

def style(k):
    ob=bpy.data.objects[f"Haar{k}"]; bpy.context.view_layer.objects.active=ob
    for o in bpy.data.objects: o.select_set(o==ob)
    small=k in(1,3,5); lip=None if small else moustache(ob); top=max(v.co.y for v in ob.data.vertices)
    sweep=-1 if k in(1,4,10) else 1
    # Side parting, the strands run across the forehead from there.
    crown=Vector((sweep*(.03 if small else .052),top-(.004 if small else .012),.0 if small else .03)); back=min(v.co.z for v in ob.data.vertices)
    bun=Vector((0,sum((max if s else min)(v.co.y for v in ob.data.vertices if v.co.z<back+.02) for s in(0,1))/2,back+.055)) if back<-.12 else None
    def use(kind,**kw):
        q=ob.modifiers.new(kind,kind)
        for a,b in kw.items(): setattr(q,a,b)
        bpy.ops.object.modifier_apply(modifier=q.name)
    use("REMESH",mode="VOXEL",voxel_size=.0028); use("SMOOTH",factor=.5,iterations=9)
    # Closer to the head, with the fringe swept to one side. Bun and long locks stay.
    skull=skull_of("KopfF" if small else "KopfM")
    brow=1.52 if small else 1.665
    for v in ob.data.vertices:
        p=v.co
        if bun and (p-bun).length<.075: continue
        near,normal,_,d=skull.find_nearest(p)
        front=ease(-.06,.02,p.z)*ease(brow-.03,brow+.02,p.y)
        if front<=0: continue
        out=(p-near).dot(normal)
        if out>THICK:
            v.co-=normal*(out-THICK)*FIT*front
        # The fringe rises from the parting to the temple.
        fringe=ease(.055,.095,p.z)*ease(brow+.055,brow+.01,p.y)
        v.co.y+=fringe*(LIFT_F if small else LIFT_M)*ease(-.02,.06,sweep*p.x)
    use("SMOOTH",factor=.5,iterations=4)
    # Locks: broad waves around the crown that wander on their way down.
    ns=[v.normal.copy() for v in ob.data.vertices]
    for v,n in zip(ob.data.vertices,ns):
        a,w=comb(v.co,crown,bun)
        drift=.55*noise.noise(Vector((m.sin(a)*1.3,m.cos(a)*1.3,w*9+k)))
        q=(a+drift*.5)*8.5; wave=1-2*abs(m.sin(q)); wave+=.5*(1-2*abs(m.sin(q*2.1+1.3+2*drift)))
        fade=min(1,max(0,(v.co-crown).length-.018)/.05)
        v.co+=n*(.0011+.0016*wave*fade)
    use("SMOOTH",factor=.35,iterations=1)
    me=ob.data; me.calc_loop_triangles(); use("DECIMATE",ratio=min(1,TRIS/len(me.loop_triangles)))
    use("TRIANGULATE"); me=ob.data
    vs=[];ns=[];uv=[];ix=[];known={}
    for f in me.polygons:
        ang=[];q=[comb(me.vertices[i].co,crown,bun) for i in f.vertices]
        ref=q[0][0]
        for i,(a,w) in zip(f.vertices,q):
            while a-ref>m.pi: a-=m.tau
            while a-ref<-m.pi: a+=m.tau
            key=(i,round(a,3))
            if key not in known:
                known[key]=len(uv); v=me.vertices[i]
                vs+=[round(t,5) for t in v.co]; ns+=[round(t,4) for t in v.normal]; uv.append((round(a/m.tau*TILES,4),round(w*4.5,4)))
            ang.append(known[key])
        ix+=[ang[0],ang[2],ang[1]]
    if lip:
        first=len(uv)
        used=sorted({i for f in lip[1] for i in f}); at={i:first+j for j,i in enumerate(used)}
        for i in used:
            p,n=lip[0][i]; vs+=[round(t,5) for t in p]; ns+=[round(t,4) for t in n]; uv.append((round(p.x*60,4),round(p.y*8,4)))
        for f in lip[1]: ix+=[at[f[0]],at[f[2]],at[f[1]]]
    json.dump({"v":vs,"n":ns,"uv":[t for q in uv for t in q],"i":ix},open(f"{OUT}/Haar{k}.json","w"))
    print("Haar",k,len(ix)//3,"Dreiecke",[round(min(vs[j::3]),3) for j in range(3)],[round(max(vs[j::3]),3) for j in range(3)])

def strands(n=256):
    """Tileable strands, darker valleys between the bundles. Grey values, one per pixel."""
    q=random.Random(4); wave=[(q.randint(2,60),q.random()*m.tau,q.choice((1,2)),q.random()*m.tau) for _ in range(46)]
    rows=[]
    for y in range(n):
        for x in range(n):
            t=0
            for f,p,g,h in wave: t+=m.sin(m.tau*(f*x/n)+p+.9*m.sin(m.tau*g*y/n+h))/(1+f*.035)
            rows.append(t)
    lo,hi=min(rows),max(rows)
    json.dump([round(255*(.62+.38*(t-lo)/(hi-lo))) for t in rows],open(f"{OUT}/Straehnen.json","w"))

bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE,"Haare.blend"))
for k in(0,1,2,3,4,5,10,12): style(k)
for name,y,z,h in(("M",1.655,.125,.0045),("F",1.513,.105,.0034)):
    for i,side in enumerate((-1,1)): brow(f"Braue{name}{i}",skull_of("Kopf"+name),side,side*.031,y,z,h)
strands()
