extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	var s=g.state
	s.money=500
	g._process(.01)
	g.order(230)
	assert(s.care==1 and s.money==430)
	s.crumbs=[Vector2(1.3,1.8)]
	for i in 135: g._process(.1)
	assert(s.crumbs.is_empty() and s.care_count==1 and s.payroll==1)
	for i in 110: g._process(.1)
	assert(s.care_pos.is_equal_approx(preload("res://spielsystem/sauber.gd").HOME) and s.care_count==1)
	g.order(230)
	assert(s.care==2)
	s.crew[1]=1
	s.requested=0
	s.arrive=0.
	g._process(.1)
	assert(s.silent_jobs.has(0))
	g.Service.admin(g)
	g._process(.1)
	assert(g.state.care==1 and g.state.stars.count(5)==4)
	print("PFLEGE OK")
	g.queue_free()
	quit()
