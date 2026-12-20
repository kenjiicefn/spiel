extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.screens.check_admin({"text":"KIEZ-088"})
	g._process(.01)
	var s=g.state
	var guests=g.guests
	s.time=100.
	s.table_orders={}
	s.sold=1
	s.sitting={1:"table0"}
	guests.record(s,2)
	assert(s.tables[0]<0 and s.tables[1]>=0)
	for j in range(4,11):
		s.tables[j]=90.
		s.table_orders[j]=[90.,2]
	guests.update_dishes(s)
	for j in range(4,11):
		var p=guests.TABLES[j]
		var top=Vector3(p.x,.785,p.y)
		assert(guests.cards[j][0].visible and guests.cards[j][0].position.is_equal_approx(top))
		assert(guests.cards[j][1].visible)
		assert(guests.meals[j].position.is_equal_approx(top+Vector3(0,0,-.29).rotated(Vector3.UP,guests.angles[j])))
	s.time+=20.
	guests.update_dishes(s)
	for j in range(4,11):
		assert(guests.dishes[j].visible and guests.dishes[j].position.y>.78)
		assert(!guests.cards[j][1].visible and !guests.meals[j])
	print("TISCHAUFLAGEN OK")
	quit()
