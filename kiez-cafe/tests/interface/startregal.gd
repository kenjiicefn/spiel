extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.open_slot(0)
	# The story of the empty shop comes first.
	if g.get("home")!=null and g.home.story()==0: g.home.skip()
	assert(g.lesson.active)
	g.lesson.finish(g)
	assert(g.state.extra==[[9,null,0,-1]])
	g._process(.01)
	g.build.begin(g,10)
	g.screens.placement_preview()
	assert(g.screens.last_preview==g.build.ghost.get_instance_id())
	var key=InputEventKey.new()
	key.pressed=true
	key.keycode=KEY_R
	g.build.handle(g,key)
	assert(g.build.turns==1)
	g.build.reason="Blockiert"
	g.screens.placement_preview()
	assert(g.screens.tint.albedo_color.r>.9)
	g.build.finish(g)
	g.save()
	g.start(false)
	assert(g.state.extra.size()==1)
	g.leave()
	g.screens.open_cafe(1)
	assert(g.state.extra==[[9,null,0,-1]])
	g.state.extra.clear()
	g.save()
	g.leave()
	g.screens.open_cafe(1)
	assert(g.state.extra.is_empty())
	g.Service.admin(g)
	g.menu("desktop")
	g.menu("karriere")
	g.screens.winter_select(1,-1)
	if preload("res://spielsystem/winter.gd").MENU.size()>10:
		g.screens.turn_recipes()
		for i in range(30,35):
			g.menu("terminal")
			g.screens.category=7
			g.screens.dish=i
			g.screens.refresh()
			assert(is_instance_valid(g.screens.display_model))
	print("STARTREGAL OK")
	quit()
