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
	assert(c.passage.seal.visible and !c.passage.visible)
	assert(c.wing.bath.stairs.closed.visible and !c.wing.bath.stairs.opened.visible)
	assert(g.POINTS[0]==g.FRONT[0])
	g.Service.admin(g)
	g._process(.01)
	c.passage._process(1.)
	assert(!c.passage.seal.visible and c.passage.visible)
	assert(c.wing.bath.stairs.opened.visible and !c.wing.bath.stairs.closed.visible)
	assert(g.state.stars.count(5)==4 and g.state.cleaner==3 and g.state.on_tray.count(true)==2)
	assert(g.team.line.transform==c.appliances.transform)
	for i in 3:
		assert((g.POINTS[i]==g.FRONT[i])==(i<2))
		assert(!c.allowed(g.POINTS[i]))
		g.pos=g.POINTS[i]+(Vector2(0,.94) if i<2 else Vector2(-.94,0))
		g.yaw=0. if i<2 else -PI/2
		g._process(.01)
		assert(c.allowed(g.pos) and g.target==i,str([g.pos,g.target,i]))
	g.pos=Vector2(.59,-12.66)
	g.yaw=PI/2
	g._process(.01)
	assert(c.allowed(g.pos) and g.target not in [0,1,2,28])
	assert(!g.pass_desk.source_near(g,0,g.pos))
	g.pos=Vector2(-5.15,-4.62)
	g.state.kitchen_open=false
	g.jump_height=.98
	assert(g.stride(Vector2(0,-.17))==g.pos)
	g.pos=Vector2(3,6.42)
	assert(g.stride(Vector2(0,.14))!=g.pos)
	g.jump_height=0.
	assert(g.stride(Vector2(0,.14))==g.pos)
	g.state.kitchen_open=true
	c.passage._process(1.)
	var worker=g.team.staff[1]
	for item in [0,12,19]:
		for i in 260:
			var before=worker.position
			g.team.update(g.state,g.biz,.05,item)
			assert(worker.position.distance_to(before)<.18)
			assert(c.allowed(Vector2(worker.position.x,worker.position.z)),str(worker.position))
		assert(worker.position.distance_to(g.Ausbau.world(g.POINTS[0] if item==0 else g.state.sites[int((item-8)/2)]))<1.6,str(worker.position))
	var raw=var_to_bytes(g.state)
	var packet=raw.compress(FileAccess.COMPRESSION_ZSTD)
	print("LAN bytes ",raw.size()," / ",packet.size())
	g.snapshot(packet,raw.size())
	assert(g.state.rear_kitchen)
	print("WERKSTATT OK")
	g.sound.stop_audio()
	g.queue_free()
	await process_frame
	quit()
