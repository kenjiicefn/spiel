extends SceneTree
func _initialize():
	run.call_deferred()

func stage_item(g):
	var pos=Vector2(0,-2)
	g.pass_desk.transfer(g,1,pos,2)
	g.pass_desk.transfer(g,1,pos,-2)
	assert(g.pass_desk.ready(g))

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	var s=g.state
	s.money=10000
	s.xp_credit=g.Progress.threshold(29)
	g.menu("moebel")
	g.screens.next_collection()
	g.screens.next_collection()
	g.build.buy(g,14)
	assert(s.extra.is_empty())
	s.xp_credit=g.Progress.threshold(30)
	g.build.buy(g,14)
	assert(s.money==7600 and s.extra.size()==1)
	g.pos=Vector2(-2,4.75)
	g.yaw=0.
	g.pitch=-.75
	g.build.begin(g,10)
	g.build.place(g)
	assert(s.extra[0][1]==Vector2(-2,3))
	g.build.finish(g)
	g._process(.01)
	assert(g.target==57)
	g.menu("terminal")
	g.resume()
	s.arrive=s.time
	s.requested=2
	s.stock[2]=3
	var guest=g.guests.pose(s,0,0.)
	assert(guest[0].is_equal_approx(Vector2(-2,3.84)))
	stage_item(g)
	g._process(preload("res://kern/terminalzeit.gd").SALE+.1)
	assert(s.kiosk_sales==1 and s.card>0 and s.payroll==0 and s.sold==1)
	assert(s.stock[2]==2)
	var money=s.money
	g.Lounge.snack(g,2)
	assert(s.money<money and s.stock[2]==1 and s.snack_until>s.time)
	assert(g.city.desk.balance.text.ends_with("€"))
	for id in range(15,19): g.build.buy(g,id)
	g.build.begin(g,11)
	g.build.point=s.extra[0][1]
	assert(g.build.validate(g)!="")
	g.build.finish(g)
	s.extra[0][1]=null
	assert(g.Lounge.active(s).is_empty())
	print("LOUNGE OK")
	g.queue_free()
	quit()
