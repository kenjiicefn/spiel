extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	var s=g.state
	s.money=1200
	g.order(460)
	assert(s.money==1200)
	g.Service.admin(g)
	s=g.state
	assert(s.security==2)
	s.security=0
	s.open=true
	s.requested=2
	s.stock[2]=6
	s.day=1
	var before=s.money
	for k in [1,2]:
		for v in range(10,100):
			if (v*7+3)%29==(1 if k==1 else 17):
				s.sold=v-s.lost
				break
		s.requested=2
		s.arrive=s.time
		assert(g.biz.security_event(s,k,[2]))
		assert(s.money==before and s.sales==0)
	assert(s.stock[2]==4 and s.safety_stats[1]==1 and s.safety_stats[2]>0)
	g.order(460,2)
	assert(!s.security)
	g.order(460)
	g.order(461)
	g.order(461)
	assert(s.security==2 and s.money==before-540)
	s.sold+=28
	assert(!g.biz.security_event(s,2,[2]))
	assert(!g.biz.security_event(s,2,[2]))
	assert(s.safety_stats[0]==1 and s.stock[2]==4)
	s.minute=810
	s.open=true
	g.order(463)
	var wage=s.payroll
	assert(s.academy[4]==5)
	g.biz.guard_step(s,30.)
	assert(s.payroll==wage)
	g.biz.guard_step(s,60.)
	assert(s.guard_active and s.payroll==wage+1)
	s.minute=900
	g.biz.guard_step(s,60.)
	assert(!s.guard_active and s.payroll==wage+1)
	g.order(464)
	assert(s.guard_active and s.guard_check==s.day)
	var count=s.guard_log.size()
	g.biz.guard_step(s,.1)
	assert(s.guard_log.size()==count)
	g.order(465)
	assert(!s.guard_active)
	print("SICHERHEIT OK")
	quit()
