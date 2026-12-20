extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	var s=g.state
	var m=g.biz.M
	s.device_wear[0]=100
	s.device_wear[1]=60
	s.wear=100
	var money=s.money
	g.order(442,2)
	assert(s.wear==100)
	g.order(442)
	g.order(442)
	assert(s.money==money-14 and s.wear==60)
	s.morale[1]=20
	g.order(453)
	g.order(453)
	assert(!s.duty[1] and s.money==money-26)
	for i in 2:
		s.day+=1
		m.rest(s)
		m.schedule(s)
		assert(s.duty[1]==(i==1))
	assert(s.morale[1]==90)
	print("URLAUB OK")
	quit()
