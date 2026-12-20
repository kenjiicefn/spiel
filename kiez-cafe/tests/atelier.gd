extends SceneTree
func _initialize():
	run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	var s=g.state
	g._process(.05)
	for page in ["buy","layout","board","projects","team","desk"]:
		g.menu(page)
	g.menu("buy")
	g.screens.change_cart(1,2)
	g.screens.change_cart(6,1)
	g.checkout()
	# 60 € Startgeld abzüglich zweimal 9 € Hausröstung und 11 € Bergkäse.
	assert(s.money==31 and s.cargo==[32,0,0,10])
	g.resume()
	s.time+=13
	g.order(17)
	assert(s.carrier==1)
	g.order(46)
	assert(s.pantry==[41,5,6,13])
	var original_x=g.guests.TABLES[0].x
	g.order(64)
	g._process(.1)
	assert(is_equal_approx(g.guests.TABLES[0].x,original_x+.25))
	for j in [9,10,11,14]:
		g.guide.calculate(j)
		print("Route ",j," ",g.guide.metres)
		assert(g.guide.metres>1)
	s.minute=1199.9
	g._process(.2)
	assert(!s.open)
	g.order(11)
	assert(s.open and s.day==2 and s.minute==480)
	s.sold=100
	s.money=500
	s.day=7
	g.order(72)
	g.order(73)
	g._process(.1)
	assert(g.city.allowed(Vector2(-36,20)) and g.city.allowed(Vector2(42,20)))
	print("ATELIER OK")
	g.queue_free()
	quit()
