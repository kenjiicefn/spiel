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
	s.open=false
	s.visits[0]=[0.,11,0,[Vector2(107,1),0.]]
	var prev=Vector2.ZERO
	for frame in range(2899,3502):
		s.time=frame*.01
		var point=g.guests.pose(s,0,0.)[0]
		assert(prev.distance_to(point)<.2)
		prev=point
	assert(prev.y>7.)
	print("GANGBILD OK ",g.people.size()+g.neighbours.size()," Figuren")
	g.sound.stop_audio()
	g.queue_free()
	await process_frame
	quit()
