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
	s.time=9.
	s.minute=489.
	transit.step(g,.016)
	assert(transit.step_board.position.z< -1.2)
	assert("08:16" in transit.parts[8].get_node("Fahrplan").text)
	assert(transit.riders[0].visible and transit.riders[0].position.y>.23)
	assert(!g.city.allowed(Vector2(8.44,9.12)))
	assert(!g.city.allowed(Vector2(10.72,11.28)))
	assert(g.city.allowed(Vector2(8.4,10.17)))
	s.time=17.
	transit.step(g,.016)
	assert(transit.step_board.position.z> -1.)
	print("LINIE 14 OK")
	quit()
