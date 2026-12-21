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
  bevel=o.modifiers.new('Rundung','BEVEL');bevel.width=edge;bevel.segments=3
  o.modifiers.new('Kanten','WEIGHTED_NORMAL')
def box(x,y,z,w,h,d,c,r=.005):
 b.ops.mesh.primitive_cube_add(size=1,location=v(x,y,z))
 o=b.context.object;o.dimensions=(w,d,h)
 b.ops.object.transform_apply(location=False,rotation=False,scale=True)
 skin(o,c,min(r,min(w,h,d)*.42))
def rod(a,d,r,c):
 p,q=Vector(v(*a)),Vector(v(*d))
 b.ops.mesh.primitive_cylinder_add(vertices=24,radius=r,depth=(q-p).length,location=(p+q)/2)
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
# Blender -b -P ../tests/stadt/preisschild.py from projekt
box(0,0,0,.68,.138,.025,green,.01)
for side in [-1,1]:
 box(0,.064*side,.011,.68,.008,.009,gold,.002)
 box(.294*side,.044,-.026,.028,.088,.035,steel)
 rod((.318*side,0,.012),(.318*side,0,.016),.008,gold)
save("preisschild")
