extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g._process(.01)
	g.Service.admin(g)
	g._process(.01)
	g.state.fruit=[8,0,45]
	g.screens.winter_select(3,-1)
	for k in [1,0,2]: g.screens.work.stock_mode(g.screens,k)
	assert(g.screens.work.stock_list==2)
	assert(g.state.fruit==[8,0,45])
	print("OBSTBESTAND OK")
	quit()
