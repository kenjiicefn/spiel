extends RefCounted

# Match Guide.xy with a tilted orthographic camera. One map unit is one pixel.
static func attach(map,nav):
	var pane=SubViewportContainer.new()
	pane.size=Vector2(830,606)
	pane.mouse_filter=Control.MOUSE_FILTER_IGNORE
	map.add_child(pane)
	var view=SubViewport.new()
	view.size=Vector2i(830,606)
	view.own_world_3d=true
	view.transparent_bg=true
	view.msaa_3d=Viewport.MSAA_2X
	pane.add_child(view)
	view.render_target_update_mode=SubViewport.UPDATE_ONCE
	var cam=Camera3D.new()
	view.add_child(cam)
	cam.projection=Camera3D.PROJECTION_ORTHOGONAL
	cam.size=606
	cam.far=2400.
	cam.position=Vector3(0,800,600)
	cam.look_at(Vector3.ZERO)
	cam.current=true
	var sun=DirectionalLight3D.new()
	view.add_child(sun)
	sun.rotation_degrees=Vector3(-52,-29,0)
	sun.light_energy=1.27
	var env=WorldEnvironment.new()
	env.environment=Environment.new()
	env.environment.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
	env.environment.ambient_light_color=Color("fff0d6")
	env.environment.ambient_light_energy=.62
	view.add_child(env)
	var city=Node3D.new()
	view.add_child(city)
	var a=preload("res://kern/crafts.gd").new(city,true)
	for j in [5,6,7,8,9,10,11,13,15,16,17,18]:
		if j in [15,16] and !nav.game.state.permits[j-15]: continue
		var point=nav.xy(nav.GOALS[j])
		var p=Vector3(point.x-415,0,(point.y-303)/.8)
		var h=32. if j>16 else 15.+(j%3)*6.
		var base="ba7740" if j==13 else ("994933" if j==18 else "3e7572")
		var w=69. if j==13 else 49.
		a.box(p+Vector3(4,.3,5),Vector3(w+6,1,39),"1d3636")
		a.box(p+Vector3.UP*h*.5,Vector3(w,h,33),base)
		a.box(p+Vector3.UP*h,Vector3(w+3,2,36),"ecd4a7" if j==13 else "a4baa8")
		a.box(p+Vector3(-9,h+2,1),Vector3(12,3,11),"547474")
		for side in [-1,1]:
			for k in 3:
				a.box(p+Vector3(side*(7+6*k),h*.51,16.7),Vector3(4,8,1),"ffda92",Vector3.ZERO,true)
		if j>16:
			a.box(p+Vector3(0,h*.53,17),Vector3(w,2,2),"ce9e63")
			for k in 7: a.box(p+Vector3((k-3)*6,h*.76,16.9),Vector3(4,8,1),"ffda92",Vector3.ZERO,true)
		for k in 9:
			a.box(p+Vector3((k-4)*5,h*.77,19),Vector3(5,1.3,7),"a94e37" if k%2 else "ead9b4",Vector3(.28,0,0))
	for x in range(-44,49,8):
		if x in [20,28]: continue
		for z in [8.8,19.2]:
			var q=nav.xy(Vector2(x,z))
			var p=Vector3(q.x-415,0,(q.y-303)/.8)
			a.shape("tube",p+Vector3.UP*4,Vector3(2,8,2),"805434")
			a.ball(p+Vector3.UP*10,Vector3(12,15,12),"649566")
	a.finish()
	var marks=Control.new()
	marks.mouse_filter=Control.MOUSE_FILTER_IGNORE
	marks.size=pane.size
	map.add_child(marks)
	marks.draw.connect(nav.markers.bind(marks))
