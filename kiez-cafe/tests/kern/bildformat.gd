extends SceneTree
# Steam Deck, ultra wide and 4:3: no black bars, menus centred, shades to the edge.
const Format=preload("res://kern/bildformat.gd")
func _initialize(): run.call_deferred()
func run():
	assert(ProjectSettings.get_setting("display/window/stretch/aspect")=="expand")
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	for shape in [[1280,720,0,0],[1280,800,0,45],[3440,1440,247,0],[1024,768,0,135],[1920,1080,0,0]]:
		root.size=Vector2i(shape[0],shape[1])
		await process_frame
		var seen=root.get_visible_rect().size
		assert(seen.x>=1440. and seen.y>=810.,str(seen))
		assert(g.ui.offset.distance_to(Vector2(shape[2],shape[3]))<2.,str(shape,g.ui.offset))
		# Never less to see than in 16:9.
		var up=tan(deg_to_rad(g.cam.fov)*.5)
		var normal=tan(deg_to_rad(g.options.get_value("game","view",69.))*.5)
		assert(up>=normal-.001 and up*seen.x/seen.y>=normal*16./9.-.005)
		for page in ["home","winter","phone"]:
			g.playing=page!="home"
			g.menu(page)
			var covered=Rect2()
			for box in g.panel.get_children():
				if !(box is Panel or box is TextureRect): continue
				var rect=box.get_global_transform_with_canvas()*Rect2(Vector2.ZERO,box.size)
				if rect.get_area()>covered.get_area(): covered=rect
			if page!="phone": assert(covered.grow(1.5).encloses(Rect2(Vector2.ZERO,seen)),str(page," ",shape,covered))
			for button in g.panel.find_children("*","Button",true,false):
				if button.is_visible_in_tree(): assert(Rect2(Vector2.ZERO,seen).grow(2.).encloses(button.get_global_transform_with_canvas()*Rect2(Vector2.ZERO,button.size)),button.text)
		g.menu("home")
	print("BILDFORMAT OK")
	quit()
