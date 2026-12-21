extends SceneTree
const W=preload("res://spielsystem/winter.gd")
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.Service.admin(g)
	var s=g.state
	var w=s.winter
	for i in W.MENU.size():
		var code=940+i*4
		for j in 4:
			g.biz.action(s,code+j)
			assert(g.biz.fruit_for(s,i+20)==j-1)
		s.fruit=[0,0,1]
		var before=s.money
		for lane in 3:
			w.orders[lane]=i
			w.stage[lane]=2
		for lane in 3:
			var price=W.MENU[i][3]+(3 if lane==0 else 0)
			assert(W.till_total(s,lane)==price)
			W.process_order(s,lane,0)
			assert(W.till_total(s,lane)==price)
			assert(w.paid_sides[lane]==(2 if lane==0 else -1))
			assert(w.receipt.contains("Birne")==(lane==0))
			W.process_order(s,lane,0)
		assert(s.money==before+3*W.MENU[i][3]+3 and s.fruit[2]==0)
	print("GALERIEOBST OK")
	quit()
