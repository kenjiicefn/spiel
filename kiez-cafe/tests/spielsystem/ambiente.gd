extends SceneTree
# Paint and flooring: prices, limits, saved games and roles.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	var s=g.state
	var A=g.biz.M.Style
	assert(s.wall==0 and s.floor==0 and A.paint(s).x<0)
	s.money=44
	assert(g.biz.action(s,A.ORDER+2,1).begins_with("Noch 1 €") and s.wall==0)
	s.money=400
	for k in range(1,A.WALLS.size()):
		s.money=100
		g.biz.action(s,A.ORDER+k,1)
		assert(s.wall==k and s.money==100-A.WALL_PRICE and A.paint(s).x>=0)
		g.biz.action(s,A.ORDER+k,1)
		assert(s.money==100-A.WALL_PRICE)
	for k in range(1,A.FLOORS.size()):
		s.money=200
		g.biz.action(s,A.ORDER+10+k,1)
		assert(s.floor==k and s.money==200-A.FLOOR_PRICE)
	for k in range(1,A.PAPERS.size()):
		s.money=100
		g.biz.action(s,A.ORDER+A.PAPER+k,1)
		assert(s.paper==k and s.money==100-A.PAPER_PRICE)
	s.money=A.PAPER_PRICE-1
	assert(g.biz.action(s,A.ORDER+A.PAPER+1,1).begins_with("Noch") and s.paper==3)
	g.biz.action(s,A.ORDER+A.PAPER,1)
	assert(s.paper==0 and s.money==A.PAPER_PRICE-1)
	for bad in [8,9,27,29]:
		s.money=500
		g.biz.action(s,A.ORDER+bad,1)
		assert(s.money==500 and s.wall==7 and s.floor==5)
	if g.role_for_order(860)==1 and g.role_for_order(A.ORDER)!=0: assert(g.role_for_order(A.ORDER)==4 and g.role_for_order(A.ORDER+15)==4)
	s.money=0
	for k in A.LOGOS.size():
		g.biz.action(s,A.ORDER+20+k,1)
		assert(s.logo==k and s.money==0)
	assert(g.biz.action(s,A.ORDER+27,1)=="Ungültige Auswahl")
	# A save from before this feature starts with the original look.
	s.erase("wall")
	s.erase("floor")
	s.erase("paper")
	assert(A.paint(s).x<0)
	g.biz.M.init(s)
	assert(s.wall==0 and s.floor==0 and s.paper==0)
	print("AMBIENTE OK")
	quit()
