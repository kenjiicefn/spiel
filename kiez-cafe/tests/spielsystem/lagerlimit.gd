extends SceneTree
const W=preload("res://spielsystem/winter.gd")
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	var s=g.state
	s.money=100000
	assert(W.capacity(s)==60)
	s.projects[0]=true
	assert(W.capacity(s)==120)
	g.Service.admin(g)
	s=g.state
	assert(W.capacity(s)==900)
	s.interior=0
	assert(W.capacity(s)==300)
	# A downgrade preserves the 810 units in each showcase bin.
	for k in 8:
		var balance=s.money
		g.order(370+k)
		assert(W.count(s,k)==810 and s.money==balance)
	# Simulate consumption before testing refilling to the smaller limit.
	s.pantry.fill(250)
	s.winter.stock.fill(50)
	s.pantry[1]=1038
	var funds=s.money
	for i in [371,79,92,23]: g.order(i)
	assert(s.money==funds and s.pantry[1]==1038 and s.shipment==-1)
	s.pantry[1]=280
	g.biz.request(s,2)
	assert(s.shipment==2 and W.space(s,1)==8)
	g.order(371)
	assert(s.pantry[1]==288)
	s.time=s.arrival
	g.biz.receive(s)
	assert(s.pantry[1]==300)
	s.pantry[1]=281
	assert(W.supply_price(s,1)==14)
	for k in 8:
		while W.space(s,k)>0:
			var n=W.quantity(s,k)
			var before=W.count(s,k)
			var cost=W.supply_price(s,k)
			funds=s.money
			g.order(370+k)
			assert(W.count(s,k)==before+n and cost>0 and s.money==funds-cost)
		funds=s.money
		g.order(370+k)
		assert(W.count(s,k)==300 and s.money==funds)
	print("LAGERLIMIT OK")
	quit()
