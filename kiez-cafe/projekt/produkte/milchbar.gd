extends RefCounted

const STEEL="b9c5c6"
const DARK="1d2b2c"
const TYPES=["Vollmilch","Hafer","Mandel"]
const COLORS=["427ca2","bf8438","618367"]
const DRINKS=["Cortado","Haferlatte","Mandelmokka"]

static func label(n,p,text):
	var l=Label3D.new()
	l.font=preload("res://fonts/nunito.ttf")
	l.font_size=64
	l.pixel_size=.00031
	l.text=text
	l.position=p
	l.modulate=Color("fff3dc")
	n.add_child(l)

static func build(room,origin):
	var n=Node3D.new()
	n.name="Milchbar"
	room.add_child(n)
	n.position=origin
	var a=preload("res://kern/crafts.gd").new(n,true)
	var m=preload("res://produkte/barista.gd").new(n)
	for i in 3:
		var p=Vector3(-.25+i*.25,0,0)
		m.casing(p+Vector3.UP*.135,Vector3(.136,.27,.132),.007,"fff3dc",0.)
		a.box(p+Vector3.UP*.144,Vector3(.138,.165,.134),COLORS[i])
		for side in [-1,1]:
			a.box(p+Vector3(0,.299,.033*side),Vector3(.136,.009,.092),"efe6cc",Vector3(side*.74,0,0))
		a.box(p+Vector3.UP*.339,Vector3(.136,.024,.008),COLORS[i])
		a.shape("tube",p+Vector3(.023,.307,.045),Vector3(.043,.021,.043),COLORS[i],Vector3(.74,0,0))
		label(n,p+Vector3(0,.144,.069),TYPES[i])
		var q=Vector3(.57+i*.246,0,.03)
		m.turn(q,[[0,0],[81,0],[94,12],[92,16],[66,8],[0,8]],"ede2ce")
		m.turn(q,[[0,8],[43,8],[58,101+i*23],[53,101+i*23],[39,16],[0,16]],COLORS[i])
		m.turn(q,[[0,96+i*23],[53,96+i*23],[50,99+i*23],[0,99+i*23]],["955434","c98d5a","693921"][i])
		for k in 4:
			a.ball(q+Vector3(0,.1+i*.023,k*.014-.024),Vector3(.065-.012*k,.003,.012),"fff2d6")
		label(n,q+Vector3(0,.052,.059),DRINKS[i])
	# Twin steam wands above a removable slotted drip tray.
	var b=Vector3(-1,0,0)
	m.casing(b+Vector3.UP*.035,Vector3(.66,.07,.45),.02,DARK,.3)
	m.casing(b+Vector3(0,.3,-.13),Vector3(.62,.49,.16),.024,STEEL,.7)
	m.casing(b+Vector3(0,.51,0),Vector3(.67,.185,.446),.032,"29594e",.36)
	for j in 28:
		a.box(b+Vector3((j-13.5)*.021,.073,.082),Vector3(.012,.006,.246),STEEL)
	for side in [-1,1]:
		var p=b+Vector3(.17*side,0,.095)
		m.turn(p+Vector3.UP*.415,[[0,0],[38,0],[42,-23],[20,-38],[0,-38]],STEEL,.8)
		a.rod(p+Vector3.UP*.38,p+Vector3(.036,.16,0),.014,STEEL)
		m.turn(p+Vector3.UP*.077,[[0,0],[68,0],[62,123],[60,125],[65,4],[0,4]],STEEL,.73)
		m.turn(p+Vector3(0,.51,.129),[[0,0],[42,0],[39,27],[0,27]],DARK,.3,Vector3(PI/2,0,0))
		a.box(p+Vector3(0,.53,.158),Vector3(.004,.026,.004),"f2d89e")
	a.box(b+Vector3(0,.51,.224),Vector3(.174,.073,.008),DARK)
	label(n,b+Vector3(0,.51,.23),"STEAM   65 °C")
	a.finish()
