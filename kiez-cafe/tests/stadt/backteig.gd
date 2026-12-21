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
	g.pos=Vector2(320.38,-25.34)
	assert(g.city.allowed(g.pos))
	assert(!g.city.allowed(shop.dough.point))
	g.yaw=PI/2
	shop.update(.016)
	assert(shop.selected<0)
	for i in 45: shop.update(.016)
	assert(shop.selected==111 and shop.freezer.amount==0)
	shop.take()
	shop.sync_basket()
	assert(shop.cart==[111] and shop.goods[0][12].visible)
	var pay=shop.Deli.TILL+Vector2(0,1.58)
	var s=g.state
	var cash=s.money
	s.pantry[2]=shop.Special.capacity(s)-15
	assert(shop.checkout(1,pay,shop.cart)!="" and cash==s.money)
	s.pantry[2]=0
	assert(shop.checkout(1,pay,shop.cart)=="")
	assert(s.pantry[2]==16 and s.money==cash-11)
	g.pos=Vector2(328.03,-25.34)
	g.yaw=-PI/2
	for i in 96: shop.update(.016)
	assert(shop.dough.amount==0 and shop.selected==107)
	shop.cart=[111,109,108,100,107,110,101,102,103,104,105,106]
	shop.sync_basket()
	for i in 12:
		var node=shop.goods[i][shop.cart[i]-99]
		assert(node.visible and (i<6 or node.position.y>.06))
	shop.cart=[7,8,9,10,11,12,13,14,15,16,17,18]
	shop.sync_basket()
	assert(shop.goods[11][0].visible and shop.goods[11][0].position.y>.14)
	shop.cart.clear()
	shop.sync_basket()
	assert(!shop.goods[11][0].visible)
	print("BACKTEIG OK")
	quit()
