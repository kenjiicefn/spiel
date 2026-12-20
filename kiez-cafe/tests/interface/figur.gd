extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.menu("figur")
	var f=g.screens.figur
	for i in 8:
		f.choose(g.screens,0,i)
		assert(is_instance_valid(f.model))
	f.choose(g.screens,2,5)
	f.choose(g.screens,-3,0)
	f.choose(g.screens,6,1)
	f.choose(g.screens,7,2)
	f.choose(g.screens,-2,0)
	assert(f.save_profile()==OK)
	g.menu("home")
	g.menu("figur")
	assert(g.screens.figur.values[2]==5)
	assert(g.screens.figur.values.slice(6)==[1,2])
	assert(g.screens.figur.model.fabric.get_shader_parameter("hair").is_equal_approx(Color("e7cd99")))
	print("FIGUR OK")
	quit()
