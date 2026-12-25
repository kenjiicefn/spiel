"""Generate UV-mapped Blender contact planes for the original furniture footprints."""
from pathlib import Path
import bpy
out=Path(__file__).parent/'GLB'
out.mkdir(exist_ok=True)
for k,w,d,z in [*((k,.98,.89,0) for k in range(7)),(8,1.79,1.18,0),(9,2.44,1.18,-.2945)]:
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.mesh.primitive_plane_add(size=1,location=(0,-z,.004))
 obj=bpy.context.object
 obj.name='Kontakt'
 obj.dimensions=(w,d,0)
 bpy.ops.object.transform_apply(location=True,rotation=False,scale=True)
 bpy.ops.export_scene.gltf(filepath=str(out/f'Kontakt{k}.glb'),export_yup=True)
