extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin_base(g)
	var s=g.state
	s.sold=1
	s.sitting={1:"table0"}
	g.guests.record(s,0)
	assert(s.tables[0]<0 and s.tables[1]>=0)
	s.sitting.clear()
	g.guests.record(s,0)
	assert(s.tables[0]>=0)
	print("SITZ OK")
	g.queue_free()
	quit()
