extends RefCounted

const DARK="183832"
const BRASS="d2a569"
const PASS=Rect2(6.32,-.69,4.27,.94)
const BAR="res://produkte/milchbar.gd"

var tiles=Node3D.new()
var counter=Node3D.new()
var room=Node3D.new()
var annex=Node3D.new()

func refresh(s):
	annex.visible=s.level and s.get("rear_kitchen",false)
	tiles.visible=!annex.visible
	counter.position=Vector3(2.8,0,3.1) if annex.visible else Vector3.ZERO
	room.position=Vector3(-13.6,0,-10) if annex.visible else Vector3.ZERO

func blocked(p):
	return PASS.has_point(p-Vector2(room.position.x+counter.position.x,room.position.z+counter.position.z))

func inside(p):
	return annex.visible and p.x> -8.67 and p.x< -.34 and p.y< -5.49 and p.y> -14.67

func build(city):
	city.wing.right.add_child(room)
	city.add_child(annex)
	annex.visible=false
	var shell=preload("res://kern/crafts.gd").new(annex,true)
	for x in [-8.99,-.01]:
		shell.box(Vector3(x,2,-10),Vector3(.12,4,10),"31594e")
		for y in [.12,1.04]:
			shell.box(Vector3(x,y,-10),Vector3(.16,.05,10),BRASS)
	shell.box(Vector3(-7.5,2,-5),Vector3(3,4,.14),"38584e")
	shell.box(Vector3(-4.5,2,-15),Vector3(9,4,.14),"38584e")
	shell.box(Vector3(-4.5,3.98,-10),Vector3(9,.16,10),"e0daca")
	shell.box(Vector3(-4.5,-.086,-10),Vector3(9,.16,10),"776e60")
	for i in 18:
		for j in 20:
			shell.box(Vector3(-8.75+.5*i,.005,-14.75+.5*j),Vector3(.496,.014,.496),"756f64" if (i+j)%2 else "817b70")
	for z in [-6.4,-9.6,-12.9]:
		for x in [-6.75,-2.25]:
			shell.box(Vector3(x,3.83,z),Vector3(3.91,.1,.23),DARK)
			shell.box(Vector3(x,3.77,z),Vector3(3.8,.025,.15),"ffefca",Vector3.ZERO,true)
		city.wing.light(annex,Vector3(-4.5,2.88,z))
	var trim=preload("res://produkte/barista.gd").new(annex)
	trim.casing(Vector3(-5.15,3.02,-4.78),Vector3(1.59,.48,.082),.034,BRASS,.55)
	trim.casing(Vector3(-5.15,3.02,-4.734),Vector3(1.53,.42,.032),.019,DARK,.15)
	var sign_text=city.signpost("HINTERKÜCHE",-5.15,3.02,-4.707,.178)
	sign_text.reparent(annex,false)
	shell.box(Vector3(-5.15,3.21,-4.708),Vector3(1.39,.012,.014),"ffebbb",Vector3.ZERO,true)
	shell.finish()
	var a=preload("res://kern/crafts.gd").new(room,true)
	var m=preload("res://produkte/barista.gd").new(room)
	# Keep both approaches and the aisle to the gallery stairs clear.

	room.add_child(tiles)
	var floor_art=preload("res://kern/crafts.gd").new(tiles,true)
	for i in 12:
		for j in 10:
			floor_art.box(Vector3(6.25+.5*i,.005,-4.75+.5*j),Vector3(.496,.014,.496),"756f64" if (i+j)%2 else "817b70")
	floor_art.finish()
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
