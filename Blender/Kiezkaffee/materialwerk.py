exec(open('atelier.py').read())
import random
rng=random.Random(44)
G='16493e';B='cf9a50+';W='fff3db';D='1c2a2a';M='adbfbb+'
oak=['a86b40','b87947','b27b51','945b37','ad724a','b97c4a']
def plank(x,y,z,length,width,k):
 box('Eiche',(x,y,z),(length,width,.023),oak[k%6],.003)
 for j in range(6):
  yy=y+width*(j-2.5)/7
  a=x-length*.46+rng.random()*length*.43
  line('Maserung',[(a+length*i*.06,yy+.003*sin(k+j+i*.93),z+.0114) for i in range(8)],.00058,oak[(k+j+2)%6])
def end(x,y):
 export();root.location=(x,y,0)
start('Eichenboden')
for i in range(10):
 for l,r in ([(-1,-.4),(-.4,.61),(.61,1)] if i%2 else [(-1,0),(0,1)]):
  plank((l+r)/2,-.9+.2*i,.0115,r-l-.0015,.1987,rng.randrange(6))
end(-2.2,0)
start('Dielenbrett');plank(0,0,.0115,1.2,.19,1);end(-2.2,1.27)
start('Mosaikboden')
box('Fuge',(0,0,.006),(2,2,.012),'9a9386')
for i in range(10):
 for j in range(10):
  x=-.9+.2*i;y=-.9+.2*j
  box('Steinzeug',(x,y,.015),(.197,.197,.014),rng.choice(['eee3ca','f6edda','e4d6be']),.003)
  box('Einlage',(x,y,.022),(.067,.067,.002),G,.001).rotation_euler.z=pi/4
  for a in [-1,1]:
   for k in [-1,1]:rod('Punkt',(x+a*.075,y+k*.075,.021),(x+a*.075,y+k*.075,.024),.009,B)
end(0,0)
start('Sprossenfenster')
for x in [-.86,0,.86]:
 box('Pfosten',(x,0,1.12),(.084,.138,2.14),G)
 box('Falz',(x,-.071,1.12),(.014,.019,2.12),B,.005)
for z in [.085,1.68,2.157]:box('Riegel',(0,0,z),(1.794,.145,.084),G)
glass=mat('97c7cb');glass.node_tree.nodes.get('Principled BSDF').inputs['Alpha'].default_value=.21;glass.surface_render_method='DITHERED'
for a in [-1,1]:
 for z,h in [(.88,1.534),(1.92,.403)]:
  box('Isolierglas',(.43*a,0,z),(.799,.028,h),'97c7cb')
  for k in [-1,1]:box('Dichtung',(.43*a+k*.392,-.025,z),(.018,.021,h),D)
 for z in [.28,1.418]:rod('Scharnier',(.852*a,-.089,z),(.852*a,-.089,z+.115),.017,B)
rod('Griff',(0,-.076,1),(0,-.146,1),.023,B);rod('Klinke',(0,-.146,.84),(0,-.146,1),.019,B)
box('Fensterbank',(0,-.062,.032),(1.94,.356,.064),oak[2]);end(0,1.21)
start('Wandpaneel')
box('Kalkputz',(0,0,1.5),(2,.125,3),'eee3cc')
for i in range(10):box('Kassette',(-.9+i*.2,-.08,.54),(.195,.055,1.08),G)
for z,h in [(.075,.15),(1.045,.082)]:box('Leiste',(0,-.115,z),(2,.076,h),oak[3])
box('Messingkante',(0,-.154,1.055),(2,.006,.012),B)
end(-2.2,1.55)
start('Pendelleuchte')
rod('Kabel',(0,0,.19),(0,0,1.02),.005,D)
for z,r,h in [(.2,.044,.097),(.986,.079,.04)]:rod('Fassung',(0,0,z),(0,0,z+h),r,B,32)
grid('Schirm',[[(r*cos(i*tau/48),r*sin(i*tau/48),z) for i in range(48)] for z,r in [(.043,.223),(.064,.218),(.149,.135),(.182,.086),(.198,.04)]],G,True)
rod('Reflektor',(0,0,.037),(0,0,.044),.222,B,48)
ball('Opalglas',(0,0,.043),(.074,.074,.042),'fff0be')
end(.94,.78)
studio(1.6);s.cycles.samples=4
render('Bauteile',(3,-7,4.6),(-1,.58,1),5.68,1050,760)
save('Bauteile')
