extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	g._process(.01)
	for fps in [30,60,120]:
		g.reset_position()
		g.pos=Vector2(113.73,-.6)
		assert(g.stride(Vector2(-.08,0))==g.pos and g.vault_remaining==0.)
		g.jump_height=.98
		g.pos=g.stride(Vector2(-.08,0))
		assert(g.vault_remaining>0.)
		var prev=g.Ausbau.world(g.pos).y+g.jump_height
		for i in fps:
			g.jump_step(1./fps)
			var y=g.Ausbau.world(g.pos).y+g.jump_height
			assert(absf(y-prev)<.5)
			prev=y
		assert(g.pos.x<13.29 and g.city.allowed(g.pos) and g.jump_height==0.)
	print("GELAENDER OK")
	quit()
