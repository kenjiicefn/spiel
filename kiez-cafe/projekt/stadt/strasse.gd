extends RefCounted

const BRASS = "cb9857"
const INK = "233238"
const STONE = "dfceb0"

static func entrance(g,x,z,s,accent,index):
	var origin = Vector3(x,0,z-s*.22)
	var out = Vector3(0,0,-s)
	# Recessed double doors with fluted pilasters and fanlight.
	for side in [-1,1]:
		var post = origin + Vector3.RIGHT*side*1.075
		g.box(post,Vector3(.32,.23,.38),STONE)
		g.box(post+Vector3.UP*1.17,Vector3(.2,2.32,.24),accent)
		for j in [-1,0,1]:
			g.box(post+out*.13+Vector3(j*.057,1.18,0),Vector3(.026,1.96,.032),BRASS)
		g.box(post+Vector3.UP*2.31,Vector3(.34,.14,.36),STONE)
		var door = origin+Vector3.RIGHT*side*.48
		g.box(door+Vector3.UP*1.1,Vector3(.95,2.2,.09),accent)
		g.box(door+Vector3.UP*1.36+out*.05,Vector3(.79,1.52,.025),"344c54")
		g.box(door+Vector3.UP*.316+out*.05,Vector3(.73,.36,.04),INK)
		g.box(door+Vector3.UP*.316+out*.08,Vector3(.65,.28,.035),accent)
		var pull = origin + Vector3(side*.116,.89,0)+out*.145
		g.rod(pull,pull+Vector3.UP*.39,.034,BRASS)
		for y in [0,.38]: g.rod(pull+Vector3.UP*y,pull+Vector3.UP*y-out*.1,.024,BRASS)
		var light = origin+Vector3(side*1.22,1.88,0)+out*.34
		g.rod(light,light-out*.45,.055,INK)
		g.ball(light,Vector3(.195,.295,.195),"ffdb93",true)
		g.shape("pot",light+Vector3.UP*.15,Vector3(.26,.108,.26),INK)
	g.box(origin+Vector3.UP*2.23,Vector3(2.1,.105,.23),BRASS)
	g.box(origin+Vector3.UP*.05+out*.24,Vector3(2.4,.1,.63),STONE)
	if index%3==0:
		for i in 13:
			var a = PI*(i+.5)/13.
			g.box(origin+Vector3(cos(a)*1.13,2.24+sin(a)*.5,0),Vector3(.25,.135,.21),STONE,Vector3(0,0,atan2(.5*cos(a),-1.13*sin(a))))
	else:
		g.box(origin+Vector3.UP*2.53,Vector3(2.5,.15,.39),STONE)
		for i in range(-4,5): g.box(origin+Vector3(i*.21,2.37,0),Vector3(.03,.2,.11),BRASS)

static func bicycle(g,p,paint):
	var back = p+Vector3(-.54,.35,0)
	var front = p+Vector3(.54,.35,0)
	var pedal = p+Vector3(-.085,.31,0)
	var seat = p+Vector3(-.22,.91,0)
	var stem = p+Vector3(.37,.86,0)
	for hub in [back,front]:
		for i in 24:
			var a = TAU*i/24.
			var b = TAU*(i+1)/24.
			var v = hub+Vector3(cos(a),sin(a),0)*.322
			var w = hub+Vector3(cos(b),sin(b),0)*.322
			g.rod(v,w,.046,INK)
			if i%2==0: g.rod(hub,v,.009,"aab8b8")
		g.rod(hub-Vector3.BACK*.06,hub+Vector3.BACK*.06,.064,BRASS)
	for pair in [[back,seat],[back,pedal],[seat,pedal],[pedal,stem],[stem,seat],[front,stem],[stem,stem+Vector3.UP*.21]]:
		g.rod(pair[0],pair[1],.044,paint)
	g.ball(seat+Vector3.UP*.048,Vector3(.28,.083,.167),"643e2a")
	g.rod(stem+Vector3(0,.21,-.26),stem+Vector3(0,.21,.26),.032,INK)
	for side in [-1,1]:
		var grip=stem+Vector3(0,.21,side*.26)
		g.rod(grip,grip-Vector3.RIGHT*.14,.041,"623f2b")
		var crank=pedal+Vector3(.125*side,.093*side,.094*side)
		g.rod(pedal,crank,.024,INK)
		g.box(crank,Vector3(.08,.028,.113),INK)
	g.ball(stem+Vector3(.096,.05,0),Vector3(.12,.098,.098),"ffddb1",true)

static func axle(parent,x,index):
	var pivot=Node3D.new()
	parent.add_child(pivot)
	pivot.position=Vector3(x,.346,0)
	var g=preload("res://kern/crafts.gd").new(pivot,true)
	var count=[5,7,9][index%3]
	for side in [-1,1]:
		var hub=Vector3(0,0,side)
		g.rod(hub*.76,hub*.986,.697,"1a1b1d")
		g.rod(hub*.982,hub*.992,.505,"a6abad")
		g.rod(hub*.99,hub*.996,.45,"34393d")
		for i in count:
			var a=TAU*i/count
			var dir=Vector3(cos(a),sin(a),0)
			g.rod(hub,hub+dir*.226,.048,"c8cece")
			g.ball(hub*1.029+dir*.054,Vector3.ONE*.021,INK)
		g.rod(hub,hub*1.034,.092,BRASS if index%2 else INK)
	g.finish()
	return pivot
