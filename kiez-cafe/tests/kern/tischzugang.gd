extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.resume()
	g._process(.02)
	var use=InputEventKey.new()
	use.pressed=true
	use.keycode=KEY_E
	for admin in [false,true]:
		if admin: g.Service.admin(g)
		g._process(.02)
		var center=g.guests.TABLES[0]
		g.pos=center+Vector2(1.43,0)
		g.yaw=PI/2
		g.pitch=-.54
		g._process(.02)
		assert(g.target==-12,str(g.target))
		g._input(use)
		assert(g.page=="table_menu")
		g.resume()
		g.state.sitting[1]="table0"
		g.update_rest(.02)
		g._input(use)
		assert(g.page=="table_menu" and g.state.sitting[1]=="table0")
		g.resume()
		g.toggle_seat("")
		g.update_rest(.02)
		assert(g.seat_camera==null)
	print("PASS Tischzugang")
	quit()
