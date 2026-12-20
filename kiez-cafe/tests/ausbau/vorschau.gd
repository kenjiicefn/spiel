extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.state.extra=[[19,null,0,-1]]
	g._process(.01)
	g.pos=Vector2(103,3.8)
	g.yaw=0.
	g.pitch=-.68
	var b=g.build
	for i in 4:
		b.begin(g,10)
		b.turns=i
		b.step(g)
		assert(b.reason=="",b.reason)
		var preview=b.ghost.global_transform
		b.place(g)
		assert(b.extras[0].global_transform.is_equal_approx(preview))
		b.finish(g)
	print("VORSCHAU OK")
	quit()
