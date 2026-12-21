extends SceneTree
func _initialize(): run.call_deferred()

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.Service.admin(g)
	g._process(.01)
	var wing=g.city.wing
	for id in [10,11,12,13,16,17,18,19]:
		var tray=wing.output[(id-8)/2][id%2]
		var dish=tray.get_child(0)
		assert(dish.name=="Spezialitaet%d"%id)
		assert(dish.get_child(0).mesh.get_surface_count()>=1)
		if id>=18:
			assert(dish.has_node("Rosetta") and dish.has_node("Kruste"))
			assert(dish.get_node("Rosetta").material_override==wing.bread[id%2])
			assert(dish.get_child_count()==(3 if id==18 else 5))
			g.state.lengths[id]=4.
			for remaining in [3.99,2.,.01]:
				g.state.jobs[id]=remaining
				wing.refresh(g.state)
				assert(tray.visible)
				var level=wing.bread[id%2].get_shader_parameter("toast")
				if remaining>3.: assert(level<.05)
				if remaining<1.: assert(level>.95)
			g.state.jobs[id]=0.
	print("KUECHENKARTE OK")
	quit()
