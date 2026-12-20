extends RefCounted

const PINE="184638"
const GOLD="dbab63"
const RED="963e4d"
const LIGHT="ffdd93"

static func tree(g,x,z):
	var base=Vector3(x,0,z)
	g.shape("tube",base+Vector3.UP*.43,Vector3(.32,.86,.32),"734831")
	for level in 8:
		var r=1.48-.15*level
		var p=base+Vector3.UP*(.83+.47*level)
		g.shape("cone",p+Vector3.UP*.51,Vector3(2*r,1.42,2*r),PINE)
		for j in 17:
			var a=j*TAU/17+level*.38
			var d=Vector3(sin(a),0,cos(a))
			g.shape("ball",p+d*r*.72,Vector3(.41,.32,r*.94),["235641","356449","1a4336"][j%3],Vector3(.34,a,0))
			var tip=p+d*r*1.09
			g.ball(tip,Vector3.ONE*.138,GOLD if j%2 else RED)
			g.ball(tip+Vector3.UP*.076,Vector3(.046,.037,.046),GOLD)
			g.ball(tip+Vector3.UP*.147-d*.065,Vector3.ONE*.057,LIGHT,true)
	var star=base+Vector3.UP*5.45
	for i in 8:
		var a=i*PI/4
		g.rod(star,star+Vector3(sin(a),cos(a),0)*(.49 if i%2==0 else .28),.046,LIGHT,true)
	for j in 5:
		var p=base+Vector3(.59*sin(j*1.257),.2,.59*cos(j*1.257))
		g.box(p,Vector3(.44,.4,.43),RED if j%2 else "336258")
		g.box(p,Vector3(.06,.41,.445),GOLD)
		g.box(p,Vector3(.451,.41,.061),GOLD)

static func garland(g,x,y,z,width):
	for i in 45:
		var t=i/44.
		var p=Vector3(x+width*(t-.5),y-.39*absf(sin(t*TAU)),z)
		g.shape("ball",p,Vector3(width/28.,.19,.24),PINE if i%2 else "2c593a",Vector3(0,0,.24*sin(t*16.)))
		g.ball(p+Vector3(0,-.076,.105),Vector3.ONE*.047,LIGHT,true)
		if i%4==0: g.ball(p-Vector3.UP*.158,Vector3.ONE*.123,RED if i%8 else GOLD)
