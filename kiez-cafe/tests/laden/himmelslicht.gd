extends SceneTree
# Shade on the street is brighter than a room, rooms keep their tuned light and
# the change through the door is gradual.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	var city=g.city
	assert(city.under_sky(Vector3(0,1.6,14)) and city.under_sky(Vector3(-60,1.6,12)) and city.under_sky(Vector3(24,1.6,-10)))
	# The market square and its narrow lanes, but none of the rooms beside them.
	assert(city.under_sky(Vector3(24,1.6,26)) and city.under_sky(Vector3(20,1.6,35)) and city.under_sky(Vector3(8,1.6,41)))
	assert(!city.under_sky(Vector3(12,1.6,28)) and !city.under_sky(Vector3(36,1.6,30)))
	assert(!city.under_sky(Vector3(0,1.6,0)) and !city.under_sky(Vector3(24,1.6,-27)) and !city.under_sky(Vector3(14,1.6,40)))
	var eye=Camera3D.new()
	root.add_child(eye)
	eye.make_current()
	for evening in [false,true]:
		eye.global_position=Vector3(0,1.6,0)
		city.open_sky=-1.
		city.skylight(evening)
		assert(is_equal_approx(city.sky_env.ambient_light_energy,.24 if evening else .32))
		assert(city.sky_env.ambient_light_color.is_equal_approx(Color("b9bfd7" if evening else "f5e8da")))
		var room=city.sky_env.ambient_light_energy
		eye.global_position=Vector3(0,1.6,14)
		var last=room
		var steps=0
		while city.open_sky<1. and steps<100000:
			city.skylight(evening)
			assert(city.sky_env.ambient_light_energy>=last)
			last=city.sky_env.ambient_light_energy
			steps+=1
			if steps%10==0: await process_frame
		assert(steps>1 and last>room*1.2)
	# The sun sets in small steps, and lamps switched on at noon mean full night.
	var state=g.state
	state.weather=0
	var look=func(minute,evening):
		state.minute=minute
		state.evening=evening
		city.business(state,g.biz,g.wanted(),g.FOOD,g.order_name(),g.offer())
		return city.daylight.light_energy
	var before=look.call(900.,false)
	assert(is_equal_approx(before,1.28))
	for minute in range(905,1110,5):
		var energy=look.call(float(minute),false)
		assert(energy<=before and before-energy<.09)
		before=energy
	var dusk=look.call(1111.,true)
	assert(dusk<before and before-dusk<.3)
	for minute in range(1115,1205,5): assert(look.call(float(minute),true)<=dusk)
	assert(is_equal_approx(look.call(1200.,true),.17) and is_equal_approx(look.call(720.,true),.17))
	# Mirrors undo the tone curve of the scene, so both must know the same one.
	var curve="top=%s,exposure=%s"%[snappedf(city.sky_env.tonemap_white,.001),snappedf(city.sky_env.tonemap_exposure,.001)]
	for path in ["res://spiegel.gdshader","res://laden/waschspiegel.gdshader"]: assert(curve in load(path).code,curve)
	print("HIMMELSLICHT OK ",snappedf(city.sky_env.ambient_light_energy,.01))
	quit()
