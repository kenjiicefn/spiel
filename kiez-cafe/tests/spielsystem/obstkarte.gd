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
	var b=g.biz
	assert(b.fruit_for(s,2)==0 and b.fruit_for(s,0)==-1)
	for i in 20:
		for j in 4:
			b.action(s,860+4*i+j)
			assert(b.fruit_for(s,i)==j-1)
	assert(g.Profiles.store(11,s))
	var loaded=g.Profiles.load_slot(11)
	assert(b.fruit_for(loaded,0)==2 and b.fruit_for(loaded,19)==2)
	s.open=true
	s.interior=1
	s.express=[[23,2,0.]]
	s.stock[2]=1
	s.fruit=[0,0,1]
	s.hands={1:2}
	var before=s.money
	var price=b.income(s,2)
	b.express_sale(s,22,1)
	assert(s.fruit[2]==1)
	assert("Birne" in b.express_sale(s,23,1))
	b.express_sale(s,23,1)
	assert(s.fruit[2]==0 and s.money==before+price+b.tip(s)+3)
	assert(b.fresh_side(s,2)==-1)
	print("OBSTKARTE OK")
	quit()
