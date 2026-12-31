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
	print("HIMMELSLICHT OK ",snappedf(city.sky_env.ambient_light_energy,.01))
	quit()
