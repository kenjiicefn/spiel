extends SceneTree
func _initialize():run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.Service.admin(g)
	g._process(.01)
	var paths=g.guests.paths
	for j in [8,9,10]:
		var gate=g.guests.chair_gate(j)
		var seat=g.guests.chair(j)
		# Both directions must reach the same side of the window.
		assert(g.city.allowed(gate) and gate.y>6.)
		for start in [Vector2.ZERO,Vector2(-2.2,7.71)]:
			var route=paths.path([start,gate,seat],true)
			assert(route.size()>=3 and route[-2]==gate and route.back()==seat)
			for i in range(1,route.size()-1):
				assert(paths.clear_line(route[i-1],route[i]))
	var s=g.state
	s.time=60.
	s.tables[8]=30.
	for pair in [[2,0],[0,1],[1,1],[16,2],[17,2],[12,3],[13,3]]:
		s.table_orders={8:[30.,pair[0]]}
		g.guests.update_dishes(s)
		assert(g.guests.dishes[8].visible)
		for k in 4:
			assert(g.guests.remains[8][k].visible==(k==pair[1]))
	s.tables[8]=-1.
	g.guests.update_dishes(s)
	assert(!g.guests.dishes[8].visible)
	print("TERRASSE OK")
	quit()
