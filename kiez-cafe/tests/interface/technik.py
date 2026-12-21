import bpy as b, math, sys, os
from math import *
from mathutils import Vector as V
os.chdir(os.path.dirname(os.path.abspath(__file__)))
os.makedirs("GLB", exist_ok=True)
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
mats={}
def mat(c):
 if c in mats:return mats[c]
 m=mats[c]=b.data.materials.new(c)
 m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF').inputs
 m.diffuse_color=p['Base Color'].default_value=tuple((int(c[i:i+2],16)/255)**2.2 for i in [0,2,4])+(1,)
 p['Roughness'].default_value=.22 if c.endswith('+') else .55
 p['Metallic'].default_value=.65 if c.endswith('+') else 0
 return m
def start(n):
 global root,coll,group
 coll=b.data.collections.new(n);s.collection.children.link(coll)
 root=group=b.data.objects.new(n,None);coll.objects.link(root);root.empty_display_size=.1
def obj(n,v,f,c,smooth=True):
 d=b.data.meshes.new(n);d.from_pydata(v,[],f);d.update()
 o=b.data.objects.new(n,d);coll.objects.link(o);o.parent=group
 d.materials.append(mat(c))
 for p in d.polygons:p.use_smooth=smooth
 return o
def grid(n,rows,c,closed=False,smooth=True):
 w=len(rows[0]);f=[]
 for j in range(len(rows)-1):
  for i in range(w if closed else w-1):
   a=j*w+i;z=j*w+(i+1)%w;f.append((a,z,z+w,a+w))
 if closed:f.extend([list(reversed(range(w))),list(range(w*(len(rows)-1),w*len(rows)))])
 return obj(n,sum(rows,[]),f,c,smooth)
def ball(n,pos,r,c,tilt=0):
 x,y,z=pos;a,h,d=r
 return grid(n,[[(x+a*cos(t)*cos(u),y+h*sin(t)*cos(u),z+d*sin(u)+tilt*a*cos(t)*cos(u)) for t in [i*pi/8 for i in range(16)]] for u in [(i-5)*.313 for i in range(11)]],c,True)
def rod(n,a,z,r,c,k=10):
 t=(V(z)-V(a)).normalized();u=t.orthogonal().normalized();v=t.cross(u)
 return grid(n,[[V(p)+r*(cos(i*tau/k)*u+sin(i*tau/k)*v) for i in range(k)] for p in (a,z)],c,True)
def line(n,points,r,c):
 for a,z in zip(points,points[1:]):rod(n,a,z,r,c,7)
def export():
 for o in coll.objects:o.select_set(True)
 b.context.view_layer.objects.active=root
 b.ops.export_scene.gltf(filepath=os.path.abspath('GLB/'+root.name+'.glb'),export_format='GLB',use_selection=True,export_yup=True,export_apply=True)
 b.ops.object.select_all(action='DESELECT')
def box(n,p,d,c,r=.012):
 x,y,z=p;a,h,k=[q/2 for q in d]
 o=grid(n,[[(x+i*a,y+j*h,z+t*k) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]] for t in [-1,1]],c,True,False)
 m=o.modifiers.new('Radius','BEVEL');m.width=r;m.segments=3
 return o
D='18262c';M='9ca9ad+';G='af8955+';W='edece1';K='14191c'
start('Kamerakopf')
box('Schale',(0,0,0),(.228,.295,.18),W,.038)
box('Blende',(0,.149,0),(.218,.026,.173),D,.012)
for y,r,c in [(.161,.069,G),(.174,.062,K),(.186,.054,M),(.194,.05,K),(.203,.039,'274865+')]:
 rod('Objektiv',(0,y-.003,0),(0,y+.012,0),r,c,36)
ball('Linse',(0,.214,0),(.033,.009,.033),'18314d+')
for j in range(10):
 t=tau*j/10;x=.059*cos(t);z=.059*sin(t)
 rod('IR',(x,.184,z),(x,.189,z),.004,K)
for a in [-1,1]:
 for j in range(9):box('Kühlrippe',(a*.114,-.093+j*.014,.02),(.003,.007,.052),D,.001)
 for y in [-.09,.09]:rod('Schraube',(a*.11,y,-.041),(a*.116,y,-.041),.006,M)
ball('Status',(.078,.165,.05),(.009,.009,.009),'64ffc1')
export();root.location.x=-2
start('Scannersäule')
box('Fuß',(0,0,.065),(.24,.62,.13),D,.025)
for a in [-1,1]:
 box('Profil',(0,a*.2,.913),(.091,.082,1.67),M,.017)
 box('Antenne',(0,a*.243,.903),(.048,.011,1.453),K,.005)
 for j in range(8):box('Sender',(a*.047,0,.534+j*.111),(.009,.035,.063),D,.004)
 for j in [-1,1]:rod('Anker',(j*.082,a*.262,.129),(j*.082,a*.262,.137),.014,M)
for z in [.24,.43,1.38,1.61]:box('Steg',(0,0,z),(.067,.443,.041),G,.008)
box('Sensorfeld',(0,0,.944),(.062,.066,1.395),D,.012)
box('Lichtfassung',(0,0,1.694),(.126,.506,.053),K,.014)
export();root.location.x=2
start('Technikschrank')
box('Stahl',(0,0,0),(1.13,.34,.77),D,.023)
for x in [-.52,.52]:
 box('Schiene',(x,-.185,0),(.048,.038,.76),G)
 for j in range(8):rod('Schraube',(x,-.203,-.31+.087*j),(x,-.212,-.31+.087*j),.009,M)
for j in range(3):
 z=-.18+j*.19
 box('Einschub',(0,-.183,z),(.95,.05,.163),'415057+',.009)
 for k in range(16):box('Lüftung',(-.41+k*.022,-.211,z),(.011,.009,.092),K,.002)
 for x in [-.45,.45]:box('Griff',(x,-.23,z),(.023,.055,.121),M,.01)
for j in range(8):box('Patchport',(j*.054,-.212,.01),(.043,.008,.057),K)
export()
