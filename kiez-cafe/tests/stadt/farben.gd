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
	var s=g.state
	var b=g.build
	var e=InputEventKey.new()
	e.pressed=true
	e.keycode=KEY_R
	s.money=5000
	var till=shop.tills[0]
	var cash=s.money
	assert(shop.checkout(1,till,[-507])!="")
	assert(shop.checkout(1,till,[-114])!="")
	assert(shop.checkout(1,till,[-107,7])!="")
	assert(shop.checkout(1,till,[-107,-108])!="")
	assert(s.money==cash and s.extra.is_empty())
	for kind in shop.PAINTABLE:
		assert(shop.samples.has(kind))
		var pos=shop.displays.filter(func(d): return d[1]==kind)[0]
		shop.selected=kind
		shop.grocery=pos[2]
		g.target=-11
		shop._input(e)
		assert(shop.variant(kind)==-100-kind)
	shop.selected=7
	shop.grocery=0
	shop.take()
	assert(shop.cart==[-107] and shop.at_limit(7))
	shop._input(e)
	assert(shop.cart==[-107] and shop.variant(7)==-207)
	shop.sync_basket()
	assert(shop.goods[0][0].visible)
	assert(shop.checkout(1,till,shop.cart)=="")
	assert(s.finishes["0"]==1 and s.extra[0][0]==7 and s.money==cash-b.price(7))
	shop.reset()
	assert(shop.variant(7)==7)
	print("FARBEN OK")
	quit()
