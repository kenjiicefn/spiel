extends SceneTree
func _initialize():run.call_deferred()

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g._process(.01)
	var s=g.state
	s.open=false
	s.tables[0]=1.
	for i in [0,1]:
		var guest=g.people[i]
		g.guests.angles[0]=i*PI*.5
		var seat=g.guests.chair(0)
		guest.position=Vector3(seat.x,0,seat.y)
		guest.rotation.y=g.guests.angles[0]
		guest.sit(1.)
		var lips=guest.to_global(Vector3(0.,1.457 if i else 1.593,.126 if i else .151))
		for item in [0,1,16,17]:
			var cold=item>=16
			s.visits[i]=[1.,0,item]
			for t in [.1,1.6,3.3,5.,9.2,10.8]:
				s.time=10.+t*.75
				g.guests.update_dishes(s)
				var meal=g.guests.meals[0]
				var vessel=meal.get_node("Vessel")
				var saucer=meal.get_node("Saucer").global_transform
				assert(meal.has_node("loeffel")!=cold)
				guest.interact(s,i,g.guests)
				assert(saucer==meal.get_node("Saucer").global_transform)
				if t in [1.6,9.2]:
					var rim=Vector3(.061,.272,-.016) if cold else Vector3(0,.16,-.069)
					assert(vessel.to_global(rim).distance_to(lips)<.002)
					assert(guest.fabric.get_shader_parameter("grip_tool"))
				else:
					assert(vessel.transform.is_equal_approx(Transform3D.IDENTITY))
			s.visits[i]=[]
	g.queue_free()
	await process_frame
	print("TRINKEN OK")
	quit()
