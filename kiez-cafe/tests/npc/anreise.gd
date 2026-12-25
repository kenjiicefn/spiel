extends SceneTree
# Follows the visible guests. Nobody appears, vanishes or jumps near the café,
# except when stepping out of a parked car or the bus.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	seed(5)
	g.start(false)
	g.lesson.active=false
	g.Service.admin(g)
	var before={}
	var served=0
	var began=Time.get_ticks_msec()
	for frame in 2600:
		if frame>1200 and Time.get_ticks_msec()-began>45000: break
		g._process(.05)
		if g.state.minute>1100.: g.state.minute=600.
		for i in 12:
			var actor=g.people[i]
			var p=Vector2(actor.position.x,actor.position.z)
			var trip=g.state.travel.get(i,[])
			var vehicle=!trip.is_empty() and p.distance_to(trip[0])<.3 and (trip[2]>=0 or trip[0].y>10.)
			var hidden=absf(p.x)>40. or p.distance_to(Vector2(17.2,-9))<1.5
			if before.has(i) and frame>60:
				var old=before[i]
				if actor.visible and old[1]: assert(p.distance_to(old[0])<.35 or absf(p.x-old[0].x)>60.,"jump %d %s %s"%[i,old[0],p])
				elif actor.visible: assert(vehicle or hidden,"appears %d %s"%[i,p])
				elif old[1]: assert(vehicle or absf(old[0].x)>40. or trip.size()==3,"vanishes %d %s"%[i,old[0]])
			before[i]=[p,actor.visible]
		served=g.state.sold+g.state.lost
	assert(served>=4,str(served))
	print("ANREISE OK  ",served)
	quit()
