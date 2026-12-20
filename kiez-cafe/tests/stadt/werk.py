"""Blender 4.3, run from projekt. Coordinates in metres, Y up, Z facing shopper."""
import bpy as b,math as m,os
from mathutils import Vector
b.ops.wm.read_factory_settings(use_empty=True)
out=os.environ.get('KIEZ_OUT','/tmp/kiezwerk')
os.makedirs(out,exist_ok=True)
mats={}
def v(x,y,z):return (x,-z,y)
def skin(o,c,edge=0):
 if c not in mats:
  mat=b.data.materials.new(c)
  mat.use_nodes=True
  shader=mat.node_tree.nodes.get('Principled BSDF')
  shader.inputs['Base Color'].default_value=tuple((a/255)**2.2 for a in bytes.fromhex(c))+(1,)
  shader.inputs['Metallic'].default_value=.67 if c in [gold,steel] else .06
  shader.inputs['Roughness'].default_value=.28 if c in [gold,steel,glass] else .53
  mats[c]=mat
 o.data.materials.append(mats[c])
 if edge:
  bevel=o.modifiers.new('Rundung','BEVEL');bevel.width=edge;bevel.segments=3
  o.modifiers.new('Kanten','WEIGHTED_NORMAL')
def box(x,y,z,w,h,d,c,r=.005):
 b.ops.mesh.primitive_cube_add(size=1,location=v(x,y,z))
 o=b.context.object;o.dimensions=(w,d,h)
 b.ops.object.transform_apply(location=False,rotation=False,scale=True)
 skin(o,c,min(r,min(w,h,d)*.42))
def rod(a,d,r,c):
 p,q=Vector(v(*a)),Vector(v(*d))
 b.ops.mesh.primitive_cylinder_add(vertices=24,radius=r,depth=(q-p).length,location=(p+q)/2)
 o=b.context.object;o.rotation_euler=(q-p).to_track_quat('Z','Y').to_euler()
 skin(o,c,r*.12)
def save(name):
 b.ops.object.select_all(action="SELECT");b.ops.object.convert(target="MESH");b.ops.object.join()
 b.context.scene.cursor.location=(0,0,0);b.ops.object.origin_set(type="ORIGIN_CURSOR")
 b.ops.export_scene.gltf(filepath=out+'/'+name+'.glb',export_format='GLB',export_apply=True,export_yup=True)
 b.ops.object.select_all(action='SELECT');b.ops.object.delete()
gold,steel,glass='D6A75A','B1BCBA','243C45'
dark,green,oak,white,red='1F2629','14504B','A8643C','F3EEE0','CC512C'
box(0,.01,0,.49,.023,.34,green,.02)
for y in [.042,.19,.217]:
 for s in [-1,1]:
  box(0,y,.16*s,.49,.027,.02,green)
  box(.235*s,y,0,.02,.027,.34,green)
for s in [-1,1]:
 for j in range(14):box((j-6.5)*.034,.112,s*.16,.013,.162,.014,green)
 for j in range(9):box(s*.235,.112,(j-4)*.036,.013,.162,.014,green)
 for t in [-1,1]:
  rod((s*.19,.206,t*.16),(s*.047,.36,t*.16),.009,steel)
  rod((s*.19,.206,t*.15),(s*.19,.206,t*.178),.018,gold)
 rod((s*.047,.36,-.16),(s*.047,.36,.16),.014,dark)
 box(0,.12,.17*s,.16,.069,.009,red)
 for j in range(3):box((j-1)*.025,.12,.177*s,.014,.038,.006,white)
save('korb')
# Rear-loading compact delivery van, nose toward positive X
box(0,.56,0,5.25,.36,1.96,dark,.085)
box(-.74,1.61,0,3.83,1.99,2.1,white,.095)
box(1.86,1.01,0,1.77,.89,2.01,green,.14)
box(1.64,1.83,0,1.26,.91,1.95,glass,.11)
box(1.59,2.32,0,1.43,.144,2.05,green,.067)
box(2.735,1.01,0,.04,.31,1.05,dark)
for k in range(4):box(2.766,.92+.058*k,0,.025,.02,1.02,steel)
for s in [-1,1]:
 box(2.706,1.09,s*.721,.078,.164,.34,white,.034)
 box(-2.659,1.,s*.955,.068,.37,.11,red)
 box(-.74,1.61,1.055*s,3.77,.92,.028,green)
 box(-.74,1.09,1.06*s,3.74,.065,.028,gold)
 for j in range(3):
  box(-.78+.22*j,1.61,s*1.086,.126,.48,.034,white,.014)
 for x in [-1.72,1.84]:
  rod((x,.439,s*.83),(x,.439,s*1.088),.443,dark)
  rod((x,.439,s*1.08),(x,.439,s*1.099),.276,steel)
  rod((x,.439,s*1.098),(x,.439,s*1.124),.11,dark)
  for j in range(8):
   a=m.pi*j/4;u=x+.19*m.cos(a);y=.439+.19*m.sin(a)
   rod((u,y,s*1.096),(u,y,s*1.113),.044,glass)
 for x in [1.13,2.17]:box(x,1.85,s*.97,.074,.83,.051,green)
 rod((2.15,1.74,s*.92),(2.18,1.77,s*1.23),.033,dark)
 box(2.17,1.83,s*1.226,.115,.319,.192,dark,.05)
box(-2.667,1.6,0,.039,1.77,1.77,dark)
box(-2.768,.69,0,.31,.087,1.96,steel)
for y in [.73,1.32]:
 for j in [-1,0,1]:
  box(-2.69,y+.26,j*.54,.144,.51,.525,'BD8850')
  box(-2.768,y+.26,j*.54,.013,.5,.073,'E4BE89')
save('lieferwagen')
for k in range(6):
 c=[green,steel,oak,dark,'803F38','315969'][k]
 top=[white,steel,oak,white,'E3B990',steel][k]
 box(0,.965,0,1.52,.07,.78,top,.025)
 box(0,.11,0,1.39,.16,.63,dark)
 if k==2:
  for x in [-.67,.67]:
   for z in [-.3,.3]: box(x,.49,z,.078,.94,.078,oak)
  box(0,.25,0,1.4,.05,.68,oak)
 else:
  box(0,.541,0,1.42,.78,.681,c,.02)
  for j in range(23):box(-.669+.061*j,.534,-.351,.036,.742,.025,oak if k in [0,4] else c)
  for x in [-.35,.35]:
   for j in range(3):
    y=.285+j*.255
    box(x,y,.345,.678,.24,.029,c,.009)
    box(x,y+.051,.376,.28,.021,.034,gold)
 if k==1:
  box(-.18,1.018,0,.81,.039,.56,dark,.018)
  box(-.18,1.033,0,.76,.038,.51,'718381',.016)
  for i in range(10): box(.304+i*.038,1.007,0,.018,.014,.512,steel)
  rod((-.22,1,-.324),(-.22,1.38,-.324),.027,steel)
  rod((-.22,1.38,-.324),(-.22,1.38,0),.027,steel)
  rod((-.22,1.38,0),(-.22,1.31,0),.027,steel)
 if k in [3,4]:
  box(0,1.205,0,.092,.402,.068,steel)
  box(0,1.39,0,.682,.407,.085,dark,.028)
  for side in [-1,1]:
   box(0,1.39,.044*side,.634,.356,.01,'16403B')
   for j in range(3): box(-.09,1.43-.063*j,.051*side,.31,.024,.009,white)
   box(.189,1.39,.052*side,.129,.21,.012,gold)
  for j in range(4):
   for i in range(11):box((i-5)*.045,1.018,.16+.041*j,.041,.034,.037,green if i==10 else dark)
  box(.54,1.053,.14,.204,.106,.236,dark,.023)
  box(.54,1.108,.14,.15,.014,.18,'55AC97')
 if k==5:
  for x in [-.68,.68]:box(x,1.556,-.29,.061,1.16,.061,steel)
  for j in range(3):
   y=1.255+j*.412
   box(0,y,-.149,1.48,.04,.432,c)
   for i in range(6):
    x=-.56+i*.222
    rod((x,y+.02,-.16),(x,y+.255,-.16),.087,white)
    rod((x,y+.12,-.16),(x,y+.203,-.16),.088,[red,green,gold][j])
    rod((x,y+.255,-.16),(x,y+.278,-.16),.09,dark)
 save(str(19+k))
# Grocery line. Shared geometry on the island shelves and in the hand basket.
for i in range(4):
 c=['823625','237284','BE642B','CCA33A'][i]
 if i==0:
  for lo,hi,r,paint in [(0,.275,.093,c),(.004,.012,.095,steel),(.266,.287,.096,gold),(.054,.224,.094,white),(.206,.221,.095,green)]:
   rod((0,lo,0),(0,hi,0),r,paint)
  for s in [-1,1]:
   rod((s*.014,.131,.091),(s*.014,.131,.099),.024,c)
   box(0,.132,.102,.008,.047,.004,white)
 if i==1:
  box(0,.14,0,.158,.28,.16,white,.008)
  box(0,.08,0,.159,.098,.161,c)
  for s in [-1,1]:
   box(s*.039,.309,0,.105,.009,.16,c)
   b.context.object.rotation_euler.y=s*.679
  box(0,.351,0,.012,.031,.16,white)
  rod((.051,.304,0),(.066,.326,0),.028,white)
  rod((0,.192,.078),(0,.192,.085),.049,c)
 if i==2:
  box(0,.137,0,.19,.274,.14,'E5BD8D',.027)
  box(0,.274,0,.17,.028,.114,'C99967')
  box(0,.296,0,.172,.037,.036,'E5BD8D')
  box(0,.31,0,.185,.021,.023,c)
  box(0,.151,.069,.151,.166,.008,green)
  for k in range(3):box(.021*(k-1),.16,.077,.011,.078-.015*abs(k-1),.006,gold)
 if i==3:
  for k in range(2):
   for lo,hi,r,paint in [(0,.116,.107,c),(.009,.027,.108,red),(.086,.103,.108,red),(.114,.12,.089,white)]:
    rod((0,lo+k*.121,0),(0,hi+k*.121,0),r,paint)
   box(0,.057+k*.121,.106,.102,.057,.006,white)
 for j in range(3):
  box(0,[.074,.08,.102,.07][i]-.012*j,[.096,.082,.075,.111][i],.066-.013*j,.005,.003,[c,white,white,red][i],0)
 save('ware'+str(i))
# Upper level of the market, alternative milks, matcha and punnet.
for i in [4,5]:
 c=['BE6730','2D6272'][i-4]
 box(0,.15,0,.165,.30,.156,white,.012)
 box(0,.132,0,.167,.206,.158,c)
 box(0,.303,0,.147,.014,.137,white)
 rod((.029,.30,0),(.029,.328,0),.035,c)
 for j in range(3):
  box((j-1)*.025,.132,.083,.012,.082-.024*abs(j-1),.01,gold)
  box(0,.207-j*.009,.083,.098-.015*j,.005,.006,white,0)
 if i==5:
  rod((0,.121,.09),(0,.121,.094),.046,white)
  for s in [-1,1]:
   box(.014*s,.12,.099,.022,.046,.006,'A46F4B')
   b.context.object.rotation_euler.y=s*.42
 save('ware'+str(i))
for lo,hi,r,c in [(0,.25,.102,green),(.014,.028,.104,gold),(.231,.264,.106,gold),(.197,.202,.103,white),(.052,.057,.103,white)]:
 rod((0,lo,0),(0,hi,0),r,c)
rod((0,.13,.099),(0,.13,.106),.053,white)
for s in [-1,1]:
 box(.016*s,.131,.109,.019,.053,.008,'5B8037')
 b.context.object.rotation_euler.y=s*.51
save('ware6')
box(0,.052,0,.214,.104,.157,'995031',.012)
for z in [-.081,.081]:
 for x in range(5):box((x-2)*.041,.067,z,.029,.114,.011,'CF9964')
 box(0,.107,z,.225,.016,.018,white)
 box(0,.064,z,.104,.058,.019,red)
for j in range(3):
 for k in range(4):
  b.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=.026,location=v(.05*(k-1.5),.126+.005*((j+k)%3),.05*(j-1)))
  skin(b.context.object,['8B1639','AA2847','CC393C'][(k+j)%3])
  box(.05*(k-1.5),.153+.005*((j+k)%3),.05*(j-1),.024,.005,.013,green)
save('ware7')
