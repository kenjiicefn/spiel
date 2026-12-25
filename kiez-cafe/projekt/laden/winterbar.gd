extends RefCounted
const Fit=preload("res://laden/einbau.gd")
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
	preload("res://laden/lager.gd").rack(city,.65)
	for node in city.get_children().slice(first): node.reparent(old,false)
	bar.position=Vector3(.65,0,-7.54)
	bar.rotation.y=PI/2
	Fit.put(bar,"Milchbar")
	for i in 4:
		var n=Node3D.new()
		bar.add_child(n)
		units.append(n)
		n.position=Vector3(-1.22 if i==0 else -.35+.8*(i-1),0 if i==0 else 1.034,0)
		match i:
			0:
				Fit.put(n,"Milchkuehler")
				glazing(n)
			1,3:
				Fit.put(n,"Geraet%d"%i)
				head(n,i)
			2:
				Fit.put(n,"Kuchenvitrine")
				Fit.pane(n,Vector3(0,.352,.297),Vector3(.707,.65,.012),PANE)
				for side in [-1,1]: Fit.pane(n,Vector3(side*.363,.35,0),Vector3(.012,.65,.574),PANE)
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

const PANE=Color(.52,.77,.82,.16)
func glazing(n):
	for i in 2:
		var door=Node3D.new()
		n.add_child(door)
		doors.append(door)
		Fit.pane(door,Vector3.ZERO,Vector3(.403,1.77,.013),PANE)
		Fit.put(door,"Kuehlschiebe%d"%i)

func head(n,i):
	var parts=[]
	for part in ["Saft%d"%i,"Saft%d"%i,"Nadel"]: parts.append(Fit.put(n,part))
	heads[i]={"jet":parts[0],"surface":parts[1],"needle":parts[2],"end":-1.,"start":-1.}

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
