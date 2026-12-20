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
	assert(!c.allowed(Vector2(101.6,-6.)) and !c.allowed(Vector2(3,-16)))
	g.Service.admin(g)
	g._process(.02)
	assert(c.winterbar.bar.visible and c.wing.salon.room.visible)
	assert(c.wing.salon.tills[1].visible)
	for i in 75:
		var p=Vector2(101.6,-3.9-i*.067)
		assert(c.allowed(p),str(p))
	for i in 78: assert(c.allowed(Vector2(3,-11-i*.1)))
	assert(!c.allowed(Vector2(104,-9.5)))
	assert(c.allowed(Vector2(101,-9.5)))
	assert(g.Seating.seats(g).has("salon1"))
	for spot in [[Vector2(1.7,-7.2),PI/2,-6],[Vector2(95.69,-8.31),PI,-5]]:
		g.pos=spot[0]
		g.yaw=spot[1]
		g._process(.016)
		assert(g.target==spot[2],str(g.target))
	for i in 5: g.screens.winter_select(i,0)
	print("LESESALON OK")
	g.sound.stop_audio()
	g.queue_free()
	await process_frame
	quit()
