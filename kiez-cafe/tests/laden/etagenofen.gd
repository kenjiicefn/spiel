extends SceneTree
func _initialize(): run.call_deferred()

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	g.ui.hide()
	g.note.hide()
	var s=g.state
	var oven=g.city.display
	var frame=g.city.appliances
	for rear in [false,true]:
		s.rear_kitchen=rear
		s.evening=rear
		g._process(.01)
		assert(!g.city.allowed(g.city.station_point(Vector2(2.72,-3.85))))
		for id in [2,4,5,6,7]:
			var tray=oven.pastries[id]
			assert(frame.is_ancestor_of(tray) and tray.get_child_count()==3)
			s.lengths[id]=4.
			s.jobs[id]=2.
			oven.update(s,g.FOOD)
			assert(tray.visible and is_equal_approx(tray.scale.y,.74))
			assert(oven.heat[int(id>=6)].light_energy>0 and "50 %" in oven.readout.text)
			s.jobs[id]=0.
			oven.update(s,g.FOOD)
			assert(!tray.visible)
		s.jobs[4]=1.
		s.jobs[6]=.5
		oven.update(s,g.FOOD)
		assert("OBEN   Beerentorte   87 %" in oven.readout.text)
		assert("UNTEN   Donut   75 %" in oven.readout.text)
		if "--photo" in OS.get_cmdline_user_args():
			g.cam.position=frame.to_global(Vector3(2.7,1.66,-2.36 if rear else -2.72))
			g.cam.look_at(frame.to_global(Vector3(2.72,1.5,-3.87)))
			g.cam.fov=55
			await RenderingServer.frame_post_draw
			root.get_texture().get_image().save_png("/tmp/ofen%d.png"%int(rear))
		s.jobs[4]=0.
		s.jobs[6]=0.
		oven.update(s,g.FOOD)
		assert(oven.readout.text=="BEREIT")
	print("ETAGENOFEN OK")
	g.queue_free()
	await process_frame
	quit()
