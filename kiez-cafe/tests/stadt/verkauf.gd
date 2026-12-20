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
	assert(shop.models.is_empty())
	g.pos=Vector2(36.38,31.8)
	assert(shop.clear(g.pos))
	g.yaw=PI
	shop.update(.01)
	assert(shop.selected==-2)
	shop.take()
	assert(g.page=="machines")
	g.resume()
	g.pos=Vector2(321.09,-28.61)
	assert(shop.clear(g.pos))
	g.yaw=0.
	shop.update(.01)
	assert(shop.selected==100)
	shop.take()
	shop.update(.01)
	assert(shop.models.size()==1)
	assert(shop.goods[0][1].visible)
	var model=shop.goods[0][1]
	shop.update(.01)
	assert(shop.goods[0][1]==model)
	print("VERKAUF OK")
	quit()
