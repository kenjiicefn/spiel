extends SceneTree
func _initialize():
	run.call_deferred()

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.menu("admin")
	g.Service.admin_base(g)
	var s=g.state
	assert(g.Progress.rank(s)==100 and s.licences.count(true)==4)
	g._process(.01)
	assert("Muffin" in g.city.board.visible_names())
	for page in ["coffee","oven","pay","moebel"]:
		g.target=0
		g.menu(page)
	g.resume()
	s.bulk=false
	s.dispatch=2000.
	g.order(183)
	g._process(3.)
	assert(s.stock[0]==3)
	s.arrive=0
	g.order(180)
	assert(s.card>0 and s.stock[0]==2)
	s.time+=181
	g._process(.1)
	assert(s.stock[0]==0 and s.waste==2)
	g.order(85)
	g._process(.1)
	g._process(.1)
	assert(g.city.display.pastries[5].visible)
	g.build.buy(g,6)
	g.build.buy(g,1)
	g.build.begin(g,10)
	g.pos=Vector2(2.25,4.0)
	g.yaw=0.
	g.pitch=-.685
	g.build.place(g)
	assert(g.build.active and g.build.held==-1 and s.extra[0][1]!=null)
	g.build.finish(g)
	s.empties=1
	g.order(187)
	assert(s.trash_owner==1)
	g.order(188)
	assert(s.empties==0)
	var before_fees=s.ledger[1]+s.expenses
	s.minute=1199.9
	g._process(.25)
	assert(g.page=="abschluss" and s.receipt[2]==before_fees+s.statement[9] and before_fees==97)
	print("SERVICE OK")
	g.queue_free()
	quit()
