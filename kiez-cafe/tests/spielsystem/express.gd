extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	var s=g.state
	s.open=true
	s.express=[[7,2,s.time],[8,2,s.time]]
	s.stock[2]=6
	s.hands={1:2,2:2}
	var a=s.requested
	var money=s.money
	g.biz.express_sale(s,7,1)
	assert(s.money>money and s.stock[2]==5 and s.express.size()==1)
	money=s.money
	s.time+=2.
	g.biz.express_sale(s,7,2)
	assert(s.money==money and s.stock[2]==5 and s.hands[2]==2)
	g.biz.express_sale(s,8,2)
	assert(s.stock[2]==4 and s.express.is_empty() and s.requested==a and s.express_sold==2)
	s.express=[[9,2,s.time]]
	s.crew[2]=1
	s.duty[2]=true
	s.time+=4.
	g.biz.express_step(s)
	assert(s.express_sold==3 and s.stock[2]==3)
	g._process(.01)
	print("EXPRESS OK")
	quit()
