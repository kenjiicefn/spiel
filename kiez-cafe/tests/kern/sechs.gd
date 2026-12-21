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
		# NPCs can open the same door automatically during service.
		g.state.open=false
		g.state.crew.fill(0)
		g.state.outbox=[]
		g.state.kitchen_open=false
		g.online=true
		print("HOST READY")
	else:
		g.ip=LineEdit.new()
		g.add_child(g.ip)
		g.ip.text="127.0.0.1"
		g.join_game()
	var barrier=OS.get_environment("KIEZ_SIX_DIR")
	var deadline=Time.get_ticks_msec()+150000
	while !g.playing or g.poses.size()<6:
		if Time.get_ticks_msec()>deadline:
			push_error("Verbindungen: "+str(g.poses.size()))
			quit(1)
			return
		await process_frame
	g.pos=Vector2(-5.15,-4.21) if id=="1" else Vector2(0,5.)
	if !barrier.is_empty() and !await ready(barrier,id,"joined",deadline): return
	if id=="1":
		var peer=g.multiplayer.get_unique_id()
		# Wait for the authoritative echo, not a local timer.
		while !g.poses.has(peer) or !g.city.passage.near(g.poses[peer][0]):
			if Time.get_ticks_msec()>deadline:
				push_error("Position vor der Tür fehlt")
				quit(5)
				return
			await process_frame
		assert(!g.state.kitchen_open)
		g.city.passage.request.rpc_id(1)
	while !g.state.kitchen_open:
		if Time.get_ticks_msec()>deadline:
			push_error("Türöffnung fehlt bei "+id)
			quit(2)
			return
		await process_frame
	print("SECHS OK ",id)
	if barrier.is_empty():
		await create_timer(2.).timeout
		g.set_process(false)
		await create_timer(1. if id=="host" else 3.).timeout
	else:
		if !await ready(barrier,id,"synced",deadline): return
		# Keep the host sending while all five clients disconnect together.
		var observer=id=="5" and OS.get_environment("KIEZ_SIX_OBSERVER")=="1"
		if id=="host" or observer:
			var target=2 if observer else 1
			while g.poses.size()>target:
				if Time.get_ticks_msec()>deadline:
					push_error("Verbleibende Spieler: "+str(g.poses.keys()))
					quit(3)
					return
				await process_frame
			assert(g.poses.has(1))
			if observer:
				for key in g.screens.koopfigur.looks:
					assert(g.poses.has(key))
			else:
				assert(g.multiplayer.get_peers().is_empty())
	if g.playing: g.leave()
	await process_frame
	print("AUSSTIEG OK ",id)
	quit()

func ready(dir,id,stage,deadline):
	var flag=FileAccess.open(dir.path_join(stage+id),FileAccess.WRITE)
	flag.close()
	for player in ["host","1","2","3","4","5"]:
		while !FileAccess.file_exists(dir.path_join(stage+player)):
			if Time.get_ticks_msec()>deadline:
				push_error(stage+" fehlt bei "+player)
				quit(4)
				return false
			await process_frame
	return true
