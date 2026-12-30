extends SceneTree
# Beds follow place, guests, weather and evening, machines follow the work.
func _initialize(): run.call_deferred()
func settle(g):
	for i in 60: g.sound.room.update(g,.1,.7)
	return g.sound.room.levels
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	var s=g.state
	var a=g.sound
	a.volume=.7
	s.open=true
	s.weather=0
	s.time=100.
	g.pos=Vector2(0,2)
	g.cam.position=Vector3(0,1.6,2)
	var quiet=settle(g).duplicate()
	assert(quiet.values().all(func(v): return v==0.))
	for i in 5: s.tables[i]=95.
	var talk=settle(g).stimmen
	assert(talk>.25 and a.room.levels.voegel==0.)
	for i in 5: s.tables[i]=60.
	assert(settle(g).stimmen==0.)
	g.pos=Vector2(0,12)
	g.cam.position=Vector3(0,1.6,12)
	assert(settle(g).voegel>.1 and a.room.levels.stadt>.1 and a.room.levels.abend==0.)
	var dry=a.room.levels.voegel
	s.weather=2
	assert(settle(g).voegel<dry)
	s.weather=0
	s.evening=true
	assert(settle(g).voegel==0. and a.room.levels.abend>.2)
	g.pos=Vector2(24,25)
	g.cam.position=Vector3(24,1.6,25)
	settle(g)
	assert(a.room.water.global_position.distance_to(Vector3(24,1.1,31))<.01)
	# One espresso and one latte, then a finished tray from the oven.
	g.pos=Vector2(-2,-3)
	g.cam.position=Vector3(-2,1.6,-3)
	a.ambience(g,.01)
	for i in 2:
		s.lengths[i]=2.
		for left in [2.,1.,.4,0.]:
			s.jobs[i]=left
			a.ambience(g,.01)
			if left==2.: assert(a.brewing[i]==null)
			if left==1.: assert(a.brewing[i].stream==(a.CLIPS.milch if i else a.CLIPS.espresso))
		assert(a.brewing[i]==null)
	s.jobs[2]=1.
	a.ambience(g,.01)
	s.jobs[2]=0.
	a.ambience(g,.01)
	assert(a.emitters.any(func(e): return e.stream==a.CLIPS.ofen))
	for track in a.TRACKS: assert(track=="" or load(track).get_length()>60.)
	assert(a.TRACKS.size()==a.RECORDS.size())
	g.resume()
	a.stop_audio()
	assert(a.room.levels.is_empty())
	print("RAUMKLANG OK")
	g.queue_free()
	quit()
