extends SceneTree
# Staff slow down before a sharp bend, turn and pick up speed again. Sleeves
# are cloth to their end and idle hands are skin.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	g.lesson.active=false
	g._process(.02)
	var team=g.team
	var a=team.staff[2]
	for fps in [30,60,120]:
		a.position=Vector3(0,0,4.6)
		team.pace[2]=1.47
		var end=Vector2(2.4,.62)
		var corner=Vector2(0,.62)
		team.routes.refresh(g.state,[],[])
		team.plans[2]={"goal":end,"layout":team.routes.layout,"path":[corner,end]}
		var slowest=INF
		var last=Vector2(a.position.x,a.position.z)
		var frames=0
		var top=0.
		while last.distance_to(end)>.01:
			team.follow(a,2,end,1./fps,1.47)
			var now=Vector2(a.position.x,a.position.z)
			var speed=now.distance_to(last)*fps
			assert(speed<1.6,str(speed))
			if now.distance_to(corner)<.3: slowest=minf(slowest,team.pace[2])
			elif last.distance_to(corner)>.8: top=maxf(top,team.pace[2])
			last=now
			frames+=1
			assert(frames<fps*8,str([now,team.plans[2]]))
		assert(slowest<1. and slowest>.5 and top>1.4,str([slowest,top]))
		assert(frames<fps*5.4)
	for id in [0,1,9,16,17,18]:
		var scene=load("res://npc/atelier/%d.scn"%id).instantiate()
		var arrays=scene.get_node("Body").mesh.surface_get_arrays(0)
		var uv=arrays[Mesh.ARRAY_TEX_UV]
		var points=arrays[Mesh.ARRAY_VERTEX]
		var skin=0
		var cloth=0
		var end=.858 if id%2 else .906
		for i in uv.size():
			if uv[i].y>.5: continue
			if roundi(uv[i].x*12.)==1 and points[i].y<end: cloth+=1
			elif roundi(uv[i].x*12.)==0: skin+=1
		assert(skin>3000 and cloth>10,str([id,skin,cloth]))
		scene.free()
	print("KURVE OK")
	quit()
