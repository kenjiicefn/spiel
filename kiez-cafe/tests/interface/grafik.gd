extends SceneTree
func _initialize(): run.call_deferred()

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.menu("options")
	for choice in ["Niedrig","60","Ultra","Offen","Hoch"]:
		var clicked=false
		for c in g.screens.root.get_children():
			if c is Button and c.text==choice:
				c.pressed.emit()
				clicked=true
				break
		assert(clicked)
		if choice=="Niedrig": assert(!g.city.daylight.shadow_enabled)
		if choice=="Ultra": assert(root.msaa_3d==Viewport.MSAA_4X)
		if choice=="60": assert(Engine.max_fps==60)
	assert(Engine.max_fps==0 and g.Graphics.index(g.options)==2)
	print("GRAFIKMENÜ OK")
	quit()
