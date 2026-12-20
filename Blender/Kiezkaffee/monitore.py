exec(open('atelier.py').read())
def pivot(n,pos):
 o=b.data.objects.new(n,None);coll.objects.link(o);o.parent=group;o.location=pos;o.empty_display_size=.035;return o
def screen(art):
 global group
 C='202226';P='101113';M='696f74+';S='33373a+'
 box('Standplatte',(0,.027,.009),(.264,.203,.016),S,.007)
 box('Gummifuß',(0,.027,.002),(.249,.194,.004),P)
 box('Hubsäule',(0,.086,.181),(.061,.047,.35),S,.014)
 box('Schiene',(0,.059,.239),(.039,.008,.214),P,.003)
 box('Kopf',(0,.046,.319),(.076,.03,.072),M)
 rod('Neigegelenk',(-.045,.039,.327),(.045,.039,.327),.018,S,24)
 for j in [-1,1]:
  line('Kabel',[(.139*j,.032,.244),(.136*j,.078,.199),(.063*j,.11,.152),(.019*j,.125,.129),(.021*j,.144,.045),(.073*j,.168,.006),(.126*j,.194,.005)],.0037,P)
  box('Stecker',(.139*j,.03,.239),(.019,.017,.041),P,.003)
  box('Kabelclip',(.026*j,.114,.137),(.012,.036,.018),M)
 group=pivot('Displaygelenk',(0,0,.33));group.rotation_euler.x=-.07
 box('Gehäuse',(0,0,0),(.726,.016,.421),C,.007)
 box('Rahmen',(0,-.008,.003),(.724,.004,.411),P,.0019)
 box('Rückenschale',(0,.018,-.015),(.451,.029,.254),C,.014)
 box('Typenschild',(.119,.033,-.047),(.096,.002,.042),'41474b')
 for j in range(38):box('Kühlschlitz',(-.185+.01*j,.033,.081),(.004,.002,.035),P,.0009)
 for j in range(4):box('Taste',(.274+j*.019,.002,-.211),(.013,.005,.002),S)
 for j in [-1,1]:
  for k in [-1,1]:rod('VESA',(.05*j,.032,.05*k),(.05*j,.034,.05*k),.0037,M,12)
 for x,w in [(-.139,.022),(-.107,.018),(-.079,.014),(.139,.021)]:
  box('Buchse',(x,.034,-.087),(w,.004,.009),P,.001)
 box('Statuslicht',(.339,-.009,-.205),(.006,.002,.0016),'7bbbb8')
 box('Zierkante',(0,-.008,-.199),(.72,.001,.001),S)
 w=.355;h=w*9/16
 o=obj('LCD '+art,[(-w,-.0103,-h+.003),(w,-.0103,-h+.003),(w,-.0103,h+.003),(-w,-.0103,h+.003)],[(0,1,2,3)],P,False)
 o.data.uv_layers.new().data.foreach_set('uv',[0,0,1,0,1,1,0,1])
 m=mat(P).copy();m.name='LCD '+art;o.data.materials[0]=m
 t=m.node_tree.nodes.new('ShaderNodeTexImage');t.image=b.data.images.load(os.path.abspath('Displays/'+art+'.png'),check_existing=True)
 p=m.node_tree.nodes.get('Principled BSDF').inputs
 m.node_tree.links.new(t.outputs[0],p['Emission Color']);p['Emission Strength'].default_value=.82;p['Roughness'].default_value=.27;p['Specular IOR Level'].default_value=.15
 group=root
def keyboard():
 box('Tastatur',(0,-.211,.014),(.465,.148,.025),'292b2e',.009)
 for row in range(6):
  for col in range(21):
   if row==0 and col in range(4,11):continue
   x=(col-10)*.0211
   if col==4 and not row:x+=.0633
   box('Taste',(x,-.266+row*.0215,.029),(.145 if not row and col==4 else .0194,.019,.01),'434447' if row else '333538',.003)
   if row and col<15:box('Legende',(x-.003,-.263+row*.0215,.0342),(.003,.0009,.00045),'e3e3df')
 ball('Maus',(.322,-.206,.023),(.036,.064,.021),'282c2f')
 rod('Mausrad',(.319,-.182,.041),(.325,-.182,.041),.007,'8b9296+',16)
for j,art in enumerate(['Verkauf','Lager','Kasse','Verkauf','Kasse']):
 start(['Monitor Verkauf','Monitor Lager','Monitor Kasse','Computer','Kasse'][j]);screen(art)
 if j>=3:keyboard()
 export();root.location=((j%3-1)*.86,2.7*(j//3),0)
b.ops.file.pack_all()
save('Monitore')
