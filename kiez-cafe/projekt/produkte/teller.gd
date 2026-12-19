extends RefCounted

const PORCELAIN="fff4da"
const CHOC="553225"
const CHEESE="ffc14f"

static func make(id):
	var n=Node3D.new()
	n.name="Gericht%d"%id
	if id>=4 and id<8:
		preload("res://stadt/viertel.gd").pastry(n,id-4)
		return n
	var m=preload("res://produkte/barista.gd").new(n)
	var a=preload("res://kern/crafts.gd").new(n,true)
	m.turn(Vector3.ZERO,[[0,0],[69,0],[81,4],[114,14],[115,17],[109,18],[77,10],[0,10]],PORCELAIN)
	var p=Vector3.UP*.011
	var alt=id%2==1
	match id:
		0,1: m.cup(p,true,alt)
		2: m.pastry(p,.14)
		3:
			var layers=3
			for j in layers:
				m.casing(p+Vector3.UP*(.009+.017*j),Vector3(.142,.017,.106),.007,CHEESE if j%2 else "cd7f34",0.)
			for k in range(-3,4):
				a.box(p+Vector3(k*.017,layers*.017,.0),Vector3(.004,.002,.091),"764025",Vector3(0,.17,0))
			for k in 6:
				var x=(k-2.5)*.021
				a.shape("ball",p+Vector3(x,.019,.053),Vector3(.031,.01,.024),"61833a",Vector3(.27,k,.11))
				if k%2: a.shape("tube",p+Vector3(x,.026,.041),Vector3(.041,.006,.041),"c44322")
			for k in 3:
				a.ball(p+Vector3(.081,.007,-.021+.019*k),Vector3(.016,.014,.017),"44562e")
		8,9,14,15:
			preload("res://produkte/backkunst.gd").serve(n,p,id,1.,.17)
			for k in 6:
				a.ball(p+Vector3(.051+.006*k,.002,.066-.003*(k%3)),Vector3(.004,.003,.004),"b97032")
		10,11,12,13,16,17,18,19:
			preload("res://produkte/genuss.gd").make(n,id,p)
	a.finish()
	return n
