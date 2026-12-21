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
	var s=g.state
	var team=g.team
	s.open=true
	for fps in [30,60,120]:
		var receipt=fps+int(fps!=60)
		s.express=[[receipt,2,0],[receipt+1,3,0]]
		for frame in fps*9:
			team.express_line(s,Vector2.ZERO,1./fps)
			var a=team.express_people[receipt%2]
			var b=team.express_people[1-receipt%2]
			assert(a.visible)
			if frame==0: assert(!b.visible)
			if b.visible:
				assert(a.position.distance_to(b.position)>.55)
				for actor in [a,b]: assert(g.city.allowed(Vector2(actor.position.x,actor.position.z)))
		var second=team.express_people[1-receipt%2]
		assert(second.visible and absf(second.position.z-.76)<.01,str(second.position))
		s.express.pop_front()
		for frame in fps*2: team.express_line(s,Vector2.ZERO,1./fps)
		assert(absf(second.position.z-.03)<.01)
	s.sold=1
	s.tables.fill(1.)
	s.tables[0]=-1.
	s.sitting={2:"table0"}
	g.guests.record(s,0)
	assert(s.visits[0][1]==-1)
	s.sitting.clear()
	var obstacle=Rect2(g.guests.chair(0)-Vector2(1.2,1.2),Vector2(2.4,2.4))
	g.city.extra_bounds.append(obstacle)
	s.extra.append([9,obstacle.get_center(),0,-1])
	g.guests.record(s,0)
	assert(s.visits[0][1]==-1 and s.tables[0]<0.)
	g.city.extra_bounds.erase(obstacle)
	s.extra.pop_back()
	g.guests.record(s,0)
	assert(s.visits[0][1]==0)
	print("ENGSTELLE OK")
	quit()
