"""Orchard display. Run in Blender 4.3 from projekt, import with obst.gd."""
from pathlib import Path
import random
exec(Path(__file__).with_name('werk.py').read_text().split('box(0,.01,0,.49')[0])
rng=random.Random(274)
profiles=[
 [(0,6),(15,0),(31,5),(45,24),(52,56),(48,77),(38,89),(22,93),(10,87),(0,78)],
 [(0,0),(24,5),(40,16),(50,36),(51,56),(45,76),(31,89),(13,95),(0,94)],
 [(0,3),(18,0),(34,6),(45,23),(46,42),(39,61),(27,80),(20,102),(16,115),(6,118),(0,115)]]
for kind,profile in enumerate(profiles):
 verts=[];colors=[];faces=[]
 def point(x,y,z,c):
  verts.append(v(x*.001,y*.001,z*.001))
  colors.append(tuple((min(255,max(0,a))/255)**2.2 for a in c)+(1.,))
 n=24
 for row,(radius,y) in enumerate(profile):
  for j in range(n):
   t=m.tau*j/n
   r=radius*(1+.026*m.cos(5*t)+rng.uniform(-.012,.012))
   tint=(1+m.sin(t+row*.16))*.5
   c=[(190+45*tint,17+75*tint**3,16+6*tint),(251,120+35*tint,10),(120+100*tint,156+25*tint,40+15*tint)][kind]
   light=(.56+.56*min(1,y/62))*rng.uniform(.91,1.08)
   point(r*m.cos(t),y+.025*r*m.cos(5*t),r*m.sin(t),[a*light for a in c])
   if row:
    a=(row-1)*n+j;d=(row-1)*n+(j+1)%n
    faces.append((a,a+n,d+n,d))
 top=profile[-1][1]
 if kind!=1:
  rod((0,(top-2)/1000,0),(.009,(top+28)/1000,.003),.0032,'63432C')
  start=len(verts)
  for j in range(7):
   f=j/6
   for side in [-1,0,1]:
    point(7+45*f,top+22+10*m.sin(3*f)-13*f-abs(side)*4,3+side*12*m.sin(m.pi*f),[(40,95,28),(118,153,52),(55,116,29)][side+1])
   if j:
    for side in [0,1]:
     a=start+(j-1)*3+side
     faces.append((a,a+1,a+4,a+3))
 else:
  rod((0,.091,0),(0,.096,0),.006,'727A23')
 mesh=b.data.meshes.new("Obst")
 mesh.from_pydata(verts,[],faces);mesh.update()
 attr=mesh.color_attributes.new(name="Color",type='FLOAT_COLOR',domain='POINT')
 for i,c in enumerate(colors):attr.data[i].color=c
 for f in mesh.polygons:f.use_smooth=True
 o=b.data.objects.new("Obst",mesh);b.context.collection.objects.link(o)
 mat=b.data.materials.new('Schale')
 mat.use_nodes=True
 node=mat.node_tree.nodes.new('ShaderNodeVertexColor');node.layer_name='Color'
 shader=mat.node_tree.nodes.get('Principled BSDF')
 mat.node_tree.links.new(node.outputs['Color'],shader.inputs['Base Color'])
 shader.inputs['Roughness'].default_value=[.31,.54,.48][kind]
 mesh.materials.append(mat)
 b.context.view_layer.objects.active=o;o.select_set(True)
 save('obst'+str(kind))
