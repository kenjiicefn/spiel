extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.slot=g.Profiles.SLOT_COUNT-1
	for suffix in ["",".bak",".tmp"]:
		assert(!FileAccess.file_exists(g.Profiles.filename(g.slot)+suffix),"Bitte isoliertes Testprofil verwenden")
	g.start(false)
	var s=g.state
	var u=g.screens
	var t=u.tech
	s.money=1000
	g.pos=Vector2(0,2)
	g.menu("technik")
	var feed=t.lens.get_viewport().get_instance_id()
	var first=t.lens.position
	s.money+=1
	s.sold+=1
	s.wear+=1
	u.step(.4)
	assert(t.lens.get_viewport().get_instance_id()==feed)
	t.choose(u,1)
	assert(t.lens.get_viewport().get_instance_id()==feed and t.lens.position!=first)
	s.money-=1
	t.change(u,"buy")
	assert(!t.live.visible)
	assert(s.money==875 and s.cctv.size()==3 and s.cctv[2]==null)
	t.change(u,"mount")
	assert(s.cctv[2][0]==g.pos)
	t.change(u,"left")
	t.change(u,"down")
	assert(t.live.visible and t.lens.get_viewport().get_instance_id()==feed)
	var saved=s.cctv[2].duplicate()
	assert(saved[1]!=g.yaw and saved[2]<g.pitch)
	g.pos=Vector2(-9,2)
	t.change(u,"mount")
	assert(saved==s.cctv[2])
	t.change(u,"gate")
	t.change(u,"gate")
	assert(s.money==555 and s.exit_scan)
	t.sync(g)
	assert(t.leds.size()==4 and t.leds[0].visible)
	s.scan_until=s.time+4.
	t.sync(g)
	assert(t.leds[1].visible and !t.leds[0].visible)
	assert(t.models.find_children("kamera*","Node3D",true,false).size()==3)
	assert(t.models.find_children("scanner*","Node3D",true,false).size()==2)
	g.save()
	assert(!g.save_error)
	g.start(false)
	assert(g.state.cctv[2]==saved and g.state.exit_scan)
	g.menu("teamroom")
	g.menu("technik")
	t.change(u,"remove")
	assert(g.state.cctv[2]==null)
	assert(g.Profiles.erase_slot(g.slot))
	print("TECHNIK OK")
	quit()
