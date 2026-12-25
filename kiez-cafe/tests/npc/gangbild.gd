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
	g.city.passage._process(1.)
	for a in g.people+g.neighbours:
		var baseline=0.
		for fps in [30,60,120]:
			a.previous_ground=Vector2.INF
			a.phase=0.
			a.sit(0.)
			for frame in range(fps+1):
				a.position=Vector3(0,0,1.4*frame/fps)
				a.rotation.y=0.
				a.walk(1./fps,1.)
				assert(a.transform.is_finite())
			if fps==30: baseline=a.phase
			assert(absf(angle_difference(baseline,a.phase))<.001)
			var last=a.phase
			for i in fps:
				a.position.y=0.
				a.rotation.y=PI/2.
				a.walk(1./fps,1.)
				if i==0: assert(absf(a.rotation.y)<=6.81/fps)
			assert(a.phase==last and a.motion==0.)
			assert(absf(a.rotation.y-PI/2.)<.001)
	var s=g.state
	var care={"care":1,"cleaner":2,"care_pos":Vector2.ZERO,"care_path":[],"care_job":[-1,Vector2.UP],"time":0.}
	# The hand takes a moment to reach the handle, then it stays there.
	for i in 40: g.team.update_care(care,.016)
	for i in 32:
		care.time=i*TAU/192.
		g.team.update_care(care,.016)
		var reach=g.team.jule.fabric.get_shader_parameter("reach")
		var grip=g.team.vacuum.transform*Vector3(0,.99,-.347)
		assert(g.team.vacuum.visible and !g.team.mop.visible)
		assert(Vector3(reach.x,reach.y,reach.z).distance_to(grip)<.04)
	s.open=false
	s.visits[0]=[0.,11,0,[Vector2(107,1),0.]]
	# From the foot of the stairs to the pavement at one steady pace.
	var prev=Vector2.INF
	for frame in range(3900,5300):
		s.time=frame*.01
		var point=g.guests.pose(s,0,0.)[0]
		assert(!prev.is_finite() or prev.distance_to(point)<.05,str(prev,point))
		prev=point
	assert(prev.y>7.)
	print("GANGBILD OK ",g.people.size()+g.neighbours.size()," Figuren")
	g.sound.stop_audio()
	g.queue_free()
	await process_frame
	quit()
