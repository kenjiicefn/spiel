extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.Service.admin(g)
	g._process(.01)
	var seats=g.Seating.seats(g)
	var count=0
	for key in seats:
		if !key.begins_with("probe"): continue
		var seat=seats[key]
		g.pos=Vector2(seat[0].x,seat[4].y-1.42)
		g.yaw=PI
		g._process(.02)
		assert(g.Seating.trial(g)==key,str([key,g.pos,g.target,g.shops.selected,g.hint.text]))
		g.assign_seat(2,key,seat[4]+Vector2(0,1.3))
		assert(!g.state.sitting.has(2))
		g.toggle_seat(key)
		g.assign_seat(2,key,g.pos)
		assert(!g.state.sitting.has(2))
		g._process(.02)
		assert(g.target==-3 and g.current_seat==key)
		g.toggle_seat("")
		g._process(.02)
		assert(g.current_seat=="" and g.shops.cart.is_empty())
		count+=1
	assert(count==7)
	print("PROBESITZEN OK")
	quit()
