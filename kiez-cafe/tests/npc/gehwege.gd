extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.Service.admin(g)
	g.state.open=false
	g._process(.01)
	for frame in 820:
		var positions=[]
		for i in 12:
			var p=g.guests.pose(g.state,i,frame*.1/1.17)[0]
			assert(g.city.allowed(p),str(p))
			for other in positions: assert(p.distance_to(other)>.6)
			positions.append(p)
	print("GEHWEGE OK")
	quit()
