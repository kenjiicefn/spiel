extends SceneTree
var W=preload("res://spielsystem/winter.gd")
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	g._process(.01)
	var s=g.state
	var w=s.winter
	s.open=true
	w.staff.fill(0)
	for lane in [1,2]:
		w.orders[lane]=2
		w.stage[lane]=0
		W.process_order(s,lane,0)
	if !w.has("lift") or !g.team.has_method("update_lift"):
		print("Basis ohne Liftaufträge")
		quit()
		return
	assert(w.lift.size()==2)
	var count=s.pantry[2]
	var carried=false
	for i in 200:
		s.time+=.1
		W.advance(s,g)
		g.team.update_lift(s,.1)
		g.city.wing.salon.refresh(s)
		if g.team.delivery.visible: carried=true
		assert(g.city.allowed(w.porter))
	assert(carried and w.lift.is_empty() and w.stage[1]==2 and w.stage[2]==2)
	assert(s.pantry[2]==count)
	if g.biz.has_method("express_sale") and g.has_method("handover_b"):
		s.express=[[22,2,s.time]]
		s.stock[2]=3
		s.hands={1:2}
		g.pos=g.express_point()+Vector2(0,-1.)
		g.yaw=PI
		g._process(.016)
		assert(g.target==-8,str(g.target))
		g.handover_b(1,g.pos,22)
		assert(!s.hands.has(1) and s.stock[2]==2)
	print("LIFT OK")
	quit()
