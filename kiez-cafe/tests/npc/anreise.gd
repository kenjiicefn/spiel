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
	# People come and go where the street lanes end, below the railway.
	var edge=absf(g.guests.lines[1][0].x)-4.
	var served=0
	var from_shops={}
	var began=Time.get_ticks_msec()
	for frame in 2600:
		if frame>1200 and Time.get_ticks_msec()-began>45000: break
		g._process(.05)
		if g.state.minute>1100.: g.state.minute=600.
		for i in 12:
			var actor=g.people[i]
			var p=Vector2(actor.position.x,actor.position.z)
			var trip=g.state.travel.get(i,[])
			# Inside the bus door or a car seat. The car carries its guest along.
			var riding=g.guests.places.has(i)
			var vehicle=!trip.is_empty() and (trip[2]>=0 or trip[0].y>10.) and (riding or p.distance_to(trip[0])<1.3)
			var shop=g.guests.shops.values().any(func(k): return p.distance_to(g.guests.lines[k][0])<.5)
			var hidden=shop or absf(p.x)>edge or p.distance_to(Vector2(17.2,-9))<1.5
			if before.has(i) and frame>60:
				var old=before[i]
				if actor.visible and old[1]: assert(p.distance_to(old[0])<(1.2 if riding and actor.seated>.9 else .35),"jump %d %s %s"%[i,old[0],p])
				elif actor.visible: assert(vehicle or hidden,"appears %d %s"%[i,p])
				elif old[1]: assert(vehicle or shop or absf(old[0].x)>edge or trip.size()==3,"vanishes %d %s"%[i,old[0]])
			if actor.visible and actor.seated<.01 and !riding:
				# Same walkable floor as the player. Only the own chair is an exception.
				var place=actor.get_meta("place")
				var visit=g.state.visits[i]
				var chair=visit[1]>=0 and place.distance_to(g.guests.chair(visit[1]))<1.2 if !visit.is_empty() else false
				assert(chair or free_way(g,place),"wall %d %s"%[i,place])
			if actor.visible and p.y<6. and p.x< -20.: from_shops[i]=true
			before[i]=[p,actor.visible]
		served=g.state.sold+g.state.lost
	assert(served>=4,str(served))
	print("AUS LAEDEN ",from_shops.keys())
	assert(!from_shops.is_empty())
	print("ANREISE OK  ",served)
	quit()

# The player's range ends at 49 m, people walk on to the gate and the railway.
func free_way(g,p):
	# Through the door of a shop next door.
	if p.y<7. and g.guests.shops.values().any(func(k): return absf(p.x-g.guests.lines[k][0].x)<.3): return true
	if absf(p.x)<48.9 or absf(p.x)>80.: return g.city.allowed(p)
	return p.y>6.2 and p.y<21.5 and !g.city.walls.any(func(rect): return rect.has_point(p))
