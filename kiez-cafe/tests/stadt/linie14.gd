extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	var transit=g.city.transit
	var s=g.state
	s.parking_until[0]=s.time+60.
	transit.step(g,.01)
	assert(transit.vacancy[0].text=="BELEGT" and transit.vacancy[1].text=="FREI")
	var seated=0
	for child in transit.bus.get_children():
		if child.has_method("sit") and child.seated==1.: seated+=1
	assert(seated==5)
	print("LINIE 14 OK")
	quit()
