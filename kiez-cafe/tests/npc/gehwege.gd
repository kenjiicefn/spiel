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
	var last=[]
	var looking={}
	for frame in 1500:
		var positions=[]
		for i in g.passers.size():
			var p=g.guests.passer(i,frame*.1)[0]
			assert(free_way(g,p),str(p))
			for other in positions: assert(p.distance_to(other)>.5)
			positions.append(p)
			if last.size()==g.passers.size() and last[i].distance_to(p)<100.:
				assert(last[i].distance_to(p)<.16,str(p))
				if last[i]==p: looking[i]=looking.get(i,0)+1
		last=positions
	# Window shoppers stop, everybody else keeps walking.
	assert(looking.size()==5 and looking.values().all(func(n): return n>150),str(looking))
	# The lanes to the entrance stay clear with the whole district built.
	for line in g.guests.lines:
		# The first steps from a shop lead through its door.
		var walked=2.7 if line[0].x in [-24.,-36.] else 0.
		while walked<g.guests.length(line):
			var p=g.guests.along(line,walked)[0]
			assert(free_way(g,p),str(p))
			walked+=.1
	for x in range(-480,-22): assert(g.city.allowed(Vector2(x*.1,7.71)),str(x))
	print("GEHWEGE OK")
	quit()

# The player's range ends at 49 m, people walk on to the gate and the railway.
func free_way(g,p):
	if absf(p.x)<48.9 or absf(p.x)>80.: return g.city.allowed(p)
	return p.y>6.2 and p.y<21.5 and !g.city.walls.any(func(rect): return rect.has_point(p))
