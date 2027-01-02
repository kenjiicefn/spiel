extends RefCounted
const Fit=preload("res://ausbau/einbau.gd")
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
var chart=preload("res://ausbau/landkarte.gd").new()
var steps=preload("res://ausbau/firmenwand.gd").new()

func build(wing,city):
	game=weakref(city.get_parent())
	wing.store.add_child(room)
	room.add_child(door)
	Fit.put(room,"Buero")
	Fit.put(room,"Bueroausstattung")
	door.position=Vector3(6,0,-12.2)
	Fit.put(door,"Buerotuer")
	status=city.signpost("TEAM",5.895,2.96,-12.2,.119,-PI/2)
	status.reparent(room,false)
	var floorboards=preload("res://ausbau/kuechentechnik/Buerodielen.scn").instantiate()
	room.add_child(floorboards)
	floorboards.position=Vector3(8.5,0,-12.2)
	sales.mount(room,3,Vector3(7.62,.87,-13.86))
	inventory.mount(room,4,Vector3(8.48,.87,-13.86))
	var keyboard=preload("res://ausbau/blender/buerotastatur.scn").instantiate()
	room.add_child(keyboard)
	keyboard.position=Vector3(8.08,.864,-13.41)
	var safe=preload("res://laden/atelier/0.scn").instantiate()
	room.add_child(safe)
	safe.position=Vector3(10.21,0,-13.66)
	hinge=safe.get_node("Hinge")
	room.add_child(steps)
	steps.position=Vector3(6.13,0,-10.83)
	room.add_child(chart)
	chart.position=Vector3(8.02,2.06,-14.29)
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
	chart.refresh(s)
	steps.refresh(s)
	var title="TEAM   /   "+("OFFEN" if unlocked else "GESCHLOSSEN")
	if status.text!=title: status.text=title

func allowed(p):
	if p.x<6.36: return unlocked and absf(p.y+12.2)<.56
	if p.x>10.62 or p.y> -10.38 or p.y< -14.: return false
	# The sideboard under the pin board and the chair at the desk.
	if p.x>8.03 and p.y> -10.82: return false
	if absf(p.x-7.42)<.5 and p.y< -12.46: return false
	if p.x>9.37 and p.y< -12.64: return false
	if p.x>6.49 and p.y< -12.87: return false
	return true
