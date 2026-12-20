exec(open('atelier.py').read())
start('Tresor')
G='28383e+';L='526165+';A='d7aa60+';D='121d22';R='975242';M='adbec1+';W='f9eed1'
def pivot(n,pos):
 o=b.data.objects.new(n,None);coll.objects.link(o);o.parent=group;o.location=pos;o.empty_display_size=.055;return o
def text(n,p,size,c):
 d=b.data.curves.new(n,'FONT');d.body=n;d.size=size;d.align_x='CENTER';d.align_y='CENTER';d.extrude=.0007
 o=b.data.objects.new(n,d);coll.objects.link(o);o.parent=group;o.location=p;o.rotation_euler.x=pi/2;d.materials.append(mat(c))
 b.context.view_layer.objects.active=o;o.select_set(True);b.ops.object.convert(target='MESH');o.select_set(False)
for a in [-1,1]:
 box('Panzerstahl',(a*.484,0,.68),(.082,1.07,1.35),G,.026)
 box('Rahmen',(0,0,.68+a*.629),(.911,1.07,.092),G,.019)
 box('Innenwand',(.441*a,.072,.68),(.01,.89,1.168),D)
 box('Zierkante',(a*.48,-.538,.68),(.005,.007,1.23),A)
 for z in [.17,1.2]:rod('Anker',(a*.478,-.536,z),(a*.478,-.545,z),.015,M,16)
box('Rückwand',(0,.499,.68),(.91,.071,1.19),G)
for z in [.101,.475,.851]:
 box('Boden',(0,.043,z),(.88,.785,.032),L)
 box('Filz',(0,.043,z+.017),(.876,.774,.006),'184238')
 box('Profil',(0,-.353,z),(.877,.013,.012),A)
for j in range(6):
 x=(j-2.5)*.136
 box('Mappe',(x,-.021,.281),(.124,.535,.318),[R,D,'224b4b'][j%3])
 box('Etikett',(x,-.292,.31),(.088,.009,.139),W)
 text('K  0'+str(j+1),(x,-.298,.313),.021,D)
 rod('Griff',(x,-.287,.181),(x,-.297,.181),.018,A,24)
for i in [-1,0,1]:
 for j in range(3-abs(i)):
  p=i*.257;z=.52+.045*j
  box('Bündel',(p,-.211,z),(.205,.111,.044),'b5c3a1')
  box('Banderole',(p,-.211,z),(.053,.113,.046),W)
  for k in range(4):box('Papier',(p,-.267,z+.008*(k-2)),(.197,.001,.001),'647261')
 box('Schließfach',(i*.28,-.056,1.047),(.271,.54,.326),G)
 box('Tür',(i*.28,-.339,1.046),(.252,.027,.311),L)
 rod('Schloss',(i*.28,-.352,1.01),(i*.28,-.379,1.01),.026,A,24)
 text('0'+str(i+2),(i*.28,-.355,1.138),.041,W)
door=pivot('Türanschlag',(-.443,-.569,.68));group=door
box('Front',(.443,.023,0),(.883,.111,1.159),L,.025)
box('Falz',(.443,.096,0),(.829,.041,1.095),D,.016)
box('Innenplatte',(.443,.125,0),(.797,.03,1.072),G)
for a in [-1,1]:
 box('Messing',(.443,-.034,.519*a),(.772,.006,.007),A)
 box('Messing',(.443+.387*a,-.034,0),(.007,.006,1.044),A)
 rod('Scharnier',(0,0,.37*a-.091),(0,0,.37*a+.091),.039,G,32)
 for z in [-.062,.062]:rod('Ring',(0,0,.37*a+z),(0,0,.37*a+z+.008),.041,A,32)
for z in [-.385,-.143,.143,.385]:
 rod('Riegel',(.817,.092,z),(.882,.092,z),.037,M,32)
 for x in [.099,.789]:rod('Bolzen',(x,.136,z),(x,.15,z),.015,M,16)
text('K I E Z    /    1 4',(.443,-.036,.441),.05,A)
text('T A G E S K A S S E',(.443,-.036,-.435),.029,W)
for y,r,c in [(-.047,.138,D),(-.06,.124,A),(-.073,.107,G),(-.089,.055,M)]:
 rod('Skala',(.443,y+.016,.241),(.443,y,.241),r,c,64)
for j in range(48):
 t=tau*j/48
 rod('Teilstrich',(.443+.102*cos(t),-.074,.241+.102*sin(t)),(.443+(.079 if j%4==0 else .094)*cos(t),-.074,.241+(.079 if j%4==0 else .094)*sin(t)),.002,A)
for j in range(12):text(str(j*5),(.443+.069*cos(j*pi/6),-.075,.241+.069*sin(j*pi/6)),.013,W)
wheel=pivot('Drehrad',(.443,-.036,-.127));group=wheel
rod('Achse',(0,0,0),(0,-.132,0),.074,A,40)
rod('Nabe',(0,-.132,0),(0,-.143,0),.048,G,40)
for j in range(3):
 t=tau*j/3
 rod('Speiche',(0,-.099,0),(.25*cos(t),-.099,.25*sin(t)),.023,A,20)
 ball('Griff',(.25*cos(t),-.099,.25*sin(t)),(.038,.038,.038),A)
group=root
export()
studio(.64);s.cycles.samples=6
render('Tresor',(-2.2,-4,2.1),(0,0,.68),2.18,842,780)
door.rotation_euler.z=-1.85
render('Kassenfach',(1.9,-4,2.1),(-.23,-.24,.68),2.62,904,728)
door.rotation_euler.z=0
save('Tresor')
