extends SceneTree
func _initialize(): run.call_deferred()

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.Service.admin(g)
	g._process(.01)
	var nav=g.team.routes
	var s=g.state
	nav.refresh(s,[],[])
	var version=nav.layout
	nav.routes["probe"]=[]
	nav.floor_cells[Vector2i.ZERO]=true
	nav.refresh(s,[],[])
	assert(nav.layout==version and nav.routes.has("probe"))
	s.table_pos[0]=Vector2(1.33,2.77)
	nav.refresh(s,[],[])
	assert(nav.layout!=version and nav.routes.is_empty() and nav.floor_cells.is_empty())
	version=nav.layout
	s.table_rot[0]+=1
	nav.refresh(s,[],[])
	assert(nav.layout!=version)
	s.extra.append([7,Vector2(2,2),0,-1])
	nav.refresh(s,[],[])
	version=nav.layout
	s.extra[-1][1].x+=.001
	nav.refresh(s,[],[])
	assert(nav.layout!=version)
	print("UMBAU OK")
	quit()
