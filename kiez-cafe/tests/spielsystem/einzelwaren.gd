extends SceneTree

func _initialize(): run.call_deferred()

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	var s=g.state
	var prices=[7,8,8,11]
	s.money=prices.reduce(func(a,b): return a+b)
	var balance=s.money
	var start=s.pantry.duplicate()
	for k in 4:
		g.order(91+k,1 if k%2==0 else 2)
		start[k]+=[8,6,10,8][k]
		balance-=prices[k]
		assert(s.pantry==start and s.money==balance)
	assert(s.money==0)
	g.order(92)
	assert(s.money==0 and s.pantry==start)
	g.save()
	g.start(false)
	assert(g.state.pantry==start and g.state.money==0)
	print("EINZELWAREN OK")
	g.sound.stop_audio()
	g.queue_free()
	await process_frame
	quit()
