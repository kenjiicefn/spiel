extends SceneTree
const W=preload("res://spielsystem/winter.gd")
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	var s=g.state
	s.money=25000
	s.open=true
	g.order(331)
	assert(!W.has(s.winter,1))
	g.order(330,2)
	assert(!W.has(s.winter,0))
	s.projects[0]=true
	s.projects[1]=true
	for i in W.FIT.size(): g.order(330+i)
	for i in W.MENU.size(): g.order(350+i)
	for i in 4:
		g.order(304+i*5)
		g.order(303+i*5)
	assert(s.winter.staff==[24,24,24,24])
	for i in 180:
		s.time+=1.
		W.advance(s)
	assert(s.winter.sold>=18 and s.payroll>0 and s.sales>0)
	var total=s.winter.sold
	g.save()
	g.start(false)
	assert(g.state.winter.sold==total)
	g.Service.admin(g)
	assert(g.state.winter.recipes==(1<<W.MENU.size())-1 and g.state.winter.fit==511)
	print("WINTER OK ",total)
	g.sound.stop_audio()
	g.queue_free()
	await process_frame
	quit()
