extends RefCounted

const WC=preload("res://laden/sanitaer.gd")
const Form=preload("res://produkte/barista.gd")
const GREEN="254a44"
const BRASS="d0a165"
const CREAM="eee7d6"

static func build(c,team):
	var left=6. if team else -11.84
	var right=9.42 if team else -6.
	var back=-9.78 if team else -.82
	var front=-5. if team else 5.32
	var w=right-left
	var d=front-back
	var x=left+w*.5
	var z=back+d*.5
	var m=Form.new(c)
	var count=1 if team else 3
	c.box(x,-.085,z,w,.14,d,"837964")
	for i in ceili(w/.49):
		for j in ceili(d/.49):
			var dx=w/ceili(w/.49)
			var dz=d/ceili(d/.49)
			c.box(left+(i+.5)*dx,-.012,back+(j+.5)*dz,dx-.006,.024,dz-.006,["c6bfab","ded9c8"][(i+j)%2])
	c.box(x,3.04,z,w,.12,d,CREAM)
	for wall in [back,front]:
		c.box(x,1.51,wall,w,3.02,.105,CREAM)
		if team: continue
		c.box(x, .666,wall,w,1.33,.124,GREEN)
		c.box(x,1.35,wall,w,.03,.146,BRASS)
	c.box(right if team else left,1.5,z,.12,3,d,"baac97" if team else GREEN)
	if team:
		for i in 7:
			for j in 6:
				c.box(left+.257+i*.488,.25+j*.5,back+.063,.482,.493,.045,["ccbfac","d6cbb8","d0c3ac"][(i+2*j)%3])
		for j in 39:
			c.box(right-.072,1.49,back+.11+j*.12,.063,2.95,.104,"956846" if j%3 else "885938")
		c.box(right-.14,2.89,z,.08,.048,d-.16,"ffe4ad",true)
		c.box(x,2.92,back+.19,w-.18,.06,.076,"fff0c8",true)
	else:
		for j in 2:
			var u=-8.05+j*.99
			var bowl=Vector3(u,.41,front-.325)
			m.casing(bowl+Vector3(0,.465,.194),Vector3(.374,.713,.114),.051,"f6f5ee",.02)
			m.casing(bowl+Vector3(0,.57,.126),Vector3(.283,.399,.034),.016,"e1e4dc",.02)
			m.turn(bowl,[[0,0],[83,0],[114,47],[169,171],[195,217],[193,241],[176,247],[161,227],[119,156],[69,116],[0,113]],"fffdf6")
			m.turn(bowl,[[0,114],[37,114],[37,117],[0,117]],"797d77",.76)
			m.casing(bowl+Vector3(0,.962,.233),Vector3(.167,.176,.041),.017,"abadab",.71)
			c.g.ball(bowl+Vector3(0,.97,.207),Vector3(.056,.056,.018),"283338")
			c.block(u,front-.256,.41,.5)
		for u in [-8.545,-7.555,-6.565]:
			m.casing(Vector3(u,1.082,front-.397),Vector3(.046,1.29,.681),.022,GREEN,.09)
			c.block(u,front-.397,.046,.68)
	var wall_x=left if team else right
	var entry=-5.73 if team else 2.85
	var dir=-1 if team else 1
	for side in [-1,1]:
		c.box(wall_x,1.28,entry+side*(.583 if team else .79),.27,2.56,.073,"6d4630")
	c.box(wall_x,2.57,entry,.27,.11,1.24 if team else 1.65,"6d4630")
	c.box(wall_x+dir*.131,2.858,entry,.079,.35,1.14 if team else 1.51,GREEN)
	c.signpost("TEAM   /   WC" if team else "GÄSTE   /   WC",wall_x+dir*.18,2.86,entry,.122,dir*PI/2)
	for j in count:
		var u=x if team else left+1.01+1.88*j
		var cell=Node3D.new()
		c.add_child(cell)
		cell.name="TeamWC" if team else "GaesteWC"+str(j+1)
		cell.position=Vector3(u-1.33,0,back+2.06)
		WC.build(cell,2)
		if !team:
			WC.build(cell,3)
			var smart=cell.get_node("WC3")
			smart.hide()
			c.washlets.append([cell.get_node("WC2"),smart])
			var shell=Form.new(smart)
			var panel=preload("res://kern/crafts.gd").new(smart,true)
			shell.casing(Vector3(.295,.49,-.072),Vector3(.126,.079,.39),.034,CREAM,.14)
			shell.casing(Vector3(.295,.531,-.072),Vector3(.102,.014,.344),.006,GREEN,.27)
			for k in 5:
				panel.ball(Vector3(.295,.541,.058-.065*k),Vector3(.043,.008,.036),["ff967b","8acde8","76e6c6","f8ce81","dce4ef"][k],true)
			panel.rod(Vector3(0,.416,-.227),Vector3(0,.397,-.149),.027,"cddbdc")
			var screen=preload("res://laden/arbeitsplatz.gd").label(smart,"ECO   /   37 °C",Vector3(0,1.359,-.521),.034,"87ffcf")
			panel.box(Vector3(0,1.36,-.538),Vector3(.32,.083,.024),GREEN)
			panel.finish()
		c.block(u,back+.63,.57,1.04)
		c.box(u,2.951,back+1.26,.91,.048,.14,"fff5df",true)
		if team: continue
		# The three sliding panels retract behind the fixed side panel.
		var edge=u+.87
		c.box(edge,1.134,back+1.13,.09,2.16,2.21,GREEN)
		c.block(edge,back+1.13,.09,2.21)
		c.box(edge-.257,1.17,back+2.312,.57,2.09,.076,"946546")
		c.block(edge-.257,back+2.212,.57,.076)
		c.signpost("0"+str(j+1),edge-.257,1.75,back+2.359,.114)
		c.g.rod(Vector3(edge-.461,1.01,back+2.38),Vector3(edge-.461,1.31,back+2.38),.026,BRASS)
		for y in [.08,2.22]: c.box(edge,y,back+1.13,.104,.052,2.23,BRASS)
	var sinks=1 if team else 2
	var mid=right-.78 if team else left+1.97
	var length=1.18*sinks
	c.block(mid,front-.39,length,.69)
	m.casing(Vector3(mid,.59,front-.39),Vector3(length,.52,.62),.031,"855339",.06)
	m.casing(Vector3(mid,.865,front-.39),Vector3(length+.04,.066,.671),.026,CREAM,.08)
	for i in sinks:
		var u=mid+(i-(sinks-1)*.5)*1.13
		# Two inset vanity drawers, brushed pulls and under-cabinet strip.
		for j in 2:
			var y=.47+.238*j
			m.casing(Vector3(u,y,front-.712),Vector3(1.098,.224,.036),.014,"97603e",.07)
			for hand in [-1,1]:
				c.g.rod(Vector3(u+hand*.102,y+.032,front-.731),Vector3(u+hand*.102,y+.032,front-.77),.014,BRASS)
			c.g.rod(Vector3(u-.125,y+.032,front-.77),Vector3(u+.125,y+.032,front-.77),.016,BRASS)
		c.box(u,.323,front-.66,1.04,.012,.022,"ffdf98",true)
		var p=Vector3(u,.898,front-.445)
		m.turn(p,[[0,0],[150,0],[209,48],[240,132],[234,141],[220,141],[191,62],[116,24],[0,24]],"fffdf1")
		m.turn(p,[[0,24],[26,24],[26,28],[0,28]],BRASS,.71)
		c.g.rod(p+Vector3(0,0,.263),p+Vector3(0,.27,.263),.035,BRASS)
		c.g.rod(p+Vector3(0,.27,.263),p+Vector3(0,.27,.077),.033,BRASS)
		m.casing(Vector3(u,1.774,front-.084),Vector3(.848,1.08,.054),.026,BRASS,.64)
		m.casing(Vector3(u,1.774,front-.115),Vector3(.807,1.038,.017),.008,"a6c0c2",.55)
		c.box(u,2.39,front-.162,.806,.055,.139,"ffedc5",true)
		var soap=p+Vector3(.36,0,.074)
		m.turn(soap,[[0,0],[45,0],[49,8],[49,127],[43,143],[21,150],[0,150]],"a65c29")
		m.turn(soap,[[0,149],[23,149],[23,169],[9,169],[9,194],[0,194]],"242928",.52)
		m.turn(soap,[[49.5,37],[49.5,104]],"efe7d2")
		c.g.rod(soap+Vector3(0,.194,0),soap+Vector3(-.064,.194,-.034),.016,"252521")
		c.g.rod(soap+Vector3(-.064,.194,-.034),soap+Vector3(-.064,.171,-.034),.013,"252521")
	var paper=Vector3(mid-length*.5-.24 if team else mid-length*.5-.25,1.36,front-.163)
	m.casing(paper,Vector3(.32,.44,.173),.038,"303936",.21)
	m.casing(paper+Vector3(0,0,-.088),Vector3(.042,.173,.012),.005,"a4b7b2",.1)
	c.box(paper.x,1.096,paper.z-.033,.206,.145,.007,"f8f6e8")
	c.lamp(x,2.62,z,1.67,5.6)
	c.box(x,2.955,front-1.136,w*.55,.039,.127,"fff5db",true)
