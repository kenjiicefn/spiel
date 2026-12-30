"""Real cloth for the figures: trousers with a straight cut and an open hem over
the shoe, a pullover that hangs over the waistband, sleeves with gathered cuffs,
folds at knees, elbows, armpits and waist. Blender 4.3, metres, Godot axes.
1. from projekt: KIEZ_OUT=<folder> godot --headless -s ../tests/npc/kleidung_import.gd -- lesen
2. KIEZ_OUT=<folder> blender -b -P ../tests/npc/kleidung.py
3. KIEZ_OUT=<folder> xvfb-run -a godot --rendering-driver opengl3 -s ../tests/npc/kleidung_import.gd
4. from projekt: godot --headless -s ../tests/npc/aermel_import.gd
Head, hands and shoes stay exactly as they are. The limits match tailor.gdshader."""
import bpy,bmesh,json,os,math as m
from mathutils import Vector,noise
OUT=os.environ["KIEZ_OUT"]
def ease(a,b,x):
    x=max(0,min(1,(x-a)/(b-a)))
    return x*x*(3-2*x)
def bump(x,c,w):return m.exp(-((x-c)/w)**2)
def ridge(p):
    # Rounded crests with narrow valleys, like cloth under light tension.
    return 1-2*abs(noise.noise(p))-.55
def dress(name):
    data=json.load(open(f"{OUT}/{name}.json"))
    small=data["small"]
    seed=int(name)
    HEM,CUFF,ANKLE,TOP=(.815,.872,.088,1.33) if small else (.885,.918,.092,1.472)
    KNEE,ELBOW,ARMPIT,CROTCH=(.435,1.005,1.13,.74) if small else (.47,1.095,1.235,.79)
    mesh=bpy.data.meshes.new(name)
    n=len(data["v"])//3
    points=[Vector(data["v"][3*i:3*i+3]) for i in range(n)]
    # Godot winds its triangles the other way round.
    tris=[(data["i"][3*i],data["i"][3*i+2],data["i"][3*i+1]) for i in range(len(data["i"])//3)]
    mesh.from_pydata(points,[],tris)
    bm=bmesh.new();bm.from_mesh(mesh)
    bm.verts.ensure_lookup_table()
    part=bm.verts.layers.float.new("part");arm=bm.verts.layers.float.new("arm")
    old=[bm.verts.layers.float.new(k) for k in ("nx","ny","nz")]
    for i,v in enumerate(bm.verts):
        v[part],v[arm]=data["u"][2*i],data["u"][2*i+1]
        for k in range(3):v[old[k]]=data["n"][3*i+k]
    def sleeve(v):return v[arm]<.5
    def cloth(v):
        kind=round(v[part]*12)
        if kind in (4,5,6,7) or v.co.y>TOP+.002:return False
        return v.co.y>=CUFF-1e-4 if sleeve(v) else v.co.y>=ANKLE-1e-4
    # Weld seams inside the garment only, the head keeps its hard edges.
    bmesh.ops.remove_doubles(bm,verts=[v for v in bm.verts if v.co.y<TOP and round(v[part]*12) in (0,1,2,3,8)],dist=1e-5)
    # Welded points take one clear material and limb.
    for v in bm.verts:
        if v.co.y<TOP and round(v[part]*12) in (0,1,2,3,8):
            v[arm]=round(v[arm]) if v[arm]<.02 or v[arm]>.98 else v[arm]
            if not sleeve(v) and v.co.y<HEM:v[part]=(2 if v.co.y>ANKLE-.002 else 3)/12
            else:v[part]=(1 if not sleeve(v) or v.co.y>CUFF-.002 else 0)/12
    # Exact edges where cloth ends, with a narrow lip below each of them.
    def cut(y,test):
        faces=[f for f in bm.faces if min(v.co.y for v in f.verts)<y<max(v.co.y for v in f.verts) and all(test(v) for v in f.verts)]
        geom=set(faces)
        for f in faces:geom.update(f.edges);geom.update(f.verts)
        bmesh.ops.bisect_plane(bm,geom=list(geom),dist=1e-5,plane_co=(0,y,0),plane_no=(0,1,0))
    for y in (ANKLE,ANKLE-.007):cut(y,lambda v:not sleeve(v))
    for y in (HEM,HEM-.007):cut(y,lambda v:not sleeve(v))
    for y in (CUFF,CUFF-.006):cut(y,sleeve)
    bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>3])
    # Finer cloth, long edges first, so narrow triangles do not multiply.
    for limit in (.03,.021):
        edges=[e for e in bm.edges if e.calc_length()>limit and all(cloth(v) for v in e.verts)]
        bmesh.ops.subdivide_edges(bm,edges=edges,cuts=1,use_grid_fill=False)
        bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>3])
    garment=[v for v in bm.verts if cloth(v)]
    # The measured outline of each leg, centred ring by ring.
    legs={}
    for v in garment:
        if not sleeve(v) and v.co.y<HEM:legs.setdefault((v.co.x>0,round(v.co.y/.02)),[]).append(v.co.copy())
    def axis(side,y):
        total=Vector((0,0));w=0
        for k in range(round(y/.02)-3,round(y/.02)+4):
            ring=legs.get((side,k))
            if not ring:continue
            c=Vector(((min(p.x for p in ring)+max(p.x for p in ring))/2,(min(p.z for p in ring)+max(p.z for p in ring))/2))
            total+=c;w+=1
        return total/w
    bm.normal_update()
    normals={v:v.normal.copy() for v in garment}
    move={}
    for v in garment:
        p=v.co;side=1 if p.x>0 else -1
        shift=Vector((side*7.3+seed*3.1,seed*1.7,0))
        if sleeve(v):
            fall=1-ease(ARMPIT+.02,ARMPIT+.13,p.y)
            around=m.atan2(p.x-side*(.24 if not small else .21),p.z)
            q=Vector((around*.9,p.y*17+.5*m.sin(around+seed),0))+shift
            # Wrinkles press together inside the elbow and above the cuff.
            crease=bump(p.y,ELBOW,.05)*(.6+.4*m.cos(around))+.75*bump(p.y,CUFF+.075,.03)
            d=.0045*fall+.0065*crease*ridge(q)+.0022*ridge(q*.45)*fall
            d+=.007*bump(p.y,CUFF+.068,.032)-.001*ease(CUFF+.045,CUFF+.02,p.y)
            move[v]=normals[v]*d
        elif p.y>=HEM-1e-4:
            up=ease(TOP,TOP-.09,p.y)
            around=m.atan2(p.x,p.z)
            band=ease(HEM+.055,HEM+.035,p.y)
            q=Vector((around*2.1+3.2*abs(p.x),p.y*9-1.6*abs(p.x)*9,0))+shift
            blouse=bump(p.y,HEM+.085,.04)
            drape=bump(p.y,(ARMPIT+HEM)/2+.03,.15)
            pit=bump(p.y,ARMPIT+.01,.07)*ease(.09,.15,abs(p.x))
            d=.006*up+.010*blouse*(1-band)+.004*band
            d+=(1-band)*up*(.0075*blouse+.0045*drape+.006*pit)*ridge(q)
            # Fill the hollow small of the back, wool bridges it.
            back=ease(.02,-.06,p.z)*bump(p.y,(HEM+ARMPIT)/2,.13)*ease(.13,.02,abs(p.x))
            d+=.012*back
            move[v]=normals[v]*d
        else:
            c=axis(p.x>0,min(p.y,CROTCH))
            out=Vector((p.x-c.x,0,p.z-c.y))
            r=max(out.length,1e-4);out/=r
            leg=ease(CROTCH+.03,CROTCH-.1,p.y)
            # Straight cut: never narrower than the tube below the thigh.
            tube=(.073 if small else .078)+(.006 if small else .007)*ease(KNEE-.12,ANKLE,p.y)
            reach=max(r,tube-.004*(1-m.cos(2*m.atan2(out.x,out.z)))) if p.y<KNEE+.3 else r
            reach=r+(reach-r)*ease(KNEE+.3,KNEE+.02,p.y)
            around=m.atan2(out.x,out.z)
            q=Vector((around*.95,p.y*15+.8*m.sin(around+seed+side),0))+shift
            stack=bump(p.y,ANKLE+.075,.055)
            knee=bump(p.y,KNEE-.01,.06)*(.65-.35*m.cos(around))
            groin=bump(p.y,CROTCH-.01,.05)*ease(.01,.07,p.z)
            d=.0035*leg+(.0085*stack+.0065*knee+.0055*groin+.0018*leg)*ridge(q)
            # Pressed crease front and back.
            d+=.0035*leg*(1-stack)*(bump(around,0,.16)+bump(abs(around),m.pi,.16))
            step=out*(reach-r+d)
            # The hem rests on the instep and falls longer behind.
            if p.y<ANKLE+.004:step.y=-.012*ease(.02,-.06,p.z)
            # Trousers end under the pullover without filling it.
            step*=ease(HEM-.002,HEM-.05,p.y)
            # Both legs keep their own side.
            if side*(p.x+step.x)<.006:step.x=max(0,side*p.x-.006)*-side if side*p.x>.006 else 0
            move[v]=step
    for v,d in move.items():v.co+=d
    # Two light passes calm the tips of the noise, edges keep their line.
    inner=[v for v in garment if all(cloth(e.other_vert(v)) for e in v.link_edges) and abs(v.co.y-HEM)>.004]
    bmesh.ops.smooth_vert(bm,verts=inner,factor=.35,use_axis_x=True,use_axis_y=True,use_axis_z=True)
    bm.normal_update()
    fresh=set(garment)
    keys=[];v_,n_,u_,index=[],[],[],[]
    bm.verts.index_update()
    for v in bm.verts:
        normal=v.normal if v in fresh else Vector([v[k] for k in old])
        if normal.length<.5:normal=v.normal
        normal=normal.normalized()
        v_+=[round(x,6) for x in v.co];n_+=[round(x,5) for x in normal];u_+=[v[part],v[arm]]
    for f in bm.faces:index+=[f.verts[k].index for k in (0,2,1)]
    json.dump({"v":v_,"n":n_,"u":u_,"i":index},open(f"{OUT}/{name}_neu.json","w"))
    print("KLEID",name,len(bm.verts),len(bm.faces))
    if os.environ.get("KIEZ_BLEND"):
        bm.to_mesh(mesh)
        bpy.context.collection.objects.link(bpy.data.objects.new("Figur"+name,mesh))
    bm.free()
names=sorted((f[:-5] for f in os.listdir(OUT) if f[:-5].isdigit()),key=int)
for name in names:dress(name)
if os.environ.get("KIEZ_BLEND"):bpy.ops.wm.save_as_mainfile(filepath=os.environ["KIEZ_BLEND"],compress=True)
