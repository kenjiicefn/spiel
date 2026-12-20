extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	g.resume()
	var s=g.state
	s.stamina[1]=30.
	s.parties={0:[s.time,2,[]]}
	assert(!g.Seating.seats(g).has("other0"))
	s.parties.clear()
	assert(g.Seating.seats(g).has("other0"))
	assert(!g.Seating.reachable(g,Vector2(4,6.45),Vector2(4,5.14)))
	assert(g.Seating.reachable(g,Vector2(3,5.14),Vector2(4,5.14)))
	g.assign_seat(1,"other3",Vector2(4,6.45))
	assert(!s.sitting.has(1))
	g.pos=Vector2(103.32,-2.62)
	g.yaw=0.
	g._process(.01)
	assert(g.target==-2)
	var press=InputEventKey.new()
	press.keycode=KEY_E
	press.pressed=true
	g._input(press)
	g._process(.1)
	assert(g.target==-3 and g.energy_level()>30.)
	g._input(press)
	g._process(.01)
	assert(g.seat_camera==null)
	if g.screens.has_method("break_menu"):
		press.keycode=KEY_P
		g._input(press)
		assert(g.page=="break")
	var before=s.stock[0]
	g.eat_portion(0)
	assert(s.stock[0]==before-1 and s.cups[0].size()==before-1 and g.energy_level()>64.)
	s.stamina[1]=100.
	g.take_portion(1,0)
	assert(s.stock[0]==before-1)
	print("PAUSE OK")
	g.queue_free()
	quit()
