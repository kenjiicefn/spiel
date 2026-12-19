extends SceneTree

func _initialize(): run.call_deferred()

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	var s=g.state
	s.money=5000
	s.level=true
	s.machines.fill(true)
	s.projects[0]=true
	s.bath.fill(1)
	g._process(.01)
	assert(!g.Ausbau.can_move(s))
	assert(!g.city.allowed(Vector2(11.15,-5)))
	s.xp_credit=g.Progress.threshold(24)
	s.jobs[8]=5.
	s.lengths[8]=9.
	var stock=s.pantry.duplicate()
	g.menu("estate")
	g.Ausbau.move_kitchen(g)
	g.Ausbau.move_kitchen(g)
	assert(s.money==4050 and s.jobs[8]==5. and s.pantry==stock)
	g.resume()
	g._process(.01)
	assert(g.city.allowed(Vector2(8.45,-.22)))
	for i in 6:
		assert(g.city.allowed(g.Ausbau.SITES[i]))
		assert(!g.city.allowed(s.sites[i]))
		g.pos=s.sites[i]+Vector2(0,.84)
		g.yaw=0.
		g._process(.01)
		assert(g.city.allowed(g.pos) and g.target==50+i)
	for route in [[Vector2(11.15,-4),Vector2(11.15,-5.85)],[Vector2(11.15,-5.85),Vector2(14.9,-5.85)],[Vector2(14.9,-5.85),Vector2(14.9,-9.6)]]:
		for i in 51: assert(g.city.allowed(route[0].lerp(route[1],i/50.)))
	assert(g.Ausbau.relocate(g,1,s.sites[2]))
	assert(g.Profiles.store(99,s))
	var saved=g.Profiles.load_slot(99)
	assert(saved.rear_kitchen and saved.sites==s.sites)
	var door=g.city.wing.bath.control
	assert(s.get("cellar_open",true))
	var steps=preload("res://ausbau/treppe.gd")
	var p=Vector2(5.5,-5.73)
	for i in 31: p=steps.move_step(g.city,p,Vector2(.05,0))
	assert(abs(p.x+192.95)<.01)
	for i in 188: p=steps.move_step(g.city,p,Vector2(0,-.05))
	assert(abs(p.y+15.13)<.01)
	g.pos=p
	for i in 71: p=steps.move_step(g.city,p,Vector2(.05,0))
	assert(p.x> -190)
	g.yaw=0.
	g._process(.01)
	assert(g.target==58)
	var key=InputEventKey.new()
	key.pressed=true
	key.keycode=KEY_F
	root.push_input(key)
	door._process(1.)
	assert(!s.cellar_open and door.opening==0.)
	g.pos=Vector2(-192.95,-16.85)
	g.yaw=PI
	g._process(.01)
	key.keycode=KEY_F
	root.push_input(key)
	door._process(1.)
	assert(s.cellar_open and door.opening==1.)
	print("ANBAU OK")
	quit()
