extends SceneTree

func _initialize(): run.call_deferred()

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	g._process(.01)
	var c=g.city
	var d=c.display
	assert(!c.wing.store.visible)
	g.Service.admin(g)
	g.ui.hide()
	g.note.hide()
	var s=g.state
	for amount in [0,1,4,5,100]:
		s.pantry=[amount,amount,amount,amount]
		s.empties=amount
		g._process(.01)
		assert(d.empty.visible==(amount>0))
		for row in d.crates:
			assert(row.size()>=8)
			for j in row.size(): assert(row[j].visible==(amount>4*j))
		for j in c.wing.boxes.size():
			assert(c.wing.boxes[j].visible==(amount>32+8*(j%3)))
	assert(c.wing.store.visible)
	if "--photo" in OS.get_cmdline_user_args():
		var views=[
			[Vector3(1.6,1.77,-7),Vector3(2.77,1.17,-7.55)],
			[Vector3(1.68,1.65,-5.86),Vector3(1.75,1.35,-8.5)],
			[Vector3(3.1,1.67,-10.4),Vector3(3,1.4,-13.7)],
			[Vector3(4.65,1.67,-7.1),Vector3(4.48,1.54,-9.84)]]
		for i in views.size():
			s.evening=i>=2
			s.minute=1180 if s.evening else 660
			g._process(.01)
			g.cam.fov=73
			g.cam.position=views[i][0]
			g.cam.look_at(views[i][1])
			await RenderingServer.frame_post_draw
			root.get_texture().get_image().save_png("/tmp/regal%d.png"%i)
	var item=d.crates[0].back()
	var pos=item.global_position
	s.fixtures=s.get("fixtures",{})
	s.fixtures[13]=[Vector2(2.77,-7.04),0]
	g._process(.01)
	assert(item.global_position.is_equal_approx(pos+Vector3.BACK*.5))
	s.fixtures[13]=[null,0]
	g._process(.01)
	assert(!item.is_visible_in_tree())
	g.queue_free()
	await process_frame
	print("LAGER OK")
	quit()
