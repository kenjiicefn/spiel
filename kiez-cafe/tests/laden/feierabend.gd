extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	var s=g.state
	s.projects[0]=true
	for grade in 4:
		s.break_room=grade
		g._process(.01)
		assert(g.city.allowed(Vector2(6,-12))==(grade>0))
		assert(g.city.lounge_room.tv.visible==(grade>=2))
		assert(g.city.lounge_room.console.visible==(grade==3))
	assert(!g.city.allowed(Vector2(9,-10.8)))
	assert(g.city.allowed(Vector2(9.5,-11.45)))
	print("TEAMZIMMER OK")
	quit()
