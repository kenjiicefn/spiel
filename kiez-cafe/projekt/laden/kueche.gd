extends RefCounted

const DARK="183832"
const BRASS="d2a569"
const PASS=Rect2(6.32,-.69,4.27,.94)
const BAR="res://produkte/milchbar.gd"

var counter=Node3D.new()
var room=Node3D.new()
var annex=Node3D.new()
var seal=Node3D.new()

func refresh(s):
	annex.visible=s.level and s.get("rear_kitchen",false)
	counter.position.x=1.18 if annex.visible else 0.
	room.position=Vector3(-12,0,-6.5) if annex.visible else Vector3.ZERO

func blocked(p):
	return PASS.has_point(p-Vector2(room.position.x+counter.position.x,room.position.z))

func inside(p):
	return annex.visible and p.x> -5.69 and p.x< -.34 and p.y< -5.49 and p.y> -11.18

func build(city):
	city.wing.right.add_child(room)
	city.add_child(seal)
	city.add_child(annex)
	annex.visible=false
	var cover=preload("res://kern/crafts.gd").new(seal,true)
	cover.box(Vector3(11.15,1.37,-5),Vector3(1.5,2.74,.2),"9c8270")
	cover.finish()
	var shell=preload("res://kern/crafts.gd").new(annex,true)
	for x in [-5.99,-.01]:
		shell.box(Vector3(x,2,-8.25),Vector3(.12,4,6.5),"31594e")
		for y in [.12,1.04]:
			shell.box(Vector3(x, y,-8.25),Vector3(.16,.05,6.5),BRASS)
	for y in [-.086,3.98]:
		shell.box(Vector3(-3,y,-8.25),Vector3(6,.16,6.5),"e0daca" if y>0 else "776e60")
	shell.box(Vector3(-3,2,-11.5),Vector3(6,4,.14),"38584e")
	for z in [-5.96,-8.7,-10.5]:
		shell.box(Vector3(-3,3.83,z),Vector3(3.91,.1,.23),DARK)
		shell.box(Vector3(-3,3.77,z),Vector3(3.8,.025,.15),"ffefca",Vector3.ZERO,true)
		city.wing.light(annex,Vector3(-3,2.88,z))
	shell.finish()
	var a=preload("res://kern/crafts.gd").new(room,true)
	var m=preload("res://produkte/barista.gd").new(room)
	# Keep both approaches and the aisle to the gallery stairs clear.
	for i in 12:
		for j in 10:
			a.box(Vector3(6.25+.5*i,.005,-4.75+.5*j),Vector3(.496,.014,.496),"756f64" if (i+j)%2 else "817b70")
	for i in 24:
		for j in 12:
			a.box(Vector3(6.125+.25*i,1.04+j*.124,-4.826),Vector3(.246,.12,.042),["47756c","39665f","416c64"][(i*7+j*j)%3])
	for x in [6.75,8.35,9.95]:
		m.casing(Vector3(x,2.61,-4.46),Vector3(1.59,.31,.8),.035,"adb6b4",.65)
		for j in 13:
			a.box(Vector3(x+(j-6)*.108,2.453,-4.52),Vector3(.078,.012,.44),"364240")
		a.box(Vector3(x,2.45,-4.15),Vector3(1.36,.018,.048),"ffedc5",Vector3.ZERO,true)
		a.box(Vector3(x,3.33,-4.56),Vector3(.62,1.16,.41),"778282")
	a.finish()
	room.add_child(counter)
	a=preload("res://kern/crafts.gd").new(counter,true)
	m=preload("res://produkte/barista.gd").new(counter)
	a.box(Vector3(8.45,.52,-.22),Vector3(3.75,1,.36),DARK)
	for j in 50:
		a.box(Vector3(6.61+j*.075,.53,-.02),Vector3(.053,.91,.05),"98613c")
	m.casing(Vector3(8.45,1.04,-.22),Vector3(3.81,.085,.54),.018,"ebddc2",.06)
	for x in [6.62,10.28]:
		a.box(Vector3(x,2.46,-.22),Vector3(.1,2.9,.13),DARK)
		for y in [1.14,2.29]: a.box(Vector3(x,y,-.22),Vector3(.115,.05,.15),BRASS)
	a.box(Vector3(8.45,3.14,-.22),Vector3(3.76,1.54,.18),DARK)
	a.box(Vector3(8.45,2.36,-.22),Vector3(3.78,.045,.22),BRASS)
	a.box(Vector3(8.45,2.33,-.22),Vector3(3.55,.018,.067),"ffdeb1",Vector3.ZERO,true)
	var title=city.signpost("K Ü C H E    /    02",8.45,2.71,-.12,.19)
	title.reparent(counter,false)
	a.finish()
	if ResourceLoader.exists(BAR):
		load(BAR).build(counter,Vector3(8.45,1.083,-.22))
