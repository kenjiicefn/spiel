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
	s.open=true
	s.arrive=0.
	s.sold=5
	s.requested=2
	s.stock[2]=1
	s.stock[1]=1
	s.hands={2:1}
	var cash=s.money
	g.biz.sell(s,true)
	assert(s.stock[2]==1 and s.stock[1]==1 and s.sold==5 and s.money==cash)
	s.hands.clear()
	s.counter_goods=[1]
	g.biz.sell(s,false)
	assert(s.stock[2]==0 and s.stock[1]==0 and s.sold==6)
	if g.guests.get("companions")!=null:
		assert(s.parties.has(0))
		assert(!g.Seating.seats(g).has("other0"))
	print("ZWEIER OK")
	quit()
