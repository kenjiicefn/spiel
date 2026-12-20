extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	var s=g.state
	s.extra=[[7,Vector2(2,2),0,-1],[6,Vector2(3,3),0,11]]
	s.sitting={2:"other1",3:"seat0-0",4:"table11"}
	for id in [7,10,11]:
		g.build.begin(g,id)
		assert(!g.build.active)
	assert(!g.build.occupied(s,6))
	s.sitting.clear()
	for id in [7,10,11]: assert(!g.build.occupied(s,id))
	s.tables[11]=0.
	assert(g.build.occupied(s,11))
	print("BESETZT OK")
	quit()
