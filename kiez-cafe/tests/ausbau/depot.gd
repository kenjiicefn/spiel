extends SceneTree
func _initialize(): run.call_deferred()

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	g._process(.01)
	var w=g.city.wing.salon
	assert(!w.store_extension.is_visible_in_tree())
	g.Service.admin(g)
	g.ui.hide()
	g.note.hide()
	var s=g.state
	g._process(.01)
	assert(w.store_extension.is_visible_in_tree())
	assert(w.cartons.size()==48 and w.top_stock.size()==24 and w.pallet_stock.size()==4)
	for v in [0,1,50,51,120,300,450,650,900]:
		s.pantry=[v,v,v,v]
		s.winter.stock=[v,v,v,v]
		w.refresh(s)
		var total=0
		for section in 6: total+=w.local_count(v,section)
		assert(total==v)
		assert(w.headers.size()==2 and w.headers[0].text.ends_with("900"))
		for entry in w.labels: assert(entry[0].text.ends_with("· "+str(w.local_count(v,entry[2]))))
		for a in w.cartons: assert(a[0].is_visible_in_tree()==(v>50*a[2]))
		for a in w.pallet_stock: assert(a[0].is_visible_in_tree()==(v>=120))
		for a in w.top_stock: assert(a[0].is_visible_in_tree()==(v>a[2]))
	if "--photo" in OS.get_cmdline_user_args():
		var views=[
			[Vector3(3,1.67,-12.6),Vector3(3,1.68,-17)],
			[Vector3(2.42,1.72,-15.4),Vector3(.62,1.51,-16.3)],
			[Vector3(3,1.6,-18.3),Vector3(1,.64,-19.45)],
			[Vector3(3,1.67,-20.4),Vector3(3,1.4,-23.7)]]
		for i in views.size():
			s.evening=i>=2
			s.minute=1180 if s.evening else 660
			g._process(.01)
			g.cam.fov=70
			g.cam.position=views[i][0]
			g.cam.look_at(views[i][1])
			await RenderingServer.frame_post_draw
			root.get_texture().get_image().save_png("/tmp/regal%d.png"%(i+4))
	g.queue_free()
	await process_frame
	print("DEPOT OK")
	quit()
