extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	g.city.wing.refresh(g.state)
	g.city.arrange(g.state,g.guests)
	var s=g.state
	var b=g.build
	var old=s.sites.duplicate()
	g.pos=old[0]+Vector2(0,1.7)
	g.pitch=-.35
	g.yaw=0.
	b.begin(g)
	b.step(g)
	assert(b.target_site==0)
	b.move_appliance(g)
	g.pos=old[1]+Vector2(0,1.7)
	b.step(g)
	assert(b.target_site==1)
	s.jobs[8]=5.
	b.move_appliance(g)
	assert(s.sites==old)
	s.jobs[8]=0.
	b.move_appliance(g)
	assert(s.sites[0]==old[1] and s.sites[1]==old[0])
	b.finish(g)
	print("ANSCHLUSS OK")
	quit()
