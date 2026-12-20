extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g._process(.01)
	var c=g.city
	var gate=c.passage
	assert(!c.allowed(Vector2(-5.15,-5)))
	g.state.level=true
	g.state.rear_kitchen=true
	g.state.sites=g.Ausbau.SITES.map(func(p): return g.Ausbau.rear_site(p))
	g.state.machines.fill(true)
	g._process(.01)
	assert(!c.allowed(Vector2(-5.15,-5.17)))
	g.pos=Vector2(-5.15,-4)
	gate.toggle(g.pos)
	gate._process(1.)
	var p=Vector2(-5.15,-2.5)
	assert(!c.allowed(Vector2(-5.15,-15.58)))
	assert(!c.allowed(Vector2(11.15,-5)))
	for q in [Vector2(-5.15,-8.6),Vector2(-8.25,-8.6),Vector2(-8.25,-14.4),Vector2(-8.25,-12.1),Vector2(-1.65,-12.1)]:
		for i in 151:
			var v=p.lerp(q,i/150.)
			assert(c.allowed(v),str(v))
		p=q
	g.pos=Vector2(-5.15,-5.18)
	gate.toggle(g.pos)
	assert(g.state.kitchen_open)
	g.pos=Vector2(-5.15,-6.)
	gate.toggle(g.pos)
	assert(!g.state.kitchen_open)
	print("GANG OK")
	g.queue_free()
	quit()
