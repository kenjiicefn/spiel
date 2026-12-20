extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	var d=g.city.desk
	for wins in [0,1,5,15,0]:
		g.state.goal_wins=wins
		d.refresh(g.state,g.shot)
		assert(d.award.visible==(wins>0))
		if wins: assert(d.plaque.text.begins_with({1:"BRONZE",5:"SILBER",15:"GOLD"}[wins]))
	g.Service.admin(g)
	d.refresh(g.state,g.shot)
	assert(d.award.visible and d.plaque.text.begins_with("GOLD"))
	print("POKAL OK")
	quit()
