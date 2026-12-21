extends SceneTree
const W=preload("res://spielsystem/winter.gd")
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	preload("testprofil.gd").attach(g)
	g.start(false)
	var s=g.state
	s.open=true
	s.winter.fit=15
	s.winter.recipes=1023
	s.money=10
	g.biz.request(s,1)
	assert(s.money==10 and s.shipment==-1)
	s.money=11
	g.biz.request(s,1)
	assert(s.money==0 and s.shipment==1)
	assert(g.biz.delivery_fee(20)==0)
	s.money=5000
	s.pantry.fill(40)
	s.winter.stock.fill(40)
	var w=s.winter
	for id in range(10,15):
		var dish=W.MENU[id]
		var before=s.money
		w.sold=dish[5]-1
		g.order(350+id)
		assert(s.money==before and !W.available(s,id))
		w.sold+=1
		g.order(350+id)
		g.order(350+id)
		assert(s.money==before-dish[4] and W.available(s,id))
		w.orders[0]=id
		w.stage[0]=0
		var amount=W.count(s,dish[2][0])
		g.order(380)
		assert(W.count(s,dish[2][0])==amount-dish[2].count(dish[2][0]))
		w.stage[0]=2
		w.sold=109
		var xp=s.xp_credit
		g.order(380)
		g.order(380)
		assert(s.money==before-dish[4]+dish[3] and s.xp_credit==xp+23)
	g.save()
	assert(!g.save_error)
	g.start(false)
	assert(g.state.winter.recipes==32767 and g.state.winter.sold==110)
	print("HAUSKARTE OK")
	quit()
