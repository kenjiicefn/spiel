extends SceneTree
# A kitchen device can be put down anywhere in the kitchen, not only on sockets.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	var s=g.state
	s.level=true
	s.machines.fill(true)
	g.Ausbau.install_kitchen(s)
	g.city.wing.refresh(s)
	g.city.arrange(s,g.guests)
	var b=g.build
	var P=g.Ausbau
	var old=s.sites.duplicate()
	var i=5
	var goal=Vector2(-7.4,-8.)
	b.active=true
	g.pos=old[i]+Vector2(0,1.7)
	g.yaw=0.
	g.pitch=-.4
	b.step(g)
	assert(b.target_site==i)
	b.move_appliance(g)
	assert(b.appliance==i)
	# Aim at free floor. The preview follows and nothing changes yet.
	g.pitch=-1.
	g.pos=goal+Vector2(0,1.3)
	b.socket_focus(g,Vector2.UP,0.)
	b.show_device(g,Vector2.UP)
	assert(b.target_site<0 and b.device.visible and s.sites==old)
	# Escape only drops the device, the build mode stays.
	var key=InputEventKey.new()
	key.keycode=KEY_ESCAPE
	key.pressed=true
	b.handle(g,key)
	assert(b.active and b.appliance<0 and b.device==null and s.sites==old)
	b.appliance=i
	# Too close to its neighbour, the device keeps its place.
	b.device_point=old[4]+Vector2(.9,0)
	b.move_appliance(g)
	assert(s.sites==old and b.appliance==i)
	# Running devices stay.
	b.device_point=goal
	s.jobs[8+2*i]=4.
	b.move_appliance(g)
	assert(s.sites==old)
	s.jobs[8+2*i]=0.
	# The door, the fixed ovens, the walls and the walkways are protected.
	for bad in [Vector2(-5.15,-6.4),Vector2(-1.2,-8.),Vector2(-8.5,-9.),Vector2(-2.6,-7.8),Vector2(3.,-7.)]:
		assert(P.site_error(g,i,bad)!="",str(bad))
	g.pos=goal
	assert(P.site_error(g,i,goal)=="Jemand steht im Weg")
	g.pos=Vector2(0,-2.6)
	b.move_appliance(g)
	assert(s.sites[i].is_equal_approx(goal),str(s.sites[i]))
	assert(b.appliance<0 and b.device==null)
	assert(g.city.wing.units[i].position.is_equal_approx(P.world(s.sites[i]-P.SITES[i])))
	assert(!g.city.allowed(s.sites[i]) and g.city.allowed(s.sites[i]+Vector2(0,1.04)))
	# Close to a neighbour's row the device lines up again.
	assert(P.snap_site(s,i,old[i]+Vector2(.1,-.12)).is_equal_approx(old[i]))
	# Whatever random layout is accepted, staff can walk to every device.
	var way=preload("res://npc/wege.gd").new()
	way.city=g.city
	way.service=true
	seed(7)
	var kept_sites=s.sites.duplicate()
	var moved=0
	for attempt in 3000:
		var k=randi()%6
		var where=Vector2(randf_range(-8.,-1.),randf_range(-14.,-6.5))
		if P.site_error(g,k,where)!="": continue
		s.sites=P.swapped(s,k,where)
		moved+=1
		if moved%4!=0: continue
		g.city.wing.refresh(s)
		way.routes.clear()
		way.floor_cells.clear()
		for site in s.sites.map(func(p): return p+Vector2(0,.9))+[g.city.station_point(Vector2(2.72,-3.1))]:
			var end=site
			assert(!way.path([P.DOOR,end]).is_empty(),str([end,s.sites]))
		if moved>=80: break
	assert(moved>=40,str(moved))
	print("Umstellungen ",moved)
	s.sites=kept_sites
	g.city.wing.refresh(s)
	# The free place survives saving.
	var kept=s.sites[i]
	g.save()
	g.start(false)
	assert(g.state.sites[i].is_equal_approx(kept))
	# A free layout that resembles an old, moved kitchen stays as it is.
	var close=[]
	for q in P.SITES: close.append(q+P.COMPACT)
	g.state.sites=close.duplicate()
	g.save()
	g.start(false)
	for k in 6: assert(g.state.sites[k].is_equal_approx(close[k]))
	print("GERAETE_FREI OK")
	quit()
