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
	var jets=g.city.get_node("Wasserperlen")
	assert(jets.multimesh.instance_count==14 and jets.custom_aabb.has_point(Vector3(0,1.57,1.1)))
	var s=g.state
	for side in [-1,1]:
		for i in 3:
			g.pos=Vector2(24.+side*(2.33+i*1.21),-28.14)
			g.yaw=0.
			g.pitch=-.48
			shop.update(.016)
			assert(shop.selected==108+i,str(shop.selected))
			assert("Rezepte" in g.hint.text and "Tage" in g.hint.text)
			shop.take()
	shop.sync_basket()
	assert(shop.cart==[108,109,110,108,109,110])
	for i in 6: assert(shop.goods[i][9+i%3].visible)
	var pay=Vector2(24,-28.41)
	var cash=s.money
	assert(shop.checkout(1,pay,[112])!="")
	assert(shop.checkout(1,pay,shop.cart)=="")
	assert(s.money==cash-10 and s.fruit==[2,2,2])
	s.fruit[1]=shop.Special.capacity(s)
	assert(shop.checkout(1,pay,[108,109])!="")
	assert(s.fruit[0]==2 and s.money==cash-10)
	shop.cart.clear()
	shop.sync_basket()
	print("OBSTKAUF OK")
	quit()
