extends SceneTree

func _initialize():
	run.call_deferred()

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	var peer=ENetMultiplayerPeer.new()
	var server="--server-test" in OS.get_cmdline_user_args()
	if server:
		g.start(false)
		peer.set_bind_ip("127.0.0.1")
		assert(peer.create_server(27992,2)==OK)
		g.online=true
		g.state.extra=[[14,Vector2(-2,3),0,-1]]
		g.state.stock[2]=1
		g.state.money=100
		print("HOST READY")
	else:
		g.host=false
		g.online=true
		assert(peer.create_client("127.0.0.1",27992)==OK)
	g.multiplayer.multiplayer_peer=peer
	var sent=false
	# Calls between players, see interface/zuruf.gd.
	var calls=g.screens.koopfigur.get("calls")
	for i in 500:
		await create_timer(.025).timeout
		if server and g.state.stock[2]==0:
			assert(g.state.money==100-g.biz.income(g.state,2))
			assert(g.state.snack_until==0 and g.terminal_orders.size()==1)
			await create_timer(.5).timeout
			if calls:
				var guest=g.terminal_orders.keys()[0]
				assert(calls.bubbles.has(guest) and calls.accept(1,3,Vector3.ZERO))
				await create_timer(.3).timeout
			print("HOST OK")
			quit()
			return
		if !server and g.playing:
			if !sent:
				g.move_player.rpc_id(1,Vector2(-2,3.8),0.)
				await create_timer(.15).timeout
				if calls: calls.ask.rpc_id(1,2,Vector3.ZERO)
				g.Lounge.snack(g,2)
				sent=true
			if g.guest_bonus_until>g.state.time and (!calls or (calls.bubbles.has(1) and calls.bubbles.has(g.multiplayer.get_unique_id()))):
				print("CLIENT OK")
				quit()
				return
	quit(1)
