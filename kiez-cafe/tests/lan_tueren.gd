extends SceneTree
# Run three headless game instances, with -- host, -- a and -- b respectively.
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
	else:
		g.ip=LineEdit.new()
		g.add_child(g.ip)
		g.ip.text="127.0.0.1"
		g.join_game()
	while !g.playing or g.poses.size()<3: await process_frame
	g.pos=Vector2(-192.95,-15.19) if id=="a" else Vector2(-5.15,-4.21)
	await create_timer(.8).timeout
	if id=="a": g.city.wing.bath.control.request_toggle.rpc_id(1)
	if id=="b": g.city.passage.request.rpc_id(1)
	await create_timer(2.).timeout
	assert(g.poses.size()==3)
	assert(g.state.kitchen_open and !g.state.cellar_open)
	print("LAN OK")
	await create_timer(.5).timeout
	quit()
