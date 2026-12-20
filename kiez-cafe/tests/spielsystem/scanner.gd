extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.Service.admin(g)
	var s=g.state
	assert(s.cctv.size()==8 and s.exit_scan)
	s.security=1
	s.guard_active=true
	s.day=1
	s.open=true
	s.sold=31
	s.lost=0
	var stock=s.stock[2]
	assert(!g.biz.security_event(s,2,[2]))
	assert(s.get("scan_count",0)==1 and s.stock[2]==stock and s.scan_until>s.time)
	assert(!g.biz.security_event(s,2,[2]) and s.scan_count==1)
	print("SCANNER OK")
	quit()
