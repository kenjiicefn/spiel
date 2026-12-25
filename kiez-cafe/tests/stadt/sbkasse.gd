extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.Service.admin(g)
	var shop=g.shops
	g.pos=shop.EXPRESS+Vector2(0,1.46)
	g.yaw=0.
	g.state.pantry.fill(0)
	g.state.stock.fill(0)
	g.state.winter.stock.fill(0)
	g.state.day=1
	shop.cart.assign([100,104])
	shop.active_store=2
	g._process(.01)
	assert(shop.clear(g.pos) and !shop.clear(shop.EXPRESS))
	assert(shop.counter==4 and "Tagesrabatt" in shop.receipt.text)
	var before=g.state.money
	var price=shop.cost(100)+shop.cost(104)-2
	assert(shop.checkout(1,shop.EXPRESS-Vector2(0,1),shop.cart)!="")
	assert(shop.checkout(1,g.pos,[7])!="")
	assert(g.state.money==before)
	shop.take()
	shop.update(.1)
	assert(shop.cart.is_empty() and g.state.money==before-price,shop.receipt.text)
	assert("Bezahlt" in shop.receipt.text)
	shop.take()
	assert(g.state.money==before-price)
	shop.update_express(5.)
	assert(shop.receipt.text=="Willkommen")
	print("SB-KASSE OK")
	quit()
