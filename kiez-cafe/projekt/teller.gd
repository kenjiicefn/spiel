extends RefCounted

const PORCELAIN="fff4da"
const CHOC="553225"
const CHEESE="ffc14f"

static func make(id):
	var n=Node3D.new()
	n.name="Gericht%d"%id
	if id>=4 and id<8:
		preload("res://viertel.gd").pastry(n,id-4)
		return n
	var m=preload("res://barista.gd").new(n)
	var a=preload("res://crafts.gd").new(n,true)
	m.turn(Vector3.ZERO,[[0,0],[69,0],[81,4],[114,14],[115,17],[109,18],[77,10],[0,10]],PORCELAIN)
	var p=Vector3.UP*.011
	var alt=id%2==1
	match id:
		0,1: m.cup(p,true,alt)
		2: m.pastry(p,.14)
		3,18,19:
			var layers=5 if id==19 else 3
			for j in layers:
				m.casing(p+Vector3.UP*(.009+.017*j),Vector3(.142,.017,.106),.007,CHEESE if j%2 else "cd7f34",0.)
			for k in range(-3,4):
				a.box(p+Vector3(k*.017,layers*.017,.0),Vector3(.004,.002,.091),"764025",Vector3(0,.17,0))
		8,9,14,15:
			var long_loaf=id>=14
			a.ball(p+Vector3.UP*.035,Vector3(.194,.07,.065 if long_loaf else .121),"ce8138")
			for k in range(-2,3):
				a.box(p+Vector3(.031*k,.068-.003*k*k,0),Vector3(.012,.006,.04),"f2d69a",Vector3(0,.41,0))
			if alt: a.box(p+Vector3.UP*.071,Vector3(.127,.008,.057),CHEESE,Vector3(0,.15,0))
		10,11:
			m.casing(p+Vector3.UP*.011,Vector3(.132,.022,.132),.008,CHOC if alt else "c28133",0.)
			for k in range(-3,4):
				var color="996036" if alt else "f1b558"
				a.box(p+Vector3(.018*k,.024,0),Vector3(.005,.007,.13),color)
				a.box(p+Vector3(0,.024,.018*k),Vector3(.13,.007,.005),color)
		12,13:
			m.turn(p,[[0,0],[29,0],[59,61],[62,66],[55,69],[0,55]],"2c6862",.15)
			for k in 3:
				var v=Vector3(.024*cos(k*TAU/3),.079,.024*sin(k*TAU/3))
				a.ball(p+v,Vector3.ONE*.065,CHOC if alt else "ffe8b2")
			a.box(p+Vector3(.021,.123,.01),Vector3(.025,.092,.008),"da9439",Vector3(0,.19,-.37))
		16,17:
			m.turn(p,[[0,0],[31,0],[34,19],[47,158],[49,161],[46,164],[0,164]],"986348" if alt else "eacbb3",.08)
			for k in 4: a.ball(p+Vector3.UP*(.161+.012*k),Vector3(1,.54,1)*(.087-.015*k),PORCELAIN)
			a.rod(p+Vector3(.024,.146,0),p+Vector3(.057,.262,0),.009,"b44732")
	a.finish()
	return n
