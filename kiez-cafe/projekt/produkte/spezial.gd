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
	if id in [2,3,4]:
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
