extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.Service.admin(g)
	g._process(.01)
	var bath=g.city.wing.bath
	for tier in [1,2,3]:
		g.state.bath[0]=tier
		bath.refresh(g.state.bath)
		for door in [bath.control,bath.second]:
			var team=door==bath.second
			var axis=Vector2.RIGHT if team else Vector2.DOWN
			var across=Vector2.DOWN if team else Vector2.RIGHT
			door._process(1.)
			assert(door.leaves.size()==4 and door.passable())
			for leaf in door.leaves:
				assert(absf(leaf.position.x)>.81)
			for offset in [-.2,0.,.2]:
				for i in range(-10,11):
					var point=door.gate+axis*i*.05+across*offset
					assert(bath.landing(point),str([tier,door.field,point]))
			var front=door.gate+axis*.86
			g.pos=front
			g.poses={2:[door.gate+axis*.55+across*.42]}
			door.toggle(front)
			assert(door.passable())
			g.poses.clear()
			door.toggle(front)
			assert(!bath.landing(door.gate))
			door._process(1.)
			assert(!door.passable())
			g.state.wc_users={}
			g.state.wc_users[3 if team else 4]=2
			door.toggle(door.gate-axis*.86)
			assert(!g.state[door.field])
			g.state.wc_users.clear()
			door.toggle(door.gate-axis*.86)
			assert(!door.passable())
			door._process(1.)
			assert(door.passable())
	print("TUERPASSAGE OK")
	quit()
