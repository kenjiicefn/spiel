"""Blender 4.3: blender -b -t 4 -P ../tests/produkte/barista.py
Then run godot --headless --script ../tests/produkte/import.gd from projekt.
Design dimensions in mm, +Z faces the customer, Y up.
"""
import bpy as b, math as m, os, random
from mathutils import Vector
b.ops.wm.read_factory_settings(use_empty=True)
out=os.environ.get("KIEZ_OUT","/tmp/barista")
os.makedirs(out,exist_ok=True)
steel,gold,ink,green,wood,ivory,black="c6d1d1","d8aa62","242a2c","114b43","763721","fff6e3","111619"
glass="cbe6ed"
materials={}
def v(x,y,z):
    return Vector((x,-z,y))*.001

def finish(o,c,r=0):
    if c not in materials:
        mat=b.data.materials.new(c)
        mat.use_nodes=True
        shader=mat.node_tree.nodes.get('Principled BSDF')
        shader.inputs['Base Color'].default_value=tuple((a/255)**2.2 for a in bytes.fromhex(c))+(1,)
        shader.inputs['Metallic'].default_value=.79 if c in (gold,steel) else .08
        shader.inputs['Roughness'].default_value=.24 if c in (steel,glass,ivory) else .36
        if c==glass:
            shader.inputs['Alpha'].default_value=.18
            mat.surface_render_method='BLENDED'
        materials[c]=mat
    o.data.materials.append(materials[c])
    if r:
        mod=o.modifiers.new("Radius","BEVEL")
        mod.width=r*.001
        mod.segments=3
        o.modifiers.new("Normals","WEIGHTED_NORMAL")

def box(x,y,z,w,h,d,c,r=2,angle=0):
    b.ops.mesh.primitive_cube_add(size=1,location=v(x,y,z))
    o=b.context.object
    o.dimensions=v(w,h,-d)
    b.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.rotation_euler.x=angle
    finish(o,c,min(r,min(w,h,d)*.45))

def rod(a,d,r,c,n=24):
    p,q=v(*a),v(*d)
    b.ops.mesh.primitive_cylinder_add(vertices=n,radius=r*.001,depth=(q-p).length,location=(p+q)/2)
    o=b.context.object
    o.rotation_euler=(q-p).to_track_quat('Z','Y').to_euler()
    finish(o,c,min(.7,r*.12))

def lathe(x,y,z,profile,c,n=48):
    verts=[]
    faces=[]
    for j,(r,h) in enumerate(profile):
        for i in range(n):
            a=m.tau*i/n
            verts.append(v(x+r*m.sin(a),y+h,z+r*m.cos(a)))
            if j:
                k=j*n+i
                l=j*n+(i+1)%n
                faces.append((k-n,l-n,l,k))
    mesh=b.data.meshes.new("Drehteil")
    mesh.from_pydata(verts,[],faces)
    o=b.data.objects.new("Profil",mesh)
    b.context.collection.objects.link(o)
    for f in mesh.polygons:
        f.use_smooth=True
    finish(o,c)

def tube(points,r,c):
    curve=b.data.curves.new("Bogen","CURVE")
    curve.dimensions='3D'
    curve.resolution_u=6
    curve.bevel_depth=r*.001
    curve.bevel_resolution=3
    spline=curve.splines.new('BEZIER')
    spline.bezier_points.add(len(points)-1)
    for pt,p in zip(spline.bezier_points,points):
        pt.co=v(*p)
        pt.handle_left_type=pt.handle_right_type='AUTO'
    o=b.data.objects.new("Rohr",curve)
    b.context.collection.objects.link(o)
    b.context.view_layer.objects.active=o
    finish(o,c)

def save(name):
    b.ops.object.select_all(action="SELECT")
    b.ops.object.convert(target="MESH")
    b.ops.object.join()
    o=b.context.object
    b.ops.object.origin_set(type="ORIGIN_CURSOR")
    b.ops.object.transform_apply(location=False,rotation=True,scale=True)
    o.name=name
    b.ops.object.mode_set(mode='EDIT')
    b.ops.mesh.select_all(action='SELECT')
    b.ops.mesh.remove_doubles(threshold=.000001)
    b.ops.mesh.normals_make_consistent(inside=False)
    b.ops.uv.cube_project(cube_size=1)
    b.ops.object.mode_set(mode='OBJECT')
    b.ops.export_scene.gltf(filepath=out+'/'+name+'.glb',export_format='GLB',export_yup=True)
    b.ops.object.delete()

# Porcelain, foot ring, rolled lip and tapered thumb rest.
lathe(0,0,0,[(0,3),(29,3),(31,0),(39,0),(41,3),(41,9),(52,17),(61,32),(66,53),(68,86),(69,145),(68,148),(66,149),(64,148),(63,145),(63,70),(58,38),(46,24),(0,19)],ivory)
for h,t,c in [(124,5,green),(133,1.5,gold),(7,2,gold)]:
    r=41.4 if h<10 else 69.2
    lathe(0,0,0,[(r-1,h),(r,h),(r,h+t),(r-1,h+t)],c)
tube([(64,112,0),(91,117,0),(111,101,0),(109,74,0),(87,51,0),(62,43,0)],9,ivory)
save("Porzellan")

# Twin outlet bridge, bayonet collar, handle with walnut grip.
lathe(0,0,0,[(0,0),(24,0),(25,9),(47,15),(52,20),(52,39),(62,40),(65,46),(65,53),(60,55),(60,64),(70,66),(70,83),(76,87),(76,100),(0,100)],steel)
for y,r,t,c in [(55,62,7,black),(72,71,4,gold),(23,53,4,ink)]:
    lathe(0,0,0,[(r-2,y),(r,y),(r,y+t),(r-2,y+t)],c)
def handle(d):
    return (.74*d,31-.05*d,.673*d)
for a,d,r,c in [(40,96,11,steel),(82,97,17,gold),(96,211,16,wood),(102,106,17,black),(202,210,18,gold),(210,224,18,wood),(224,227,12,black)]:
    rod(handle(a),handle(d),r,c)
for a,d,r,c in [(137,154,47,ink),(150,163,43,gold),(160,164,37,ivory)]:
    rod((0,205,a),(0,205,d),r,c,48)
for s in [-1,1]:
    for x in [81*s,130*s]:
        for a,d,r,c in [(148,157,19,steel),(157,164,15,black),(164,166,4,gold)]:
            rod((x,205,a),(x,205,d),r,c)
save("Bruehkopf")
rod((0,0,0),(0,24,0),1.2,"af351e",12)
rod((0,0,-1),(0,0,2),3,ink)
save("Zeiger")

# Origin at the counter directly below the machine centre.
box(0,577,0,1280,214,620,green,38)
box(0,82,-30,1270,116,640,ink,26)
box(0,132,120,1180,18,340,black,6)
box(0,303,-118,1160,336,20,steel,9)
for h in (495,662):
    box(0,h,310,1190,6,6,gold)
for h in (56,100):
    box(0,h,294,1190,4,5,gold)
for j in range(19):
    box((j-9)*55,684,-135,27,3,140,black)
for x in (-390,0,390):
    box(x,469,119,276,6,18,ivory)
    for s in (-1,1):
        rod((x+s*167,577,308),(x+s*167,577,314),6,steel)
        box(x+s*167,577,314,8,1.5,1,black)
for s in (-1,1):
    for z in (-230,200):
        rod((530*s,0,z),(530*s,27,z),42,black)
    box(622*s,573,10,69,230,640,wood,31)
    box(612*s,323,0,52,447,603,steel,21)
    box(620*s,312,301,43,226,11,ink)
    x=s*559
    for z,d,r,c in [(302,333,32,steel),(333,351,18,gold),(351,392,36,wood),(392,396,24,gold),(396,398,13,ink)]:
        rod((x,578,z),(x,578,d),r,c)
    rod((524*s,472,229),(524*s,434,229),22,steel)
    tube([(524*s,438,229),(567*s,363,308),(567*s,242,338),(540*s,213,345)],8,steel)
    rod((567*s,346,312),(567*s,275,330),15,ink)
    rod((540*s,216,345),(540*s,190,345),11,steel)
    tube([(560*s,680,-230),(560*s,737,-230),(560*s,744,-47),(560*s,684,-36)],7,gold)
rod((-560,738,-230),(560,738,-230),7,gold)
save("Siebtraeger")

# Grinder. The base, motor and live dose label stay on the shop counter.
lathe(0,0,0,[(0,0),(94,0),(136,194),(0,194)],"3c2016")
lathe(0,0,0,[(98,0),(160,300),(156,300),(94,0)],glass)
lathe(0,0,0,[(0,300),(164,300),(165,311),(155,318),(53,318),(42,324),(0,324)],ink)
lathe(0,0,0,[(107,-61),(134,-59),(134,-46),(129,-43),(129,-4),(137,-2),(137,8),(0,8)],steel)
for j in range(40):
    a=j*m.tau/40
    x,z=129*m.sin(a),129*m.cos(a)
    rod((x,-42,z),(x,-7,z),5,gold if j%5==0 else ink,8)
# Powder-coated motor sleeve, brushed base and recessed dose display.
lathe(0,0,-30,[(117,-460),(121,-450),(121,-100),(117,-60)],green)
for y in [-439,-91]:
    lathe(0,0,-30,[(118,y),(123,y),(123,y+5),(118,y+5)],gold)
lathe(0,0,50,[(187,-501),(193,-497),(193,-464),(189,-458),(122,-458)],ink)
for x in [-67,67]:
    box(x,-140,229,6,103,10,steel)
for y in [-191,-89]:
    box(0,y,229,133,6,10,steel)
# Each bean shares one of four low-poly meshes until joining.
rng=random.Random(44)
beans=[]
for c in ["432015","572c19","301610","693b23"]:
    b.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=.01)
    bean=b.context.object
    for vert in bean.data.vertices:
        p=vert.co
        if p.y<0:
            p.y*=.64 if abs(p.z)<.0015 else .91
    finish(bean,c)
    beans.append(bean)
for j in range(12):
    for k in range(31):
        a=(k+.5*(j%2)+rng.uniform(-.13,.13))*m.tau/31
        r=96+j*3.8
        o=rng.choice(beans).copy()
        b.context.collection.objects.link(o)
        o.location=v(r*m.sin(a),13+j*16+rng.uniform(-3,3),r*m.cos(a))
        o.rotation_euler=(0,rng.uniform(-.75,.75),a)
        o.scale=(1.4,.86,1.04)
for o in beans:
    b.data.objects.remove(o,do_unlink=True)
lathe(0,0,177,[(0,-196),(38,-196),(38,-211),(25,-222),(24,-254),(28,-256),(28,-261),(21,-261),(21,-197)],steel)
lathe(0,0,155,[(0,-459),(54,-459),(65,-448),(70,-333),(65,-332),(59,-446),(0,-446)],steel)
for s in [-1,1]:
    box(s*46,-140,235,7,17,5,gold)
    rod((s*46,-142,235),(s*46,-138,235),3,ink)
save("Muehle")

# Twin steam station and milk pitchers.
box(0,35,0,660,70,450,ink,20)
box(0,300,-130,620,490,160,steel,24)
box(0,510,0,670,185,446,green,32)
for j in range(28):
    box((j-13.5)*21,73,82,12,6,246,steel)
for j in range(14):
    box((j-6.5)*41,603,0,19,4,180,ink)
for s in [-1,1]:
    x=170*s
    rod((x,421,95),(x,382,95),33,steel)
    tube([(x,382,95),(x+31,294,95),(x+31,155,95)],7,steel)
    rod((x+31,304,95),(x+31,249,95),12,ink)
    lathe(x,0,95,[(0,76),(64,76),(68,81),(60,179),(65,202),(62,204),(57,179),(64,83),(0,82)],steel)
    tube([(x+60*s,177,95),(x+97*s,173,95),(x+97*s,109,95),(x+63*s,102,95)],6,ink)
    for j in range(11):
        a=(j-5)*.44
        rod((x+49*m.sin(a),510+49*m.cos(a),225),(x+58*m.sin(a),510+58*m.cos(a),225),1.6,gold)
    rod((x,510,219),(x,510,231),43,gold)
    rod((x,510,230),(x,510,254),38,ink)
    box(x,531,255,4,26,4,ivory)
box(0,510,224,174,73,8,black)
save("Dampf")

for i,c in enumerate(["427ca2","bf8438","618367"]):
    x=250*(i-1)
    box(x,135,0,136,270,132,ivory,7)
    box(x,144,0,138,165,134,c)
    for s in [-1,1]:
        box(x,299,33*s,136,9,92,ivory,2,s*.74)
        box(x+s*69.5,135,0,2,113,89,ivory)
        for j in range(9):
            box(x+s*71,175-j*9,0,1,2,70 if j%3 else 45,c)
        box(x,144+73*s,68,127,2,2,gold)
    box(x,339,0,136,24,8,c)
    def cap(t,a=0,r=0):
        return (x+23+r*m.cos(a),307+t*m.cos(.74)-r*m.sin(a)*m.sin(.74),45+t*m.sin(.74)+r*m.sin(a)*m.cos(.74))
    rod(cap(-10),cap(12),21,c)
    for j in range(16):
        a=m.tau*j/16
        rod(cap(-6,a,21),cap(9,a,21),1.3,ivory,8)
    box(x,144,68,124,39,2,ink)
    x=570+246*i
    h=101+23*i
    lathe(x,0,30,[(0,0),(81,0),(94,12),(92,16),(66,8),(0,8)],ivory)
    lathe(x,0,30,[(0,8),(43,8),(58,h),(53,h),(39,16),(0,16)],c)
    lathe(x,0,30,[(0,h-5),(53,h-5),(51,h-2),(0,h-2)],["955434","c98d5a","693921"][i])
    lathe(x,0,30,[(54,h-2),(58,h),(57,h+2),(53,h+2),(53,h-2)],gold)
    tube([(x+52,h-22,30),(x+83,h-21,30),(x+85,39,30),(x+45,26,30)],5,c)
save("Milchsorten")
