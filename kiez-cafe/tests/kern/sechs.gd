extends SceneTree
# Start the host first, then five local clients. Use a disposable project name.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.shot=true
	var id=OS.get_cmdline_user_args()[0]
	if id=="host":
		g.start(true)
		g.Service.admin(g)
		g.state.kitchen_open=false
		g.online=true
		print("HOST READY")
	else:
		g.ip=LineEdit.new()
		g.add_child(g.ip)
		g.ip.text="127.0.0.1"
		g.join_game()
	var deadline=Time.get_ticks_msec()+60000
	while !g.playing or g.poses.size()<6:
		if Time.get_ticks_msec()>deadline:
			push_error("Verbindungen: "+str(g.poses.size()))
			quit(1)
			return
		await process_frame
	g.pos=Vector2(-5.15,-4.21) if id=="1" else Vector2(0,5.)
	await create_timer(1.).timeout
	if id=="1": g.city.passage.request.rpc_id(1)
	while !g.state.kitchen_open:
		if Time.get_ticks_msec()>deadline:
			quit(2)
			return
		await process_frame
	print("SECHS OK ",id)
	# Stop the simulation before closing connections so snapshots cannot race disconnects.
	await create_timer(2.).timeout
	g.set_process(false)
	await create_timer(1. if id=="host" else 3.).timeout
	if g.playing: g.leave()
	await process_frame
	quit()
