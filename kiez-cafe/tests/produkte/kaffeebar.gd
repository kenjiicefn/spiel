extends SceneTree

func _initialize():
	run.call_deferred()

func photo(g,eye,target,key):
	g.cam.fov=52
	g.cam.position=eye
	g.cam.look_at(target)
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png("/tmp/bar-"+key+".png")

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	g._process(.01)
	g.note.hide()
	g.ui.hide()
	var heads=g.team.brew_heads+g.team.parallel_heads
	assert(heads.size()==6)
	var cups=g.city.find_children("Porzellan*","Node3D",true,false)
	for head in heads:
		var found=false
		for cup in cups:
			if (cup.global_position+Vector3.UP*.149).distance_to(head.global_position)<.0001:
				found=true
		assert(found)
		head.animate(0.,2.,0.,false)
		assert(is_equal_approx(head.gauge.rotation.z,2.1))
		head.animate(.75,2.,1.25,false)
		assert(head.gauge.rotation.z<0.)
		assert(head.jets[0].visible and head.jets[1].visible)
	var milk=g.city.find_child("Milchbar",true,false)
	assert(milk!=null and milk.is_visible_in_tree())
	if "--photo" in OS.get_cmdline_user_args():
		await photo(g,Vector3(-2.66,1.67,-3.15),Vector3(-2.7,1.39,-4.2),"bezug")
		await photo(g,Vector3(-3.43,1.64,-3.56),Vector3(-3.72,1.455,-4.35),"muehle")
		await photo(g,milk.to_global(Vector3(-.2,.82,1.56)),milk.to_global(Vector3(-.14,.28,0)),"milch")
		await photo(g,Vector3(5.8,6.13,1.4),Vector3(2.94,5.41,-3.55),"galerie")
		g.state.minute=1180
		g.state.evening=true
		g._process(.01)
		await photo(g,Vector3(-1.3,1.67,-1.98),Vector3(-1.3,1.44,-4.35),"abend")
	print("KAFFEEBAR OK")
	g.queue_free()
	await process_frame
	quit()
