extends SceneTree
# The van leaves the lane, joins the traffic, returns and parks. It never jumps,
# never touches another vehicle and only blocks its own parking place.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.city.set_process(false)
	g.Service.admin(g)
	var s=g.state
	var van=g.city.courier
	s.minute=600.
	s.open=false
	s.pantry=[200,200,200,200]
	# Set the trip directly, the rules belong to tests/spielsystem/touren.gd.
	s.van=true
	s.branch=1
	s.tour=-1
	var offset=OS.get_environment("VERSATZ").to_float()
	s.time+=offset
	assert(!g.city.branch.open.visible or s.branch>0)
	for i in 30: step(g)
	assert(g.city.branch.open.visible and !g.city.branch.vacant.visible)
	assert(van.van.visible and van.mode==van.PARKED and van.blocks(van.PARK) and !g.city.allowed(van.PARK))
	# The way along the houses and across the lane stays free.
	for z in [-3.,0.,3.]: assert(g.city.allowed(Vector2(18.4,z)) and g.city.allowed(Vector2(24.5,z)))
	s.tour=0
	s.tour_until=s.time+75.
	var seen={}
	var last=null
	var pace=0.
	for f in 3600:
		step(g)
		if s.time>=s.tour_until: s.tour=-1
		seen[van.mode]=true
		if !van.van.visible:
			last=null
			continue
		var p=van.van.position
		if last!=null:
			assert(p.distance_to(last)<1.05,"jump %s %s"%[last,p])
			pace=maxf(pace,p.distance_to(last)/.05)
		for car in g.city.cars:
			var d=(car.position-p).abs()
			assert(d.x>3.9 or d.z>1.75 or absf(p.x)>88.,"touch %s %s"%[p,car.position])
		var bus=g.city.transit.bus
		var gap=(bus.position-p).abs()
		assert(!bus.visible or gap.x>6.2 or gap.z>2.1 or absf(p.x)>88.,"bus %s %s"%[p,bus.position])
		last=p
		if s.tour<0 and van.mode==van.PARKED: break
	assert(seen.size()==5 and van.mode==van.PARKED,str(seen.keys()))
	s.van=false
	s.branch=0
	step(g)
	assert(!van.van.visible and !van.blocks(van.PARK) and g.city.branch.vacant.visible)
	print("KURIER OK  ",snappedf(pace,.1)," m/s")
	quit()
func step(g):
	g._process(.05)
	g.city._process(.05)
