extends SceneTree
# Saved time must not cost any: nobody gets slower, what is in sight moves every frame.
func _initialize(): run.call_deferred()
func run():
	var beat=load("res://kern/takt.gd").new()
	# Nothing is lost, and long frames never wait.
	var sum=0.
	for i in 600: sum+=beat.due("a",1./144.,beat.DISPLAY)
	assert(absf(sum-600./144.)<beat.DISPLAY)
	assert(beat.due("b",.05,beat.UNSEEN)==.05 and beat.due("b",.04,beat.DISPLAY)==.04)
	assert(beat.due("c",.01,beat.DISPLAY)==0. and is_equal_approx(beat.due("c",.03,beat.DISPLAY),.04))
	var cam=Camera3D.new()
	root.add_child(cam)
	cam.fov=72
	cam.make_current()
	cam.position=Vector3(0,1.6,0)
	beat.look(cam)
	# Everything inside the picture counts as seen, with a margin beside it.
	for x in range(-20,21):
		for z in range(-20,21):
			var spot=Vector3(x,1.,z)
			if cam.is_position_in_frustum(spot) and spot.distance_to(cam.position)<beat.FAR: assert(beat.seen(spot),str(spot))
	assert(beat.seen(Vector3(0,0,3)) and !beat.seen(Vector3(0,1,12)) and !beat.seen(Vector3(0,1,-40)))
	assert(beat.step("d",Vector3(0,1,-8),.007)==.007 and beat.step("e",Vector3(0,1,12),.007)==0.)
	# In the running game a guest behind the camera keeps the same pace.
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	g.lesson.active=false
	g.menu("")
	g.Service.admin(g)
	for i in 100: g._process(.05)
	# Stepped by hand every change shows at once, the running game may take 30 ms.
	assert(g.beat.every_step)
	g.beat.live=true
	g.state.open=!g.state.open
	g._process(.001)
	assert(!g.beat.every_step)
	var pace=[]
	for dt in [.05,.01]:
		var way=0.
		var time=0.
		for i in int(14./dt):
			g.pos=Vector2(-3,3)
			var old=g.errands.walkers.map(func(w): return w.actor.position)
			g._process(dt)
			for k in old.size():
				if g.errands.walkers[k].route.is_empty(): continue
				way+=old[k].distance_to(g.errands.walkers[k].actor.position)
				time+=dt
		pace.append(way/time)
	print("TAKT ",pace)
	assert(pace[0]>.5 and absf(pace[1]/pace[0]-1.)<.12)
	print("TAKT OK")
	quit()
