extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	g.menu("karriere")
	if g.biz.has_method("guest_card"):
		g.screens.inspect_guest(0)
		assert(g.biz.guest_card(g.state,0).item==-1)
		g.Service.admin(g)
		for j in 12:
			g.screens.inspect_guest(j)
			assert(g.biz.guest_card(g.state,j).stamps==12)
			assert(g.screens.guest_focus==j)
			await process_frame
	print("STAMMKARTE OK")
	quit()
