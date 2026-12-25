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
		for i in g.passers.size():
			var p=g.guests.passer(i,frame*.1/1.17)[0]
			assert(g.city.allowed(p),str(p))
			for other in positions: assert(p.distance_to(other)>.5)
			positions.append(p)
	# The lanes to the entrance stay clear with the whole district built.
	for line in g.guests.lines:
		var walked=0.
		while walked<g.guests.length(line):
			var p=g.guests.along(line,walked)[0]
			assert(g.city.allowed(p),str(p))
			walked+=.1
	for x in range(-480,-22): assert(g.city.allowed(Vector2(x*.1,7.71)),str(x))
	print("GEHWEGE OK")
	quit()
