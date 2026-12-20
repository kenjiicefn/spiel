extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	var s=g.state
	s.open=true
	s.lost=0
	s.sold=5
	s.arrive=s.time
	g._process(.01)
	assert(s.interior==31 and g.city.till_two.visible and g.POINTS[3].x>1.)
	assert(g.city.pots.size()==5 and !g.city.washlets.is_empty())
	for pair in g.city.washlets: assert(pair[1].visible and !pair[0].visible)
	var num=0
	for k in 8:
		s.sold=k
		if g.Lounge.active(s).is_empty(): num+=1
	assert(num==4)
	g.build.begin(g,10014)
	assert(g.build.held==10014)
	g.build.finish(g)
	s.fixtures={14:[Vector2(4.5,4.5),1]}
	g.city.arrange(s,g.guests)
	assert(g.city.pots[0].position==Vector3(4.5,0,4.5))
	g.menu("viertel")
	g.screens.district.pick(g.screens,8)
	g.menu("figur")
	g.screens.figur.choose(g.screens,2,5)
	g.screens.figur.confirm(g.screens)
	assert(g.page=="pause")
	s.winter.orders[1]=2
	s.winter.stage[1]=1
	s.winter.due[1]=s.time+6.
	var room=g.city.wing.salon
	room.refresh(s)
	assert(!room.trays[0].visible and room.guests[0].seated>.9)
	s.winter.due[1]=s.time+1.
	room.refresh(s)
	assert(room.trays[0].visible and room.guests[0].seated==0.)
	print("THEKE OK")
	quit()
