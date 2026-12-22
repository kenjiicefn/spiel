extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g._process(.01)
	var c=g.city
	var bays=c.wing.right.get_children().filter(func(node): return node.has_meta("service_bay"))
	assert(bays.size()==3 and !bays[0].is_visible_in_tree())
	g.Service.admin(g)
	g._process(.01)
	for slot in 3:
		var i=[0,1,5][slot]
		var hood=c.kitchen.ducts[slot]
		var site=g.state.sites[i]
		assert(hood.visible and hood.global_position.is_equal_approx(Vector3(site.x,0,site.y)))
	for bay in bays:
		var aabb=bay.global_transform*bay.get_aabb()
		assert(bay.is_visible_in_tree() and aabb.position.y>1.99 and aabb.end.z< -4.55,str(aabb))
	for i in 41:
		var p=Vector2(5.,-1.6-i*.1)
		assert(c.allowed(p),str(p))
	assert(c.allowed(Vector2(5.48,-1.62)))
	assert(!c.allowed(Vector2(11.42,-.33)))
	g.state.fixtures={18:[Vector2(3.2,3.8),0]}
	c.sync_fixed(g.state,g.guests)
	assert(c.pots[4].position.is_equal_approx(Vector3(3.2,0,3.8)))
	print("PASS Servicewand")
	quit()
