extends RefCounted

const TYPES=["Vollmilch","Hafer","Mandel"]
const DRINKS=["Cortado","Haferlatte","Mandelmokka"]

static func label(n,p,text,size=.00019):
	var l=Label3D.new()
	l.font=preload("res://fonts/nunito.ttf")
	l.font_size=64
	l.pixel_size=size
	l.text=text
	l.position=p
	l.modulate=Color("fff3dc")
	n.add_child(l)

static func build(room,origin):
	var n=Node3D.new()
	n.name="Milchbar"
	room.add_child(n)
	n.position=origin
	var m=preload("res://produkte/barista.gd").new(n)
	m.mount(preload("res://produkte/bar/Dampf.scn"),Vector3(-1,0,0))
	m.mount(preload("res://produkte/bar/Milchsorten.scn"),Vector3.ZERO)
	for i in 3:
		var p=Vector3(-.25+i*.25,0,0)
		label(n,p+Vector3(0,.186,.069),"K I E Z",.00021)
		label(n,p+Vector3(0,.145,.070),TYPES[i],.00036)
		label(n,p+Vector3(0,.099,.069),"BARISTA   /   1 L",.00017)
		var q=Vector3(.57+i*.246,0,.03)
		var art=preload("res://produkte/crema.gd").make(n,i!=2)
		art.position=q+Vector3.UP*(.0992+i*.023)
		art.scale=Vector3.ONE*.83
		label(n,q+Vector3(0,.052,.059),DRINKS[i],.00019)
	label(n,Vector3(-1,.51,.23),"STEAM   65 °C",.00030)
