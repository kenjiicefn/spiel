extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	var s=g.state
	s.money=0
	s.open=true
	s.requested=0
	s.pantry.fill(0)
	assert(g.biz.needs_help(s))
	g.menu("desktop")
	g.order(26)
	var stock=s.pantry.duplicate()
	g.order(26)
	assert(stock==s.pantry and stock[0]>0 and s.money==0)
	g.resume()
	s.arrive=0.
	for i in 3:
		s.requested=2
		s.stock[2]=1
		s.arrive=0.
		g.biz.sell(s,false)
	assert(s.goal_wins==1 and s.goal_paid)
	var xp=s.xp_credit
	g.save()
	g.start(false)
	assert(g.state.goal_wins==1 and g.state.xp_credit==xp)
	print("KNAPP OK")
	quit()
