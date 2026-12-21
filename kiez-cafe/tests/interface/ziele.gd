extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.Service.admin(g)
	var s=g.state
	var u=g.screens
	s.permits.fill(true)
	assert(u.project_hint(s).contains("abgeschlossen"))
	g.menu("board")
	s.permits[2]=false
	assert(u.project_hint(s).contains(u.B.PLANS[2][0]))
	g.menu("projects")
	g.menu("board")
	s.extra=[[1,null,0,-1]]
	for i in g.build.limit(s): s.extra.append([0,Vector2(i,1),0,-1])
	assert(u.stored_model(s,0)==-1)
	g.menu("moebel")
	s.extra[3][1]=null
	assert(u.stored_model(s,0)==3)
	u.refresh()
	u.winter_select(1,-1)
	u.winter_select(4,-1)
	print("ZIELE OK")
	quit()
