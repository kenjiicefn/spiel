extends RefCounted

static func build(n,a,m,id):
	const EDGE="d2ae76"
	const GREEN="1c4841"
	if id==24:
		m.turn(Vector3.ZERO,[[0,0],[158,0],[215,380],[225,394],[225,415],[195,415],[190,370],[0,370]],"b96542")
		a.shape("tube",Vector3.UP*.39,Vector3(.39,.016,.39),"452c1e")
		for i in 12:
			var dir=Vector3(sin(i*2.4),0,cos(i*2.4))
			var last=Vector3.UP*.39
			for j in range(1,9):
				var t=j/8.
				var p=Vector3.UP*(.39+(.7+i%4*.11)*t-.42*t*t)+dir*.327*t
				a.rod(last,p,.007,"427246")
				for signum in [-1,1]:
					var side=dir.cross(Vector3.UP)*signum
					a.shape("ball",p+side*.036,Vector3(.029,.013,.124-.046*t),["5e9447","327355","86ab5b"][(i+j)%3],Vector3(.18,i*2.4+PI/2+signum*.31,0))
				last=p
		return
	if id==25:
		a.shape("tube",Vector3.UP*.038,Vector3(.45,.076,.45),GREEN)
		a.rod(Vector3(-.14,.04,0),Vector3(-.14,1.51,0),.026,EDGE)
		for i in 24:
			var t=PI*i/24.
			var u=PI*(i+1)/24.
			a.rod(Vector3(.08-.22*cos(t),1.51+.22*sin(t),0),Vector3(.08-.22*cos(u),1.51+.22*sin(u),0),.024,EDGE)
		m.turn(Vector3(.3,1.28,0),[[198,0],[188,72],[129,156],[35,185],[21,231]],GREEN)
		a.ball(Vector3(.3,1.296,0),Vector3(.33,.145,.33),"ffe6ae",true)
		var light=OmniLight3D.new()
		n.add_child(light)
		light.position=Vector3(.3,1.19,0)
		light.omni_range=2.3
		light.light_energy=.84
		light.light_color=Color("ffdeb5")
		return
	if id==22:
		m.casing(Vector3(0,.51,0),Vector3(1.38,1.02,.58),.025,GREEN,0.)
		m.casing(Vector3(0,1.035,0),Vector3(1.44,.063,.65),.022,"eadfca",.12)
		for j in 17:
			a.box(Vector3((j-8)*.078,.51,.3),Vector3(.06,.91,.032),"865336")
		a.rod(Vector3(-.66,.14,.37),Vector3(.66,.14,.37),.036,EDGE)
		for x in [-.53,.53]: a.rod(Vector3(x,.14,.26),Vector3(x,.14,.37),.025,EDGE)
		return
	if id==23:
		var lamp=OmniLight3D.new()
		lamp.position=Vector3.UP*1.78
		lamp.omni_range=3.6
		lamp.light_color=Color("ffcc88")
		lamp.light_energy=.77
		n.add_child(lamp)
		m.turn(Vector3.ZERO,[[0,0],[205,0],[205,18],[180,40],[19,49],[19,1690],[0,1690]],EDGE,.71)
		a.ball(Vector3.UP*1.78,Vector3.ONE*.245,"fff3bd",true)
		m.turn(Vector3.UP*1.76,[[244,0],[250,12],[114,164],[32,191],[0,191]],GREEN,.36)
		return
	for x in [-.75,.75]:
		m.casing(Vector3(x,1.25,0),Vector3(.076,2.5,.135),.012,GREEN,.18)
		for h in [.08,2.43]: a.box(Vector3(x,h,0),Vector3(.082,.036,.142),EDGE)
	a.box(Vector3(0,2.46,0),Vector3(1.49,.08,.14),GREEN)
	if id==21:
		for j in 11:
			a.box(Vector3((j-5)*.127,2.34,0),Vector3(.085,.17,.085),"96613e")
		return
	var h=.92 if id==20 else 2.4
	a.box(Vector3(0,h*.5,0),Vector3(1.44,h,.08),"b8a989")
	for side in [-1,1]:
		for j in 15:
			a.box(Vector3((j-7)*.095,.44,.054*side),Vector3(.078,.83,.021),"96613e")
		a.box(Vector3(0,.88,.056*side),Vector3(1.44,.041,.046),EDGE)
	if id==20:
		var pane=MeshInstance3D.new()
		pane.mesh=BoxMesh.new()
		pane.mesh.size=Vector3(1.42,1.49,.014)
		pane.position.y=1.665
		var glass=StandardMaterial3D.new()
		glass.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
		glass.albedo_color=Color(.48,.78,.85,.18)
		glass.roughness=.1
		pane.material_override=glass
		n.add_child(pane)
		for x in [-.24,.24]: a.box(Vector3(x,1.67,0),Vector3(.031,1.5,.06),GREEN)
		a.box(Vector3(0,1.99,0),Vector3(1.42,.03,.06),GREEN)
