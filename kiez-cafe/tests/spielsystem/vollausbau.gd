extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	var s=g.state
	var w=s.winter
	assert(s.academy==[5,5,5,5,5] and g.biz.Progress.points(s)==0)
	var catalog=preload("res://spielsystem/winter.gd")
	assert(g.shot and s.mastery==25 and s.goal_wins>=15)
	for i in catalog.MENU.size(): assert(catalog.available(s,i))
	for i in catalog.FIT.size(): assert(catalog.has(w,i))
	for role in w.staff.size():
		assert(w.staff[role]==31 and w.staff[role]&~w.rest[role]==31)
	for i in 12: assert(s.loyalty[i][1]==12)
	assert(s.showroom_complete and s.kitchen_open and s.menu_tv)
	for i in range(7+g.build.Studio.ITEMS.size()):
		assert(g.build.count(s,i)<=g.build.limit(s))
	assert(g.build.count(s,14)==2)
	for entry in s.extra:
		assert(entry[1]!=null)
		if entry[1].x>90: assert(entry[0] not in [10,26,27,28,29,30,31])
	g._process(.01)
	for kind in range(26,32):
		assert(g.build.count(s,kind)==0)
	assert(s.furniture==[0,1,6,3,4,6])
	assert(s.extra[0][1].y==s.extra[1][1].y)
	assert(g.build.count(s,16)==2 and g.build.count(s,7)==3)
	for x in [5.82,9.7,10.5,11.38]:
		assert(g.city.allowed(Vector2(x,-2.14)) and g.city.allowed(Vector2(x,-1.8)))
	assert(catalog.capacity(s)==900)
	for i in 8:
		assert(catalog.count(s,i)==900 and catalog.space(s,i)==0)
	for lots in s.lots:
		assert(lots.size()==1 and lots[0][0]>s.day and lots[0][1]==900)
	assert(s.crew.all(func(active): return active==1))
	assert(s.machines.all(func(enabled): return enabled))
	assert(g.Profiles.load_slot(g.slot).is_empty())
	print("VOLLAUSBAU OK")
	quit()
