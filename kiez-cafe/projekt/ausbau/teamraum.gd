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
	for y in [-.09,3.58]:
		a.box(Vector3(8.5,y,-12.2),Vector3(5,.18,4.5),"977456" if y<0 else "ece6d8")
	for z in [-10.,-14.4]:
		a.box(Vector3(8.5,1.8,z),Vector3(5,3.6,.18),"eee1c9")
	a.box(Vector3(11,1.8,-12.2),Vector3(.18,3.6,4.5),DARK)
	for i in 19:
		a.box(Vector3(6.23+i*.25,.008,-12.2),Vector3(.01,.01,4.24),"6f4831")
	for i in 15:
		a.box(Vector3(6.37+i*.21,1.5,-14.29),Vector3(.135,3.,.04),WOOD)
	m.casing(Vector3(8.05,.81,-13.63),Vector3(2.62,.107,.99),.034,"ce9d71",.35)
	for x in [6.92,9.18]:
		a.box(Vector3(x,.41,-13.63),Vector3(.105,.82,.86),DARK)
	for x in [7.56,8.52]:
		m.casing(Vector3(x,1.39,-13.86),Vector3(.897,.561,.074),.036,"202a31",.25)
		a.box(Vector3(x,1.39,-13.82),Vector3(.84,.5,.015),"194541",Vector3.ZERO,true)
		a.rod(Vector3(x,.86,-13.9),Vector3(x,1.25,-13.9),.041,DARK)
		city.signpost("VERKAUF" if x<8 else "LAGER",x,1.41,-13.797,.071).reparent(room,false)
	for row in 4:
		for col in 13:
			a.box(Vector3(7.74+col*.048,.89,-13.48+row*.046),Vector3(.043,.027,.039),DARK)
	m.casing(Vector3(10.21,.68,-13.66),Vector3(1.05,1.35,1.07),.07,"28383e",.38)
	m.casing(Vector3(10.21,.68,-13.102),Vector3(.9,1.19,.084),.044,"586468",.33)
	a.rod(Vector3(10.16,.71,-13.08),Vector3(10.16,.71,-12.95),.145,GOLD)
	for i in 3:
		a.rod(Vector3(10.16,.71,-12.94),Vector3(10.16+.25*cos(i*TAU/3.),.71+.25*sin(i*TAU/3.),-12.94),.038,GOLD)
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
	var title="TEAM   /   "+("OFFEN" if unlocked else "GESCHLOSSEN")
	if status.text!=title: status.text=title

func allowed(p):
	if p.x<6.36: return unlocked and absf(p.y+12.2)<.56
	if p.x>10.62 or p.y> -10.38 or p.y< -14.: return false
	if p.x>9.37 and p.y< -12.64: return false
	if p.x>6.49 and p.y< -12.87: return false
	return true
