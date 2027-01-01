extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	var s=g.state
	var district=preload("res://spielsystem/viertel.gd")
	assert(s.district==127)
	var before=s.money
	g.order(500)
	g.order(500)
	assert(s.money==before-30 and s.campaign.size()==4)
	if g.screens.get("district")!=null:
		g.menu("viertel")
		g.screens.district.selected=7
		g.screens.refresh()
	s.sold=1
	s.lost=0
	s.time=30.
	district.route(s)
	assert(s.travel[1][2]==0)
	# A planned trip stays, the next guest without one takes the bus.
	district.route(s)
	assert(s.travel[1][2]==0)
	s.travel.clear()
	s.time=69.
	district.route(s)
	assert(s.travel[1][0].y>10.)
	if g.city.get("transit")!=null: g.city.transit.step(g,.016)
	district.close(s)
	assert(s.ad_result[2]==30 and s.campaign.is_empty())
	print("VIERTEL OK")
	quit()
