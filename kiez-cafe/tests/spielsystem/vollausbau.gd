extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	var s=g.state
	var w=s.winter
	var catalog=preload("res://spielsystem/winter.gd")
	assert(g.shot and s.mastery==25 and s.goal_wins>=15)
	for i in catalog.MENU.size(): assert(catalog.available(s,i))
	for i in catalog.FIT.size(): assert(catalog.has(w,i))
	for role in w.staff.size():
		assert(w.staff[role]==31 and w.staff[role]&~w.rest[role]==24)
	for i in 12: assert(s.loyalty[i][1]==12)
	assert(s.showroom_complete and s.kitchen_open and s.menu_tv)
	for i in range(7+g.build.Studio.ITEMS.size()):
		assert(g.build.count(s,i)==(2 if i==14 else g.build.limit(s)))
	assert(g.Profiles.load_slot(g.slot).is_empty())
	print("VOLLAUSBAU OK")
	quit()
