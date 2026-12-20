extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g._process(.01)
	for x in [14,24,34]:
		for i in 76: assert(g.city.allowed(Vector2(x,35.+.1*i)))
		assert(!g.city.allowed(Vector2(x+4.83,41)))
	for i in 116: assert(g.city.allowed(Vector2(24,-15.9-.1*i)))
	for i in 128:
		g.tick=i*TAU/(128.*.115)
		g.walk_market(.01)
		for j in range(6,13):
			var p=g.neighbours[j].position
			assert(g.city.allowed(Vector2(p.x,p.z)),str(p))
	print("MARKT OK")
	quit()
