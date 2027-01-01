extends SceneTree
# Every announced event shows in the street at its hour and leaves it again.
const E=preload("res://spielsystem/ereignisse.gd")
const T=preload("res://stadt/schauplatz.gd")
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	g.lesson.active=false
	var s=g.state
	var stage=g.city.stage
	s.day=9
	var used={}
	for id in E.LIST.size():
		for k in 3:
			s.event={"id":id,"day":9,"choice":k,"stage":0}
			for minute in range(480,1260,15):
				s.minute=float(minute)
				for name in T.scenes(s):
					used[name]=true
					assert(T.PEOPLE.has(name),name)
			s.event.day=10
			assert(T.scenes(s).is_empty())
	for name in T.PARTS: assert(used.has(name),name+" never shows")
	# The way through the door and the middle of the pavement stay free.
	for name in T.PARTS:
		for e in T.PARTS[name]:
			assert(ResourceLoader.exists(T.FOLDER%e[0]),e[0])
			if e[4]<=0.: continue
			var w=T.footprint(e)
			for z in [6.,6.5,7.,7.5,8.]: assert(!w.has_point(Vector2(.1,z)),name)
			for x in range(-6,11): assert(!w.has_point(Vector2(x,7.75)),name)
	# Nobody sees it appear, then it is there and solid.
	s.event={"id":E.FAIR,"day":9,"choice":0,"stage":1}
	s.minute=700.
	g.pos=Vector2(8,8.)
	g.yaw=-PI/2
	stage.step(g,1.)
	assert(stage.built=="" and stage.watched(g,["fest"]))
	g.yaw=PI/2
	stage.step(g,1.)
	assert(stage.built=="fest,fest_eigen" and stage.figures.size()==7,str([stage.built,stage.figures.size(),g.pos]))
	assert(stage.blocks(Vector2(16.1,6.75)))
	assert(!stage.blocks(Vector2(16.1,7.9)))
	# Without a chance to hide it waits no longer than half a minute.
	s.minute=1200.
	g.yaw=-PI/2
	stage.step(g,1.)
	assert(stage.built!="")
	stage.step(g,30.)
	assert(stage.built=="" and stage.walls.is_empty() and stage.figures.is_empty())
	assert(!stage.blocks(Vector2(16.1,6.75)))
	# Nothing is built on top of a player.
	s.event={"id":E.CONTEST,"day":9,"choice":0,"stage":0}
	s.minute=800.
	g.pos=Vector2(16.1,7.3)
	stage.step(g,60.)
	assert(stage.built=="")
	# The seal stays three days.
	s.event_log=[[8,E.CHECK,"Bestanden · Siegel"]]
	assert(T.proud(s))
	s.day=11
	assert(!T.proud(s))
	print("SCHAUPLATZ OK")
	quit()
