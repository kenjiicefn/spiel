exec(open('atelier.py').read())
import random
rng=random.Random(3)
D='193837';W='fff3da';A='e9b65e+';S='b5bdbe+'
def caption(t,y,z,size,c):
 d=b.data.curves.new(t,'FONT');d.body=t;d.size=size;d.align_x='CENTER';d.align_y='CENTER';d.extrude=.00015
 o=b.data.objects.new(t,d);coll.objects.link(o);o.parent=root;o.location=(0,y,z);o.rotation_euler.x=pi/2;d.materials.append(mat(c))
 b.context.view_layer.objects.active=o;o.select_set(True);b.ops.object.convert(target='MESH');o.select_set(False)
for i,n in enumerate(['Bohnen','Vollmilch','Teig','Käse','Haferdrink','Mandeldrink','Matcha','Beeren']):
 start('Zutat '+n)
 if i in (1,4,5):
  c=['315777','976a42','ad6450'][(1,4,5).index(i)]
  grid('Karton',[[(x*.039,y*w,z) for x,y in [(-1,-1),(1,-1),(1,1),(-1,1)]] for w,z in [(.038,0),(.038,.188),(.002,.226),(.002,.24)]],W,True,False)
  box('Etikett',(0,0,.108),(.0786,.0767,.123),c,.001)
  for z in [.052,.161]:box('Linie',(0,-.0386,z),(.076,.0006,.002),A)
  caption('K I E Z',-.039,.141,.011,W);caption(n.upper(),-.039,.113,.008,W);caption('1 L',-.039,.066,.007,W)
  rod('Deckel',(.012,-.021,.205),(.012,-.031,.215),.013,c,32)
  for j in range(7):ball('Korn',((j-3)*.005,-.039,.089+.004*cos(j)),(.002,.0008,.0034),W,.4)
 elif i in (0,6):
  c='60392c' if i==0 else '648443'
  rod('Dose',(0,0,0),(0,0,.13),.062,c,48)
  for z in [0,.126]:rod('Falz',(0,0,z),(0,0,z+.006),.063,A,48)
  box('Etikett',(0,-.06,.07),(.084,.007,.063),W,.003)
  caption('K I E Z',-.064,.082,.014,D);caption(n.upper(),-.064,.059,.013,c)
  rod('Inhalt',(0,0,.13),(0,0,.133),.06,c,48)
  for j in range(60):
   t=j*2.4;r=sqrt(j/60)*.054;x=r*cos(t);y=r*sin(t);z=.133+.015*(1-(r/.056)**2)
   if not i:
    ball('Bohne',(x,y,z),(.007,.005,.004),rng.choice(['422619','573123','6c4331']),.1)
    rod('Rille',(x-.005,y,z+.0034),(x+.005,y,z+.0034),.00055,'2a1711')
   else:ball('Pulver',(x,y,z),(.013,.012,.004),'84a145')
 elif i in (2,3):
  box('Brett',(0,0,.009),(.25,.177,.018),'a36840',.008)
  if i==2:
   ball('Teig',(0,0,.046),(.094,.071,.042),'efcb91')
   for k in range(68):
    x=rng.uniform(-.067,.067);y=rng.uniform(-.041,.041)
    ball('Mehl',(x,y,.046+.042*sqrt(1-(x/.094)**2-(y/.071)**2)),(.002,.0016,.0007),W)
  else:
   for j in range(4):
    x=-.03+.013*j;z=.023+.01*j
    box('Gouda',(x,0,z),(.145,.118,.01),'f8be4c',.004)
    for k in range(4):
     u=x+(.03 if k%2 else -.034);v=.026 if k>1 else -.028
     rod('Vertiefung',(u,v,z+.005),(u,v,z+.0053),.007,'d69434',16)
 else:
  box('Schale',(0,0,.009),(.171,.119,.018),'ac8657',.007)
  for a in [-1,1]:
   box('Rand',(a*.085,0,.03),(.005,.124,.053),'c8ac81')
   box('Rand',(0,a*.059,.03),(.169,.005,.053),'c8ac81')
  for j in range(24):
   x=(j%6-2.5)*.026;y=(j//6-1.5)*.027;z=.054+rng.uniform(-.005,.006)
   if j%3:
    ball('Heidelbeere',(x,y,z),(.014,.014,.017),'42426b')
    rod('Kelch',(x,y,z+.016),(x,y,z+.018),.004,'23223a')
   else:
    for k in range(14):
     t=k*2.4;q=1-2*k/14;r=.011*sqrt(1-q*q)
     ball('Himbeere',(x+r*cos(t),y+r*sin(t),z+.013*q),(.006,.006,.007),'bd2541')
  caption('B E E R E N',-.062,.031,.013,D)
 export();root.location=((i%4-1.5)*.289,(i//4-.5)*.29,0)
studio(.26);s.cycles.samples=5
render('Zutaten',(.19,-1.8,1.3),(0,0,.091),1.18,1024,572)
save('Zutaten')
