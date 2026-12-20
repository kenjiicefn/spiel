extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	for page in ["team","expand","buy","recipes","board","security",0,1,2,3]:
		if page is int: g.screens.winter_select(page,-1)
		else: g.menu(page)
		var count=0
		for child in g.panel.get_children():
			if child is SubViewportContainer:
				assert(child.mouse_filter==Control.MOUSE_FILTER_IGNORE)
				assert(child.get_child(0).get_child_count()>1)
				count+=1
		assert(count>0,str(page))
		await process_frame
	print("VORSCHAU OK")
	quit()
