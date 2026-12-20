exec(open('atelier.py').read())
start('Kiezbus14')
G='154740';W='f8edd6';A='f2b64d';D='142329';F='284651+';M='adb9b8+';T='191b21'
def label(txt,p,angle,size,c):
 d=b.data.curves.new(txt,'FONT');d.body=txt;d.size=size;d.align_x='CENTER';d.align_y='CENTER';d.extrude=.002
 o=b.data.objects.new(txt,d);coll.objects.link(o);o.parent=root;o.location=p;o.rotation_euler=(pi/2,0,angle);d.materials.append(mat(c))
 b.context.view_layer.objects.active=o;o.select_set(True);b.ops.object.convert(target='MESH');o.select_set(False)
box('Fahrgestell',(0,0,.57),(8.2,1.58,.44),D,.09)
box('Aufbau',(0,0,1.09),(8.42,2.12,.52),G,.095)
box('Fensterband',(0,0,2.04),(8.35,2.103,1.6),D,.12)
box('Dach',(0,0,2.89),(8.39,2.14,.19),W,.085)
box('Klimaanlage',(.5,0,3.05),(3.7,1.53,.225),'75868a',.08)
for k in range(18):box('Lamelle',(.1+k*.11,0,3.166),(.046,1.18,.018),D)
for x in [-.84,-.26]:
 rod('Lüfter',(x,0,3.15),(x,0,3.17),.25,D,32)
 for j in range(-4,5):box('Gitter',(x+.05*j,0,3.175),(.016,.44,.014),M)
for a in [-1,1]:
 for l,r in [(-4.2,-3.93),(-3.05,2.42),(3.3,4.2)]:
  box('Schürze',((l+r)/2,a*.977,.61),(r-l,.166,.51),G,.036)
  box('Schutzleiste',((l+r)/2,a*1.065,.422),(r-l,.023,.049),D)
 for i in range(7):
  x=-3.48+i*1.16
  if i==1 and a==1:continue
  box('Scheibe',(x,1.055*a,2.043),(1.107,.046,1.452),F,.022)
  box('Oberlicht',(x,1.083*a,2.35),(1.12,.02,.031),D)
  box('Zierband',(x,1.066*a,1.164),(1.16,.025,.113),A)
  box('Linie',(x,1.066*a,1.057),(1.16,.025,.019),W)
 for x in [-3.92,-1.45,1.7,3.89]:box('Marker',(x,a*1.068,.59),(.122,.032,.054),'ff992e+')
 box('Zielkasten',(0,1.088*a,2.554),(1.98,.039,.326),D)
 label('14   LINDENVIERTEL',(0,1.112*a,2.55),pi if a==1 else 0,.154,A)
 label('14    /    KIEZ MOBIL',(0,1.078*a,.794),pi if a==1 else 0,.21,W)
 for j in range(6):box('Motorlüftung',(3.746,1.069*a,.651+j*.054),(.617,.026,.027),D)
 for x in [-3.49,2.86]:
  line('Radkasten',[(x+.444*cos(j*pi/24),1.054*a,.396+.444*sin(j*pi/24)) for j in range(25)],.03,D)
  group=b.data.objects.new('Rad',None);coll.objects.link(group);group.parent=root;group.empty_display_size=.1
  def disc(r,y,h,c):rod('Nabe',(0,a*y,0),(0,a*h,0),r,c,48)
  disc(.396,-.137,.134,T);disc(.306,.13,.14,'303439');disc(.264,.14,.16,M);disc(.134,.16,.18,D);disc(.096,.18,.204,M)
  for j in range(10):
   u=cos(tau*j/10);v=sin(tau*j/10)
   for r,t,h,c in [(.208,.032,.163,D),(.115,.012,.19,M)]:rod('Felge',(r*u,a*(h-.012),r*v),(r*u,a*h,r*v),t,c)
  group.location=(x,.907*a,.396);group=root
 box('Stoßfänger',(4.208*a,0,.505),(.19,2.1,.235),D,.079)
 box('Kennzeichen',(4.273*a,0,.703),(.052,.669,.153),W)
 label('B   KC 1414',(4.307*a,0,.703),a*pi/2,.095,D)
 for j in range(6):box('Kühler',(4.216*a,0,.857+j*.052),(.042,1.13,.027),D)
 box('Glas',(4.17*a,0,1.949),(.069,1.924,1.313),F,.034)
 box('Anzeige',(4.19*a,0,2.572),(.069,1.944,.368),D)
 label('14   LINDENVIERTEL',(4.232*a,0,2.568),a*pi/2,.159,A)
 for j in [-1,1]:
  box('Leuchten',(4.204*a,.798*j,.853),(.099,.38,.319),D,.047)
  for k in range(2):box('LED',(4.255*a,.798*j,.795+k*.101),(.034,.297,.057),('fff5cc+' if a<0 else 'df2626+'))
  box('Blinker',(4.256*a,.798*j,.968),(.031,.28,.025),'ff902b+')
 line('Spiegelarm',[(-3.95,a*1.04,2.712),(-4.329,a*1.33,2.655),(-4.329,a*1.33,2.39)],.027,D)
 box('Spiegel',(-4.329,a*1.33,2.248),(.138,.214,.381),G,.063)
 box('Spiegelglas',(-4.255,a*1.33,2.248),(.018,.178,.331),M)
 rod('Wischer',(-4.23,a*.452,1.321),(-4.23,a*.452+.24,1.824),.019,T)
 rod('Blatt',(-4.24,a*.452+.136,1.533),(-4.24,a*.452+.365,2.151),.021,T)
 group=b.data.objects.new('Türflügel',None);coll.objects.link(group);group.parent=root;group.empty_display_size=.1
 box('Rahmen',(0,0,0),(.576,.071,2.39),D,.03)
 box('Türglas',(0,.04,.082),(.504,.026,2.043),F)
 rod('Griff',(a*-.164,.083,-.74),(a*-.164,.083,.392),.019,A)
 box('Warnkante',(0,.05,-1.104),(.512,.014,.033),A)
 group.location=(-2.32+a*.29,1.123,1.588);group=root
box('Tritt',(-2.32,1.065,.363),(1.19,.388,.079),M)
export()
studio(4);s.cycles.samples=6
render('Bus',(-10,15,5.9),(0,0,1.52),10.02,1280,664)
save('Bus')
