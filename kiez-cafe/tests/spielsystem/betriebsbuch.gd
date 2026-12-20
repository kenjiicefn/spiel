extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	var s=g.state
	s.arrive=0.
	s.time=65.
	s.waiting=70.
	var before=[s.money,s.stock.duplicate(),s.sold]
	g._process(.01)
	assert(s.lost==1 and before==[s.money,s.stock,s.sold])
	for page in ["buy","finance","leitung"]: g.menu(page)
	s.crew[0]=1
	g.order(420)
	assert(s.duty[0])
	g.order(420)
	assert(!s.duty[0])
	s.pickup=0.
	g.biz.M.schedule(s)
	assert(s.duty[0])
	s.pickup=-1.
	s.crew[0]=0
	g.menu("schichten")
	g.order(401)
	assert(s.debt==100 and s.money==160)
	g.Service.close(s)
	var cash=s.money
	g.Service.close(s)
	assert(s.money==cash and s.statement[0]==1 and s.statement[6]==3)
	g.menu("abschluss")
	g.Service.admin(g)
	assert(g.Progress.rank(g.state)==100 and g.state.network==255)
	print("BETRIEBSBUCH OK")
	quit()
