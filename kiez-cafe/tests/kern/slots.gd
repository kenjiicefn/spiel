extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	assert(g.Profiles.store(11,g.state))
	assert(g.Profiles.store(11,g.state))
	assert(g.Profiles.erase_slot(11) and g.Profiles.load_slot(11).is_empty())
	assert(!g.Profiles.erase_slot(-1))
	g.poses[2]=[Vector2.ZERO,0.]
	g.online=true
	g.toggle_role(2,8)
	assert(!g.allowed_role(2,8) and g.allowed_role(2,4))
	g.toggle_role(2,8)
	for bit in [1,2,4,8]:
		assert(g.allowed_role(2,bit))
		g.toggle_role(2,bit)
		assert(!g.allowed_role(2,bit) and g.allowed_role(1,bit))
	for code in range(860,1000): assert(g.role_for_order(code)==1)
	for code in range(1000,1070): assert(g.role_for_order(code)==4)
	assert(g.role_for_order(1070)==0)
	print("SLOTS OK")
	quit()
