extends RefCounted

const Form=preload("res://produkte/barista.gd")
const Craft=preload("res://kern/crafts.gd")
const CREAM="fff0ce"
const GOLD="dbab63"

static func make(id):
	var node=Node3D.new()
	var m=Form.new(node)
	var g=Craft.new(node,true)
	var origin=Vector3.ZERO
	m.turn(origin,[[0,0],[92,0],[118,9],[122,14],[119,18],[94,10],[0,10]],CREAM)
	m.turn(origin,[[118,16],[122,16],[122,18],[118,18]],GOLD,.54)
	if id>=10:
		signature_dish(id,m,g)
	elif id in [2,3,4]:
		var color=["c74461","f3cd81","733a28"][id-2]
		for level in 4:
			var y=10+16*level
			m.turn(origin,[[0,y],[69,y],[69,y+15],[0,y+15]],color if level%2==0 else CREAM)
		m.turn(origin,[[0,74],[69,74],[71,79],[69,84],[0,84]],color)
		for j in 9:
			var a=j*TAU/9
			var p=Vector3(.049*sin(a),.089,.049*cos(a))
			g.ball(p,Vector3(.029,.02,.029),CREAM)
			if id==2:
				for k in 6:
					g.ball(p+Vector3(.007*sin(k*PI/3),.012,.007*cos(k*PI/3)),Vector3(.009,.015,.009),"a91e41")
			if id==4: g.shape("ball",p+Vector3.UP*.012,Vector3(.01,.008,.02),"42271c",Vector3(0,a,0))
		if id==3:
			for i in 12:
				var p=Vector3(.032*sin(i*.524),.085,.032*cos(i*.524))
				g.shape("ball",p,Vector3(.009,.004,.024),"e49a24",Vector3(0,i*.524,0))
	else:
		var color=["769550","95b960","","","","976148","b77846","693c2d","522c21","ac4061"][id]
		var cold=id in [1,8,9]
		var h=158 if cold else (76 if id==5 else 108)
		var r=43 if cold else 57
		m.turn(origin,[[0,10],[32,10],[r,h],[r-4,h+1],[r-5,h-7],[0,h-7]],"abc8c9" if cold else "286153")
		m.turn(origin,[[0,h-5],[r-4,h-5],[r-4,h-2],[0,h-2]],color)
		if cold:
			for i in 5:
				g.box(Vector3(.023*sin(i*1.257),h*.001,.023*cos(i*1.257)),Vector3.ONE*.021,"def0ea",Vector3(i,.3,i*.75))
			g.rod(Vector3(.02,.155,0),Vector3(.047,.23,0),.008,"963e4d")
			m.turn(origin,[[36,58],[38,58],[41,102],[39,102]],color)
		else:
			var last=Vector3(.048,h*.001-.018,0)
			for i in 15:
				var a=(i+1)*PI/15
				var next=Vector3(.048+.032*sin(a)-.011*a/PI,h*.001-.018-.026*(1.-cos(a)),0)
				g.rod(last,next,.009,CREAM)
				last=next
			for i in 7:
				g.shape("ball",Vector3(0,h*.001-.001,(i-3)*.008),Vector3(.052-.005*i,.003,.006),CREAM,Vector3(0,.1*sin(i),0))
	g.finish()
	return node

# 10–14 share the saucer, but use separate silhouettes and garnishes.
static func signature_dish(id,m,g):
	var zero=Vector3.ZERO
	if id in [11,13]:
		var matcha=id==13
		var crust="947041" if matcha else "562d24"
		var glaze="77984a" if matcha else "78233f"
		var radius=63 if matcha else 74
		for layer in 3:
			var y=10+19*layer
			m.turn(zero,[[0,y],[radius,y],[radius,y+12],[0,y+12]],crust)
			m.turn(zero,[[0,y+12],[radius-1,y+12],[radius,y+18],[0,y+19]],CREAM)
		m.turn(zero,[[0,67],[radius,67],[radius+1,70],[radius-4,75],[0,75]],glaze)
		for j in 12:
			var a=j*TAU/12
			var p=Vector3(sin(a),0,cos(a))*(radius-12)*.001+Vector3.UP*.079
			if matcha:
				g.shape("ball",p,Vector3(.012,.009,.025),"e6bb76",Vector3(.3,a+.65,.28))
				g.shape("ball",p*.68+Vector3.UP*.024,Vector3(.009,.005,.021),"b9d483",Vector3(0,a,0))
			else:
				g.ball(p,Vector3(.021,.017,.021),CREAM)
				for k in 6:
					g.ball(p+Vector3(.005*sin(k*PI/3),.011,.005*cos(k*PI/3)),Vector3(.007,.009,.007),"c43555")
		return
	var color={10:"894559",12:"476e3d",14:"552e26"}[id]
	var h=130 if id==10 else (155 if id==12 else 92)
	var r=39 if id==12 else 48
	m.turn(zero,[[0,10],[34,10],[36,15],[r,h],[r-3,h+2],[r-5,h-3],[0,h-3]],"99b9b8" if id!=14 else "233e48")
	m.turn(zero,[[34,24],[37,24],[r-2,h-21],[r-4,h-21]],color)
	m.turn(zero,[[r-2,h-3],[r,h-3],[r,h],[r-2,h]],GOLD,.55)
	m.turn(zero,[[0,h-2],[r-4,h-2],[r-5,h],[0,h]],color)
	var top=Vector3.UP*h*.001
	for j in 18:
		var a=j*TAU/18
		var p=top+Vector3(sin(a),0,cos(a))*.026
		g.shape("ball",p,Vector3(.012,.005,.023),CREAM,Vector3(0,a+.52,0))
		if j%3==0:
			if id==12: g.box(p+Vector3.UP*.006,Vector3.ONE*.016,"d7ecdc",Vector3(.4,a,.31))
			else: g.ball(p+Vector3.UP*.007,Vector3.ONE*.012,"be3958" if id==10 else "673426")
	if id==12: g.rod(top+Vector3(.013,0,0),top+Vector3(.042,.057,0),.006,GOLD)
	if id==14:
		for j in 16:
			var a=PI*j/16
			var b=PI*(j+1)/16
			g.rod(Vector3(.042+.03*sin(a),.055+.023*cos(a),0),Vector3(.042+.03*sin(b),.055+.023*cos(b),0),.008,GOLD)
