import bpy as b, math, sys, os
from math import *
from mathutils import Vector as V
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
mats={}
def mat(c):
 if c in mats:return mats[c]
 m=mats[c]=b.data.materials.new(c)
 m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF').inputs
 m.diffuse_color=p['Base Color'].default_value=tuple((int(c[i:i+2],16)/255)**2.2 for i in [0,2,4])+(1,)
 p['Roughness'].default_value=.22 if c.endswith('+') else .55
 p['Metallic'].default_value=.65 if c.endswith('+') else 0
 return m
def start(n):
 global root,coll,group
 coll=b.data.collections.new(n);s.collection.children.link(coll)
 root=group=b.data.objects.new(n,None);coll.objects.link(root);root.empty_display_size=.1
def obj(n,v,f,c,smooth=True):
 d=b.data.meshes.new(n);d.from_pydata(v,[],f);d.update()
 o=b.data.objects.new(n,d);coll.objects.link(o);o.parent=group
 d.materials.append(mat(c))
 for p in d.polygons:p.use_smooth=smooth
 return o
def grid(n,rows,c,closed=False,smooth=True):
 w=len(rows[0]);f=[]
 for j in range(len(rows)-1):
  for i in range(w if closed else w-1):
   a=j*w+i;z=j*w+(i+1)%w;f.append((a,z,z+w,a+w))
 if closed:f.extend([list(reversed(range(w))),list(range(w*(len(rows)-1),w*len(rows)))])
 return obj(n,sum(rows,[]),f,c,smooth)
def ball(n,pos,r,c,tilt=0):
 x,y,z=pos;a,h,d=r
 return grid(n,[[(x+a*cos(t)*cos(u),y+h*sin(t)*cos(u),z+d*sin(u)+tilt*a*cos(t)*cos(u)) for t in [i*pi/8 for i in range(16)]] for u in [(i-5)*.313 for i in range(11)]],c,True)
def rod(n,a,z,r,c,k=10):
 t=(V(z)-V(a)).normalized();u=t.orthogonal().normalized();v=t.cross(u)
 return grid(n,[[V(p)+r*(cos(i*tau/k)*u+sin(i*tau/k)*v) for i in range(k)] for p in (a,z)],c,True)
def line(n,points,r,c):
 for a,z in zip(points,points[1:]):rod(n,a,z,r,c,7)
def export():
 for o in coll.objects:o.select_set(True)
 b.context.view_layer.objects.active=root
 b.ops.export_scene.gltf(filepath=os.path.abspath('GLB/'+root.name+'.glb'),export_format='GLB',use_selection=True,export_yup=True,export_apply=True)
 b.ops.object.select_all(action='DESELECT')
def studio(size):
 global group
 start('Studio');group=None
 obj('Boden',[(-80,-80,0),(80,-80,0),(80,80,0),(-80,80,0)],[(0,1,2,3)],'c7c3b9')
 s.world=b.data.worlds.new('Licht');s.world.color=(.42,.45,.5)
 for x,y,z,e in [(-3,-4,5,475),(3,-2,3,200),(1,3,4,570)]:
  l=b.data.lights.new('Softbox','AREA');l.energy=e*size**2;l.shape='DISK';l.size=3*size
  o=b.data.objects.new('Licht',l);coll.objects.link(o);o.location=(x*size,y*size,z*size);o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler()
 d=b.data.cameras.new('Kamera');d.type='ORTHO';s.camera=b.data.objects.new('Kamera',d);coll.objects.link(s.camera)
 s.render.engine='CYCLES';s.cycles.samples=10;s.cycles.max_bounces=2;s.cycles.use_denoising=False
def render(n,pos,target,w,x,y):
 for co in s.collection.children:co.hide_render=co.name!="Studio" and abs(co.objects[0].location.y-target[1])>2
 o=s.camera;o.location=pos;o.rotation_euler=(V(target)-V(pos)).to_track_quat('-Z','Y').to_euler();o.data.ortho_scale=w
 s.render.resolution_x=x;s.render.resolution_y=y;s.render.filepath=os.path.abspath('Vorschau/'+n+'.png')
 b.ops.render.render(write_still=True)
def save(n):
 s.render.filepath='//Vorschau/'+n+'.png';
 b.context.preferences.filepaths.save_version=0
 b.ops.wm.save_as_mainfile(filepath=os.path.abspath(n+'.blend'),compress=True)
def human(i,n):
 start(n);female=i%2;h=1.498 if female else 1.64;y=-.103 if female else -.123
 hair=['32221e','683929','181518','301d1a','928980','b96d39','241b18','dfb577','48332a','191620','75564a','703629'][i%12]
 coat='365762 b15d44 877459 427563 46516b 863f4e 365c51 b58747 59423b 42536b 926149 8c525a'.split()[i%12]
 skin='d99671 f4bc93 995437 bd794f e9aa87 f4c79f 794633 f4bc97 b26e4b 995b42 e1a680 c28365'.split()[i%12]
 colors=[skin,coat,'2c3643','392925',hair,'ad5c50','f7ede3','291b15','282729']
 vs=[];uv=[];fs=[]
 for l in open('Quellen/'+('female' if female else 'male')+'.obj'):
  a=l.split()
  if not a:continue
  if a[0]=='v':
   x,z,q=map(float,a[1:]);vs.append((x,-q,z))
  if a[0]=='vt':uv.append(round(float(a[1])*12))
  if a[0]=='f':fs.append([int(k.split('/')[0])-1 for k in a[1:]])
 d=obj('Körper',vs,fs,skin).data
 for c in colors[1:]:d.materials.append(mat(c))
 for p,f in zip(d.polygons,fs):p.material_index=uv[f[0]]
 import bmesh
 bm=bmesh.new();bm.from_mesh(d)
 level=.83 if female else .91
 bmesh.ops.bisect_plane(bm,geom=list(bm.verts)+list(bm.edges)+list(bm.faces),plane_co=(0,0,level),plane_no=(0,0,1),dist=.000001)
 for f in bm.faces:
  t=f.calc_center_median()
  if abs(t.x)<.199 and abs(t.z-level)<.104 and f.material_index in (1,2):f.material_index=1 if t.z>level else 2
 bm.to_mesh(d);bm.free()
 collar=1.356 if female else 1.48
 grid('Kragen',[[(w*cos(j*pi/16),-.004+d*sin(j*pi/16),collar+dz) for j in range(32)] for w,d,dz in [(.133,.112,-.058),(.109,.1,-.027),(.093,.094,.013),(.09,.091,.022),(.056,.05,.021)]],coat,True)
 ball('Scheitel'  ,(0,-.029,h+.057),(.096,.105,.075),hair)
 ball('Nacken',(0,.025,h),(.086,.065,.091),hair)
 for j in range(9):
  x=(j-4)*.018
  ball('Strähne',(x,-.089+abs(x)*.53,h+.091-(x**2)*4),(.025,.046,.023+.008*(i%3)),hair,(-1)**i*.42)
 if female and i%3:ball('Dutt',(0,.09,h+.077),(.063,.064,.066),hair)
 for a in [-1,1]:
  ball('Braue',(.031*a,y-.002,h+.015),(.021,.004,.004),hair,-a*.12)
  if female:
   ball('Gold',(.08*a,-.024,h-.035),(.006,.006,.008),'e9be76+')
   if i%3==0:ball('Locke',(.08*a,.015,h-.041),(.025,.065,.134),hair)
  if i%4==0 or i==13:
   line('Fassung',[(a*.033+.027*cos(j*pi/10),y-.014,h+.017*sin(j*pi/10)) for j in range(21)],.0018,'302823')
   rod('Bügel',(a*.06,y-.014,h),(a*.086,-.016,h),.0017,'392825')
   if a==1:rod('Steg',(-.007,y-.014,h),(.007,y-.014,h),.002,'392825')
 if 12<=i<=16:
  k=.915 if female else 1
  def row(z,w,d,t):return [(w*j/10,-d+t*(j/10)**2,z*k) for j in range(-10,11)]
  rows=[row(*a) for a in [(.73,.201,.172,.113),(.93,.19,.181,.1),(1.08,.177,.175,.085),(1.22,.13,.194,.04),(1.34,.113,.183,.032)]]
  grid('Schürze',rows,'184940')
  grid('Tasche',[row(.883,.111,.19,.037),row(.995,.117,.19,.04)],'296054')
  line('Saum',row(.995,.117,.191,.04),.002,'dfa966')
  for a in [0,-1]:
   line('Leder',[rows[-1][a],((.105 if a else -.105),-.124,1.43*k),((.105 if a else -.105),-.07,1.467*k),((.105 if a else -.105),.035,1.469*k)],.012,'a26036')
   ball('Niete',rows[-1][a],(.009,.013,.009),'dba15d+')
 if i in (0,6,10,16):
  for a in [-1,1]:ball('Bart',(.017*a,y-.017,h-.05),(.022,.008,.006),hair,-a*.22)
 if i in (2,4,7,9,16):
  ball('Mütze',(0,-.033,h+.083),(.108,.129,.083),coat)
  ball('Rand',(0,-.033,h+.064),(.111,.131,.042),coat)
 export();return root
if 'menschen' in sys.argv:
 people=[human(i,n) for i,n in enumerate('Benno Frida Cem Yara Hannes Malin Ravi Ida Theo Esra Anton Vera Mika Noa Sam Jule Fahrer Spielerin Spieler'.split())]
 for j,o in enumerate(people):o.location=((j%4-1.5)*.84,(j//4-3)*4,0)
 studio(1)
 if True:render('Team',(1,-8,2),(0,0,.91),3.7,1400,800)
 s.cycles.samples=5
 for j in ([] if 'kurz' in sys.argv else [0,1,2,4]):render('Gruppe'+str(j),(0,(j-3)*4-8,2),(0,(j-3)*4,.91),3.7,1080,620)
 s.cycles.samples=12
 render('Portrait',(0,-6,1.72),(-.84,0,1.43),1.61,1100,680)
 for co in s.collection.children:co.hide_render=False
 save('Figuren')
def box(n,p,d,c,r=.012):
 x,y,z=p;a,h,k=[q/2 for q in d]
 o=grid(n,[[(x+i*a,y+j*h,z+t*k) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]] for t in [-1,1]],c,True,False)
 m=o.modifiers.new('Radius','BEVEL');m.width=r;m.segments=3
 return o
def car(i,c):
 global group
 typ=i%3;start(['Aue','Hafen','Komet'][typ]+'-'+str(i+1))
 dark='20242a';glass='233643+';metal='bfc5ca+';tire='17181c';c+='+'
 L=[2.19,2.25,2.07][typ];H=[1.43,1.62,1.48][typ];A=[-1.05,-1.62,-1.33][typ]
 def arch(x):return .35+sqrt(max(0,.393**2-(abs(x)-1.38)**2)) if abs(abs(x)-1.38)<=.393 else .18
 def ring(x):
  w=.932-.11*max(0,abs(x)-1.72)**1.4*2
  z=.938-.12*max(0,x-1.1)**2-.25*max(0,-x-1.8)**2
  t=arch(x)
  return [(x,a*w,h) for a,h in [(-.93,t),(.93,t),(.994,t+.035),(1,z-.095),(.97,z-.032),(.9,z),(.68,z+.021),(0,z+.039),(-.68,z+.021),(-.9,z),(-.97,z-.032),(-1,z-.095),(-.994,t+.035)]]
 grid('Karosserie',[ring(L*(j/96-1)) for j in range(193)],c,True)
 def cabin(x,z,w):
  return [(x,a*w,h) for a,h in [(-1,.916),(1,.916),(.997,.955),(.87,z-.065),(.81,z-.018),(.67,z),(0,z+.032),(-.67,z),(-.81,z-.018),(-.87,z-.065),(-.997,.955)]]
 grid('Verglasung',[cabin(*a) for a in [(-1.85,1.026,.826),(A,H,.87),(-.33,H+.024,.88),(.42,H-.015,.87),(1.2,1.018,.819)]],glass,True,False)
 grid('Dach',[[ (x,y,z+.009) for x,y,z in cabin(*a)[4:9]] for a in [(A,H,.87),(-.33,H+.024,.88),(.42,H-.015,.87)]],c)
 for a in [-1,1]:
  line('Rahmen',[(-1.85,.813*a,.965),(A,.72*a,H-.012),(-.33,.725*a,H+.018),(.42,.72*a,H-.024),(1.2,.812*a,.966)],.036,c)
  line('Chrom',[(-1.83,.841*a,.96),(-.35,.884*a,.962),(1.19,.833*a,.959)],.012,metal)
  rod('Säule',(-.34,.848*a,.95),(-.36,.74*a,H-.012),.054,dark)
  if typ==1:rod('Reling',(A+.06,.57*a,H+.06),(.32,.57*a,H+.06),.026,metal)
  for x in [-.93,.11]:box('Griff',(x,.943*a,.822),(.18,.038,.034),metal)
  for x in [-.33,.87]:line('Türfuge',[(x,.935*a,.86),(x,.934*a,.6),(x-.03,.93*a,.25)],.005,dark)
  box('Schweller',(0,.915*a,.218),(1.92,.063,.068),dark)
  rod('Arm',(.8,.82*a,1.04),(.768,1.009*a,1.094),.031,dark)
  ball('Spiegel',(.768,1.018*a,1.11),(.092,.123,.057),c)
  for j in [-1,1]:
   x=1.38*j
   line('Radlauf',[(x+.397*cos(t*pi/24),.934*a,.35+.397*sin(t*pi/24)) for t in range(25)],.019,dark)
   group=b.data.objects.new('Rad',None);coll.objects.link(group);group.parent=root;group.empty_display_size=.1
   rod('Reifen',(0,-.116,0),(0,.116,0),.347,tire,48)
   def disc(r,b,c):rod('Felge',(0,a*(b-.016),0),(0,a*b,0),r,c,40)
   disc(.252,.124,metal);disc(.23,.129,dark);disc(.176,.132,'636567+')
   for k in range(5+typ):
    t=tau*k/(5+typ)
    rod('Speiche',(0,a*.144,0),(.235*cos(t),a*.144,.235*sin(t)),.023,metal)
   disc(.064,.171,metal);disc(.04,.177,dark)
   group.location=(x,a*.845,.35);group=root
  box('Leuchte',(L,.6*a,.703),(.077,.39,.118),dark,.032)
  box('LED',(L+.04,.6*a,.725),(.025,.335,.04),'e2f5ff+')
  box('Blinker',(L+.04,.756*a,.675),(.02,.052,.034),'ff9229+')
  box('Rücklicht',(-L,.59*a,.758),(.075,.428,.114),'b51622+',.03)
  box('Lichtband',(-L-.04,.59*a,.772),(.024,.36,.025),'ff5642+')
  box('Stoßfänger',(a*L,0,.285),(.105,1.58,.11),dark,.044)
  box('Kennzeichen',(a*(L+.071),0,.459),(.036,.493,.115),'ecebe2')
 box('Kühler',(L+.015,0,.572),(.07,.788,.367),dark,.034)
 for j in range(4):box('Lamelle',(L+.054,0,.564+j*.045),(.015,.719,.009),metal)
 rod('Emblem',(L+.06,0,.665),(L+.074,0,.665),.052,metal,24)
 export();return root
if 'autos' in sys.argv:
 cars=[car(i,c) for i,c in enumerate('842c2a 264252 b99058 e7e4dc 282a2d 47766d 9c9b9e 4c5951'.split())]
 for j,o in enumerate(cars):o.location=((j%2-.5)*5.35,j//2*6,0)
 studio(2.6)
 for j in range(4):
  y=j*6;render('Autos'+str(j),(6,y-11,4.4),(0,y,.76),10.65,1520,650)
 render('Aue',(4,-9,4),(-2.675,0,.73),5.65,1200,680)
 for co in s.collection.children:co.hide_render=False
 save('Fahrzeuge')
