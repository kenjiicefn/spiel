extends RefCounted
const Craft=preload("res://kern/crafts.gd")
const Detail=preload("res://produkte/barista.gd")
const DARK="18383b"
const WOOD="a76b44"
const GOLD="dcb570"
var door=Node3D.new()
var room=Node3D.new()
var status
var game
var unlocked=false
const LCD=preload("res://laden/anzeige.gd")
var sales=LCD.new()
var inventory=LCD.new()
var hinge
var last_vault=-1
var opened_until=0.

func build(wing,city):
	game=weakref(city.get_parent())
	wing.store.add_child(room)
	room.add_child(door)
	var a=Craft.new(room,true)
	var m=Detail.new(room)
	for z in [-10.65,-13.75]:
		a.box(Vector3(6,1.8,z),Vector3(.18,3.6,1.4),"687574")
	a.box(Vector3(6,3.12,-12.2),Vector3(.18,.96,1.7),"687574")
	door.position=Vector3(6,0,-12.2)
	var d=Craft.new(door,true)
	d.box(Vector3(0,1.32,0),Vector3(.12,2.64,1.7),DARK)
	for side in [-1,1]:
		for i in 12:
			d.box(Vector3(.065*side,1.3,-.74+.134*i),Vector3(.014,2.48,.117),WOOD)
		d.rod(Vector3(.125*side,.94,.61),Vector3(.125*side,1.28,.61),.043,GOLD)
	d.finish()
	status=city.signpost("TEAM",5.895,2.96,-12.2,.119,-PI/2)
	status.reparent(room,false)
	var floorboards=preload("res://ausbau/kuechentechnik/Buerodielen.scn").instantiate()
	room.add_child(floorboards)
	floorboards.position=Vector3(8.5,0,-12.2)
	a.box(Vector3(8.5,3.58,-12.2),Vector3(5,.18,4.5),"ece6d8")
	for z in [-10.,-14.4]:
		a.box(Vector3(8.5,1.8,z),Vector3(5,3.6,.18),"eee1c9")
	a.box(Vector3(11,1.8,-12.2),Vector3(.18,3.6,4.5),DARK)
	for i in 15:
		a.box(Vector3(6.37+i*.21,1.5,-14.29),Vector3(.135,3.,.04),WOOD)
	m.casing(Vector3(8.05,.81,-13.63),Vector3(2.62,.107,.99),.034,"ce9d71",.35)
	for x in [6.92,9.18]:
		a.box(Vector3(x,.41,-13.63),Vector3(.105,.82,.86),DARK)
	sales.mount(room,3,Vector3(7.62,.87,-13.86))
	inventory.mount(room,4,Vector3(8.48,.87,-13.86))
	var keyboard=preload("res://ausbau/blender/buerotastatur.scn").instantiate()
	room.add_child(keyboard)
	keyboard.position=Vector3(8.08,.864,-13.41)
	var safe=preload("res://laden/atelier/0.scn").instantiate()
	room.add_child(safe)
	safe.position=Vector3(10.21,0,-13.66)
	hinge=safe.get_node("Hinge")
	a.box(Vector3(8.55,3.41,-12.16),Vector3(2.28,.09,.28),"ffefc2",Vector3.ZERO,true)
	a.finish()
	wing.light(room,Vector3(8.5,2.84,-12.1))

func refresh(s):
	var g=game.get_ref()
	if !g: return
	var allowed=g.host or g.allowed_role(g.multiplayer.get_unique_id(),4)
	# Always allow exit, including when a role is revoked in the room.
	var inside=g.pos.x>5.64 and absf(g.pos.y+12.2)<2.21 and g.pos.x<11.1
	unlocked=inside or (allowed and !s.get("office_locked",true))
	door.visible=!unlocked
	var amount=s.get("vault",0)
	if amount!=last_vault:
		if last_vault>=0 and inside and allowed: opened_until=s.time+2.6
		last_vault=amount
	var angle=-1.42 if inside and allowed and s.time<opened_until else 0.
	hinge.rotation.y=move_toward(hinge.rotation.y,angle,2.4*g.get_process_delta_time())
	if room.is_visible_in_tree():
		sales.show_data("VERKAUF","Umsatz   %d €\nGäste   %d"%[s.sales,s.daily],"TAG %d     /     %02d:%02d"%[s.day,int(s.minute/60),int(s.minute)%60])
		inventory.show_data("LAGER","Bohnen %d    Milch %d\nTeig %d    Käse %d"%s.pantry,"LIEFERUNG OFFEN" if s.shipment>=0 else "WARENEINGANG")
	var title="TEAM   /   "+("OFFEN" if unlocked else "GESCHLOSSEN")
	if status.text!=title: status.text=title

func allowed(p):
	if p.x<6.36: return unlocked and absf(p.y+12.2)<.56
	if p.x>10.62 or p.y> -10.38 or p.y< -14.: return false
	if p.x>9.37 and p.y< -12.64: return false
	if p.x>6.49 and p.y< -12.87: return false
	return true
