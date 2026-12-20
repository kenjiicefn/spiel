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
	s.crew[1]=1
	s.kitchen_open=true
	g.city.passage._process(1.)
	for id in [2,10,19]:
		var before=s.stock[id]
		g.dispatch.complete(g,id)
		assert(before==s.stock[id])
		var carried=false
		for i in 620:
			g.team.update(s,g.biz,.05,id)
			if s.outbox.is_empty(): break
			if s.outbox[0][2]<0: carried=true
		assert(carried and s.stock[id]>before,str([id,g.team.staff[1].position,s.outbox]))
	s.sold=1
	s.time=100.
	s.tables.fill(-1.)
	g.guests.record(s,6)
	s.time+=10
	g.guests.update_dishes(s)
	assert(g.guests.meals[0].has_node("Portion"))
	s.time+=14
	g.guests.update_dishes(s)
	assert(g.guests.remains[0][0].visible and !g.guests.remains[0][1].visible)
	print("TRANSPORT OK")
	quit()
