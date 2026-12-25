"""Umbrella for guests on rainy days. Blender 4.3, millimetres.
From projekt: KIEZ_OUT=<folder> blender -b -P ../tests/npc/schirm.py
then KIEZ_OUT=<folder> godot --headless -s ../tests/npc/schirm_import.gd
Origin at the grip, the shaft points up. The canopy takes its colour in game."""
import os,sys
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"../produkte"))
from formen import *
canopy="b8b8b8"
top,rim,radius=900,705,560
def dome(offset,flip):
    points=[];faces=[]
    panels,rings,steps=8,7,6
    n=panels*steps
    for r in range(rings+1):
        f=r/rings
        for k in range(n):
            a=k/n*m.tau
            u=(k%steps)/steps
            # Cloth sags between the ribs and the hem curves inward.
            sag=m.sin(u*m.pi)
            rad=radius*f*(1-.085*sag*f*f)
            y=top-(top-rim)*f**1.9-14*sag*f*(1-f)*2+offset
            points.append(v(rad*m.sin(a),y,rad*m.cos(a)))
    for r in range(rings):
        for k in range(n):
            q=(r*n+k,r*n+(k+1)%n,(r+1)*n+(k+1)%n,(r+1)*n+k)
            faces.append(q if flip else q[::-1])
    mesh=b.data.meshes.new("Tuch")
    mesh.from_pydata(points,[],faces)
    o=b.data.objects.new("Tuch",mesh)
    b.context.collection.objects.link(o)
    for p in mesh.polygons:p.use_smooth=True
    finish(o,canopy)
dome(0,False)
dome(-2.5,True)
for k in range(8):
    a=k/8*m.tau
    last=(0,top-10,0)
    for j in range(1,8):
        f=j/7
        p=(radius*f*m.sin(a),top-(top-rim)*f**1.9-7,radius*f*m.cos(a))
        rod(last,p,2,steel,6)
        last=p
    rod((0,610,0),(radius*.5*m.sin(a),top-(top-rim)*.5**1.9-8,radius*.5*m.cos(a)),1.8,steel,6)
rod((0,40,0),(0,top+45,0),5.5,ink,12)
lathe(0,590,0,[(0,0),(12,0),(12,34),(0,34)],ink,14)
rod((0,-60,0),(0,62,0),13,wood,16)
last=(0,-60,0)
for j in range(1,11):
    a=j/10*m.pi
    p=(0,-60-26*m.sin(a),26-26*m.cos(a))
    rod(last,p,13,wood,14)
    last=p
save("Schirm")
