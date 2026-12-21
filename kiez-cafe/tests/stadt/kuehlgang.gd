extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g._process(.01)
	var shop=g.shops
	assert(!shop.clear(Vector2(324,28)))
	for side in [1,-1]:
		g.yaw=side*PI/2.
		g.pitch=-.12
		for i in 6:
			g.pos=Vector2(24-side*.91,-27.06+i*.92)
			assert(g.city.allowed(g.pos))
			shop.update(.016)
			assert(shop.cooling.closed())
			shop.take()
			assert(shop.cart.is_empty())
			for frame in 30: shop.update(1./60.)
			assert(!shop.cooling.closed())
			shop.take()
			assert(shop.cart.size()==1)
			shop.reset()
	g.pos=Vector2.ZERO
	shop.update(.1)
	assert(shop.cooling.active==-1)
	var doors=shop.cooling
	doors.target=2
	doors.open()
	doors.step(.5)
	doors.target=3
	doors.open()
	doors.step(.1)
	assert(doors.active==2 and doors.amount<1.)
	doors.step(.4)
	doors.step(.4)
	assert(doors.active==3 and doors.amount==1.)
	doors.step(4.)
	assert(doors.active==-1)
	print("KUEHLGANG OK")
	quit()
