extends RefCounted

const WC=preload("res://sanitaer.gd")
const Form=preload("res://barista.gd")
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
		c.box(x, .666,wall,w,1.33,.124,GREEN)
		c.box(x,1.35,wall,w,.03,.146,BRASS)
	c.box(right if team else left,1.5,z,.12,3,d,GREEN)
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
		c.block(u,back+.63,.57,1.04)
		c.box(u,2.951,back+1.26,.91,.048,.14,"fff5df",true)
		if team: continue
		# Open cubicle fronts, with side screens and a clear aisle to the sinks.
		var edge=u+.87
		c.box(edge,1.134,back+1.13,.09,2.16,2.21,GREEN)
		c.block(edge,back+1.13,.09,2.21)
		c.box(edge-.257,1.17,back+2.212,.57,2.09,.076,"946546")
		c.block(edge-.257,back+2.212,.57,.076)
		c.signpost("0"+str(j+1),edge-.257,1.75,back+2.259,.114)
		c.g.rod(Vector3(edge-.461,1.01,back+2.28),Vector3(edge-.461,1.31,back+2.28),.026,BRASS)
		for y in [.08,2.22]: c.box(edge,y,back+1.13,.104,.052,2.23,BRASS)
	var sinks=1 if team else 2
	var mid=right-.78 if team else left+1.97
	var length=1.18*sinks
	c.block(mid,front-.39,length,.69)
	m.casing(Vector3(mid,.59,front-.39),Vector3(length,.52,.62),.031,"855339",.06)
	m.casing(Vector3(mid,.865,front-.39),Vector3(length+.04,.066,.671),.026,CREAM,.08)
	for i in sinks:
		var u=mid+(i-(sinks-1)*.5)*1.13
		var p=Vector3(u,.898,front-.445)
		m.turn(p,[[0,0],[150,0],[209,48],[240,132],[234,141],[220,141],[191,62],[116,24],[0,24]],"fffdf1")
		m.turn(p,[[0,24],[26,24],[26,28],[0,28]],BRASS,.71)
		c.g.rod(p+Vector3(0,0,.263),p+Vector3(0,.27,.263),.035,BRASS)
		c.g.rod(p+Vector3(0,.27,.263),p+Vector3(0,.27,.077),.033,BRASS)
		m.casing(Vector3(u,1.774,front-.084),Vector3(.848,1.08,.054),.026,BRASS,.64)
		m.casing(Vector3(u,1.774,front-.115),Vector3(.807,1.038,.017),.008,"a6c0c2",.55)
		c.box(u,2.39,front-.162,.806,.055,.139,"ffedc5",true)
	c.lamp(x,2.62,z,1.67,5.6)
	c.box(x,2.955,front-1.136,w*.55,.039,.127,"fff5db",true)
