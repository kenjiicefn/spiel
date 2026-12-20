extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.shot=true
	var arg=OS.get_cmdline_user_args()[0]
	var hosting=arg=="host"
	var url="ws://127.0.0.1:8787"
	assert(g.open_room(url,"" if hosting else arg,"Testkaffee")=="")
	if hosting:
		g.start(true)
		while !g.playing: await process_frame
		g.state.money=12345
		print("CODE ",g.room_code)
	while !g.playing or g.poses.size()<2: await process_frame
	assert(g.state.money==12345)
	print("ONLINE OK")
	if !hosting:
		var uid=g.multiplayer.get_unique_id()
		g.relay.socket.close(4003)
		while !g.playing or g.multiplayer.get_unique_id()==uid or g.poses.size()<2: await process_frame
		assert(g.state.money==12345)
		print("RECONNECT OK")
		await create_timer(.5).timeout
	else:
		while g.poses.keys().max()<3: await process_frame
		await create_timer(2.).timeout
	g.leave()
	quit()
