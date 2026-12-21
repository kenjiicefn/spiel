extends SceneTree
const Bath=preload("res://ausbau/bad.gd")
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	var s=g.state
	var w=g.city.wing
	s.money=50000
	g._process(.01)
	assert(!w.bath.portal.visible and !g.city.allowed(Vector2(-100,0)))
	Bath.buy(g,0)
	assert(!s.bath[0])
	s.projects[0]=true
	s.xp_credit=g.Progress.threshold(24)
	g.menu("bath")
	Bath.buy(g,1)
	assert(s.bath.count(0)==6)
	Bath.buy(g,0)
	assert(s.bath.count(1)==6 and s.money==48800)
	Bath.buy(g,2)
	assert(s.bath[2]==1)
	s.xp_credit=g.Progress.threshold(70)
	for t in 2:
		for i in 6:
			Bath.buy(g,i)
			g._process(.01)
	assert(s.bath.count(3)==6)
	assert(g.guests.tip(s)==6+s.skills[15])
	var slot=g.Profiles.SLOT_COUNT-1
	for suffix in ["",".bak",".tmp"]:
		assert(!FileAccess.file_exists(g.Profiles.filename(slot)+suffix))
	assert(!g.Profiles.store(99,s))
	assert(g.Profiles.store(slot,s))
	assert(g.Profiles.load_slot(slot).bath==s.bath)
	assert(g.Profiles.erase_slot(slot))
	g.resume()
	if g.city.wing.bath.has_method("landing"):
		assert(g.city.allowed(Vector2(-192.95,-15.2)))
	else:
		g.pos=Vector2(4.81,-11.65)
		g.yaw=-PI/2
		var key=InputEventKey.new()
		key.pressed=true
		key.keycode=KEY_E
		for i in 2:
			g._process(.01)
			assert(g.target==58)
			g._input(key)
			assert(g.city.allowed(g.pos))
			assert((g.pos.x< -90)==(i==0))
			g.yaw=PI
	g.screens.check_admin({"text":"KIEZ-088"})
	g._process(.01)
	assert(g.shot and g.state.menu_tv and g.state.bath.count(3)==6)
	assert(g.state.extra.filter(func(e): return e[0]==14 and e[1]!=null).size()==2)
	assert(g.state.extra.filter(func(e): return e[3]>=11).size()==4)
	assert(w.stairs.has_node("OffeneGlastuer1") and !w.infill.visible)
	assert(g.state.rear_kitchen)
	for pair in w.output: assert(!pair[0].visible and !pair[1].visible)
	g.state.outbox=[[8,1,0]]
	g._process(.01)
	assert(w.output[0][0].visible and !w.output[0][1].visible)
	g.sound.stop_audio()
	g.queue_free()
	await process_frame
	print("ATELIER 0.9.4 OK")
	quit()
