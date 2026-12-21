extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	var s=g.state
	var room=g.city.wing.salon
	s.open=true
	s.winter.orders[1]=2
	s.winter.stage[1]=1
	for fps in [30,60,120]:
		s.winter.due[1]=s.time+12.
		var peak=Vector2.ZERO
		for i in 12*fps:
			s.time+=1./fps
			room.refresh(s)
			peak.x=maxf(peak.x,room.guests[0].motion)
			peak.y=maxf(peak.y,room.staff[0].motion)
			if i==6*fps:
				assert(room.guests[0].seated>.98 and room.guests[0].motion<.01)
		assert(peak.x>.25 and peak.y>.25,str(peak))
		s.winter.stage[1]=3
		s.winter.due[1]=s.time+8.
		for i in fps:
			s.time+=1./fps
			room.refresh(s)
		assert(room.guests[0].motion>.1)
		assert(room.trays[0].position.distance_to(room.guests[0].transform*Vector3(.18,1.08,.38))<.005)
		s.winter.stage[1]=1
	s.outbox=[[18,2,0],[19,2,0],[18,1,-1]]
	g.city.wing.refresh(s)
	assert(g.city.wing.indicators[5].text=="2 × Panino\n2 × Doppelpanino")
	print("SALON OK")
	quit()
