extends SceneTree
func _initialize(): run.call_deferred()

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	g.Service.admin(g)
	g.ui.hide()
	g.note.hide()
	var s=g.state
	var bath=g.city.wing.bath
	assert(s.bath[1]==3)
	for t in [1,2,3]:
		s.bath[1]=t
		s.evening=t==3
		s.minute=1180 if s.evening else 660
		g._process(.01)
		bath.refresh(s.bath)
		var wc=bath.room.get_node("WC%d"%t)
		var peer=load("res://laden/keramik/WC%d.scn"%t).instantiate()
		assert(peer.get_node("Porzellan").mesh==wc.get_node("Porzellan").mesh)
		peer.free()
		for key in ["Porzellan","Wasser","Deckel","Sitz","Armaturen"]:
			var part=wc.get_node(key)
			assert(part.is_visible_in_tree() and part.mesh.surface_get_arrays(0)[Mesh.ARRAY_TEX_UV]!=null)
		if "--photo" in OS.get_cmdline_user_args():
			g.cam.position=wc.global_position+Vector3(-.54,1.58,1.44)
			g.cam.look_at(wc.global_position+Vector3(0,.84,-.22))
			await RenderingServer.frame_post_draw
			root.get_texture().get_image().save_png("/tmp/wc%d.png"%t)
	print("KERAMIK OK")
	g.queue_free()
	await process_frame
	quit()
