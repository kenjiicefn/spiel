extends SceneTree
# A piece of furniture on the spot of somebody at work must not hold them for ever,
# and a goal nobody can reach must not cost a search every second.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	g.Service.admin(g)
	g.lesson.active=false
	g.menu("")
	g.state.minute=720.
	g.state.open=true
	for i in 20: g._process(.05)
	var team=g.team
	var guard=team.guard
	assert(guard and guard.visible)
	# Inside the counter nobody may stand.
	var stuck=Vector2(0,-4.43)
	assert(!g.city.allowed(stuck))
	guard.position=Vector3(stuck.x,0,stuck.y)
	for i in 160: g._process(.05)
	var now=Vector2(guard.position.x,guard.position.z)
	assert(g.city.allowed(now) and now.distance_to(stuck)>.3,str(now))
	# Behind a wall without a door: the pauses between two searches grow.
	team.plans[3]={}
	var beyond=Vector2(4.5,-20)
	var searches=0
	var last=null
	for i in 400:
		team.follow(guard,3,beyond,.05,1.)
		if !is_same(team.plans[3],last): searches+=1
		last=team.plans[3]
	print("FESTSTECKEN Suchen in 20 s: ",searches)
	assert(team.plans[3].path.is_empty() and searches<=9,str(searches))
	print("FESTSTECKEN OK")
	quit()
