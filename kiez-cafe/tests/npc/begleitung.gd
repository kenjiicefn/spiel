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
	var guests=g.guests
	s.sold=1
	s.time=1.
	guests.record(s,0,Vector2.ZERO,2)
	assert(s.parties.has(0))
	s.time=12.
	guests.update_dishes(s)
	var pair=guests.companions.pairs[0]
	assert(pair[1].seated==1. and pair[2].visible)
	assert(pair[2].position.distance_to(guests.meals[0].position)>.5)
	s.time=31.
	guests.update_dishes(s)
	assert(guests.companions.pairs.is_empty())
	s.sitting={2:"other1"}
	guests.companions.reserve(s,1,guests,31.,2)
	assert(!s.parties.has(1))
	print("BEGLEITUNG OK")
	quit()
