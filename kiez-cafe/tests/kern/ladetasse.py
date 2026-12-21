"""Aus kiez-cafe/projekt mit blender -b -t 2 -P ../tests/kern/ladetasse.py ausführen.
Die Latte stammt aus der Blender-Übergabe, GLB/01-Latte.glb.
"""
from pathlib import Path
import bpy as b
from mathutils import Vector
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
source=Path(__file__).resolve().parent
b.ops.import_scene.gltf(filepath=str(source/'latte.glb'))
s.world=b.data.worlds.new('Studio')
s.world.color=(.52,.47,.42)
for pos,energy,color in [((-.3,-.24,.54),6,(1,.89,.73)),((.21,.38,.27),4,(1,.94,.85))]:
    b.ops.object.light_add(type='AREA',location=pos)
    light=b.context.object
    light.data.energy=energy
    light.data.size=.37
    light.data.color=color
    light.rotation_euler=(-light.location).to_track_quat('-Z','Y').to_euler()
b.ops.object.camera_add(location=(.16,-.16,.63))
s.camera=b.context.object
s.camera.rotation_euler=(Vector((0,0,.043))-s.camera.location).to_track_quat('-Z','Y').to_euler()
s.camera.data.type='ORTHO'
s.camera.data.ortho_scale=.294
s.render.film_transparent=True
s.render.engine='CYCLES'
s.cycles.samples=10
s.cycles.max_bounces=3
s.cycles.use_denoising=False
s.render.resolution_x=s.render.resolution_y=640
s.render.filepath=str(source.parent.parent/'projekt/kern/ladetasse.png')
b.ops.render.render(write_still=True)
