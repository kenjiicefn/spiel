extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	var s=g.state
	s.open=true
	s.extra=[[14,Vector2(-2,3),0,-1]]
	s.winter.fit=15
	s.winter.recipes=1023
	s.money=5000
	s.winter.stock.fill(15)
	s.pantry.fill(30)
	var milk=s.pantry[1]
	var oats=s.winter.stock[0]
	g.order(391)
	assert(s.winter.ready==[0,1,0] and s.pantry[1]==milk and s.winter.stock[0]==oats-1)
	g.save()
	g.start(false)
	s=g.state
	assert(s.winter.ready[1]==1)
	assert(!g.Lounge.purchase(g,26,2,Vector2(7,7)))
	assert(!g.Lounge.purchase(g,30,2,Vector2(-2,3)))
	assert(g.Lounge.purchase(g,26,2,Vector2(-2,3)))
	assert(s.winter.ready[1]==0 and s.winter.stock[0]==oats-1)
	assert("Haferdrink" in s.winter.receipt)
	g.target=1
	g.menu("coffee")
	g.menu("terminal")
	for j in 10:
		g.screens.dish=20+j
		g.screens.category=5 if j in [0,1,5,6,7] else 6
		g.screens.refresh()
		assert(g.screens.dish==20+j)
	print("MILCH OK")
	g.sound.stop_audio()
	g.queue_free()
	await process_frame
	quit()
