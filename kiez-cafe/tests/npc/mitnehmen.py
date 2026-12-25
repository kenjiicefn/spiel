"""Paper cup and bag for guests who take their order away. Blender 4.3, millimetres.
From projekt: KIEZ_OUT=<folder> blender -b -P ../tests/npc/mitnehmen.py
then KIEZ_OUT=<folder> godot --headless -s ../tests/npc/mitnehmen_import.gd
The cup stands on its origin, the bag hangs from it."""
import os,sys
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"../produkte"))
from formen import *
def emblem(x,y,z,s,tone):
    # Small cup with a saucer and steam, raised from the surface.
    box(x,y,z,26*s,17*s,1.6,tone,3*s)
    box(x+16*s,y+1*s,z,8*s,3*s,1.4,tone,1)
    box(x+16*s,y-5*s,z,8*s,3*s,1.4,tone,1)
    box(x+19*s,y-2*s,z,3*s,9*s,1.4,tone,1)
    box(x,y-12*s,z,36*s,3*s,1.6,tone,1)
    for k in (-1,0,1): box(x+k*8*s,y+15*s,z,2.4*s,(9 if k else 13)*s,1.4,tone,1)
paper="f1e9da";sleeve="a86f42";lid="2a2724"
lathe(0,0,0,[(0,3),(26,3),(27,0),(29,0),(38.5,103),(40,105),(38,107),(0,107)],paper,40)
lathe(0,0,0,[(31.6,30),(33.4,30),(37,72),(35.2,72)],sleeve,40)
for k in range(20):
    a=k/20*m.tau
    rod((33.7*m.sin(a),32,33.7*m.cos(a)),(37*m.sin(a),70,37*m.cos(a)),.7,"8f5a33",6)
lathe(0,0,0,[(38,102),(42,102),(42.4,107),(40,110),(37.5,119),(35,121),(32,117),(0,117)],lid,40)
box(0,118,25,13,1.4,4,"14110f",.6)
save("MitnehmBecher")
kraft="c89a62";fold="b38551";dark="9d7143"
# Slightly flared body, side gussets and a rolled top.
def side(points,color):
    mesh=b.data.meshes.new("Papier")
    mesh.from_pydata([v(*p) for p in points],[],[(0,1,2,3)])
    o=b.data.objects.new("Papier",mesh)
    b.context.collection.objects.link(o)
    finish(o,color)
top,bottom=-26,-206
for z,flip in ((1,False),(-1,True)):
    q=[(-62,bottom,z*39),(62,bottom,z*39),(66,top,z*9),(-66,top,z*9)]
    side(q if not flip else q[::-1],kraft)
for x,flip in ((1,False),(-1,True)):
    front=[(x*62,bottom,39),(x*52,bottom,0),(x*56,top,0),(x*66,top,9)]
    back=[(x*52,bottom,0),(x*62,bottom,-39),(x*66,top,-9),(x*56,top,0)]
    side(front if not flip else front[::-1],fold)
    side(back if not flip else back[::-1],dark)
box(0,bottom+1.5,0,122,3,77,dark,1)
box(0,-15,0,134,26,20,fold,5)
box(0,-15,10.4,130,2,1.4,dark,.5)
box(0,-27,9.5,132,3,3,dark,1)
box(0,-15,11.4,34,22,1.6,"2d5a4a",3)
emblem(0,-104,27,1.15,"2d5a4a")
for k in range(3): box(0,-150-k*9,34.5+k*1.5,(70,50,62)[k],2.6,1.4,"2d5a4a",.6)
save("MitnehmTuete")
