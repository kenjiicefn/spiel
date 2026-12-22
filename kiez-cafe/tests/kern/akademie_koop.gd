extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	var s=g.state
	s.xp_credit=g.Progress.threshold(76)
	g.team_upgrade("academy",-1)
	g.team_upgrade("academy",5)
	g.team_upgrade("academy",1)
	assert(!s.has("academy"))
	g.team_upgrade("academy",0)
	g.team_upgrade("academy",0)
	assert(s.academy==[1,0,0,0,0])
	g.host=false
	g.apply_upgrade("academy",0,"")
	assert(s.academy==[1,0,0,0,0])
	print("PASS Akademie Host")
	quit()
