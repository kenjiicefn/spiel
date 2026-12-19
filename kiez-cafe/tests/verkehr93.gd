extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.sound.score.stop()
	g.city.set_process(false)
	g.city._process(.01)
	g.cam.position=Vector3(0,1.64,10)
	for car in g.city.cars: car.position=Vector3(46,0,12)
	g.city.cars[1].position=Vector3(0,0,12)
	g.city.visible=false
	for car in g.city.cars: car.visible=true
	await process_frame
	await process_frame
	var effect=AudioEffectCapture.new()
	effect.buffer_length=1.5
	AudioServer.add_bus_effect(0,effect)
	g.sound.traffic(g.cam.position,true)
	assert(g.sound.engines[1].playing)
	await create_timer(.2).timeout
	effect.clear_buffer()
	await create_timer(.48).timeout
	var samples=effect.get_buffer(effect.get_frames_available())
	var peak=0.
	for frame in samples: peak=maxf(peak,frame.length())
	print("Verkehr: ",samples.size()," Frames, Peak ",peak)
	assert(samples.size()>0 and peak>.001 and peak<1.)
	g.sound.traffic(Vector3(0,1.64,4),true)
	assert(!g.sound.engines[1].playing)
	g.sound.traffic(Vector3(0,6.24,5),true)
	assert(!g.sound.engines[1].playing)
	g.sound.traffic_volume=0.
	g.sound.traffic(g.cam.position,true)
	assert(!g.sound.engines[1].playing)
	await create_timer(.35).timeout
	effect.clear_buffer()
	await create_timer(.35).timeout
	samples=effect.get_buffer(effect.get_frames_available())
	peak=0.
	for frame in samples: peak=maxf(peak,frame.length())
	print("Stumm: ",samples.size()," Frames, Peak ",peak)
	assert(samples.size()>0 and peak<.0001)
	AudioServer.remove_bus_effect(0,0)
	g.sound.stop_audio()
	g.queue_free()
	await process_frame
	print("AUDIO OK")
	quit()
