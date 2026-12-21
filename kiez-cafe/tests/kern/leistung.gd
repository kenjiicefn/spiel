extends SceneTree
func _initialize(): run.call_deferred()

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	var key=InputEventKey.new()
	key.pressed=true
	key.keycode=KEY_F3
	g._input(key)
	g.measure_frames()
	g.last_frame_us-=510000
	g.measure_frames()
	assert(g.performance_label.visible and "FPS" in g.performance_label.text)
	g.menu("pause")
	g.measure_frames()
	assert(!g.performance_label.visible and g.last_frame_us==0)
	g.resume()
	g._input(key)
	assert(!g.show_performance)
	var still=g.neighbours[13].transform
	for i in 60:
		g.tick+=1./60.
		g.walk_market(1./60.)
	assert(g.neighbours[13].transform==still)
	assert(g.neighbours[6].motion>0 and g.neighbours[6].phase>0)
	print("LEISTUNG OK")
	quit()
