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

# Projecting masonry and folded sheet metal. All pieces share the city batches.
static func roof(g,x,z,s,height,index):
	var ridge=Vector3(x,height,z+s*6.)
	var slate=["384953","465357","684338","425652"][index%4]
	for side in [-1,1]:
		var tilt=Vector3(-side*.355,0,0)
		var center=ridge+Vector3(0,1.26,side*3.06)
		g.box(center,Vector3(11.98,.16,6.66),slate,tilt)
		for j in 17:
			g.box(center+Vector3((j-8)*.72,.092,0),Vector3(.034,.051,6.65),"6b7272",tilt)
		for dx in [-5.95,5.95]:
			for row in 9:
				g.box(ridge+Vector3(dx,.26+row*.236,side*(2.85-row*.315)),Vector3(.07,.24,5.72-row*.63),"826756")
	g.box(ridge+Vector3.UP*2.44,Vector3(12,.21,.23),slate)
	for dx in [-3.6,2.4]:
		var stack=ridge+Vector3(dx,1.48,s*1.1)
		g.box(stack,Vector3(.84,3.16,.65),"885844")
		g.box(stack+Vector3.UP*1.57,Vector3(1,.17,.81),STONE)
		for d in [-.19,.19]:
			g.shape("tube",stack+Vector3(d,1.82,0),Vector3(.27,.38,.27),"ae6546")
			g.shape("tube",stack+Vector3(d,2.015,0),Vector3(.19,.012,.19),INK)

static func surround(g,x,y,z,s,index):
	var c=Vector3(x,y,z)
	var out=Vector3(0,0,-s)
	for side in [-1,1]:
		g.box(c+Vector3(.875*side,0,0)+out*.11,Vector3(.115,2.06,.27),STONE)
		var fold=c+Vector3(.57*side,-.21,0)+out*.162
		for i in 3:
			g.box(fold+Vector3(side*.068*i,0,0),Vector3(.061,1.38,.022),"c4b799" if index%3 else "887766")
	g.box(c+Vector3.UP*1.03+out*.14,Vector3(1.97,.14,.34),STONE)
	g.box(c+Vector3.UP*1.13+out*.17,Vector3(2.07,.059,.43),"f1e4ce")
	g.box(c+Vector3.UP*.98+out*.27,Vector3(.21,.26,.18),"c1a684")

static func side_window(g,p,face):
	var out=Vector3.RIGHT*face
	g.box(p,Vector3(.14,1.98,1.47),"354854")
	for side in [-1,1]:
		g.box(p+out*.08+Vector3(0,0,side*.742),Vector3(.19,2.12,.096),STONE)
		g.box(p+out*.12+Vector3.UP*side,Vector3(.28,.11,1.74),STONE)
	g.box(p+out*.105,Vector3(.061,1.94,.05),INK)
	g.box(p+out*.105+Vector3.UP*.44,Vector3(.06,.054,1.42),INK)

static func goods(g,p,id):
	match id:
		0: # Vacuum tin with rolled rims
			g.shape("tube",p+Vector3.UP*.129,Vector3(.18,.258,.18),"81372b")
			for h in [.009,.252]:
				g.shape("tube",p+Vector3.UP*h,Vector3(.185,.017,.185),"dbab63")
			g.shape("tube",p+Vector3.UP*.13,Vector3(.182,.094,.182),"f0d7ab")
			for side in [-1,1]:
				g.shape("ball",p+Vector3(side*.091,.129,0),Vector3(.012,.061,.038),"472c22",Vector3(.45,0,0))
		1: # Returnable milk bottle
			g.shape("tube",p+Vector3.UP*.119,Vector3(.145,.238,.145),"fff4d8")
			g.shape("pot",p+Vector3.UP*.261,Vector3(.145,.064,.145),"fff4d8")
			g.shape("tube",p+Vector3.UP*.307,Vector3(.092,.044,.092),"fff4d8")
			for h in [.133,.335]:
				g.shape("tube",p+Vector3.UP*h,Vector3(.148,.095,.148) if h<.2 else Vector3(.105,.029,.105),"315265")
		2: # Wrapped puff pastry rolls
			for i in 3:
				var at=p+Vector3(0,.054+.092*i,0)
				g.shape("tube",at,Vector3(.1,.197,.1),"edcf91",Vector3(PI/2,0,0))
				g.shape("tube",at,Vector3(.104,.125,.104),"336258",Vector3(PI/2,0,0))
		3:
			for i in 2:
				var at=p+Vector3(0,.061+.124*i,0)
				g.shape("tube",at,Vector3(.184,.118,.184),"e6aa43")
				g.shape("tube",at,Vector3(.187,.046,.187),"963e4d")
				g.shape("tube",at+Vector3.UP*.06,Vector3(.139,.005,.139),"ffe9c9")

static func display(g,p,title,tone):
	# A shallow display cabinet fits inside the existing gondola footprint.
	g.box(p+Vector3.UP*.87,Vector3(.704,1.73,.19),"b38354")
	for side in [-1,1]:
		g.box(p+Vector3(side*.342,.89,-.067),Vector3(.036,1.73,.11),INK)
	for level in 3:
		var shelf=p+Vector3(0,.27+.47*level,-.136)
		g.box(shelf,Vector3(.71,.053,.31),"d1b78c")
		g.box(shelf+Vector3(0,.067,-.147),Vector3(.708,.081,.017),tone)
		for j in 3:
			var at=shelf+Vector3((j-1)*.208,.028,0)
			match title:
				"OBSTHOF":
					for row in 2:
						var center=at+Vector3(.023*row,.094+row*.152,0)
						g.ball(center,Vector3(.181,.166,.183),["b63727","ed982c","8ca846"][level])
						g.rod(center,center+Vector3(.019,.12,0),.012,"513729")
						g.shape("ball",center+Vector3(.044,.094,0),Vector3(.083,.029,.035),"426735",Vector3(0,0,.39))
				"RÖSTEREI":
					goods(g,at,0)
					g.shape("ball",at+Vector3(0,.13,-.09),Vector3(.045,.071,.015),"582e25",Vector3(0,0,.44))
				"BACKSTUBE":
					for layer in 2:
						var loaf=at+Vector3(0,.074+.13*layer,0)
						g.ball(loaf,Vector3(.183,.146,.251),"c4742d" if level%2 else "ac592a")
						for z in [-.06,0,.06]:
							g.shape("ball",loaf+Vector3(0,.063,z),Vector3(.092,.014,.028),"f1ba6d",Vector3(0,.35,0))
	g.box(p+Vector3.UP*1.785,Vector3(.77,.082,.5),INK)
