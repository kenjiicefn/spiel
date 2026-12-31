extends SceneTree
# Pointing at a spot and short calls between the people in a room.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.lesson.active=false
	var c=g.screens.koopfigur.calls
	# Alone nothing happens.
	assert(!c.ready_to_call())
	g.multiplayer.multiplayer_peer=OfflineMultiplayerPeer.new()
	g.online=true
	await process_frame
	g.poses={1:[g.pos,0.,0.],2:[Vector2(1.5,3.),0.,0.]}
	g.page=""
	g._process(.05)
	assert(c.ready_to_call() and g.remote.has(2))
	# Straight down lies the floor, ahead the first surface.
	g.pos=Vector2(0,2.)
	g.yaw=0.
	g.pitch=-1.2
	g._process(.01)
	await process_frame
	var eye=g.cam.global_position
	var began=Time.get_ticks_usec()
	var spot=c.look_at_spot(eye,-g.cam.global_basis.z)
	print("Suche ",(Time.get_ticks_usec()-began)/1000," ms ",spot)
	assert(spot!=null and spot.y>-.1 and spot.y<1.2)
	g.pitch=-.12
	g._process(.01)
	await process_frame
	began=Time.get_ticks_usec()
	spot=c.look_at_spot(g.cam.global_position,-g.cam.global_basis.z)
	print("Suche ",(Time.get_ticks_usec()-began)/1000," ms ",spot)
	# Without a graphics driver only the floor is found.
	assert(spot!=null and spot.distance_to(eye)<c.REACH and spot.z<0.)
	var event=InputEventMouseButton.new()
	event.button_index=MOUSE_BUTTON_MIDDLE
	event.pressed=true
	c._unhandled_input(event)
	assert(c.pins.has(1) and c.pins[1][0].position.distance_to(spot)<.05)
	# Another person calls. Nonsense and floods are refused.
	assert(c.accept(2,3,Vector3.ZERO) and c.bubbles.has(2))
	assert("Uns fehlt Ware" in g.msg and "Mitspieler" in g.msg)
	assert(!c.accept(2,1,Vector3.ZERO) and !c.accept(3,9,Vector3.ZERO) and !c.accept(3,0,Vector3(NAN,0,0)))
	c.last.clear()
	assert(!c.accept(2,0,Vector3(500,0,0)) and c.accept(2,0,Vector3(1,0,1)) and c.pins.size()==2)
	g._process(.05)
	assert(c.bubbles[2][0].visible)
	# A key that moves the player never calls.
	c.last.clear()
	g.controls.keys[0]=KEY_1
	var key=InputEventKey.new()
	key.keycode=KEY_1
	key.pressed=true
	c._unhandled_input(key)
	assert(!c.bubbles.has(1))
	key.keycode=KEY_2
	c._unhandled_input(key)
	assert(c.bubbles.has(1))
	c.step(3.)
	assert(c.pins.size()==2)
	c.step(9.)
	assert(c.pins.is_empty() and c.bubbles.is_empty())
	c.heard(2,1,Vector3.ZERO)
	g.online=false
	c.step(.1)
	assert(c.bubbles.is_empty())
	print("ZURUF OK")
	quit()
