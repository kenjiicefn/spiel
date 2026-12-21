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
	assert(s.fruit== [0,0,0])
	s.fruit=[2,2,2]
	s.open=true
	s.time=100.
	s.arrive=0.
	s.requested=2
	s.stock[2]=0
	g.biz.sell(s,false)
	assert(s.fruit==[2,2,2])
	s.stock[2]=1
	var before=s.money
	var price=g.offer()
	var text=g.biz.sell(s,false)
	assert(text.contains("Apfel"),str(text))
	assert(s.money>=before+price+3 and s.fruit==[1,2,2])
	assert(s.fruit_sides[0][1]==0)
	for id in [10,12,16,5,11]: assert(g.biz.fresh_side(s,id) >= 0)
	assert(g.biz.fresh_side(s,5)==-1 and s.fruit== [0,0,0])
	g.Service.admin(g)
	assert(g.state.fruit==[50,50,50])
	print("BEILAGE OK")
	quit()
