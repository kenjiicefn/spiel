extends RefCounted
const Craft=preload("res://kern/crafts.gd")
const Glass=preload("res://produkte/manufaktur.gd")
const DARK="183333"
const GOLD="dbab63"
const MILK="fff0ce"
var lift=Node3D.new()
var deck
var ticket
var old=Node3D.new()
var bar=Node3D.new()
var units=[]
var pastry=[]
var case_key=[]
const Menu=preload("res://laden/speisekarte.gd")

func build(city):
	city.add_child(lift)
	lift.position=Vector3(.68,0,-5.65)
	lift.add_child(preload("res://laden/blender/speiseaufzug.scn").instantiate())
	deck=preload("res://laden/blender/liftboden.scn").instantiate()
	lift.add_child(deck)
	deck.position.y=1.09
	ticket=city.signpost("LIFT",1.07,2.1,-5.65,.075,PI/2)
	ticket.reparent(lift,true)
	city.add_child(old)
	city.add_child(bar)
	var first=city.get_child_count()
	var street=city.g
	city.g=Craft.new(old,true)
	preload("res://laden/lager.gd").rack(city,.65)
	city.g.finish()
	city.g=street
	for node in city.get_children().slice(first): node.reparent(old,false)
	bar.position=Vector3(.65,0,-7.54)
	bar.rotation.y=PI/2
	var g=Craft.new(bar,true)
	g.box(Vector3(.45,.49,0),Vector3(2.42,.97,.708),DARK)
	g.box(Vector3(.45,.995,0),Vector3(2.47,.077,.775),"d1b78c")
	for i in 3:
		var x=-.35+.8*i
		g.box(Vector3(x,.53,.371),Vector3(.746,.8,.046),"336258")
		g.box(Vector3(x,.824,.41),Vector3(.32,.021,.036),GOLD)
	g.finish()
	for i in 4:
		var n=Node3D.new()
		bar.add_child(n)
		units.append(n)
		n.position=Vector3(-1.22 if i==0 else -.35+.8*(i-1),0 if i==0 else 1.034,0)
		g=Craft.new(n,true)
		match i:
			0:
				g.box(Vector3(0,1.14,-.314),Vector3(.91,2.24,.087),DARK)
				for side in [-1,1]:
					g.box(Vector3(side*.421,1.14,0),Vector3(.067,2.24,.718),"b4c1be")
					g.box(Vector3(side*.368,1.14,.28),Vector3(.022,1.81,.022),"fffaff",Vector3.ZERO,true)
				for y in [.146,2.142]: g.box(Vector3(0,y,0),Vector3(.88,.249,.71),DARK)
				for j in 4:
					var y=.291+.435*j
					g.box(Vector3(0,y,0),Vector3(.81,.036,.641),"b4c1be")
					for k in 4:
						var p=Vector3((k-1.5)*.177,y+.024,.116)
						g.shape("tube",p+Vector3.UP*.135,Vector3(.142,.27,.142),MILK)
						g.shape("pot",p+Vector3.UP*.287,Vector3(.142,.068,.142),MILK)
						g.shape("tube",p+Vector3.UP*.182,Vector3(.144,.115,.144),["315265","336258","963e4d","336258"][j])
						g.shape("tube",p+Vector3.UP*.333,Vector3(.09,.036,.09),GOLD)
				glazing(n,g)
				var label=city.signpost("KÜHLUNG    /    4 °C",0,2.135,.36,.069)
				label.reparent(n,false)
			1,3:
				var paint="336258" if i==1 else "963e4d"
				g.box(Vector3(0,.353,-.142),Vector3(.66,.698,.288),paint)
				g.box(Vector3(0,.646,0),Vector3(.689,.182,.593),paint)
				g.box(Vector3(0,.054,0),Vector3(.658,.097,.593),DARK)
				for j in 12: g.box(Vector3((j-5.5)*.048,.108,.142),Vector3(.026,.01,.238),"b4c1be")
				g.shape("tube",Vector3(0,.496,.151),Vector3(.13,.129,.13),"b4c1be")
				g.shape("tube",Vector3(0,.788,-.063),Vector3(.32,.18,.32),"7c9a4a" if i==1 else "66402c")
				g.shape("tube",Vector3(0,.887,-.063),Vector3(.337,.029,.337),DARK)
				preload("res://produkte/barista.gd").new(n).turn(Vector3(0,.113,.153),[[0,0],[66,0],[78,18],[85,183],[82,191],[76,191],[74,177],[67,15],[0,15]],MILK)
				head(n,g,i)
			2:
				for y in [.04,.37,.693]:
					g.box(Vector3(0,y,0),Vector3(.746,.055,.616),DARK)
					g.box(Vector3(0,y-.029,.28),Vector3(.694,.017,.024),"ffe8c8",Vector3.ZERO,true)
				for side in [-1,1]: g.box(Vector3(.35*side,.35,.27),Vector3(.031,.677,.032),GOLD)
				Glass.glass(n,Vector3(0,.352,.297),Vector3(.707,.65,.012))
				for side in [-1,1]:
					Glass.glass(n,Vector3(side*.363,.35,0),Vector3(.012,.65,.574))
					g.box(Vector3(.35*side,.35,-.273),Vector3(.032,.677,.032),DARK)
				g.box(Vector3(0,.35,-.288),Vector3(.707,.665,.023),"234339")
				for k in 4:
					var plate=Node3D.new()
					n.add_child(plate)
					plate.position=Vector3((k%2)*.324-.162,.068+.33*int(k/2),.023)
					var label=city.signpost("",plate.position.x,plate.position.y-.029,.313,.021)
					label.reparent(n,false)
					var tag=preload("res://laden/blender/Tortenpreis.scn").instantiate()
					n.add_child(tag)
					tag.position=Vector3(plate.position.x,plate.position.y-.029,.308)
					pastry.append([plate,label])
		g.finish()

func refresh(s):
	var fit=s.get("winter",{}).get("fit",0)
	lift.visible=bool(fit&32)
	var queue=s.get("winter",{}).get("lift",[])
	var title="LIFT"
	if !queue.is_empty():
		title="KASSE %d\n%s"%[queue[0][0]+1,"Transport" if queue[0][3] else "Küche"]
	if ticket.text!=title: Menu.fit(ticket,title,.54,.055)
	var rise=0.
	var w=s.get("winter",{})
	for lane in [1,2]:
		if w.get("stage",[]).size()<=lane or w.stage[lane]!=1: continue
		if w.orders[lane] in [-1,5,6,7,14]: continue
		if queue.any(func(job): return job[0]==lane): continue
		var elapsed=3.-(w.due[lane]-s.time)
		rise=maxf(rise,smoothstep(0.,1.2,elapsed)*(1.-smoothstep(1.7,3.,elapsed)))
	deck.position.y=1.09+.72*rise
	old.visible=!(fit&1)
	bar.visible=!old.visible
	for j in units.size(): units[j].visible=bool(fit&(1<<j))
	var unlocked=[]
	for id in [2,3,4,11,13]:
		if Menu.Specials.available(s,id): unlocked.append([id,Menu.special_price(s,id)])
	var shift=floori(s.time/12.)%unlocked.size() if unlocked.size()>pastry.size() else 0
	if case_key!=[unlocked,shift]:
		case_key=[unlocked,shift]
		stock_case(unlocked,shift)
	animate(s)

func stock_case(unlocked,shift):
	for k in pastry.size():
		var plate=pastry[k][0]
		var label=pastry[k][1]
		for child in plate.get_children():
			child.hide()
			child.queue_free()
		label.text="Rezept fehlt"
		if unlocked.is_empty(): continue
		var entry=unlocked[(k+shift)%unlocked.size()]
		var id=entry[0]
		var dish=preload("res://spielsystem/winter.gd").MENU[id]
		Menu.fit(label,"%s  %d €"%[dish[0],entry[1]],.279,.021)
		var cake=preload("res://produkte/spezial.gd").make(id)
		cake.scale=Vector3.ONE*1.24
		plate.add_child(cake)

# Sliding panes stay inside the rack footprint even in the narrow service aisle.
var doors=[]
var aperture=0.
var heads={}
var last_time=-1.
var previous_ready=-1
var manual_end=-1.

func glazing(n,g):
	for i in 2:
		var door=Node3D.new()
		n.add_child(door)
		doors.append(door)
		var d=Craft.new(door,true)
		Glass.glass(door,Vector3.ZERO,Vector3(.403,1.77,.013))
		for edge in [-1,1]:
			d.box(Vector3(.193*edge,0,0),Vector3(.018,1.79,.019),DARK)
			d.box(Vector3(0,.881*edge,0),Vector3(.398,.023,.019),DARK)
		if i:
			for y in [-.154,.154]: d.rod(Vector3(-.165,y,0),Vector3(-.165,y,.047),.021,GOLD)
			d.rod(Vector3(-.165,-.154,.047),Vector3(-.165,.154,.047),.029,GOLD)
		d.finish()
	for i in 16: g.box(Vector3((i-7.5)*.047,.139,.358),Vector3(.026,.117,.013),DARK)

func head(n,g,i):
	var accent="80ad54" if i==1 else "71361d"
	var moving=Craft.new(n)
	var jet=moving.shape("tube",Vector3.ZERO,Vector3.ONE,accent)
	var surface=moving.shape("tube",Vector3.ZERO,Vector3.ONE,accent)
	var needle=moving.box(Vector3.ZERO,Vector3(.006,.036,.006),"963e4d")
	heads[i]={"jet":jet,"surface":surface,"needle":needle,"end":-1.,"start":-1.}
	g.shape("tube",Vector3(0,.428,.151),Vector3(.047,.031,.047),GOLD)
	for side in [-1,1]:
		var color=GOLD if side>0 else "b4c1be"
		g.shape("tube",Vector3(.222*side,.628,.311),Vector3(.071,.032,.071),color,Vector3(PI/2,0,0))
		for j in 6: g.box(Vector3(.333*side,.236+j*.035,-.143),Vector3(.009,.013,.187),DARK)
	var center=Vector3(0,.648,.306)
	for j in 2:
		var r=.134-.014*j
		g.shape("tube",center+Vector3(0,0,.01*j),Vector3(r,.018,r),GOLD if !j else MILK,Vector3(PI/2,0,0))
	for j in 13:
		var a=-2.2+j*4.4/12.
		g.box(center+Vector3(.047*sin(a),.047*cos(a),.021),Vector3(.004,.012,.003),DARK,Vector3(0,0,-a))
	for k in 12:
		var a=k*PI/12.
		var b=(k+1)*PI/12.
		g.rod(Vector3(.078+.052*sin(a),.21+.047*cos(a),.153),Vector3(.078+.052*sin(b),.21+.047*cos(b),.153),.014,MILK)

func animate(s):
	var w=s.get("winter",{})
	var now=s.time
	var reset=last_time<0 or now<last_time or !bar.visible
	var dt=0. if reset else minf(.1,now-last_time)
	last_time=now
	var game=bar.get_parent().get_parent()
	var near=bar.visible and game.pos.distance_to(Vector2(1.48,-6.32))<.72
	aperture=0. if reset else move_toward(aperture,1. if near else 0.,dt*1.65)
	for j in 2:
		doors[j].position=Vector3(-.197+j*(.394-.374*smoothstep(0.,1.,aperture)),1.148,.35+.029*j)
	var ready=0
	for count in w.get("ready",[]): ready+=count
	if reset: manual_end=-1.
	elif ready>previous_ready: manual_end=now+1.62
	previous_ready=ready
	for i in heads:
		var h=heads[i]
		var finish=manual_end if i==3 else -1.
		if units[i].visible:
			for lane in 3:
				var dish=w.orders[lane]
				if w.stage[lane]==1 and dish>=0 and preload("res://spielsystem/winter.gd").MENU[dish][1]==i:
					finish=maxf(finish,w.due[lane])
		if finish!=h.end or reset:
			h.start=now
			h.end=finish
		var active=finish>now and units[i].visible
		var t=clampf((now-h.start)/maxf(.01,h.end-h.start),0.,1.) if active else 1.
		var strength=smoothstep(.0,.13,t)*(1.-smoothstep(.85,1.,t))
		var y=lerpf(.154,.289,smoothstep(.07,.88,t))
		h.surface.position=Vector3(0,y,.153)
		h.surface.scale=Vector3(.146,.004,.146)
		h.jet.visible=active and strength>.01
		h.jet.scale=Vector3(.012*strength+.001,.42-y,.012*strength+.001)
		h.jet.position=Vector3(0,(.42+y)*.5,.153)
		var angle=lerpf(-1.97,1.17,strength)+.055*strength*sin(now*24.)
		h.needle.position=Vector3(.016*sin(angle),.648+.016*cos(angle),.332)
		h.needle.rotation.z=-angle
