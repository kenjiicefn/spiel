extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g._process(.01)
	g.menu("journal")
	g.order(425)
	assert(g.state.shipment<0)
	g.resume()
	var key=InputEventKey.new()
	key.keycode=KEY_V
	key.pressed=true
	g.pos=Vector2(-1.7,1.32)
	g.yaw=PI/2
	g._input(key)
	var click=InputEventMouseButton.new()
	click.pressed=true
	click.button_index=MOUSE_BUTTON_LEFT
	g._input(click)
	assert(g.build.active and g.build.held==6,str(g.build.held))
	g._input(key)
	assert(!g.build.active)
	g.Service.admin(g)
	g._process(.01)
	g.menu("journal")
	g.screens.choose(10)
	var s=g.state
	assert(s.map_orders)
	s.shipment=-1
	s.pantry.fill(100)
	g.order(426)
	assert(s.shipment==1)
	var money=s.money
	g.order(426)
	assert(money==s.money)
	var door=g.city.wing.bath.second
	g.pos=door.gate-Vector2(1,0)
	door.toggle(g.pos)
	door._process(1.)
	assert(!g.city.allowed(door.gate))
	door.toggle(g.pos)
	door._process(1.)
	assert(g.city.allowed(door.gate))
	print("STADTPLAN OK")
	quit()
