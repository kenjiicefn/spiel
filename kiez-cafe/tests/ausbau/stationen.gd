extends SceneTree
func _initialize(): run.call_deferred()

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	g._process(.01)
	var w=g.city.wing
	for unit in w.units: assert(!unit.is_visible_in_tree())
	g.Service.admin(g)
	g.ui.hide()
	g.note.hide()
	g._process(.01)
	var s=g.state
	var sites=s.sites.duplicate()
	for alt in 2:
		s.evening=alt==1
		s.minute=1180 if alt else 660
		g._process(.01)
		for i in 6:
			var id=8+i*2+alt
			s.jobs[id]=2.
			s.lengths[id]=4.
		w.refresh(s)
		for i in 6:
			assert(w.units[i].is_visible_in_tree() and w.blocked(s.sites[i]))
			assert(w.lamps[i].visible and w.output[i][alt].visible)
			assert("50 %" in w.indicators[i].text)
			if w.lids.has(i): assert(w.lids[i].rotation.x>-.4)
		if "--photo" in OS.get_cmdline_user_args():
			for row in 2:
				var p=w.Plan.world(s.sites[1+3*row])
				g.cam.fov=65
				g.cam.position=p+Vector3(.08,1.88,2.38)
				g.cam.look_at(p+Vector3(0,1.32,0))
				await RenderingServer.frame_post_draw
				root.get_texture().get_image().save_png("/tmp/zeile%d%d.png"%[alt,row])
		for i in 6: s.jobs[8+2*i+alt]=0.
		w.refresh(s)
		for lid in w.lids.values(): assert(lid.rotation.x< -1.2)
		for light in w.lamps: assert(!light.visible)
	s.sites[0]=sites[3]
	s.sites[3]=sites[0]
	w.refresh(s)
	for i in [0,3]:
		var expected=w.Plan.world(s.sites[i])+Vector3.UP
		assert(w.units[i].get_child(0).global_position.is_equal_approx(expected))
	g.queue_free()
	await process_frame
	print("STATIONEN OK")
	quit()
