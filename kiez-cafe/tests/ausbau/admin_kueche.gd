extends SceneTree

func _initialize(): run.call_deferred()

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.screens.check_admin({"text":"KIEZ-088"})
	var s=g.state
	g.build.sync_extra(g,true)
	assert(g.shot and s.rear_kitchen and s.money==100000)
	assert(g.Progress.rank(s)==100 and s.mastery==25 and s.crew.count(1)==3)
	assert(s.bath.count(3)==6 and s.pricing==2 and s.menu_tv)
	for a in [s.projects,s.machines,s.licences,s.permits]: assert(!a.has(false))
	for i in 4: assert(s.skills[12+i]==g.Progress.MASTER[i][2])
	assert(s.extra.all(func(entry):return entry[1]!=null))
	assert(g.build.count(s,14)==2)
	assert(!s.extra.any(func(entry):return entry[0] in [26,27,28,29,30,31] and entry[1].x>90))
	g._process(.01)
	for pt in [Vector2(97,-13.44),Vector2(103,-13.44),Vector2(99.63,-3.87)]:
		assert(!g.city.allowed(pt),str(pt))
	var chair=Vector2(97.93,-11.19)
	assert(!g.city.wing.salon.seat_path(chair,Vector2.INF))
	assert(g.city.wing.salon.seat_path(chair,chair))
	g._process(.01)
	assert(g.city.kitchen.annex.visible and g.city.passage.visible)
	assert(!g.city.allowed(Vector2(11.15,-5)))
	assert(g.city.allowed(Vector2(-5.15,-5.85)))
	for i in 6:
		assert(s.sites[i]==g.Ausbau.rear_site(g.Ausbau.SITES[g.Ausbau.ZONES[i]]))
		assert(g.city.wing.units[i].is_visible_in_tree())
		# The showroom furnishes the old bay. No unit may block it any more.
		assert(!g.city.wing.blocked(g.Ausbau.SITES[i]))
		g.pos=s.sites[i]+Vector2(0,.84)
		g.yaw=0.
		g._process(.01)
		assert(g.city.allowed(g.pos) and g.target==50+i)
	print("ADMIN KÜCHE OK")
	quit()
