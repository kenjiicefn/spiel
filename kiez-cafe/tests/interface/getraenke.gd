extends SceneTree
func _initialize(): run.call_deferred()

func rows(ui):
	var result=[]
	for node in ui.root.get_children():
		if node is Label and node.position.x==247 and node.size.y==48: result.append(node.text)
	return result

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin_base(g)
	var s=g.state
	s.arrive=0
	var ui=g.screens
	for id in [0,1,2]:
		s.requested=id
		g.target=id%2
		g.menu("coffee")
		assert(rows(ui)==["Espresso","Latte","Milchshake","Frappé"])
		var highlighted=0
		for node in ui.root.get_children():
			if node is Label and node.position.x==605 and node.text=="× 1":
				highlighted+=1
				assert(node.position.y==269+93*id)
		assert(highlighted==(1 if id<2 else 0))
	g.target=0
	g.menu("coffee")
	for node in ui.root.get_children():
		if node is Button and node.position==Vector2(789,358):
			node.pressed.emit()
			break
	assert(s.jobs[1]>0 and s.jobs[0]<=0)
	s.extra=[[14,Vector2(-2,3),0,-1],[14,Vector2(2,3),0,-1]]
	s.requested=0
	s.parallel_item=0
	s.kiosk_tail=[1,0]
	s.time=3.
	assert(ui.open_drinks()==[0,0,1,0])
	s.time=1.
	assert(ui.open_drinks()==[0,0])
	s.stock[0]=1
	ui.refresh()
	var missing=false
	for node in ui.root.get_children():
		if node is Label and node.position==Vector2(605,269): missing=node.text=="× 1"
	assert(missing)
	s.pantry[0]=0
	ui.refresh()
	var blocked=false
	for node in ui.root.get_children():
		if node is Button and node.position==Vector2(789,265):
			blocked=node.disabled and "fehlt" in node.text
	assert(blocked)
	print("GETRAENKE OK")
	g.queue_free()
	quit()
