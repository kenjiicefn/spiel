extends SceneTree
func _initialize(): run.call_deferred()

func rows(ui):
	var result=[]
	for node in ui.root.get_children():
		if node is Label and node.position.x==247: result.append(node.text)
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
	print("GETRAENKE OK")
	g.queue_free()
	quit()
