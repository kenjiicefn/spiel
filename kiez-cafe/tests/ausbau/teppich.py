"""From projekt: blender -b -t 2 -P ../tests/ausbau/teppich.py"""
import bpy as b
from pathlib import Path
b.ops.wm.read_factory_settings(use_empty=True)
def layer(name,x,y,w,d,h,c):
 b.ops.mesh.primitive_cube_add(size=1, location=(x,y,h))
 o=b.context.object
 o.name=name
 o.dimensions=(w,d,.001)
 b.ops.object.transform_apply(location=False,rotation=False,scale=True)
 m=b.data.materials.get(c)
 if not m:
  m=b.data.materials.new(c)
  m.use_nodes=True
  p=m.node_tree.nodes.get('Principled BSDF')
  p.inputs['Base Color'].default_value=tuple((int(c[j:j+2],16)/255)**2.2 for j in [0,2,4])+(1,)
  p.inputs['Roughness'].default_value=.97
 o.data.materials.append(m)
for i,(c,t) in enumerate([('183C3D',0),('D2AF74',.028),('24524E',.044),('C68A59',.104),('295755',.114)]):
 layer('Wollkante',0,0,2.88-2*t,2.92-2*t,.003+i*.0012,c)
for side in [-1,1]:
 for j in range(19):
  layer('Raute',(j-9)*.135,side*1.275,.038,.038,.009,'BF955A')
  b.context.object.rotation_euler.z=.785398
 for j in range(49):
  layer('Franse',(j-24)*.057,side*1.489,.022,.059,.003,'D0B98A')
out=Path(__file__).parent/'GLB'
out.mkdir(exist_ok=True)
b.ops.export_scene.gltf(filepath=str(out/'Wollteppich.glb'),export_apply=True,export_yup=True)
