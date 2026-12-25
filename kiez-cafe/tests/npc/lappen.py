"""Folded cleaning cloth for the cleaner's palm. Blender 4.3, millimetres.
Run: KIEZ_OUT=/tmp/barista python lappen.py, then lappen_import.gd in Godot."""
import sys, os
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","produkte"))
from formen import *

def sheet(w,d,y,phase,c,stripe=None):
    nx,nz=26,18
    def height(u,t):
        fold=5*m.sin(u*6.1+phase)*m.sin(t*4.3+phase*1.7)+3*m.sin(u*11+t*7+phase)
        palm=9*m.exp(-((u-.5)**2+(t-.5)**2)*9)
        edge=min(u,1-u,t,1-t)
        return y+palm+fold*min(1,edge*7)
    pts=[]
    for j in range(nz+1):
        for i in range(nx+1):
            u,t=i/nx,j/nz
            wob=4*m.sin(t*9+phase)
            pts.append(v((u-.5)*w+wob,height(u,t),(t-.5)*d+4*m.sin(u*8+phase)))
    for cond,col in ((lambda i:stripe is None or i not in (3,4,21,22),c),(lambda i:stripe is not None and i in (3,4,21,22),stripe)):
        faces=[(j*(nx+1)+i,(j+1)*(nx+1)+i,(j+1)*(nx+1)+i+1,j*(nx+1)+i+1) for j in range(nz) for i in range(nx) if cond(i)]
        if not faces: continue
        mesh=b.data.meshes.new("Tuch")
        mesh.from_pydata(pts,[],faces)
        o=b.data.objects.new("Tuch",mesh)
        b.context.collection.objects.link(o)
        for p in mesh.polygons:p.use_smooth=True
        solid=o.modifiers.new("Stoff","SOLIDIFY")
        solid.thickness=.0024
        finish(o,col)
sheet(212,150,4,.4,"e9dfc6")
sheet(196,136,10,2.1,"f4ecd8","4f8f82")
save("Lappen")
