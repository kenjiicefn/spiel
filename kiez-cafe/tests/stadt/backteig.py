"""From projekt: blender -b -P ../tests/stadt/backteig.py
then godot --headless --script ../tests/stadt/backteig_import.gd"""
from pathlib import Path
src=Path(__file__).with_name('tiefkuehlung.py').read_text().split('save("eistruhe")')[0]
exec(src.replace("782D49","1A5262"))
def export(name):
 b.ops.object.select_all(action="SELECT");b.ops.object.convert(target="MESH");b.ops.object.join()
 b.ops.object.mode_set(mode='EDIT');b.ops.mesh.select_all(action='SELECT')
 b.ops.uv.smart_project(island_margin=.003);b.ops.object.mode_set(mode='OBJECT')
 save(name)
# Vents, runners and rubber feet
for x in [-.91,.91]:
 for z in [-.32,.32]:box(x,.015,z,.112,.03,.095,dark)
for z in [-.346,.346]:box(0,.914,z,2.14,.012,.02,dark)
export("backtruhe")
box(0,0,0,1.,.008,.689,glass,.003)
export("thermoglas")
# Deep blue sleeve over the tray, sixteen folded portions.
box(0,.043,0,.199,.085,.157,white,.009)
for i in range(4):
 for j in range(4):
  x,z=(i-1.5)*.046,(j-1.5)*.036
  box(x,.087,z,.044,.019,.034,'E5B874',.005)
  box(x,.094,z,.041,.013,.028,'F7D69A',.005)
box(0,.052,0,.098,.105,.165,'1A5262',.003)
for side in [-1,1]:
 box(.042*side,.105,0,.003,.001,.158,gold)
 box(0,.051,.082*side,.094,.009,.002,gold)
for text,size,z in [('KIEZ',.022,-.046),('TEIG',.022,-.016),('16',.034,.029)]:
 b.ops.object.text_add(location=v(0,.106,z))
 o=b.context.object;o.data.body=text;o.data.size=size
 o.data.align_x='CENTER';o.data.align_y='CENTER';o.data.extrude=.00035
 skin(o,white if text!='16' else gold)
export("teigpaket")
