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
	g.Service.admin(g)
	g._process(.01)
	c.passage._process(1.)
	var a=g.team.staff[0]
	var s=g.state
	for stars in [1,2,3,4,5]:
		s.pickup=0.
		s.stars[0]=stars
		var duration=g.biz.TRIP-.4*(stars-1)
		for frame in range(roundi(duration*40)):
			s.time=frame*.05
			g.team.update(s,g.biz,.05,0)
			assert(c.allowed(Vector2(a.position.x,a.position.z)))
			if frame==roundi(duration*20)-1:
				assert(a.position.distance_to(g.biz.ROUTE.back())<.05)
				assert(!g.team.carry.visible)
		assert(a.position.distance_to(g.biz.ROUTE.front())<.05)
		assert(g.team.carry.visible)
	print("LIEFERWEG OK")
	g.sound.stop_audio()
	g.queue_free()
	await process_frame
	quit()
