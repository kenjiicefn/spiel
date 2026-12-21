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
	for side in [1,-1]:
		for i in 6:
			var offset=.4 if i<5 else -.4
			g.pos=Vector2(24-side*.54,-27.06+i*.92+offset)
			var to=Vector2(-side*(1.01-.054*(i%2)),-offset)
			g.yaw=atan2(-to.x,-to.y)
			for level in 4:
				g.pitch=atan2(.28+.449*level-1.64,to.length())
				shop.update(.016)
				assert(shop.cooling.target==i+(0 if side==1 else 6))
				assert(shop.selected==100+level)
	assert(!shop.clear(shop.freezer.POINT))
	g.pos=Vector2(328.03,-25.34)
	assert(shop.clear(g.pos))
	g.yaw=-PI/2.
	g.pitch=-.35
	shop.update(.01)
	shop.take()
	assert(shop.cart.is_empty())
	shop.update(.6)
	shop.take()
	assert(shop.cart==[107])
	var old=g.state.winter.stock[3]
	var cash=g.state.money
	assert(shop.checkout(1,shop.Deli.TILL,shop.cart)=="")
	assert(g.state.winter.stock[3]==old+10 and g.state.money==cash-shop.cost(107))
	g.pos=shop.Deli.TILL
	shop.update(2.)
	assert(shop.freezer.amount==0.)
	print("KUEHLWARE OK")
	quit()
