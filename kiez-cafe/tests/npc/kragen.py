"""Fitted roll collars for both body shapes, Blender 4.3, millimetres.
From projekt: KIEZ_OUT=<folder> blender -b -P ../tests/npc/kragen.py
then KIEZ_OUT=<folder> godot --headless -s ../tests/npc/kragen_import.gd
UV.x=1/12 selects the coat in tailor.gdshader, UV.y=1 keeps it off the arms.
Rings: height, half width, back, front. Measured from the neck of 0.scn and 1.scn."""
import os,sys
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"../produkte"))
from formen import *
N=40
def collar(name,rings,dip):
    verts,faces=[],[]
    for j,(y,w,back,front) in enumerate(rings):
        for i in range(N):
            a=m.tau*i/N
            s=m.sin(a)
            verts.append(v(w*m.cos(a),y-dip*max(0,s)**2,(front+back)/2+(front-back)/2*s))
            if j:
                k=(j-1)*N
                faces.append((k+i,j*N+i,j*N+(i+1)%N,k+(i+1)%N))
    mesh=b.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    uv=mesh.uv_layers.new()
    # Godot flips V on import.
    for loop in uv.data:loop.uv=(1/12,0)
    o=b.data.objects.new(name,mesh)
    b.context.collection.objects.link(o)
    b.context.view_layer.objects.active=o
    for f in mesh.polygons:f.use_smooth=True
    finish(o,ink)
    save(name,True)
collar("KragenM",[(1472,124,-78,84),(1488,106,-71,86),(1503,89,-64,86),(1518,78,-60,84),(1527,74,-57,81),(1530,70,-53,77),(1526,65,-49,72),(1500,62,-47,68)],20)
collar("KragenF",[(1330,114,-82,60),(1346,94,-75,62),(1361,77,-68,63),(1375,66,-61,63),(1383,62,-57,61),(1386,58,-53,57),(1382,53,-48,52),(1358,51,-47,48)],16)
