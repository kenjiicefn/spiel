# Run twice with -- host and -- guest on the same machine.
extends SceneTree
func _initialize(): run.call_deferred()

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	await process_frame
	var server=OS.get_cmdline_user_args()[0]=="host"
	var doors=g.shops.cooling
	if server:
		g.start(true)
		doors.target=8
		doors.open()
		print("HOST READY")
	else:
		g.menu("join")
		g.ip.text="127.0.0.1"
		g.join_game()
	var sent=false
	var accepted=false
	var synced=false
	var start=Time.get_ticks_msec()
	while Time.get_ticks_msec()-start<18000:
		await process_frame
		if !g.playing: continue
		if server:
			if !synced: doors.target=8
		else:
			g.move_player.rpc_id(1,Vector2(23.6,-25.23),PI/2.,0.)
			if doors.desired[4]==8 and !sent:
				# This bay is too far from the transmitted position.
				doors.request.rpc_id(1,11,false)
				sent=true
			if sent and !synced:
				doors.target=2
				if doors.desired[1]!=2: doors.open()
		doors.step(.016)
		assert(doors.desired[5]==-1)
		if doors.travel[4]>.99 and doors.travel[1]>.99:
			synced=true
		if synced and doors.active==-1:
			accepted=true
			break
	assert(accepted)
	print("KUEHLKOOP OK ",server)
	if server: await create_timer(.8).timeout
	g.leave()
	quit()
