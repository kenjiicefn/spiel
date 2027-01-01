extends SceneTree
# The stalls of an event are solid while they stand, see stadt/schauplatz.gd.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	var spot=Vector2(16.1,6.75)
	assert(g.city.allowed(spot))
	g.city.stage.rebuild(["fest","fest_eigen"])
	assert(!g.city.allowed(spot) and g.city.allowed(Vector2(16.1,7.9)))
	g.city.stage.clear()
	assert(g.city.allowed(spot))
	print("SCHAUPLATZ LADEN OK")
	quit()
