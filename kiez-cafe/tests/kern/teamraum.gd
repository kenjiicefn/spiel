extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	g.pos=Vector2(5,-12.2)
	g.yaw=-PI/2
	g._process(.01)
	if g.city.wing.get("office")==null or !g.screens.has_method("teamroom"):
		quit()
		return
	assert(g.target==-9 and !g.city.allowed(Vector2(6,-12.2)))
	g.office_action(0)
	g._process(.01)
	for i in 30:
		assert(g.city.allowed(Vector2(5.+i*.1,-12.2)))
	g.pos=Vector2(8,-12.2)
	g.yaw=0.
	g._process(.01)
	assert(g.target==-10)
	g.menu("teamroom")
	var before=g.state.money
	g.office_action(1)
	assert(g.state.money==before-50 and g.state.vault==50)
	g.office_action(2)
	assert(g.state.money==before and !g.state.vault)
	g.resume()
	g.pos=Vector2(5,-12.2)
	g.office_action(0)
	g._process(.01)
	assert(!g.city.allowed(Vector2(6,-12.2)))
	if g.city.get("express_bar")!=null:
		assert(g.build.get("EXPRESS")==10019)
		g.pos=Vector2(3.75,-2.75)
		g.yaw=PI
		g.build.begin(g,10019)
		assert(g.build.held==10019)
		g.build.turns=0
		g.build.reach=1.5
		g.build.step(g)
		assert(g.build.validate(g)=="")
		g.build.place(g)
		g._process(.01)
		assert(g.city.b_center.is_equal_approx(Vector2(3.75,-1.25)))
		assert(g.city.till_two.global_position.is_equal_approx(Vector3(3.,1.044,-1.25)))
		assert(g.POINTS[4].is_equal_approx(Vector2(4.09,-1.59)))
		assert(!g.city.allowed(Vector2(3.75,-1.25),1.9))
		assert(g.city.allowed(Vector2(1.95,-1.)))
	print("TEAMRAUM OK")
	quit()
