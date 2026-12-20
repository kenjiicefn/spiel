extends SceneTree

func _initialize():
	run.call_deferred()

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin_base(g)
	var s=g.state
	var wing=g.city.wing
	for id in range(7,14):
		g.build.buy(g,id)
		s.extra.back()[1]=Vector2(98+id-7,1)
	g.build.sync_extra(g)
	for node in g.build.extras:
		assert(node.visible and is_equal_approx(node.position.y,wing.Plan.HEIGHT))
		assert(node.find_children("*","GeometryInstance3D",true,false).size()>0)
	for id in range(8,20):
		var k=int((id-8)/2)
		g.order(id+192)
		s.jobs[id]=s.lengths[id]*.5
		wing.refresh(s)
		assert(wing.output[k][id%2].visible and !wing.output[k][1-id%2].visible)
		assert(wing.lamps[k].visible)
		if k in [1,5]: assert(is_equal_approx(wing.lids[k].rotation.x,-.39 if k==5 else -.08))
		g._process(10.)
		wing.refresh(s)
		assert(s.stock[id]>0 and !wing.lamps[k].visible)
		if k in [1,5]: assert(wing.lids[k].rotation.x< -1.2)
		s.stock[id]=0
		wing.refresh(s)
		assert(!wing.output[k][id%2].visible)
	for id in 20:
		s.tables[0]=s.time-12.
		s.visits[0]=[s.tables[0],0,id]
		g.guests.update_dishes(s)
		assert(g.guests.meals[0].get_meta("id")==id and !g.guests.dishes[0].visible)
	s.time+=10.
	g.guests.update_dishes(s)
	assert(!g.guests.meals[0] and g.guests.dishes[0].visible)
	var mesh=preload("res://kern/kanten.gd").mesh()
	assert(mesh.surface_get_array_len(0)==96)
	assert(mesh.surface_get_array_index_len(0)==324)
	print("MODELLE OK")
	g.queue_free()
	quit()
