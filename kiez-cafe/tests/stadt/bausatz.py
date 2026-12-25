"""Direct mesh kit for Blender 4.3 in metres: x right, y up, z towards the viewer.
Tones are "rrggbb/material", "T/material" takes the instance tint, "S/material"
a darker shade of it. Material names as in stadt/bausatz.gdshader."""
import bpy as b, math as m, os, random
from mathutils import Vector, Matrix
b.ops.wm.read_factory_settings(use_empty=True)
out=os.environ.get("KIEZ_OUT","/tmp/barista"); os.makedirs(out,exist_ok=True)
FONT=os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","..","projekt","fonts","nunito.ttf")
verts=[];faces=[];tones=[];stack=[Matrix.Identity(4)]

class at:
    """with at(x,y,z,turn): local frame, turn around y."""
    def __init__(s,x=0,y=0,z=0,turn=0,pitch=0,roll=0,size=1): s.t=Matrix.Translation((x,y,z))@Matrix.Rotation(turn,4,'Y')@Matrix.Rotation(pitch,4,'X')@Matrix.Rotation(roll,4,'Z')@Matrix.Scale(size,4)
    def __enter__(s): stack.append(stack[-1]@s.t)
    def __exit__(s,*a): stack.pop()

def add(vs,fs,c):
    k=len(verts); t=stack[-1]
    verts.extend(t@Vector(p) for p in vs)
    for f in fs: faces.append(tuple(k+i for i in f)); tones.append(c)

def box(x,y,z,w,h,d,c,r=.008,turn=0,pitch=0,roll=0):
    """Centre and size, edges chamfered by r."""
    r=min(r,min(w,h,d)*.3)
    X,Y,Z=w/2,h/2,d/2
    with at(x,y,z,turn,pitch,roll):
        if r<=0:
            vs=[(sx*X,sy*Y,sz*Z) for sx in(-1,1) for sy in(-1,1) for sz in(-1,1)]
            add(vs,[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],c); return
        vs=[];ix={}
        for sx in(-1,1):
            for sy in(-1,1):
                for sz in(-1,1):
                    for a in range(3):
                        ix[sx,sy,sz,a]=len(vs)
                        vs.append((sx*(X-(r if a!=0 else 0)),sy*(Y-(r if a!=1 else 0)),sz*(Z-(r if a!=2 else 0))))
        fs=[]
        for a in range(3):
            u,w2=[(1,2),(2,0),(0,1)][a]
            for s in(-1,1):
                q=[]
                for su,sw in((-1,-1),(1,-1),(1,1),(-1,1)):
                    k=[0,0,0]; k[a]=s; k[u]=su; k[w2]=sw; q.append(ix[(*k,a)])
                fs.append(q if s>0 else q[::-1])
            for su in(-1,1):
                for sw in(-1,1):
                    q=[]
                    for s,which in((-1,u),(1,u),(1,w2),(-1,w2)):
                        k=[0,0,0]; k[a]=s; k[u]=su; k[w2]=sw; q.append(ix[(*k,which)])
                    fs.append(q[::-1] if su*sw>0 else q)
        for sx in(-1,1):
            for sy in(-1,1):
                for sz in(-1,1):
                    q=[ix[sx,sy,sz,a] for a in range(3)]; fs.append(q if sx*sy*sz>0 else q[::-1])
        add(vs,fs,c)

def lathe(x,y,z,prof,c,n=16):
    """Profile (radius,height) from bottom to top around the y axis."""
    vs=[];fs=[];rows=[]
    for r,h in prof:
        if r<1e-6: rows.append([len(vs)]); vs.append((x,y+h,z)); continue
        rows.append(list(range(len(vs),len(vs)+n)))
        vs+=[(x+r*m.sin(m.tau*i/n),y+h,z+r*m.cos(m.tau*i/n)) for i in range(n)]
    for a,d in zip(rows,rows[1:]):
        for i in range(n):
            j=(i+1)%n
            if len(a)==1 and len(d)==1: continue
            if len(a)==1: fs.append((a[0],d[j],d[i]))
            elif len(d)==1: fs.append((a[i],a[j],d[0]))
            else: fs.append((a[i],a[j],d[j],d[i]))
    add(vs,fs,c)

def tube(points,r,c,n=8,end=None,caps=True):
    """Round bar along a polyline, end = radius at the last point."""
    ps=[Vector(p) for p in points]; vs=[];fs=[]; ref=None
    for j,p in enumerate(ps):
        d=(ps[min(j+1,len(ps)-1)]-ps[max(j-1,0)]).normalized()
        if ref is None: ref=Vector((0,0,1)) if abs(d.z)<.9 else Vector((1,0,0))
        u=(ref-d*ref.dot(d)).normalized(); w=d.cross(u); ref=u
        q=r if end is None else r+(end-r)*j/(len(ps)-1)
        vs+=[tuple(p+u*q*m.cos(m.tau*i/n)+w*q*m.sin(m.tau*i/n)) for i in range(n)]
        if j:
            for i in range(n): k=(i+1)%n; fs.append(((j-1)*n+i,(j-1)*n+k,j*n+k,j*n+i))
    if caps: fs+=[tuple(range(n))[::-1],tuple(len(vs)-n+i for i in range(n))]
    add(vs,fs,c)

def prism(outline,z0,z1,c):
    """Counter-clockwise outline in x,y pushed from z0 to z1."""
    n=len(outline); vs=[(x,y,z0) for x,y in outline]+[(x,y,z1) for x,y in outline]
    add(vs,[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],c)

def ball(x,y,z,rx,ry,rz,c,n=12,rows=7):
    with at(x,y,z):
        k=len(verts); lathe(0,0,0,[(m.sin(m.pi*i/rows),-m.cos(m.pi*i/rows)) for i in range(rows+1)],c,n)
        t=stack[-1]; back=t.inverted()
        for i in range(k,len(verts)): q=back@verts[i]; verts[i]=t@Vector((q.x*rx,q.y*ry,q.z*rz))

def text(word,x,y,z,size,c,deep=.012,align='CENTER',spacing=1.):
    cu=b.data.curves.new("Schrift","FONT"); cu.body=word; cu.size=size; cu.extrude=deep/2; cu.resolution_u=2
    cu.align_x=align; cu.align_y='CENTER'; cu.space_character=spacing
    if os.path.exists(FONT): cu.font=b.data.fonts.load(FONT,check_existing=True)
    o=b.data.objects.new("Schrift",cu); b.context.collection.objects.link(o)
    mesh=o.evaluated_get(b.context.evaluated_depsgraph_get()).to_mesh()
    add([(x+q.co.x,y+q.co.y,z+q.co.z) for q in mesh.vertices],[tuple(f.vertices) for f in mesh.polygons],c)
    b.data.objects.remove(o)

mats={}
def save(name,angle=34):
    global verts,faces,tones
    mesh=b.data.meshes.new(name); mesh.from_pydata([(p.x,-p.z,p.y) for p in verts],[],faces)
    slots={}
    for f,c in zip(mesh.polygons,tones):
        if c not in slots:
            if c not in mats: mats[c]=b.data.materials.new(c)
            slots[c]=len(slots); mesh.materials.append(mats[c])
        f.material_index=slots[c]
    o=b.data.objects.new(name,mesh); b.context.collection.objects.link(o)
    b.context.view_layer.objects.active=o; o.select_set(True)
    b.ops.object.shade_smooth_by_angle(angle=m.radians(angle))
    b.ops.object.convert(target='MESH')
    b.ops.export_scene.gltf(filepath=out+'/'+name+'.glb',export_format='GLB',export_yup=True,use_selection=True,export_texcoords=False)
    print("MODELL",name,sum(len(f)-2 for f in faces))
    b.ops.object.delete(); verts=[];faces=[];tones=[]
