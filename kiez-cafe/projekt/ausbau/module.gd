extends RefCounted

static func build(n,a,m,id):
	const EDGE="d2ae76"
	const GREEN="1c4841"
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
