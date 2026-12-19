extends SceneTree
func _initialize():
	run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	var s=g.state
	if OS.get_environment("LEGACY")=="yes":
		s.money=342
		s.stock[5]=7
		s.level=true
		s.licences[1]=true
		s.extra.append([6,Vector2(2.2,4.0),0,11])
		assert(s.stock.size()==8)
		g.save()
		print("0.8.8 SAVED")
	else:
		assert(s.money==342 and s.level and s.licences[1])
		assert(s.extra[0][1]==Vector2(2.2,4.0))
		assert(s.stock.size()==20 and s.stock[5]==7 and !s.machines[0])
		g._process(.01)
		assert(g.build.extras[0].visible)
		print("0.9.0 LOADED")
	g.queue_free()
	quit()
