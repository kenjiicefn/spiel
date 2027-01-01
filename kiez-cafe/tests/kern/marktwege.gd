extends SceneTree
# The shops of the covered market stay open to the player, and the people on
# the square run their errands without walking through things or each other.
const Gang=preload("res://npc/marktgang.gd")
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g._process(.01)
	for x in [14,24,34]:
		for i in 76: assert(g.city.allowed(Vector2(x,35.+.1*i)))
		assert(!g.city.allowed(Vector2(x+4.83,41)))
	for i in 116: assert(g.city.allowed(Vector2(24,-15.9-.1*i)))
	# Every way from any errand to any other one is free.
	var errands=Gang.plan()
	for a in errands.size():
		for b in errands.size():
			if a==b: continue
			var line=Gang.route(a,b)
			assert(line[0]==errands[a][0].back() and line.back()==errands[b][0].back())
			var far=Gang.length(line)
			for i in int(far*5.):
				var at=Gang.along(line,i*.2)[0]
				assert(g.city.allowed(at),"%d nach %d bei %s"%[a,b,at])
	var seen=[]
	var talks=0
	var inside=0
	for i in 7: seen.append({})
	var before=[]
	for frame in 6000:
		g.tick+=.05
		g.walk_market(.05)
		for i in 7:
			var actor=g.neighbours[6+i]
			var p=actor.position
			assert(g.city.allowed(Vector2(p.x,p.z)),str(p))
			if before.size()==7: assert(before[i].distance_to(p)<.08,str(before[i])+str(p))
			if g.errands.walkers[i].route.is_empty(): seen[i][g.errands.walkers[i].errand]=true
			talks+=int(actor.speaking>.9)
			inside+=int(p.z>37.)
			for j in i:
				assert(p.distance_to(g.neighbours[6+j].position)>.3,"%s %s"%[p,g.neighbours[6+j].position])
		before=g.neighbours.slice(6,13).map(func(actor): return actor.position)
	for visits in seen: assert(visits.size()>4,str(seen))
	assert(talks>100 and inside>1000)
	print("MARKT OK ",seen.map(func(v): return v.size())," ",talks," ",inside)
	quit()
