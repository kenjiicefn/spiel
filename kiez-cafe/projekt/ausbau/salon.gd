extends RefCounted
const Craft=preload("res://kern/crafts.gd")
const Glass=preload("res://produkte/manufaktur.gd")
const Human=preload("res://npc/person.gd")
const WOOD="925738"
const INK="183333"
const GOLD="dbab63"
const CREAM="eee2c9"
var room=Node3D.new()
var seal=Node3D.new()
var tills=[]
var staff=[]
var guests=[]
var panels=[]
var trays=[]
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

func build(wing,city):
	wing.gallery.add_child(room)
	wing.gallery.add_child(seal)
	wing.store.add_child(store_extension)
	wing.store.add_child(racks)
	var a=Craft.new(store_extension,true)
	for y in [-.09,3.56]: a.box(Vector3(3,y,-17.4),Vector3(6,.18,6),"827c71")
	for side in [-1,1]:
		var x=3+3*side
		a.box(Vector3(x,1.8,-17.4),Vector3(.18,3.6,6.1),"687574")
		for col in 3:
			var p=Vector3(x-.62*side,0,-14.9-col*1.41)
			for k in [-1,1]:
				a.box(p+Vector3(0,1.43,k*.675),Vector3(.81,2.86,.059),INK)
			for level in 4:
				var origin=p+Vector3.UP*(.16+.69*level)
				a.box(origin,Vector3(.87,.077,1.36),WOOD)
				for i in 2:
					var v=origin+Vector3(0,.29,.315-i*.63)
					a.box(v,Vector3(.67,.48,.56),"bd8e56")
					a.box(v,Vector3(.68,.492,.086),"dbb684")
					a.box(v-Vector3.RIGHT*.34*side,Vector3(.012,.139,.24),CREAM)
	a.box(Vector3(3,3.32,-16),Vector3(.4,.09,5.6),"fff4d8",Vector3.ZERO,true)
	wing.light(store_extension,Vector3(3,2.8,-16.5))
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
		a.box(Vector3(x,.744,-12),Vector3(3.78,.086,.91),"d1b78c")
		# Brass reading lamp and walnut shelves against the acoustic slats.
		var foot=Vector3(x,.79,-12.23)
		a.shape("tube",foot+Vector3.UP*.025,Vector3(.22,.047,.22),GOLD)
		a.rod(foot,foot+Vector3.UP*.51,.026,GOLD)
		a.shape("pot",foot+Vector3.UP*.55,Vector3(.394,.178,.234),INK)
		a.ball(foot+Vector3.UP*.466,Vector3(.316,.041,.312),"ffdfa1",true)
		for y in [1.32,1.83,2.34]:
			a.box(Vector3(x,y,-13.6),Vector3(3.64,.077,.467),WOOD)
			for k in 21:
				var h=.23+.019*((k*7+int(y*20))%9)
				var book=Vector3(x+side*(k*.113-1.6),y+.041+h*.5,-13.565)
				a.box(book,Vector3(.102,h,.286),["8d4030","284a45","b38354","315265"][(k+int(10*y))%4])
				a.box(book+Vector3(0,h*.24,.145),Vector3(.082,.011,.007),GOLD)
		for dx in [-1.7,1.7]:
			a.box(Vector3(x+dx,.37,-12),Vector3(.082,.74,.78),INK)
		for j in [-1,1]:
			var seat=Vector3(x+j*.93,0,-11.19)
			var fabric="8d4030" if side<0 else "336258"
			a.shape("tube",seat+Vector3.UP*.128,Vector3(.56,.176,.56),INK)
			a.box(seat+Vector3.UP*.39,Vector3(.797,.27,.68),fabric)
			a.box(seat+Vector3(0,.76,.319),Vector3(.8,.802,.158),fabric,Vector3(.13,0,0))
			for d in [-1,1]:
				a.box(seat+Vector3(.37*d,.539,0),Vector3(.11,.38,.72),fabric)
				a.box(seat+Vector3(.37*d,.744,0),Vector3(.113,.041,.726),WOOD)
			if j==side:
				var reader=actor(seat.x,seat.z,4 if side<0 else 7,PI)
				reader.sit(1.)
				var pair=preload("res://npc/tischzeit.gd").make(city,0 if side<0 else 1)
				pair[0].reparent(room,false)
				pair[0].position=Vector3(seat.x,.79,-12)
				pair[0].rotation.y=PI
				pair[1].show()
	a.box(Vector3(0,1.85,-11.74),Vector3(.18,3.7,4.52),INK)
	a.finish()
	for i in 2:
		var x=-4.31+i*2.7
		var desk=Node3D.new()
		room.add_child(desk)
		tills.append(desk)
		a=Craft.new(desk,true)
		a.box(Vector3(x,.51,-6.8),Vector3(2.17,1,.84),INK)
		a.box(Vector3(x,1.04,-6.8),Vector3(2.29,.085,.99),CREAM)
		for j in 16: a.box(Vector3(x-1.02+j*.136,.49,-7.244),Vector3(.084,.92,.058),WOOD)
		a.box(Vector3(x,1.21,-6.92),Vector3(.085,.36,.076),GOLD)
		a.box(Vector3(x,1.48,-6.92),Vector3(.883,.441,.08),INK)
		a.box(Vector3(x,1.48,-6.966),Vector3(.836,.382,.018),"285258")
		a.finish()
		var label=city.signpost("",x,1.48,-6.984,.076,PI)
		label.reparent(desk,false)
		panels.append(label)
		var tray=Node3D.new()
		desk.add_child(tray)
		tray.position=Vector3(x+.65,1.086,-6.98)
		trays.append(tray)
		staff.append(actor(x,-5.95,6+i,PI))
		guests.append(actor(x,-7.87,10+i,0.))

func refresh(s):
	var w=s.get("winter",{})
	var fit=w.get("fit",0)
	store_extension.visible=bool(fit&16)
	racks.position.z=-6. if store_extension.visible else 0.
	room.visible=bool(fit&32)
	seal.visible=!room.visible
	if !room.visible: return
	var servers=w.staff[2]&~w.rest[2]
	for i in 2:
		tills[i].visible=bool(fit&(64<<i))
		staff[i].visible=tills[i].visible and servers!=0
		servers=servers&(servers-1)
		var dish=w.orders[i+1]
		guests[i].visible=tills[i].visible and dish>=0 and w.stage[i+1]<3
		var tray=trays[i]
		var item=dish if w.stage[i+1]==2 else -1
		if tray.get_meta("dish",-1)!=item:
			tray.set_meta("dish",item)
			for obj in tray.get_children(): obj.queue_free()
			if item>=0: tray.add_child(preload("res://produkte/spezial.gd").make(item))
		if staff[i].visible:
			staff[i].fabric.set_shader_parameter("reach",Vector4(.28,1.15+.04*sin(s.time*3.),.53,1.) if dish>=0 else Vector4.ZERO)
		var name="KASSE "+("II" if i==0 else "III")
		if dish>=0: name+="\n"+preload("res://spielsystem/winter.gd").MENU[dish][0]
		if panels[i].text!=name: panels[i].text=name

func allowed(p):
	if !room.visible: return false
	var x=p.x-100.
	if p.y> -5.43: return absf(x-1.6)<.66
	if absf(x)>5.58 or p.y< -13.49: return false
	if absf(p.y+9.5)<.33 and absf(x)>1.47: return false
	if p.y< -9.19 and absf(x)<.36: return false
	if p.y< -10.56 and p.y> -12.78 and absf(absf(x)-3.)<2.26: return false
	for i in 2:
		if tills[i].visible and absf(x+4.31-i*2.7)<1.36 and p.y> -7.52: return false
	return true
