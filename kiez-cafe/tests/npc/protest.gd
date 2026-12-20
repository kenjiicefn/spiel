extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	var s=g.state
	var a=g.people[0]
	s.open=false
	s.visits[0]=[1.,0,2]
	s.tables[0]=1.
	s.time=12.
	s.disturbed={0:1.}
	s.table_incident=[0,14.]
	a.sit(1.)
	a.interact(s,0,g.guests)
	assert(a.eyebrows[0].rotation.z<-.3 and a.eyebrows[1].rotation.z>.3)
	assert(a.fabric.get_shader_parameter("reach").w>.9)
	assert(!a.bite or !a.bite.visible)
	s.time=15.
	a.interact(s,0,g.guests)
	assert(is_zero_approx(a.eyebrows[0].rotation.z))
	print("PROTEST OK")
	quit()
