extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.menu("handbook")
	var h=g.screens.handbook
	assert(h.search("BESEN")==[4] and h.search("moebel").size()>=2)
	h.filter_rows("nichtsxyz",g.screens)
	assert(h.selected==-1 and !h.jump.visible)
	g.screens.help_back()
	assert(g.page=="home")
	g.shot=true
	g.start(false)
	g.menu("desktop")
	g.menu("handbook")
	h.filter_rows("putzen",g.screens)
	assert("15 €" in h.details[3].text)
	h.go(g.screens)
	assert(g.page=="machines")
	for row in h.TOPICS:
		if row[3]!="": g.menu(row[3])
	g.resume()
	print("HANDBUCH OK")
	quit()
