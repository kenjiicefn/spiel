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
# Then run godot --headless --script ../tests/interface/transport_import.gd
box(0,.84,0,1.34,1.36,1.04,dark,.025)
for i in range(7):
 box((i-3)*.19,1.53,0,.187,.05,1.05,'C98E59')
for s in [-1,1]:
 for j in range(7):
  c=['B87643','CF9059','BF804C'][j%3]
  box(0,.27+j*.19,.525*s,1.34,.185,.032,c)
  box(.671*s,.27+j*.19,0,.028,.185,1.04,c)
 for y in [.21,1.48]:
  box(0,y,.553*s,1.405,.125,.043,oak)
  box(.688*s,y,0,.046,.125,1.1,oak)
 for x in [-.48,.48]:
  box(x,.84,.581*s,.065,1.41,.016,green)
  box(x,1.56,0,.066,.016,1.17,green)
  box(x,.66,.598*s,.082,.116,.02,steel)
  box(x,.66,.611*s,.052,.059,.009,dark)
 for t in [-1,1]:
  for y in [.21,1.48]:
   box(.625*t,y,.58*s,.155,.13,.014,steel)
   box(.714*t,y,.5*s,.014,.13,.16,steel)
   for x in [.58,.665]:rod((x*t,y,.585*s),(x*t,y,.596*s),.016,dark)
 box(.69*s,.94,0,.04,.235,.425,steel,.02)
 box(.714*s,.94,0,.016,.17,.36,dark)
 rod((.734*s,.97,-.166),(.734*s,.97,.166),.032,steel)
 box(0,.96,.55*s,.51,.33,.018,white)
 box(0,1.058,.565*s,.43,.06,.014,green)
 for j in range(17):
  box((j-8)*.024,.903,.565*s,.009 if j%3 else .018,.11,.012,dark)
for x in [-.55,0,.55]:
 box(x,.082,0,.19,.16,1.11,oak)
save('transport')
