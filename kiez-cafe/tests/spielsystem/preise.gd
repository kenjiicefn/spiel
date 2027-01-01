extends SceneTree
# Card prices stay believable, tips come once per guest, levels only get easier.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	var s=g.state
	var b=g.biz
	var P=g.Progress
	assert(b.income(s,0)+b.tip(s)>=4 and b.income(s,1)+b.tip(s)>=6)
	s.pricing=0
	var plain=[]
	for id in g.FOOD.size(): plain.append(b.income(s,id) if id<20 else 0)
	# Everything bought, everything learned.
	g.Service.admin(g)
	s=g.state
	s.mastery=25
	s.pricing=2
	for id in g.FOOD.size():
		var top=b.income(s,id)
		print(g.FOOD[id]," ",plain[id]," bis ",top," Euro")
		assert(top>=plain[id] and top<=(18 if id>=18 else 14))
	assert(b.income(s,4)<=10 and b.income(s,0)<=9)
	# A second dish raises the bill by its price, the tip stays the same.
	var before=s.money
	var tip=b.tip(s)
	s.requested=0
	s.sold=0
	s.time=100.
	s.arrive=99.
	s.stock.fill(9)
	assert(g.offer()==g.basket().reduce(func(sum,id): return sum+b.income(s,id),0) and tip>1)
	for level in range(2,101):
		var old=(level-1)*(30+14*(level-2))
		assert(P.threshold(level)<=old and P.threshold(level)>P.threshold(level-1))
	assert(P.threshold(2)==30 and P.threshold(100)<110000)
	print("PREISE OK")
	g.queue_free()
	quit()
