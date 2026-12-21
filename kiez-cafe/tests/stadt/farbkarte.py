"""From projekt run blender -b -P ../tests/stadt/farbkarte.py
then godot --headless --script ../tests/stadt/farbkarte_import.gd."""
from pathlib import Path
exec(Path(__file__).with_name('werk.py').read_text().split('box(0,.01,0,.49')[0])
# Low sample rail with five inset enamel swatches. Faces local -Z.
box(0,0,0,1.255,.29,.061,'153C37',.014)
for side in [-1,1]:
 box(side*.538,-.125,.043,.039,.159,.05,steel,.003)
 box(side*.538,-.194,.065,.114,.017,.155,steel)
 box(side*.607,0,-.031,.012,.248,.006,gold)
 rod((side*.579,.095,-.032),(side*.579,.095,-.036),.009,gold)
box(0,-.049,-.031,1.07,.004,.004,gold)
for i,c in enumerate(['F1EADB','81A389','AB5342','345172','D79A45']):
 x=(2-i)*.152
 box(x,-.093,-.035,.133,.067,.012,gold)
 box(x,-.093,-.045,.121,.055,.014,c)
b.ops.object.select_all(action="SELECT");b.ops.object.convert(target="MESH");b.ops.object.join()
b.ops.object.mode_set(mode='EDIT');b.ops.mesh.select_all(action='SELECT');b.ops.uv.smart_project(island_margin=.003);b.ops.object.mode_set(mode='OBJECT')
save('farbkarte')
