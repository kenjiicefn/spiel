extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	var u=g.screens
	g.menu("board")
	u.switch_academy()
	assert(u.academy)
	for node in u.root.get_children():
		if node is Button and node.text.begins_with("Ab Level"): assert(node.disabled)
	g.state.xp_credit=u.P.threshold(100)
	u.refresh()
	var count=0
	for node in u.root.get_children():
		if node is Button and node.text=="1 Punkt einsetzen" and !node.disabled: count+=1
	assert(count==5)
	g.state.academy=[5,5,5,5,5]
	u.refresh()
	count=0
	for node in u.root.get_children():
		if node is Button and node.text=="Gemeistert" and node.disabled: count+=1
	assert(count==5)
	print("PASS Akademie UI")
	quit()
