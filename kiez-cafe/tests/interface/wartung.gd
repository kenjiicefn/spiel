extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	var s=g.state
	var ui=g.screens
	g.menu("leitung")
	g.menu("wartung")
	s.jobs[0]=1.
	assert(ui.key()!=ui.signature)
	ui.step(.5)
	s.jobs[0]=.5
	assert(ui.key()==ui.signature)
	s.jobs[0]=0.
	assert(ui.key()!=ui.signature)
	g.menu("schichten")
	s.duty[0]=!s.duty[0]
	assert(ui.key()!=ui.signature)
	print("WARTUNG OK")
	quit()
