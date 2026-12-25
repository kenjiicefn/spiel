"""Two-sided till, Blender 4.3, millimetres, local Y up in Godot.
From projekt: KIEZ_OUT=<folder> blender -b -P ../tests/laden/doppelkasse.py
then KIEZ_OUT=<folder> godot --headless -s ../tests/laden/doppelkasse_import.gd
+Z faces the cashier, -Z the guest. Both panes share one size and one height."""
import os,sys
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"../produkte"))
from formen import *
shell,rim,key,cap="22282b","0f1214","2b3033","454b4e"
MID=338
# Weighted foot. The cable leaves through the hollow column and the counter.
box(0,7,0,286,14,176,shell,6)
box(0,15,0,250,3,140,rim,1)
box(0,75,0,104,130,40,shell,10)
for s in [-1,1]:
    box(s*38,76,21,3,112,2,gold,.8)
    box(s*38,76,-21,3,112,2,gold,.8)
box(0,137,0,150,24,46,rim,6)
# One closed housing with a bezel on either side.
box(0,MID,0,676,398,44,shell,12)
for s in [-1,1]:
    box(0,MID,s*22.5,664,386,5,rim,2)
    box(0,MID-189,s*25.4,650,2,1,gold,.3)
    box(310,MID-186,s*25.4,18,2.4,1,"65ead0",.3)
for i in range(30):box(i*12-174,MID+199,0,6,1.4,24,rim,.3)
# Wireless keyboard and mouse on the cashier side.
box(0,10,196,452,17,140,key,7)
for row in range(6):
    for col in range(20):
        if row==0 and 4<=col<=10:continue
        box((col-9.5)*21.6,20.5,250-row*21.4,18.6,5,18.4,cap,0)
box(-2.5*21.6,20.5,250,148,5,18.4,cap,0)
box(294,14,196,58,24,96,key,11)
box(294,27,166,7,5,17,steel,2)
b.ops.object.select_all(action="SELECT")
b.context.view_layer.objects.active=b.context.selected_objects[0]
b.ops.object.convert(target="MESH")
b.ops.object.join()
body=b.context.object
b.ops.object.transform_apply(location=True,rotation=True,scale=True)
body.name="Gehaeuse"
b.ops.object.mode_set(mode='EDIT')
b.ops.mesh.select_all(action='SELECT')
b.ops.uv.cube_project(cube_size=1)
b.ops.object.mode_set(mode='OBJECT')
for name,s in [("LCD",1),("LCDKunde",-1)]:
    w,h,z=320,180,s*25.6
    mesh=b.data.meshes.new(name)
    mesh.from_pydata([v(-w*s,MID-h,z),v(w*s,MID-h,z),v(w*s,MID+h,z),v(-w*s,MID+h,z)],[],[(0,1,2,3)])
    mesh.uv_layers.new().data.foreach_set("uv",[0,0,1,0,1,1,0,1])
    o=b.data.objects.new(name,mesh)
    b.context.collection.objects.link(o)
    finish(o,black)
b.ops.export_scene.gltf(filepath=out+"/Doppelkasse.glb",export_format="GLB",export_yup=True)
b.ops.wm.save_as_mainfile(filepath=out+"/Doppelkasse.blend")
