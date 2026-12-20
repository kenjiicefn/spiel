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
	if c.wing.salon.has_method("seat_path"):
		for side in [-1,1]:
			var key="salon%d"%side
			var seat=g.Seating.seats(g)[key][0]
			g.pos=seat+Vector2(0,.7)
			assert(c.allowed(g.pos) and !c.allowed(seat))
			assert(c.allowed(Vector2(100.+3.*side,-11.1)))
			assert(!g.Seating.reachable(g,Vector2(seat.x,-12.8),seat))
			g.yaw=0.
			g._process(.016)
			assert(g.target==-2 and g.seat_focus==key)
			g.toggle_seat(key)
			g._process(.016)
			assert(g.seat_camera!=null)
			g.toggle_seat("")
			g._process(.016)
			assert(g.seat_camera==null)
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
