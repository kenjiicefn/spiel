extends RefCounted
const Model=preload("res://produkte/barista.gd")
const Craft=preload("res://kern/crafts.gd")
const Shop=preload("res://spielsystem/sortiment.gd")
const GOLD="cc944e"
const GREEN="234c43"
const WHITE="ffe9c9"

static func pastry(node,j):
	var m=Model.new(node)
	var g=Craft.new(node,true)
	var p=Vector3.ZERO
	m.turn(p,[[0,0],[79,0],[106,9],[112,15],[110,18],[79,9],[0,9]],WHITE)
	if j==0:
		for k in 2:
			var ring=TorusMesh.new()
			ring.inner_radius=.021 if k else .023
			ring.outer_radius=.085 if k else .083
			ring.rings=52
			m.part(ring,Vector3.UP*(.041+.01*k),"df6085" if k else "c5782b").scale.y=.83 if k else 1.
		for i in 48:
			var a=i*2.4
			var r=.053+.019*sin(i*7.)
			var u=Vector3(r*sin(a),.077-.005*pow(sin(i*7.),2),r*cos(a))
			g.shape("ball",u,Vector3(.013,.004,.004),[WHITE,"ffe748","63e0b5","70271b"][i%4],Vector3(0,i*1.8,0))
	elif j==1:
		m.turn(p,[[0,9],[43,9],[59,82],[0,82]],"9a532d")
		for i in 32:
			var dir=Vector3(sin(i*TAU/32),0,cos(i*TAU/32))
			g.rod(dir*.043+Vector3.UP*.009,dir*.059+Vector3.UP*.082,.007,"dda965")
		g.ball(Vector3.UP*.088,Vector3(.151,.106,.151),"894122")
		for i in 23:
			var r=.061*sqrt(i/23.)
			g.ball(Vector3(r*sin(i*2.4),.088+.053*sqrt(1.-pow(r/.075,2)),r*cos(i*2.4)),Vector3.ONE*.014,"36190e")
	elif j==2: m.cake(Vector3.UP*.009,g,0)
	else:
		m.turn(p,[[0,9],[78,9],[88,42],[86,49],[0,49]],"c78141")
		m.turn(p,[[0,49],[79,49],[79,53],[70,55],[0,55]],"421b10")
		for i in 10:
			var a=i*TAU/10
			var v=Vector3(.058*sin(a),.058,.058*cos(a))
			g.ball(v,Vector3(.033,.021,.033),WHITE)
			g.shape("ball",v+Vector3.UP*.011,Vector3(.011,.008,.019),"421b10",Vector3(0,a,0))
	g.finish()

static func fountain(root):
	var m=Model.new(root)
	var g=root.g
	var p=Vector3(24,0,31)
	var stone="ccb99b"
	var bronze="33766d"
	m.turn(p,[[0,0],[2820,0],[2860,44],[2860,107],[2790,135],[2720,154],[2690,395],[2770,435],[2810,478],[2810,541],[2760,580],[2540,580],[2500,530],[2500,340],[0,340]],stone)
	m.turn(p,[[2710,350],[2720,370],[2720,391],[2690,403]],GOLD,.56)
	m.turn(p,[[0,360],[596,360],[596,607],[532,668],[410,680],[371,745],[297,970],[305,1094],[492,1190],[915,1315],[1125,1490],[1150,1594],[1121,1650],[1010,1650],[973,1540],[0,1540]],bronze,.41)
	m.turn(p,[[1130,1545],[1163,1558],[1165,1590],[1141,1611]],GOLD,.65)
	m.turn(p,[[0,1590],[274,1590],[240,1730],[136,1820],[111,2010],[150,2071],[0,2071]],stone)
	var liquid=ShaderMaterial.new()
	liquid.shader=preload("res://brunnen.gdshader")
	for ring in [[[0,514],[2512,514]],[[0,1625],[1030,1625]]]:
		m.turn(p,ring,"529f96").material_override=liquid
	for i in 28:
		var a=i*TAU/28
		var d=Vector3(sin(a),0,cos(a))
		g.shape("ball",p+d*2.71+Vector3.UP*.255,Vector3(.109,.13,.06),bronze,Vector3(0,a,0))
		g.rod(p+d*2.55+Vector3.UP*.582,p+d*2.762+Vector3.UP*.582,.009,"776754")
		if i%2: continue
		var last=p+d*1.11+Vector3.UP*1.567
		g.ball(last,Vector3.ONE*.126,GOLD)
		for j in range(1,17):
			var t=j/16.
			var end=p+d*(1.11+.8*t)+Vector3.UP*(1.567+.74*t-1.79*t*t)
			g.rod(last,end,.037-.012*t,"a2e3e5")
			last=end
		root.water.append(root.gift_drop(d))
	for i in 7:
		var a=i*TAU/7.
		var dir=Vector3(sin(a),0,cos(a))
		var last=p+Vector3.UP*2.07
		for j in range(1,17):
			var f=j/16.
			var next=p+dir*.74*f+Vector3.UP*(2.07+3.24*f-3.68*f*f)
			g.rod(last,next,.022,"abdce4")
			last=next

static func furniture(city,id):
	var node=Node3D.new()
	city.add_child(node)
	var g=Craft.new(node,true)
	var m=Model.new(node)
	var p=Vector3.ZERO
	match id:
		0:
			m.turn(p,[[0,0],[209,0],[209,24],[60,56],[17,90],[17,1420],[74,1460],[0,1460]],GOLD,.62)
			m.turn(p,[[279,1280],[288,1287],[172,1630],[170,1644],[155,1644],[260,1280]],WHITE)
			g.ball(Vector3.UP*1.319,Vector3.ONE*.178,"ffcc77",true)
			var bulb=OmniLight3D.new()
			bulb.position.y=1.2
			bulb.omni_range=2.7
			bulb.light_energy=.78
			bulb.light_color=Color("ffbb69")
			node.add_child(bulb)
		1,3:
			var h=.44 if id==1 else .91
			m.turn(p,[[0,0],[173,0],[210,h*900],[232,h*984],[220,h*1000],[0,h*1000]],GREEN if id==1 else "bb694a")
			m.turn(Vector3.UP*h,[[222,-20],[232,-20],[232,2],[0,2]],GOLD,.62)
			g.meshes.leaf=preload("res://laden/interior.gd").foliage()
			for i in 35:
				var a=i*2.4
				var end=Vector3(.198*sin(a),h+(.8 if id==1 else .29)+sin(i*7.)*.142,.204*cos(a))
				g.rod(Vector3.UP*h,end,.012,"60492e")
				g.shape("leaf",end,Vector3(.125,.33,.13),"53723a" if i%2 else "749350",Vector3(.88,a,0))
				if id==3: g.ball(end+Vector3.UP*.091,Vector3.ONE*.083,["d5534e",WHITE,GOLD][i%3])
		2:
			for side in [-1,1]: g.box(Vector3(.278*side,.462,0),Vector3(.034,.924,.37),"794428")
			for k in 3: g.box(Vector3(0,.067+.42*k,0),Vector3(.555,.033,.37),"99562d")
			for k in 2:
				for j in 23: g.box(Vector3(-.246+j*.022,.248+.42*k,0),Vector3(.019,.324,.308),[GREEN,WHITE,"913d21","282934",GOLD][(j*7+k)%5])
			m.turn(Vector3.UP*.924,[[0,0],[157,0],[157,22],[0,22]],"212322")
			g.rod(Vector3(.227,.951,.143),Vector3(.099,.96,.066),.012,GOLD)
		4:
			m.turn(p,[[0,0],[222,0],[226,58],[67,105],[39,174],[39,1350],[0,1350]],GREEN)
			var rot=Vector3(PI/2,0,0)
			m.turn(Vector3.UP*1.49,[[0,-63],[276,-63],[293,-41],[293,40],[283,63],[0,63]],GOLD,.52,rot)
			m.turn(Vector3.UP*1.49,[[0,63],[263,63],[263,69],[0,69]],WHITE,0.,rot)
			for k in 12:
				var a=k*TAU/12
				g.box(Vector3(.224*sin(a),1.49+.224*cos(a),.074),Vector3(.01,.038,.007),GREEN,Vector3(0,0,-a))
			for j in 2:
				var hand=Node3D.new()
				node.add_child(hand)
				hand.position=Vector3(0,1.49,.082+j*.01)
				var len=.14+j*.065
				Craft.new(hand).box(Vector3.UP*len*.5,Vector3(.017,len,.008),GREEN)
				city.hands.append(hand)
		5:
			m.turn(p,[[0,0],[195,0],[201,80],[97,146],[84,548],[296,680],[301,741],[0,741]],"b1a181")
			m.turn(p,[[0,742],[271,742],[271,750],[0,750]],"4babad",.28)
			g.ball(Vector3.UP*.856,Vector3.ONE*.24,GOLD)
			for i in 12:
				var v=Vector3(sin(i*.524),0,cos(i*.524))
				g.rod(Vector3.UP*.88+v*.112,Vector3.UP*.751+v*.22,.013,"99dede")
	g.finish()
	node.hide()
	return node
