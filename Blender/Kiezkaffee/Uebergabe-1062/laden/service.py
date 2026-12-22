"""Blender 4.3, metres. Run from projekt via blender -b -t 2 -P ../tests/laden/service.py."""
import bpy as b
from pathlib import Path
b.ops.wm.read_factory_settings(use_empty=True)
out=Path(__file__).parent/'GLB'
out.mkdir(exist_ok=True)
mats={}
for label,colour,metal,rough in [
 ('Emaille','153d39',.28,.32),('Stahl','b6c3c4',.77,.27),('Messing','d6a959',.72,.24),
 ('Dichtung','142026',.05,.48),('Licht','fff1ca',0,.22),('Anzeige','65ead0',0,.22)]:
 mat=b.data.materials.new(label)
 mat.use_nodes=True
 p=mat.node_tree.nodes.get('Principled BSDF')
 rgba=tuple((int(colour[i:i+2],16)/255)**2.2 for i in [0,2,4])+(1,)
 p.inputs['Base Color'].default_value=rgba
 p.inputs['Metallic'].default_value=metal
 p.inputs['Roughness'].default_value=rough
 if label in ['Licht','Anzeige']:
  p.inputs['Emission Color'].default_value=rgba
  p.inputs['Emission Strength'].default_value=1.6
 mats[label]=mat
def part(name,x,y,z,w,h,d,m,r=.003):
 b.ops.mesh.primitive_cube_add(size=1,location=(x,-z,y))
 o=b.context.object
 o.name=name
 o.dimensions=(w,d,h)
 b.ops.object.transform_apply(location=False,rotation=False,scale=True)
 o.data.materials.append(mats[m])
 mod=o.modifiers.new('Kanten','BEVEL')
 mod.width=min(r,min(w,h,d)*.43)
 mod.segments=3
 o.modifiers.new('Normale','WEIGHTED_NORMAL')
def save(name):
 b.ops.export_scene.gltf(filepath=str(out/(name+'.glb')),export_apply=True,export_yup=True)
 b.ops.object.select_all(action='SELECT')
 b.ops.object.delete()
part('Schacht',-.113,1.61,0,.47,3.22,.64,'Emaille',.018)
part('Rückwand',.126,1.51,0,.014,.85,.58,'Stahl')
for y,h in [(.53,1.06),(2.58,1.28)]:
 part('Verkleidung',.24,y,0,.22,h,.64,'Emaille',.014)
for side in [-1,1]:
 part('Wange',.232,1.5,.303*side,.23,.9,.034,'Stahl')
 part('Führung',.337,1.5,.276*side,.026,.87,.018,'Dichtung')
 part('Rahmen',.361,1.51,.307*side,.028,.94,.033,'Messing')
 part('Schiene',.205,1.5,.266*side,.04,.86,.021,'Stahl')
for y in [1.052,1.955]:
 part('Traverse',.359,y,0,.028,.039,.614,'Messing')
part('Lichtleiste',.29,1.928,0,.076,.014,.51,'Licht')
part('Bedienfeld',.353,2.127,0,.022,.258,.598,'Dichtung',.01)
part('Fach',.354,.584,0,.02,.782,.55,'Stahl',.008)
part('Griff',.382,.881,0,.045,.03,.25,'Messing',.009)
for i in range(9):part('Luftschlitz',.365,.29+i*.029,0,.006,.012,.39,'Dichtung')
save('Speiseaufzug')
part('Tablett',.31,0,0,.352,.032,.525,'Stahl',.01)
for side in [-1,1]:
 part('Reling',.312,.027,.253*side,.348,.037,.016,'Stahl')
for i in range(12):part('Rippen',.17+i*.025,.016,0,.008,.004,.46,'Dichtung')
save('Liftboden')
