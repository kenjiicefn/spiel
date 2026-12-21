"""Blender 4.3, run from projekt. Coordinates in metres, Y up, Z facing shopper."""
import bpy as b,math as m,os
from mathutils import Vector
b.ops.wm.read_factory_settings(use_empty=True)
out=os.environ.get('KIEZ_OUT','/tmp/kiezwerk')
os.makedirs(out,exist_ok=True)
mats={}
def v(x,y,z):return (x,-z,y)
def skin(o,c,edge=0):
 if c not in mats:
  mat=b.data.materials.new(c)
  mat.use_nodes=True
  shader=mat.node_tree.nodes.get('Principled BSDF')
  shader.inputs['Base Color'].default_value=tuple((a/255)**2.2 for a in bytes.fromhex(c))+(1,)
  shader.inputs['Metallic'].default_value=.67 if c in [gold,steel] else .06
  shader.inputs['Roughness'].default_value=.28 if c in [gold,steel,glass] else .53
  mats[c]=mat
 o.data.materials.append(mats[c])
 if edge:
  bevel=o.modifiers.new('Rundung','BEVEL');bevel.width=edge;bevel.segments=2
  o.modifiers.new('Kanten','WEIGHTED_NORMAL')
def box(x,y,z,w,h,d,c,r=.005):
 b.ops.mesh.primitive_cube_add(size=1,location=v(x,y,z))
 o=b.context.object;o.dimensions=(w,d,h)
 b.ops.object.transform_apply(location=False,rotation=False,scale=True)
 skin(o,c,min(r,min(w,h,d)*.42))
def rod(a,d,r,c):
 p,q=Vector(v(*a)),Vector(v(*d))
 b.ops.mesh.primitive_cylinder_add(vertices=12,radius=r,depth=(q-p).length,location=(p+q)/2)
 o=b.context.object;o.rotation_euler=(q-p).to_track_quat('Z','Y').to_euler()
 skin(o,c,r*.12)
def save(name):
 b.ops.object.select_all(action="SELECT");b.ops.object.convert(target="MESH");b.ops.object.join()
 b.context.scene.cursor.location=(0,0,0);b.ops.object.origin_set(type="ORIGIN_CURSOR")
 b.ops.object.mode_set(mode="EDIT");b.ops.mesh.select_all(action="SELECT");b.ops.uv.smart_project(island_margin=.003);b.ops.object.mode_set(mode="OBJECT")
 b.ops.export_scene.gltf(filepath=out+'/'+name+'.glb',export_format='GLB',export_apply=True,export_yup=True)
 b.ops.object.select_all(action='SELECT');b.ops.object.delete()
gold,steel,glass='D6A75A','B1BCBA','243C45'
dark,green,oak,white,red='1F2629','14504B','A8643C','F3EEE0','CC512C'
# Convert with ../tests/npc/geschirr_import.gd after export.
def lathe(profile,c):
 n=40
 pts=[v(max(r,.01)*.001*m.cos(k*m.tau/n),h*.001,max(r,.01)*.001*m.sin(k*m.tau/n)) for r,h in profile for k in range(n)]
 faces=[]
 for j in range(len(profile)-1):
  for k in range(n):
   a=j*n+k;d=j*n+(k+1)%n
   faces.append((a+n,d+n,d,a))
 mesh=b.data.meshes.new("Porzellan");mesh.from_pydata(pts,[],faces);mesh.update()
 o=b.data.objects.new("Drehprofil",mesh);b.context.collection.objects.link(o)
 for poly in mesh.polygons:poly.use_smooth=True
 skin(o,c)
def spoon():
 rod((.067,.021,-.085),(.067,.021,.036),.003,steel)
 for y in [.021]:
  b.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,location=v(.067,y,.049))
  o=b.context.object;o.dimensions=(.023,.005,.037);skin(o,steel)
for kind in ['teller','kaffee','shake','eis']:
 lathe([(0,2),(44,2),(45,0),(50,0),(52,3),(80,6),(112,15),(115,18),(114,20),(110,20),(83,12),(69,10),(0,10)],white)
 lathe([(103,18),(105,18.6)],green)
 if kind=='teller':
  for k in range(13):
   b.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=.002+k%3*.0008,location=v(.052*m.cos(k*2.35),.013,.044*m.sin(k*2.35)))
   skin(b.context.object,'AB652A' if k%2 else '71381F')
  box(.067,.021,-.03,.012,.005,.116,steel,.002)
  box(.067,.021,.038,.024,.004,.024,steel,.002)
  for k in range(4):box(.058+.006*k,.021,.064,.003,.003,.033,steel,.001)
 elif kind=='kaffee':
  lathe([(0,10),(28,10),(35,18),(43,38),(46,78),(44,80),(42,79),(39,40),(31,24),(0,20)],green)
  lathe([(0,22),(29,25),(33,29)],'5E301A')
  lathe([(46,74),(46,76)],gold)
  arc=[(-.041-.028*m.sin(k*m.pi/12),.051+.021*m.cos(k*m.pi/12),0) for k in range(13)]
  for a,d in zip(arc,arc[1:]): rod(a,d,.005,green)
  spoon()
 else:
  h=157 if kind=='shake' else 83
  lathe([(0,10),(34,10),(36,14),(24,24),(48,h),(45,h+1),(21,26),(0,22)],'93C7C4')
  lathe([(0,24),(22,28),(24,31)],'D1A379')
  if kind=='shake':rod((0,.03,0),(-.052,.215,0),.004,red)
  else:spoon()
 save(kind)
