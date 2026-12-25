"""Blender 4.3, metres. Run from projekt via blender -b -t 2 -P ../tests/ausbau/galerielift.py."""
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
part('Korpus',0,0,.074,1.02,.92,.238,'Emaille',.024)
part('Innenwand',0,0,-.055,.90,.816,.025,'Dichtung')
for side in [-1,1]:
 part('Wange',.475*side,0,-.132,.071,.896,.19,'Stahl',.009)
 part('Goldleiste',.476*side,0,-.231,.025,.889,.012,'Messing')
 part('Führung',.432*side,0,-.164,.018,.776,.034,'Stahl')
 part('Schiene',.434*side,0,-.196,.012,.766,.028,'Dichtung')
 for i in [-1,1]:
  part('Sicherung',side*.475,.399*i,-.24,.015,.015,.008,'Dichtung')
 part('Traverse',0,.421*side,-.13,.913,.074,.201,'Emaille',.011)
 part('Zierleiste',0,.424*side,-.233,.912,.012,.009,'Messing')
part('Arbeitslicht',0,.378,-.19,.794,.015,.041,'Licht')
for i in range(13):
 part('Lüftung',-.318+i*.053,.29,-.072,.034,.064,.009,'Stahl')
save('Galerielift')
part('Boden',0,0,0,.833,.039,.384,'Stahl',.009)
part('Einlage',0,.02,0,.799,.005,.35,'Dichtung')
part('Griff',0,0,-.194,.539,.012,.011,'Messing')
for i in range(21):
 part('Rippen',-.37+.037*i,.023,0,.014,.002,.315,'Stahl')
for side in [-1,1]:
 part('Reling',side*.407,.038,0,.014,.043,.368,'Stahl')
 part('Gleiter',side*.42,0,.145,.016,.083,.045,'Dichtung')
save('Hubtisch')
# Back-to-back point of sale, active area 710 x 399 mm, centre 333.7 mm.
part('Säule',0,.11,0,.098,.22,.053,'Stahl',.009)
part('Fuß',0,.009,0,.28,.018,.112,'Dichtung',.008)
part('Gehäuse',0,.334,0,.744,.434,.049,'Emaille',.016)
part('Zierkante',0,.334,-.024,.738,.427,.006,'Messing')
part('Blende',0,.334,-.029,.73,.419,.01,'Dichtung')
part('Status',.318,.129,-.035,.029,.003,.002,'Anzeige')
for i in range(24):part('Lüftung',.012*i-.138,.551,0,.006,.002,.023,'Dichtung')
save('Kundenmonitor')
