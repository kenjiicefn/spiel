extends RefCounted
const Craft=preload("res://kern/crafts.gd")
const Glass=preload("res://produkte/manufaktur.gd")
const Human=preload("res://npc/person.gd")
const WOOD="925738"
const INK="183333"
const GOLD="dbab63"
const CREAM="eee2c9"
const DEPOT={
	"Fach":preload("res://ausbau/depot/Fach.scn"),
	"Aufsatz":preload("res://ausbau/depot/Aufsatz.scn"),
	"Rueckwand":preload("res://ausbau/depot/Rueckwand.scn"),
	"Europalette":preload("res://ausbau/depot/Europalette.scn"),
	"Rampe":preload("res://ausbau/depot/Rampe.scn"),
	"Versand":preload("res://ausbau/depot/Versand.scn"),
	"Marke0":preload("res://ausbau/depot/Marke0.scn"),
	"Marke1":preload("res://ausbau/depot/Marke1.scn"),
	"Marke2":preload("res://ausbau/depot/Marke2.scn"),
	"Marke3":preload("res://ausbau/depot/Marke3.scn"),
	"Marke4":preload("res://ausbau/depot/Marke4.scn"),
	"Marke5":preload("res://ausbau/depot/Marke5.scn"),
	"Marke6":preload("res://ausbau/depot/Marke6.scn"),
	"Marke7":preload("res://ausbau/depot/Marke7.scn"),
}

static func mount(parent,key,p):
	var part=DEPOT[key].instantiate()
	parent.add_child(part)
	part.position=p
	return part

var room=Node3D.new()
var seal=Node3D.new()
var tills=[]
var staff=[]
var guests=[]
var panels=[]
var screens=[]
var registers=[]
var readers=[]
# Armchairs 0 to 3 from left to right, then both reading tables. Placements
# live in state.fixtures under FIRST_PIECE plus this index.
const FIRST_PIECE=30
const CHAIR=Vector2(.39,.36)
const TABLE=Vector2(1.86,.43)
const HOMES=[Vector2(96.07,-11.19),Vector2(97.93,-11.19),Vector2(102.07,-11.19),Vector2(103.93,-11.19),Vector2(97,-12),Vector2(103,-12)]
var pieces=[null,null,null,null,null,null]
var placements=HOMES.map(func(p): return [p,0])
var lifts=[]
var high_racks=[]
var trays=[]
var cartons=[]
var labels=[]
var headers=[]
var top_labels=[]
var top_stock=[]
var pallet_stock=[]
var previous_time=-1.
const Supply=preload("res://spielsystem/winter.gd")
var jets=[]
var actors=[]
var store_extension=Node3D.new()
var racks=Node3D.new()

func actor(x,z,id,angle):
	var a=Human.new()
	room.add_child(a)
	a.build(id)
	a.position=Vector3(x,0,z)
	a.rotation.y=angle
	actors.append(a)
	return a

var game
func build(wing,city):
	game=weakref(city.get_parent())
	wing.gallery.add_child(room)
	wing.gallery.add_child(seal)
	wing.store.add_child(store_extension)
	wing.store.add_child(racks)
	var a=Craft.new(store_extension,true)
	for y in [-.09,3.56]: a.box(Vector3(3,y,-19.4),Vector3(6,.18,10),"827c71")
	for side in [-1,1]:
		var x=3+3*side
		a.box(Vector3(x,1.8,-19.4),Vector3(.18,3.6,10.1),"687574")
		for row in 2:
			var pad=Vector3(3+side*2.,0,-19.37-row*1.72)
			var kind=row+(2 if side>0 else 0)
			mount(store_extension,"Europalette",pad)
			var stack=Node3D.new()
			store_extension.add_child(stack)
			pallet_stock.append([stack,kind])
			preload("res://laden/lager.gd").delivery(stack,pad+Vector3.UP*.15,kind)
			for d in [-1,1]:
				a.box(pad+Vector3(0,.014,d*.72),Vector3(1.52,.012,.06),GOLD)
			a.box(pad+Vector3(-side*.76,.014,0),Vector3(.06,.012,1.48),GOLD)
		for col in 3:
			var p=Vector3(x-.62*side,0,-14.9-col*1.41)
			mount(store_extension,"Fach",p)
			for level in 4:
				var origin=p+Vector3.UP*(.16+.69*level)
				var tag=city.signpost(("A" if side<0 else "B")+str(col+1)+" · 0"+str(level+1),origin.x-side*.46,origin.y+.011,origin.z,.048,-side*PI/2)
				tag.reparent(store_extension,false)
				labels.append([tag,level+(4 if side>0 else 0),col])
				if col==1 and level==3:
					headers.append(rack_label(city,store_extension,side,origin.z,2.77,.061))
				for i in 2:
					var v=origin+Vector3(0,.29,.315-i*.63)
					var box=Node3D.new()
					store_extension.add_child(box)
					box.position=v
					box.rotation.y=-side*PI/2
					var kind=level+(4 if side>0 else 0)
					cartons.append([box,kind,col*2+i])
					mount(box,"Versand",Vector3.ZERO)
					mount(box,"Marke"+str(kind),Vector3.ZERO)
	a.box(Vector3(3,3.32,-16),Vector3(.4,.09,5.6),"fff4d8",Vector3.ZERO,true)
	wing.light(store_extension,Vector3(3,2.8,-16.5))
	wing.light(store_extension,Vector3(3,2.93,-20.4))
	# Flush loading ramp with a steel lip and non-slip strips.
	mount(store_extension,"Rampe",Vector3(3,0,-21.45))
	city.signpost("WARENANNAHME",3,3.16,-23.28,.165).reparent(store_extension,false)
	for level in 3:
		var frame=Node3D.new()
		store_extension.add_child(frame)
		high_racks.append(frame)
		var z=-14.9-level*1.41
		for side in [-1,1]:
			var x=3+side*2.38
			mount(frame,"Aufsatz",Vector3(x,0,z))
			top_labels.append([rack_label(city,frame,side,z,3.261,.045),level,4 if side>0 else 0])
			for k in 4:
				var case_node=Node3D.new()
				frame.add_child(case_node)
				case_node.position=Vector3(x,3.088,z+(k-1.5)*.303)
				var mini=preload("res://laden/lager.gd").mount(case_node,"Karton",Vector3.ZERO)
				mini.scale=Vector3(1.17,.68,.5)
				top_stock.append([case_node,k+(4 if side>0 else 0),[300,450,650][level]])
	a.finish()
	a=Craft.new(seal,true)
	a.box(Vector3(1.6,1.9,-5),Vector3(2,3.8,.2),"284941")
	for i in 10: a.box(Vector3(.7+.2*i,.535,-4.844),Vector3(.154,1.07,.083),"714835")
	a.box(Vector3(1.6,1.095,-4.823),Vector3(2,.048,.12),GOLD)
	a.finish()
	a=Craft.new(room,true)
	for x in [.61,2.59]: a.box(Vector3(x,1.87,-5),Vector3(.12,3.74,.34),WOOD)
	a.box(Vector3(1.6,3.22,-5),Vector3(2,.99,.22),INK)
	city.signpost("LESESALON",1.6,3.14,-4.86,.179).reparent(room,false)
	a.box(Vector3(0,-.17,-9.5),Vector3(12,.34,9),INK)
	for i in 48:
		a.box(Vector3(-5.875+.25*i,0,-9.5),Vector3(.245,.023,9),["926342","805537","966748"][i%3])
	a.box(Vector3(0,3.8,-9.5),Vector3(12,.24,9),CREAM)
	a.box(Vector3(0,1.9,-14),Vector3(12,3.8,.18),"25483f")
	for side in [-1,1]:
		var x=side*3.
		a.box(Vector3(x*2,1.9,-9.5),Vector3(.17,3.8,9),CREAM)
		a.box(Vector3(x,.027,-11.72),Vector3(4.86,.028,3.12),"536964")
		# Two independent acoustic rooms with an open entrance by the centre.
		var panel=Vector3(3.88*side,1.85,-9.5)
		Glass.glass(room,panel,Vector3(4.13,3.67,.029))
		for y in [.13,1.06,2.88,3.62]:
			a.box(Vector3(panel.x,y,-9.5),Vector3(4.23,.091,.13),INK)
		for j in 5: a.box(Vector3(side*(1.79+j*1.04),1.85,-9.5),Vector3(.062,3.7,.12),INK)
		for i in 28:
			a.box(Vector3(side*(1.87+i*.145),.52,-9.5),Vector3(.097,1,.102),WOOD)
		for z in [-7.32,-11.65]:
			wing.light(room,Vector3(x,2.83,z))
			a.rod(Vector3(x,3.65,z),Vector3(x,2.86,z),.022,GOLD)
			a.shape("pot",Vector3(x,2.79,z),Vector3(.64,.23,.55),INK)
			a.ball(Vector3(x,2.66,z),Vector3(.51,.083,.46),"ffe8bd",true)
		for i in 36:
			a.box(Vector3(side*(.21+.155*i),1.76,-13.86),Vector3(.102,3.48,.085),WOOD)
		var table=preload("res://ausbau/kuechentechnik/Lesetisch.scn").instantiate()
		room.add_child(table)
		table.position=Vector3(x,0,-12)
		pieces[4 if side<0 else 5]=table
		var laptop=preload("res://ausbau/kuechentechnik/Leselaptop.scn").instantiate()
		table.add_child(laptop)
		laptop.position=Vector3(-side*.93,.788,.12)
		var light=OmniLight3D.new()
		table.add_child(light)
		light.position=Vector3(0,1.19,.02)
		light.light_color=Color("ffdeae")
		light.omni_range=1.38
		light.light_energy=.34
		for y in [1.32,1.83,2.34]:
			var shelf=preload("res://ausbau/kuechentechnik/Buecherbord.scn").instantiate()
			room.add_child(shelf)
			shelf.position=Vector3(x,y,-13.6)
		for j in [-1,1]:
			var seat=Vector3(x+j*.93,0,-11.19)
			var design=preload("res://ausbau/kuechentechnik/SesselRost.scn") if side<0 else preload("res://ausbau/kuechentechnik/SesselMoos.scn")
			var chair=design.instantiate()
			room.add_child(chair)
			chair.position=seat
			pieces[(0 if side<0 else 2)+(0 if j<0 else 1)]=chair
			if j==side:
				var reader=actor(seat.x,seat.z,4 if side<0 else 7,PI)
				reader.sit(1.)
				var pair=preload("res://npc/tischzeit.gd").make(city,0 if side<0 else 1)
				pair[0].reparent(room,false)
				pair[0].position=Vector3(seat.x,.79,-12)
				pair[0].rotation.y=PI
				pair[1].show()
				readers.append([reader,pair[0],0 if side<0 else 3])
	a.box(Vector3(0,1.85,-11.74),Vector3(.18,3.7,4.52),INK)
	a.finish()
	for i in 2:
		var x=-4.31+i*2.7
		var desk=Node3D.new()
		room.add_child(desk)
		tills.append(desk)
		# Back counter facing the cashier, with a lit pastry case and espresso group.
		var work=Node3D.new()
		desk.add_child(work)
		var lift=Craft.new(desk,true)
		var hatch=preload("res://ausbau/blender/galerielift.scn").instantiate()
		desk.add_child(hatch)
		hatch.position=Vector3(x,2.17,-5.35)
		var bench=Vector3(-5.37,0,-8.05-i*.83)
		lift.box(bench+Vector3.UP*.27,Vector3(.56,.51,.79),WOOD)
		lift.box(bench+Vector3.UP*.514,Vector3(.62,.094,.788),"31695b")
		lift.box(bench+Vector3(-.25,.84,0),Vector3(.12,.62,.792),"31695b")
		lift.finish()
		var platform=preload("res://ausbau/blender/hubtisch.scn").instantiate()
		desk.add_child(platform)
		lifts.append(platform)
		work.position=Vector3(x,0,-5.285)
		work.rotation.y=PI
		var m=preload("res://produkte/barista.gd").new(work)
		var bar=Craft.new(work,true)
		m.casing(Vector3(0,.51,0),Vector3(2.14,1.,.51),.027,INK,.08)
		m.casing(Vector3(0,1.04,0),Vector3(2.19,.062,.56),.021,CREAM,.08)
		for j in 4:
			var u=(j-1.5)*.51
			m.casing(Vector3(u,.52,.264),Vector3(.49,.89,.035),.012,WOOD,.08)
			bar.box(Vector3(u,.843,.298),Vector3(.19,.019,.04),GOLD)
		m.casing(Vector3(.39,1.36,-.104),Vector3(.96,.565,.24),.036,"566862",.61)
		m.casing(Vector3(.39,1.58,.04),Vector3(.98,.19,.376),.032,INK,.31)
		m.casing(Vector3(.39,1.101,.073),Vector3(.96,.061,.356),.014,"969c96",.74)
		for j in 28: bar.box(Vector3(.39+(j-13.5)*.031,1.135,.113),Vector3(.011,.005,.24),INK)
		for u in [.18,.62]:
			bar.shape("tube",Vector3(u,1.454,.139),Vector3(.124,.077,.124),GOLD)
			bar.rod(Vector3(u,1.452,.155),Vector3(u+.06,1.444,.354),.034,INK)
			bar.ball(Vector3(u,1.587,.233),Vector3(.04,.04,.011),"87edcb",true)
		m.cup(Vector3(.62,1.14,.135))
		for y in [1.09,1.39,1.69]:
			bar.box(Vector3(-.566,y,0),Vector3(.826,.03,.462),GOLD)
			if y<1.6:
				for k in 3: m.pastry(Vector3(-.823+.244*k,y+.018,0),.098)
		Glass.glass(work,Vector3(-.566,1.39,.236),Vector3(.82,.6,.012))
		bar.box(Vector3(-.566,1.66,.214),Vector3(.77,.012,.019),"ffedc5",Vector3.ZERO,true)
		bar.finish()
		var jet=Node3D.new()
		work.add_child(jet)
		Craft.new(jet).rod(Vector3(.18,1.421,.14),Vector3(.18,1.258,.14),.008,"80441e")
		jets.append(jet)
		var counter=preload("res://ausbau/kuechentechnik/Salontheke.scn").instantiate()
		desk.add_child(counter)
		counter.position=Vector3(x,0,-6.8)
		var register=preload("res://laden/anzeige.gd").new()
		register.mount(counter,2,Vector3(0,1.083,-.12))
		registers.append(register)
		screens.append(register.main)
		panels.append(register.main)
		var tray=Node3D.new()
		desk.add_child(tray)
		tray.position=Vector3(x+.65,1.086,-6.98)
		trays.append(tray)
		staff.append(actor(x,-5.95,6+i,PI))
		var apron=Craft.new(staff[i],true)
		var height=1. if i==0 else .92
		apron.shape("pot",Vector3(0,1.04*height,.021),Vector3(.422,.59*height,.37),INK)
		apron.box(Vector3(0,1.21*height,.181),Vector3(.23,.268*height,.037),INK)
		apron.box(Vector3(0,1.22*height,.208),Vector3(.133,.046,.014),GOLD)
		for side in [-1,1]: apron.rod(Vector3(side*.1,1.32*height,.18),Vector3(side*.096,1.46*height,.01),.025,WOOD)
		apron.finish()
		guests.append(actor(x,-7.87,10+i,0.))

func rack_label(city,parent,side,z,y,size):
	var panel=preload("res://ausbau/kuechentechnik/Fachleiste.scn").instantiate()
	parent.add_child(panel)
	panel.position=Vector3(3+side*1.9,y,z)
	panel.rotation.y=-side*PI/2
	var tag=city.signpost("",panel.position.x-side*.022,y,z,size,panel.rotation.y)
	tag.reparent(parent,false)
	return tag

static func local_count(total,section):
	var edges=[0,100,200,300,450,650,900]
	return clampi(total-edges[section],0,edges[section+1]-edges[section])

func refresh(s):
	var w=s.get("winter",{})
	var fit=w.get("fit",0)
	store_extension.visible=bool(fit&16)
	for level in 3: high_racks[level].visible=bool(s.get("interior",0)&(4<<level))
	if store_extension.visible:
		for entry in cartons:
			entry[0].visible=Supply.count(s,entry[1])>50*entry[2]
		for entry in pallet_stock:
			entry[0].visible=Supply.count(s,entry[1])>=120
		for entry in top_stock:
			entry[0].visible=Supply.count(s,entry[1])>entry[2]
		for header in headers:
			var title="Kapazität je Zutat   ·   %d"%Supply.capacity(s)
			if header.text!=title: header.text=title
		for entry in top_labels:
			var values=[]
			for k in 4:
				var id=entry[2]+k
				values.append(Supply.ING[id].left(2)+" "+str(local_count(Supply.count(s,id),3+entry[1])))
			var line=" · ".join(values)
			if entry[0].text!=line: entry[0].text=line
		for entry in labels:
			var id=entry[1]
			var title="%s · Fach %d · %d"%[Supply.ING[id],entry[2]+1,local_count(Supply.count(s,id),entry[2])]
			if entry[0].text!=title: entry[0].text=title
	racks.position.z=-10. if store_extension.visible else 0.
	room.visible=bool(fit&32)
	seal.visible=!room.visible
	if !room.visible: return
	furnish(s)
	var dt=clampf(s.time-previous_time,0.,.1)
	previous_time=s.time
	for j in readers.size():
		var reader=readers[j][0]
		var side=-1. if j==0 else 1.
		var seat=placements[readers[j][2]]
		var route=approach(readers[j][2])
		var length=0.
		for i in range(1,route.size()): length+=route[i-1].distance_to(route[i])
		var arrive=length/1.48
		var age=fposmod(s.time+j*23.,57.)
		var travel=minf(age,48.-age)
		reader.visible=s.open and travel>=0. and route.size()>1
		var book=readers[j][1]
		book.visible=reader.visible and travel>=arrive+.7
		if !reader.visible: continue
		var angle=PI+seat[1]*PI/2.
		# The book lies on the table in front of the chair, if there is one.
		var spot=seat[0]+Vector2(0,-.81).rotated(-seat[1]*PI/2.)
		var table=[4,5].any(func(k): return on_piece(spot,k,0.))
		book.visible=book.visible and table
		if "on_lap" in reader: reader.on_lap=!table
		book.position=Vector3(spot.x-100.,.79,spot.y)
		book.rotation.y=angle
		var distance=travel*1.48
		var p=route.front()
		for target in route.slice(1):
			var leg=p.distance_to(target)
			p=p.move_toward(target,distance)
			distance=maxf(0.,distance-leg)
		var heading=Vector2(p.x-100.-reader.position.x,p.y-reader.position.z)
		reader.position=Vector3(p.x-100.,0,p.y)
		reader.rotation.y=atan2(heading.x,heading.y) if heading.length()>.001 else angle
		reader.walk(dt,float(heading.length()>.001))
		# Reach the chair first, then sit down. Leaving plays the same way back.
		reader.sit(clampf((travel-arrive)/.7,0.,1.))
		var turning=0.
		var page=Vector3.ZERO
		if book.visible:
			var beat=fposmod(s.time+j*2.7,6.5)
			turning=smoothstep(0.,.5,beat)*(1.-smoothstep(1.7,2.3,beat))*smoothstep(arrive+.7,arrive+1.2,travel)
			page=reader.to_local(book.to_global(Vector3(-.1+.2*smoothstep(.6,1.5,beat),.07+.05*sin(PI*smoothstep(.6,1.5,beat)),-.05)))
		reader.pose_hand(Vector4(page.x,page.y,page.z,turning))
	var servers=w.staff[2]&~w.rest[2]
	for i in 2:
		var x=-4.31+i*2.7
		tills[i].visible=bool(fit&(64<<i))
		staff[i].visible=tills[i].visible and servers!=0
		servers=servers&(servers-1)
		var before=guests[i].position
		var dish=w.orders[i+1]
		guests[i].visible=s.open and tills[i].visible and dish>=0 and w.stage[i+1]<3
		var tray=trays[i]
		var stage=w.stage[i+1]
		var item=dish if stage in [1,2,3] else -1
		var t=s.time
		var prep=stage==1 and dish>=0
		var cake=dish in [2,3,4]
		var finish=smoothstep(.0,1.,1.-(w.due[i+1]-t)) if prep else 1.
		var remote_order=dish>=0 and dish not in [5,6,7,14]
		var left=w.due[i+1]-t
		# Wait for the kitchen runner before raising and extending the shelf.
		var queued=w.get("lift",[]).any(func(job): return job[0]==i+1)
		var incoming=prep and remote_order and !queued
		var raised=(1.-smoothstep(1.35,3.,left))*smoothstep(0.,.68,left) if incoming else 0.
		var extension=smoothstep(.35,1.,raised)
		lifts[i].position=Vector3(x,1.795+.09*raised,-5.575-.135*extension)
		jets[i].visible=prep and !remote_order and !cake and finish<.1
		var start=Vector3(x+(.56 if cake else -.18),1.41 if cake else 1.14,-5.425)
		if remote_order: start=lifts[i].position+Vector3.UP*.024
		var end=Vector3(x+.65,1.086,-6.98)
		tray.position=start.lerp(end,finish)+Vector3.UP*.31*sin(finish*PI)
		if stage==3:
			var away=clampf((t-w.due[i+1]+8.)/3.,0.,1.)
			guests[i].visible=s.open and tills[i].visible and away<1.
			guests[i].position.z=-7.87-away*.95
			guests[i].position.x=x+away*1.05
			guests[i].pose_hand(Vector4(.18,1.04,.36,1.))
			tray.visible=away<1.
		else:
			tray.visible=!remote_order or !prep or (incoming and left<=3.)
			guests[i].position=Vector3(x,0,-7.87)
			guests[i].pose_hand(Vector4.ZERO)
		guests[i].position.y=0.
		guests[i].rotation.y=0.
		guests[i].sit(0.)
		if prep and remote_order:
			var progress=minf(smoothstep(0.,3.,12.-left),smoothstep(.2,3.2,left))
			var aisle=Vector3(x,0,-8.05-i*.83)
			guests[i].position=Vector3(x,0,-7.87).lerp(aisle,minf(1.,progress*4.)).lerp(Vector3(-5.31,0,aisle.z),clampf((progress-.25)/.75,0.,1.))
			guests[i].rotation.y=PI*.5*smoothstep(.72,1.,progress)
			guests[i].sit(smoothstep(.91,1.,progress))
		var movement=guests[i].position-before
		if movement.length_squared()>.000001 and guests[i].seated<.2:
			guests[i].rotation.y=atan2(movement.x,movement.z)
		elif stage==3:
			guests[i].rotation.y=atan2(1.05,-.95)
		guests[i].walk(dt,float(guests[i].visible))
		if stage==3:
			var grip=guests[i].transform*Vector3(.18,1.08,.38)
			tray.position=end.lerp(grip,smoothstep(0.,.24,(t-w.due[i+1]+8.)/3.))
		var side=-1
		if stage==2 and dish>=0 and Supply.till_total(s,i+1)>Supply.MENU[dish][3]:
			side=Supply.Sides.fruit_for(s,20+dish)
		elif stage==3:
			side=w.get("paid_sides",{}).get(i+1,-1)
		present(tray,item,side)
		if staff[i].visible:
			staff[i].rotation.y=PI*finish
			staff[i].position.x=x+(-.17 if remote_order else (.4 if cake else -.18))*(1.-finish)+.25*sin(finish*PI)
			staff[i].walk(dt,1.)
			if prep and tray.visible:
				var grip=staff[i].to_local(tray.to_global(Vector3(-.09,.005,-.098) if remote_order else Vector3(-.09,.025,.085)))
				staff[i].pose_hand(Vector4(grip.x,grip.y,grip.z,1.-smoothstep(.72,1.,finish)))
			else:
				staff[i].pose_hand(Vector4(.15,1.12+.016*sin(t*4.),.34,.66 if dish>=0 else 0.))
		var name="KASSE "+("II" if i==0 else "III")
		if dish>=0: name+="\n"+preload("res://spielsystem/winter.gd").MENU[dish][0]
		var status=["EINGABE","ZUBEREITUNG","ABHOLEN","BEZAHLT"][stage] if dish>=0 else "BEREIT"
		if remote_order and prep:
			status="LIFT · %d s"%ceili(maxf(0.,left))
			for job in w.get("lift",[]):
				if job[0]==i+1: status="UNTERWEGS" if job[3] else "KÜCHE"
		var total="   %d €"%Supply.till_total(s,i+1) if dish>=0 else ""
		var product=Supply.MENU[dish][0] if dish>=0 else "Bereit"
		registers[i].show_data(name.get_slice("\n",0),product+total,status)

func furnish(s):
	var plan=s.get("fixtures",{})
	for k in pieces.size():
		var place=plan.get(FIRST_PIECE+k,[HOMES[k],0])
		if placements[k]==place: continue
		placements[k]=place.duplicate()
		routes.clear()
	for k in pieces.size():
		pieces[k].position=Vector3(placements[k][0].x-100.,0,placements[k][0].y)
		pieces[k].rotation.y=placements[k][1]*PI/2.

# Way from the entrance to the side of a chair, then into the seat.
var routes={}
var tills_open=[]
func approach(k):
	var open=tills.map(func(till): return till.visible)
	if open!=tills_open:
		tills_open=open
		routes.clear()
	if routes.has(k): return routes[k]
	var g=game.get_ref()
	if !g or g.guests.paths.city==null: return []
	var finder=g.guests.paths
	routes[k]=[]
	var place=placements[k]
	for offset in [Vector2(.92,0),Vector2(-.92,0),Vector2(0,-.9),Vector2(0,.9)]:
		var gate=place[0]+offset.rotated(-place[1]*PI/2.)
		if !allowed(gate): continue
		var route=finder.solve([Vector2(101.6,-4.58),gate],false)
		if route.size()>1:
			routes[k]=route+[place[0]]
			break
	return routes[k]

static func piece_span(k,turn):
	var half=CHAIR if k<4 else TABLE
	return Vector2(half.y,half.x) if turn%2 else half

func on_piece(p,k,margin=.2):
	var delta=p-placements[k][0]
	var half=piece_span(k,placements[k][1])
	return absf(delta.x)<half.x+margin and absf(delta.y)<half.y+margin

func allowed(p):
	return seat_path(p,Vector2.INF)

# Only the selected armchair may be crossed while sitting down.
func seat_path(p,seat):
	if !shell(p): return false
	for k in pieces.size():
		if on_piece(p,k) and !placements[k][0].is_equal_approx(seat): return false
	return true

# Walls, glass partitions, bookcases and counters.
func shell(p):
	if !room.visible: return false
	var x=p.x-100.
	if p.y> -5.43: return absf(x-1.6)<.66
	if x< -4.85 and p.y< -7.43 and p.y> -9.43: return false
	if absf(x)>5.58 or p.y< -13.49: return false
	if absf(p.y+9.5)<.33 and absf(x)>1.47: return false
	if p.y< -9.19 and absf(x)<.36: return false
	if p.y< -13.18 and absf(absf(x)-3.)<2.01: return false
	for i in 2:
		if tills[i].visible and absf(x+4.31-i*2.7)<1.36 and p.y> -7.52: return false
	return true

func placement_error(k,point,turn,people):
	var half=piece_span(k,turn)
	if point.y+half.y>-9.7 and (point.x-half.x<102.4 or point.y+half.y>-5.7): return "Eingang und Theke frei halten"
	if absf(point.x-100.)-half.x<1.42 and point.y+half.y>-10.35: return "Durchgang in die Lesezimmer frei halten"
	var steps=Vector2i(ceili(half.x/.2),ceili(half.y/.2))
	for i in range(-steps.x,steps.x+1):
		for j in range(-steps.y,steps.y+1):
			if !shell(point+Vector2(i,j)*half/Vector2(steps)*.98): return "Zu nah an der Wand"
	for other in pieces.size():
		if other==k: continue
		var span=half+piece_span(other,placements[other][1])
		var delta=(point-placements[other][0]).abs()
		if delta.x<span.x-.03 and delta.y<span.y-.03: return ("Sessel" if other<4 else "Lesetisch")+" im Weg"
	for who in people:
		if absf(who.x-point.x)<half.x+.16 and absf(who.y-point.y)<half.y+.16: return "Jemand steht im Weg"
	return ""

# One tray moves from the pass to the counter and then into the guest's hands.
func present(tray,item,side):
	if tray.get_meta("dish",-1)==item and tray.get_meta("fruit",-1)==side: return
	tray.set_meta("dish",item)
	tray.set_meta("fruit",side)
	for old in tray.get_children():
		tray.remove_child(old)
		old.queue_free()
	if item<0: return
	var dish=preload("res://produkte/spezial.gd").make(item)
	tray.add_child(dish)
	if side<0 or side>=3: return
	var board=preload("res://ausbau/kuechentechnik/Servierbrett.scn").instantiate()
	tray.add_child(board)
	dish.position+=Vector3(-.079,.016,0)
	var plate=preload("res://npc/atelier/obstteller.scn").instantiate()
	tray.add_child(plate)
	plate.position=Vector3(.126,.016,0)
	for j in 2:
		var cut=preload("res://npc/fruchtteller.gd").CUTS[side].instantiate()
		tray.add_child(cut)
		cut.position=plate.position+Vector3(0,.008,.004 if j==0 else -.004)
		cut.rotation.y=j*PI
