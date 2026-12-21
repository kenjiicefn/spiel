"""Blender 4.3: blender -b -t 2 -P ../tests/npc/loeffel.py"""
import bpy, math
from pathlib import Path
bpy.ops.wm.read_factory_settings(use_empty=True)
# Cross sections along a pressed steel spoon, in millimetres.
sections=[(-59,0.6,8,0),(-57,7,8,2),(-52,12,8,4),(-44,14,8,5),
 (-36,13,8,4),(-28,9,8,2),(-21,4,8,0),(-15,3,7,0),
 (0,3,5,0),(26,4,3,0),(49,6,3,0),(56,5,3,0),(59,.6,3,0)]
verts=[]
faces=[]
for j,(x,w,h,d) in enumerate(sections):
 for k in range(13):
  u=(k-6)/6
  verts.append((x*.001,w*u*.001,(h-d*(1-u*u))*.001))
  a=len(verts)-1
  if j and k: faces.append((a-14,a-1,a,a-13))
mesh=bpy.data.meshes.new("Besteck")
mesh.from_pydata(verts,[],faces)
mesh.update()
obj=bpy.data.objects.new("Mokkalöffel",mesh)
bpy.context.collection.objects.link(obj)
bpy.context.view_layer.objects.active=obj
obj.select_set(True)
bpy.ops.object.shade_smooth()
uv=mesh.uv_layers.new()
for loop in mesh.loops:
 i=loop.vertex_index
 uv.data[loop.index].uv=(i//13/12,i%13/12)
obj.modifiers.new('Politur','SUBSURF').levels=2
obj.modifiers.new('Stahl','SOLIDIFY').thickness=.0016
edge=obj.modifiers.new('Rand','BEVEL')
edge.width=.00065
edge.segments=2
mat=bpy.data.materials.new('Edelstahl')
mat.use_nodes=True
p=mat.node_tree.nodes.get('Principled BSDF')
p.inputs['Base Color'].default_value=(.65,.69,.74,1)
p.inputs['Metallic'].default_value=.82
p.inputs['Roughness'].default_value=.23
obj.data.materials.append(mat)
out=Path(__file__).parent/'GLB'
out.mkdir(exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(out/'Loeffel.glb'),export_apply=True,export_yup=True)
