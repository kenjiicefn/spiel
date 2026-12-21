extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.pos=Vector2(0,5.9)
	g._process(.01)
	var a=g.sound
	a.volume=.7
	a.ambience(g,.01)
	assert(a.emitters.is_empty())
	g.pos.y=6.1
	a.ambience(g,.01)
	assert(a.emitters[0].stream==a.CLIPS.glocke)
	g.cam.position=Vector3(-6,1.6,2.85)
	for value in [false,true]:
		g.state.wc_open[0]=value
		a.ambience(g,.01)
		a.ambience(g,.01)
	assert(a.cursor==3)
	assert(a.emitters[1].stream==a.CLIPS.zu and a.emitters[2].stream==a.CLIPS.auf)
	g.pos=Vector2(0,2)
	a.ambience(g,.01)
	for i in 5:
		g.pos.y+=.2
		a.ambience(g,.01)
	assert(a.emitters[3].stream==a.CLIPS.holz)
	g.state.jobs[0]=3.
	g.cam.position=Vector3(-2,1.6,-4)
	a.ambience(g,.01)
	assert(a.emitters[4].stream==a.CLIPS.mahlwerk)
	for i in 25: a.spatial("weg",Vector3.ZERO,.1)
	assert(a.emitters.size()==10)
	a.reset_room()
	a.ambience(g,.01)
	assert(a.cursor==0)
	print("KLANG OK")
	quit()
