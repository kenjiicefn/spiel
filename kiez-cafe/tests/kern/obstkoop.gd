extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.shot=true
	var server=OS.get_cmdline_user_args()[0]=="host"
	if server:
		g.start(true)
		print("HOST READY")
	else:
		g.menu("join")
		g.ip.text="127.0.0.1"
		g.join_game()
	var sent=false
	var end=Time.get_ticks_msec()+22000
	while Time.get_ticks_msec()<end:
		await process_frame
		if !g.playing or g.poses.size()!=2: continue
		var choice=g.biz.fruit_for(g.state,0)
		if server:
			if choice==2 and !sent:
				var peer=g.multiplayer.get_peers()[0]
				g.toggle_role(peer,1)
				sent=true
		elif !sent:
			g.send(863)
			sent=true
		elif choice==2 and !g.can_manage(1):
			g.send(861)
			await create_timer(.6).timeout
			assert(g.biz.fruit_for(g.state,0)==2)
			break
		if server and sent:
			await create_timer(1.4).timeout
			assert(g.biz.fruit_for(g.state,0)==2)
			break
	assert(sent and Time.get_ticks_msec()<end)
	print("OBSTKOOP OK ",server)
	g.leave()
	quit()
