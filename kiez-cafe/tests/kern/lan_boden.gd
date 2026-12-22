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
	var floor_point=Vector2(-1.35,-2.49)
	if id=="host":
		g.state.extra.append([18,floor_point,0,-1])
		g.build.sync_extra(g,true)
	while !is_equal_approx(g.city.support(floor_point),.56): await process_frame
	if id=="a":
		g.pos=floor_point
		g.jump_height=.56
		g.support_height=.56
	if id=="host":
		while !g.poses.values().any(func(v):return v[0].is_equal_approx(floor_point) and v[2]>.5):
			await process_frame
		g.state.extra[-1][1]=null
		g.build.sync_extra(g,true)
	while !g.city.allowed(floor_point): await process_frame
	await create_timer(.8).timeout
	if id=="a":
		assert(g.pos.is_equal_approx(floor_point))
		assert(g.jump_height==0. and g.support_height==0. and g.jump_speed==0.)
	assert(g.poses.size()==3)
	# All peers must finish their checks before any guest disconnects.
	var barrier=OS.get_environment("KIEZ_TEST_BARRIER")
	if barrier!="":
		var marker=FileAccess.open(barrier.path_join(id),FileAccess.WRITE)
		marker.close()
		for peer in ["host","a","b"]:
			while !FileAccess.file_exists(barrier.path_join(peer)): await process_frame
	print("LAN BODEN OK ",id)
	await create_timer(.6).timeout
	quit()
