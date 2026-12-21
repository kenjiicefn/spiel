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
	var guest=g.people[0]
	guest.position=Vector3(-4,0,.554)
	guest.sit(1.)
	s.open=false
	s.tables[0]=1.
	for item in [2,3,5,6,9,10,12,13,14,18,19]:
		s.visits[0]=[1.,0,item]
		for t in [.3,1.1,2.1,5.,8.7,10.]:
			# Table zero maps nine seconds of real time to twelve seconds at the table.
			s.time=10.+t*.75
			g.guests.update_dishes(s)
			guest.interact(s,0,g.guests)
			assert(guest.bite.visible==(t==1.1 or t==8.7))
			assert(guest.bite_type==guest.BITE_FOR.get(item,0))
			var portion=g.guests.meals[0].get_node("Portion")
			assert(portion.visible==(t<8.38))
			if t==1.1: assert(is_equal_approx(portion.scale.x,.56))
			assert(guest.bite.transform.is_finite())
	g.queue_free()
	await process_frame
	print("BISSEN OK")
	quit()
