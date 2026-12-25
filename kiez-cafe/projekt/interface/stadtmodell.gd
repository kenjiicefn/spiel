extends RefCounted
const Modell=preload("res://interface/modell.gd")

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
	# Map houses use plain vertex colours, the world shader is made for metres.
	var paint=StandardMaterial3D.new()
	paint.vertex_color_use_as_albedo=true
	paint.vertex_color_is_srgb=true
	paint.roughness=.9
	for j in [5,6,7,8,9,10,11,13,15,16,17,18]:
		if j in [15,16] and !nav.game.state.permits[j-15]: continue
		var point=nav.xy(nav.GOALS[j])
		var p=Vector3(point.x-415,0,(point.y-303)/.8)
		var kind="Kartencafe" if j==13 else ("Kartenmarkt%d"%(j-17) if j>16 else "Kartenhaus%d"%(j%3))
		Modell.put(city,kind,p,paint)
	for x in range(-44,49,8):
		if x in [20,28]: continue
		for z in [8.8,19.2]:
			var q=nav.xy(Vector2(x,z))
			Modell.put(city,"Kartenbaum",Vector3(q.x-415,0,(q.y-303)/.8),paint)
	var marks=Control.new()
	marks.mouse_filter=Control.MOUSE_FILTER_IGNORE
	marks.size=pane.size
	map.add_child(marks)
	marks.draw.connect(nav.markers.bind(marks))
