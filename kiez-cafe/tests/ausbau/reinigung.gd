extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	var s=g.state
	var c=g.city.get_node("Reinigung")
	g._process(.01)
	c._process(.01)
	s.sold+=1
	c._process(.01)
	assert(s.crumbs.size()==1)
	c.clean(s.crumbs[0])
	assert(s.crumbs.size()==1)
	s.money=2000
	g.menu("machines")
	c.buy(g)
	c.buy(g)
	assert(s.cleaner==1 and s.money==1985)
	c.clean(s.crumbs[0])
	assert(s.crumbs.is_empty())
	s.xp_credit=g.Progress.threshold(16)
	c.buy(g)
	s.crumbs=[Vector2(0,2),Vector2(.6,2)]
	c.clean(Vector2(0,3.5))
	assert(s.crumbs.is_empty())
	c.buy(g)
	assert(s.cleaner==3 and s.money==1060)
	g.resume()
	s.crumbs=[Vector2(0,1.8),Vector2(2,2)]
	for i in 700:
		c._process(.05)
		assert(g.city.allowed(s.bot_pos))
	assert(s.crumbs.is_empty() and s.bot_pos.is_equal_approx(c.SMALL_DEPOT))
	s.projects[0]=true
	g._process(.01)
	for i in 120: c._process(.05)
	assert(s.bot_pos.is_equal_approx(c.HOME))
	s.crumbs=[Vector2(0,1.8)]
	for i in 700:
		var old=s.bot_pos
		c._process(.05)
		assert(old.distance_to(s.bot_pos)<.075 and g.city.allowed(s.bot_pos))
	assert(s.crumbs.is_empty() and s.bot_pos.is_equal_approx(c.HOME))
	assert(c.charging.visible and c.station.visible)
	print("REINIGUNG OK")
	quit()
