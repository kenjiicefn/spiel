# Title lettering for the Steam pictures, built and rendered in Blender.
# python -B steam_logo.py <out.png> <width> <height> <samples> [tasse]   (tasse: only the cup, for the icon)
import bpy,sys,math,os
out,W,H,N=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4])
HERE=os.path.dirname(os.path.abspath(__file__))
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
def rgb(h): return tuple(((int(h[i:i+2],16)/255)**2.2) for i in (0,2,4))+(1,)
def mat(name,h,rough=.35,metal=0.,coat=0.):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value=rgb(h); b.inputs["Roughness"].default_value=rough; b.inputs["Metallic"].default_value=metal
    b.inputs["Coat Weight"].default_value=coat
    return m
cream=mat("Emaille","ffe9c4",.3,0,.6); green=mat("Tannengruen","0f4a3c",.4,0,.3); gold=mat("Messing","d9a24a",.25,1.)
coffee=mat("Kaffee","2a1006",.3); red=mat("Markise","d9472f",.35,0,.4)
# Outlines of the letters, united first so that grown letters stay clean.
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from shapely.geometry import Polygon
from shapely.ops import unary_union
from shapely import affinity
font=TTFont(os.path.join(HERE,"../../projekt/fonts/fredoka.ttf"))
def letters(t,size):
    gs=font.getGlyphSet(); cmap=font.getBestCmap(); k=size/font["head"].unitsPerEm; x=0; out=[]
    for ch in t:
        g=cmap[ord(ch)]; pen=DecomposingRecordingPen(gs); gs[g].draw(pen); loops=[]; cur=[]
        for op,a in pen.value:
            if op=="moveTo": cur=[a[0]]
            elif op=="lineTo": cur.append(a[0])
            elif op=="qCurveTo":
                a=list(a)
                if a[-1] is None: a=a[:-1]+[((a[0][0]+a[-2][0])/2,(a[0][1]+a[-2][1])/2)]
                q=cur[-1] if cur else a[-1]
                for n in range(len(a)-1):
                    c=a[n]; e=a[-1] if n==len(a)-2 else ((a[n][0]+a[n+1][0])/2,(a[n][1]+a[n+1][1])/2)
                    for z in range(1,13):
                        u=z/12; cur.append(tuple((1-u)**2*q[d]+2*u*(1-u)*c[d]+u*u*e[d] for d in (0,1)))
                    q=e
            elif op in("closePath","endPath"): loops.append(cur)
        def area(l): return sum(l[i-1][0]*l[i][1]-l[i][0]*l[i-1][1] for i in range(len(l)))/2
        solid=unary_union([Polygon(l).buffer(0) for l in loops if area(l)<0]); holes=[Polygon(l).buffer(0) for l in loops if area(l)>0]
        if holes: solid=solid.difference(unary_union(holes))
        out.append(affinity.translate(affinity.scale(solid,k,k,origin=(0,0)),x,0)); x+=font["hmtx"][g][0]*k+.05
    return out
def word(t,x,y,size):
    parts=[]
    shapes=letters(t,size)
    # Green body under the whole word, cream face on every letter.
    for group,grow,depth,m,z in (([unary_union([l.buffer(.085) for l in shapes])],0,.15,green,-.06),(shapes,-.012,.06,cream,.16)):
        c=bpy.data.curves.new(t,"CURVE"); c.dimensions="2D"; c.fill_mode="BOTH"; c.extrude=depth; c.bevel_depth=.02; c.bevel_resolution=4
        for g in group:
            g=g.buffer(grow) if grow else g
            for poly in (g.geoms if hasattr(g,"geoms") else [g]):
                for ring in [poly.exterior]+list(poly.interiors):
                    pts=list(ring.coords)[:-1]; sp=c.splines.new("POLY"); sp.points.add(len(pts)-1); sp.use_cyclic_u=True
                    for q,v in zip(sp.points,pts): q.co=(v[0],v[1],0,1)
        o=bpy.data.objects.new(t,c); sc.collection.objects.link(o); o.data.materials.append(m); o.location=(x,y,z); parts.append(o)
    return parts
a=word("Kiez",0,1.27,1.75); b=word("kaffee",0,0,1.5)
bpy.context.view_layer.update()
def width(o): xs=[v[0] for v in o.bound_box]; return max(xs),min(xs)
wa=width(a[0])[0]; wb=width(b[0])[0]
# Cup beside the upper word, seen a little from above.
def lathe(pts,m,at,seg=96):
    v=[];f=[]
    for r,z in pts:
        for k in range(seg):
            t=k*math.tau/seg; v.append((r*math.cos(t),z,-r*math.sin(t)))
    for i in range(len(pts)-1):
        for k in range(seg):
            f.append((i*seg+k,i*seg+(k+1)%seg,(i+1)*seg+(k+1)%seg,(i+1)*seg+k))
    me=bpy.data.meshes.new("x"); me.from_pydata(v,[],f); me.update()
    for p in me.polygons: p.use_smooth=True
    o=bpy.data.objects.new("x",me); sc.collection.objects.link(o); me.materials.append(m); o.location=at; return o
cx=(wa+wb)/2+.1; cy=1.44
cup=bpy.data.objects.new("Tasse",None); sc.collection.objects.link(cup); cup.location=(cx,cy,.1); cup.rotation_euler=(math.radians(24),0,math.radians(-7))
S=.92
parts=[lathe([(0,0),(.26,0),(.3,.03),(.47,.3),(.52,.58),(.525,.62),(.5,.63),(.49,.58),(.45,.33),(.27,.07),(0,.06)],cream,(0,0,0)),
 lathe([(0,.5),(.478,.5)],coffee,(0,0,0)),
 lathe([(.505,.43),(.522,.43),(.53,.5),(.512,.5)],red,(0,0,0)),
 lathe([(0,-.07),(.4,-.07),(.78,.0),(.8,.02),(.77,.03),(.4,-.03),(0,-.03)],green,(0,0,0)),
 lathe([(.775,.018),(.79,.045),(.81,.02),(.79,-.004),(.775,.018)],gold,(0,0,0))]
def tube(pts,r,m,taper=False):
    c=bpy.data.curves.new("t","CURVE"); c.dimensions="3D"; s=c.splines.new("BEZIER"); s.bezier_points.add(len(pts)-1)
    for p,q in zip(s.bezier_points,pts):
        p.co=q; p.handle_left_type=p.handle_right_type="AUTO"
    if taper:
        for i,p in enumerate(s.bezier_points): p.radius=math.sin(math.pi*(i+.35)/(len(pts)-.3))
    c.bevel_depth=r; c.bevel_resolution=8; c.resolution_u=24; c.use_fill_caps=True
    o=bpy.data.objects.new("t",c); sc.collection.objects.link(o); c.materials.append(m); return o
parts.append(tube([(.46,.48,0),(.72,.5,0),(.78,.3,0),(.62,.16,0),(.4,.16,0)],.055,cream))
for dx,h in ((-.2,.62),(.05,.8),(.28,.56)):
    parts.append(tube([(dx,.72,0),(dx+.1,.72+h*.3,0),(dx-.07,.72+h*.66,0),(dx+.05,.72+h,0)],.05,cream,True))
for o in parts: o.parent=cup
cup.scale=(S,S,S)
bpy.context.view_layer.update()
if sys.argv[5:]==["tasse"]:
    for o in a+b: bpy.data.objects.remove(o)
# Camera fits everything.
pts=[o.matrix_world@__import__("mathutils").Vector(c) for o in sc.objects if o.type in("MESH","CURVE") for c in o.bound_box]
x0,x1=min(p.x for p in pts),max(p.x for p in pts); y0,y1=min(p.y for p in pts),max(p.y for p in pts)
cam=bpy.data.cameras.new("c"); cam.type="ORTHO"; co=bpy.data.objects.new("c",cam); sc.collection.objects.link(co)
m=1.2 if sys.argv[5:]==["tasse"] else 1.07; cam.ortho_scale=max((x1-x0)*m,(y1-y0)*m*W/H) if W>=H else max((y1-y0)*m,(x1-x0)*m*H/W)
tilt=math.radians(9); co.location=((x0+x1)/2,(y0+y1)/2-10*math.sin(tilt)-.02,10*math.cos(tilt)); co.rotation_euler=(tilt,0,0); sc.camera=co
def light(loc,e,size,col):
    l=bpy.data.lights.new("l","AREA"); l.energy=e; l.size=size; l.color=col; o=bpy.data.objects.new("l",l); sc.collection.objects.link(o); o.location=loc
    o.rotation_euler=(__import__("mathutils").Vector((2,1,0))-o.location).to_track_quat("-Z","Y").to_euler()
light((-2,5,6),330,3,(1,.93,.82)); light((7,-2,5),110,4,(1,.75,.5)); light((2,1,9),60,6,(.9,.95,1))
w=bpy.data.worlds.new("w"); sc.world=w; w.use_nodes=True; w.node_tree.nodes["Background"].inputs[0].default_value=(.75,.78,.85,1); w.node_tree.nodes["Background"].inputs[1].default_value=.55
sc.render.engine="CYCLES"; sc.cycles.samples=N; sc.cycles.use_denoising=True; sc.render.film_transparent=True
sc.view_settings.view_transform="Standard"
sc.render.resolution_x=W; sc.render.resolution_y=H; sc.render.image_settings.file_format="PNG"; sc.render.image_settings.color_mode="RGBA"; sc.render.filepath=out
bpy.ops.render.render(write_still=True)
