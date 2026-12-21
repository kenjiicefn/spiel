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
		var serving=preload("res://produkte/teller.gd").make(id)
		assert(serving.get_child(0).name=="Saucer")
		var portion=serving.get_child(1)
		var guest=g.guests.designs[id].get_node("Vessel" if id in [16,17] else "Portion").get_child(0)
		assert(portion.get_child_count()==dish.get_child_count())
		for part in dish.get_children():
			assert(part.mesh==portion.get_node(NodePath(part.name)).mesh)
			assert(part.mesh==guest.get_node(NodePath(part.name)).mesh)
		serving.free()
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
