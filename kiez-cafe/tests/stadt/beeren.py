"""Blender 4.3 berry punnet with per-vertex shading and a reusable mesh."""
from pathlib import Path
import random
from mathutils import Euler
exec(Path(__file__).with_name('werk.py').read_text().split('box(0,.01,0,.49')[0])
alternate=os.environ.get("KIEZ_BEEREN")=="2"
rng=random.Random(93 if alternate else 57)
U=rng.uniform
sin,cos=m.sin,m.cos
plum='363654' if alternate else '67223F'
cream='F6DEB0'
box(0,.038,0,.207,.076,.155,plum,.013)
box(0,.078,0,.207,.013,.147,'32112A')
for sign in [-1,1]:
 box(0,.049,sign*.08,.216,.09,.009,plum)
 box(0,.094,sign*.081,.224,.009,.012,cream)
 box(sign*.106,.049,0,.009,.09,.155,plum)
 box(sign*.107,.094,0,.013,.009,.166,cream)
 for j in range(7):
  box(sign*.111,.05,(j-3)*.02,.002,.048,.009,'40152B',0)
 for j in range(3):
  box((.079+j*.009)*sign,.052,.085,.003,.048,.003,cream,0)
box(0,.046,.085,.139,.058,.003,'361B32')
for y in [.019,.073]:box(0,y,.087,.134,.001,.001,gold)
def text(s,x,y,z,size,angle):
 b.ops.object.text_add(location=v(x,y,z),rotation=(angle,0,0))
 o=b.context.object
 o.data.resolution_u=2;o.data.body=s;o.data.align_x='CENTER';o.data.align_y='CENTER';o.data.size=size
 o.data.extrude=.0002
 skin(o,cream)
text('WALDBEEREN',0,.052,.087,.016,m.pi/2)
text('K I E Z    /    500 g',0,.032,.087,.009,m.pi/2)
verts=[];faces=[];colors=[]
def add(p,c,k):
 verts.append(v(*p));colors.append(tuple((min(255,a*k)/255)**2.2 for a in bytes.fromhex(c))+(1.,))
def ball(center,radii,c,rot,n=10,l=6,shape=0):
 start=len(verts)
 for i in range(l+1):
  a=m.pi*(i/l-.5)
  h=sin(a)
  for j in range(n):
   t=m.tau*j/n
   rad=cos(a)*(1+shape*h)*(1+.025*sin(5*t+a))
   p=Vector((rad*cos(t)*radii[0],h*radii[1],rad*sin(t)*radii[2]))
   add(center+rot@p,c,(.83+.18*h)*U(.92,1.08))
 for i in range(l):
  for j in range(n):
   a=start+i*n+j;d=start+i*n+(j+1)%n
   faces.append((a,a+n,d+n,d))
def fruit(x,y,z,kind):
 p=Vector((x,y,z))
 R=Euler((U(-.84,.84),U(0,6),U(-.63,.63))).to_matrix()
 r=U(.016,.019)
 if kind==0:
  ball(p,(r,r*1.25,r*.92),rng.choice(['EB3031','DD1521','F24329']),R,16,10,.26)
  for i in range(4):
   h=-.62+i*.37
   for j in range(9):
    t=(j+i*.5)*m.tau/9
    d=r*(1-h*h)**.5*(1+.26*h)*.99
    q=p+R@Vector((d*cos(t),1.25*r*h,.92*d*sin(t)))
    ball(q,(.00084,.00135,.00084),'FDC66B',R,4,2)
  for j in range(6):
   t=m.tau*j/6
   a=Vector((cos(t),0,sin(t)))
   b1=Vector((-sin(t),0,cos(t)))
   k=len(verts)
   for u,w,h in [(0,0,1.32),(.45,-.22,1.15),(.95,0,.82),(.45,.22,1.15),(.5,0,1.21)]:
    add(p+R@((a*u+b1*w+Vector((0,h,0)))*r),'639A30',U(.68,1.24))
   for n in range(4):
    f=(k+n,k+(n+1)%4,k+4)
    faces.append(f)
 elif kind==1:
  ball(p,(r,r*.9,r),rng.choice(['415585','536794','334570']),R,12,8)
  for j in range(5):
   t=m.tau*j/5
   ball(p+R@Vector((.003*cos(t),r*.89,.003*sin(t))),(.002,.0016,.002),'20213A',R,5,3)
 else:
  for i,count in enumerate([5,8,9,7,3]):
   for j in range(count):
    t=m.tau*(j+.5*i)/count
    d=r*[.46,.75,.80,.62,.27][i]
    q=p+R@Vector((d*cos(t),r*(i-2)*.423,d*sin(t)))
    ball(q,(.0056,.0054,.0056),rng.choice(['C91044','EB2958','AC103A']),R,6,4)
mix=[0,1,2,1,0,2,0,1,1,2,1,1,2,0,1,0,2,1,1,0]
if alternate:rng.shuffle(mix)
for row in range(4):
 for col in range(5):
  fruit((col-2)*.04+U(-.002,.002),U(.095,.106),(row-1.5)*.037,mix[row*5+col])
for x,z,k in [(-.06,.035,1),(.021,.013,0),(.061,-.036,2),(-.019,-.034,1)]:
 fruit(-x if alternate else x,.129,z,(k+1)%3 if alternate else k)
mesh=b.data.meshes.new("Fruchtfleisch")
mesh.from_pydata(verts,[],faces)
mesh.update()
attr=mesh.color_attributes.new(name="Color",type='FLOAT_COLOR',domain='POINT')
for i,c in enumerate(colors):attr.data[i].color=c
import bmesh
bm=bmesh.new();bm.from_mesh(mesh)
bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=.000001)
bm.to_mesh(mesh);bm.free()
assert not mesh.validate()
for f in mesh.polygons:f.use_smooth=True
o=b.data.objects.new("Beeren",mesh)
b.context.collection.objects.link(o)
mat=b.data.materials.new('Beeren')
mat.use_nodes=True
nodes=mat.node_tree.nodes
node=nodes.new('ShaderNodeVertexColor');node.layer_name='Color'
shader=nodes.get('Principled BSDF')
mat.node_tree.links.new(node.outputs['Color'],shader.inputs['Base Color'])
shader.inputs['Roughness'].default_value=.41
mesh.materials.append(mat)
b.context.view_layer.objects.active=o
o.select_set(True)
save('ware7b' if alternate else 'ware7')
