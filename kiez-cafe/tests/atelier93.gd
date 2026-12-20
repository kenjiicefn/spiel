extends SceneTree

const Menu=preload("res://laden/speisekarte.gd")
func _initialize():
	run.call_deferred()

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g._process(.01)
	var w=g.city.wing
	assert(w.shutter.visible and w.infill.visible and !w.stairs.visible)
	assert(!g.city.allowed(Vector2(12.4,-2.87)))
	assert(w.shutter.find_children("*","Label3D",true,false).is_empty())
	var b=g.city.board
	Menu.buy(g)
	assert(!g.state.menu_tv)
	g.Service.admin_base(g)
	var s=g.state
	s.time=0.
	# The pastry case only shows actual unreserved stock.
	s.stock[9]=3
	s.stock[15]=3
	s.brand="WUNDERBARE KAFFEEWELT"
	g._process(.01)
	assert(!w.shutter.visible and !w.infill.visible and w.stairs.visible)
	var first=b.visible_names()
	assert(first.size()==10)
	s.time=8.1
	g._process(.01)
	assert(first+b.visible_names()==g.FOOD)
	var cash=s.money
	g.menu("expand")
	Menu.buy(g)
	Menu.buy(g)
	g._process(.01)
	assert(s.menu_tv and s.money==cash-Menu.PRICE)
	assert(b.visible_names()==g.FOOD and b.panels[1].visible and !b.panels[0].visible)
	for trio in b.rows[1]:
		var name_label=trio[1]
		var price_label=trio[2]
		var width=name_label.font.get_string_size(name_label.text,HORIZONTAL_ALIGNMENT_LEFT,-1,72).x*name_label.pixel_size
		var price_width=price_label.font.get_string_size(price_label.text,HORIZONTAL_ALIGNMENT_LEFT,-1,72).x*price_label.pixel_size
		assert(name_label.position.x+width<price_label.position.x-price_width)
	assert(g.city.display.counter[2][2].get_meta("food")==15)
	assert(g.city.display.counter[1][2].get_meta("food")==9)
	for id in [8,9,14,15]:
		var mesh=preload("res://produkte/backkunst.gd").surface(id)
		assert(mesh.surface_get_array_len(0)>1500)
	var previous=Vector3.ZERO
	for i in 901:
		var step=g.guests.upstairs_pose(i*.01,Vector2(103,2),0.,Vector2.ZERO)
		var point=g.Ausbau.world(step[0])
		if i: assert(point.distance_to(previous)<.18)
		previous=point
	assert(is_equal_approx(previous.y,4.6))
	g.menu("options")
	g.preference(.23,"traffic")
	assert(is_equal_approx(g.sound.traffic_volume,.23))
	var engine=g.sound.engines[0]
	g.city.cars[0].position=Vector3(0,0,12)
	assert(engine.stream.loop_end==128000 and is_equal_approx(engine.stream.get_length(),4.) and !engine.stream.data.is_empty())
	g.sound.traffic(Vector3(-3,1.64,12),true)
	var pitch=engine.pitch_scale
	var near_db=engine.volume_db
	g.sound.traffic(Vector3(3,1.64,12),true)
	assert(engine.pitch_scale<pitch)
	g.sound.traffic(Vector3(3,1.64,4),true)
	assert(engine.volume_db<near_db-10.)
	g.preference(0.,"traffic")
	g.sound.traffic(Vector3(0,1.64,12),true)
	assert(!engine.playing)
	g.sound.stop_audio()
	g.queue_free()
	await process_frame
	print("ATELIER 0.9.3 OK")
	quit()
