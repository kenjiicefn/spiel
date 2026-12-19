extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin_base(g)
	var s=g.state
	s.bulk=false
	s.dispatch=2000.
	g.order(181)
	g._process(3.)
	var before=s.pantry.duplicate()
	g.order(183)
	assert(s.jobs[0]<=0 and s.pantry==before and s.stock[0]==1)
	g.order(0)
	assert(!s.on_tray[0] and s.stock[0]==1)
	g.order(182)
	g._process(3.)
	assert(s.stock[0]==3 and s.on_tray[0])
	g.Service.review(s,true)
	g.Service.close(s)
	assert(s.last_reviews[0]==1 and s.reviews[0]==0)
	print("TASSEN OK")
	g.queue_free()
	quit()
