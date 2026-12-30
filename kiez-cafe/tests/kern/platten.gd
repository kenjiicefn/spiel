extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	g.resume()
	g.pos=Vector2(106.33,-2.36)
	g.yaw=0.
	g._process(.01)
	assert(g.target==59)
	var key=InputEventKey.new()
	key.keycode=KEY_E
	key.pressed=true
	if g.screens.has_method("record_menu"):
		g._input(key)
		assert(g.page=="records" and g.state.get("record_id",0)==0)
	for i in [1,2,3,4,0]:
		if g.page=="records": g.choose_record(i)
		else: g._input(key)
		assert(g.state.record_id==i)
		if i!=3: assert(g.sound.score.stream.get_length()>10.)
	print("PLATTEN OK")
	g.queue_free()
	quit()
