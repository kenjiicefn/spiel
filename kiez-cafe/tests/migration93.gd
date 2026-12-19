extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	var s=g.state
	match OS.get_environment("MIGRATION_STEP"):
		"old":
			assert(!s.has("menu_tv"))
			s.level=true
			s.projects[1]=true
			s.money=1024
			s.stock[15]=3
			g.save()
			print("0.9.2 SAVED")
		"update":
			assert(!s.menu_tv and s.projects[1] and s.level and s.money==1024)
			g._process(.01)
			assert(g.city.wing.stairs.visible)
			g.menu("expand")
			g.city.board.buy(g)
			assert(s.menu_tv and s.money==704)
			print("0.9.3 MIGRATION OK")
		"reload":
			assert(s.menu_tv and s.money==704 and s.stock[15]==3)
			print("0.9.3 RELOAD OK")
		_:
			quit(1)
			return
	g.queue_free()
	await process_frame
	quit()
