extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.Service.admin(g)
	var s=g.state
	var u=g.screens
	var t=u.tech
	s.cctv=t.cameras(s).duplicate(true)
	g.menu("teamroom")
	var a=t.eyes[0].get_viewport().get_instance_id()
	var b=t.eyes[1].get_viewport().get_instance_id()
	assert(a!=b and t.eyes[0].position!=t.eyes[1].position)
	for i in 12:
		s.money+=1
		s.vault=i*50
		s.sold+=1
		s.cctv[1][1]+=.15
		u.step(.4)
		await process_frame
		assert(t.eyes[0].get_viewport().get_instance_id()==a and t.eyes[1].get_viewport().get_instance_id()==b)
		assert(t.feeds[0].visible and t.feeds[1].visible)
	s.cctv[1]=null
	u.step(.4)
	assert(t.feeds[0].visible and !t.feeds[1].visible)
	g.menu("technik")
	assert(t.lens.get_viewport().get_instance_id()==a)
	s.open=true
	s.sold=0
	s.lost=0
	s.arrive=s.time-4.
	s.requested=0
	s.parallel_item=2
	s.kiosk_tail=[3,1]
	g.Lounge.update(g)
	g.menu("terminalbons")
	await process_frame
	assert(u.bons.indicator.text=="Noch keine Bons")
	for i in 4: assert(str([101,103,102,104][i]) in u.bons.live[i][0].text)
	for i in 25: g.Lounge.archive(g,i,"Ausgegeben")
	u.step(.4)
	assert(u.bons.rows[0][4].text=="24 €")
	u.bons.turn(u,3)
	assert(u.bons.rows[2][4].text=="1 €" and u.bons.rows[3][4].text=="")
	g.menu("teamroom")
	assert(t.eyes[0].get_viewport().get_instance_id()!=a)
	print("TEAMKAMERAS OK")
	quit()
