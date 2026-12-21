"""From projekt run blender -b -P ../tests/stadt/angebot.py
then godot --headless --script ../tests/stadt/angebot_import.gd."""
from pathlib import Path
exec(Path(__file__).with_name('werk.py').read_text().split('box(0,.01,0,.49')[0])
box(0,0,0,2.214,1.32,.083,dark,.026)
box(0,0,.038,2.123,1.23,.016,'123735',.006)
for s in [-1,1]:
 box(0,.627*s,.044,2.14,.026,.021,gold)
 box(1.071*s,0,.044,.026,1.276,.021,gold)
 for y in [-.586,.586]:
  rod((1.03*s,y,.044),(1.03*s,y,.056),.012,steel)
 box(.83*s,0,-.139,.058,1.04,.2,dark)
 box(.83*s,0,-.25,.134,1.17,.027,steel)
box(0,.571,.056,1.64,.018,.024,'FFE2A5')
box(0,-.422,.046,1.92,.208,.009,'954322')
box(0,-.291,.05,1.92,.009,.006,gold)
b.ops.object.select_all(action="SELECT");b.ops.object.convert(target="MESH");b.ops.object.join()
b.ops.object.mode_set(mode='EDIT');b.ops.mesh.select_all(action='SELECT');b.ops.uv.smart_project(island_margin=.003);b.ops.object.mode_set(mode='OBJECT')
save('angebot')
