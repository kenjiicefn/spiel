extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	var s=g.state
	var kitchen=g.city.kitchen
	s.level=true
	g._process(.01)
	assert(!kitchen.backsplash.visible)
	for hood in kitchen.ducts: assert(!hood.visible)
	for i in 45: assert(g.city.allowed(Vector2(6.23+i*.1,.59)))
	for id in range(4,8):
		var seat=g.guests.chair(id)
		var behind=seat-Vector2(0,.68).rotated(-g.guests.angles[id])
		var line=g.guests.paths.path([Vector2.ZERO,behind,seat],true)
		assert(line.size()>1,str(id,behind))
	s.machines[1]=true
	g._process(.01)
	assert(kitchen.backsplash.visible and kitchen.ducts[1].visible and !kitchen.ducts[0].visible)
	s.fixtures={4:[Vector2(8,1.42),0]}
	g._process(.01)
	assert(g.guests.TABLES[4]==Vector2(8,1.42))
	print("MILCHBAR OK")
	quit()
