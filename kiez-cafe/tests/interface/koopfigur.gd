extends SceneTree
# Run with isolated user data dirs for host and guest. Argument host or relay code.
func _initialize(): run.call_deferred()
func run():
	var arg=OS.get_cmdline_user_args()[0]
	var hosting=arg=="host"
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.shot=true
	var f=g.screens.figur
	var a=[1,2,3,4,5,0,1,3]
	var b=[7,6,5,4,3,2,2,1]
	f.values=a if hosting else b
	assert(f.save_profile()==OK)
	assert(!g.screens.koopfigur.valid(PackedByteArray([8,1,1,1,1,1,1,1])))
	assert(!g.screens.koopfigur.valid(PackedByteArray([1])))
	assert(g.open_room("ws://127.0.0.1:8787","" if hosting else arg,"Testkaffee")=="")
	if hosting:
		g.start(true)
		while !g.playing: await process_frame
		print("CODE ",g.room_code)
	for turn in 2:
		var id=2+turn if hosting else 1
		while !g.remote.has(id) or !g.remote[id].has_meta("editor_look"): await process_frame
		assert(Array(g.remote[id].get_meta("editor_look"))==(b if hosting else a))
		assert(is_equal_approx(g.remote[id].scale.x,1.046*1.09 if hosting else 1.138*.91))
		print("FIGUR OK ",turn)
		await create_timer(1.).timeout
		if !hosting and !turn:
			var before=g.multiplayer.get_unique_id()
			g.relay.socket.close(4003)
			while !g.playing or g.multiplayer.get_unique_id()==before: await process_frame
	if hosting: await create_timer(2.).timeout
	g.leave()
	quit()
