"""From projekt run blender -b -P ../tests/npc/fruchtteller.py
then godot --headless --script ../tests/npc/fruchtteller_import.gd."""
from pathlib import Path
exec(Path(__file__).with_name('geschirr.py').read_text().split('def spoon():')[0])
lathe([(0,2),(31,2),(34,0),(39,0),(41,2),(66,9),(68,12),(67,14),(65,14),(49,7),(0,7)],white)
lathe([(60,12),(62,13)],green)
b.context.view_layer.objects.active=list(b.context.scene.objects)[0]
save('obstteller')
for i,name in enumerate(['apfel','orange','birne']):
 # Cut edge facing the diner. Alternating citrus segments with pale membranes.
 n=24
 verts=[v(0,0,0),v(0,.01,0)]
 for j in range(n+1):
  a=j*m.pi/n
  r=[.041,.044,.038][i]*(1+.25*m.cos(a) if i==2 else 1)
  for rad,h in [(r,0),(r,.009),(r-.002,.010),(r-.004,.0105)]:
   verts.append(v(rad*m.cos(a),h,rad*m.sin(a)))
 faces=[];colors=[]
 for j in range(n):
  a=2+j*4
  faces.extend([(0,a+4,a),(a,a+4,a+5,a+1),(a+1,a+5,a+6,a+2),(a+2,a+6,a+7,a+3),(1,a+3,a+7)])
  colors.extend([1,0,0,2,3 if i==1 and j%4==0 else 1])
 faces.extend([(0,1,5,4,3,2),(0,2+n*4,3+n*4,4+n*4,5+n*4,1)])
 mesh=b.data.meshes.new(name)
 mesh.from_pydata(verts,[],faces);mesh.update()
 o=b.data.objects.new(name,mesh);b.context.collection.objects.link(o)
 for c in [['BF2423','F7DDAB','FFE8BB','FFD697'],['EA680B','FFA225','FFE7B3','FFC760'],['779B2D','FFF2BC','E5D489','EEC789']][i]:skin(o,c)
 for poly,idx in zip(mesh.polygons,colors+[1,1]):poly.material_index=idx
 b.context.view_layer.objects.active=o;o.select_set(True)
 b.ops.object.mode_set(mode='EDIT');b.ops.mesh.select_all(action='SELECT');b.ops.mesh.normals_make_consistent(inside=False);b.ops.object.mode_set(mode='OBJECT')
 save(name)
