extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	g._process(.01)
	var s=g.state
	s.winter.lift=[[2,3,5.,1]]
	g.city.winterbar.refresh(s)
	assert(g.city.winterbar.ticket.text.contains("KASSE 3"))
	assert(!g.city.allowed(Vector2(.68,-5.65)))
	assert(g.city.allowed(Vector2(1.71,-5.98)))
	print("SCHACHT OK")
	quit()
