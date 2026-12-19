extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin_base(g)
	var s=g.state
	s.dispatch=2000.
	s.bulk=true
	var beans=s.pantry[0]
	g.order(181)
	g._process(3.)
	assert(s.stock[0]==1 and s.pantry[0]==beans-1)
	g.order(0)
	g.order(181)
	g.order(181)
	g.order(181)
	g._process(3.)
	assert(s.stock[0]==4 and s.cups[0].size()==4 and s.pantry[0]==beans-4)
	print("EINZEL OK")
	g.queue_free()
	quit()
