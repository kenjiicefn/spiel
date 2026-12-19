extends SceneTree
func _initialize():
	run.call_deferred()

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	var s=g.state
	match OS.get_environment("MIGRATION_STEP"):
		"old":
			s.money=1732
			s.level=true
			s.machines[0]=true
			s.stock[8]=5
			s.extra.append([14,Vector2(-2,3),0,-1])
			assert(!s.has("sites"))
			g.save()
			print("0.9.1 SAVED")
		"update":
			assert(s.money==1732 and s.stock[8]==5 and s.machines[0])
			assert(s.extra[0][1]==Vector2(-2,3) and s.parallel_item==-1)
			assert(s.sites==g.Ausbau.SITES)
			assert(g.Ausbau.relocate(g,0,s.sites[1]))
			print("0.9.2 MIGRATION OK")
		"reload":
			assert(s.sites[0]==g.Ausbau.SITES[1] and s.money==1732)
			print("0.9.2 RELOAD OK")
		_:
			quit(1)
			return
	g.queue_free()
	quit()
