extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.Service.admin(g)
	g._process(.01)
	var s=g.state
	s.outbox=[[3,2,0],[5,1,0],[7,2,0]]
	var kitchen=g.dispatch
	kitchen.update(g)
	assert(kitchen.rack.visible and kitchen.dishes.size()==3)
	g.pos=g.POINTS[2]-Vector2(1.47,0)
	g.cam.global_position=Vector3(g.pos.x,1.63,g.pos.y)
	for id in [7,3,5]:
		var point=kitchen.plate_point(g,id)
		assert(!g.city.allowed(Vector2(point.x,point.z)))
		assert(kitchen.dishes[Vector2i(id,0)].position.is_equal_approx(point))
		g.cam.look_at(point+Vector3.UP*.054)
		assert(g.pass_desk.focus(g)==id)
		assert(s.outbox[g.pass_desk.aim_batch][0]==id)
		kitchen.interact(g,1,g.pos,id)
		assert(s.hands[1]==id)
		kitchen.interact(g,1,g.POINTS[3]-Vector2(0,.6),-2)
		kitchen.update(g)
	assert(kitchen.dishes.is_empty() and kitchen.rack.visible)
	assert(g.pass_desk.focus(g)==-1)
	s.outbox=[[8,2,0],[9,2,0],[10,1,0],[11,1,0]]
	g.city.wing.refresh(s)
	for id in [8,9,10,11]:
		g.pos=kitchen.source(g,id)
		g.cam.global_position=Vector3(g.pos.x,1.63,g.pos.y)
		for piece in g.city.wing.output[int((id-8)/2)][id%2].get_children():
			g.cam.look_at(piece.global_position+Vector3.UP*.054)
			assert(g.pass_desk.focus(g)==id,str(id))
	print("OFENPASS OK")
	quit()
