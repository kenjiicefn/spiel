extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	var s=g.state
	var w=g.city.wing
	for unlocked in [false,true]:
		s.level=unlocked
		s.projects[0]=unlocked
		s.projects[1]=unlocked
		g._process(.01)
		assert(g.city.extension_lights.is_visible_in_tree()==unlocked)
		assert(w.door.visible!=unlocked and w.infill.visible!=unlocked)
		for j in 30:
			var x=4.7+j*.1
			assert(g.city.allowed(Vector2(x if x<6 else x-200.,-5.73)))
			assert(g.city.allowed(Vector2(-4.5-j*.1,2.85)))
	s.jobs[18]=3.
	s.lengths[18]=6.
	g.pos=s.sites[5]+Vector2(0,1)
	g.update_grill_view()
	assert(g.grill_view.visible and g.grill_cam.get_world_3d()==g.cam.get_world_3d())
	w.refresh(s)
	assert(w.steam[0].emitting and !w.steam[1].emitting)
	s.jobs[18]=0.
	w.refresh(s)
	assert(!w.steam[0].emitting)
	print("ATELIER 96 OK")
	quit()
