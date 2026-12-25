extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g._process(.01)
	var s=g.state
	var a=g.people[0]
	s.extra=[[14,Vector2(3,3),0,-1]]
	s.open=true
	s.sold=0
	s.arrive=1.
	var spot=a.Lounge.customer(s.extra[0])
	a.position=Vector3(spot.x,0,spot.y)
	for tap in 3:
		s.time=s.arrive+(tap+.5)*a.Timing.STEP
		a.interact(s,0,g.guests)
		assert(a.fabric.get_shader_parameter("reach").w>.95)
		s.time=s.arrive+(tap+1)*a.Timing.STEP
		a.interact(s,0,g.guests)
		assert(a.fabric.get_shader_parameter("reach").w<.01)
	s.open=false
	s.tables[0]=1.
	for item in [0,2]:
		s.visits[0]=[1.,0,item]
		s.time=11.05
		g.guests.update_dishes(s)
		a.position=Vector3(-4,0,.554)
		a.sit(1.)
		a.interact(s,0,g.guests)
		if item==0: assert(g.guests.meals[0].get_node("Vessel").global_position.y>1.)
		else: assert(a.bite.visible)
	s.time=14.2
	g.guests.update_dishes(s)
	a.interact(s,0,g.guests)
	assert(a.fabric.get_shader_parameter("reach").w>.95 and !a.bite.visible)
	s.care=1
	s.care_job=[-1,Vector2(1,2)]
	s.care_path=[]
	s.care_pos=Vector2.ONE
	g.team.update_care(s,.1)
	assert(g.team.jule.visible and g.team.mop.visible)
	print("GAST OK")
	quit()
