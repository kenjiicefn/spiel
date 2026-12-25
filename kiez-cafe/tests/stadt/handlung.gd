extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	g._process(.01)
	var s=g.state
	# The admin storeroom is full. Start with free shelves.
	s.pantry.fill(100)
	s.winter.stock.fill(100)
	var shop=g.shops
	for i in 3:
		var x=14.+10*i
		for j in 71:
			var p=Vector2(x,36.+j*.1)
			assert(g.city.allowed(p),str(p))
		g.pos=Vector2(x,43)
		var before=s.money
		assert(g.biz.action(s,88+i)=="Markteinkauf im Lager")
		assert(before-s.money==shop.Stock.COSTS[i])
	for floor_index in 2:
		var items=[100,101,102,103,108,109,110] if floor_index==0 else [104,105,106,107,111]
		var point=Vector2(24,-27.1) if floor_index==0 else shop.Deli.TILL+Vector2(0,1.3)
		assert(g.city.allowed(point),str(point))
		for id in items:
			var before=s.money
			assert(shop.checkout(1,point,[id])=="",str(id))
			assert(before-s.money==shop.total([id]))
	for j in 2:
		assert(shop.checkout(1,shop.tills[j],[7 if j==0 else 19])=="")
		assert(shop.last_checkout[j]==g.tick)
	print("HANDLUNG OK")
	quit()
