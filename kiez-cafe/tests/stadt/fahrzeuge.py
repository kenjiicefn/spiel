"""Eight street vehicles and a driver, Blender 4.3, millimetres.
+x is forward, y up, z to the right. Wheels have radius 350 and turn around z.
Parked cars get a separate front door on the kerb side: ParkN and ParkN_Tuer.
Run: KIEZ_OUT=/tmp/barista python fahrzeuge.py [numbers], then fahrzeuge_import.gd."""
import sys, os, json
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","produkte"))
from formen import *
import bmesh
from mathutils import Matrix
dark,rubber,trim,chrome,cream="20282b","15191b","2b3236","c6d1d1","f3e6c8"
lamp,red,amber,glasst="ffd890","c4302b","e8923a","cbe6ed"

# name, paint, second paint, length, half width, axle x, deck line (x,y), cabin
# cabin: base front/rear x, top front/rear x, roof y, half widths, side windows, rear glass
CARS=[
 dict(n="Limousine",p="2f6276",L=4560,W=905,ax=1370,y0=215,deck=[(2280,690),(2000,790),(900,925),(-1450,975),(-2100,960),(-2280,900)],
  cab=(960,-1640,300,-1000,1450,800,600),win=[(.09,.44,.07,.46),(.475,.80,.50,.93)]),
 dict(n="Kleinwagen",p="dfa73a",L=3820,W=860,ax=1190,y0=215,deck=[(1910,720),(1700,820),(900,960),(-1500,1010),(-1910,1000)],
  cab=(1000,-1840,380,-1500,1530,770,600),win=[(.08,.47,.06,.47),(.505,.80,.51,.86)]),
 dict(n="Kombi",p="6f8f72",L=4640,W=905,ax=1380,y0=215,deck=[(2320,690),(2050,790),(950,930),(-1500,985),(-2320,985)],
  cab=(1010,-2240,350,-1930,1490,800,620),win=[(.075,.36,.06,.37),(.385,.63,.395,.66),(.66,.93,.69,.94)]),
 dict(n="Oldtimer",p="7fb8a8",two=cream,L=3980,W=840,ax=1220,y0=235,deck=[(1990,640),(1820,800),(1400,900),(800,950),(-900,980),(-1500,900),(-1880,740),(-1990,600)],
  cab=(740,-1330,390,-900,1500,690,540),win=[(.10,.52,.08,.53),(.56,.86,.57,.90)],old=True),
 dict(n="Taxi",p="efe0b8",L=4680,W=915,ax=1400,y0=215,deck=[(2340,700),(2060,800),(950,935),(-1450,985),(-2150,965),(-2340,900)],
  cab=(1000,-1640,330,-1030,1470,810,610),win=[(.09,.44,.07,.46),(.475,.80,.50,.93)],taxi=True),
 dict(n="Gelaendewagen",p="59626a",L=4560,W=940,ax=1360,y0=290,deck=[(2280,860),(2080,980),(950,1080),(-1500,1120),(-2280,1110)],
  cab=(1000,-2180,430,-1940,1740,830,660),win=[(.075,.38,.06,.39),(.405,.66,.41,.68),(.69,.92,.71,.93)],suv=True),
 dict(n="Lieferwagen",p="f1ead8",two="2c5b50",flip=True,L=4860,W=960,ax=1480,y0=230,deck=[(2430,800),(2280,960),(1650,1090),(-2300,1120),(-2430,1110)],
  cab=(1780,-2400,980,-2340,2080,890,800),win=[(.075,.29,.045,.27)],van=True),
 dict(n="Coupe",p="b23a30",L=4380,W=915,ax=1340,y0=195,deck=[(2190,610),(1900,730),(800,870),(-1400,930),(-2000,930),(-2190,880)],
  cab=(820,-1820,120,-820,1320,790,570),win=[(.11,.60,.09,.63),(.65,.80,.68,.90)]),
]
SECTION=[(0,.80),(.05,.92),(.16,.985),(.36,1.),(.60,1.),(.66,.985),(.80,.975),(.90,.945),(.965,.89),(1.,.80),(1.012,.5),(1.018,0)]

def smooth(o,angle=38):
    b.context.view_layer.objects.active=o
    b.ops.object.select_all(action='DESELECT'); o.select_set(True)
    b.ops.object.shade_smooth_by_angle(angle=m.radians(angle))
def build(verts,faces,slots,tones):
    mesh=b.data.meshes.new("Blech"); mesh.from_pydata([v(*p) for p in verts],[],faces)
    o=b.data.objects.new("Blech",mesh); b.context.collection.objects.link(o)
    for c in tones: finish(o,c)
    for f,k in zip(mesh.polygons,slots): f.material_index=k; f.use_smooth=True
    return o
def lerp(a,c,t): return a+(c-a)*t
def ease(points,x):
    pts=sorted(points)
    if x<=pts[0][0]: return pts[0][1]
    for (x0,y0),(x1,y1) in zip(pts,pts[1:]):
        if x<=x1: return lerp(y0,y1,(x-x0)/(x1-x0))
    return pts[-1][1]
def wheel_z(x,y,z,s,old):
    """One wheel around the z axis, s is the outer side."""
    def ring(prof,c,n=30):
        verts=[];faces=[]
        for j,(r,d) in enumerate(prof):
            for i in range(n):
                a=m.tau*i/n; verts.append((x+r*m.cos(a),y+r*m.sin(a),z+s*d))
                if j: k=j*n+i; l=j*n+(i+1)%n; faces.append((k-n,l-n,l,k))
        smooth(build(verts,faces,[0]*len(faces),[c]),45)
    ring([(236,-95),(318,-98),(343,-80),(350,-40),(350,40),(343,80),(318,98),(236,95)],rubber)
    ring([(236,95),(228,88),(214,60),(206,-80)],chrome)
    ring([(214,30),(0,26)],"3b4347",24)
    if old:
        ring([(150,40),(140,66),(90,84),(0,90)],chrome,24)
        ring([(236,96),(292,99)],cream)
    else:
        for i in range(5):
            a=m.tau*i/5
            for d in (-.13,.13):
                rod((x+44*m.cos(a),y+44*m.sin(a),z+s*66),(x+218*m.cos(a+d),y+218*m.sin(a+d),z+s*78),17,chrome,8)
        ring([(58,40),(56,78),(40,88),(0,90)],chrome,18)
def rod(a,d,r,c,n=12):
    """Cylinder without the bevel of formen.rod, wheels need many of them."""
    p,q=v(*a),v(*d)
    b.ops.mesh.primitive_cylinder_add(vertices=n,radius=r*.001,depth=(q-p).length,location=(p+q)/2)
    o=b.context.object; o.rotation_euler=(q-p).to_track_quat('Z','Y').to_euler(); finish(o,c); smooth(o,50)
def patch(points,c,r=4,n=6):
    """Plain line along the bodywork, one mesh and no bevels."""
    verts=[];faces=[]; ps=[Vector(p) for p in points]
    for j,p in enumerate(ps):
        d=(ps[min(j+1,len(ps)-1)]-ps[max(j-1,0)]).normalized()
        u=d.cross(Vector((0,0,1)) if abs(d.z)<.8 else Vector((0,1,0))).normalized(); w=d.cross(u)
        for i in range(n):
            a=m.tau*i/n; verts.append(tuple(p+u*r*m.cos(a)+w*r*m.sin(a)))
            if j: k=j*n+i; l=j*n+(i+1)%n; faces.append((k-n,l-n,l,k))
    if faces: build(verts,faces,[0]*len(faces),[c])

PARKED=(1,2,3,5)
def join():
    """Everything built so far as one mesh with outward normals."""
    b.ops.object.select_all(action="SELECT")
    b.context.view_layer.objects.active=b.context.selected_objects[0]
    b.ops.object.convert(target="MESH"); b.ops.object.join()
    o=b.context.object; b.ops.object.origin_set(type="ORIGIN_CURSOR"); b.ops.object.transform_apply(location=False,rotation=True,scale=True)
    b.ops.object.mode_set(mode='EDIT'); b.ops.mesh.select_all(action='SELECT'); b.ops.mesh.remove_doubles(threshold=.000001); b.ops.mesh.normals_make_consistent(inside=False); b.ops.object.mode_set(mode='OBJECT')
    return o
def face_to(o,towards):
    """Open sheets keep the side that looks along the given direction."""
    n=v(*towards)
    for p in o.data.polygons:
        if p.normal.dot(n)<0: p.flip()
    o.data.update()
def sheet(rows,c,towards):
    w=len(rows[0]); verts=[p for row in rows for p in row]
    o=build(verts,[(j*w+i,j*w+i+1,(j+1)*w+i+1,(j+1)*w+i) for j in range(len(rows)-1) for i in range(w-1)],[0]*((len(rows)-1)*(w-1)),[c]); face_to(o,towards)
def export(o,others,name,shift=(0,0,0)):
    b.ops.object.select_all(action='DESELECT')
    for x in others: x.select_set(True)
    o.select_set(True); b.context.view_layer.objects.active=o
    if others: b.ops.object.convert(target="MESH"); b.ops.object.join()
    b.ops.object.origin_set(type="ORIGIN_CURSOR"); b.ops.object.transform_apply(location=False,rotation=True,scale=True)
    o.data.transform(Matrix.Translation(-v(*shift)))
    b.ops.object.mode_set(mode='EDIT'); b.ops.mesh.select_all(action='SELECT'); b.ops.uv.cube_project(cube_size=1); b.ops.object.mode_set(mode='OBJECT')
    b.ops.export_scene.gltf(filepath=out+'/'+name+'.glb',export_format='GLB',export_yup=True,use_selection=True)
    b.ops.object.delete()
def front_door(k,q,xa,xb,y0,deck,side,cabin,sx,yb,wt):
    """Cuts the front door on the kerb side out of the finished car and builds
    footwell, seat cushion, jambs and the inside of the door behind it."""
    fb,rb,ft,rt,yr,wb,_=q["cab"]; W=q["W"]; low=y0+72; ta=(fb-xa)/(fb-rb); tb=(fb-xb)/(fb-rb); top=.945
    base=deck((xa+xb)/2)-6; high=lerp(base,yr,top)
    line=lambda t,h: cabin("s",t,1,h)
    def edge(t,y):
        h=min(1,max(0,(y-base)/(yr-base))); return line(t,h)[0]
    o=join(); bm=bmesh.new(); bm.from_mesh(o.data)
    pos=lambda f: (lambda c:(c.x*1000,c.z*1000,-c.y*1000))(f.calc_center_median())
    mirror=lambda x,y,z: y>deck(x)+10 and z>wb+12
    def cut(p,n,test):
        fs=[f for f in bm.faces if (lambda c: c[2]>-1 and not mirror(*c) and test(*c))(pos(f))]
        geom=list({x for f in fs for x in (f,*f.edges,*f.verts)})
        if geom: bmesh.ops.bisect_plane(bm,geom=geom,dist=.00001,plane_co=v(*p),plane_no=n)
    below=lambda x,y,z: y<deck(x)+60
    above=lambda x,y,z: y>deck(x)-60
    cut((xa,0,0),v(1000,0,0),below); cut((xb,0,0),v(1000,0,0),below); cut((0,low,0),v(0,1000,0),below)
    for t in (ta,tb):
        p0,p1=line(t,.02),line(t,top); cut(p0,v(p1[1]-p0[1],-(p1[0]-p0[0]),0),above)
    cut((0,high,0),v(0,1000,0),above)
    paint={m_.name for m_ in o.data.materials if m_.name in (q["p"],q.get("two"),rubber)}
    slots={i for i,m_ in enumerate(o.data.materials) if m_.name in paint}
    flat=lambda f,c: f.material_index in slots and abs(f.normal.z)>.8 and abs(c[1]-deck(c[0]))<48
    def deckface(f):
        c=pos(f); return flat(f,c) and xb<c[0]<xa and c[2]<side(c[0],deck(c[0]))-4 and c[2]>-W
    fs=[f for f in bm.faces if deckface(f)]
    bmesh.ops.bisect_plane(bm,geom=list({x for f in fs for x in (f,*f.edges,*f.verts)}),dist=.00001,plane_co=v(0,0,20),plane_no=v(0,0,1000))
    bmesh.ops.delete(bm,geom=[f for f in bm.faces if deckface(f) and pos(f)[2]>20],context='FACES')
    door=[]
    for f in bm.faces:
        x,y,z=pos(f)
        if z<100: continue
        if mirror(x,y,z): door.append(f); continue
        if y<low or y>high: continue
        if y<=deck(x)-2:
            if xb<x<xa and z>side(x,y)-40: door.append(f)
        elif edge(tb,y)<x<edge(ta,y):
            h=min(1,(y-base)/(yr-base)); 
            if z>lerp(wb,wt,max(0,h)**1.25)-46: door.append(f)
    keep=set(door)
    bm.faces.ensure_lookup_table(); marks={f.index for f in door}
    bm.faces.index_update(); marks={f.index for f in door}
    bm.to_mesh(o.data); bm.free()
    b.ops.object.select_all(action='DESELECT'); o.select_set(True); b.context.view_layer.objects.active=o
    b.ops.object.mode_set(mode='EDIT'); b.ops.mesh.select_all(action='DESELECT'); b.ops.object.mode_set(mode='OBJECT')
    for p in o.data.polygons: p.select=p.index in marks
    b.ops.object.mode_set(mode='EDIT'); b.ops.mesh.separate(type='SELECTED'); b.ops.object.mode_set(mode='OBJECT')
    leaf=[x for x in b.context.scene.objects if x is not o][0]
    # Inside of the door: lining, rim, armrest, pocket and handle.
    known=lambda: set(b.context.scene.objects)
    was=known(); tone="b98d5e" if q.get("old") else "59646a"; carpet="24292b"
    ys=[lerp(low+4,deck((xa+xb)/2)-8,i/10) for i in range(11)]; xs=[lerp(xa-5,xb+5,i/8) for i in range(9)]
    skin=lambda x,y,d: (x,y,side(x,min(y,deck(x)-4))-d)
    sheet([[skin(x,y,40) for x in xs] for y in ys],tone,(0,0,-1))
    for x,s in ((xs[0],1),(xs[-1],-1)): sheet([[skin(x,y,40),skin(x,y,2)] for y in ys],rubber,(s,0,0))
    for y,s in ((ys[0],-1),(ys[-1],1)): sheet([[skin(x,y,40),skin(x,y,2)] for x in xs],rubber,(0,s,0))
    mid=(xa+xb)/2; ym=lerp(low,deck(mid),.66); zi=side(mid,ym)-40
    box(mid-60,ym,zi-30,420,44,66,trim,14); box(mid+210,ym+88,zi-10,120,26,26,chrome,8)
    box(mid+40,low+110,zi-18,(xa-xb)*.62,120,40,trim,12)
    rod((xa-190,ym+30,zi+2),(xa-190,ym+30,zi-34),22,chrome,14); rod((xa-190,ym+30,zi-30),(xa-250,ym+4,zi-34),9,chrome,8)
    hinge=(xa,0,side(xa,lerp(low,deck(xa),.5))-6)
    export(leaf,known()-was,"Park%d_Tuer"%k,hinge)
    # Footwell and jambs.
    was=known(); fl=low-3
    sheet([[(x,fl,z) for x in xs] for z in (18,W*.4,side(mid,low)-3)],carpet,(0,1,0))
    ys=[lerp(fl,deck(mid)+6,i/10) for i in range(11)]
    sheet([[(x,y,18) for x in (xa,xb)] for y in ys],carpet,(0,0,1))
    for x,s in ((xa,-1),(xb,1)): sheet([[(x+(-3 if s<0 else 3)*0,y,18),(x,y,side(x,min(y,deck(x)-4))-3)] for y in ys],trim if s<0 else tone,(s,0,0))
    seat="a8794f" if q.get("old") else "4a545b"; zs=wt*.56
    front=sx+430; back=max(sx-60,xb-0) if sx-60<xb else sx-60
    box((front+back)/2,low+135,zs,front-back,160,wt*.70,seat,34); box((front+back)/2-20,low+30,zs,front-back-90,60,wt*.6,rubber,6)
    if sx-60>xb: box(sx-60,(yb+low)/2+30,zs,120,yb-low-20,wt*.72,seat,30)
    box(xa-150,low+40,W*.45,190,14,W*.42,rubber,4)
    for i in range(5): box(xa-220+i*35,low+49,W*.45,10,6,W*.38,"3a4144",2)
    export(o,known()-was,"Park%d"%k)
    json.dump({"hinge":hinge,"seat":[sx+120,low+215,zs],"floor":low},open(out+"/Park%d.json"%k,"w"))

def car(k,park=False):
    q=CARS[k]; L=q["L"]/2; W=q["W"]; y0=q["y0"]; ax=q["ax"]; old=q.get("old")
    xs=[-L+q["L"]*i/200 for i in range(201)]
    # Gently blurred deck line, so hood and boot flow into each other.
    def deck(x): return sum(ease(q["deck"],x+d) for d in (-120,-60,0,60,120))/5
    def width(x):
        a=max(0,(abs(x)-L*.52)/(L*.48)); base=W*(1-(.30 if old else .15)*a**2.4)
        return base+sum((34 if old else 20)*m.exp(-((x-s*ax)/360)**2) for s in (-1,1))
    def side(x,y):
        f=(y-y0)/(deck(x)-y0); return width(x)*ease(SECTION,f)
    stations=[]
    R=95 if old else 70
    for i in range(5):
        a=m.pi/2*i/5; stations.append((-L+R*(1-m.sin(a)),R*(1-m.cos(a))))
    stations=[(-L+R*(1-m.cos(m.pi/2*i/5)),R*(1-m.sin(m.pi/2*i/5))) for i in range(5)]
    n=46
    stations+=[(-L+R+(2*L-2*R)*i/n,0) for i in range(n+1)]
    stations+=[(-x,e) for x,e in stations[:5][::-1]]
    ring=[(f,w) for f,w in SECTION]+[(f,-w) for f,w in SECTION[-2::-1]]
    verts=[];faces=[];slots=[]; c=len(ring)
    split=q.get("two")
    for j,(x,e) in enumerate(stations):
        top=deck(x)-e; low=y0+e*.8
        for f,w in ring: verts.append((x,low+(top-low)*f,(width(x)-e)*w))
        if j:
            for i in range(c):
                l=(i+1)%c; a=(j-1)*c; d=j*c
                faces.append((a+i,d+i,d+l,a+l))
                f=ring[min(i,l) if i<len(SECTION) else i][0]
                fr=min(ring[i][0],ring[l][0])
                slots.append(1 if fr<.05 or l==0 else (2 if split and ((fr>=.60)!=bool(q.get("flip"))) else 0))
    faces+=[tuple(range(c))[::-1],tuple((len(stations)-1)*c+i for i in range(c))]; slots+=[0 if not q.get("flip") else 2]*2
    body=build(verts,faces,slots,[q["p"],trim]+([split] if split else []))
    b.context.view_layer.objects.active=body
    b.ops.object.select_all(action='DESELECT'); body.select_set(True)
    b.ops.object.mode_set(mode='EDIT'); b.ops.mesh.select_all(action='SELECT'); b.ops.mesh.normals_make_consistent(inside=False); b.ops.object.mode_set(mode='OBJECT')
    for s in (-1,1):
        for z in (-1,1):
            b.ops.mesh.primitive_cylinder_add(vertices=40,radius=.408,depth=.44,location=v(s*ax,350,z*(W-60)),rotation=(m.pi/2,0,0))
            cut=b.context.object; finish(cut,rubber)
            mod=body.modifiers.new("Radlauf","BOOLEAN"); mod.object=cut; mod.operation='DIFFERENCE'; mod.solver='EXACT'; mod.material_mode='TRANSFER'
            b.context.view_layer.objects.active=body; b.ops.object.modifier_apply(modifier="Radlauf")
            b.data.objects.remove(cut)
            # Arch lip follows the bulged side.
            pts=[]
            for i in range(19):
                a=m.pi*(i/18)*1.16-.08*m.pi; x=s*ax+412*m.cos(a); y=max(350+412*m.sin(a),y0+30); pts.append((x,y,z*(side(x,y)+1)))
            patch(pts,chrome if old else trim,13 if q.get("suv") else 7)
    smooth(body)
    # Cabin: window faces glass, everything else painted.
    fb,rb,ft,rt,yr,wb,wt=q["cab"]
    marks=sorted({0,1,*[t for w in q["win"] for t in (w[0],w[1])]})
    tops={0:0,1:1}
    for w in q["win"]: tops[w[0]]=w[2]; tops[w[1]]=w[3]
    # (front share z | side share), kind of the segment that follows
    loop=[]; wide=[0,.35,.7,.92]
    for z in wide: loop.append(("f",z,"wind" if z<.92 else "post"))
    for a,c2 in zip(marks,marks[1:]):
        g=any(abs(a-w[0])<1e-6 for w in q["win"]); loop.append(("s",a,"side" if g else "post"))
    loop.append(("s",1,"post"))
    for z in wide[::-1]: loop.append(("r",z,"wind"))
    full=[(a,t,1,s) for a,t,s in loop]+[(loop[i][0],loop[i][1],-1,loop[i-1][2]) for i in range(len(loop)-2,0,-1)]
    levels=[0,.05,.3,.55,.8,.93,.972,1]
    def point(kind,t,sg,h):
        w=lerp(wb,wt,h**1.25)
        xf=lerp(fb,ft,h); xr=lerp(rb,rt,h)
        if kind=="s": x=lerp(xf,xr,lerp(t,ease(list(tops.items()),t),h)); z=w
        else:
            z=w*t; x=xf+95*(1-t*t)*(1-.4*h) if kind=="f" else xr-60*(1-t*t)*(1-.4*h)
            z=w*t
        base=min(deck(max(min(x,L-90),-L+90))-6,yr)
        if kind=="s" and t in(0,1): z=w*.975
        # The roof rolls inwards above the gutter instead of ending in an edge.
        roll=max(0,(h-.93)/.07)**2; z*=1-.045*roll; x+=((ft+rt)/2-x)*.035*roll
        return (x,lerp(base,yr,h),sg*z)
    verts=[];faces=[];slots=[];n=len(full)
    for h in levels: verts+=[point(kd,t,sg,h) for kd,t,sg,_ in full]
    for j in range(len(levels)-1):
        for i in range(n):
            l=(i+1)%n; faces.append((j*n+i,j*n+l,(j+1)*n+l,(j+1)*n+i))
            st=full[i][3]
            rear=full[i][0]=="r" or full[l][0]=="r"
            seen=st in("wind","side") and not(q.get("van") and rear and j<2)
            slots.append(1 if j==0 else (2 if seen and j<5 else (0 if j==5 or st!="post" or not(0<i<n) else 0)))
    roof=levels[-1]; cx=(ft+rt)/2; base=(len(levels)-1)*n
    last=base
    for sc,up in ((.965,17),(.91,33),(.81,50),(.65,65),(.42,76),(.18,80)):
        verts+=[(cx+(verts[base+i][0]-cx)*sc,yr+up,verts[base+i][2]*sc) for i in range(n)]
        new=len(verts)-n
        for i in range(n): l=(i+1)%n; faces.append((last+i,last+l,new+l,new+i)); slots.append(0)
        last=new
    faces.append(tuple(last+i for i in range(n))); slots.append(0)
    roofpaint=split if split and not q.get("flip") else q["p"]
    cabin=build(verts,faces,slots,[roofpaint,rubber,glasst])
    # Dark lining behind the painted posts and below the roof.
    b.context.view_layer.objects.active=cabin
    b.ops.object.select_all(action='DESELECT'); cabin.select_set(True)
    b.ops.object.mode_set(mode='EDIT'); b.ops.mesh.select_all(action='SELECT'); b.ops.mesh.normals_make_consistent(inside=False); b.ops.object.mode_set(mode='OBJECT')
    smooth(cabin,42)
    lin=[(p[0]*.0+cx+(p[0]-cx)*.985,p[1]-14,p[2]*.975) for p in verts]
    ff=[f[::-1] for f,s in zip(faces,slots) if s!=2]
    build(lin,ff,[0]*len(ff),["39414a" if not old else "8c6a48"])
    # Cabin floor hides the painted deck, seats, wheel and dashboard.
    floor=[]
    for i in range(12):
        x=lerp(fb-40,rb+60,i/11); floor.append((x,deck(x)+16+(26 if q.get("van") else 8),wb*.90))
    fv=[(x,y,s*z) for x,y,z in floor for s in(-1,1)]
    build(fv,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(11)],[0]*11,[rubber])
    seat="a8794f" if old or k==7 else "4a545b"
    sx=lerp(fb,rb,.40 if not q.get("van") else .24); yb=deck(sx)
    seats=[(sx,-1),(sx,1)]+([] if q.get("van") or k==7 else [(lerp(fb,rb,.72 if k not in(2,5) else .60),-1),(lerp(fb,rb,.72 if k not in(2,5) else .60),1)])
    for x,s in seats:
        h=min(300,(yr-yb)*.52)
        box(x-60,yb+h*.5-10,s*wt*.56,120,h,wt*.72,seat,38); box(x-75,yb+h+62,s*wt*.56,80,120,wt*.34,seat,30)
    if q.get("van"): box(lerp(fb,rb,.34),(yb+yr)/2+8,0,30,yr-yb+4,wt*1.94,"39414a",4)
    dx=fb-250; box(dx+40,deck(dx)+30,0,230,80,wb*1.62,trim,30)
    hub=(sx+390,yb+95,-wt*.56)
    pts=[(hub[0]+60*m.sin(a)*.6,hub[1]+150*m.sin(a),hub[2]+150*m.cos(a)) for a in [m.tau*i/16 for i in range(17)]]
    patch(pts,dark,13); rod(hub,(hub[0]+170,hub[1]-60,hub[2]),22,dark,8); rod((hub[0],hub[1],hub[2]-145),(hub[0],hub[1],hub[2]+145),12,dark,6)
    # Panel gaps, belt line, handles.
    lines=[]
    def gap(bx,tx=None):
        for s in(-1,1): patch([(x,y,s*(side(x,y)-1)) for x,y in [(bx,y0+70+(deck(bx)-y0-85)*i/27) for i in range(28)]],rubber,6)
    ws=q["win"]; doors=[lerp(fb,rb,ws[0][0])+(60 if not q.get("van") else 40)]+[lerp(fb,rb,(ws[i][1]+ws[i+1][0])/2 if i+1<len(ws) else ws[i][1]+.02) for i in range(min(len(ws),2) if k not in(1,3,7) else 1)]
    for x in doors:
        if abs(abs(x)-ax)>425: gap(x)
        else: 
            for s in(-1,1): patch([(x,y,s*(side(x,y)-1)) for y in [lerp(350+m.sqrt(max(0,412**2-(abs(x)-ax)**2))+8,deck(x)-20,i/23) for i in range(24)]],rubber,6)
    for a,c2 in zip(doors,doors[1:]):
        for s in(-1,1): patch([(x,y0+72,s*(side(x,y0+72)-1)) for x in [lerp(a,c2,i/24) for i in range(25)] if abs(abs(x)-ax)>412],rubber,6)
        hx=c2+150 if c2<a else c2-150; hy=lerp(y0,deck(hx),.82)
        for s in(-1,1): (box(hx,hy,s*(side(hx,hy)+1),190,58,8,trim,3),rod((hx-74,hy+6,s*(side(hx,hy)+20)),(hx+74,hy+6,s*(side(hx,hy)+20)),11,chrome,8),[rod((hx+e*70,hy+6,s*(side(hx,hy)-4)),(hx+e*70,hy+6,s*(side(hx,hy)+20)),9,chrome,6) for e in(-1,1)])
    if old or q.get("taxi") or k in(0,2):
        for s in(-1,1): patch([(x,lerp(y0,deck(x),.905),s*(side(x,lerp(y0,deck(x),.905))+1)) for x in [lerp(-L+200,L-200,i/22) for i in range(23)]],chrome,5)
    # Sill guard.
    for s in(-1,1): patch([(x,y0+34,s*(side(x,y0+34)+2)) for x in [lerp(-ax+430,ax-430,i/8) for i in range(9)]],trim if not old else chrome,16 if not q.get("suv") else 34)
    # Hood and boot gaps across the deck.
    # Height of the deck at a share t of the half width, same section as the body.
    def top(x,u): return y0+(deck(x)-y0)*ease([(-w,f) for f,w in SECTION[7:]],-u)
    def across(x):
        pts=[]
        for i in range(-24,25): u=i/24*.86; e=x+(40 if x>0 else -20)*(1-(i/24)**2); pts.append((e,top(e,abs(u))+1,u*width(e)))
        patch(pts,rubber,6)
    if not q.get("van"): across(fb+130)
    if k in(0,4,7): across(rb-70)
    for s in(-1,1): patch([(x,top(x,.86)+1,s*width(x)*.86) for x in [lerp(fb+130,L-170,i/28) for i in range(29)]],rubber,6)
    # Nose and tail.
    yf=deck(L)-0; mid=lerp(y0,yf,.60)
    wf=width(L)-R
    if old:
        for s in(-1,1):
            lathe_x(L-120,mid+60,s*(wf-90),[(0,150),(60,146),(98,128),(108,96),(104,-60)],chrome); lathe_x(L-112,mid+60,s*(wf-90),[(0,160),(56,150),(88,126)],lamp)
            box(-L+20,mid-10,s*(wf-70),60,130,80,red,26); box(-L+16,mid-105,s*(wf-70),60,50,76,amber,18)
        for i in range(5): box(L-6,mid-10+i*26-70,0,26,12,560,chrome,5)
        for e in(-1,1): tube([(e*(L-170),y0+80,-W*.86),(e*(L+38),y0+80,-W*.5),(e*(L+52),y0+80,0),(e*(L+38),y0+80,W*.5),(e*(L-170),y0+80,W*.86)],38,chrome)
    else:
        van=q.get("van"); suv=q.get("suv"); hh=132 if not van else 176; gh=112 if not suv else 176
        def nose(dx,dz,s,at,yaw): return (at[0]+dx*m.cos(yaw)-dz*m.sin(yaw),at[1]+dx*m.sin(yaw)+dz*m.cos(yaw))
        # Grille with fine bars in a bright frame.
        box(L-6,mid+6,0,34,gh,wf*1.02,rubber,16)
        for i in range(gh//19): box(L+9,mid+6-gh/2+14+i*19,0,10,6,wf*.97,"59666a",2)
        for e in(-1,1): box(L+8,mid+6+e*gh/2,0,20,11,wf*1.04,chrome,4)
        rod((L+4,mid+8,0),(L+24,mid+8,0),50,chrome,24); rod((L+20,mid+8,0),(L+28,mid+8,0),38,q["p"],24)
        for s in(-1,1):
            # Dark housing, two chrome bowls with bulbs, indicator at the corner.
            at=(L-30,s*(wf-70)); yaw=s*.34; w=342
            slab(at[0],mid+12,at[1],90,hh+26,w+26,chrome,24,yaw); slab(at[0]+7,mid+12,at[1],90,hh,w,"1d2528",20,yaw)
            for z0,r in((-96,54),(34,54)):
                x,z=nose(38,s*z0,s,at,yaw); lathe_x(x,mid+12,z,[(8,-6),(r*.6,2),(r,20),(r+5,22),(r+5,10)],chrome); lathe_x(x,mid+12,z,[(0,22),(r*.55,17),(r*.86,6)],lamp)
            x,z=nose(10,s*(w/2-34),s,at,yaw); slab(x,mid+12,z,90,hh-14,52,amber,12,yaw)
        # Painted bumpers with a rubber strip and round fog lamps.
        def bumper(e,strip):
            # Runs out of the flanks, follows the corner and crosses the nose.
            y=y0+62; z=lambda x: side(e*x,y)
            half=[(L-430,z(L-430)-75),(L-330,z(L-330)-46),(L-210,z(L-210)-30),(L-90,z(L-90)-34),(L-12,z(L-60)*.80),(L+22,z(L-60)*.52)]
            ps=[(e*x,y,-w) for x,w in half]+[(e*(L+32),y,0)]+[(e*x,y,w) for x,w in half[::-1]]
            fine=[]
            for a,c2 in zip(ps,ps[1:]): fine+=[tuple(lerp(a[n],c2[n],i/5) for n in range(3)) for i in range(5)]
            fine.append(ps[-1])
            for _ in range(3): fine=[fine[0]]+[tuple((fine[i-1][n]+2*fine[i][n]+fine[i+1][n])/4 for n in range(3)) for i in range(1,len(fine)-1)]+[fine[-1]]
            patch(fine,strip,58,14); patch([(x+e*55,yy+6,z*1.02) for x,yy,z in fine[12:-12]],rubber,13,8)
        bumper(1,q["p"] if not(van or suv) else trim); bumper(-1,q["p"] if not(van or suv) else trim)
        for s in(-1,1): lathe_x(L+44,y0+48,s*W*.5,[(40,-20),(42,24),(34,30)],chrome); lathe_x(L+44,y0+48,s*W*.5,[(35,20),(20,30),(0,33)],cream)
        yr0=deck(-L); mr=lerp(y0,yr0,.70)
        tall=130 if k not in(1,2,5,6) else 250
        for s in(-1,1):
            slab(-L+38,mr,s*(wf-76),90,tall+24,(300 if tall<200 else 150)+24,chrome if k in(0,4) else rubber,22,-s*.34); slab(-L+34,mr,s*(wf-76),90,tall,300 if tall<200 else 150,red,20,-s*.34); slab(-L+28,mr-tall*.2,s*(wf-76),88,30,250 if tall<200 else 110,cream if k%2 else amber,8,-s*.34)
        if tall<200: box(-L+4,mr+10,0,24,26,wf*1.1,red if k!=0 else chrome,8)
        for s in(-1,1) if k in(5,7) else (1,): rod((-L-66,y0-22,s*wf*.62),(-L+160,y0-14,s*wf*.62),30,chrome,16)
    py=y0+165 if not old else y0+175
    for e in(-1,1):
        px=e*(L+18)
        box(px,py+(0 if e>0 else 60),0,10,112,500,"f7f6ee",4); box(px+e*3,py+(0 if e>0 else 60),-232,8,108,38,"2a57a5",2)
        text("K · LV %d"%(140+k*37),(px+e*7,py+(0 if e>0 else 60)-32,(200 if e>0 else -190)),86,rubber,e)
    # Rubber around every pane.
    for s in(-1,1):
        for w in q["win"]:
            path=[(w[0],h) for h in(.05,.3,.55,.8,.93)]+[(w[1],h) for h in(.93,.8,.55,.3,.05)]
            patch([(p[0],p[1],p[2]+s*2) for p in(point("s",a,s,h) for a,h in path)],rubber,9)
        patch([(p[0],p[1]+3,p[2]+s*2) for p in(point("s",i/14,s,.955) for i in range(1,14))],chrome if k in(0,3,4) else trim,8)
    for kind in("f",) if q.get("van") else("f","r"):
        path=[(.92,1,h) for h in(.05,.3,.55,.8,.93)]+[(a,1,.93) for a in(.7,.35,0)]+[(a,-1,.93) for a in(.35,.7,.92)]+[(.92,-1,h) for h in(.8,.55,.3,.05)]
        patch([(p[0]+(4 if kind=="f" else -4),p[1],p[2]) for p in(point(kind,a,sg,h) for a,sg,h in path)],rubber,11)
    # Mirrors and wipers.
    mx=lerp(fb,rb,.10)
    for s in(-1,1):
        rod((mx,deck(mx)+20,s*wb*.95),(mx+10,deck(mx)+70,s*(W+40)),16,trim,8); box(mx+10,deck(mx)+96,s*(W+70),96,120,190,q["p"] if not q.get("van") else trim,34); box(mx-40,deck(mx)+96,s*(W+70),8,92,160,"8fa3ab",3)
    for z in(-300,200): 
        a=point("f",abs(z)/wb,1,.03); c3=point("f",abs(z+270)/wb,1,.34); rod((a[0]+14,a[1]+16,z),(c3[0]+12,c3[1]+12,z+270),7,rubber,6)
    if q.get("taxi"):
        box(cx+60,yr+118,0,150,112,420,lamp,26); box(cx+60,yr+60,0,170,16,440,rubber,5)
        for e in(-1,1): text("TAXI",(cx+60+e*77,yr+84,e*150),110,rubber,e)
    if q.get("suv"):
        for s in(-1,1): tube([(ft-140,yr+30,s*wt*.86),(ft-240,yr+100,s*wt*.86),(rt+240,yr+100,s*wt*.86),(rt+110,yr+30,s*wt*.86)],19,chrome)
    if k==2:
        for s in(-1,1): tube([(ft-120,yr+26,s*wt*.86),(ft-200,yr+72,s*wt*.86),(rt+200,yr+72,s*wt*.86),(rt+110,yr+26,s*wt*.86)],15,trim)
        # Holiday luggage on the rack.
        box(-700,yr+170,-150,820,190,520,"8d5a36",50); box(-600,yr+150,270,560,150,260,"b23a30",40)
        for x in(-950,-450): box(x,yr+172,-150,44,198,530,trim,8)
    if q.get("van"):
        for s in(-1,1):
            # Lettering and rules lie on the slanted side wall.
            tilt=m.atan2(wb-wt,yr-yb)
            wall=lambda y: s*(lerp(wb,wt,((y-yb)/(yr-yb))**1.25)+5)
            y=lerp(yb,yr,.42); mx0=lerp(fb,rb,.64)
            text("KIEZKURIER",(mx0-s*790,y-60,wall(y)),290,"2c5b50",0,s); b.context.view_layer.objects.active.rotation_euler.x=m.pi/2-tilt
            for e,c3 in((-170,"d8aa62"),(230,"2c5b50")): patch([(mx0-800,y+e,wall(y+e)),(mx0+800,y+e,wall(y+e))],c3,9)
        for z in(0,): box(rb-14,(yb+yr)/2,z,10,yr-yb-160,8,rubber,1)
    if park: return front_door(k,q,doors[0],doors[1],y0,deck,side,point,sx,yb,wt)
    save("Fahrzeug%d"%k)
    for e in(-1,1):
        for s in(-1,1): wheel_z(0,0,s*(W-118),s,old)
        save("Fahrzeug%d_Achse%d"%(k,0 if e<0 else 1))
    info={"axle":ax,"seat":[sx,yb,-wt*.56],"wheel":hub[0]-sx,"roof":yr,"paint":q["p"],"two":split or ""}
    json.dump(info,open(out+"/Fahrzeug%d.json"%k,"w"))

def lathe_x(x,y,z,prof,c,n=24):
    verts=[];faces=[]
    for j,(r,d) in enumerate(prof):
        for i in range(n):
            a=m.tau*i/n; verts.append((x+d,y+r*m.cos(a),z+r*m.sin(a)))
            if j: k=j*n+i; l=j*n+(i+1)%n; faces.append((k-n,l-n,l,k))
    smooth(build(verts,faces,[0]*len(faces),[c]))
def slab(x,y,z,w,h,d,c,r,yaw):
    box(x,y,z,w,h,d,c,r); b.context.object.rotation_euler.z=-yaw
def text(word,p,size,c,e,s=0):
    """e = +1/-1 reads from the front/rear, otherwise s = side."""
    cu=b.data.curves.new("Schrift","FONT"); cu.body=word; cu.size=size*.001; cu.extrude=.001; cu.resolution_u=2
    o=b.data.objects.new("Schrift",cu); b.context.collection.objects.link(o); o.location=v(*p)
    o.rotation_euler=(m.pi/2,0,(m.pi/2*e) if e else (0 if s>0 else m.pi)); b.context.view_layer.objects.active=o
    finish(o,c)

def egg(p,r,c,n=14):
    b.ops.mesh.primitive_uv_sphere_add(segments=n,ring_count=max(6,n*2//3),radius=.001,location=v(*p)); o=b.context.object; o.scale=(r[0],r[2],r[1]); finish(o,c); smooth(o,60)
# Skin, shirt, hair, lips. 0 short hair, 1 bob, 2 cap and beard, 3 grey with glasses.
PEOPLE=[("c98f6b","3f6f86","3a2a22","a3604f"),("e0ae8c","a5552f","6b3d22","b3524c"),("8f5f42","3d5a45","1e1a19","6e4236"),("d9a888","5a4a6b","a9a6a0","a8695a")]
def driver(k):
    """Upper body, hip at the origin, hands on a wheel 390 mm ahead."""
    skin,shirt,hair,lips=PEOPLE[k]; dark="201a19"
    egg((8,406,0),(100,116,88),skin,24); egg((30,352,0),(72,62,66),skin,18)
    egg((112,392,0),(17,20,12),skin,10); egg((104,404,0),(12,28,9),skin,10)
    for z in(-1,1):
        egg((0,398,z*89),(20,29,10),skin,10)
        egg((90,418,z*35),(14,12,17),"efe9e0",12); egg((101,417,z*34),(5,8,8),dark,8)
        tube([(94,440,z*18),(100,444,z*35),(88,438,z*54)],5 if k!=1 else 3.5,hair if k!=3 else "8a8782")
    tube([(92,356,-24),(101,352,0),(92,356,24)],4.5,lips)
    if k==2:
        egg((36,336,0),(74,52,67),hair,18); tube([(98,368,-28),(107,372,0),(98,368,28)],6,hair)
        egg((-2,446,0),(108,84,95),"2d3f52",22); tube([(60,452,-72),(150,440,-46),(168,436,0),(150,440,46),(60,452,72)],7,"2d3f52"); egg((104,444,0),(62,8,66),"2d3f52",16)
        egg((-38,408,0),(74,70,86),hair,18)
    else:
        egg((-16,436,0),(108,100,95),hair,24); egg((-40,400,0),(72,78,86),hair,18)
        for z in(-1,1): egg((-6,428,z*78),(34,38,16),hair,10)
        if k==1:
            for z in(-1,1): egg((-18,376,z*80),(44,86,22),hair,14)
            egg((-62,372,0),(48,94,80),hair,16); tube([(74,494,-40),(98,474,8),(74,452,66)],13,hair)
        if k==3:
            for z in(-1,1):
                tube([(108+2*m.cos(a),416+19*m.sin(a),z*35+23*m.cos(a)) for a in[m.tau*i/16 for i in range(17)]],2.4,dark); tube([(104,420,z*58),(10,416,z*92)],2.4,dark)
            tube([(112,420,-12),(117,423,0),(112,420,12)],2.4,dark)
    rod((-10,250,0),(4,330,0),48,skin,14)
    lathe(-20,-40,0,[(0,0),(150,0),(168,120),(170,230),(120,290),(56,312),(0,312)],shirt,22); b.context.view_layer.objects.active=None
    tube([(-10+58*m.cos(a),278,58*m.sin(a)) for a in[m.tau*i/16 for i in range(17)]],11,shirt)
    for s in(-1,1):
        tube([(-10,215,s*165),(120,110,s*205),(255,75,s*175)],46,shirt); tube([(250,78,s*176),(372,108,s*134)],30,skin)
        egg((386,112,s*130),(30,34,24),skin,12); tube([(378,128,s*122),(398,142,s*112),(408,128,s*108)],9,skin)
    save("Fahrer%d"%k)

only=sys.argv[1:]==["Fahrer"]
jobs=[] if only else [int(x) for x in sys.argv[1:]] or list(range(8))
for k in jobs:
    car(k)
    if k in PARKED: car(k,True)
if only or 0 in jobs: [driver(k) for k in range(4)]
