extends SceneTree

func _initialize(): run.call_deferred()

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	g.playing=false
	g.ui.hide()
	var s=g.state
	s.arrive=s.time-4.
	s.parallel_item=2
	s.kiosk_tail=[3,1]
	g.Lounge.ready(s,"099")
	g._process(.01)
	assert(s.extra[0][1].y==s.extra[1][1].y)
	for i in 4:
		var station=g.Lounge.active(s,i)
		assert(g.city.allowed(g.Lounge.customer(station)))
	for j in 52:
		assert(g.city.allowed(Vector2(0,.35+j*.1)))
	assert(g.city.pickup.mount.visible)
	for index in 2:
		var model=g.build.extras[index].get_child(0)
		var fitted=false
		for mesh in model.get_children():
			if mesh is MeshInstance3D and mesh.get_aabb().size.is_equal_approx(Vector3(.243,1.15,.12)):
				var bounds=mesh.transform*mesh.get_aabb()
				assert(bounds.end.y<.81 and absf(bounds.get_center().z)<.001)
				fitted=true
		assert(fitted)
	if DisplayServer.get_name()!="headless":
		for view in [
			[Vector3(-1.43,1.31,2.77),Vector3(-1.63,1.15,3.83),"Rueckseite"],
			[Vector3(0,1.66,3.54),Vector3(0,2.1,-.38),"Monitore"],
			[Vector3(0,1.65,5.91),Vector3(0,1.63,1.5),"Terminals"],
			[Vector3(2.15,1.58,1.01),Vector3(.4,1.22,-1.15),"Theke"],
			[Vector3(-3.1,1.62,-2.16),Vector3(-3.24,1.48,-4.51),"Barista"]]:
			g.cam.position=view[0]
			g.cam.look_at(view[1])
			await g.frame("Laden"+view[2])
	s.extra[1][1]=Vector2(2,2)
	g._process(.01)
	assert(s.extra[1][1]==Vector2(2,2))
	assert(g.city.allowed(Vector2(8.45,-.22))==s.rear_kitchen)
	if s.rear_kitchen: assert(!g.city.allowed(Vector2(8.45,-.22)+g.Ausbau.MOVE))
	for j in 16: assert(g.city.allowed(Vector2(5.78,.5-j*.1)))
	for j in 30: assert(g.city.allowed(Vector2(11.25,-.1-j*.1)))
	for site in s.sites: assert(g.city.allowed(site+Vector2(0,.86)))
	print("LADEN OK")
	quit()
