"""Round shop emblem with six raised motifs. Blender 4.3, millimetres.
Run: KIEZ_OUT=/tmp/barista python zeichen.py, then zeichen_import.gd in Godot."""
import sys, os
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","produkte"))
from formen import *

def ring(cx,cy,rx,ry,n=40,start=0,end=m.tau):
    k=n if end-start>=m.tau else n+1
    return [(cx+rx*m.cos(start+(end-start)*i/n),cy+ry*m.sin(start+(end-start)*i/n)) for i in range(k)]
def stroke(points,w):
    left,right=[],[]
    for i,p in enumerate(points):
        a,c=points[max(0,i-1)],points[min(len(points)-1,i+1)]
        d=m.hypot(c[0]-a[0],c[1]-a[1])
        nx,ny=-(c[1]-a[1])/d*w/2,(c[0]-a[0])/d*w/2
        taper=1 if 0<i<len(points)-1 else .45
        left.append((p[0]+nx*taper,p[1]+ny*taper))
        right.append((p[0]-nx*taper,p[1]-ny*taper))
    return left+right[::-1]
def turn(shape,a):
    return [(x*m.cos(a)-y*m.sin(a),x*m.sin(a)+y*m.cos(a)) for x,y in shape]

# Every motif is a list of outlines, an outline inside another one is a hole.
# Bowl from right rim over the foot to the left rim, mirrored profile.
wall=[(.47-.22*(k/10)**2.6,.2-.6*k/10) for k in range(11)]
cup=[(x-.11,y) for x,y in wall]+[(-x-.11,y) for x,y in wall[::-1]]
steam=[stroke([(x+.07*m.sin(t*.8),.34+t*.055) for t in range(9)],.085) for x in (-.36,-.11,.14)]
tasse=[cup,stroke(ring(.34,-.02,.25,.17,24,-1.45,1.5),.1),stroke([(-.68,-.53),(-.4,-.55),(-.1,-.555),(.18,-.55),(.46,-.53)],.1)]+steam
half=[(.055+.09*m.sin(t*m.pi/9),.72-1.44*t/18) for t in range(19)]
def side(sign):
    seam=[(sign*.05+.1*m.sin(t*m.tau/18),.70-1.4*t/18) for t in range(19)]
    return seam+[(sign*.54*m.sin(a),-.76*m.cos(a)) for a in [m.pi*(i+1)/25 for i in range(24)]]
bohne=[turn(side(1),-.5),turn(side(-1),-.5)]
def wedge(a,b_):
    # One layer of the crescent, thick in the middle.
    outer=[(.78*m.sin(t),-.38+.86*m.cos(t)) for t in [a+(b_-a)*i/8 for i in range(9)]]
    inner=[(.46*m.sin(t)*(1+.5*abs(t)/1.72),-.56+.52*m.cos(t)) for t in [b_+(a-b_)*i/8 for i in range(9)]]
    return outer+inner
cuts=[-1.72,-1.1,-.42,.42,1.1,1.72]
croissant=[wedge(cuts[i]+.045,cuts[i+1]-.045) for i in range(5)]
def leaf(sign):
    edge=[(sign*.46*m.sin(m.pi*t/20)**.85,-.62+1.38*t/20) for t in range(1,20)]
    return [(sign*.035,-.56)]+edge+[(sign*.03,.66)]
blatt=[turn(leaf(1),-.45),turn(leaf(-1),-.45),turn(stroke([(0,-.62),(0,-.84)],.09),-.45)]
stern=[[((.78 if i%2==0 else .36)*m.sin(m.pi*i/5),(.78 if i%2==0 else .36)*m.cos(m.pi*i/5)-.04) for i in range(10)]]
herz=[[(.046*16*m.sin(t)**3,.046*(13*m.cos(t)-5*m.cos(2*t)-2*m.cos(3*t)-m.cos(4*t))+.08) for t in [m.tau*i/48 for i in range(48)]]]
motifs=dict(Tasse=tasse,Bohne=bohne,Croissant=croissant,Blatt=blatt,Stern=stern,Herz=herz)

def join(name):
    parts=[o for o in b.context.scene.objects if o.get("neu",1)==1]
    b.ops.object.select_all(action='DESELECT')
    for o in parts: o.select_set(True)
    b.context.view_layer.objects.active=parts[0]
    b.ops.object.convert(target='MESH')
    if len(parts)>1: b.ops.object.join()
    o=b.context.object
    b.ops.object.transform_apply(location=True,rotation=True,scale=True)
    o.name=name
    o.data.name=name
    o["neu"]=0

R=300
def disc(z,h,r,c,bevel):
    b.ops.mesh.primitive_cylinder_add(vertices=72,radius=r*.001,depth=h*.001,location=v(0,0,z))
    o=b.context.object
    o.rotation_euler.x=m.pi/2
    finish(o,c,bevel)
disc(16,32,R,"123b34",5)
b.ops.mesh.primitive_torus_add(major_segments=72,minor_segments=12,major_radius=.001*(R-9),minor_radius=.013,location=v(0,0,31),rotation=(m.pi/2,0,0))
finish(b.context.object,gold)
for i in range(4):
    a=m.pi/4+i*m.pi/2
    rod((238*m.cos(a),238*m.sin(a),30),(238*m.cos(a),238*m.sin(a),38),8,gold,16)
for x in (-150,150): rod((x,0,-40),(x,0,4),13,ink,16)
join("Scheibe")
for name,shapes in motifs.items():
    curve=b.data.curves.new(name,'CURVE')
    curve.dimensions='2D'
    curve.fill_mode='BOTH'
    curve.extrude=.007
    curve.bevel_depth=.0028
    curve.bevel_resolution=2
    for shape in shapes:
        spline=curve.splines.new('POLY')
        spline.points.add(len(shape)-1)
        for p,(x,y) in zip(spline.points,shape): p.co=(x*.205,y*.205,0,1)
        spline.use_cyclic_u=True
    o=b.data.objects.new(name,curve)
    b.context.collection.objects.link(o)
    o.rotation_euler.x=m.pi/2
    o.location=v(0,0,40)
    finish(o,ivory)
    join(name)
b.ops.object.select_all(action='SELECT')
b.ops.export_scene.gltf(filepath=out+"/Zeichen.glb",export_format='GLB',use_selection=True,export_apply=True)

# The same outlines as a white atlas for the office pages.
from PIL import Image, ImageDraw
side_px=512
atlas=Image.new("L",(side_px*6,side_px),0)
for i,shapes in enumerate(motifs.values()):
    d=ImageDraw.Draw(atlas)
    for shape in shapes: d.polygon([((i+.5+x*.5)*side_px,(.5-y*.5)*side_px) for x,y in shape],fill=255)
atlas=atlas.resize((96*6,96),Image.LANCZOS)
final=Image.new("RGBA",atlas.size,(255,255,255,0))
final.putalpha(atlas)
final.save(out+"/Zeichen.png")
