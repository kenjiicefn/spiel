extends SceneTree
# Stalls stand solid, their fronts and the ring around the fountain stay free.
const Square=preload("res://stadt/marktplatz.gd")
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	g._process(.05)
	var square=g.city.get_node("Marktplatz")
	assert(square.keepers.size()==2)
	for item in Square.STALLS:
		var at=Vector2(item[1].x,item[1].z)
		assert(!g.city.allowed(at))
		assert(g.city.allowed(at+(Vector2(24,31)-at).normalized()*2.))
	for at in Square.SEATS: assert(!g.city.allowed(Vector2(at.x,at.z)))
	for i in 72:
		for r in [5.]: assert(g.city.allowed(Vector2(24,31)+Vector2.from_angle(i*TAU/72)*r),str(i))
	# Every market destination can still be reached from the street.
	for goal in [Vector2(14,42.36),Vector2(24,42.36),Vector2(34,42.36),Vector2(11.6,23.71),Vector2(36.4,23.71)]:
		assert(reachable(g,Vector2(24,21),goal),str(goal))
	# No passer walks through a stall.
	var Person=load("res://npc/person.gd")
	var people=root.find_children("*","Node3D",true,false).filter(func(n): return n.get_script()==Person and n not in square.keepers)
	for frame in 900:
		g._process(.1)
		for actor in people:
			if !is_instance_valid(actor) or !actor.is_visible_in_tree() or actor.global_position.y>1.: continue
			for item in Square.STALLS: assert(actor.global_position.distance_to(item[1])>1.1,str(actor.global_position))
			for at in Square.SEATS: assert(actor.global_position.distance_to(at)>.6,str(actor.global_position))
	print("MARKTPLATZ OK")
	quit()

# Flood fill on a half metre grid with the player's own collision.
func reachable(g,from,goal):
	var open=[Vector2i(from*2.)]
	var seen={open[0]:true}
	while !open.is_empty():
		var cell=open.pop_front()
		if Vector2(cell).distance_to(goal*2.)<1.5: return true
		for step in [Vector2i.RIGHT,Vector2i.LEFT,Vector2i.UP,Vector2i.DOWN]:
			var next=cell+step
			if seen.has(next) or next.x<0 or next.x>96 or next.y<0 or next.y>92: continue
			if !g.city.allowed(Vector2(next)*.5): continue
			seen[next]=true
			open.append(next)
	return false
