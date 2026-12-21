"""From projekt run blender -b -P ../tests/stadt/abholung.py
then godot --headless --script ../tests/stadt/abholung_import.gd."""
from pathlib import Path
exec(Path(__file__).with_name('werk.py').read_text().split('box(0,.01,0,.49')[0])
box(0,.066,0,.119,.131,.114,'AD784B',.003)
for side in [-1,1]:
 box(side*.03,.132,0,.058,.003,.114,'CB935A',.0008)
 box(0,.067,side*.057,.018,.13,.001,'DCAC73')
 box(0,.066,side*.059,.082,.041,.002,green)
 for j in range(3):box(-.022+.022*j,.067,side*.061,.012,.021-.004*j,.001,gold)
 box(side*.06,.068,0,.001,.038,.113,green)
box(0,.134,0,.018,.001,.114,'DCAC73')
box(.022,.135,-.009,.055,.001,.066,white)
for i in range(12):box(.002+.0036*i,.136,-.022,.001 if i%2 else .002,.0008,.022,dark)
for i in range(3):box(.019,.136,.002+.006*i,.035-i*.003,.0007,.0025,green)
b.ops.object.select_all(action="SELECT");b.ops.object.convert(target="MESH");b.ops.object.join()
b.ops.object.mode_set(mode="EDIT");b.ops.mesh.select_all(action="SELECT");b.ops.uv.smart_project(island_margin=.003);b.ops.object.mode_set(mode="OBJECT")
save('abholung')
